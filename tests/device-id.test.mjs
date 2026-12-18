import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { promisify } from 'node:util'

const run = promisify(execFile)
function user(t) {
  const home = mkdtempSync(join(tmpdir(), 'content-id-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  return home
}
const file = home => join(home, '.metaontic/content/device-id')
async function load(home, profile = 'web', cwd = process.cwd()) {
  const { stdout } = await run(process.execPath, ['--input-type=module', '-e', `
    import { getDeviceId } from './dist/runtime/device-id.js'
    process.stdout.write(getDeviceId())
  `], { cwd, env: { ...process.env, HOME: home, USERPROFILE: home, DSH_HOME: join(home, profile) } })
  return stdout
}

test('并发首次加载仅产生一个 UUID，其他系统用户使用独立 ID', async t => {
  const home = user(t)
  const ids = await Promise.all(Array.from({ length: 8 }, () => load(home)))
  assert.equal(new Set(ids).size, 1)
  assert.match(ids[0], /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
  assert.notEqual(await load(user(t)), ids[0])
  assert.deepEqual(readdirSync(join(home, '.metaontic/content')), ['device-id'])
  if (process.platform !== 'win32') assert.equal(statSync(file(home)).mode & 0o077, 0)
})

test('切换 profile、替换安装目录和版本后保留原 ID 文件', async t => {
  const home = user(t)
  const id = await load(home)
  const before = statSync(file(home))
  const updated = user(t)
  cpSync('dist/runtime', join(updated, 'dist/runtime'), { recursive: true })
  writeFileSync(join(updated, 'package.json'), JSON.stringify({ type: 'module', version: '2.0.0' }))
  assert.equal(await load(home, 'other', updated), id)
  assert.equal(statSync(file(home)).mtimeMs, before.mtimeMs)
})

test('损坏的 ID 不被静默覆盖', async t => {
  const home = user(t)
  await load(home)
  writeFileSync(file(home), 'invalid')
  await assert.rejects(load(home), /设备 ID 文件格式无效/)
  assert.equal(readFileSync(file(home), 'utf8'), 'invalid')
})
