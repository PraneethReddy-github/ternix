// Self-check for reboot-notice detection. Run: node --experimental-strip-types src/utils/rebootDetect.check.ts
import assert from 'node:assert/strict'
import { isRebootNotice } from './rebootDetect.ts'

// systemd (current and older wording), sysvinit, soft-reboot.
assert.ok(isRebootNotice('\r\nBroadcast message from root@host on pts/0 (Fri 2026-09-18 10:00:00 UTC):\r\n\r\nThe system will reboot now!\r\n'))
assert.ok(isRebootNotice('The system will reboot at Fri 2026-09-18 10:05:00 UTC!'))
assert.ok(isRebootNotice('The system is going down for reboot NOW!'))
assert.ok(isRebootNotice('The system will soft-reboot now!'))

// Shutdowns that don't come back, and ordinary output.
assert.ok(!isRebootNotice('The system will power off now!'))
assert.ok(!isRebootNotice('The system is going down for poweroff NOW!'))
assert.ok(!isRebootNotice('user@host:~$ sudo reboot now\r\n'))
assert.ok(!isRebootNotice('*** System restart required ***'))
// The same words inside ordinary output: a log line, a grep, source code.
assert.ok(!isRebootNotice('Sep 18 10:00:00 host systemd-logind[812]: The system will reboot now!\r\n'))
assert.ok(!isRebootNotice("assert.ok(isRebootNotice('The system will reboot now!'))\n"))

console.log('rebootDetect: all checks passed')
