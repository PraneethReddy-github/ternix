import { readFileSync, readdirSync, readlinkSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { PaneContext } from '@shared/index'

/** Current branch (or short commit when detached) of the repository containing `dir`. */
export function gitBranch(dir: string): string | undefined {
  for (let current = resolve(dir); ; current = dirname(current)) {
    const dotGit = join(current, '.git')
    try {
      let gitDir = dotGit
      // Worktrees and submodules have a `.git` file pointing at the real git directory.
      if (statSync(dotGit).isFile()) {
        const target = /^gitdir:\s*(.+)$/m.exec(readFileSync(dotGit, 'utf8'))?.[1]?.trim()
        if (!target) return undefined
        gitDir = resolve(current, target)
      }
      const head = readFileSync(join(gitDir, 'HEAD'), 'utf8').trim()
      return head.startsWith('ref: refs/heads/') ? head.slice('ref: refs/heads/'.length) : head.slice(0, 7)
    } catch { /* no repository here; look further up */ }
    if (dirname(current) === current) return undefined
  }
}

/** Ports in LISTEN state from /proc/net/tcp*, keyed by socket inode. */
export function listeningSockets(tables: string[]): Map<string, number> {
  const sockets = new Map<string, number>()
  for (const table of tables) {
    for (const line of table.split('\n').slice(1)) {
      const cols = line.trim().split(/\s+/)
      // cols: sl local_address rem_address st tx:rx tr:when retrnsmt uid timeout inode
      if (cols.length < 10 || cols[3] !== '0A') continue
      sockets.set(cols[9], parseInt(cols[1].split(':').pop()!, 16))
    }
  }
  return sockets
}

/** `root` and every process below it, from a pid → parent-pid map. */
export function descendants(root: number, parents: Map<number, number>): Set<number> {
  const found = new Set([root])
  for (let grew = true; grew;) {
    grew = false
    for (const [pid, ppid] of parents) {
      if (!found.has(pid) && found.has(ppid)) {
        found.add(pid)
        grew = true
      }
    }
  }
  return found
}

function readParents(): Map<number, number> {
  const parents = new Map<number, number>()
  for (const name of readdirSync('/proc')) {
    if (!/^\d+$/.test(name)) continue
    try {
      // The command name in field 2 may contain spaces; fields after its closing ')' are fixed.
      const stat = readFileSync(`/proc/${name}/stat`, 'utf8')
      parents.set(Number(name), Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]))
    } catch { /* process exited meanwhile */ }
  }
  return parents
}

/** Socket inodes a process holds open. */
function socketInodes(pid: number): Set<string> {
  const inodes = new Set<string>()
  let fds: string[] = []
  try { fds = readdirSync(`/proc/${pid}/fd`) } catch { return inodes }
  for (const fd of fds) {
    try {
      const inode = /^socket:\[(\d+)\]$/.exec(readlinkSync(`/proc/${pid}/fd/${fd}`))?.[1]
      if (inode) inodes.add(inode)
    } catch { /* fd closed meanwhile */ }
  }
  return inodes
}

function readTable(file: string): string {
  try { return readFileSync(file, 'utf8') } catch { return '' }
}

/**
 * Working directory, git branch and listening ports of local panes, from each pane's process
 * tree. Linux reads /proc; elsewhere only the git branch of `fallbackDirs` is known.
 */
export function paneContexts(pids: Map<string, number>, fallbackDirs: Map<string, string>): Record<string, PaneContext> {
  const result: Record<string, PaneContext> = {}
  const linux = process.platform === 'linux'
  const parents = linux ? readParents() : new Map<number, number>()
  const sockets = linux ? listeningSockets(['/proc/net/tcp', '/proc/net/tcp6'].map(readTable)) : new Map<string, number>()
  // Shells inherit Ternix's own listening sockets (phone server, hook endpoint, debug port)
  // when they are spawned; those are not the pane's.
  if (linux) for (const inode of socketInodes(process.pid)) sockets.delete(inode)

  for (const [paneId, pid] of pids) {
    let cwd = fallbackDirs.get(paneId)
    const ports = new Set<number>()
    if (linux) {
      try { cwd = readlinkSync(`/proc/${pid}/cwd`) } catch { /* process gone */ }
      for (const child of descendants(pid, parents)) {
        for (const inode of socketInodes(child)) {
          const port = sockets.get(inode)
          if (port) ports.add(port)
        }
      }
    }
    result[paneId] = { cwd, branch: cwd ? gitBranch(cwd) : undefined, ports: [...ports].sort((a, b) => a - b) }
  }
  return result
}
