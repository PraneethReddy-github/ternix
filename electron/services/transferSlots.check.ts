// Self-check for the transfer concurrency gate.
// Run: node --experimental-strip-types electron/services/transferSlots.check.ts
import assert from 'node:assert/strict'
import { TransferSlots } from './transferSlots.ts'

const tick = () => new Promise((r) => setImmediate(r))

// ── Slots are distinct, so two transfers never land on the same SFTP channel ─────────────
{
  const slots = new TransferSlots(() => 3)
  const held = [await slots.acquire(), await slots.acquire(), await slots.acquire()]
  assert.equal(new Set(held).size, 3, `handed out duplicates: ${held}`)
  assert.deepEqual([...held].sort(), [0, 1, 2], 'slots should be the lowest free indices')
  assert.equal(slots.active, 3)
}

// ── Past the limit, callers queue ────────────────────────────────────────────────────────
{
  const slots = new TransferSlots(() => 2)
  const a = await slots.acquire()
  const b = await slots.acquire()
  let third: number | null = null
  const pending = slots.acquire().then((s) => (third = s))
  await tick()
  assert.equal(third, null, 'a third transfer started while the limit was 2')
  assert.equal(slots.queued, 1)
  slots.release(a)
  await pending
  assert.equal(third, a, 'the freed slot should go straight to the waiter')
  assert.equal(slots.active, 2)
  slots.release(b)
  slots.release(third!)
  assert.equal(slots.active, 0)
}

// ── The bug this replaced: release() must not leave the slot unheld for a microtask, or a
//    transfer starting in the gap takes it too and the limit is exceeded. ────────────────
{
  const slots = new TransferSlots(() => 3)
  const held = [await slots.acquire(), await slots.acquire(), await slots.acquire()]
  const queued = slots.acquire() // waiter
  slots.release(held[0]) // hands straight over
  const sneak = slots.acquire() // a brand-new transfer racing the handover
  let sneaked = false
  sneak.then(() => (sneaked = true))
  await tick()
  await queued
  assert.equal(sneaked, false, 'a fourth transfer got a slot while three were held')
  assert.equal(slots.active, 3, `${slots.active} transfers running with a limit of 3`)
}

// ── Never blocks everything when the setting is nonsense ─────────────────────────────────
{
  for (const bad of [0, -5, Number.NaN]) {
    const slots = new TransferSlots(() => bad)
    assert.equal(await slots.acquire(), 0, `limit ${bad} must still allow one transfer`)
  }
}

// ── Raising the limit mid-flight lets queued transfers through on the next acquire ───────
{
  let max = 1
  const slots = new TransferSlots(() => max)
  const a = await slots.acquire()
  max = 3
  const b = await slots.acquire()
  assert.notEqual(a, b)
  assert.equal(slots.active, 2)
}

// ── Lowering it mid-flight does not strand the slots already handed out ──────────────────
{
  let max = 3
  const slots = new TransferSlots(() => max)
  const held = [await slots.acquire(), await slots.acquire(), await slots.acquire()]
  max = 1
  for (const s of held) slots.release(s)
  assert.equal(slots.active, 0, 'shrinking the limit leaked slots')
  assert.equal(await slots.acquire(), 0)
}

console.log('transferSlots.check.ts ok')
