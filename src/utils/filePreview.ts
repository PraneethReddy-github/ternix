export type PreviewKind = 'text' | 'image' | 'pdf' | 'binary'

/** Extensions the viewer can draw with an <img>. SVG included — it is rendered, not read. */
const IMAGE: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  avif: 'image/avif',
  svg: 'image/svg+xml'
}

/**
 * Extensions that are definitely not text, so the viewer offers the system app instead of
 * showing a screen of mojibake. Anything not listed here falls through to a look at the
 * actual bytes, which is the only reliable test.
 */
const BINARY = new Set([
  'zip', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'zst', '7z', 'rar', 'jar', 'war', 'iso', 'dmg',
  'exe', 'dll', 'so', 'dylib', 'o', 'a', 'obj', 'bin', 'class', 'pyc', 'wasm',
  'mp3', 'mp4', 'mkv', 'mov', 'avi', 'webm', 'wav', 'flac', 'ogg', 'opus', 'm4a',
  'db', 'sqlite', 'sqlite3', 'mdb', 'pdb', 'ttf', 'otf', 'woff', 'woff2', 'eot',
  'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'psd', 'ai', 'sketch'
])

/** The extension, lower-cased, or '' for a dotfile or a name with no extension at all. */
function extensionOf(name: string): string {
  const base = name.slice(name.lastIndexOf('/') + 1)
  const dot = base.lastIndexOf('.')
  // A leading dot is a dotfile (.bashrc), not an extension.
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : ''
}

/**
 * A first guess at how to show a file, from its name alone — enough to pick a viewer before
 * any bytes have arrived. `binary` here only means "not obviously text"; `looksTextual`
 * gets the final say once the content is in hand.
 */
export function previewKindFor(name: string): PreviewKind {
  const ext = extensionOf(name)
  if (ext in IMAGE) return 'image'
  if (ext === 'pdf') return 'pdf'
  if (BINARY.has(ext)) return 'binary'
  // No extension (Makefile, LICENSE, README) or a dotfile (.bashrc) — text, near enough.
  return 'text'
}

/** The MIME type for an <img> data URL, or '' when this is not an image we draw. */
export function imageMimeFor(name: string): string {
  return IMAGE[extensionOf(name)] ?? ''
}

/**
 * Whether these bytes read as text. The same test `file(1)` and every editor uses: a NUL
 * byte means binary, and so does a scattering of control characters. Extensions lie —
 * `.log` files hold binary, and half the config files on a server have no extension at all.
 */
export function looksTextual(bytes: Uint8Array): boolean {
  const n = Math.min(bytes.length, 8192)
  if (n === 0) return true
  let control = 0
  for (let i = 0; i < n; i++) {
    const b = bytes[i]
    if (b === 0) return false
    // Tab, newline, carriage return and form feed are ordinary in text files.
    if (b < 32 && b !== 9 && b !== 10 && b !== 13 && b !== 12) control++
  }
  return control / n < 0.1
}
