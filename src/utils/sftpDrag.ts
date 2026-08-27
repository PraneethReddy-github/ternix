export type SftpSide = 'local' | 'remote'

/** Carries the dragged rows. Unreadable until drop — see {@link DRAG_SIDE_TYPE}. */
export const DRAG_PAYLOAD_TYPE = 'tx/file'

export const DRAG_SIDE_TYPE: Record<SftpSide, string> = {
  local: 'tx/from-local',
  remote: 'tx/from-remote'
}

export function dropEffectFor(types: readonly string[], side: SftpSide): 'copy' | 'none' {
  // From outside the app. Only the remote pane can act on one of those (upload).
  if (types.includes('Files')) return side === 'remote' ? 'copy' : 'none'
  // A row from the other pane is the transfer; one from this pane has nowhere to go.
  if (types.includes(DRAG_PAYLOAD_TYPE)) return types.includes(DRAG_SIDE_TYPE[side]) ? 'none' : 'copy'
  // Something else passing through — a terminal tab being dragged across, say.
  return 'none'
}
