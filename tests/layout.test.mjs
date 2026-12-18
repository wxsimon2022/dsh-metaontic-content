import test from 'node:test'
import assert from 'node:assert/strict'
import { formatArticle } from '../dist/features/wechat/layout.js'

test('手机排版保留层级、引文、列表顺序和分隔线，仅移除首行重复主标题', () => {
  const html = formatArticle('标题', '# 标题\r\n## 章节\n### 内容\n> 引文\n- 项目\n3. 三\n---\n# 结尾')
  assert.doesNotMatch(html, /标题|###|---/)
  assert.match(html, /19px.*章节.*17px.*内容.*background-color.*引文.*•.*项目.*3\..*三.*border-top.*结尾/)
  assert.match(formatArticle('主标题', '# 其他标题'), /其他标题/)
})

test('转义用户 HTML，保留不完整标记和普通符号', () => {
  const html = formatArticle('标题', '**<img src=x>** & 5 > 2\n**未闭合\n-10℃')
  assert.match(html, /<strong[^>]*>&lt;img src=x&gt;<\/strong> &amp; 5 &gt; 2/)
  assert.match(html, /\*\*未闭合/)
  assert.match(html, /-10℃/)
  assert.equal(formatArticle('标题', '## 章节\n**<b>**', 'plain'), '<p>## 章节</p><p>**&lt;b&gt;**</p>')
})
