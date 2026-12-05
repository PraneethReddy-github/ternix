import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { app } from 'electron'

/**
 * `claude` and `codex` typed in a Ternix shell: run the real command (Claude with Ternix's
 * status hooks from TERNIX_CLAUDE_SETTINGS) and tell the pane, through an OSC 777 marker on
 * the terminal, when the agent starts and stops. Defined as functions after the user's own
 * startup files, so PATH changes in .bashrc / .zshrc (nvm, ~/.local/bin) cannot bypass them.
 */
const AGENTS_SH = `# Ternix: Claude Code and Codex started here show up in Ternix's Agents view.
__ternix_agent() { printf '\\033]777;ternix-agent;%s\\007' "$1" > /dev/tty 2> /dev/null; }
function claude {
  __ternix_agent 'start;claude'
  if [ -n "$TERNIX_CLAUDE_SETTINGS" ]; then command claude --settings "$TERNIX_CLAUDE_SETTINGS" "$@"; else command claude "$@"; fi
  local code=$?
  __ternix_agent end
  return $code
}
function codex {
  __ternix_agent 'start;codex'
  command codex -c tui.notifications=true -c 'tui.notification_method="osc9"' "$@"
  local code=$?
  __ternix_agent end
  return $code
}
`

// --rcfile replaces both of bash's interactive startup files, so load them first.
const BASH_RC = `# Ternix shell integration for bash: your usual startup files, then the agent helpers.
[ -r /etc/bash.bashrc ] && . /etc/bash.bashrc
[ -r ~/.bashrc ] && . ~/.bashrc
. "${'${BASH_SOURCE%/*}'}/agents.sh"
`

// zsh reads its startup files from $ZDOTDIR; Ternix points it here and each file loads the
// user's own from their real ZDOTDIR, which is restored once .zshrc has run.
const ZSHENV = `# Ternix shell integration for zsh: your own startup files, then the agent helpers.
__ternix_zdotdir=$ZDOTDIR
ZDOTDIR=\${TERNIX_USER_ZDOTDIR:-$HOME}
[ -r "$ZDOTDIR/.zshenv" ] && . "$ZDOTDIR/.zshenv"
TERNIX_USER_ZDOTDIR=$ZDOTDIR
ZDOTDIR=$__ternix_zdotdir
`
const ZSHRC = `ZDOTDIR=$TERNIX_USER_ZDOTDIR
unset TERNIX_USER_ZDOTDIR
[ -r "$ZDOTDIR/.zshrc" ] && . "$ZDOTDIR/.zshrc"
. "$__ternix_zdotdir/../agents.sh"
unset __ternix_zdotdir
`

let dir: string | undefined

function files(): string {
  if (dir) return dir
  const root = join(app.getPath('userData'), 'shell-integration')
  mkdirSync(join(root, 'zsh'), { recursive: true })
  // Rewritten on every launch so an update replaces the previous version's helpers.
  writeFileSync(join(root, 'agents.sh'), AGENTS_SH)
  writeFileSync(join(root, 'ternix.bash'), BASH_RC)
  writeFileSync(join(root, 'zsh', '.zshenv'), ZSHENV)
  writeFileSync(join(root, 'zsh', '.zshrc'), ZSHRC)
  dir = root
  return root
}

/**
 * Arguments and environment that load the agent helpers into a local shell, or null for
 * shells it does not support (Windows, fish, sh) and shells started with custom arguments.
 */
export function shellIntegration(shell: string, args: string[] | undefined): { args: string[]; env: Record<string, string> } | null {
  if (process.platform === 'win32' || args?.length) return null
  const name = basename(shell)
  try {
    if (name === 'bash') return { args: ['--rcfile', join(files(), 'ternix.bash')], env: {} }
    if (name === 'zsh') {
      const env: Record<string, string> = { ZDOTDIR: join(files(), 'zsh') }
      if (process.env.ZDOTDIR) env.TERNIX_USER_ZDOTDIR = process.env.ZDOTDIR
      return { args: [], env }
    }
  } catch {
    /* unwritable profile folder: start the shell as before */
  }
  return null
}
