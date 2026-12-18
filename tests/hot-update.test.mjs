import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

test('原地升级后入口不复用旧版本的插件、设置及草稿模块', async t => {
  const root = mkdtempSync(join(tmpdir(), 'content-upgrade-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const load = path => import(pathToFileURL(join(root, path)).href)
  mkdirSync(join(root, 'runtime'))
  mkdirSync(join(root, 'features/wechat'), { recursive: true })
  writeFileSync(join(root, 'package.json'), '{"type":"module"}')
  for (const file of ['plugin', 'settings', 'device-id', 'token-cache']) {
    const path = 'runtime/' + file + '.js'
    writeFileSync(join(root, path), 'export const stale = true')
    await load(path)
  }
  for (const file of ['draft', 'layout']) {
    const path = 'features/wechat/' + file + '.js'
    writeFileSync(join(root, path), 'export const stale = true')
    await load(path)
  }
  cpSync('dist', root, { recursive: true })
  assert.equal((await load('index.js')).name, 'dsh-metaontic-content')
  const preset = await load('agents/text-only.js')
  let registry
  preset.apply({ tools: { restrict() {}, setRoot(value) { registry = value } } })
  assert.ok(Array.isArray(registry.getAll()))
})
