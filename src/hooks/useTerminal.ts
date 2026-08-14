import { useEffect, useRef } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { SearchAddon } from '@xterm/addon-search'
import { Unicode11Addon } from '@xterm/addon-unicode11'
import type { Pane } from '@shared/ui'
import { useTabStore, detachedPanes, pendingScrollback } from '@/store/useTabStore'
import { useThemeStore } from '@/store/useThemeStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { useUiStore } from '@/store/useUiStore'
import { ensureVaultUnlocked } from '@/utils/vaultGuard'
import { toXtermTheme } from '@/themes'

let audioCtx: AudioContext | null = null
/** Short terminal bell tone via WebAudio (no asset needed). */
function playBeep() {
  try {
    audioCtx ??= new AudioContext()
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.frequency.value = 880
    gain.gain.value = 0.05
    osc.connect(gain).connect(audioCtx.destination)
    osc.start()
    osc.stop(audioCtx.currentTime + 0.12)
  } catch {
    /* audio unavailable */
  }
}
export function remeasureOnFontLoad(term: Terminal, alive: () => boolean, after: () => void): void {
  const family = term.options.fontFamily || 'monospace'
  document.fonts
    .load(`${term.options.fontSize || 14}px ${family}`)
    .catch(() => {
      /* unknown family — the fallback metrics are then already correct */
    })
    .then(() => {
      if (!alive()) return
      term.options.fontFamily = family === 'monospace' ? 'serif' : 'monospace'
      term.options.fontFamily = family
      after()
    })
}

export interface TerminalController {
  containerRef: React.RefObject<HTMLDivElement>
  terminal: React.MutableRefObject<Terminal | null>
  search: React.MutableRefObject<SearchAddon | null>
  fit: () => void
  focus: () => void
  paste: (text: string) => void
  clear: () => void
}

/**
 * Owns the xterm.js instance for a single pane: creation, addon wiring, spawn over IPC,
 * data plumbing, resize → SIGWINCH, and teardown.
 */
export function useTerminal(pane: Pane): TerminalController {
  const containerRef = useRef<HTMLDivElement>(null)
  const terminal = useRef<Terminal | null>(null)
  const fitAddon = useRef<FitAddon | null>(null)
  const search = useRef<SearchAddon | null>(null)
  const setPaneState = useTabStore((s) => s.setPaneState)
  const settings = useSettingsStore

  const fit = () => {
    try {
      const el = containerRef.current
      if (!el || el.clientWidth < 100 || el.clientHeight < 50) return
      fitAddon.current?.fit()
    } catch {
      /* container not measurable yet */
    }
  }
  const focus = () => terminal.current?.focus()
  const paste = (text: string) => terminal.current?.paste(text)
  const clear = () => terminal.current?.clear()

  useEffect(() => {
    if (!containerRef.current) return
    const s = settings.getState()
    const theme = useThemeStore.getState().active()

    const term = new Terminal({
      fontFamily: s.get('appearance.fontFamily'),
      fontSize: s.getNum('appearance.fontSize') || 14,
      lineHeight: Number(s.get('appearance.lineHeight')) || 1.2,
      letterSpacing: Number(s.get('appearance.letterSpacing')) || 0,
      cursorStyle: (s.get('appearance.cursorStyle') as 'block' | 'underline' | 'bar') || 'block',
      cursorBlink: s.getBool('appearance.cursorBlink'),
      scrollback: s.getNum('terminal.scrollback') || 5000,
      allowProposedApi: true,
      macOptionIsMeta: true,
      theme: toXtermTheme(theme),
      wordSeparator: s.get('terminal.wordSeparators')
    })

    const fitA = new FitAddon()
    const searchA = new SearchAddon()
    term.loadAddon(fitA)
    term.loadAddon(searchA)
    // Terminal links → shell.openExternal via IPC (see electron/ipc/system.ts).
    // Surface failures: without the catch, a rejected open is an invisible no-op click.
    term.loadAddon(
      new WebLinksAddon((_e, uri) => {
        window.ternix.system
          .openPath(uri)
          .catch((err: Error) => useUiStore.getState().notify(`Couldn't open ${uri}: ${err.message}`, 'error'))
      })
    )

    const uni = new Unicode11Addon()
    term.loadAddon(uni)
    term.unicode.activeVersion = '11'

    term.open(containerRef.current)
    fitAddon.current = fitA
    search.current = searchA
    terminal.current = term

    // Tab adopted from another window: replay the carried-over scrollback text
    // so the terminal doesn't start blank (the live connection continues from here).
    const carried = pendingScrollback.get(pane.id)
    if (carried) {
      pendingScrollback.delete(pane.id)
      term.write(carried)
    }

    // Optional GPU renderer.
    let isDisposed = false;
    if (s.get('advanced.rendererType') === 'webgl' && s.getBool('advanced.hardwareAcceleration')) {
      import('@xterm/addon-webgl')
        .then(({ WebglAddon }) => {
          if (isDisposed) return;
          try {
            const webgl = new WebglAddon()
            webgl.onContextLoss(() => webgl.dispose())
            term.loadAddon(webgl)
          } catch {
            /* fall back to canvas/dom */
          }
        })
        .catch(() => { })
    }

    fit()
    remeasureOnFontLoad(term, () => !isDisposed, () => {
      fit()
      if (term.cols > 10 && term.rows > 2) {
        window.ternix.terminal.resize(pane.id, term.cols, term.rows)
      }
    })

    // Copy-on-select.
    term.onSelectionChange(() => {
      if (s.getBool('terminal.copyOnSelect')) {
        const sel = term.getSelection()
        if (sel) window.ternix.system.writeClipboard(sel)
      }
    })

    // Bell.
    term.onBell(() => {
      const mode = s.get('terminal.bell')
      if (mode === 'visual' && containerRef.current) {
        containerRef.current.style.transition = 'background 80ms'
        containerRef.current.style.background = 'rgba(255,255,255,0.12)'
        setTimeout(() => containerRef.current && (containerRef.current.style.background = ''), 90)
      } else if (mode === 'audio') {
        playBeep()
      }
    })

    // User input → backend.
    const inputDisposable = term.onData((data) => window.ternix.terminal.write(pane.id, data))

    // Backend output → terminal.
    const offData = window.ternix.terminal.onData(pane.id, (data) => term.write(data))
    const offStatus = window.ternix.terminal.onStatus(pane.id, ({ state, message }) =>
      setPaneState(pane.id, state as any, message)
    )
    // Auto-reconnect bookkeeping. Only remote sessions auto-reconnect — respawning a
    // local shell the user deliberately exited would be annoying.
    let reconnectAttempts = 0
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null

    // Schedule an auto-reconnect if enabled and the retry budget isn't spent.
    // Returns true if a retry was scheduled (caller then skips the manual-hint path).
    const scheduleReconnect = (reason?: string): boolean => {
      const st = useSettingsStore.getState()
      if (pane.protocol === 'local' || isDisposed || !st.getBool('general.autoReconnect')) return false
      const maxRetries = st.getNum('general.autoReconnectRetries')
      if (reconnectAttempts >= maxRetries) return false
      reconnectAttempts++
      const delay = (st.getNum('general.autoReconnectDelay') || 3) * 1000
      term.writeln(`\r\n\x1b[90m[ ${reason ?? 'disconnected'} — reconnecting in ${delay / 1000}s (attempt ${reconnectAttempts}/${maxRetries}) ]\x1b[0m`)
      setPaneState(pane.id, 'connecting')
      reconnectTimer = setTimeout(() => {
        if (isDisposed) return
        reconnectTimer = null
        spawnConnection()
      }, delay)
      return true
    }

    const failed = (msg: string, color: string) => {
      if (scheduleReconnect(msg)) return
      term.writeln(`\r\n${color}${msg}\x1b[0m`)
      term.writeln(`\x1b[90m[ Press Ctrl+R to reconnect ]\x1b[0m`)
      setPaneState(pane.id, 'error', msg)
    }

    const spawnConnection = () => {
      // Saved sessions need the vault key to decrypt their password/key. If it's locked
      // (master-password mode), prompt for the master password before connecting. Local
      // shells never touch the vault, so they skip this.
      const gate = pane.protocol === 'local' ? Promise.resolve(true) : ensureVaultUnlocked()
      gate.then((unlocked) => {
        if (isDisposed) return
        if (!unlocked) {
          term.writeln(`\r\n\x1b[33mVault is locked. Enter your master password to connect.\x1b[0m`)
          term.writeln(`\x1b[90m[ Press Ctrl+R to try again ]\x1b[0m`)
          setPaneState(pane.id, 'error', 'Vault locked')
          return
        }
        doSpawn()
      })
    }

    const doSpawn = () => {
      term.write(
        '\x1b[?1049l' +
        '\x1b[?1000l\x1b[?1002l\x1b[?1003l' +
        '\x1b[?2004l' +
        '\x1b[!p'
      )

      const fallback = useSettingsStore.getState().get('general.defaultShell').trim()
      const localShell =
        pane.protocol !== 'local'
          ? undefined
          : pane.shell
            ? { shell: pane.shell, args: pane.shellArgs }
            : fallback
              ? { shell: fallback }
              : undefined
      window.ternix.terminal
        .spawn({ tabId: pane.id, sessionId: pane.sessionId, cols: term.cols, rows: term.rows, localShell })
        .then((res) => {
          if (!res.ok) {
            failed(res.error ?? 'Connection failed', '\x1b[31m')
          } else {
            reconnectAttempts = 0 // clean connect resets the retry budget
            // Reflect auto-recording (recording.autoRecord) so the indicator shows.
            window.ternix.recordings
              .isRecording(pane.id)
              .then((rec) => rec && useTabStore.getState().setPaneRecording(pane.id, true))
              .catch(() => { })
          }
        })
        .catch((err) => failed(err.message, '\x1b[31m'))
    }

    const offExit = window.ternix.terminal.onExit(pane.id, ({ reason, clean }) => {
      // Ctrl+D / `exit` ends the session on purpose — close the pane instead of
      // offering to reconnect to something the user just walked away from.
      if (clean) {
        const tab = useTabStore.getState().tabs.find((t) => t.panes.some((p) => p.id === pane.id))
        if (tab) {
          useTabStore.getState().closePane(tab.id, pane.id)
          return
        }
      }
      if (scheduleReconnect(reason)) return
      term.writeln(`\r\n\x1b[90m[ ${reason ?? 'disconnected'} ]\x1b[0m`)
      term.writeln(`\x1b[90m[ Press Ctrl+R to reconnect ]\x1b[0m`)
      setPaneState(pane.id, 'disconnected', reason)
    })

    term.onKey(({ domEvent }) => {
      if (domEvent.ctrlKey && domEvent.key.toLowerCase() === 'r') {
        const tabs = useTabStore.getState().tabs
        let state: string | undefined
        for (const t of tabs) {
          const p = t.panes.find(x => x.id === pane.id)
          if (p) { state = p.state; break; }
        }
        if (state === 'disconnected' || state === 'error') {
          reconnectAttempts = 0 // manual reconnect gets a fresh retry budget
          term.clear()
          setPaneState(pane.id, 'connecting')
          spawnConnection()
        }
      }
    })

    // Spawn the connection.
    spawnConnection()

    let lastCols = 0
    let lastRows = 0

    // Resize handling → fit + notify backend.
    const ro = new ResizeObserver(() => {
      if (isDisposed || !containerRef.current) return
      const el = containerRef.current
      if (el.clientWidth < 100 || el.clientHeight < 50) return
      fit()
      const term = terminal.current
      if (term && term.cols > 10 && term.rows > 2) {
        if (term.cols !== lastCols || term.rows !== lastRows) {
          lastCols = term.cols
          lastRows = term.rows
          window.ternix.terminal.resize(pane.id, term.cols, term.rows)
        }
      }
    })
    ro.observe(containerRef.current)

    return () => {
      isDisposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer)
      ro.disconnect()
      inputDisposable.dispose()
      offData()
      offStatus()
      offExit()
      // A detached pane's connection was handed to another window — leave it alive.
      if (!detachedPanes.delete(pane.id)) {
        window.ternix.terminal.kill(pane.id).catch(() => { })
      }
      term.dispose()
      if (terminal.current === term) {
        terminal.current = null
        fitAddon.current = null
        search.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pane.id])

  // Live-apply theme changes.
  const themeId = useThemeStore((s) => s.activeId)
  useEffect(() => {
    if (terminal.current) terminal.current.options.theme = toXtermTheme(useThemeStore.getState().active())
  }, [themeId])

  const fontFamily = useSettingsStore((s) => s.get('appearance.fontFamily'))
  const fontSize = useSettingsStore((s) => s.get('appearance.fontSize'))
  const lineHeight = useSettingsStore((s) => s.get('appearance.lineHeight'))
  const letterSpacing = useSettingsStore((s) => s.get('appearance.letterSpacing'))
  useEffect(() => {
    const term = terminal.current
    if (!term) return
    term.options.fontFamily = fontFamily
    term.options.fontSize = Number(fontSize) || 14
    term.options.lineHeight = Number(lineHeight) || 1.2
    term.options.letterSpacing = Number(letterSpacing) || 0
    const resize = () => {
      fit()
      if (term.cols > 10 && term.rows > 2) {
        window.ternix.terminal.resize(pane.id, term.cols, term.rows)
      }
    }
    resize()
    remeasureOnFontLoad(term, () => terminal.current === term, resize)
  }, [fontFamily, fontSize, lineHeight, letterSpacing])

  return { containerRef, terminal, search, fit, focus, paste, clear }
}
