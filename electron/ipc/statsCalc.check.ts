// Self-check for local-stats numeric conversions.
// Run: node --experimental-strip-types electron/ipc/statsCalc.check.ts
import assert from 'node:assert/strict'
import { kelvinTenthsToCelsius, cpuDeltaPercent, parseMacDf, parseMacNetstat, parseVmStat } from './statsCalc.ts'

// 3000 tenths-K = 300.0 K = 26.85 °C → 26.9 rounded. Typical CPU ~50 °C = 3231.5 tenths-K.
assert.equal(kelvinTenthsToCelsius(3000), 26.9)
assert.equal(kelvinTenthsToCelsius(2731.5), 0) // 273.15 K = 0 °C
assert.equal(kelvinTenthsToCelsius(3231), 50) // ~50 °C

// A process burning one whole core over a 15 s window on an 8-core box = 1/8 = 12.5 %.
assert.equal(cpuDeltaPercent(15, 15, 8), 12.5)
// Two full cores over 2 s on 4 cores = 50 %.
assert.equal(cpuDeltaPercent(4, 2, 4), 50)
// Degenerate inputs never divide by zero or go negative.
assert.equal(cpuDeltaPercent(5, 0, 8), 0)
assert.equal(cpuDeltaPercent(5, 10, 0), 0)
assert.equal(cpuDeltaPercent(-1, 10, 8), 0)

// macOS: `/` counts the whole APFS container, helper volumes are hidden, names may hold spaces.
assert.deepEqual(parseMacDf(`Filesystem     1024-blocks      Used Available Capacity  Mounted on
/dev/disk3s1s1   1000   100       400     20%    /
devfs             200   200         0    100%    /dev
/dev/disk3s6     1000    10       400      3%    /System/Volumes/VM
/dev/disk5s1      500   100       400     20%    /Volumes/My Disk
`), [
  { path: '/', used: 600 * 1024, total: 1000 * 1024, percent: 60 },
  { path: '/Volumes/My Disk', used: 100 * 1024, total: 500 * 1024, percent: 20 }
])
assert.deepEqual(parseMacNetstat(`Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll
lo0        16384 <Link#1>                          10     0       1000       10     0       1000     0
en3        1500  <Link#4>    aa:bb:cc:dd:ee:01        0     0          0        0     0          0     0
en0        1500  <Link#6>    aa:bb:cc:dd:ee:02       50     0       5000       40     0       4000     0
en0        1500  192.168.1     192.168.1.5         50     -       5000       40     -       4000     -
`), [{ iface: 'en0', rxBytes: 5000, txBytes: 4000 }])
assert.equal(parseVmStat(`Mach Virtual Memory Statistics: (page size of 16384 bytes)
Pages free:                                3000.
Pages wired down:                           200.
Pages purgeable:                             50.
Anonymous pages:                           1000.
Pages occupied by compressor:               100.
`), 1250 * 16384)
assert.equal(parseVmStat(''), null)

console.log('statsCalc: all checks passed')
