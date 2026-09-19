import type { SpawnFailure } from '@shared/index'

/**
 * Why a connection attempt failed, as far as trying again is concerned. A host or network
 * that isn't there yet can come back; a refused login or a rejected host key won't fix
 * itself, and retrying those only piles failed logins onto the server; a cancelled prompt
 * means the user said no. Errors we raise ourselves carry `failure`; ssh2's carry `level`.
 */
export function spawnFailureOf(err: unknown): SpawnFailure {
  const e = (err ?? {}) as { failure?: SpawnFailure; level?: string; code?: unknown; message?: string }
  if (e.failure) return e.failure
  if (e.level === 'client-authentication' || e.level === 'handshake' || e.level === 'agent') return 'refused'
  // The server hung up on the login itself (ssh2 passes the SSH disconnect reason as a
  // numeric code): auth cancelled, no methods left, or "Too many authentication failures".
  if (e.code === 13 || e.code === 14 || (e.code === 2 && /auth/i.test(e.message ?? ''))) return 'refused'
  return 'unreachable'
}

/** An error the reconnect logic must not wait out (see spawnFailureOf). */
export function spawnError(message: string, failure: Exclude<SpawnFailure, 'unreachable'>): Error {
  return Object.assign(new Error(message), { failure })
}
