// Self-check for the pipelined copy engine.
// Run: node --experimental-strip-types electron/services/sftpTransfer.check.ts
import assert from 'node:assert/strict'
import { copyPositional, DEFAULT_CHUNK_SIZE, DEFAULT_CONCURRENCY, type PositionalReader, type PositionalWriter } from './sftpTransfer.ts'

const CHUNK = 4096
const tick = () => new Promise((r) => setImmediate(r))
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Deterministic, position-sensitive bytes, so a misplaced chunk cannot go unnoticed. */
function pattern(size: number): Buffer {
  const b = Buffer.allocUnsafe(size)
  for (let i = 0; i < size; i++) b[i] = (i * 31 + (i >> 9)) & 0xff
  return b
}

/** A source with configurable latency, short reads and failures. */
function source(data: Buffer, o: { latency?: number; shortAt?: number; failAt?: number; truncateAt?: number } = {}) {
  const state = { reads: 0, maxInFlight: 0, inFlight: 0 }
  const reader: PositionalReader = {
    async read(buf, off, len, pos) {
      state.reads++
      state.maxInFlight = Math.max(state.maxInFlight, ++state.inFlight)
      if (o.latency) await wait(o.latency)
      else await tick()
      state.inFlight--
      if (o.failAt !== undefined && pos >= o.failAt) throw new Error('read blew up')
      const end = o.truncateAt !== undefined ? Math.min(data.length, o.truncateAt) : data.length
      if (pos >= end) return 0
      // A server is allowed to answer with less than was asked for.
      const give = o.shortAt !== undefined && pos >= o.shortAt ? Math.min(len, 7) : len
      const n = Math.min(give, end - pos)
      data.copy(buf, off, pos, pos + n)
      return n
    }
  }
  return { reader, state }
}

/** A sink that reconstructs the file from whatever order the chunks arrive in. */
function sink(size: number, o: { failAt?: number } = {}) {
  const out = Buffer.alloc(size)
  const written = new Set<number>()
  let bytes = 0
  const writer: PositionalWriter = {
    async write(buf, off, len, pos) {
      await tick()
      if (o.failAt !== undefined && pos >= o.failAt) throw new Error('write blew up')
      buf.copy(out, pos, off, off + len)
      for (let i = 0; i < len; i++) written.add(pos + i)
      bytes += len
    }
  }
  return { writer, out, written, bytes: () => bytes }
}

// ── A whole file arrives intact, and every byte is accounted for ─────────────────────────
{
  const data = pattern(CHUNK * 20 + 137)
  const src = source(data)
  const dst = sink(data.length)
  let reported = 0
  const { done } = copyPositional(src.reader, dst.writer, {
    size: data.length, chunkSize: CHUNK, concurrency: 8, onBytes: (n) => (reported += n)
  })
  await done
  assert.ok(dst.out.equals(data), 'the copied bytes do not match the source')
  assert.equal(reported, data.length, 'progress did not add up to the file size')
  assert.equal(dst.written.size, data.length, 'a byte of the destination was never written')
}

// ── ...and it really is pipelined. This is the whole point of the file. ──────────────────
{
  const data = pattern(CHUNK * 40)
  const src = source(data, { latency: 5 })
  const dst = sink(data.length)
  const { done } = copyPositional(src.reader, dst.writer, {
    size: data.length, chunkSize: CHUNK, concurrency: 16, onBytes: () => {}
  })
  await done
  assert.ok(src.state.maxInFlight >= 12, `only ${src.state.maxInFlight} requests were ever in flight — this is the serialised behaviour we replaced`)
  assert.ok(src.state.maxInFlight <= 16, `${src.state.maxInFlight} exceeds the concurrency cap`)
}

// ── Concurrency never costs more buffers than the file needs ─────────────────────────────
{
  const data = pattern(CHUNK) // one chunk
  const src = source(data)
  const dst = sink(data.length)
  const { done } = copyPositional(src.reader, dst.writer, {
    size: data.length, chunkSize: CHUNK, concurrency: 64, onBytes: () => {}
  })
  await done
  assert.equal(src.state.maxInFlight, 1, 'a one-chunk file must not open 64 requests')
  assert.ok(dst.out.equals(data))
}

// ── An empty file still completes (and creates nothing to copy) ──────────────────────────
{
  const src = source(Buffer.alloc(0))
  const dst = sink(0)
  let reported = 0
  const { done } = copyPositional(src.reader, dst.writer, {
    size: 0, chunkSize: CHUNK, concurrency: 8, onBytes: (n) => (reported += n)
  })
  await done
  assert.equal(reported, 0)
  assert.equal(src.state.reads, 0)
}

// ── Short reads are refilled, not left as holes in the destination ───────────────────────
{
  const data = pattern(CHUNK * 6)
  const src = source(data, { shortAt: 0 }) // every read answers with 7 bytes
  const dst = sink(data.length)
  const { done } = copyPositional(src.reader, dst.writer, {
    size: data.length, chunkSize: CHUNK, concurrency: 4, onBytes: () => {}
  })
  await done
  assert.ok(dst.out.equals(data), 'short reads left the destination corrupted')
  assert.equal(dst.written.size, data.length)
}

// ── A source that ends early stops the copy instead of writing garbage ───────────────────
{
  const data = pattern(CHUNK * 10)
  const src = source(data, { truncateAt: CHUNK * 3 })
  const dst = sink(data.length)
  let reported = 0
  const { done } = copyPositional(src.reader, dst.writer, {
    size: data.length, chunkSize: CHUNK, concurrency: 4, onBytes: (n) => (reported += n)
  })
  await done
  assert.equal(reported, CHUNK * 3, `copied ${reported}, expected to stop at the real end`)
  assert.ok(dst.out.subarray(0, CHUNK * 3).equals(data.subarray(0, CHUNK * 3)))
}

// ── Pause holds, and only the requests already on the wire may land ──────────────────────
{
  const data = pattern(CHUNK * 200)
  const src = source(data, { latency: 4 })
  const dst = sink(data.length)
  let reported = 0
  const { done, controls } = copyPositional(src.reader, dst.writer, {
    size: data.length, chunkSize: CHUNK, concurrency: 8, onBytes: (n) => (reported += n)
  })

  await wait(40)
  assert.ok(reported > 0, 'the copy never started')
  const atCall = reported
  controls.pause()
  assert.equal(controls.paused, true)
  await wait(200) // long enough for everything outstanding to drain
  const atPause = reported
  // Only the writes already on the wire may land — at most one per worker. A worker that
  // had claimed a chunk and was still reading it must hold it, not push it out anyway.
  assert.ok(atPause - atCall <= 8 * CHUNK, `pause let ${atPause - atCall} bytes through, more than the 8 in flight`)
  await wait(200)
  assert.equal(reported, atPause, `pause leaked ${reported - atPause} bytes`)
  assert.ok(reported < data.length, 'the whole file went out despite pause')

  controls.resume()
  assert.equal(controls.paused, false)
  await done
  assert.equal(reported, data.length)
  assert.ok(dst.out.equals(data), 'pausing mid-flight corrupted the file')
}

// ── Cancel settles with the caller's own error, promptly ─────────────────────────────────
{
  const data = pattern(CHUNK * 500)
  const src = source(data, { latency: 4 })
  const dst = sink(data.length)
  let reported = 0
  const { done, controls } = copyPositional(src.reader, dst.writer, {
    size: data.length, chunkSize: CHUNK, concurrency: 8, onBytes: (n) => (reported += n)
  })
  await wait(40)
  const reason = new Error('cancelled by the user')
  controls.cancel(reason)
  await assert.rejects(done, (e: Error) => e === reason)
  const atCancel = reported
  await wait(100)
  assert.equal(reported, atCancel, 'requests were still being issued after cancel')
  assert.ok(atCancel < data.length)
}

// ── Cancelling a *paused* copy wakes it rather than hanging forever ──────────────────────
{
  const data = pattern(CHUNK * 200)
  const src = source(data, { latency: 3 })
  const dst = sink(data.length)
  const { done, controls } = copyPositional(src.reader, dst.writer, {
    size: data.length, chunkSize: CHUNK, concurrency: 4, onBytes: () => {}
  })
  await wait(30)
  controls.pause()
  await wait(30)
  const reason = new Error('cancelled while paused')
  controls.cancel(reason)
  await assert.rejects(Promise.race([done, wait(1000).then(() => { throw new Error('cancel hung') })]),
    (e: Error) => e === reason)
}

// ── A read error surfaces, and stops the other workers instead of draining the file ──────
{
  const data = pattern(CHUNK * 400)
  const src = source(data, { latency: 2, failAt: CHUNK * 4 })
  const dst = sink(data.length)
  const { done } = copyPositional(src.reader, dst.writer, {
    size: data.length, chunkSize: CHUNK, concurrency: 8, onBytes: () => {}
  })
  await assert.rejects(done, /read blew up/)
  const after = src.state.reads
  await wait(100)
  assert.equal(src.state.reads, after, 'workers kept reading after the failure')
  assert.ok(after < 400, `read ${after} chunks before giving up — the failure did not stop the others`)
}

// ── A write error surfaces the same way ──────────────────────────────────────────────────
{
  const data = pattern(CHUNK * 100)
  const src = source(data, { latency: 1 })
  const dst = sink(data.length, { failAt: CHUNK * 3 })
  const { done } = copyPositional(src.reader, dst.writer, {
    size: data.length, chunkSize: CHUNK, concurrency: 4, onBytes: () => {}
  })
  await assert.rejects(done, /write blew up/)
}

// ── The defaults are the 2 MiB SSH channel window, which is the next ceiling up ──────────
assert.equal(DEFAULT_CHUNK_SIZE * DEFAULT_CONCURRENCY, 2 * 1024 * 1024)

console.log('sftpTransfer.check.ts ok')
