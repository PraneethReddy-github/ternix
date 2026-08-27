import { useEffect, useRef, useState } from 'react'
import { FileWarning } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import type { ConflictAction } from '@/store/useUiStore'

/**
 * What to do about a file that already exists at the destination.
 *
 * Three buttons rather than a yes/no, because "overwrite?" was never the only question —
 * and an "apply to the rest" checkbox, because answering it thirty times for a thirty-file
 * drop is not a decision, it is a chore.
 */
export function TransferConflictDialog({
  name,
  remaining,
  onResolve,
  onClose
}: {
  name: string
  remaining: number
  onResolve: (action: ConflictAction, applyToAll: boolean) => void
  onClose: () => void
}) {
  const [applyToAll, setApplyToAll] = useState(false)
  const answered = useRef(false)

  const answer = (action: ConflictAction): void => {
    answered.current = true
    onResolve(action, applyToAll)
    onClose()
  }

  // Dismissing with Esc or the X is a decision too — without this the transfer loop would
  // sit waiting on a promise nobody is ever going to settle.
  useEffect(() => {
    return () => {
      if (!answered.current) onResolve('cancel', false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <Modal
      title="File already exists"
      onClose={onClose}
      width={470}
      footer={
        <>
          <button className="tx-btn-ghost" onClick={() => answer('cancel')}>
            Cancel
          </button>
          <button className="tx-btn-ghost border border-border" onClick={() => answer('skip')}>
            Skip
          </button>
          <button className="tx-btn-ghost border border-border" onClick={() => answer('rename')}>
            Keep both
          </button>
          <button className="tx-btn-primary" onClick={() => answer('overwrite')} autoFocus>
            Overwrite
          </button>
        </>
      }
    >
      <div className="flex gap-3">
        <FileWarning size={20} className="text-warning shrink-0 mt-0.5" />
        <div className="min-w-0">
          <div className="text-[13px] text-text break-all">
            &ldquo;{name}&rdquo; already exists in the destination.
          </div>
          <div className="text-[12px] text-muted mt-1">
            <b>Keep both</b> adds a number to the new copy.
          </div>
        </div>
      </div>

      {remaining > 0 && (
        <label className="flex items-center gap-2 mt-4 pt-3 border-t border-border cursor-pointer select-none">
          <input
            type="checkbox"
            checked={applyToAll}
            onChange={(e) => setApplyToAll(e.target.checked)}
            className="accent-[var(--tx-accent)]"
          />
          <span className="text-[12px] text-muted">
            Do the same for the {remaining} remaining {remaining === 1 ? 'file' : 'files'}
          </span>
        </label>
      )}
    </Modal>
  )
}
