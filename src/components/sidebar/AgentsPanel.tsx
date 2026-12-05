import { Bot, LayoutGrid, Plus, CircleAlert } from 'lucide-react'
import { useTabStore } from '@/store/useTabStore'
import { PanelHeader } from '@/components/layout/Sidebar'
import { AgentStatus } from '@/components/terminal/AgentStatus'
import { agentStatus, focusNextWaitingAgent, focusPane, gatherAgents, launchAgent } from '@/hooks/agentActions'
import { cn } from '@/utils/cn'

// Most urgent first.
const ORDER = ['attention', 'failed', 'finished', 'working', 'pending', 'idle', 'unavailable']

/**
 * Every agent pane and every terminal that rang for attention, across all tabs: the place
 * to see what each one is doing and jump to the one that needs you.
 */
export function AgentsPanel() {
  const tabs = useTabStore((s) => s.tabs)
  const activePaneId = useTabStore((s) => s.getActivePane()?.id)
  const rows = tabs
    .flatMap((tab) => tab.panes.map((pane) => ({ tab, pane, status: agentStatus(pane) })))
    .filter((row) => row.status)
    .sort((a, b) => ORDER.indexOf(a.status!) - ORDER.indexOf(b.status!))
  const agents = rows.filter((row) => row.pane.agentDirectory).length
  const waiting = rows.filter((row) => row.status === 'attention').length

  return (
    <div className="flex flex-col h-full min-h-0">
      <PanelHeader title="Agents">
        <button className="text-muted hover:text-text disabled:opacity-40" title="Gather all agents into one tab" disabled={agents < 2} onClick={gatherAgents}>
          <LayoutGrid size={14} />
        </button>
      </PanelHeader>
      <div className="grid grid-cols-2 gap-1 p-2 border-b border-border">
        <button className="tx-btn flex items-center justify-center gap-1 whitespace-nowrap px-2 text-[12px]" onClick={() => { void launchAgent('claude') }}>
          <Plus size={13} /> Claude Code
        </button>
        <button className="tx-btn flex items-center justify-center gap-1 whitespace-nowrap px-2 text-[12px]" onClick={() => { void launchAgent('codex') }}>
          <Plus size={13} /> Codex
        </button>
        {waiting > 0 && (
          <button className="tx-btn col-span-2 flex items-center justify-center gap-1 text-[12px]" onClick={focusNextWaitingAgent}>
            <CircleAlert size={13} className="text-warning" /> Next that needs you ({waiting})
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {rows.map(({ tab, pane, status }) => (
          <button
            key={pane.id}
            onClick={() => focusPane(tab.id, pane.id)}
            className={cn(
              'w-full text-left rounded-input border border-border p-2 hover:bg-surface-2',
              status === 'attention' && 'border-warning/60',
              pane.id === activePaneId && 'bg-surface-2'
            )}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate flex-1 text-[12px] text-text">{pane.title}</span>
              <AgentStatus status={status} />
            </div>
            <div className="flex items-center gap-1 mt-0.5 min-w-0 text-[11px] text-muted">
              <AgentStatus status={status} label />
              <span className="truncate">· {tab.title}</span>
            </div>
            {pane.alert?.text && <div className="mt-0.5 truncate text-[11px] text-muted" title={pane.alert.text}>{pane.alert.text}</div>}
          </button>
        ))}
        {rows.length === 0 && (
          <div className="text-center text-[12px] text-muted mt-8 px-4 space-y-2">
            <Bot size={28} className="mx-auto text-border" />
            <p>Start Claude Code or Codex here to see when each one is working, needs you, or is done.</p>
            <p>Any other terminal shows up when it rings its bell or sends a notification while you are looking elsewhere.</p>
          </div>
        )}
      </div>
    </div>
  )
}
