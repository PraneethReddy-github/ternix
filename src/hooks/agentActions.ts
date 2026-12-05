import type { AgentActivity, AgentKind } from '@shared/index'
import type { Pane } from '@shared/ui'
import { paneActions } from '@/hooks/terminalRegistry'
import { useTabStore, detachedPanes, pendingScrollback } from '@/store/useTabStore'
import { useUiStore } from '@/store/useUiStore'
import { codexStatus } from '@/utils/agentSignal'

export const AGENT_LABELS: Record<AgentKind, string> = { claude: 'Claude Code', codex: 'Codex' }

/**
 * What a pane wants from the user. Agent panes report their turn state; any other pane
 * shows "attention" after a bell or terminal notification arrived while it was out of view.
 */
export function agentStatus(pane: Pane) {
  if (!pane.agentDirectory) return pane.alert ? 'attention' as const : undefined
  if (pane.state === 'error' || pane.state === 'disconnected') return 'unavailable' as const
  if (pane.state === 'connecting' || !pane.agentActivity) return 'pending' as const
  const { status, sequence } = pane.agentActivity
  return status === 'finished' && pane.seenAgentTurn === sequence ? 'idle' as const : status
}

function showTerminals() {
  const ui = useUiStore.getState()
  if (ui.activeView === 'phone' || ui.activeView === 'settings') ui.setView('sessions')
}

function findPane(paneId: string) {
  for (const tab of useTabStore.getState().tabs) {
    const pane = tab.panes.find((p) => p.id === paneId)
    if (pane) return { tab, pane }
  }
  return null
}

/** True when the user can see this pane and it has keyboard focus. */
function paneInView(paneId: string): boolean {
  const store = useTabStore.getState()
  const found = findPane(paneId)
  if (!found || !document.hasFocus()) return false
  const view = useUiStore.getState().activeView
  const shown = found.tab.id === store.groupActive[0] || found.tab.id === store.groupActive[1] || found.tab.id === store.activeTabId
  return shown && view !== 'settings' && view !== 'phone' && found.tab.activePaneId === paneId
}

export function focusPane(tabId: string, paneId: string) {
  const store = useTabStore.getState()
  showTerminals()
  store.setActivePane(tabId, paneId)
  store.setActiveTab(tabId)
  store.seePane(paneId)
  requestAnimationFrame(() => {
    if (useTabStore.getState().getActivePane()?.id === paneId) paneActions(paneId)?.focus()
  })
}

/** Desktop notification, only while Ternix is in the background; clicking it opens the pane. */
function announce(paneId: string, title: string, body: string) {
  if (document.hasFocus() || typeof Notification === 'undefined') return
  const found = findPane(paneId)
  if (!found) return
  const note = new Notification(title, { body: body || found.pane.title })
  note.onclick = () => {
    window.focus()
    focusPane(found.tab.id, paneId)
  }
}

/** Claude Code reported a new state through its hooks. */
export function onAgentActivity(paneId: string, activity: AgentActivity) {
  useTabStore.getState().setAgentActivity(paneId, activity)
  const pane = findPane(paneId)?.pane
  if (!pane || paneInView(paneId)) return
  if (activity.status === 'attention') announce(paneId, `${pane.title} needs you`, 'Waiting for your approval.')
  else if (activity.status === 'finished') announce(paneId, `${pane.title} finished`, 'The turn is complete.')
  else if (activity.status === 'failed') announce(paneId, `${pane.title} stopped`, 'The turn ended with an error.')
}

/** A bell, OSC 9 or OSC 777 notification arrived in a pane. `text` is empty for a bell. */
export function onTerminalSignal(paneId: string, text: string) {
  const store = useTabStore.getState()
  const pane = findPane(paneId)?.pane
  if (!pane) return
  if (pane.agentKind === 'codex') {
    if (!text) return
    const status = codexStatus(text)
    store.setAgentActivity(paneId, { status, sequence: Date.now() })
    if (!paneInView(paneId)) announce(paneId, status === 'attention' ? `${pane.title} needs you` : `${pane.title} finished`, text)
    return
  }
  // Claude Code panes report through hooks, which are more precise than its terminal signals.
  if (pane.agentDirectory || paneInView(paneId)) return
  store.setPaneAlert(paneId, { at: Date.now(), text })
  announce(paneId, `${pane.title} needs attention`, text || 'The terminal rang its bell.')
}

/** The user submitted input to a Codex pane: it is working until it notifies again. */
export function onAgentInput(paneId: string, data: string) {
  const pane = findPane(paneId)?.pane
  if (pane?.agentKind !== 'codex' || !data.includes('\r') || pane.agentActivity?.status === 'working') return
  useTabStore.getState().setAgentActivity(paneId, { status: 'working', sequence: Date.now() })
}

export async function launchAgent(kind: AgentKind, group?: 0 | 1) {
  const store = useTabStore.getState()
  const tabId = group === undefined ? store.activeTabId : store.groupActive[group]
  const ui = useUiStore.getState()
  try {
    const directory = await window.ternix.system.selectDirectory()
    if (!directory) return
    showTerminals()
    const folder = directory.split(/[\\/]/).filter(Boolean).at(-1) ?? directory
    const opts = { protocol: 'local' as const, title: `${AGENT_LABELS[kind]} · ${folder}`, agentDirectory: directory, agentKind: kind, group }
    if (tabId && (store.splitPane(tabId, 'h', opts) || store.splitPane(tabId, 'v', opts))) {
      store.setActiveTab(tabId)
    } else {
      store.newTab(opts)
    }
  } catch (error) {
    ui.notify(error instanceof Error ? error.message : 'Could not open the project folder.', 'error')
  }
}

export function focusNextWaitingAgent() {
  const store = useTabStore.getState()
  const waiting = store.tabs.flatMap((tab) => tab.panes
    .filter((pane) => agentStatus(pane) === 'attention')
    .map((pane) => ({ tabId: tab.id, paneId: pane.id })))
  const here = waiting.findIndex(({ paneId }) => paneId === store.getActivePane()?.id)
  const next = waiting[here + 1] ?? waiting[0]
  if (!next) {
    useUiStore.getState().notify('No agents need attention.')
    return
  }
  focusPane(next.tabId, next.paneId)
}

/** Put every agent pane side by side in one tab, keeping their live sessions. */
export function gatherAgents() {
  const store = useTabStore.getState()
  const ids = store.tabs.flatMap((t) => t.panes.filter((p) => p.agentDirectory).map((p) => p.id))
  // Each terminal remounts in the new tab: keep its session alive and carry its scrollback.
  for (const id of ids) {
    const text = paneActions(id)?.getBuffer?.()
    if (text) pendingScrollback.set(id, text)
    detachedPanes.add(id)
  }
  const error = store.gatherPanes(ids, 'Agents')
  if (error) {
    for (const id of ids) {
      detachedPanes.delete(id)
      pendingScrollback.delete(id)
    }
    useUiStore.getState().notify(error, 'error')
    return
  }
  showTerminals()
}
