# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Developers and sysadmins who SSH into many servers every day, and who now also run coding agents (Claude Code, Codex) on their own machine. They juggle terminals, file transfers, remote desktops and agent sessions at the same time, and want one place for all of it. (Confirmed 2026-12-09.)

## Product Purpose
Ternix is a free, open-source desktop terminal and remote-session manager for Linux, Windows and macOS. It puts SSH, SFTP, RDP, VNC, Telnet and serial sessions in tabs with up to six panes each, and tells you which coding agent is waiting on you. Success for the website: a visitor understands this in seconds and downloads it.

## Positioning
One window for every server you touch: the session toolbox of MobaXterm/Termius (SSH, SFTP, RDP, VNC, Telnet, serial, tunnels, key vault) in a modern terminal, plus live status for local Claude Code and Codex agents, and phone access with end-to-end encryption. Free, open source, no account, no cloud sync.

## Operating Context
Used daily at a desk, often on a second monitor, next to an editor and a browser, sometimes for hours. Sessions are added by hand or imported (OpenSSH config, PuTTY, MobaXterm, Termius, CSV). Downloads come from GitHub Releases (AppImage, deb, NSIS installer, portable exe, dmg, zip).

## Capabilities and Constraints
Shipped in 1.5.0 (only these may be advertised):
- Protocols: SSH, SFTP, RDP, VNC, Telnet, serial.
- Tabs with up to 6 panes, broadcast typing, command palette, rebindable shortcuts, collapsible sidebar, detachable tabs.
- Auto-reconnect that keeps scrollback.
- Snippets with variables, global search, connection log.
- SFTP file manager: drag and drop, pause/resume/cancel transfers, remote edit, chmod checkboxes.
- Encrypted SSH key vault with one-click key deploy, host key verification, port forwarding tunnels.
- System monitor, session recording (asciinema) with playback.
- Phone access, end-to-end encrypted, mirror or open sessions from a phone.
- Import/export, folders and tags, 12 themes.
- Coding agents: Claude Code and Codex with live status (Ready, Idle, Working, Needs you, Finished, Turn failed, Agent unavailable), Ctrl+Shift+J to jump to the next waiting agent, gather up to 6 agents in one tab. Status for local panes only; SSH hosts get bell/OSC notifications. Typed `claude`/`codex` detection works on Linux and macOS.
- Platforms: Linux, Windows and macOS (11+), each for x64 and ARM64. Windows ARM64 is a zip without an installer. macOS builds are not signed by Apple; they and Windows ARM64 do not update themselves.

## Brand Commitments
Name "Ternix". Copy voice is dry and witty: developer humour, short, concrete, never hype. Everything visual (logo treatment, colours, fonts) may be replaced (confirmed 2026-12-09).

## Evidence on Hand
Real screenshots from a demo lab in `website/assets/shots/` (agents-gathered, agents-view, agent-notification, split-panes, sftp, remote-desktop, key-vault, monitor, themes, sessions, recording, phone). Demo video `~/Projects/linkedIn/Ternix/post-2-video/Ternix-demo-v2.mp4`. No testimonials, user counts, download counts or benchmarks exist; never invent them.

## Product Principles
- Show the app doing the work; screenshots are the proof.
- Terminal and remote sessions first, agents as the strong second act.
- Only claim what 1.4.2 ships.
- Privacy is a feature: no account, no cloud sync, open source.
