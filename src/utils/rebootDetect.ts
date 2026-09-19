/**
 * The wall message a host broadcasts to every terminal as it goes down for a reboot —
 * systemd and sysvinit wording. A dropped session only uses it to say "rebooting" rather
 * than "connection lost"; the reconnect itself doesn't depend on it. The message stands on
 * a line of its own, which keeps the same words inside ordinary output (a log line, a
 * grep, source code) from counting.
 */
const REBOOT_NOTICE = /(?:^|\n)[ \t\r]*The system (?:will (?:soft-)?reboot|is going down for (?:soft-)?reboot)/i

export function isRebootNotice(output: string): boolean {
  return REBOOT_NOTICE.test(output)
}
