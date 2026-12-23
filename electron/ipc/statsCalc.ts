// Pure numeric conversions for local system stats. Kept separate so they can be
// checked without spawning the platform commands that feed them.

/** ACPI thermal zones (Windows MSAcpi_ThermalZoneTemperature) report tenths of a Kelvin. */
export function kelvinTenthsToCelsius(tenthsK: number): number {
  return Math.round((tenthsK / 10 - 273.15) * 10) / 10
}

/**
 * Windows Get-Process reports cumulative CPU *seconds* per process, so instantaneous
 * %CPU is a delta between two samples: (CPU-seconds used ÷ wall-seconds elapsed) is the
 * number of cores' worth of work, normalised by core count to a percent of total capacity.
 */
export function cpuDeltaPercent(dCpuSec: number, dtSec: number, cores: number): number {
  if (dtSec <= 0 || cores <= 0) return 0
  const pct = (dCpuSec / dtSec) / cores * 100
  return pct > 0 ? Math.round(pct * 10) / 10 : 0
}

/** `df -kP` on macOS: the startup volume and anything mounted under /Volumes. */
export function parseMacDf(out: string): { path: string; used: number; total: number; percent: number }[] {
  return out.split('\n').flatMap((line) => {
    const m = /\s(\d+)\s+\d+\s+(\d+)\s+\d+%\s+(\/.*)$/.exec(line)
    if (!m || (m[3] !== '/' && !m[3].startsWith('/Volumes/'))) return []
    const total = Number(m[1]) * 1024
    if (!total) return []
    // APFS volumes share one container, so the used column of `/` covers only the system volume.
    const used = total - Number(m[2]) * 1024
    return [{ path: m[3], used, total, percent: Math.round(used / total * 100) }]
  })
}

/** `netstat -ib` on macOS: byte counters of each hardware interface that has carried traffic. */
export function parseMacNetstat(out: string): { iface: string; rxBytes: number; txBytes: number }[] {
  return out.split('\n').flatMap((line) => {
    const p = line.trim().split(/\s+/)
    // Name Mtu Network Address Ipkts Ierrs Ibytes Opkts Oerrs Obytes Coll. Loopback and tunnels have no address.
    if (p.length < 11 || !p[2].startsWith('<Link#')) return []
    const [rxBytes, txBytes] = [Number(p[6]), Number(p[9])]
    return rxBytes || txBytes ? [{ iface: p[0], rxBytes, txBytes }] : []
  })
}

/** Bytes in use from `vm_stat`, counted like Activity Monitor: app, wired and compressed memory. */
export function parseVmStat(out: string): number | null {
  const page = Number(/page size of (\d+) bytes/.exec(out)?.[1])
  const pages = (label: string) => Number(new RegExp(`^${label}:\\s+(\\d+)`, 'm').exec(out)?.[1])
  const used = (pages('Anonymous pages') - pages('Pages purgeable') + pages('Pages wired down') + pages('Pages occupied by compressor')) * page
  return Number.isFinite(used) ? used : null
}
