import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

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
case $OSTYPE in
  darwin*)
    # Terminals on macOS open login shells.
    [ -r /etc/profile ] && . /etc/profile
    if [ -r ~/.bash_profile ]; then . ~/.bash_profile
    elif [ -r ~/.bash_login ]; then . ~/.bash_login
    elif [ -r ~/.profile ]; then . ~/.profile
    fi ;;
  *)
    [ -r /etc/bash.bashrc ] && . /etc/bash.bashrc
    [ -r ~/.bashrc ] && . ~/.bashrc ;;
esac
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
// Read by login shells only, between .zshenv and .zshrc.
const ZPROFILE = `ZDOTDIR=$TERNIX_USER_ZDOTDIR
[ -r "$ZDOTDIR/.zprofile" ] && . "$ZDOTDIR/.zprofile"
TERNIX_USER_ZDOTDIR=$ZDOTDIR
ZDOTDIR=$__ternix_zdotdir
`
const ZSHRC = `ZDOTDIR=$TERNIX_USER_ZDOTDIR
unset TERNIX_USER_ZDOTDIR
# macOS's /etc/zshrc has already put the history file in Ternix's folder.
[ "$HISTFILE" = "$__ternix_zdotdir/.zsh_history" ] && HISTFILE=$ZDOTDIR/.zsh_history
[ -r "$ZDOTDIR/.zshrc" ] && . "$ZDOTDIR/.zshrc"
. "$__ternix_zdotdir/../agents.sh"
unset __ternix_zdotdir
`

let dir: string | undefined

function files(userData: string): string {
  if (dir) return dir
  const root = join(userData, 'shell-integration')
  mkdirSync(join(root, 'zsh'), { recursive: true })
  // Rewritten on every launch so an update replaces the previous version's helpers.
  writeFileSync(join(root, 'agents.sh'), AGENTS_SH)
  writeFileSync(join(root, 'ternix.bash'), BASH_RC)
  writeFileSync(join(root, 'zsh', '.zshenv'), ZSHENV)
  writeFileSync(join(root, 'zsh', '.zprofile'), ZPROFILE)
  writeFileSync(join(root, 'zsh', '.zshrc'), ZSHRC)
  dir = root
  return root
}

/**
 * Arguments and environment that load the agent helpers into a local shell, or null for
 * shells it does not support (Windows, fish, sh) and shells started with custom arguments.
 */
export function shellIntegration(shell: string, args: string[] | undefined, userData: string): { args: string[]; env: Record<string, string> } | null {
  if (process.platform === 'win32' || args?.length) return null
  const name = basename(shell)
  try {
    if (name === 'bash') return { args: ['--rcfile', join(files(userData), 'ternix.bash')], env: {} }
    if (name === 'zsh') {
      const env: Record<string, string> = { ZDOTDIR: join(files(userData), 'zsh') }
      if (process.env.ZDOTDIR) env.TERNIX_USER_ZDOTDIR = process.env.ZDOTDIR
      return { args: process.platform === 'darwin' ? ['-l'] : [], env }
    }
  } catch {
    /* unwritable profile folder: start the shell as before */
  }
  return null
}
