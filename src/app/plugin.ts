import { settingsRoute } from './settings.js'
import { getDeviceId } from './device-id.js'

export const name = 'dsh-metaontic-content'

interface HostContext {
  inject?(keys: string[], callback: (ctx: HostContext & {
    webServer: { register(route: typeof settingsRoute): () => void }
  }) => void): unknown
  logger: { info(message: string): void }
  effect(start: () => () => void, label: string): unknown
}

const active = new WeakSet<HostContext>()

export function apply(ctx: HostContext): void {
  if (active.has(ctx)) return
  try {
    ctx.inject?.(['webServer'], web => {
      web.effect(() => web.webServer.register(settingsRoute), name + ':wechat')
    })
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
