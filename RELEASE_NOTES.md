<!--
Edit this before tagging a release. It becomes the GitHub release body and is what users
see in Settings → Updates as "What's new". Short bullets only — this comment is not shown.
-->

**🍎 Ternix for macOS, and ARM64 builds**

- **Ternix now runs on macOS 11 or later**, with separate builds for Apple Silicon and Intel Macs. The app is not signed by Apple, so approve the first launch in System Settings → Privacy & Security. Updates open the download page instead of installing themselves.
- **ARM64 builds for Windows and Linux**, for Snapdragon laptops, Raspberry Pi and other ARM machines. The Windows one is a `.zip`: extract it and run `Ternix.exe`.

**🤖 Coding agents in Ternix**

Run Claude Code and Codex side by side and always know which one needs you.

**Start and watch agents**
- **Start an agent in a project folder** from the new **Agents** view (under SFTP), the `+` button's right-click menu, or the command palette. Each agent opens in its own tab. If Claude Code or Codex is not installed, Ternix tells you how to install it.
- **Or just type `claude` or `codex` in a local shell.** Ternix picks it up and shows it in the Agents view like any other agent, and the pane goes back to a normal shell when you quit. Works in bash and zsh on Linux and macOS.
- **A coloured dot shows each agent's state** on its pane, its tab and in the Agents view: grey when ready, pulsing blue while working, amber when it needs you, green when it has finished, red when the turn failed. A pane that needs you also gets an amber outline.
- **Approvals from subagents count too.** When Claude's subagents wait for your permission, the main agent's pane turns amber.
- **See where each agent works:** its folder, git branch and listening ports are shown in the Agents view (ports on Linux).

**Know when one needs you**
- **The status bar counts the agents waiting on you.** Click it, press `Ctrl+Shift+J`, or use **Next that needs you** in the Agents view or the command palette to jump to each one in turn. `Ctrl+Shift+J` works even while you type in a terminal.
- **Desktop notifications** while Ternix is in the background. Click one to open the pane.
- **Any terminal can ask for attention.** A bell or a desktop-notification escape code (OSC 9, OSC 777 or kitty's OSC 99, e.g. `printf '\e]9;Build done\a'`) from a pane you are not looking at marks it until you open it. This covers agents on SSH servers and long builds.

**Keep your sessions**
- **Watch several agents at once.** **Gather all agents into one tab** lays out up to six side by side without restarting them. Right-click a pane and choose **Move pane to new tab** to split one back out.
- **Agents come back after a restart.** With "Restore last session" on, each agent reopens in its own tab: Claude Code resumes its conversation, Codex its latest session in that folder. Ctrl+R on an agent pane resumes it too.

**Also in this release**
- Broadcast input skips agent panes, so a broadcast command cannot answer an agent's approval prompt.
- **New website** at [ternix-dev.web.app](https://ternix-dev.web.app), with real screenshots of every feature, and a refreshed README.
