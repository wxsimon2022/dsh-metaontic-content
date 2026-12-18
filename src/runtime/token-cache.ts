import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const directory = () => join(homedir(), '.metaontic', 'content', 'tokens')
const file = (appid: string, secret: string) => join(directory(),
  createHash('sha256').update(JSON.stringify([appid, secret])).digest('hex') + '.json')

export function clearToken(appid: string, secret: string) {
  try { rmSync(file(appid, secret), { force: true }) } catch { /* 缓存不可用时仍允许同步 */ }
}

export function readToken(appid: string, secret: string): string | undefined {
  try {
    const { token, issued, expires } = JSON.parse(readFileSync(file(appid, secret), 'utf8'))
    const now = Date.now()
    if (typeof token === 'string' && Number.isFinite(issued) && Number.isFinite(expires)
      && issued <= now && now < expires && expires <= issued + 7200000) return token
    clearToken(appid, secret)
  } catch { /* 未命中 */ }
}

export function cacheToken(appid: string, secret: string, issued: number, token: string, ttl: unknown) {
  if (typeof ttl !== 'number' || !Number.isFinite(ttl) || ttl <= 0) return
  const expires = issued + Math.min(ttl, 7200) * 1000
  if (expires <= Date.now()) return
  const temp = join(directory(), randomUUID())
  try {
    mkdirSync(directory(), { recursive: true, mode: 0o700 })
    writeFileSync(temp, JSON.stringify({ token, issued, expires }), { flag: 'wx', mode: 0o600 })
    renameSync(temp, file(appid, secret))
  } catch {
    try { rmSync(temp, { force: true }) } catch { /* 只读目录 */ }
  }
}
