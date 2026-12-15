import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { systemPrompt } from '../dist/agents/prompts/content-creator.js'
import { contentCreator } from '../dist/agents/content-creator.js'
import { apply, inject } from 'dsh-metaontic-content/text-only'

const read = path => readFileSync(path, 'utf8')
const pkg = JSON.parse(read('package.json'))
const [{ insert }] = JSON.parse(read(pkg.dsh.bundle.patch))
const preset = insert[1]
const path = 'dsh-metaontic-content/presets/content-creator'
const asset = suffix => read(new URL(import.meta.resolve(path + suffix)))

test('构建补丁只声明一个原生 Agent，配置与源码一致', () => {
  assert.equal(insert.length, 2)
  assert.equal(preset.id, 'preset-content-creator')
  assert.equal(preset.name, path)
  assert.match(asset(''), /export \{ default \} from ['"]@deepseek-ai\/dsh-agent-preset['"]/)
  assert.deepEqual(preset.config, contentCreator)
  assert.equal(contentCreator.id, 'content-creator')
  assert.equal(contentCreator.name, '自媒体创作助手')
  assert.equal(contentCreator.description, '帮助你发现选题、完善创意、撰写文章，让自媒体创作更简单。')
})

test('原生 persona 收到完整系统提示词，覆盖全部 13 节', () => {
  const persona = preset.config.plugins.find(row => row.name === '@deepseek-ai/dsh-persona')
  assert.equal(persona.config.prefix, systemPrompt)
  assert.deepEqual([...systemPrompt.matchAll(/^## (.+)$/gm)].map(x => x[1]), [
    '角色定位', '核心原则', '意图识别', '引导式交流', '选题策划', '标题创作', '文章大纲',
    '写作要求', '真实性要求', '修改与润色', '上下文管理', '工具与能力边界', '输出要求',
  ])
  // 固定用户提供的全文，修改文案须复核后更新摘要。
  assert.equal(hash('sha256', systemPrompt.replaceAll('\r\n', '\n')),
    'e4cba2068f7b89f0ef4ba3b67058aae1404b296c3a84661bfb1201d79119606b')
})

test('预设只挂载文字限制、人设和上下文压缩', () => {
  assert.deepEqual(preset.config.plugins.map(row => row.name),
    [pkg.name + '/text-only', '@deepseek-ai/dsh-persona', 'cordis:group'])
  assert.deepEqual(preset.config.plugins[2].config.map(row => row.id),
    ['compaction-basic', 'command-compact', 'tool-result-pruner'])
  assert.deepEqual(inject, ['tools'])
  const requests = []
  apply({ tools: { restrict: filter => requests.push(filter) } })
  assert.deepEqual(requests, [{ allow: [] }])
  assert.throws(() => apply({}), TypeError)
})

test('预设导出可读取中英文元数据和独立矢量图标', () => {
  assert.deepEqual(JSON.parse(asset('/locale/zh.json')).meta,
    { title: contentCreator.name, description: contentCreator.description })
  assert.equal(JSON.parse(asset('/locale/en.json')).meta.title, 'Content Creator')
  const svg = asset('/icon')
  assert.match(svg, /viewBox="0 0 24 24"/)
  assert.match(svg, /stroke="currentColor"/)
  assert.doesNotMatch(svg, /href=|<image|<script|<animate/)
})
