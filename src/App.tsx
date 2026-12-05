import { useEffect } from 'react'
import { RootLayout } from '@/components/layout/RootLayout'
import { useSessionStore } from '@/store/useSessionStore'
import { useThemeStore } from '@/store/useThemeStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { useTransferStore } from '@/store/useTransferStore'
import { useTabStore, pendingScrollback } from '@/store/useTabStore'
import { useUiStore } from '@/store/useUiStore'
import { connectSession } from '@/components/sidebar/SessionCard'
import type { AgentKind } from '@shared/index'

// True when this window was opened to adopt a torn-off tab. Such windows must not
// overwrite the main window's "reopen last sessions" snapshot with their single tab.
let isTearoffWindow = false

export default function App() {
  const loadSessions = useSessionStore((s) => s.load)
  const loadTheme = useThemeStore((s) => s.load)
  const loadSettings = useSettingsStore((s) => s.load)
  const subscribeTransfers = useTransferStore((s) => s.subscribe)

  // Keep the vault's idle auto-lock a true idle timer: reset it on user activity
  // (throttled). No-op in keychain mode / when auto-lock is off.
  useEffect(() => {
    let lastPing = 0
    const ping = () => {
      const now = Date.now()
      if (now - lastPing < 30_000) return
      lastPing = now
      window.ternix.vault.activity()
    }
    window.addEventListener('mousedown', ping, true)
    window.addEventListener('keydown', ping, true)
    return () => {
      window.removeEventListener('mousedown', ping, true)
      window.removeEventListener('keydown', ping, true)
    }
  }, [])

  // Persist open tabs so "Reopen last sessions" startup can restore them.
  useEffect(() => {
    let last = ''
    return useTabStore.subscribe((state) => {
      if (isTearoffWindow) return
      const snap = JSON.stringify(
        state.tabs.flatMap((t) => {
          const panes = t.panes.filter((p) => !p.agentDirectory)
          const p = panes.find((x) => x.id === t.activePaneId) ?? panes[0]
          // Agents come back in their own tabs, resuming their conversation.
          const agents = t.panes.filter((a) => a.agentDirectory).map((a) => ({
            sessionId: null,
            protocol: 'local',
            title: a.title,
            agent: { kind: a.agentKind ?? 'claude', directory: a.agentDirectory, resume: a.agentActivity?.sessionId ?? (typeof a.agentResume === 'string' ? a.agentResume : undefined) }
          }))
          return [...(p ? [{ sessionId: p.sessionId, protocol: p.protocol, title: t.title }] : []), ...agents]
        })
      )
      if (snap === last) return
      last = snap
      window.ternix.settings.set('general.lastTabs', snap)
    })
  }, [])

  // A tab dragged from another Ternix window and dropped here: mount it with its live panes.
  useEffect(() => window.ternix.window.onAdoptTab(({ tab, scrollback }) => {
    for (const [paneId, text] of Object.entries(scrollback)) pendingScrollback.set(paneId, text)
    useTabStore.getState().adoptTab(tab)
  }), [])

  useEffect(() => {
    (async () => {
      await loadSettings()
      await loadTheme()
      await loadSessions()
      subscribeTransfers()

      // Tab tear-off: this window was opened to adopt a live tab from another
      // window — mount it (same pane ids, connections re-attach) and skip the
      // normal startup behavior.
      const tearoff = await window.ternix.window.getTearoffTab().catch(() => null)
      if (tearoff) {
        isTearoffWindow = true
        for (const [paneId, text] of Object.entries(tearoff.scrollback)) pendingScrollback.set(paneId, text)
        useTabStore.getState().adoptTab(tearoff.tab)
        return
      }

      // Startup behavior.
      const openBlank = () => {
        if (useTabStore.getState().tabs.length === 0) useTabStore.getState().newTab({ protocol: 'local', title: 'Local Shell' })
      }
      const behavior = useSettingsStore.getState().get('general.startupBehavior')
      if (behavior === 'reopen') {
        let opened = 0
        try {
          const saved = JSON.parse(useSettingsStore.getState().get('general.lastTabs') || '[]') as {
            sessionId: number | null
            protocol: string
            title: string
            agent?: { kind: AgentKind; directory: string; resume?: string }
          }[]
          const sessions = useSessionStore.getState().sessions
          for (const t of saved) {
            if (t.agent) {
              const { kind, directory, resume } = t.agent
              useTabStore.getState().newTab({ protocol: 'local', title: t.title, agentDirectory: directory, agentKind: kind, agentResume: kind === 'codex' ? true : resume }); opened++
            } else if (t.sessionId != null) {
              const s = sessions.find((x) => x.id === t.sessionId)
              if (s) { connectSession(s, useTabStore); opened++ }
            } else if (t.protocol === 'local') {
              useTabStore.getState().newTab({ protocol: 'local', title: t.title || 'Local Shell' }); opened++
            }
          }
        } catch { /* corrupt snapshot → fall through to blank */ }
        if (opened === 0) openBlank()
      } else if (behavior === 'picker') {
        useUiStore.getState().setPaletteOpen(true) // command palette lists saved sessions
      } else {
        openBlank()
      }

      // Auto update check
      if (useSettingsStore.getState().getBool('updates.autoCheck')) {
        window.ternix.updates.check().then((res) => {
          if (res.available) {
            useUiStore.getState().notify(`Update v${res.version} is available`, 'info', {
              label: 'View',
              onClick: () => useUiStore.getState().openSettings('updates')
            })
          }
        }).catch(() => { })
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <RootLayout />
}
