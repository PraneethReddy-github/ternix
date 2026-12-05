import { Check, Circle, CircleAlert, CircleDashed, Clock3, OctagonX } from 'lucide-react'
import type { Pane } from '@shared/ui'
import { agentStatus } from '@/hooks/agentActions'

const STATUS = {
  attention: { label: 'Needs attention', icon: CircleAlert, color: 'text-warning', outline: 'ring-warning/60' },
  failed: { label: 'Turn failed', icon: OctagonX, color: 'text-danger', outline: 'ring-danger/55' },
  finished: { label: 'Turn finished', icon: Check, color: 'text-success', outline: 'ring-success/50' },
  working: { label: 'Working', icon: Circle, color: 'text-sky-600 fill-sky-600', outline: 'ring-sky-500/40' },
  idle: { label: 'Idle', icon: Circle, color: 'text-muted', outline: '' },
  pending: { label: 'Ready', icon: Clock3, color: 'text-muted', outline: '' },
  unavailable: { label: 'Agent unavailable', icon: CircleDashed, color: 'text-muted', outline: '' }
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

export function AgentStatus({ status, label = false }: { status?: Status; label?: boolean }) {
  if (!status) return null
  const { label: name, icon: Icon, color } = STATUS[status]
  return (
    <span className="inline-flex min-w-0 items-center gap-1" title={name}>
      <Icon aria-hidden="true" size={12} className={`shrink-0 ${color}`} />
      <span className={label ? 'truncate text-[11px] text-text' : 'sr-only'}>{name}</span>
    </span>
  )
}
