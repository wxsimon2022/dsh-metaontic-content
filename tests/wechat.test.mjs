import test from 'node:test'
import assert from 'node:assert/strict'
import { createDraft } from '../dist/app/wechat.js'

test('同步需要单次审批，正文转义，失败不泄露凭据或重试', async t => {
  let decision = 'denied'
  const ctx = { get: () => ({ request: async () => decision }) }
  assert.equal(createDraft(ctx, {}), undefined)
  const tool = createDraft(ctx, {
    METAONTIC_WECHAT_APP_ID: 'appid', METAONTIC_WECHAT_APP_SECRET: 'secret',
    METAONTIC_WECHAT_THUMB_MEDIA_ID: 'cover',
  })
  const run = () => tool.execute({ title: '标题', content: '<图>\n正文' },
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
