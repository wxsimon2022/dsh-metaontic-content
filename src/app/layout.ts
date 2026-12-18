export const layouts = { smart: '青绿', warm: '暖棕', plain: '纯文本' } as const
export type Layout = keyof typeof layouts

const palettes = {
  smart: { accent: '#12665f', tint: '#eff7f5' },
  warm: { accent: '#90522f', tint: '#faf4ec' },
}

function escapeText(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

// Only produce fixed tags and styles. Article text never enters an attribute.
export function formatArticle(title: string, text: string, layout: Layout = 'smart') {
  const lines = text.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean)
  if (layout === 'plain') return lines.map(line => '<p>' + escapeText(line) + '</p>').join('')
  if (lines[0]?.match(/^#\s+(.+)$/)?.[1] === title) lines.shift()

  const { accent, tint } = palettes[layout]
  const body = 'font-size:16px;line-height:1.85;color:#30363a;'
  const inline = (value: string) => escapeText(value).replace(/\*\*([^*]+)\*\*/g,
    '<strong style="color:' + accent + '">$1</strong>')
  return lines.map(line => {
    const heading = /^(#{1,3})\s+(.+)$/.exec(line)
    if (heading) {
      const style = heading[1].length === 3 ? 'font-size:17px;' :
        `font-size:19px;border-left:4px solid ${accent};padding-left:10px;`
      return `<p style="margin:26px 0 12px;line-height:1.5;color:${accent};${style}"><strong>${inline(heading[2])}</strong></p>`
    }
    if (line === '---' || line === '***') {
      return `<p style="margin:24px 36%;border-top:2px solid ${accent};line-height:1px;">&nbsp;</p>`
    }
    const quote = /^>\s+(.+)$/.exec(line)
    if (quote) {
      return `<p style="${body}margin:16px 0;padding:12px 16px;background-color:${tint};border-left:3px solid ${accent};">${inline(quote[1])}</p>`
    }
    const item = /^([-*+]|\d{1,4}[.)、])\s+(.+)$/.exec(line)
    if (item) {
      const marker = item[1].length === 1 ? '•' : item[1]
      return `<p style="${body}margin:6px 0 6px 12px;"><strong style="color:${accent};">${marker}</strong> ${inline(item[2])}</p>`
    }
    return `<p style="${body}margin:0 0 16px;">${inline(line)}</p>`
  }).join('')
}
