import { systemPrompt } from './prompts/content-creator.js'

export const contentCreator = {
  id: 'content-creator',
  name: '自媒体创作助手',
  description: '帮助你发现选题、完善创意、撰写文章，让自媒体创作更简单。',
  plugins: [
    { id: 'text-only', name: 'dsh-metaontic-content/text-only' },
    { id: 'persona', name: '@deepseek-ai/dsh-persona', config: { prefix: systemPrompt } },
    {
      id: 'compaction', name: 'cordis:group', group: true,
      isolate: { compaction: true, toolResultPruner: true },
      config: [
        { id: 'compaction-basic', name: '@deepseek-ai/dsh-compaction-basic' },
        { id: 'command-compact', name: '@deepseek-ai/dsh-command-compact' },
        { id: 'tool-result-pruner', name: '@deepseek-ai/dsh-compaction-tool-result-pruner' },
      ],
    },
  ],
} as const
