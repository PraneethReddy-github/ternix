import { app, webContents } from 'electron'
import { statSync } from 'node:fs'
import { delimiter, dirname, isAbsolute } from 'node:path'
import type { SpawnOptions, SpawnResult } from '@shared/index'
import { ConnectionManager, type TerminalBackend } from './ConnectionManager'
import { PtyService, type LocalShellOptions } from './PtyService'
import { claudeHooks, claudeStatusEndpoint } from './ClaudeAgent'
import { AGENT_NAMES, agentCommand } from './agentLaunch'
import { shellIntegration } from './shellIntegration'
import { Bus } from './bus'
import { SshService } from './SshService'
import { TelnetService } from './TelnetService'
import { SerialService } from './SerialService'
import { TunnelService } from './TunnelService'
import { RecordingService } from './RecordingService'
import { spawnFailureOf } from './spawnFailure'
import { sessionsRepo, tunnelsRepo, settingsRepo } from '../db/repo'

/**
 * The one place a terminal connection is created. Called by the `terminal:spawn` IPC for
 * desktop panes and by MobileService for panes a phone opens — both must go through here
 * so recording, tunnel auto-start and the connection registry behave identically.
 *
 * `owner` is the webContents id of the window responsible for the pane, or null for panes
 * with no window behind them (mobile), which must survive a window close.
 */
export async function spawnTerminal(opts: SpawnOptions, owner: number | null): Promise<SpawnResult> {
  const { tabId, sessionId, cols, rows, agentDirectory } = opts
  const agentKind = opts.agentKind ?? 'claude'
  const agentName = AGENT_NAMES[agentKind]
  let hookUrl: string | undefined
  if (agentDirectory !== undefined) {
    if (!agentName || owner == null || sessionId != null || typeof agentDirectory !== 'string' || !isAbsolute(agentDirectory)) {
      throw new Error('Choose a local project folder to start an agent.')
    }
    if (agentKind === 'claude') hookUrl = await claudeStatusEndpoint()
    if (!webContents.fromId(owner)) throw new Error(`The terminal window closed before ${agentName} started.`)
  }

  // Tab tear-off adoption: the pane id already has a live connection spawned by
  // another window — transfer ownership and re-attach instead of reconnecting.
  const existing = ConnectionManager.get(tabId)
  if (existing) {
    if (owner != null) ConnectionManager.setOwner(tabId, owner)
    ConnectionManager.pushStatus(tabId, 'connected')
    return { tabId, protocol: existing.protocol, ok: true, agentActivity: existing.getAgentActivity?.() }
  }

  if (agentDirectory) {
    if (!statSync(agentDirectory, { throwIfNoEntry: false })?.isDirectory()) throw new Error('The project folder is unavailable.')
    // Claude reports its state through hooks. Codex reports through OSC 9 notifications,
    // which the renderer reads from the pane output.
    const lease = hookUrl ? claudeHooks(hookUrl, (activity) => Bus.emit(`terminal:agent:${tabId}`, activity)) : undefined
    const codexArgs = ['-c', 'tui.notifications=true', '-c', 'tui.notification_method="osc9"']
    // The id reaches a command line (cmd.exe for npm installs on Windows), so only plain ids pass.
    const resumeId = typeof opts.agentResume === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(opts.agentResume) ? opts.agentResume : undefined
    const resume = agentKind === 'claude'
      // `--continue` exits with an error in a folder with no conversation, so only a known id resumes.
      ? (resumeId ? ['--resume', resumeId] : [])
      : (opts.agentResume ? ['resume', '--last'] : [])
    let backend: TerminalBackend | undefined
    try {
      // Inside the try: a missing agent must still release the hook lease.
      const { shell, args } = agentCommand(agentKind, [...(lease?.args ?? codexArgs), ...resume])
      // Finder's PATH lacks Homebrew and nvm; an npm-installed agent finds `node` next to itself.
      const env = process.platform === 'darwin' ? { PATH: [dirname(shell), process.env.PATH].join(delimiter) } : undefined
      backend = PtyService.spawn(tabId, cols, rows, { shell, args, env, cwd: agentDirectory, agent: { name: agentName, getActivity: lease?.getActivity, close: lease?.close } })
      ConnectionManager.register(tabId, backend, agentName, 'localhost', null, owner, opts)
      maybeAutoRecord(tabId, null, agentName, cols, rows)
      return { tabId, protocol: 'local', ok: true, agentActivity: lease?.getActivity() }
    } catch (error) {
      lease?.close()
      if (backend && ConnectionManager.get(tabId) === backend) ConnectionManager.kill(tabId)
      else backend?.kill()
      throw error
    }
  }

  // Local shell when no sessionId.
  if (sessionId == null) {
    // bash and zsh get helpers that report `claude` / `codex` runs typed in the shell.
    const shell = opts.localShell?.shell || (process.platform === 'win32' ? '' : process.env.SHELL || '/bin/bash')
    const integration = shell ? shellIntegration(shell, opts.localShell?.args, app.getPath('userData')) : null
    let localShell: LocalShellOptions | undefined = opts.localShell
    let lease: ReturnType<typeof claudeHooks> | undefined
    if (integration) {
      lease = claudeHooks(await claudeStatusEndpoint(), (activity) => Bus.emit(`terminal:agent:${tabId}`, activity))
      localShell = { ...opts.localShell, shell, args: integration.args, env: { ...integration.env, TERNIX_CLAUDE_SETTINGS: lease.args[1] } }
    }
    let backend: TerminalBackend
    try {
      backend = PtyService.spawn(tabId, cols, rows, { ...localShell, cleanup: lease?.close })
    } catch (error) {
      lease?.close()
      throw error
    }
    ConnectionManager.register(tabId, backend, 'Local Shell', 'localhost', null, owner, opts)
    maybeAutoRecord(tabId, null, 'Local Shell', cols, rows)
    return { tabId, protocol: 'local', ok: true }
  }

  const session = sessionsRepo.get(sessionId)
  if (!session) return { tabId, protocol: 'local', ok: false, error: 'Session not found', failure: 'refused' }

  try {
    let banner: string | undefined
    switch (session.protocol) {
      case 'ssh': {
        const r = await SshService.spawn(tabId, session, cols, rows, owner == null)
        ConnectionManager.register(tabId, r.backend, session.name, session.host, session.id, owner, opts)
        banner = r.banner
        await autoStartTunnels(tabId, session.id)
        break
      }
      case 'telnet': {
        const backend = await TelnetService.spawn(tabId, session, cols, rows)
        ConnectionManager.register(tabId, backend, session.name, session.host, session.id, owner, opts)
        break
      }
      case 'serial': {
        const backend = await SerialService.spawn(tabId, session)
        ConnectionManager.register(tabId, backend, session.name, session.com_port, session.id, owner, opts)
        break
      }
      case 'local': {
        const backend = PtyService.spawn(tabId, cols, rows, opts.localShell)
        ConnectionManager.register(tabId, backend, session.name, 'localhost', session.id, owner, opts)
        break
      }
      case 'rdp':
      case 'vnc':
        // RDP/VNC are rendered by RemoteDesktopPane via the `remote:*` IPC, not as a terminal.
        return { tabId, protocol: session.protocol, ok: false, error: `${session.protocol.toUpperCase()} is rendered in a remote-desktop pane, not a terminal.`, failure: 'refused' }
      default:
        return { tabId, protocol: session.protocol, ok: false, error: 'Unsupported protocol', failure: 'refused' }
    }
    maybeAutoRecord(tabId, session.id, session.name, cols, rows)
    return { tabId, protocol: session.protocol, ok: true, banner }
  } catch (err: any) {
    ConnectionManager.pushStatus(tabId, 'error', err.message)
    return { tabId, protocol: session.protocol, ok: false, error: err.message, failure: spawnFailureOf(err) }
  }
}

function maybeAutoRecord(tabId: string, sessionId: number | null, name: string, cols: number, rows: number): void {
  if (settingsRepo.get('recording.autoRecord') === 'true') {
    RecordingService.start(tabId, sessionId, name, cols, rows)
  }
}

async function autoStartTunnels(tabId: string, sessionId: number): Promise<void> {
  const tunnels = tunnelsRepo.listForSession(sessionId).filter((t) => t.auto_start)
  for (const t of tunnels) {
    try {
      await TunnelService.start(t.id, tabId)
    } catch {
      /* surfaced via tunnels:update */
    }
  }
}
