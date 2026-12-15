interface Execution { agent: unknown; callId: string; signal: AbortSignal }
interface Approval { request(input: Execution & { toolName: string; reason: string }): Promise<string> }
export interface Host {
  tools: { restrict(filter: { allow: string[] }): unknown; setRoot(registry: unknown): unknown }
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

function paragraphs(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    .map(line => '<p>' + line + '</p>').join('')
}

export function createDraft(ctx: Host, env: NodeJS.ProcessEnv) {
  const appid = env.METAONTIC_WECHAT_APP_ID?.trim()
  const secret = env.METAONTIC_WECHAT_APP_SECRET?.trim()
  const cover = env.METAONTIC_WECHAT_THUMB_MEDIA_ID?.trim()
  if (!appid || !secret || !cover) return

  const name = 'metaontic_wechat_draft'
  return {
    name,
    description: '仅在用户明确要求同步定稿到微信公众号时调用。每次新建一篇草稿，不发布。正文传纯文本，不重复标题。失败或状态未知时禁止自动重试。',
    parameters: {
      type: 'object', additionalProperties: false, required: ['title', 'content'],
      properties: { title: { type: 'string' }, content: { type: 'string' } },
    },
    output: {
      schema: { type: 'string' },
      render: (_: unknown, text: string) => [{ type: 'text', text }],
    },
    async execute(input: { title: string; content: string }, exec: Execution) {
      if (typeof input?.title !== 'string' || typeof input.content !== 'string') return '需要标题和正文'
      const title = input.title.trim()
      const content = paragraphs(input.content)
      if (!title || !content || /[\r\n]/.test(title)) return '请提供单行标题和非空正文'
      const approval = ctx.get('approval')
      if (!approval?.request || !exec?.agent || exec.signal.aborted) return '无法确认，未同步'
      const decision = await approval.request({
        agent: exec.agent, callId: exec.callId, signal: exec.signal, toolName: name,
        reason: `向公众号（AppID 尾号 ${appid.slice(-6)}）新建草稿《${title}》，不会发布。正文如下\n${input.content}`,
      })
      if (decision !== 'allowed-once' || exec.signal.aborted) return '未获本次授权，未同步'
      let submitted = false
      try {
        const auth = await post('stable_token', { grant_type: 'client_credential', appid, secret }, exec.signal)
        if (typeof auth.access_token !== 'string' || !auth.access_token || auth.errcode) {
          return '公众号鉴权失败，检查凭据和 IP 白名单。错误码 ' + Number(auth.errcode ?? -1)
        }
        submitted = true
        const result = await post('draft/add?access_token=' + encodeURIComponent(auth.access_token),
          { articles: [{ title, content, thumb_media_id: cover }] }, exec.signal)
        if (typeof result.errcode === 'number' && result.errcode !== 0) return '微信拒绝创建草稿，错误码 ' + result.errcode
        if (typeof result.media_id === 'string' && result.media_id) return '已新建草稿，未发布。media_id=' + result.media_id
      } catch {
        // 网络异常可能包含带令牌的 URL，不回传原始错误。
        if (!submitted) return '无法连接微信鉴权服务，未提交草稿'
      }
      return '创建结果未知，请先检查公众号草稿箱，避免重复提交'
    },
  }
}
