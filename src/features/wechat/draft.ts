import { formatArticle, isLayout, layouts, type Layout } from './layout.js'
import { cacheToken, clearToken, readToken } from '../../runtime/token-cache.js'
import type { Account } from '../../runtime/settings.js'

interface Ref { attachmentId: string; name?: string }
interface Message { source?: { kind: string }; content: { type: string; attachment?: Ref }[] }
interface Agent { session?: { deriveMessages(): readonly Message[] } }
interface Attachments { readImage(ref: Ref, signal: AbortSignal): Promise<{ data: Uint8Array }> }
interface Execution { agent: Agent; callId: string; signal: AbortSignal }
interface Approval { request(input: Execution & { toolName: string; reason: string }): Promise<string> }
export interface Host {
  tools: { restrict(filter: { allow: string[] }): unknown; setRoot(registry: unknown): unknown }
  get(key: 'attachments'): Attachments | undefined
  get(key: 'approval'): Approval | undefined
}

async function post(path: string, body: unknown, signal: AbortSignal) {
  const response = await fetch('https://api.weixin.qq.com/cgi-bin/' + path, {
    method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error('微信接口请求失败')
  return await response.json() as Record<string, unknown>
}

export async function authenticate(appid: string, secret: string, signal: AbortSignal, probe = false): Promise<Record<string, unknown>> {
  const token = !probe && readToken(appid, secret)
  if (token) return { access_token: token }
  const issued = Date.now()
  const result = await post('stable_token', { grant_type: 'client_credential', appid, secret }, signal)
  if (!result.errcode && typeof result.access_token === 'string' && result.access_token) {
    cacheToken(appid, secret, issued, result.access_token, result.expires_in)
  }
  return result
}

async function upload(image: Buffer, token: string, signal: AbortSignal, account: Account) {
  const png = image.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
  if (image.length > 2 * 1024 * 1024 || (!png && image.subarray(0, 3).toString('hex') !== 'ffd8ff')) {
    throw new Error('请选择不超过 2 MB 的 PNG 或 JPEG 图片')
  }
  const body = new FormData()
  body.append('media', new Blob([new Uint8Array(image)], { type: png ? 'image/png' : 'image/jpeg' }), png ? 'cover.png' : 'cover.jpg')
  const response = await fetch('https://api.weixin.qq.com/cgi-bin/material/add_material?type=image&access_token=' + encodeURIComponent(token), {
    method: 'POST', body, redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  })
  const result = await response.json() as { media_id?: string; errcode?: number }
  if ([40001, 40014, 42001].includes(Number(result.errcode))) clearToken(account.appid, account.secret)
  if (!response.ok || !result.media_id) throw new Error('封面上传失败，请检查素材权限。微信错误码 ' + Number(result.errcode ?? -1))
  return result.media_id
}

export function createDraft(ctx: Host, read: () => Account[], names = read().map(item => item.name)) {
  if (!names.length) return
  const name = 'metaontic_wechat_draft'
  return {
    name,
    description: '仅在用户明确要求同步定稿到微信公众号时调用。每次新建一篇草稿，不发布。正文保留定稿的 Markdown 排版，不重复标题，不传 HTML。多账号时必须由用户指定账号名称。每次请用户随同步请求附一张封面图，或提供该号已有的永久图片素材 ID。禁止猜测 ID。失败或状态未知时禁止自动重试。',
    parameters: {
      type: 'object', additionalProperties: false, required: ['title', 'content'],
      properties: {
        title: { type: 'string' }, content: { type: 'string' },
        layout: { type: 'string', enum: Object.keys(layouts), description: '沿用本篇选定的排版，未指定时默认 smart。' + Object.entries(layouts).map(([key, name], i) => `${i + 1} ${name}=${key}`).join('，') },
        account: { type: 'string', enum: names, description: '用户指定的公众号名称' },
        coverId: { type: 'string', description: '仅填写用户为本篇明确提供的永久图片素材 ID，使用附件时省略' },
      },
    },
    output: {
      schema: { type: 'string' },
      render: (_: unknown, text: string) => [{ type: 'text', text }],
    },
    async execute(input: { title: string; content: string; account?: string; coverId?: string; layout?: Layout }, exec: Execution) {
      if (typeof input?.title !== 'string' || typeof input.content !== 'string') return '需要标题和正文'
      const title = input.title.trim()
      const layout = input.layout ?? 'smart'
      if (!isLayout(layout)) return '请选择排版：' + Object.values(layouts).join('、')
      const content = formatArticle(title, input.content, layout)
      if (!title || !content || /[\r\n]/.test(title)) return '请提供单行标题和非空正文'
      const accounts = read()
      const account = input.account ? accounts.find(item => item.name === input.account) : accounts.length === 1 ? accounts[0] : undefined
      if (!account) return '请先指定一个公众号：' + accounts.map(item => item.name).join('、')
      const { appid, secret } = account
      const last = exec?.agent?.session?.deriveMessages().slice().reverse().find(message => message.source?.kind === 'user')
      const images = Array.isArray(last?.content) ? last.content.filter(block => block.type === 'image') : []
      let cover = typeof input.coverId === 'string' ? input.coverId.trim() : ''
      const ref = images.length === 1 ? images[0].attachment : undefined
      if (!cover && !ref) return '请随同步请求附一张本篇封面（PNG 或 JPEG，最多 2 MB），或指定该号的永久图片素材 ID。未同步。'
      if (cover && !/^[a-zA-Z0-9_-]{1,256}$/.test(cover)) return '封面素材 ID 格式无效，未同步'
      const choice = cover ? '使用素材 ' + cover : '将本次消息中的图片上传至该号永久素材库作为封面'
      const approval = ctx.get('approval')
      if (!approval?.request || !exec?.agent || exec.signal.aborted) return '无法确认，未同步'
      const decision = await approval.request({
        agent: exec.agent, callId: exec.callId, signal: exec.signal, toolName: name,
        reason: `向公众号「${account.name}」（AppID 尾号 ${appid.slice(-6)}）新建草稿《${title}》，不会发布。${choice}。排版为${layouts[layout]}。正文原稿如下\n${input.content}`,
      })
      if (decision !== 'allowed-once' || exec.signal.aborted) return '未获本次授权，未同步'
      if (!read().some(item => item.appid === appid && item.name === account.name && item.secret === secret)) return '账号设置已变更，请重新确认'
      let submitted = false
      let uploading = false
      try {
        const auth = await authenticate(appid, secret, exec.signal)
        if (typeof auth.access_token !== 'string' || !auth.access_token || auth.errcode) {
          return '公众号鉴权失败，检查凭据和 IP 白名单。错误码 ' + Number(auth.errcode ?? -1)
        }
        if (!cover && ref) {
          uploading = true
          const image = await ctx.get('attachments')?.readImage(ref, exec.signal)
          if (!image) return '无法读取封面附件，未同步'
          cover = await upload(Buffer.from(image.data), auth.access_token, exec.signal, account)
        }
        submitted = true
        const result = await post('draft/add?access_token=' + encodeURIComponent(auth.access_token),
          { articles: [{ title, content, thumb_media_id: cover }] }, exec.signal)
        if ([40001, 40014, 42001].includes(Number(result.errcode))) clearToken(appid, secret)
        if (typeof result.errcode === 'number' && result.errcode !== 0) return '微信拒绝创建草稿，错误码 ' + result.errcode
        if (typeof result.media_id === 'string' && result.media_id) return '已新建草稿，未发布。media_id=' + result.media_id
      } catch {
        // 网络异常可能包含带令牌的 URL，不回传原始错误。
        if (!submitted && uploading) return '封面处理失败，请检查素材库、上传权限及图片格式和大小。未提交草稿。'
        if (!submitted) return '无法连接微信鉴权服务，未提交草稿'
      }
      return '创建结果未知，请先检查公众号草稿箱，避免重复提交'
    },
  }
}
