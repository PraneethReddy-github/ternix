// Self-check for how the SFTP viewer decides to render a file.
// Run: node --experimental-strip-types src/utils/filePreview.check.ts
import assert from 'node:assert/strict'
import { imageMimeFor, looksTextual, previewKindFor } from './filePreview.ts'

// ── Images and PDFs are recognised by extension, whatever the case ───────────────────────
for (const n of ['shot.png', 'photo.JPEG', 'anim.gif', 'icon.SVG', 'pic.webp']) {
  assert.equal(previewKindFor(n), 'image', n)
  assert.ok(imageMimeFor(n).startsWith('image/'), `${n} has no MIME type`)
}
assert.equal(previewKindFor('report.pdf'), 'pdf')
assert.equal(previewKindFor('REPORT.PDF'), 'pdf')
assert.equal(imageMimeFor('report.pdf'), '', 'a PDF is not drawn as an image')

// ── Obvious binaries do not get rendered as text ─────────────────────────────────────────
for (const n of ['backup.tar.gz', 'app.exe', 'lib.so', 'song.mp3', 'clip.mp4', 'data.sqlite3', 'sheet.xlsx']) {
  assert.equal(previewKindFor(n), 'binary', n)
}

// ── Text, including the two shapes an extension test usually gets wrong ──────────────────
for (const n of ['notes.txt', 'main.ts', 'nginx.conf', 'data.json', 'run.sh', 'README.md']) {
  assert.equal(previewKindFor(n), 'text', n)
}
// No extension at all.
for (const n of ['Makefile', 'LICENSE', 'Dockerfile', 'README']) {
  assert.equal(previewKindFor(n), 'text', n)
}
// A dotfile: the leading dot is not an extension.
for (const n of ['.bashrc', '.gitignore', '.env']) {
  assert.equal(previewKindFor(n), 'text', n)
}
// A path, not just a name.
assert.equal(previewKindFor('/etc/nginx/nginx.conf'), 'text')
assert.equal(previewKindFor('/var/log/../lib/app.so'), 'binary')

// ── looksTextual has the final say, because extensions lie ───────────────────────────────
const utf8 = (s: string) => new TextEncoder().encode(s)

assert.equal(looksTextual(utf8('hello\nworld\r\n\tindented')), true)
assert.equal(looksTextual(utf8('# nginx.conf\nserver { listen 80; }')), true)
assert.equal(looksTextual(utf8('héllo — ünïcode ✓ 日本語')), true, 'multi-byte UTF-8 is text')
assert.equal(looksTextual(new Uint8Array(0)), true, 'an empty file is not binary')

// A NUL byte anywhere in the window settles it.
assert.equal(looksTextual(new Uint8Array([0x68, 0x69, 0x00, 0x21])), false)
// An ELF header — the .log-file-that-is-actually-a-core-dump case.
assert.equal(looksTextual(new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00])), false)

// Scattered control characters without a NUL still read as binary.
const noisy = new Uint8Array(1000)
for (let i = 0; i < 1000; i++) noisy[i] = i % 4 === 0 ? 0x01 : 0x41
assert.equal(looksTextual(noisy), false)

// ...but the odd escape sequence in a log file does not.
const ansi = new Uint8Array(1000).fill(0x41)
for (let i = 0; i < 20; i++) ansi[i * 50] = 0x1b
assert.equal(looksTextual(ansi), true, 'ANSI colour codes must not make a log file "binary"')

// Only the first window is examined, so a huge file costs nothing to classify.
const big = new Uint8Array(5_000_000).fill(0x41)
big[4_999_999] = 0
assert.equal(looksTextual(big), true, 'classification must not walk the whole file')

console.log('filePreview.check.ts ok')
