import { mkdirSync, writeFileSync } from 'node:fs'
import { contentCreator as config } from '../dist/agents/content-creator.js'
import { name } from '../dist/index.js'

const write = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
// JSON 是 YAML 的子集，避免把多行人设插入 YAML 时出现缩进或转义错误。
write('dist/cordis.patch.yml', [{ insert: [
  { id: name, name, config: {} },
  { id: 'preset-' + config.id, name: name + '/presets/' + config.id, config },
] }])
mkdirSync('dist/locale', { recursive: true })
write('dist/locale/zh.json', { meta: { title: config.name, description: config.description } })
write('dist/locale/en.json', { meta: {
  title: 'Content Creator',
  description: 'Discover topics, develop ideas and write articles with ease.',
} })
