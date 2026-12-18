import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { settingsRoute } from '../dist/runtime/settings.js'
import { apply } from '../dist/agents/text-only.js'

const home = mkdtempSync(join(tmpdir(), 'content-settings-'))
process.env.HOME = process.env.USERPROFILE = home
for (const key of Object.keys(process.env)) if (key.startsWith('METAONTIC_WECHAT_')) delete process.env[key]
test.after(() => rmSync(home, { recursive: true, force: true }))

async function request(action, args = {}, expected = 200, address = '127.0.0.1') {
  const req = Object.assign(Readable.from([Buffer.from(JSON.stringify({ action, ...args }))]), {
    method: 'POST', socket: { remoteAddress: address },
    headers: { 'content-type': 'application/json', 'x-metaontic-settings': '1' },
  })
  let body, status
  await settingsRoute.handler(req, { writeHead(code) { status = code }, end(text) { body = text } },
    { signal: new AbortController().signal })
  assert.equal(status, expected, body)
  assert.doesNotMatch(body, /test-secret|test-token/)
  return JSON.parse(body)
}

test('多账号即时生效，密钥隔离，指定目标后只上传本次附件', async t => {
  let root, reason
  const ctx = {
    tools: { restrict() {}, setRoot(value) { root = value } },
    get: key => key === 'approval' ? { request: async input => { reason = input.reason; return 'allowed-once' } }
      : { readImage: async ref => {
        assert.equal(ref.attachmentId, 'latest')
        return { data: Buffer.from('89504e470d0a1a0a', 'hex') }
      } },
  }
  apply(ctx)
  assert.deepEqual(root.getAll(), [])
  const a = { name: '账号甲', appid: 'wx123', secret: 'test-secret' }
  const b = { name: '账号乙', appid: 'wx456', secret: 'test-secret-b' }
  await request('save', a, 403, '192.0.2.1')
  assert.deepEqual((await request('status')).accounts, [])
  for (const name of [undefined, '   ', 123]) {
    assert.equal((await request('save', { ...a, name }, 400)).error, '请填写公众号名称')
  }
  assert.equal((await request('save', { ...a, name: '  账号甲  ' })).accounts[0].name, a.name)
  await request('save', { ...b, name: a.name }, 400)
  await request('save', { ...b, secret: '' }, 400)
  await request('save', b)
  await request('save', { ...b, edit: b.appid, secret: '' })
  assert.equal(statSync(join(home, '.metaontic/content/wechat.json')).mode & 0o777, 0o600)
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(new URL(url).pathname)
    if (url.endsWith('/stable_token')) {
      assert.equal(JSON.parse(options.body).secret, b.secret)
      return Response.json({ access_token: 'test-token', expires_in: 7200 })
    }
    assert.equal(new URL(url).searchParams.get('access_token'), 'test-token')
    if (url.includes('add_material')) {
      assert.equal(options.body.get('media').type, 'image/png')
      return Response.json({ media_id: 'cover-id' })
    }
    assert.equal(JSON.parse(options.body).articles[0].thumb_media_id, 'cover-id')
    return Response.json({ media_id: 'draft-id' })
  })
  assert.equal((await request('test', { appid: b.appid, secret: '' })).connected, true)
  const messages = [{ source: { kind: 'user' }, content: [{ type: 'image', attachment: { attachmentId: 'old' } }] },
    { source: { kind: 'user' }, content: [] }]
  const exec = { agent: { session: { deriveMessages: () => messages } }, signal: new AbortController().signal }
  const [declared] = root.getAll()
  assert.strictEqual(root.get(declared.name), declared)
  assert.strictEqual(root.getAll()[0], declared)
  const run = account => root.get(declared.name).execute({ title: '文', content: '内容', account }, exec)
  assert.match(await run(), /请先指定/)
  assert.match(await run(b.name), /未同步/)
  assert.equal(calls.length, 1)
  messages[1].content.push({ type: 'image', attachment: { attachmentId: 'latest' } })
  assert.match(await run(b.name), /draft-id/)
  assert.match(reason, /账号乙/)
  assert.deepEqual(calls.slice(1), ['/cgi-bin/material/add_material', '/cgi-bin/draft/add'])
  const dir = join(home, ".metaontic/content/tokens")
  assert.equal(statSync(join(dir, readdirSync(dir)[0])).mode & 0o777, 0o600)
  await request('remove', b)
  assert.deepEqual(readdirSync(dir), [])
  assert.equal(root.getAll().length, 1)
  assert.notStrictEqual(root.get(declared.name), declared)
  await request('remove', a)
  assert.deepEqual(root.getAll(), [])
})

test('查询出口 IP 不发送账号凭据，忽略无效响应，鉴权时优先提示微信看到的 IP', async t => {
  let value = '203.0.113.7\n'
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response(value))
  assert.deepEqual(await request('publicIp'), { ip: '203.0.113.7' })
  const [url, options] = mock.mock.calls[0].arguments
  assert.equal(url, 'https://api.ipify.org')
  assert.equal(options.body, undefined)
  value = '999.10.10.10'
  assert.deepEqual(await request('publicIp'), { ip: null })
  value = JSON.stringify({ errcode: 40164, errmsg: 'invalid ip 203.0.113.9, not in whitelist' })
  assert.match((await request('test', { appid: 'wxnew', secret: 'test-secret' }, 400)).error, /203\.0\.113\.9/)
})

test('本机令牌隔离，遵循微信有效期和 7200 秒上限', async t => {
  const { cacheToken, readToken } = await import('../dist/runtime/token-cache.js')
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  cacheToken('a', 's', now, 'long', 9000)
  cacheToken('b', 's', now, 'short', 10)
  assert.equal(readToken('a', 'other'), undefined)
  assert.equal(readToken('b', 's'), 'short')
  now += 10000
  assert.equal(readToken('b', 's'), undefined)
  now += 7189999
  assert.equal(readToken('a', 's'), 'long')
  now++
  assert.equal(readToken('a', 's'), undefined)
})

test('八款排版的会话编号、预览、审批和微信提交一致，预览不访问微信', async t => {
  const { systemPrompt } = await import('../dist/features/content/prompts/index.js')
  const { createDraft } = await import('../dist/features/wechat/draft.js')
  const { layouts } = await request('status')
  const text = '## 早上\n> 你好\n**今天** <b>\n---\n' + '正文'.repeat(800)
  const previews = new Set()
  let approval, draft, calls = 0
  const tool = createDraft({ get: () => ({ request: async ({ reason }) => {
    approval = reason
    return 'allowed-once'
  } }) }, () => [{ appid: 'preview', name: '订阅号', secret: 'secret' }])
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    calls++
    if (url.endsWith('stable_token')) return Response.json({ access_token: 'token' })
    draft = JSON.parse(opts.body).articles[0].content
    return Response.json({ media_id: 'ok' })
  })
  assert.deepEqual(Object.keys(layouts), ['tech', 'smart', 'warm', 'mono', 'red', 'violet', 'orange', 'plain'])
  assert.deepEqual(tool.parameters.properties.layout.enum, Object.keys(layouts))
  for (const [i, [layout, name]] of Object.entries(layouts).entries()) {
    assert.ok(systemPrompt.includes('\n' + (i + 1) + ' ' + name + ' ·'))
    const before = calls
    const { html } = await request('preview', { text, layout })
    assert.equal(calls, before)
    assert.ok(html.includes('&lt;b&gt;'))
    previews.add(html)
    await tool.execute({ title: '文章', content: text, layout, coverId: 'cover' },
      { agent: {}, signal: new AbortController().signal, callId: 'test' })
    assert.ok(approval.includes(name))
    assert.equal(draft, html)
  }
  assert.equal(previews.size, 8)
  await request('preview', { text: '正文', layout: 'constructor' }, 400)
  await request('save', { text }, 413)
})
