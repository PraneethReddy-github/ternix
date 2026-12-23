// Loads the native modules shipped inside a packaged build with that build's own Electron runtime.
// Run as: ELECTRON_RUN_AS_NODE=1 <packaged executable> scripts/smoke-native.cjs
const assert = require('node:assert/strict')
const { createRequire } = require('node:module')
const { dirname, join } = require('node:path')

const resources = process.platform === 'darwin' ? '../Resources' : 'resources'
const requireApp = createRequire(join(dirname(process.execPath), resources, 'app.asar', 'package.json'))

const Database = requireApp('better-sqlite3')
const db = new Database(':memory:')
assert.equal(db.prepare('SELECT 1 AS value').get().value, 1)
db.close()

const { SerialPort } = requireApp('serialport')
assert.equal(typeof SerialPort, 'function')

// Without keytar the vault key silently falls back to a file.
assert.equal(typeof requireApp('keytar').getPassword, 'function')

const [shell, args] = process.platform === 'win32'
  ? ['cmd.exe', ['/d', '/c', 'echo TERNIX_PTY_OK']]
  : ['/bin/sh', ['-c', 'printf TERNIX_PTY_OK']]
const terminal = requireApp('node-pty').spawn(shell, args, { cols: 80, rows: 24 })
process.exitCode = 1
let output = ''
terminal.onData((data) => { output += data })
terminal.onExit(({ exitCode }) => {
  assert.equal(exitCode, 0)
  assert.match(output, /TERNIX_PTY_OK/)
  process.exitCode = 0
  console.log('Packaged SQLite, serial, keychain, and PTY loaded successfully')
  // Windows GUI executables may drop stdout, so CI can check this file instead.
  if (process.env.SMOKE_RESULT) require('node:fs').writeFileSync(process.env.SMOKE_RESULT, 'TERNIX_SMOKE_OK')
  // ConPTY keeps helper handles open on Windows; leave once the check has passed.
  setTimeout(() => process.exit(0), 100)
})
