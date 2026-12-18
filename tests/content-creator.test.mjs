import { parse } from 'yaml'
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { systemPrompt } from '../dist/features/content/prompts/content-creator.js'
import { apply, inject } from 'dsh-metaontic-content/text-only'

const read = path => readFileSync(path, 'utf8')
const pkg = JSON.parse(read('package.json'))
const [{ insert }] = parse(read(pkg.dsh.bundle.patch))
const preset = insert[1]
const contentCreator = preset.config
const path = 'dsh-metaontic-content/presets/content-creator'
const asset = suffix => read(new URL(import.meta.resolve(path + suffix)))

test('根目录静态补丁只声明一个原生 Agent', () => {
  assert.equal(insert.length, 2)
  assert.equal(preset.id, 'preset-content-creator')
  assert.equal(preset.name, path)
  assert.match(asset(''), /export \{ default \} from ['"]@deepseek-ai\/dsh-agent-preset['"]/)
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.ok(pkg.files.includes('cordis.patch.yml'))
  assert.equal(contentCreator.id, 'content-creator')
  assert.equal(contentCreator.name, '自媒体创作助手')
  assert.equal(contentCreator.description, '帮助你发现选题、完善创意、撰写文章，让自媒体创作更简单。')
})

test('静态预设挂载人设模块，完整系统提示词，覆盖通用与公众号规则', () => {
  const persona = preset.config.plugins.find(row => row.id === 'persona')
  assert.equal(persona.name, pkg.name + '/persona')
  assert.equal(persona.config, undefined)
  assert.deepEqual([...systemPrompt.matchAll(/^## (.+)$/gm)].map(x => x[1]), [
    '角色定位', '核心原则',
    '角色与目标', '核心原则', '意图与需求', '策划与结构', '标题与正文',
    '风格与平台', '宣传、素材与事实', '修改、输出与自检', '工具边界',
    '意图识别', '引导式交流', '上下文管理', '通用创作',
    '微信公众号专项规则', '真实性要求', '工具与能力边界',
  ])
  // 固定审核后的组合全文，修改文案须复核后更新摘要。
  assert.equal(hash('sha256', systemPrompt.replaceAll('\r\n', '\n')),
    'b87332651c39912858d0f63208d59fab57466a22627ccbf6006cefc74c5cee97')
})

test('预设只挂载文字限制、人设和上下文压缩', () => {
  assert.deepEqual(preset.config.plugins.map(row => row.name),
    [pkg.name + '/text-only', pkg.name + '/persona', 'cordis:group'])
  assert.deepEqual(preset.config.plugins[2].config.map(row => row.id),
    ['compaction-basic', 'command-compact', 'tool-result-pruner'])
  assert.deepEqual(inject, ['tools'])
  const requests = []
  apply({ tools: { setRoot() {}, restrict: filter => requests.push(filter) } })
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
