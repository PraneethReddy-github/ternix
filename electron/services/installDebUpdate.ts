import { execFile } from 'node:child_process'
import { isAbsolute } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)

export async function installDebUpdate(file: string, version: string): Promise<void> {
  if (!isAbsolute(file) || !file.endsWith('.deb')) throw new Error('The Debian update file is missing or invalid.')

  const apt = '/usr/bin/apt-get'
  const args = ['--yes', '--no-remove', 'install', file]
  try {
    if (process.getuid?.() === 0) await run(apt, args)
    else await run('/usr/bin/pkexec', ['--disable-internal-agent', apt, ...args])
  } catch (error) {
    const result = error as Error & { code?: string | number; stderr?: string }
    const reason = result.code === 'ENOENT'
      ? 'APT or the desktop authorization helper is unavailable. Download the package and install it with APT.'
      : result.stderr?.trim() || result.message
    throw new Error(`Could not install Ternix ${version}. ${reason}`)
  }

  const { stdout } = await run('/usr/bin/dpkg-query', ['-W', '-f=${Status}\t${Version}', 'ternix'])
  if (stdout.trim() !== `install ok installed\t${version}`) {
    throw new Error(`APT did not confirm that Ternix ${version} is installed.`)
  }
}
