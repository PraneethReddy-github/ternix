import type { Pane } from '@shared/ui'
import { agentStatus } from '@/hooks/agentActions'
import { cn } from '@/utils/cn'

const STATUS = {
  attention: { label: 'Needs you', dot: 'bg-warning', outline: 'ring-warning/60' },
  failed: { label: 'Turn failed', dot: 'bg-danger', outline: 'ring-danger/55' },
  finished: { label: 'Finished', dot: 'bg-success', outline: 'ring-success/50' },
  working: { label: 'Working', dot: 'bg-sky-500 tx-pulse', outline: 'ring-sky-500/40' },
  idle: { label: 'Idle', dot: 'bg-muted/60', outline: '' },
  pending: { label: 'Ready', dot: 'bg-muted/60', outline: '' },
  unavailable: { label: 'Agent unavailable', dot: 'border border-muted', outline: '' }
}

type Status = keyof typeof STATUS
const priority = Object.keys(STATUS) as Status[]

export function tabAgentStatus(panes: Pane[]): Status | undefined {
  const statuses = panes.map(agentStatus)
  return priority.find((status) => statuses.includes(status))
}

export function agentOutline(pane: Pane): string | undefined {
  const status = agentStatus(pane)
  return status && STATUS[status].outline
}

/** A coloured dot for the state; `label` also writes the state out beside it. */
export function AgentStatus({ status, label = false }: { status?: Status; label?: boolean }) {
  if (!status) return null
  const { label: name, dot } = STATUS[status]
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5" title={name}>
      <span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-full', dot)} />
      <span className={label ? 'truncate text-[11px] text-text' : 'sr-only'}>{name}</span>
    </span>
  )
}
