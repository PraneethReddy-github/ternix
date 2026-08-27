// Self-check for SFTP drag-and-drop cursor feedback.
// Run: node --experimental-strip-types src/utils/sftpDrag.check.ts
import assert from 'node:assert/strict'
import { DRAG_PAYLOAD_TYPE, DRAG_SIDE_TYPE, dropEffectFor } from './sftpDrag.ts'

/** What dragstart puts on the DataTransfer for a row picked up in `side`. */
const rowFrom = (side: 'local' | 'remote') => [DRAG_PAYLOAD_TYPE, DRAG_SIDE_TYPE[side]]

// ── A row dragged to the other pane is the whole point: it must read as droppable ────────
assert.equal(dropEffectFor(rowFrom('local'), 'remote'), 'copy')
assert.equal(dropEffectFor(rowFrom('remote'), 'local'), 'copy')

// ── ...and dropped back on the pane it came from, it does nothing, so say so ─────────────
assert.equal(dropEffectFor(rowFrom('local'), 'local'), 'none')
assert.equal(dropEffectFor(rowFrom('remote'), 'remote'), 'none')

// ── Files dragged in from the desktop can only be uploaded ───────────────────────────────
assert.equal(dropEffectFor(['Files'], 'remote'), 'copy')
assert.equal(dropEffectFor(['Files'], 'local'), 'none')
// A real OS drop carries text/uri-list alongside; the extra types must not confuse it.
assert.equal(dropEffectFor(['Files', 'text/uri-list', 'text/plain'], 'remote'), 'copy')

// ── Anything else is not ours. A dragged tab sets no data at all. ────────────────────────
assert.equal(dropEffectFor([], 'remote'), 'none')
assert.equal(dropEffectFor([], 'local'), 'none')
assert.equal(dropEffectFor(['text/plain'], 'remote'), 'none')

// ── The side marker is what makes same-pane detectable during dragover, where getData()
//    is blocked. Without it a pane cannot tell its own rows from the other pane's. ────────
assert.notEqual(DRAG_SIDE_TYPE.local, DRAG_SIDE_TYPE.remote)
for (const t of [DRAG_PAYLOAD_TYPE, DRAG_SIDE_TYPE.local, DRAG_SIDE_TYPE.remote]) {
  // Chromium lower-cases custom formats on the way in; a mixed-case constant would never
  // match what `types` reports back.
  assert.equal(t, t.toLowerCase(), `${t} must already be lower-case`)
}

// ── Losing the marker must not break transfers: a payload with no side still drops. ──────
assert.equal(dropEffectFor([DRAG_PAYLOAD_TYPE], 'remote'), 'copy')
assert.equal(dropEffectFor([DRAG_PAYLOAD_TYPE], 'local'), 'copy')

console.log('sftpDrag.check.ts ok')
