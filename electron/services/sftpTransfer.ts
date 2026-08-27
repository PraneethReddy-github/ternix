/**
 * Pipelined file copy.
 *
 * ssh2's SFTP streams issue exactly one READ (or WRITE) and wait for the reply before
 * issuing the next, so throughput is `chunk / RTT` no matter how much bandwidth there is:
 * 254 KiB per round trip is ~8 MB/s at 30 ms and ~1.7 MB/s at 150 ms. Keeping N requests
 * in flight is the only way past that, and it is what `scp`/`fastGet` have always done.
 *
 * Both directions are the same shape — read a chunk at position P, write it at position P,
 * N of them outstanding — so one engine drives uploads and downloads over the two tiny
 * adapters below. Chunks land out of order, which is fine because every read and write
 * names its own absolute position.
 */

/** Random-access source. `read` returns bytes read; 0 means end of file. */
export interface PositionalReader {
  read(buf: Buffer, off: number, len: number, pos: number): Promise<number>
}

/** Random-access sink. */
export interface PositionalWriter {
  write(buf: Buffer, off: number, len: number, pos: number): Promise<void>
}

export interface CopyControls {
  /** Stop issuing requests. The ones already on the wire still land. */
  pause(): void
  resume(): void
  /** Wind down as soon as the outstanding requests settle, then reject with `reason`. */
  cancel(reason: Error): void
  readonly paused: boolean
}

export interface CopyOptions {
  /** Bytes to copy. Both sides are addressed from 0 to this. */
  size: number
  chunkSize: number
  /** Requests kept in flight. Each one costs a `chunkSize` buffer. */
  concurrency: number
  /** Called with each chunk's length as it lands, in completion order. */
  onBytes: (n: number) => void
}

/**
 * Matches ssh2's own `fastGet`/`fastPut` tuning: 64 × 32 KiB is exactly the 2 MiB SSH
 * channel window, which is the next ceiling once the one-request-at-a-time one is gone.
 *
 * Deliberately not a setting. Above 64 buys nothing — ssh2 simply buffers the surplus
 * behind a window that will not open any sooner — and below it costs throughput in direct
 * proportion. Servers that cannot take a full-size request are handled where the problem
 * actually is: `chunkFor()` in SftpService clamps to whatever the channel negotiated.
 */
export const DEFAULT_CHUNK_SIZE = 32 * 1024
export const DEFAULT_CONCURRENCY = 64

export function copyPositional(
  reader: PositionalReader,
  writer: PositionalWriter,
  opts: CopyOptions
): { done: Promise<void>; controls: CopyControls } {
  const { size, chunkSize, onBytes } = opts
  const concurrency = Math.max(1, Math.min(opts.concurrency, Math.ceil(size / chunkSize) || 1))

  let nextPos = 0
  let paused = false
  let stopped: Error | null = null
  let waiters: (() => void)[] = []

  const wake = () => {
    const w = waiters
    waiters = []
    for (const f of w) f()
  }

  /** One worker: claim the next chunk, move it, repeat. */
  const slot = async (buf: Buffer): Promise<void> => {
    for (;;) {
      while (paused && !stopped) await new Promise<void>((res) => waiters.push(res))
      if (stopped) return

      const pos = nextPos
      if (pos >= size) return
      const len = Math.min(chunkSize, size - pos)
      nextPos = pos + len

      // A server may answer a READ with fewer bytes than asked for and no error; only a
      // zero-length reply means end of file. Filling the chunk here is what keeps holes
      // out of the destination.
      let got = 0
      while (got < len) {
        const n = await reader.read(buf, got, len - got, pos + got)
        if (n <= 0) break
        got += n
      }
      if (stopped) return
      if (got === 0) return // source ended earlier than its reported size

      // Checked again rather than only at the top of the loop: a worker that had already
      // claimed a chunk and was reading it when Pause was hit would otherwise still put it
      // on the wire, so every slot got one more chunk out and pause leaked a whole round.
      // The chunk is already in this worker's buffer, so it just waits here for Resume.
      while (paused && !stopped) await new Promise<void>((res) => waiters.push(res))
      if (stopped) return

      await writer.write(buf, 0, got, pos)
      onBytes(got)
      if (got < len) return // ...as above: nothing left to claim past here
    }
  }

  const done = (async () => {
    const slots = Array.from({ length: concurrency }, () =>
      // The first failure stops the rest: without this the others would go on claiming
      // chunks and pumping the whole file before anyone heard about the error.
      slot(Buffer.allocUnsafe(chunkSize)).catch((err) => {
        stopped ??= err instanceof Error ? err : new Error(String(err))
        wake()
        throw err
      })
    )
    // allSettled, not all: a rejection must not leave the other workers' requests in flight
    // while the caller is already closing the handles out from under them.
    const results = await Promise.allSettled(slots)
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (failed) throw failed.reason
    if (stopped) throw stopped
  })()

  return {
    done,
    controls: {
      get paused() {
        return paused
      },
      pause() {
        paused = true
      },
      resume() {
        paused = false
        wake()
      },
      cancel(reason: Error) {
        stopped ??= reason
        paused = false
        wake()
      }
    }
  }
}
