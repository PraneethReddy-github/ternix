import { handle, handleE, on } from './util'
import type { SpawnOptions, SpawnResult } from '@shared/index'
import { ConnectionManager } from '../services/ConnectionManager'
import { SshService } from '../services/SshService'
import { SftpService } from '../services/SftpService'
import { TunnelService } from '../services/TunnelService'
import { RecordingService } from '../services/RecordingService'
import { VncBridgeService } from '../services/VncBridgeService'
import { spawnTerminal } from '../services/SpawnService'
import { probeSession } from '../services/hostProbe'
import { paneContexts } from '../services/paneContext'
import { AGENT_NAMES, findExecutable, notInstalledMessage } from '../services/agentLaunch'
import type { AgentKind, PaneContext } from '@shared/index'

export function registerTerminalHandlers(): void {
  handleE<SpawnResult>('terminal:spawn', (event, opts: SpawnOptions) => spawnTerminal(opts, event.sender.id))

  on('terminal:write', (tabId: string, data: string) => {
    ConnectionManager.get(tabId)?.write(data)
  })

  on('terminal:resize', (tabId: string, cols: number, rows: number) => {
    ConnectionManager.resize(tabId, cols, rows)
  })

  // Agents view: folder, branch and ports of local panes. `dirs` covers platforms without /proc.
  handle<Record<string, PaneContext>>('terminal:context', (dirs: Record<string, string | null>) => {
    const pids = new Map<string, number>()
    const fallback = new Map<string, string>()
    for (const [tabId, dir] of Object.entries(dirs)) {
      const pid = ConnectionManager.get(tabId)?.pid
      if (pid) pids.set(tabId, pid)
      if (pid && typeof dir === 'string') fallback.set(tabId, dir)
    }
    return paneContexts(pids, fallback)
  })

  // Checked before the folder picker, so a missing agent never opens a tab. Null means installed.
  handle<string | null>('terminal:agentMissing', (kind: string) => {
    if (!Object.hasOwn(AGENT_NAMES, kind)) return 'Unknown agent.'
    return findExecutable(kind) ? null : notInstalledMessage(kind as AgentKind)
  })

  handle<void>('terminal:kill', async (tabId: string) => {
    RecordingService.stop(tabId)
    SftpService.close(tabId)
    TunnelService.stopForTab(tabId)
    ConnectionManager.kill(tabId)
  })

  on('terminal:hostkey:respond', (tabId: string, decision: 'accept' | 'always' | 'reject') => {
    // A VNC pane's TLS certificate prompt rides the same channel and modal; only one of the
    // two can be waiting on a given pane.
    if (!VncBridgeService.respondHostKey(tabId, decision)) SshService.respondHostKey(tabId, decision)
  })

  on('terminal:kbi:respond', (tabId: string, responses: string[], cancelled?: boolean) => {
    SshService.respondKbi(tabId, responses, cancelled === true)
  })

  on('terminal:credentials-respond', (tabId: string, response: any) => {
    SshService.respondCredentials(tabId, response)
  })

  handle<number | null>('terminal:latency', async (tabId: string) => {
    const backend = ConnectionManager.get(tabId)
    return backend?.latency ? backend.latency() : null
  })

  handle<boolean | null>('terminal:probe', (sessionId: number) => probeSession(sessionId))
}
