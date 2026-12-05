import { accessSync, constants, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, isAbsolute, join } from 'node:path'
import type { AgentKind } from '@shared/index'

export const AGENT_NAMES: Record<AgentKind, string> = { claude: 'Claude Code', codex: 'Codex' }

const INSTALL: Record<AgentKind, string> = { claude: 'npm install -g @anthropic-ai/claude-code', codex: 'npm install -g @openai/codex' }

/** What to tell someone whose agent CLI could not be found. */
export function notInstalledMessage(kind: AgentKind): string {
  return `${AGENT_NAMES[kind]} isn't installed. Install it with \`${INSTALL[kind]}\`, then try again.`
}

/**
 * Where agent CLIs usually live when Ternix was started from a desktop launcher, whose PATH
 * lacks what a login shell adds (nvm, npm prefixes, the Claude installer's ~/.local/bin).
 */
function extraDirs(): string[] {
  const home = homedir()
  const dirs = [join(home, '.local', 'bin'), join(home, '.npm-global', 'bin'), join(home, '.bun', 'bin'), '/usr/local/bin', '/opt/homebrew/bin']
  if (process.env.APPDATA) dirs.push(join(process.env.APPDATA, 'npm'))
  try {
    const nvm = join(home, '.nvm', 'versions', 'node')
    // Newest Node first, so a current global install wins over an old one.
    for (const version of readdirSync(nvm).sort().reverse()) dirs.push(join(nvm, version, 'bin'))
  } catch { /* no nvm */ }
  return dirs
}

export function findExecutable(command: string, dirs = [...(process.env.PATH ?? '').split(delimiter), ...extraDirs()]): string | null {
  const names = process.platform === 'win32' ? [`${command}.exe`, `${command}.cmd`] : [command]
  for (const dir of dirs) {
    if (!isAbsolute(dir)) continue
    for (const name of names) {
      const file = join(dir, name)
      try {
        accessSync(file, constants.X_OK)
        if (statSync(file).isFile()) return file
      } catch { /* try the next location */ }
    }
  }
  return null
}

/** The program and arguments that start an agent in a pseudo-terminal. */
export function agentCommand(kind: AgentKind, args: string[]): { shell: string; args: string[] } {
  const file = findExecutable(kind)
  if (!file) throw new Error(notInstalledMessage(kind))
  // npm installs Windows commands as .cmd scripts, which only cmd.exe can run.
  if (file.endsWith('.cmd')) return { shell: process.env.COMSPEC || 'cmd.exe', args: ['/d', '/s', '/c', file, ...args] }
  return { shell: file, args }
}
