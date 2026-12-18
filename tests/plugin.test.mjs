import { parse } from 'yaml'
import { nextVersion } from '../scripts/version.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import * as plugin from 'dsh-metaontic-content'

const home = mkdtempSync(join(tmpdir(), 'content-user-'))
process.env.HOME = process.env.USERPROFILE = home
test.after(() => rmSync(home, { recursive: true, force: true }))

const read = path => readFileSync(path, 'utf8')
const pkg = JSON.parse(read('package.json'))
const title = 'MetaOntic 自媒体助手'
const ready = '插件已成功加载。'

test('包名、描述、补丁和语言资源一致', () => {
  assert.equal(pkg.name, 'dsh-metaontic-content')
  const lock = JSON.parse(read('package-lock.json'))
  assert.equal(lock.version, pkg.version)
  assert.equal(lock.packages[''].version, pkg.version)
  assert.doesNotThrow(() => nextVersion(pkg.version))
  assert.equal(pkg.description, '面向自媒体创作者的 AI 内容创作助手。')
  const patch = read(pkg.dsh.bundle.patch)
  assert.deepEqual(parse(patch)[0].insert[0], { id: pkg.name, name: pkg.name, config: {} })
  const meta = lang => JSON.parse(read(pkg.exports['./locale/*.json'].replace('*', lang))).meta
  assert.deepEqual(meta('zh'), { title, description: pkg.description, detail: 'plugin-detail.md' })
  assert.equal(meta('en').detail, 'plugin-detail.en.md')
  assert.equal(meta('en').title, 'MetaOntic Content')
  assert.ok(meta('en').description)
})

test('插件图标、详情及授权文档都纳入打包清单', () => {
  assert.equal(pkg.license, 'SEE LICENSE IN LICENSE')
  assert.equal(pkg.exports['./icon'], './icon.svg')
  assert.match(read('icon.svg'), /<svg/)
  for (const file of ['icon.svg', 'plugin-detail.md', 'plugin-detail.en.md',
    'LICENSE', 'THIRD_PARTY_NOTICES.md', 'README.en.md', 'CHANGELOG.md']) {
    assert.ok(pkg.files.includes(file), file)
    assert.ok(read(file).trim().length > 0, file)
  }
})

test('构建入口可导入且导出路径存在', () => {
  assert.equal(pkg.main, pkg.exports['.'])
  assert.equal(plugin.name, pkg.name)
  assert.equal(typeof plugin.apply, 'function')
  for (const path of Object.values(pkg.exports)) {
    if (!path.includes('*')) assert.ok(statSync(path).size > 0)
  }
})

function context() {
  const effects = []
  const messages = []
  return {
    messages, effects,
    logger: { info: message => messages.push(message) },
    effect(start) { effects.push(start()) },
    unload() { for (const dispose of effects.splice(0).reverse()) dispose() },
  }
}

test('初始化不依赖配置，各上下文独立', () => {
  for (const ctx of [context(), context()]) {
    plugin.apply(ctx)
    assert.deepEqual(ctx.messages, [title + '：' + ready])
    ctx.unload()
  }
})

test('同一上下文重复初始化只挂载一次，卸载后能再次挂载', () => {
  const ctx = context()
  plugin.apply(ctx)
  plugin.apply(ctx)
  assert.equal(ctx.effects.length, 1)
  assert.equal(ctx.messages.length, 1)
  ctx.unload()
  plugin.apply(ctx)
  assert.equal(ctx.messages.length, 2)
  ctx.unload()
})

test('初始化失败保留原因并可重试', () => {
  const ctx = context()
  const cause = new Error('logger')
  const logger = ctx.logger
  ctx.logger = { info() { throw cause } }
  assert.throws(() => plugin.apply(ctx), { message: pkg.name + ' 宿主初始化失败', cause })
  ctx.logger = logger
  plugin.apply(ctx)
  assert.equal(ctx.effects.length, 1)
  ctx.unload()
})

function client() {
  let entry
  const window = { __ModuleLoader__: { load(value) { entry = value } } }
  runInNewContext(read(pkg.exports['./client']), { window })
  assert.equal(entry.id, pkg.name)
  return entry.factory(key => {
    assert.equal(key, 'react')
    return { useState: value => [value], useEffect() {}, createElement: (_, props, ...children) => children.join('\n') }
  })
}

test('公众号独立设置页注册，重复加载、释放和重挂载', () => {
  const ui = client()
  assert.deepEqual([...ui.inject], ['slots'])
  const ctx = context()
  let count = 0
  ctx.slots = {
    inject(slot, mount) {
      assert.equal(slot, 'settings.section')
      return mount()
    },
    register(options, page) {
      assert.equal(options.name, 'settings.section')
      assert.equal(options.id, pkg.name + '-wechat')
      assert.equal(options.label(), '微信公众号')
      assert.equal(typeof options.order, 'number')
      assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-settings'))
      const content = page()
      assert.match(content, /微信公众号设置[\s\S]*正在加载设置/)
      assert.match(content, /本机公网出口 IP.*IP 白名单/)
      count++
      return () => { count-- }
    },
  }
  for (let i = 0; i < 2; i++) {
    ui.apply(ctx)
    ui.apply(ctx)
    assert.equal(count, 1)
    ctx.unload()
    assert.equal(count, 0)
  }
})

test('公众号设置页注册失败时给出插件名和原因', () => {
  const ctx = context()
  const cause = new Error('slot')
  ctx.slots = { inject() { throw cause } }
  assert.throws(() => client().apply(ctx), { message: pkg.name + ' 公众号设置页注册失败', cause })
  assert.equal(ctx.effects.length, 0)
})
