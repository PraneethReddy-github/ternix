/**
 * Shortest window (ms) a transfer rate may be measured over. Anything that finishes faster
 * is reported as if it took this long — under-stating a blink-long transfer beats dividing
 * by a millisecond and claiming 500 MB/s.
 */
export const MIN_RATE_WINDOW_MS = 250

/**
 * How far back {@link RateMeter} looks. Long enough to ride out a stalled SFTP round trip
 * (one request is in flight at a time, so a slow link produces a sample every few hundred
 * ms at best), short enough that the number still tracks what the link is doing now.
 */
export const RATE_WINDOW_MS = 3000

/**
 * Throughput over a span, in bytes/second.
 *
 * The floor exists because a file smaller than one SFTP chunk arrives in a single ~1 ms
 * page-cached read, and delta/0.001s reported hundreds of MB/s off a local disk read. That
 * was the only sample such a file ever produced, and the status bar sums the per-file rate
 * across every concurrent transfer — which is why 30-40 small files read as 500 MB/s while
 * large ones (many samples, self-correcting) looked right.
 */
export function bytesPerSecond(transferred: number, elapsedMs: number): number {
  if (transferred <= 0) return 0
  return Math.round(transferred / (Math.max(elapsedMs, MIN_RATE_WINDOW_MS) / 1000))
}

/**
 * Live transfer rate over a sliding window.
 *
 * Feeding {@link bytesPerSecond} the whole transfer — total bytes over total elapsed —
 * gives an average, and an average over a multi-gigabyte upload stops moving: past the
 * first minute a fresh second of data shifts it by well under a percent, so the number
 * freezes on screen and keeps reporting a rate the link left behind long ago (which is
 * why it disagreed with the live RX/TX figures in the status bar). Measuring only the
 * last {@link RATE_WINDOW_MS} tracks the link instead, and keeps the floor above so a
 * one-sample transfer still cannot claim a fictional rate.
 */
export class RateMeter {
  private samples: Array<{ at: number; bytes: number }> = []

  constructor(private readonly windowMs: number = RATE_WINDOW_MS) {}

  /**
   * Start (or restart) the window from `bytes` already transferred. Resuming a paused
   * transfer must reset: otherwise the first sample after the pause divides the bytes
   * moved since by however long the user sat on Pause, and reads as a near-zero rate.
   */
  reset(at: number, bytes = 0): void {
    this.samples = [{ at, bytes }]
  }

  /** Record the running total transferred so far. */
  record(at: number, bytes: number): void {
    this.samples.push({ at, bytes })
    // Keep the newest sample that has already aged past the cutoff — it is the window's
    // left edge. Dropping it too would collapse the window onto the last chunk or two and
    // make the rate lurch with every round trip.
    const cutoff = at - this.windowMs
    let first = 0
    while (first + 1 < this.samples.length && this.samples[first + 1].at <= cutoff) first++
    if (first > 0) this.samples.splice(0, first)
  }

  /** Bytes/second across the window, or 0 until there is something to measure. */
  rate(): number {
    const first = this.samples[0]
    const last = this.samples[this.samples.length - 1]
    if (!first || !last) return 0
    return bytesPerSecond(last.bytes - first.bytes, last.at - first.at)
  }
}
