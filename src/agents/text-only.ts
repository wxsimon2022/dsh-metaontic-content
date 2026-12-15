import { draftAccounts } from '../app/settings.js'
import { createDraft, type Host } from '../app/wechat.js'

export const inject = ['tools']

export function apply(ctx: Host): void {
  ctx.tools.restrict({ allow: [] })
  const getDraft = () => createDraft(ctx, draftAccounts)

  // 在预设及其会话中只暴露草稿工具，忽略宿主后续新增的工具。
  ctx.tools.setRoot({
    get: (name: string) => name === 'metaontic_wechat_draft' ? getDraft() : undefined,
    getAll: () => { const draft = getDraft(); return draft ? [draft] : [] },
    include: () => () => {},
    register: () => { throw new Error('创作助手仅允许公众号草稿工具') },
  })
}
