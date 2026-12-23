import { createRequire } from 'node:module'
import os from 'node:os'
import type { AgentActivity } from '@shared/index'
import { ConnectionManager, type TerminalBackend } from './ConnectionManager'

const nodeRequire = createRequire(import.meta.url)
// node-pty is a native module; load via createRequire so it resolves at runtime in ESM.
const pty = nodeRequire('node-pty') as typeof import('node-pty')

export interface LocalShellOptions {
  shell?: string
  args?: string[]
  cwd?: string
  env?: Record<string, string>
  /** Set when the pane runs a coding agent instead of a shell. */
  agent?: { name: string; getActivity?: () => AgentActivity; close?: () => void }
  /** Runs once the process is gone, e.g. to drop the hooks of agents started in a shell. */
  cleanup?: () => void
}

function defaultShell(): { shell: string; args: string[] } {
  if (process.platform === 'win32') {
    return { shell: process.env.COMSPEC || 'powershell.exe', args: [] }
  }
  // Finder starts apps with a bare PATH; a login shell adds what .zprofile sets up (Homebrew).
  return { shell: process.env.SHELL || '/bin/bash', args: process.platform === 'darwin' ? ['-l'] : [] }
}

/** Spawns and manages local pseudo-terminals via node-pty. */
class PtyServiceImpl {
  spawn(tabId: string, cols: number, rows: number, opts: LocalShellOptions = {}): TerminalBackend {
    const def = defaultShell()
    const shell = opts.shell || def.shell
    const args = opts.args ?? def.args

    const proc = pty.spawn(shell, args, {
      name: 'xterm-256color',
      cols: Math.max(cols, 1),
      rows: Math.max(rows, 1),
      cwd: opts.cwd || os.homedir(),
      // Finder also leaves out LANG, and shells then mangle non-ASCII text.
      env: { ...(process.platform === 'darwin' && { LANG: 'en_US.UTF-8' }), ...process.env, ...opts.env, TERM: 'xterm-256color' } as Record<string, string>
    })

    proc.onData((data) => ConnectionManager.pushData(tabId, data))
    proc.onExit(({ exitCode }) => {
      opts.agent?.close?.()
      opts.cleanup?.()
      const reason = opts.agent ? `${opts.agent.name} exited with code ${exitCode}` : 'shell exited'
      ConnectionManager.pushExit(tabId, exitCode, reason, !opts.agent || exitCode === 0)
    })

    const backend: TerminalBackend = {
      protocol: 'local',
      pid: proc.pid,
      write: (data) => proc.write(data),
      resize: (c, r) => {
        try {
          proc.resize(Math.max(c, 1), Math.max(r, 1))
        } catch {
          /* ignore resize on dead pty */
        }
      },
      kill: () => {
        opts.agent?.close?.()
        opts.cleanup?.()
        try {
          proc.kill()
        } catch {
          /* ignore */
        }
      },
      getAgentActivity: opts.agent?.getActivity
    }

    ConnectionManager.pushStatus(tabId, 'connected')
    return backend
  }
}

export const PtyService = new PtyServiceImpl()
