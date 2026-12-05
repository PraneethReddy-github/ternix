import type { LayoutRows } from '@shared/ui'

/**
 * Text of a desktop-notification escape sequence, or null when the sequence is not one.
 * OSC 9 carries the message itself (`9;4;…` is ConEmu's progress report, not a message).
 * OSC 777 is `notify;title;body`.
 */
export function notificationText(code: 9 | 777, data: string): string | null {
  if (code === 9) return /^4(;|$)/.test(data) ? null : data
  const [kind, title = '', ...body] = data.split(';')
  if (kind !== 'notify') return null
  return [title, body.join(';')].filter(Boolean).join(': ')
}

/**
 * What a Codex notification means. Codex words its approval and question prompts as below
 * (codex-rs/tui/src/chatwidget/notifications.rs); anything else is a finished turn's preview.
 */
export function codexStatus(text: string): 'attention' | 'finished' {
  return /^(Approval requested|Codex wants to|Plan mode prompt:|Question:)/.test(text) ? 'attention' : 'finished'
}

/** Up to two balanced rows of at most `maxCols` panes each, e.g. 5 panes → 3 + 2. */
export function gridLayout(ids: string[], maxCols: number): LayoutRows {
  if (ids.length <= maxCols) return [ids]
  const first = Math.ceil(ids.length / 2)
  return [ids.slice(0, first), ids.slice(first)]
}

/**
 * Codex's state from its terminal title. By default the title starts with an "activity" item:
 * a braille spinner frame while it works, `[ ! ] Action Required` (blinking to `[ . ]`) while
 * it waits on the user, and nothing once idle (codex-rs/tui/src/chatwidget/status_surfaces.rs).
 */
export function codexTitleStatus(title: string): 'working' | 'attention' | 'idle' {
  if (/\[ [!.] \] Action Required/.test(title)) return 'attention'
  if (/(^|\s)[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏](\s|$)/.test(title)) return 'working'
  return 'idle'
}

/**
 * Parser for kitty's OSC 99 desktop notifications: `99;key=value:key=value;payload`. A
 * notification may arrive in chunks (`d=0` until the last) with its title and body sent
 * separately (`p=title` / `p=body`) and base64 payloads (`e=1`). Returns the finished text,
 * or null while chunks are pending or for queries (`p=?`) and other non-text parts.
 */
export function kittyNotifications(): (data: string) => string | null {
  const pending = new Map<string, { title: string; body: string }>()
  return (data) => {
    const sep = data.indexOf(';')
    if (sep < 0) return null
    const meta = new Map(data.slice(0, sep).split(':').filter(Boolean).map((kv) => {
      const eq = kv.indexOf('=')
      return [eq < 0 ? kv : kv.slice(0, eq), eq < 0 ? '' : kv.slice(eq + 1)] as const
    }))
    const kind = meta.get('p') ?? 'title'
    if (kind === '?') return null
    let payload = data.slice(sep + 1)
    if (meta.get('e') === '1') {
      try {
        payload = new TextDecoder().decode(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0)))
      } catch {
        return null
      }
    }
    const id = meta.get('i') ?? ''
    const note = pending.get(id) ?? { title: '', body: '' }
    if (kind === 'title') note.title += payload
    else if (kind === 'body') note.body += payload
    if (meta.get('d') === '0') {
      // A program that never finishes its chunks must not grow this without bound.
      if (pending.size > 32) pending.clear()
      pending.set(id, note)
      return null
    }
    pending.delete(id)
    if (kind !== 'title' && kind !== 'body' && !note.title && !note.body) return null
    return [note.title, note.body].filter(Boolean).join(': ')
  }
}

/**
 * Ternix's shell helpers announce an agent typed in the shell with OSC 777
 * `ternix-agent;start;<kind>` and `ternix-agent;end`. Returns the kind, 'end', or null.
 */
export function shellAgentMarker(data: string): 'claude' | 'codex' | 'end' | null {
  const match = /^ternix-agent;(start;(claude|codex)|end)$/.exec(data)
  if (!match) return null
  return match[2] === 'claude' || match[2] === 'codex' ? match[2] : 'end'
}
