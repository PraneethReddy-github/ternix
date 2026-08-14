import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { basename } from 'node:path'
import type { ShellProfile } from '@shared/index'

const exists = (p: string): boolean => {
  try {
    return !!p && existsSync(p)
  } catch {
    return false
  }
}

const IGNORED_UNIX_SHELLS = new Set([
  'sh',
  'dash',
  'rbash',
  'screen',
  'tmux',
  'git-shell',
  'nologin',
  'false',
  'sync',
  'scponly',
  'halt',
  'shutdown'
])

const IGNORED_WSL_PREFIXES = ['docker-desktop', 'rancher-desktop', 'podman-machine']

function isIgnoredWsl(distro: string): boolean {
  const lower = distro.toLowerCase()
  if (lower.endsWith('-data')) return true
  return IGNORED_WSL_PREFIXES.some((prefix) => lower.startsWith(prefix))
}

function formatShellName(name: string): string {
  const lower = name.toLowerCase()
  if (lower === 'bash') return 'Bash'
  if (lower === 'zsh') return 'Zsh'
  if (lower === 'fish') return 'Fish'
  if (lower === 'nu' || lower === 'nushell') return 'Nushell'
  if (lower === 'tcsh') return 'Tcsh'
  if (lower === 'ksh') return 'Ksh'
  if (lower === 'csh') return 'Csh'
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/**
 * Parse `wsl.exe --list --quiet` output. It is written as **UTF-16LE** — decoding the
 * buffer as utf8 puts a NUL between every character, which is why naive versions of this
 * list distros that look empty. The NUL strip is a second belt for a BOM-prefixed line.
 */
export function parseWslList(raw: Buffer, wsl: string): ShellProfile[] {
  return raw
    .toString('utf16le')
    .split(/\r?\n/)
    .map((l) => l.replace(/[\0\uFEFF]/g, '').trim())
    .filter((distro) => Boolean(distro) && !isIgnoredWsl(distro))
    .map((distro) => ({ name: distro, shell: wsl, args: ['-d', distro] }))
}

/**
 * One entry per label. The menu is a list of names, so a second row reading "PowerShell"
 * (the WindowsApps alias for the same install) or "sh" (the same binary either side of the
 * usr-merge symlink) is pure noise. First found wins, and probing order puts the canonical
 * path first.
 *
 * Keyed on the name rather than the path because WSL distros all run the same `wsl.exe` and
 * must stay distinct, while one shell under two paths must not. ponytail: this hides a
 * second install sharing a name (Homebrew bash alongside /bin/bash) — that user can point
 * `general.defaultShell` straight at the path.
 */
export function dedupeShells(found: ShellProfile[]): ShellProfile[] {
  const seen = new Set<string>()
  return found.filter((p) => {
    if (seen.has(p.name)) return false
    seen.add(p.name)
    return true
  })
}

function wslDistros(wsl: string): ShellProfile[] {
  if (!exists(wsl)) return []
  try {
    return parseWslList(execFileSync(wsl, ['--list', '--quiet'], { timeout: 5000, windowsHide: true }), wsl)
  } catch {
    // No WSL installed, or the feature is present but has no distros — either way, none.
    return []
  }
}

function windowsShells(): ShellProfile[] {
  const sysRoot = process.env.SystemRoot || 'C:\\Windows'
  const pf = process.env.ProgramFiles || 'C:\\Program Files'
  const local = process.env.LOCALAPPDATA || ''
  const out: ShellProfile[] = []
  const add = (name: string, shell: string, args?: string[]) => {
    if (exists(shell)) out.push({ name, shell, args })
  }

  add('PowerShell', `${pf}\\PowerShell\\7\\pwsh.exe`)
  add('PowerShell', `${local}\\Microsoft\\WindowsApps\\pwsh.exe`)
  add('Windows PowerShell', `${sysRoot}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`)
  add('Command Prompt', `${sysRoot}\\System32\\cmd.exe`)
  // Git Bash needs a login+interactive shell or it starts without its profile or a prompt.
  add('Git Bash', `${pf}\\Git\\bin\\bash.exe`, ['--login', '-i'])
  add('Git Bash', `${process.env['ProgramFiles(x86)'] || ''}\\Git\\bin\\bash.exe`, ['--login', '-i'])
  out.push(...wslDistros(`${sysRoot}\\System32\\wsl.exe`))
  return out
}

function unixShells(): ShellProfile[] {
  const userShell = process.env.SHELL
  const paths = new Set<string>()
  if (userShell) paths.add(userShell)
  try {
    for (const line of readFileSync('/etc/shells', 'utf8').split('\n')) {
      const s = line.trim()
      if (s && !s.startsWith('#')) paths.add(s)
    }
  } catch {
    /* not every system ships /etc/shells */
  }
  for (const s of ['/bin/bash', '/usr/bin/bash', '/bin/zsh', '/usr/bin/zsh', '/bin/fish', '/usr/bin/fish']) paths.add(s)

  return [...paths]
    .filter(exists)
    .filter((shellPath) => {
      if (userShell && shellPath === userShell) return true
      const bName = basename(shellPath).toLowerCase()
      return !IGNORED_UNIX_SHELLS.has(bName)
    })
    .map((shell) => ({ name: formatShellName(basename(shell)), shell }))
}

/** Probed once — this shells out to wsl.exe, and installed shells don't change mid-session. */
let cached: ShellProfile[] | null = null

/**
 * Shells installed on this machine, for the "+" button's right-click menu. Empty is a
 * valid answer (the caller then just opens the default shell).
 */
export const ShellService = {
  list(): ShellProfile[] {
    cached ??= dedupeShells(process.platform === 'win32' ? windowsShells() : unixShells())
    return cached
  }
}
