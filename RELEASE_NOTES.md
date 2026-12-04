<!--
Edit this before tagging a release. It becomes the GitHub release body and is what users
see in Settings → Updates as "What's new". Short bullets only — this comment is not shown.
-->

- Fixed Linux startup and serial support on systems with glibc 2.35 or later. Linux packages now run a startup check before publication.
- Debian package updates resolve system dependencies through APT and report installation failures in Settings → Updates.
- Embedded RDP tools are optional. The Debian package no longer pulls in `guacd` by default.
- If 1.3.2 fails to open, install the new `.deb` over it with `sudo apt install ./ternix_1.3.3_amd64.deb`, or replace the old AppImage with the 1.3.3 AppImage. Your existing profile is reused.
