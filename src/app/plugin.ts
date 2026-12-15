import { getDeviceId } from './device-id.js'

export const name = 'dsh-metaontic-content'

interface HostContext {
  logger: { info(message: string): void }
  effect(start: () => () => void, label: string): unknown
}

const active = new WeakSet<HostContext>()

export function apply(ctx: HostContext): void {
  if (active.has(ctx)) return
  try {
    ctx.effect(() => {
      getDeviceId()
      ctx.logger.info('MetaOntic 自媒体助手：插件已成功加载。')
      active.add(ctx)
      return () => { active.delete(ctx) }
    }, name)
  } catch (cause) {
    active.delete(ctx)
    throw new Error(name + ' 宿主初始化失败', { cause })
  }
}
