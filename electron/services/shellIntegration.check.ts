// Self-check: shells started by Ternix still read the user's own startup files.
// Run: npx tsx electron/services/shellIntegration.check.ts
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { shellIntegration } from './shellIntegration.ts'

const home = mkdtempSync(join(tmpdir(), 'ternix-shell-'))
const mac = process.platform === 'darwin'
try {
  for (const file of ['.zshenv', '.zprofile', '.zshrc', '.zlogin', '.bash_profile', '.bashrc']) {
    writeFileSync(join(home, file), `LOADED="$LOADED ${file}"\n`)
  }
  const run = (shell: string, login: boolean) => {
    const { args, env } = shellIntegration(shell, undefined, join(home, 'user data'))!
    const { ZDOTDIR: _, ...base } = process.env
    const script = 'echo "LOADED=$LOADED"; echo "HISTFILE=$HISTFILE"; type claude'
    return execFileSync(shell, [...args, ...(login ? ['-l'] : []), '-i', '-c', script], { env: { ...base, HOME: home, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  }

  const zsh = ['/bin/zsh', '/usr/bin/zsh'].find((p) => existsSync(p))
  if (zsh) {
    const out = run(zsh, true)
    assert.match(out, /^LOADED= \.zshenv \.zprofile \.zshrc \.zlogin$/m)
    assert.match(out, /claude is a shell function/)
    assert.doesNotMatch(out, /HISTFILE=.*user data/)
    if (!mac) assert.match(run(zsh, false), /^LOADED= \.zshenv \.zshrc$/m)
  }
  if (existsSync('/bin/bash')) {
    const out = run('/bin/bash', false)
    assert.match(out, mac ? /^LOADED= \.bash_profile$/m : /^LOADED= \.bashrc$/m)
    assert.match(out, /claude is a function/)
  }
  console.log(`shellIntegration: all checks passed${zsh ? '' : ' (zsh not installed, skipped)'}`)
} finally {
  rmSync(home, { recursive: true, force: true })
}
