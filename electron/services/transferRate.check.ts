// Self-check for transfer rate measurement.
// Run: node --experimental-strip-types electron/services/transferRate.check.ts
import assert from 'node:assert/strict'
import { bytesPerSecond, MIN_RATE_WINDOW_MS, RATE_WINDOW_MS, RateMeter } from './transferRate.ts'

// ---- bytesPerSecond ----

// The reported bug: a 40 KB file read from page cache in 1 ms must not read as 40 MB/s.
// Floored to the 250 ms window it reports ~160 KB/s — an understatement, never a fiction.
assert.equal(bytesPerSecond(40_960, 1), 163_840)
assert.ok(bytesPerSecond(40_960, 1) < 1_000_000, 'sub-millisecond reads must never report MB/s')

// A whole SFTP chunk landing in one event was the worst offender (260 MB/s before).
assert.ok(bytesPerSecond(260_096, 1) < 1_100_000)

// 30 concurrent small files must stay in a plausible total, not sum to hundreds of MB/s.
const batch = [...Array(30)].reduce((sum) => sum + bytesPerSecond(40_960, 2), 0)
assert.ok(batch < 10_000_000, `30 small files summed to ${batch} B/s`)

// Past the floor it is a plain average: 10 MB in 2 s is 5 MB/s.
assert.equal(bytesPerSecond(10 * 1024 * 1024, 2000), 5 * 1024 * 1024)

// Exactly at the floor, no clamping applies.
assert.equal(bytesPerSecond(1000, MIN_RATE_WINDOW_MS), 4000)

// Degenerate inputs report nothing rather than Infinity/NaN reaching the UI.
assert.equal(bytesPerSecond(0, 0), 0)
assert.equal(bytesPerSecond(-1, 100), 0)
assert.ok(Number.isFinite(bytesPerSecond(1, 0)))

// ---- RateMeter ----

const CHUNK = 256 * 1024 - 2 * 1024

/** Feed `ms` of transfer at `bps`, one chunk at a time, starting at `t0`. */
function run(meter: RateMeter, t0: number, ms: number, bps: number, from = 0): { at: number; bytes: number } {
  const step = Math.round((CHUNK / bps) * 1000)
  let at = t0
  let bytes = from
  for (const end = t0 + ms; at + step <= end; ) {
    at += step
    bytes += CHUNK
    meter.record(at, bytes)
  }
  return { at, bytes }
}

// Nothing measured yet is 0, not NaN.
assert.equal(new RateMeter().rate(), 0)
{
  const m = new RateMeter()
  m.reset(0, 0)
  assert.equal(m.rate(), 0, 'a lone sample has no span to measure')
}

// The bug this class exists for: a big file that slows down mid-flight must report the
// *new* rate, not an average still weighed down by the fast opening minutes. Ten minutes
// at 10 MB/s then thirty seconds at 1 MB/s — the average is still ~9.5 MB/s.
{
  const m = new RateMeter()
  m.reset(0, 0)
  const fast = run(m, 0, 10 * 60_000, 10 * 1024 * 1024)
  const slow = run(m, fast.at, 30_000, 1024 * 1024, fast.bytes)
  const average = bytesPerSecond(slow.bytes, slow.at)
  assert.ok(average > 9 * 1024 * 1024, `average stayed at ${average} B/s — the frozen number`)
  assert.ok(
    Math.abs(m.rate() - 1024 * 1024) < 0.15 * 1024 * 1024,
    `windowed rate should track ~1 MB/s, got ${m.rate()}`
  )
}

// And it must not lag on the way up either.
{
  const m = new RateMeter()
  m.reset(0, 0)
  const slow = run(m, 0, 5 * 60_000, 1024 * 1024)
  const fast = run(m, slow.at, 30_000, 20 * 1024 * 1024, slow.bytes)
  assert.ok(m.rate() > 15 * 1024 * 1024, `windowed rate should have caught up, got ${m.rate()}`)
  assert.ok(bytesPerSecond(fast.bytes, fast.at) < 4 * 1024 * 1024, 'the average would still be crawling')
}

// A steady link reads as that speed, and the window never grows past RATE_WINDOW_MS.
{
  const m = new RateMeter()
  m.reset(0, 0)
  const end = run(m, 0, 60_000, 5 * 1024 * 1024)
  assert.ok(Math.abs(m.rate() - 5 * 1024 * 1024) < 0.1 * 1024 * 1024, `got ${m.rate()}`)
  assert.ok((m as any).samples.length < 200, 'the window must prune, not grow for the whole transfer')
  assert.ok(end.at - (m as any).samples[0].at <= RATE_WINDOW_MS + 1000)
}

// A single-chunk file still gets the floor, exactly as the plain average did.
{
  const m = new RateMeter()
  m.reset(0, 0)
  m.record(1, 40_960)
  assert.equal(m.rate(), 163_840)
}

// Pause: resume() resets, so sitting on Pause for a minute does not report 0 B/s after.
{
  const m = new RateMeter()
  m.reset(0, 0)
  const before = run(m, 0, 10_000, 5 * 1024 * 1024)
  const resumedAt = before.at + 60_000
  m.reset(resumedAt, before.bytes)
  const after = run(m, resumedAt, 5000, 5 * 1024 * 1024, before.bytes)
  assert.ok(Math.abs(m.rate() - 5 * 1024 * 1024) < 0.1 * 1024 * 1024, `after resume: ${m.rate()}`)
  assert.ok(after.bytes > before.bytes)
}

// Without that reset the pause is inside the window and the rate collapses — the reason
// resumeFn calls reset() rather than letting the gap age out on its own.
{
  const m = new RateMeter()
  m.reset(0, 0)
  const before = run(m, 0, 10_000, 5 * 1024 * 1024)
  m.record(before.at + 60_000, before.bytes + CHUNK)
  assert.ok(m.rate() < 100_000, `stale window should read low, got ${m.rate()}`)
}

// A stalled link decays towards zero instead of holding the last good number.
{
  const m = new RateMeter()
  m.reset(0, 0)
  const end = run(m, 0, 10_000, 5 * 1024 * 1024)
  m.record(end.at + 30_000, end.bytes) // heartbeat, no new bytes
  assert.equal(m.rate(), 0)
}

console.log('transferRate.check.ts ok')
