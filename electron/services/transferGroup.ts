import type { TransferProgress } from '@shared/index'

/** The bits of a running transfer a group needs to steer. Matches `ActiveTransfer`. */
export interface GroupChild {
  pauseFn?: () => void
  resumeFn?: () => void
  destroyFn?: () => void
}

export type GroupStatus = TransferProgress['status']

/**
 * A whole folder as one transfer.
 *
 * Folders used to queue one row per file, so copying a tree put thousands of entries in the
 * renderer's store — each ticking five times a second — and offered no answer to the only
 * questions worth asking: how far along is the folder, and how long is left. This owns the
 * aggregate, and fans Pause/Resume/Cancel out to whichever files happen to be running.
 *
 * Deliberately free of any IPC: the caller supplies `onChange` and does the emitting, which
 * is what lets the whole thing be driven from a self-check.
 */
export class TransferGroup {
  transferred = 0
  total = 0
  files = 0
  done = 0
  failed = 0
  /** Name of the file most recently started, for the "copying x…" line. */
  current = ''

  private children = new Set<GroupChild>()
  private state: GroupStatus = 'pending'
  private settled = false

  constructor(private readonly onChange: (final: boolean) => void) {}

  get status(): GroupStatus {
    return this.state
  }
  get cancelled(): boolean {
    return this.state === 'cancelled'
  }
  get paused(): boolean {
    return this.state === 'paused'
  }
  get running(): number {
    return this.children.size
  }

  /** Called once the tree has been walked and the size is known. */
  plan(totalBytes: number, fileCount: number): void {
    this.total = totalBytes
    this.files = fileCount
    this.onChange(false)
  }

  /**
   * Register a file that has just started. A group paused (or cancelled) while files were
   * still queued must not let the next one slip through running.
   */
  adopt(child: GroupChild, name: string): void {
    this.current = name
    this.children.add(child)
    if (this.state === 'cancelled') child.destroyFn?.()
    else if (this.state === 'paused') child.pauseFn?.()
    else if (this.state === 'pending') this.state = 'active'
    this.onChange(false)
  }

  addBytes(n: number): void {
    this.transferred += n
    if (this.state === 'pending') this.state = 'active'
  }

  /** A file finished, one way or another. */
  release(child: GroupChild, outcome: 'done' | 'failed' | 'cancelled'): void {
    this.children.delete(child)
    if (outcome === 'done') this.done++
    else if (outcome === 'failed') this.failed++
    this.onChange(false)
  }

  pause(): void {
    if (this.state !== 'active') return
    this.state = 'paused'
    for (const c of this.children) c.pauseFn?.()
    this.onChange(false)
  }

  resume(): void {
    if (this.state !== 'paused') return
    this.state = 'active'
    for (const c of this.children) c.resumeFn?.()
    this.onChange(false)
  }

  cancel(): void {
    if (this.settled || this.state === 'cancelled') return
    this.state = 'cancelled'
    for (const c of this.children) c.destroyFn?.()
    this.onChange(false)
  }

  /**
   * Close the group out. A cancel wins over everything, then any failure; only a folder
   * where every file landed reports done.
   */
  settle(error?: string): GroupStatus {
    if (this.settled) return this.state
    this.settled = true
    if (this.state !== 'cancelled') {
      this.state = error || this.failed > 0 ? 'error' : 'done'
      // Byte counts drift when a file is skipped or its size changed under us; a folder
      // that finished cleanly should still read 100%.
      if (this.state === 'done') this.transferred = this.total
    }
    this.onChange(true)
    return this.state
  }
}
