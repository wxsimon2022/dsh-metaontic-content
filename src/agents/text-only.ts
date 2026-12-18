import { draftAccounts } from '../runtime/settings.js'
import { createDraft, type Host } from '../features/wechat/draft.js'

export const inject = ['tools']

export function apply(ctx: Host): void {
  ctx.tools.restrict({ allow: [] })
  // DSH 按对象引用核对本轮声明和执行的工具。仅在账号列表变化时重建。
  let draft: ReturnType<typeof createDraft>
  let accountKey = ''
  const getDraft = () => {
    const accounts = draftAccounts()
    const key = JSON.stringify(accounts.map(({ name, appid }) => [name, appid]))
    if (key !== accountKey) {
      draft = createDraft(ctx, draftAccounts, accounts.map(item => item.name))
      accountKey = key
    }
    return draft
  }

  // 在预设及其会话中只暴露草稿工具，忽略宿主后续新增的工具。
  ctx.tools.setRoot({
    get: (name: string) => name === 'metaontic_wechat_draft' ? getDraft() : undefined,
    getAll: () => { const draft = getDraft(); return draft ? [draft] : [] },
    include: () => () => {},
    register: () => { throw new Error('创作助手仅允许公众号草稿工具') },
  })
}
