// 由 DSH 运行时解析，仅转出宿主插件，不实例化或调用。
declare module '@deepseek-ai/dsh-agent-preset' {
  const preset: unknown
  export default preset
}

// DSH 0.3.0-rc.2 的 dsh-persona/lib/index.js，仅声明使用的参数。
declare module '@deepseek-ai/dsh-persona' {
  export const inject: string[]
  export function apply(ctx: unknown, config: { prefix: string }): void
}
