export const inject = ['tools']

// 仅由预设子树挂载。restrict 自身是 Cordis effect，随该作用域释放。
export function apply(ctx: { tools: { restrict(filter: { allow: string[] }): unknown } }): void {
  ctx.tools.restrict({ allow: [] })
}
