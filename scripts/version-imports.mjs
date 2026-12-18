// DSH 热更新会重新导入入口，但 Node 会沿用相同 URL 的子模块。
// 给宿主端 运行时和业务依赖加上包版本，避免同一进程混用两版设置和草稿协议。
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
for (const file of ['dist/index.js', 'dist/agents/text-only.js', 'dist/agents/persona.js', 'dist/client/index.js',
  ...['dist/runtime', 'dist/features/wechat'].flatMap(directory =>
    readdirSync(directory).filter(name => name.endsWith('.js')).map(name => directory + '/' + name))]) {
  const source = readFileSync(file, 'utf8')
  const updated = source.replace(/(\bfrom\s+['"]\.{1,2}\/[^'"]+\.js)(['"])/g, '$1?v=' + version + '$2')
  if (updated !== source) writeFileSync(file, updated)
}
