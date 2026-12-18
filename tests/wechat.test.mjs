import test from 'node:test'
import assert from 'node:assert/strict'
import { createDraft } from '../dist/features/wechat/draft.js'

test('同步需要单次审批，正文转义，失败不泄露凭据或重试', async t => {
  let decision = 'denied'
  const ctx = { get: () => ({ request: async () => decision }) }
  assert.equal(createDraft(ctx, () => []), undefined)
  const tool = createDraft(ctx, () => [{ name: '测试', appid: 'appid', secret: 'secret' }])
  const run = () => tool.execute({ title: '标题', layout: 'plain', coverId: 'cover', content: '<图>\n正文' },
    { agent: {}, signal: new AbortController().signal, callId: 'test' })
  const calls = []
  let reply = { media_id: 'draft-id' }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([url, JSON.parse(options.body)])
    if (url.endsWith('/stable_token')) return Response.json({ access_token: 'token' })
    if (!reply) throw Error('timeout secret')
    return Response.json(reply)
  })
  assert.match(await run(), /未同步/)
  assert.equal(calls.length, 0)
  decision = 'allowed-once'
  assert.match(await run(), /draft-id/)
  assert.deepEqual(calls[1], ['https://api.weixin.qq.com/cgi-bin/draft/add?access_token=token',
    { articles: [{ title: '标题', content: '<p>&lt;图&gt;</p><p>正文</p>', thumb_media_id: 'cover' }] }])
  reply = { errcode: 40007, errmsg: 'secret' }
  assert.equal(await run(), '微信拒绝创建草稿，错误码 40007')
  reply = null
  assert.match(await run(), /结果未知/)
  assert.equal(calls.length, 6)
})

test('排版主题随草稿一起审批，拒绝非法主题和没有正文的稿件', async t => {
  const approvals = []
  const ctx = { get: () => ({ request: async ({ reason }) => {
    approvals.push(reason)
    return 'allowed-once'
  } }) }
  const tool = createDraft(ctx, () => [{ name: '测试', appid: 'layout-test', secret: 'secret' }])
  const drafts = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/stable_token')) return Response.json({ access_token: 'token' })
    drafts.push(JSON.parse(options.body).articles[0].content)
    return Response.json({ media_id: 'draft-id' })
  })
  const run = (layout, content = '## 今天\n**开门**') => tool.execute({
    title: '店铺', coverId: 'cover', content, layout,
  }, { agent: {}, signal: new AbortController().signal, callId: 'test' })
  assert.match(await run('constructor'), /请选择/)
  assert.match(await run('smart', '# 店铺'), /非空正文/)
  assert.equal(approvals.length, 0)
  await run()
  await run('warm')
  assert.match(approvals[0], /青绿/)
  assert.match(approvals[1], /温暖人文/)
  assert.equal(drafts.length, 2)
  assert.match(drafts[0], /#12665f/)
  assert.match(drafts[1], /#90522f/)
  assert.doesNotMatch(drafts[0], /##|\*\*/)
})
