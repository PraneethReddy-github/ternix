<!--
Edit this before tagging a release. It becomes the GitHub release body and is what users
see in Settings → Updates as "What's new". Short bullets only — this comment is not shown.
-->

**💾 Root Disk Storage & Terminal Stability Enhancements**
- **Disk Storage Indicator in Footer:** Integrated root (`/`) storage monitor into status bar with color alerts:
  - **Orange (`#f97316`)** for elevated usage (≥ 75%)
  - **Red (`#ef4444`)** for critical usage (≥ 90%)
- **Fixed Terminal Character Overlapping:** Resolved PTY window resize desynchronization when switching tabs or measuring hidden containers, preventing prompt character overlap bugs.
- **Cleaned Shell Discovery Menu:** Right-clicking the **`+` (New Tab)** icon now filters out non-interactive utility shells (`sh`, `dash`, `rbash`, `screen`, etc.) and internal Docker Desktop WSL distros on Windows, leaving clean user shells.
