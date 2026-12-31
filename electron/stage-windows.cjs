const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const unpacked = path.join(root, 'release', 'win-unpacked')
const exe = path.join(unpacked, 'FireControl.exe')

function copyDir(from, to) {
  fs.rmSync(to, { recursive: true, force: true })
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.cpSync(from, to, { recursive: true })
}

if (!fs.existsSync(exe)) {
  console.error('Windows desktop build is missing FireControl.exe in release/win-unpacked.')
  process.exit(1)
}

fs.copyFileSync(exe, path.join(unpacked, 'FireControl-Desktop.exe'))

const desktopDir = path.join(root, 'desktop')
copyDir(unpacked, desktopDir)
copyDir(unpacked, path.join(desktopDir, 'win-unpacked'))
copyDir(unpacked, path.join(root, 'FireControl-Desktop'))

console.log('Staged Windows desktop shell for the installer:')
console.log(`  ${path.join(unpacked, 'FireControl.exe')}`)
console.log(`  ${path.join(unpacked, 'FireControl-Desktop.exe')}`)
console.log(`  ${path.join(desktopDir, 'FireControl.exe')}`)
console.log(`  ${unpacked}`)
