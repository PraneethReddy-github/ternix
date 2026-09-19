<!--
Edit this before tagging a release. It becomes the GitHub release body and is what users
see in Settings → Updates as "What's new". Short bullets only — this comment is not shown.
-->

**🔄 Sessions Reconnect by Themselves**
- **A dropped SSH session now waits and logs back in:** when the server reboots, your Wi-Fi drops or the server loses power, the tab stays open and shows a live status line in the terminal — `⠹ Connection lost — waiting for server to come back (12s) · Ctrl+C to stop`. As soon as the server answers again you're logged back in, with your earlier output still above. No Ctrl+R, no reopening the session.
- **Reboots are recognised:** when the server announces a reboot ("The system will reboot now!"), the line says it is rebooting, and Ternix waits for it to finish going down before logging back in.
- **Easy on the server:** while it waits, Ternix only checks every few seconds whether the server is answering, instead of repeatedly trying to log in — no stack of password prompts, nothing for fail2ban to flag. If a login is refused while the server finishes booting, it tries again a couple of times, then shows the real error.
- **Auto-reconnect is now on by default**, and in Settings → General you choose how long it keeps trying (10 minutes by default) instead of a retry count. If you had turned it off, it stays off.
- **Press Ctrl+C to stop waiting.** Either way you're left with the usual "Press Ctrl+R to reconnect".

**🐛 Fixes**
- **Sessions through a jump host no longer leave logins behind:** closing the tab (or a connection that failed through the jump host) left the connection to the jump host open until Ternix quit. It now closes along with the session.
- **Reconnecting no longer writes over old output:** after reconnecting, the new session started printing at the top of the screen, on top of what was already there. It now continues below.
