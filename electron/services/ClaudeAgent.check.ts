// Run with Node 22: node --experimental-strip-types electron/services/ClaudeAgent.check.ts
import assert from 'node:assert/strict'
import { claudeHooks, claudeStatusEndpoint } from './ClaudeAgent.ts'
import type { AgentActivity } from '@shared/index'

const url = await claudeStatusEndpoint()
assert.equal(new URL(url).hostname, '127.0.0.1')
const first: AgentActivity[] = []
const second: AgentActivity[] = []
const a = claudeHooks(url, (event) => first.push(event))
const b = claudeHooks(url, (event) => second.push(event))

function token(lease: typeof a): string {
  return JSON.parse(lease.args[1]).hooks.Notification[0].hooks[0].headers.Authorization
}

async function post(authorization: string, hook_event_name: string, fields: Record<string, unknown> = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { authorization, 'content-type': 'application/json' },
    body: JSON.stringify({ hook_event_name, ...fields })
  })
  return res.status
}

assert.equal(await post('Bearer invalid', 'Notification', { notification_type: 'permission_prompt' }), 404)
assert.equal(a.getActivity().status, 'pending')
assert.equal(await post(token(a), 'UserPromptSubmit'), 204)
await post(token(a), 'PermissionRequest')
await post(token(a), 'Notification', { notification_type: 'idle_prompt' })
await post(token(a), 'Notification', { notification_type: 'permission_prompt', agent_id: 'subagent' })
assert.equal(a.getActivity().status, 'working', 'an early request, idle notification, or subagent must not raise attention')
await post(token(a), 'Notification', { notification_type: 'permission_prompt' })
await post(token(b), 'UserPromptSubmit')
await post(token(b), 'Stop')
assert.equal(a.getActivity().status, 'attention')
assert.equal(b.getActivity().status, 'finished')
await post(token(a), 'PostToolBatch')
await post(token(a), 'StopFailure')
assert.deepEqual(first.map((activity) => activity.status), ['working', 'attention', 'working', 'failed'])
assert.deepEqual(second.map((activity) => activity.status), ['working', 'finished'])
assert.ok(first[0].sequence < first[1].sequence)
a.close()
assert.equal(await post(token(a), 'Stop'), 404)
b.close()
console.log('ClaudeAgent: hook isolation, approval state, completion and cleanup passed')
