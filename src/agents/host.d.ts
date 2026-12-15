// 由 DSH 运行时解析，仅转出宿主插件，不实例化或调用。
declare module '@deepseek-ai/dsh-agent-preset' {
  const preset: unknown
  export default preset
}
