import { useEffect, useRef } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { SearchAddon } from '@xterm/addon-search'
import { Unicode11Addon } from '@xterm/addon-unicode11'
import type { Pane } from '@shared/ui'
import type { SpawnFailure } from '@shared/index'
import { useTabStore, detachedPanes, pendingScrollback } from '@/store/useTabStore'
import { useThemeStore } from '@/store/useThemeStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { useUiStore } from '@/store/useUiStore'
import { ensureVaultUnlocked } from '@/utils/vaultGuard'
import { isRebootNotice } from '@/utils/rebootDetect'
import { formatDuration } from '@/utils/formatDuration'
import { toXtermTheme } from '@/themes'
import { onAgentActivity, onAgentInput, onShellAgent, onTerminalSignal, onTerminalTitle } from '@/hooks/agentActions'
import { kittyNotifications, notificationText, shellAgentMarker } from '@/utils/agentSignal'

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
  const size = term.options.fontSize || 14
  const fonts = [...new Set([term.options.fontWeight, term.options.fontWeightBold])]
  Promise.allSettled(fonts.map((weight) => document.fonts.load(`${weight || 'normal'} ${size}px ${family}`)))
    .then((results) => {
      if (!alive() || !results.some((result) => result.status === 'fulfilled' && result.value.length)) return
      term.options.fontFamily = family === 'monospace' ? 'serif' : 'monospace'
      term.options.fontFamily = family
      after()
    })
}

/** How often a dropped session checks whether its host is answering again. */
const RECONNECT_PROBE_MS = 3000
/** Between attempts when the host can't be checked first (jump host, serial): each one logs in. */
const RECONNECT_BLIND_MS = 10_000
/** Refused logins tolerated after the host answers — it may not allow logins yet while booting. */
const RECONNECT_MAX_REFUSALS = 3
/** Extra wait after each refused login, so those tries span the end of a slow boot. */
const RECONNECT_REFUSAL_BACKOFF_MS = 5000
/** A drop this soon after an automatic reconnect counts as the session failing to stay up… */
const QUICK_DROP_MS = 30_000
/** …and after this many in a row, auto-reconnect stops instead of looping. */
const MAX_QUICK_DROPS = 3
/** How long the host's reboot broadcast colours a drop that follows it. */
const REBOOT_NOTICE_MS = 3 * 60_000
/** A rebooting host that answered the whole time is assumed back after this, not still going down. */
const REBOOT_SETTLE_MS = 15_000
const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'

function resetModes(term: Terminal): void {
  term.write(
    (term.buffer.active.type === 'alternate' ? '\x1b[?1049l' : '') +
    '\x1b[?1000l\x1b[?1002l\x1b[?1003l' +
    '\x1b[?2004l' +
    '\x1b[!p'
  )
}

interface SpawnHandlers {
  ok?: () => void
  fail?: (msg: string, failure?: SpawnFailure) => void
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
      const addon = fitAddon.current
      if (!addon) return
      const size = addon.proposeDimensions()
      if (size && size.cols >= 10 && size.rows >= 2) addon.fit()
    } catch {
      /* container not measurable yet */
    }
  }
  const focus = () => terminal.current?.focus()
  const paste = (text: string) => terminal.current?.paste(text)
  const clear = () => {
    const term = terminal.current
    if (!term) return
    term.focus()
    term.write('', () => {
      if (terminal.current !== term) return
      // xterm retains its scrollback state if the viewport is above the live prompt.
      term.scrollToBottom()
      term.clear()
    })
  }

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

    let isDisposed = false;
    let geometryReady = false
    const sendGeometry = ({ cols, rows }: { cols: number; rows: number }) => {
      window.ternix.terminal.resize(pane.id, cols, rows)
    }
    term.onResize((size) => {
      if (geometryReady) sendGeometry(size)
    })

    // Optional GPU renderer.
    if (s.get('advanced.rendererType') === 'webgl' && s.getBool('advanced.hardwareAcceleration')) {
      import('@xterm/addon-webgl')
        .then(({ WebglAddon }) => {
          if (isDisposed) return;
          try {
            const webgl = new WebglAddon()
            webgl.onContextLoss(() => {
              webgl.dispose()
              fit()
            })
            term.loadAddon(webgl)
            fit()
          } catch {
            /* fall back to canvas/dom */
          }
        })
        .catch(() => { })
    }

    fit()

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
      onTerminalSignal(pane.id, '')
    })

    // Desktop notifications from programs in the pane (Codex, build scripts, `printf '\e]9;done\a'`).
    for (const code of [9, 777] as const) {
      term.parser.registerOscHandler(code, (data) => {
        const marker = code === 777 ? shellAgentMarker(data) : null
        if (marker) {
          onShellAgent(pane.id, marker === 'end' ? null : marker)
          return true
        }
        const text = notificationText(code, data)
        if (text !== null) onTerminalSignal(pane.id, text)
        return true
      })
    }
    const kitty = kittyNotifications()
    term.parser.registerOscHandler(99, (data) => {
      const text = kitty(data)
      if (text !== null) onTerminalSignal(pane.id, text)
      return true
    })
    term.onTitleChange((title) => onTerminalTitle(pane.id, title))

    let waiting = false
    let waitGen = 0 // bumped per wait, so callbacks from an earlier one can tell they're stale
    let waitTimer: ReturnType<typeof setTimeout> | null = null
    let waitSpinner: ReturnType<typeof setInterval> | null = null
    let stopWaiting = () => { } // set while waiting: Ctrl+C gives up
    let dropDuringAttempt: { reason?: string; clean?: boolean; code?: number } | null = null
    let outputSeen = 0 // backend writes so far, to tell whether anything printed meanwhile
    let rebootNoticeAt = 0
    let reconnectedAt = 0 // when the last automatic reconnect succeeded
    let typedSinceReconnect = false // whether the user has typed anything since (not what)
    let quickDrops = 0
    let handedOff = false // set at teardown when the pane moved to another window

    // User input → backend.
    const inputDisposable = term.onData((data) => {
      // Nothing to type into while the host is away; Ctrl+C stops waiting for it.
      if (waiting) {
        if (data === '\x03') stopWaiting()
        return
      }
      typedSinceReconnect = true
      onAgentInput(pane.id, data)
      window.ternix.terminal.write(pane.id, data)
    })

    // Backend output → terminal.
    const offData = window.ternix.terminal.onData(pane.id, (data) => {
      term.write(data)
      outputSeen++
      if (pane.protocol !== 'local' && isRebootNotice(data)) rebootNoticeAt = Date.now()
    })
    const offStatus = window.ternix.terminal.onStatus(pane.id, ({ state, message }) => {
      // While waiting the pane shows its own progress; a failed attempt's 'error' /
      // 'disconnected' must not knock it out of that state.
      if (waiting && state !== 'connected') return
      setPaneState(pane.id, state as any, message)
    })
    // Local shells too: Claude Code typed in the shell reports through the same hooks.
    const offAgent = pane.protocol === 'local' && window.ternix.terminal.onAgentActivity(pane.id, (activity) => onAgentActivity(pane.id, activity))

    const failed = (msg: string) => {
      term.writeln(`\r\n\x1b[31m${msg}\x1b[0m`)
      term.writeln(`\x1b[90m[ Press Ctrl+R to reconnect ]\x1b[0m`)
      setPaneState(pane.id, 'error', msg)
    }

    const disconnected = (reason?: string) => {
      term.writeln(`\r\n\x1b[90m[ ${reason ?? 'disconnected'} ]\x1b[0m`)
      term.writeln(`\x1b[90m[ Press Ctrl+R to reconnect ]\x1b[0m`)
      setPaneState(pane.id, 'disconnected', reason)
    }

    const endWait = () => {
      waiting = false
      dropDuringAttempt = null
      if (waitTimer) clearTimeout(waitTimer)
      if (waitSpinner) {
        clearInterval(waitSpinner)
        term.write('\x1b[?25h')
      }
      waitTimer = waitSpinner = null
    }

    // Keep the pane through a drop: poll until the host answers again, then log in once.
    // Progress is a single status line in the terminal, redrawn in place.
    const waitToReconnect = (sessionId: number, reason: string) => {
      waiting = true
      const gen = ++waitGen
      const alive = () => waiting && gen === waitGen && !isDisposed
      const host = pane.host ?? pane.title
      const rebooting = Date.now() - rebootNoticeAt < REBOOT_NOTICE_MS
      const what = rebooting ? `${host} is rebooting` : reason.charAt(0).toUpperCase() + reason.slice(1)
      const minutes = Math.max(1, useSettingsStore.getState().getNum('general.autoReconnectMinutes') || 10)
      const started = Date.now()
      const elapsed = () => formatDuration((Date.now() - started) / 1000)
      let sawDown = false
      let refusals = 0
      let frame = 0
      setPaneState(pane.id, rebooting ? 'rebooting' : 'reconnecting', what)
      const fit = (text: string, room: number) => text.slice(0, Math.max(0, term.cols - room))
      const clearLine = () => {
        const buf = term.buffer.active
        let up = ''
        for (let y = buf.baseY + buf.cursorY; y > 0 && buf.getLine(y)?.isWrapped; y--) up += '\x1b[2K\x1b[1A'
        return up + '\r\x1b[2K'
      }
      const draw = () => {
        const full = `${what} — waiting for ${rebooting ? 'it' : host} to come back (${elapsed()}) · Ctrl+C to stop`
        // Narrow panes (splits) get the short form, so the timer and the hint stay in view.
        const text = full.length <= term.cols - 3 ? full : `${rebooting ? `${host} is rebooting` : `Waiting for ${host}`} (${elapsed()}) · Ctrl+C to stop`
        const spin = SPINNER[frame++ % SPINNER.length]
        term.write(`${clearLine()}\x1b[33m${spin}\x1b[0m \x1b[90m${fit(text, 3)}\x1b[0m`)
      }
      const spin = () => {
        if (waitSpinner) clearInterval(waitSpinner)
        term.write('\x1b[?25l')
        draw()
        waitSpinner = setInterval(draw, 120)
      }
      /** Stop redrawing and leave `text` where the status line was. */
      const settle = (text: string) => {
        if (waitSpinner) clearInterval(waitSpinner)
        waitSpinner = null
        term.write(`${clearLine()}\x1b[?25h\x1b[90m[ ${fit(text, 5)} ]\x1b[0m\r\n`)
      }
      const giveUp = (text: string) => {
        settle(text)
        endWait()
        term.writeln(`\x1b[90m[ Press Ctrl+R to reconnect ]\x1b[0m`)
        setPaneState(pane.id, 'disconnected', text)
      }
      stopWaiting = () => {
        // Only while the line is live: an attempt already in flight finishes either way.
        if (alive() && waitSpinner) giveUp(`Stopped waiting for ${host}`)
      }
      const retry = (ms: number) => {
        if (Date.now() - started > minutes * 60_000) {
          return giveUp(`${host} didn't come back within ${minutes} minute${minutes === 1 ? '' : 's'}`)
        }
        waitTimer = setTimeout(tick, ms)
      }

      const tick = async () => {
        waitTimer = null
        if (!alive()) return
        const up = await window.ternix.terminal.probe(sessionId).catch(() => false)
        if (!alive()) return
        if (up === false) {
          sawDown = true
          refusals = 0 // whatever refused logins before, this is a fresh start
          return retry(RECONNECT_PROBE_MS)
        }
        const waited = Date.now() - started
        if (rebooting && up && !sawDown && waited < REBOOT_SETTLE_MS) {
          waitTimer = setTimeout(tick, REBOOT_SETTLE_MS - waited)
          return
        }

        settle(up ? `${host} is back after ${elapsed()} — reconnecting` : `Trying ${host} again`)
        const printed = outputSeen
        spawnConnection({
          ok: () => {
            if (gen !== waitGen) return
            const drop = dropDuringAttempt
            endWait()
            reconnectedAt = Date.now()
            typedSinceReconnect = false
            if (drop) handleExit(drop.reason, drop.clean, drop.code)
          },
          fail: (msg, failure = 'refused') => {
            if (!alive()) return
            dropDuringAttempt = null
            if (failure === 'cancelled' || (failure === 'refused' && ++refusals >= RECONNECT_MAX_REFUSALS)) {
              endWait()
              return failed(msg)
            }
            if (failure === 'unreachable') {
              sawDown = true
              refusals = 0
            }
            // Nothing printed since: take the "reconnecting" line back rather than stack another.
            if (outputSeen === printed) term.write('\x1b[1A')
            spin()
            retry(failure === 'refused' ? RECONNECT_PROBE_MS + refusals * RECONNECT_REFUSAL_BACKOFF_MS
              : up === null ? RECONNECT_BLIND_MS : RECONNECT_PROBE_MS)
          }
        })
      }
      // Whatever the dead session left on screen (an editor, a pager) is gone with it.
      resetModes(term)
      term.write('\r\n')
      spin()
      waitTimer = setTimeout(tick, RECONNECT_PROBE_MS)
    }

    const spawnConnection = (handlers: SpawnHandlers = {}) => {
      // Saved sessions need the vault key to decrypt their password/key. If it's locked
      // (master-password mode), prompt for the master password before connecting. Local
      // shells never touch the vault, so they skip this.
      const gate = pane.protocol === 'local' ? Promise.resolve(true) : ensureVaultUnlocked()
      gate.then((unlocked) => {
        if (isDisposed) return
        if (!unlocked) {
          endWait()
          term.writeln(`\r\n\x1b[33mVault is locked. Enter your master password to connect.\x1b[0m`)
          term.writeln(`\x1b[90m[ Press Ctrl+R to try again ]\x1b[0m`)
          setPaneState(pane.id, 'error', 'Vault locked')
          return
        }
        doSpawn(handlers)
      })
    }

    const doSpawn = ({ ok, fail = failed }: SpawnHandlers) => {
      resetModes(term)

      const fallback = useSettingsStore.getState().get('general.defaultShell').trim()
      const localShell =
        pane.protocol !== 'local'
          ? undefined
          : pane.shell
            ? { shell: pane.shell, args: pane.shellArgs }
            : fallback
              ? { shell: fallback }
              : undefined
      // A reconnect picks the conversation back up from the newest id the agent reported.
      const current = useTabStore.getState().tabs.flatMap((t) => t.panes).find((p) => p.id === pane.id)
      const agentResume = current?.agentActivity?.sessionId ?? pane.agentResume
      window.ternix.terminal
        .spawn({ tabId: pane.id, sessionId: pane.sessionId, cols: term.cols, rows: term.rows, localShell, agentDirectory: pane.agentDirectory, agentKind: pane.agentKind, agentResume })
        .then((res) => {
          if (isDisposed) {
            if (res.ok && !handedOff) window.ternix.terminal.kill(pane.id).catch(() => { })
            return
          }
          if (!res.ok) {
            fail(res.error ?? 'Connection failed', res.failure)
          } else {
            if (res.agentActivity) useTabStore.getState().setAgentActivity(pane.id, res.agentActivity)
            // A fit during connection setup could not reach the backend.
            sendGeometry(term)
            geometryReady = true
            rebootNoticeAt = 0 // logged in: any earlier reboot is over
            ok?.()
            // Reflect auto-recording (recording.autoRecord) so the indicator shows.
            window.ternix.recordings
              .isRecording(pane.id)
              .then((rec) => rec && useTabStore.getState().setPaneRecording(pane.id, true))
              .catch(() => { })
          }
        })
        .catch((err) => { if (!isDisposed) fail(err.message) })
    }

    const handleExit = (reason?: string, clean?: boolean, code = 0) => {
      // Ctrl+D / `exit` ends the session on purpose — close the pane instead of offering
      // to reconnect to something the user just walked away from. Except right after the
      // host announced a reboot, when the shell went with a "hung up" status (128+): some
      // shells report one as they're killed on the way down. A plain `exit` always closes.
      const hungUp = code >= 128 && Date.now() - rebootNoticeAt < REBOOT_NOTICE_MS
      const bounced = Date.now() - reconnectedAt < QUICK_DROP_MS && !typedSinceReconnect
      if (clean && !hungUp && !bounced) {
        const tab = useTabStore.getState().tabs.find((t) => t.panes.some((p) => p.id === pane.id))
        if (tab) {
          useTabStore.getState().closePane(tab.id, pane.id)
          return
        }
      }
      const why = reason ?? 'disconnected'
      // A session that drops again right after every automatic reconnect would loop forever.
      quickDrops = Date.now() - reconnectedAt < QUICK_DROP_MS ? quickDrops + 1 : 0
      if (quickDrops >= MAX_QUICK_DROPS) {
        quickDrops = 0
        return disconnected(`${why} — it keeps dropping right after reconnecting, so auto-reconnect stopped`)
      }
      if (pane.protocol !== 'local' && pane.sessionId != null && useSettingsStore.getState().getBool('general.autoReconnect')) {
        return waitToReconnect(pane.sessionId, why)
      }
      disconnected(why)
    }

    const offExit = window.ternix.terminal.onExit(pane.id, ({ reason, clean, code }) => {
      geometryReady = false
      if (waiting) {
        dropDuringAttempt = { reason, clean, code }
        return
      }
      handleExit(reason, clean, code)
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
          clear()
          setPaneState(pane.id, 'connecting')
          spawnConnection()
        }
      }
    })

    // Spawn the connection.
    spawnConnection()

    // Container changes are fitted locally; onResize sends the resulting grid.
    const ro = new ResizeObserver(() => {
      if (!isDisposed) fit()
    })
    ro.observe(containerRef.current)

    return () => {
      isDisposed = true;
      endWait()
      // A detached pane's connection was handed to another window — leave it alive.
      handedOff = detachedPanes.delete(pane.id)
      ro.disconnect()
      inputDisposable.dispose()
      offData()
      offStatus()
      if (offAgent) offAgent()
      offExit()
      if (!handedOff) window.ternix.terminal.kill(pane.id).catch(() => { })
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
    fit()
    let current = true
    remeasureOnFontLoad(term, () => current && terminal.current === term, fit)
    return () => { current = false }
  }, [pane.id, fontFamily, fontSize, lineHeight, letterSpacing])

  return { containerRef, terminal, search, fit, focus, paste, clear }
}
