import { apply as applyPersona } from '@deepseek-ai/dsh-persona'
import { systemPrompt } from '../features/content/prompts/content-creator.js'

export { inject } from '@deepseek-ai/dsh-persona'

export function apply(ctx: Parameters<typeof applyPersona>[0]): void {
  applyPersona(ctx, { prefix: systemPrompt })
}
