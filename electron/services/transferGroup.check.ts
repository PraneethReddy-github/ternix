// Self-check for folder transfers reported as one queue row.
// Run: node --experimental-strip-types electron/services/transferGroup.check.ts
import assert from 'node:assert/strict'
import { TransferGroup, type GroupChild } from './transferGroup.ts'

/** A stand-in for one running file, recording what the group told it to do. */
function child(): GroupChild & { log: string[] } {
  const log: string[] = []
  return { log, pauseFn: () => log.push('pause'), resumeFn: () => log.push('resume'), destroyFn: () => log.push('cancel') }
}

// ── The happy path: five files, one row, 100% at the end ─────────────────────────────────
{
  let emits = 0
  let finals = 0
  const g = new TransferGroup((final) => { emits++; if (final) finals++ })
  assert.equal(g.status, 'pending', 'a folder is pending while its tree is still being walked')

  g.plan(5000, 5)
  assert.equal(g.total, 5000)
  assert.equal(g.files, 5)
  assert.equal(g.status, 'pending', 'planning alone has not moved any bytes')

  for (let i = 0; i < 5; i++) {
    const c = child()
    g.adopt(c, `file-${i}.bin`)
    assert.equal(g.status, 'active')
    assert.equal(g.current, `file-${i}.bin`)
    g.addBytes(1000)
    g.release(c, 'done')
  }
  assert.equal(g.done, 5)
  assert.equal(g.running, 0)
  assert.equal(g.settle(), 'done')
  assert.equal(g.transferred, 5000)
  assert.equal(finals, 1, 'exactly one final emit')
  assert.ok(emits > 1)
}

// ── Bytes that do not quite add up still land on 100% when nothing failed ────────────────
{
  const g = new TransferGroup(() => {})
  g.plan(1000, 2)
  g.addBytes(300) // e.g. a file shrank between the walk and the copy
  assert.equal(g.settle(), 'done')
  assert.equal(g.transferred, 1000, 'a clean folder must not be left showing 30%')
}

// ── One bad file makes the folder an error, and does not fake 100% ───────────────────────
{
  const g = new TransferGroup(() => {})
  g.plan(2000, 2)
  const a = child(); g.adopt(a, 'a'); g.addBytes(1000); g.release(a, 'done')
  const b = child(); g.adopt(b, 'b'); g.release(b, 'failed')
  assert.equal(g.settle(), 'error')
  assert.equal(g.done, 1)
  assert.equal(g.failed, 1)
  assert.equal(g.transferred, 1000, 'a folder with a failure must not claim every byte landed')
}

// ── Pause and resume reach every file that is actually running ───────────────────────────
{
  const g = new TransferGroup(() => {})
  g.plan(3000, 3)
  const a = child(); const b = child()
  g.adopt(a, 'a'); g.adopt(b, 'b')
  g.pause()
  assert.equal(g.status, 'paused')
  assert.deepEqual(a.log, ['pause'])
  assert.deepEqual(b.log, ['pause'])
  g.pause() // idempotent
  assert.deepEqual(a.log, ['pause'])
  g.resume()
  assert.deepEqual(a.log, ['pause', 'resume'])
  assert.equal(g.status, 'active')
}

// ── The one that is easy to get wrong: a file that starts *while the folder is paused*
//    must start paused, or pausing a 500-file copy only pauses the three in flight. ──────
{
  const g = new TransferGroup(() => {})
  g.plan(5000, 5)
  const running = child()
  g.adopt(running, 'running')
  g.pause()
  const late = child()
  g.adopt(late, 'late')
  assert.deepEqual(late.log, ['pause'], 'a file queued behind the pause started running anyway')
  assert.equal(g.status, 'paused', 'adopting a file must not un-pause the folder')
  g.resume()
  assert.deepEqual(late.log, ['pause', 'resume'])
}

// ── Same for cancel: nothing may start after the user cancels the folder ─────────────────
{
  const g = new TransferGroup(() => {})
  g.plan(5000, 5)
  const a = child()
  g.adopt(a, 'a')
  g.cancel()
  assert.deepEqual(a.log, ['cancel'])
  assert.equal(g.cancelled, true)
  const late = child()
  g.adopt(late, 'late')
  assert.deepEqual(late.log, ['cancel'], 'a file started after the folder was cancelled')
  g.release(a, 'cancelled')
  g.release(late, 'cancelled')
  assert.equal(g.done, 0)
  assert.equal(g.failed, 0, 'a cancelled file is not a failed one')
  assert.equal(g.settle(), 'cancelled', 'cancel outranks everything')
}

// ── A cancelled folder stays cancelled even if some files had already finished ───────────
{
  const g = new TransferGroup(() => {})
  g.plan(3000, 3)
  const a = child(); g.adopt(a, 'a'); g.addBytes(1000); g.release(a, 'done')
  g.cancel()
  assert.equal(g.settle(), 'cancelled')
  assert.equal(g.transferred, 1000, 'a cancelled folder must not be shown as complete')
}

// ── settle() is final: a late cancel cannot reopen a finished folder ─────────────────────
{
  let finals = 0
  const g = new TransferGroup((final) => final && finals++)
  g.plan(100, 1)
  const a = child(); g.adopt(a, 'a'); g.addBytes(100); g.release(a, 'done')
  assert.equal(g.settle(), 'done')
  g.cancel()
  assert.equal(g.status, 'done')
  assert.equal(g.settle(), 'done')
  assert.equal(finals, 1, 'settling twice emitted two final rows')
}

// ── An explicit error message wins over a clean file count ───────────────────────────────
{
  const g = new TransferGroup(() => {})
  g.plan(100, 1)
  assert.equal(g.settle('the tree could not be walked'), 'error')
}

console.log('transferGroup.check.ts ok')
