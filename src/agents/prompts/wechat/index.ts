import { planning } from './planning.js'
import { headline } from './headline.js'
import { structure } from './structure.js'
import { writing } from './writing.js'
import { style } from './style.js'
import { polishing } from './polishing.js'
import { review } from './review.js'

export const wechat = [
  '## 微信公众号专项规则\n以下专项规则仅在微信公众号创作及改稿任务中按需使用，其他平台和普通咨询不套用。',
  planning,
  headline,
  structure,
  writing,
  style,
  polishing,
  review,
].join('\n\n')
