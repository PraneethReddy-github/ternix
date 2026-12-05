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
