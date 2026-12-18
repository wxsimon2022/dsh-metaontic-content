import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { nextVersion } from '../../../scripts/version.ts'

const args = process.argv.slice(2)
assert.ok(!args.length || (args.length === 1 && args[0] === '--online'), '仅支持 --online')
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const { name, version } = pkg
assert.equal(name, 'dsh-metaontic-content')
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
assert.equal(lock.version, version)
assert.equal(lock.packages[''].version, version)
const file = 'artifacts/' + name + '-' + version + '.tgz'
const tar = (...args) => execFileSync('tar', args, { encoding: 'utf8' })
const paths = tar('-tzf', file).trim().split('\n').map(path => {
  assert.ok(path.startsWith('package/'))
  return path.slice(8)
})
const allowed = pkg.files.map(pattern => new RegExp('^' + pattern.replaceAll('.', '\\.').replaceAll('*', '[^/]+') + '$'))
for (const path of paths) {
  assert.ok(['README.md', 'package.json'].includes(path) || allowed.some(re => re.test(path)), path)
  assert.equal(tar('-xOf', file, 'package/' + path), readFileSync(path, 'utf8'), path + ' 与当前构建不一致')
}
for (const path of ['package.json', 'README.md', 'dist/runtime/plugin.js', pkg.dsh.bundle.patch, ...Object.values(pkg.exports)]) {
  assert.ok(paths.includes(path.replace(/^\.\//, '').replace('*', 'zh')), path)
}
for (const path of ['locale/*.json', 'presets/content-creator/locale/*.json']) {
  for (const lang of ['zh', 'en']) assert.ok(paths.includes(path.replace('*', lang)), path)
}
const integrity = 'sha512-' + hash('sha512', readFileSync(file), 'base64')
console.log({ file, integrity, files: paths.length, next: nextVersion(version) })
if (args.length) {
  const metadata = JSON.parse(execFileSync('npm', [
    'view', name + '@' + version, 'version', 'dist.integrity', 'dist-tags.latest',
    '--json', '--registry=https://registry.npmjs.org/', '--fetch-retries=1',
  ], { encoding: 'utf8' }))
  assert.equal(metadata.version, version)
  assert.equal(metadata['dist.integrity'], integrity)
  console.log('npm 版本和 SHA-512 一致，latest =', metadata['dist-tags.latest'])
}
