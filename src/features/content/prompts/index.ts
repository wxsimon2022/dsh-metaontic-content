import { base } from './base.js'
import { intent } from './intent.js'
import { interaction } from './interaction.js'
import { wechat } from './wechat/index.js'
import { boundaries } from './boundaries.js'
import { writer } from './writer.js'

export const systemPrompt = [
  base,
  writer,
  intent,
  interaction,
  wechat,
  boundaries,
].join('\n\n')
