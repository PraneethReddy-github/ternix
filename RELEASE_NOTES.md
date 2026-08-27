<!--
Edit this before tagging a release. It becomes the GitHub release body and is what users
see in Settings → Updates as "What's new". Short bullets only — this comment is not shown.
-->

**🚀 SFTP Transfers, Rebuilt**
- **Much faster on remote servers:** transfers now keep 64 requests in flight instead of sending one and waiting for the reply. Throughput was capped at one chunk per round trip — about 1.7 MB/s on a 150 ms link no matter how much bandwidth you had. Expect roughly **8× on high-latency connections**; local networks were never the bottleneck.
- **Browsing stays responsive during a transfer:** listings now use their own SFTP channel instead of queueing behind file data, and each simultaneous transfer gets a channel of its own.
- **Large folders no longer freeze the window** while their contents are being scanned.

**🗂 New in the File Manager**
- **View a remote file without downloading it:** double-clicking opens text, code and images in place — with line numbers, word wrap, find and copy. PDFs and other formats open in the program your system already uses, from a temporary copy. Previously a double-click dropped a file into whichever local folder you happened to be browsing.
- **Edit on the server:** open a remote file in your usual editor and every save is pushed straight back. An **Editing** strip shows what is being watched, when it last saved, and lets you stop.
- **Folder transfers are one row:** a folder now shows a single entry with combined progress, speed, ETA and a file counter, instead of one row per file. Pause and cancel apply to the whole folder.
- **Filter any folder:** a search icon beside the path expands into a filter box — or just start typing. `Ctrl+F` works too.
- **Keyboard navigation** in both panes: arrows, `Shift`+arrows to extend, `Home`/`End`, `Enter` to open, `Backspace` to go up, `Delete`, `F2` to rename, `Ctrl+A`.
- **A real conflict dialog:** choose **Overwrite**, **Keep both** or **Skip** when a file already exists, with an option to apply the same answer to the rest of the batch. Dropping 30 files no longer means 30 prompts.
- **Free disk space** is shown in both pane footers.
- **Executable permissions are preserved** in both directions, so uploaded scripts stay runnable.
- **Find in terminal** is now a button in the terminal toolbar, next to broadcast.

**🐛 Fixes**
- **Transfer speed no longer freezes:** the rate was a lifetime average, so on a large file it stopped moving after the first minute and disagreed with the live network figures in the status bar. It is now measured over a moving window, and a stalled transfer decays to zero instead of holding its last number.
- **Pause and resume actually work:** pausing a transfer moved the label but the bytes kept going. Pause now holds, and only what was already on the wire finishes.
- **Drag and drop on Linux** no longer shows a "cannot drop" cross while dragging between panes.
- **Theme colours render correctly again:** selected file rows, the recording badge and the active split-pane outline were silently losing their tint and falling back to a default blue.
- **Cancelled and failed transfers clean up after themselves** instead of leaving an incomplete file behind.
- **Simultaneous transfer limit is exact** — it could briefly run one more than configured.

**📦 Packaging**
- The Linux `.deb` now declares its full set of system dependencies, so it no longer installs successfully on a minimal system and then fails to launch.
