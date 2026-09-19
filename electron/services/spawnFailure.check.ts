// Self-check for spawn failure classification. Run: node --experimental-strip-types electron/services/spawnFailure.check.ts
import assert from 'node:assert/strict'
import { spawnError, spawnFailureOf } from './spawnFailure.ts'

const withLevel = (message: string, level: string) => Object.assign(new Error(message), { level })

// The host isn't there (yet): keep waiting.
assert.equal(spawnFailureOf(withLevel('connect ECONNREFUSED 10.0.0.5:22', 'client-socket')), 'unreachable')
assert.equal(spawnFailureOf(withLevel('Timed out while waiting for handshake', 'client-timeout')), 'unreachable')
assert.equal(spawnFailureOf(withLevel('getaddrinfo EAI_AGAIN host', 'client-dns')), 'unreachable')
assert.equal(spawnFailureOf(new Error('Timed out while waiting for connection')), 'unreachable') // our own connect timer
assert.equal(spawnFailureOf(Object.assign(new Error('(SSH) Channel open failure: Connection refused'), { reason: 2 })), 'unreachable') // target behind a jump host
assert.equal(spawnFailureOf(Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' })), 'unreachable') // telnet
assert.equal(spawnFailureOf(undefined), 'unreachable')

// Retrying won't fix these.
assert.equal(spawnFailureOf(withLevel('All configured authentication methods failed', 'client-authentication')), 'refused')
assert.equal(spawnFailureOf(withLevel('Host denied (verification failed)', 'handshake')), 'refused')
assert.equal(spawnFailureOf(withLevel('Failed to connect to agent', 'agent')), 'refused')
assert.equal(spawnFailureOf(spawnError('Private key not found in vault', 'refused')), 'refused')
// The server disconnecting the login (ssh2: numeric SSH disconnect reason, no level).
assert.equal(spawnFailureOf(Object.assign(new Error('Too many authentication failures'), { code: 2 })), 'refused')
assert.equal(spawnFailureOf(Object.assign(new Error('No more authentication methods available'), { code: 14 })), 'refused')
assert.equal(spawnFailureOf(Object.assign(new Error('Bad packet length'), { code: 2 })), 'unreachable')
assert.equal(spawnFailureOf(Object.assign(new Error('Service not available'), { code: 7 })), 'unreachable')

// The user said no.
assert.equal(spawnFailureOf(spawnError('Connection cancelled by user.', 'cancelled')), 'cancelled')

console.log('spawnFailure: all checks passed')
