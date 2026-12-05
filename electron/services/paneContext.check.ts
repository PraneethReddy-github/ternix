// Self-check for pane context helpers. Run: npx tsx electron/services/paneContext.check.ts
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { descendants, gitBranch, listeningSockets } from './paneContext.ts'

const root = mkdtempSync(join(tmpdir(), 'ternix-ctx-'))
try {
  // Branch from a nested folder, a detached HEAD, and a worktree's `.git` file.
  mkdirSync(join(root, 'repo', '.git'), { recursive: true })
  mkdirSync(join(root, 'repo', 'src', 'deep'), { recursive: true })
  writeFileSync(join(root, 'repo', '.git', 'HEAD'), 'ref: refs/heads/feature/agents\n')
  assert.equal(gitBranch(join(root, 'repo', 'src', 'deep')), 'feature/agents')
  writeFileSync(join(root, 'repo', '.git', 'HEAD'), '0123456789abcdef0123456789abcdef01234567\n')
  assert.equal(gitBranch(join(root, 'repo')), '0123456')
  mkdirSync(join(root, 'wt-git'))
  writeFileSync(join(root, 'wt-git', 'HEAD'), 'ref: refs/heads/hotfix\n')
  mkdirSync(join(root, 'worktree'))
  writeFileSync(join(root, 'worktree', '.git'), `gitdir: ${join(root, 'wt-git')}\n`)
  assert.equal(gitBranch(join(root, 'worktree')), 'hotfix')
  mkdirSync(join(root, 'plain'))
  assert.equal(gitBranch(join(root, 'plain')), undefined)
} finally {
  rmSync(root, { recursive: true, force: true })
}

const tcp = [
  '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode',
  '   0: 0100007F:1F90 00000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 111 1 0 100 0 0 10 0',
  '   1: 0100007F:D431 0100007F:1F90 01 00000000:00000000 00:00000000 00000000  1000        0 222 1 0 20 4 30 10 -1'
].join('\n')
const tcp6 = [
  '  sl  local_address                         remote_address                        st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode',
  '   0: 00000000000000000000000000000000:0BB8 00000000000000000000000000000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 333 1 0 100 0 0 10 0'
].join('\n')
assert.deepEqual([...listeningSockets([tcp, tcp6])], [['111', 8080], ['333', 3000]], 'only LISTEN rows, IPv4 and IPv6')

const parents = new Map([[10, 1], [11, 10], [12, 11], [20, 1], [13, 12]])
assert.deepEqual([...descendants(10, parents)].sort(), [10, 11, 12, 13])
assert.deepEqual([...descendants(20, parents)], [20])

console.log('paneContext: all checks passed')
