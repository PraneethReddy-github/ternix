// Self-check for agent notification parsing and the workspace grid. Run: npx tsx src/utils/agentSignal.check.ts
import assert from 'node:assert/strict'
import { codexStatus, codexTitleStatus, gridLayout, notificationText } from './agentSignal.ts'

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

console.log('agentSignal: all checks passed')
