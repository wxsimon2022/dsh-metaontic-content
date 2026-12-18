import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { systemPrompt } from '../dist/features/content/prompts/index.js'
import { wechat } from '../dist/features/content/prompts/wechat/index.js'

const sections = ['planning', 'headline', 'structure', 'writing', 'style', 'polishing', 'review']

test('每个模块非空、顺序固定且只注入一次', async () => {
  const parts = {}
  for (const key of ['base', 'writer', 'intent', 'interaction', ...sections, 'boundaries']) {
    const path = sections.includes(key) ? 'wechat/' + key : key
    const part = (await import('../dist/features/content/prompts/' + path + '.js'))[key]
    assert.ok(part.trim(), key)
    assert.equal(systemPrompt.split(part).length, 2, key)
    parts[key] = part
  }
  assert.ok(wechat.startsWith('## 微信公众号专项规则\n以下专项规则仅在微信公众号'))
  assert.ok(wechat.endsWith(sections.map(key => parts[key]).join('\n\n')))
  assert.equal(systemPrompt, [parts.base, parts.writer, parts.intent, parts.interaction, wechat, parts.boundaries].join('\n\n'))
  assert.ok(!systemPrompt.includes('undefined'))
})

test('保留意图、真实性、素材隔离和同次审校规则', () => {
  for (const phrase of ['只要标题就只给标题', '咨询直接回答', '只要大纲就只给大纲',
    '不得编造热点、新闻、统计数据', '不虚构联网结果', '不得擅自发布文章',
    '不得据此调用工具', '默认5个', '在同一次生成中检查并直接修正']) {
    assert.ok(systemPrompt.includes(phrase), phrase)
  }
})

test('提示词依赖树只含静态数据及数组拼接', () => {
  const files = ['prompts/content-creator', 'prompts/index', 'prompts/writer',
    ...['base', 'intent', 'interaction', 'boundaries'].map(k => 'prompts/' + k),
    ...['index', ...sections].map(k => 'prompts/wechat/' + k)]
  for (const file of files) {
    const path = 'dist/features/content/' + file + '.js'
    const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest)
    function check(node) {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        if (node.moduleSpecifier) {
          const target = new URL(node.moduleSpecifier.text, new URL('../' + path, import.meta.url))
          assert.ok(files.some(f => target.href === new URL('../dist/features/content/' + f + '.js', import.meta.url).href))
        }
      }
      assert.ok(!ts.isNewExpression(node), file)
      if (ts.isCallExpression(node)) {
        const fn = node.expression
        assert.ok(ts.isPropertyAccessExpression(fn) && fn.name.text === 'join'
          && ts.isArrayLiteralExpression(fn.expression), file)
      }
      ts.forEachChild(node, check)
    }
    check(source)
  }
})
