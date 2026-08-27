/**
 * Hands out the concurrency slots that gate simultaneous transfers.
 *
 * A slot is a small integer, not just a permit, because it also picks which SFTP channel a
 * transfer runs on: two transfers holding different slots are guaranteed to be on different
 * channels, and so get a flow-control window each instead of sharing one.
 *
 * Releasing hands the slot *directly* to the next waiter rather than freeing it and letting
 * the waiter re-take it. The counter version could overshoot the limit: it decremented, and
 * the woken waiter only incremented a microtask later, so a transfer starting in that gap
 * took the slot too and three-at-a-time briefly ran four.
 */
export class TransferSlots {
  private inUse = new Set<number>()
  private waiters: Array<(slot: number) => void> = []

  constructor(private readonly limit: () => number) {}

  get active(): number {
    return this.inUse.size
  }
  get queued(): number {
    return this.waiters.length
  }

  acquire(): Promise<number> {
    // Read the limit on every call: the setting can change while transfers are running.
    // Guarded because it comes from a user-editable setting, and Math.max(1, NaN) is NaN —
    // which would leave every transfer queued behind a limit no slot can ever satisfy.
    const raw = Math.floor(this.limit())
    const max = Number.isFinite(raw) && raw >= 1 ? raw : 1
    for (let i = 0; i < max; i++) {
      if (!this.inUse.has(i)) {
        this.inUse.add(i)
        return Promise.resolve(i)
      }
    }
    return new Promise<number>((resolve) => this.waiters.push(resolve))
  }

  release(slot: number): void {
    const next = this.waiters.shift()
    // Straight handover — the slot is never unheld, so nothing can slip in and overshoot.
    if (next) next(slot)
    else this.inUse.delete(slot)
  }
}
