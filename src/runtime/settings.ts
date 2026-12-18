import { formatArticle, isLayout, layouts } from '../features/wechat/layout.js'
import { clearToken } from './token-cache.js'
import { isIPv4 } from 'node:net'
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { authenticate } from '../features/wechat/draft.js'

export interface Account { name: string; appid: string; secret: string; source?: 'env' }
const directory = () => join(homedir(), '.metaontic', 'content')
const file = () => join(directory(), 'wechat.json')
class InputError extends Error {}

function local(): Account[] {
  try {
    const data = JSON.parse(readFileSync(file(), 'utf8'))
    if (!Array.isArray(data)) throw new Error('配置格式错误')
    return data
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return []
  }
}

function accounts(): Account[] {
  const all = local()
  const appid = process.env.METAONTIC_WECHAT_APP_ID?.trim()
  const secret = process.env.METAONTIC_WECHAT_APP_SECRET?.trim()
  if (appid && secret && !all.some(item => item.appid === appid)) {
    all.push({ name: '环境变量账号', appid, secret, source: 'env' })
  }
  return all
}

export function draftAccounts() {
  try { return accounts() } catch { return [] }
}

function save(items: Account[]) {
  mkdirSync(directory(), { recursive: true, mode: 0o700 })
  const temp = join(directory(), randomUUID() + '.tmp')
  try {
    writeFileSync(temp, JSON.stringify(items), { flag: 'wx', mode: 0o600 })
    renameSync(temp, file())
  } finally { rmSync(temp, { force: true }) }
}

function status() {
  return { accounts: accounts().map(({ name, appid, source }) => ({ name, appid, source })) }
}

function field(value: unknown) {
  if (typeof value !== 'string' || value.length > 256 || /\s/.test(value.trim())) throw new InputError('请检查输入内容，字段中不能包含空格')
  return value.trim()
}

async function handle(input: Record<string, unknown>, signal: AbortSignal) {
  if (input.action === 'status') return { ...status(), layouts }
  if (input.action === 'preview') {
    if (!isLayout(input.layout) || typeof input.text !== 'string' || !input.text.trim()) {
      throw new InputError('请选择排版并填写预览正文')
    }
    return { html: formatArticle('', input.text, input.layout) }
  }
  if (input.action === 'publicIp') {
    try {
      const response = await fetch('https://api.ipify.org', {
        redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      })
      const ip = (await response.text()).trim()
      if (response.ok && isIPv4(ip)) return { ip }
    } catch { /* 查询失败时仍可手动配置 */ }
    return { ip: null }
  }
  const appid = field(input.appid)
  const items = local()
  const previous = accounts().find(item => item.appid === appid)
  if (input.action === 'remove') {
    if (!previous || previous.source) throw new InputError('该账号无法在此移除')
    save(items.filter(item => item.appid !== appid))
    clearToken(appid, previous.secret)
    return status()
  }
  const secret = field(input.secret) || previous?.secret
  if (!appid || !secret) throw new InputError('请填写 AppID 和 AppSecret')
  if (input.action === 'save') {
    const name = typeof input.name === 'string' ? input.name.trim() : ''
    if (!name) throw new InputError('请填写公众号名称')
    if (!/^[\p{L}\p{N} _-]{1,32}$/u.test(name) || name === '环境变量账号') throw new InputError('请填写 1 至 32 字的公众号名称，可用文字、数字、空格、横线和下划线')
    if (previous && input.edit !== appid) throw new InputError('该 AppID 已存在，请选择对应账号编辑')
    if (input.edit && input.edit !== appid) throw new InputError('请新增账号以更换 AppID')
    if (items.some(item => item.name === name && item.appid !== appid)) throw new InputError('公众号名称重复，请使用不同名称')
    save([...items.filter(item => item.appid !== appid), { name, appid, secret }])
    if (previous && previous.secret !== secret) clearToken(appid, previous.secret)
    return status()
  }
  if (input.action !== 'test') throw new InputError('未知操作')
  const auth = await authenticate(appid, secret, signal, true)
  if (typeof auth.access_token !== 'string' || !auth.access_token || auth.errcode) {
    if (Number(auth.errcode) === 40164) {
      const ip = String(auth.errmsg).match(/invalid ip\s+([\d.]+)/i)?.[1]
      if (ip && isIPv4(ip)) throw new InputError('请将微信检测到的出口 IP ' + ip + ' 加入该公众号的 IP 白名单后重试。')
    }
    throw new InputError('鉴权失败，请检查账号、密钥和 IP 白名单。微信错误码 ' + Number(auth.errcode ?? -1))
  }
  return { connected: true }
}

export const settingsRoute = {
  kind: 'exact', path: '/plugins/dsh-metaontic-content/wechat', auth: 'required',
  async handler(req: IncomingMessage, res: ServerResponse, peer?: { signal: AbortSignal }) {
    const reply = (code: number, body: unknown) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    if (!peer || peer.signal.aborted || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
      || req.method !== 'POST' || req.headers['content-type'] !== 'application/json'
      || req.headers['x-metaontic-settings'] !== '1' || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
      return reply(403, { error: '请在已登录的本机 DSH 中操作' })
    }
    try {
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 128 * 1024) return reply(413, { error: '请求过大' })
        chunks.push(chunk)
      }
      const input = JSON.parse(Buffer.concat(chunks).toString())
      if (size > 4096 && input?.action !== 'preview') return reply(413, { error: '请求过大' })
      reply(200, await handle(input, peer.signal))
    } catch (error) {
      if (error instanceof InputError) return reply(400, { error: error.message })
      reply(500, { error: '操作失败，请检查本地配置文件权限或微信网络连接' })
    }
  },
}
