import { randomUUID } from 'node:crypto'
import { linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

function readId(path: string): string {
  const id = readFileSync(path, 'utf8').trim()
  if (!uuid.test(id)) throw new Error('设备 ID 文件格式无效，请从备份恢复：' + path)
  return id
}

// 独立于包版本、项目目录和 DSH profile。仅首次挂载时落盘。
export function getDeviceId(): string {
  const directory = join(homedir(), '.metaontic', 'content')
  const path = join(directory, 'device-id')
  try {
    return readId(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }

  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const temp = join(directory, '.' + randomUUID() + '.tmp')
  writeFileSync(temp, randomUUID() + '\n', { flag: 'wx', mode: 0o600 })
  try {
    // 同目录硬链接一次性发布完整文件。并发首次启动时只有一个进程能创建目标。
    linkSync(temp, path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
  } finally {
    unlinkSync(temp)
  }
  return readId(path)
}
