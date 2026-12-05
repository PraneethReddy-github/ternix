import { useEffect, useState } from 'react'
import { Bot, LayoutGrid, Plus, CircleAlert, GitBranch } from 'lucide-react'
import type { PaneContext } from '@shared/index'
import { useTabStore } from '@/store/useTabStore'
import { PanelHeader } from '@/components/layout/Sidebar'
import { AgentStatus } from '@/components/terminal/AgentStatus'
import { agentKindOf, agentStatus, focusNextWaitingAgent, focusPane, gatherAgents, launchAgent } from '@/hooks/agentActions'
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
  const agents = rows.filter((row) => agentKindOf(row.pane)).length
  const waiting = rows.filter((row) => row.status === 'attention').length

  // Folder, branch and ports of the local panes listed, refreshed while the view is open.
  const [context, setContext] = useState<Record<string, PaneContext>>({})
  const localPanes = JSON.stringify(Object.fromEntries(rows.filter((r) => r.pane.protocol === 'local').map((r) => [r.pane.id, r.pane.agentDirectory ?? null])))
  useEffect(() => {
    const dirs = JSON.parse(localPanes) as Record<string, string | null>
    if (!Object.keys(dirs).length) return
    let alive = true
    const load = () => window.ternix.terminal.context(dirs).then((c) => { if (alive) setContext(c) }).catch(() => { })
    load()
    const timer = setInterval(load, 3000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [localPanes])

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
            <PaneDetails context={context[pane.id]} />
          </button>
        ))}
        {rows.length === 0 && (
          <div className="text-center text-[12px] text-muted mt-8 px-4 space-y-2">
            <Bot size={28} className="mx-auto text-border" />
            <p>Start an agent to see when it needs you.</p>
          </div>
        )}
      </div>
    </div>
  )
}

function PaneDetails({ context }: { context?: PaneContext }) {
  if (!context?.cwd && !context?.ports.length) return null
  const folder = context.cwd?.split(/[\\/]/).filter(Boolean).at(-1)
  return (
    <div className="mt-1 flex items-center gap-2 min-w-0 text-[11px] text-muted" title={context.cwd}>
      {context.branch && (
        <span className="flex items-center gap-0.5 min-w-0 shrink">
          <GitBranch size={11} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{context.branch}</span>
        </span>
      )}
      {folder && <span className="truncate shrink">{folder}</span>}
      {context.ports.length > 0 && (
        <span className="shrink-0 font-mono" title={`Listening on ${context.ports.join(', ')}`}>
          {context.ports.slice(0, 3).map((p) => `:${p}`).join(' ')}{context.ports.length > 3 ? ' …' : ''}
        </span>
      )}
    </div>
  )
}
