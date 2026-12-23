// Packaging changes the app after Electron signed it, and Apple Silicon refuses to run a broken
// signature. An ad-hoc one needs no Apple certificate; if one is ever configured,
// electron-builder signs over this.
const { execFileSync } = require('node:child_process')
const { join } = require('node:path')

exports.default = ({ electronPlatformName, appOutDir, packager }) => {
  if (electronPlatformName !== 'darwin') return
  const app = join(appOutDir, `${packager.appInfo.productFilename}.app`)
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' })
}
