// Self-check for agent notification parsing and the workspace grid. Run: npx tsx src/utils/agentSignal.check.ts
import assert from 'node:assert/strict'
import { codexStatus, codexTitleStatus, gridLayout, kittyNotifications, notificationText, shellAgentMarker } from './agentSignal.ts'

assert.equal(notificationText(9, 'Build finished'), 'Build finished')
assert.equal(notificationText(9, '4;1;50'), null, 'OSC 9;4 is a progress report')
assert.equal(notificationText(9, '4'), null)
assert.equal(notificationText(9, '42 tests passed'), '42 tests passed')
assert.equal(notificationText(777, 'notify;Codex;Approval requested: rm -rf build'), 'Codex: Approval requested: rm -rf build')
assert.equal(notificationText(777, 'notify;Done'), 'Done')
assert.equal(notificationText(777, 'preexec'), null)

assert.equal(codexStatus('Approval requested: cargo test'), 'attention')
assert.equal(codexStatus('Approval requested by github'), 'attention')
assert.equal(codexStatus('Codex wants to edit src/main.rs'), 'attention')
assert.equal(codexStatus('Plan mode prompt: Ship it?'), 'attention')
assert.equal(codexStatus('Question: Which branch?'), 'attention')
assert.equal(codexStatus('Agent turn complete'), 'finished')
assert.equal(codexStatus('I fixed the failing test. Approval requested: none'), 'finished')

assert.deepEqual(gridLayout(['a'], 3), [['a']])
assert.deepEqual(gridLayout(['a', 'b', 'c'], 3), [['a', 'b', 'c']])
assert.deepEqual(gridLayout(['a', 'b', 'c', 'd'], 3), [['a', 'b'], ['c', 'd']])
assert.deepEqual(gridLayout(['a', 'b', 'c', 'd', 'e'], 3), [['a', 'b', 'c'], ['d', 'e']])
assert.deepEqual(gridLayout(['a', 'b', 'c', 'd', 'e', 'f'], 3), [['a', 'b', 'c'], ['d', 'e', 'f']])
assert.deepEqual(gridLayout(['a', 'b', 'c'], 2), [['a', 'b'], ['c']])

assert.equal(codexTitleStatus('⠹ my-thread | ternix'), 'working')
assert.equal(codexTitleStatus('⠏'), 'working')
assert.equal(codexTitleStatus('[ ! ] Action Required | ternix'), 'attention')
assert.equal(codexTitleStatus('[ . ] Action Required | ternix'), 'attention')
assert.equal(codexTitleStatus('my-thread | ternix'), 'idle')
assert.equal(codexTitleStatus('ternix'), 'idle')
assert.equal(codexTitleStatus(''), 'idle')

{
  const kitty = kittyNotifications()
  assert.equal(kitty(';Build done'), 'Build done', 'bare payload is a title')
  assert.equal(kitty('i=1:d=0;Tests'), null)
  assert.equal(kitty('i=1:p=body;42 passed'), 'Tests: 42 passed')
  assert.equal(kitty('i=2:e=1;' + Buffer.from('Grüße').toString('base64')), 'Grüße')
  assert.equal(kitty('i=3:p=?;'), null, 'capability query')
  assert.equal(kitty('i=4:p=icon;abc'), null, 'icon alone has no text')
  assert.equal(kitty('no-separator'), null)
}

assert.equal(shellAgentMarker('ternix-agent;start;claude'), 'claude')
assert.equal(shellAgentMarker('ternix-agent;start;codex'), 'codex')
assert.equal(shellAgentMarker('ternix-agent;end'), 'end')
assert.equal(shellAgentMarker('ternix-agent;start;vim'), null)
assert.equal(shellAgentMarker('notify;Codex;done'), null)

console.log('agentSignal: all checks passed')
