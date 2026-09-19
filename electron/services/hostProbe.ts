import net from 'node:net'
import { sessionsRepo } from '../db/repo'

const PROBE_TIMEOUT_MS = 4000

/**
 * Whether a saved session's server is taking connections — polled while its host reboots,
 * so the pane reconnects once it's back without throwing logins at a box that is down.
 * SSH counts as up only once the server sends its version banner: during boot the port can
 * accept before sshd is serving. Null means the target can't be reached directly (behind a
 * jump host, or not a network session) and the caller has to try a real connection instead.
 */
export async function probeSession(sessionId: number): Promise<boolean | null> {
  const session = sessionsRepo.get(sessionId)
  if (!session?.host || session.jump_host_id) return null
  if (session.protocol === 'ssh') return probe(session.host, session.port ?? 22, 'SSH-')
  if (session.protocol === 'telnet') return probe(session.host, session.port ?? 23, null)
  return null
}

/** TCP connect, then (if `banner` is given) wait for the server to greet with it. */
function probe(host: string, port: number, banner: string | null): Promise<boolean> {
  return new Promise((resolve) => {
    let seen = ''
    const sock = net.connect({ host, port })
    const done = (up: boolean) => {
      clearTimeout(timer)
      sock.destroy()
      resolve(up) // later calls are no-ops
    }
    const timer = setTimeout(() => done(false), PROBE_TIMEOUT_MS)
    sock.on('connect', () => banner === null && done(true))
    sock.on('data', (d: Buffer) => {
      seen = (seen + d.toString('latin1')).slice(-256)
      if (banner !== null && seen.includes(banner)) done(true)
    })
    sock.on('error', () => done(false))
    sock.on('close', () => done(false))
  })
}
