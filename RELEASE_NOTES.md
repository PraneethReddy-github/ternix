<!--
Edit this before tagging a release. It becomes the GitHub release body and is what users
see in Settings → Updates as "What's new". Short bullets only — this comment is not shown.
-->

**Ternix 1.4.1**

- **Agents come back after a restart.** With "Restore last session" on, each agent reopens in its own tab: Claude Code resumes its conversation, Codex its latest session in that folder. Ctrl+R on an agent pane resumes it too.
- **Jump to the next agent that needs you** with `Ctrl+Shift+J`. It works even while you type in a terminal.
- **Folder, git branch and listening ports** of each local pane in the Agents view, refreshed while it is open. Ports are shown on Linux.
- **Kitty-style notifications** (`OSC 99`) now mark a pane for attention, like OSC 9 and OSC 777.
- **Clear message when an agent is not installed.** Clicking Claude Code or Codex without it installed tells you how to install it, instead of opening a folder picker and a broken tab.
- Shorter text in the empty Agents view.

---

**Ternix 1.4.0 · 🤖 Coding agents in Ternix**

Run Claude Code and Codex side by side and always know which one needs you.

- **Start an agent in a project folder** from the new **Agents** view (under SFTP), the `+` button's right-click menu, or the command palette. Each agent opens in its own tab.
- **A coloured dot shows each agent's state** on its pane, its tab and in the Agents view: grey when ready, pulsing blue while working, amber when it needs you, green when it has finished, red when the turn failed. A pane that needs you also gets an amber outline.
- **Approvals from subagents count too.** When Claude's subagents wait for your permission, the main agent's pane turns amber.
- **The status bar counts the agents waiting on you.** Click it, or use **Next that needs you** in the Agents view or the command palette, to jump to each one in turn.
- **Desktop notifications** while Ternix is in the background. Click one to open the pane.
- **Watch several agents at once.** **Gather all agents into one tab** lays out up to six side by side without restarting them. Right-click a pane and choose **Move pane to new tab** to split one back out.
- **Any terminal can ask for attention.** A bell or a desktop-notification escape code (`printf '\e]9;Build done\a'`) from a pane you are not looking at marks it until you open it. This covers agents you start yourself, agents on SSH servers, and long builds. For Claude Code started by hand, set `"preferredNotifChannel": "terminal_bell"` in `~/.claude/settings.json`.

**Also in this release**
- Broadcast input skips agent panes, so a broadcast command cannot answer an agent's approval prompt.
- Agent panes are not reopened by "Restore last session" at startup.
