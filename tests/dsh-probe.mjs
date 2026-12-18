// 仅挂在测试专用的临时 profile 内，不随 npm 包分发。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createScope } from '@deepseek-ai/dsh-scope'

export const inject = ['agentPresets', 'tools', 'systemPrompt']

export function apply(ctx) {
  const registry = ctx.agentPresets
  async function verify() {
    const manifest = import.meta.resolve('dsh-metaontic-content/package.json')
    const bundleFile = path => readFileSync(new URL(import.meta.resolve('dsh-metaontic-content/' + path)), 'utf8')
    assert.match(bundleFile('icon'), /<svg/)
    for (const [lang, title] of [['zh', '自媒体创作助手'], ['en', 'Content Creator']]) {
      const { meta } = JSON.parse(bundleFile('locale/' + lang + '.json'))
      assert.ok(readFileSync(new URL(meta.detail, manifest), 'utf8').includes(title))
    }
    const asset = path => readFileSync(new URL(import.meta.resolve('dsh-metaontic-content/presets/content-creator/' + path)), 'utf8')
    assert.match(asset('icon'), /<svg/)
    assert.equal(JSON.parse(asset('locale/en.json')).meta.title, 'Content Creator')
    const config = JSON.parse(readFileSync(new URL('./preset.json', import.meta.url), 'utf8'))
    const id = 'content-creator'
    const rows = async key => (await registry.list()).filter(row => row.id === key)
    assert.deepEqual(await rows(id), [{ id, name: config.name, description: config.description }])
    const key = {}
    const scope = createScope(ctx, key)
    try {
      const count = ctx.tools.getAll(key).length
      assert.ok(count > 0)
      await registry.mount(scope.ctx, id)
      await registry.mount(scope.ctx, id)
      const prompt = await ctx.systemPrompt.assemble({ scope: key })
      assert.ok(JSON.stringify(prompt).includes('微信公众号专项规则'), '未加载插件提示词')
      assert.deepEqual(ctx.tools.getAll(key).map(tool => tool.name), ['metaontic_wechat_draft'])
      const [declared] = ctx.tools.getAll(key)
      assert.strictEqual(ctx.tools.get(declared.name, key), declared)
      assert.ok(!ctx.tools.getAll().some(tool => tool.name === 'metaontic_wechat_draft'))
      assert.ok(scope.ctx.get('approval')?.request, '缺少审批服务')
      assert.ok(scope.ctx.get('attachments')?.readImage, '缺少附件服务')
      assert.ok(ctx.tools.getAll().length > 0)
      console.log('Inherited tools', count, 'after mount 1')
    } finally {
      await scope.dispose()
    }
    await assert.rejects(registry.register(config), /Duplicate agent preset/)
    assert.equal((await rows(id)).length, 1)
    // 用独立 ID 验证相同配置的注销和重挂载，不触碰宿主拥有的原注册。
    const copy = { ...config, id: id + '-test' }
    for (let i = 0; i < 2; i++) {
      const unregister = await registry.register(copy)
      try {
        assert.deepEqual(await registry.resolve(copy.id), { id: copy.id })
      } finally {
        await unregister()
      }
      assert.equal((await rows(copy.id)).length, 0)
    }
    console.log('CONTENT_PRESET_OK')
  }
  // 宿主的 list() 必须在 Loader 激活阶段结束后执行。
  setImmediate(() => verify().catch(error => console.error('CONTENT_PRESET_ERROR', error)))
}
