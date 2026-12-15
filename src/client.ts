// DSH 将客户端作为普通脚本执行，依赖由宿主的模块加载器提供。
;(() => {
  const id = 'dsh-metaontic-content'
  const slot = 'plugins.bundle.config'
  type Dispose = () => void
  interface ClientContext {
    effect(start: () => Dispose, label: string): unknown
    slots: {
      inject(key: string, mount: () => Dispose): Dispose
      register(options: { name: string, key: string }, page: () => unknown): Dispose
    }
  }
  type React = { createElement(tag: string, props: null, ...children: unknown[]): unknown }
  interface Loader {
    load(entry: {
      id: string
      factory(require: (key: 'react') => React): {
        inject: string[]
        apply(ctx: ClientContext): void
      }
    }): void
  }

  const active = new WeakSet<ClientContext>()
  const loader = (window as Window & { __ModuleLoader__?: Loader }).__ModuleLoader__
  if (!loader) throw new Error(id + ' 缺少 DSH 客户端模块加载器')
  loader.load({
    id,
    factory(require) {
      const h = require('react').createElement
      const Page = () => h('section', null,
        h('h3', null, 'MetaOntic 自媒体助手'),
        h('p', null, '面向自媒体创作者的 AI 内容创作助手。'),
        h('p', null, '插件已成功加载。'))
      return {
        inject: ['slots'],
        apply(ctx) {
          if (active.has(ctx)) return
          try {
            ctx.effect(() => {
              const dispose = ctx.slots.inject(slot, () =>
                ctx.slots.register({ name: slot, key: id }, Page))
              active.add(ctx)
              return () => {
                active.delete(ctx)
                dispose()
              }
            }, id)
          } catch (cause) {
            throw new Error(id + ' 详情页注册失败', { cause })
          }
        },
      }
    },
  })
})()
