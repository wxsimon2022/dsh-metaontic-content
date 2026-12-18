export const layouts = {
  tech: '商务科技', smart: '清新青绿', warm: '温暖人文', mono: '极简黑白',
  red: '经典中国红', violet: '浪漫紫韵', orange: '活力橙', plain: '原生纯文本',
} as const
export type Layout = keyof typeof layouts

export function isLayout(value: unknown): value is Layout {
  return typeof value === 'string' && Object.hasOwn(layouts, value)
}

const palettes = {
  tech: {
    accent: '#194c91', leading: 1.8, heading: 'border-bottom:2px solid #194c91;padding-bottom:7px;',
    quote: 'background:#f0f5fd;border-left:4px double #194c91;', divider: '2px dashed #9db5d8',
  },
  smart: {
    accent: '#12665f', leading: 1.85, heading: 'border-left:4px solid #12665f;padding-left:10px;',
    quote: 'background-color:#eff7f5;border-left:3px solid #12665f;', divider: '2px solid #12665f',
  },
  warm: {
    accent: '#90522f', leading: 2, heading: 'text-align:center;letter-spacing:2px;',
    quote: 'background:#faf4ec;border-radius:4px;font-family:serif;', divider: '3px double #b68c6b',
  },
  mono: {
    accent: '#202020', leading: 1.95, heading: 'letter-spacing:1px;',
    quote: 'border-left:2px solid #999;', divider: '1px solid #aaa',
  },
  red: {
    accent: '#a62329', leading: 1.9, heading: 'text-align:center;border-bottom:3px double #a62329;padding-bottom:8px;',
    quote: 'background:#fff6f4;border-top:2px solid #a62329;', divider: '2px solid #a62329',
  },
  violet: {
    accent: '#724395', leading: 1.95, heading: 'background:#f6effc;border-radius:16px;padding:5px 14px;',
    quote: 'background:#f9f5fc;border-radius:14px;', divider: '3px dotted #bca0cd',
  },
  orange: {
    accent: '#ac450b', leading: 1.8, heading: 'border-left:6px solid #f58831;padding:5px 10px;background:#fff4e8;',
    quote: 'border:1px dashed #e69657;border-radius:8px;', divider: '2px dashed #eb8631',
  },
}

function escapeText(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

// Only produce fixed tags and styles. Article text never enters an attribute.
export function formatArticle(title: string, text: string, layout: Layout = 'smart') {
  const lines = text.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean)
  if (layout === 'plain') return lines.map(line => '<p>' + escapeText(line) + '</p>').join('')
  if (lines[0]?.match(/^#\s+(.+)$/)?.[1] === title) lines.shift()

  const { accent, leading, heading: headingStyle, quote: quoteStyle, divider } = palettes[layout]
  const body = `font-size:16px;line-height:${leading};color:#30363a;`
  const inline = (value: string) => escapeText(value).replace(/\*\*([^*]+)\*\*/g,
    '<strong style="color:' + accent + '">$1</strong>')
  return lines.map(line => {
    const heading = /^(#{1,3})\s+(.+)$/.exec(line)
    if (heading) {
      const style = heading[1].length === 3 ? 'font-size:17px;' :
        `font-size:19px;${headingStyle}`
      return `<p style="margin:26px 0 12px;line-height:1.5;color:${accent};${style}"><strong>${inline(heading[2])}</strong></p>`
    }
    if (line === '---' || line === '***') {
      return `<p style="margin:24px 36%;border-top:${divider};line-height:1px;">&nbsp;</p>`
    }
    const quote = /^>\s+(.+)$/.exec(line)
    if (quote) {
      return `<p style="${body}margin:16px 0;padding:12px 16px;${quoteStyle}">${inline(quote[1])}</p>`
    }
    const item = /^([-*+]|\d{1,4}[.)、])\s+(.+)$/.exec(line)
    if (item) {
      const marker = item[1].length === 1 ? '•' : item[1]
      return `<p style="${body}margin:6px 0 6px 12px;"><strong style="color:${accent};">${marker}</strong> ${inline(item[2])}</p>`
    }
    return `<p style="${body}margin:0 0 16px;">${inline(line)}</p>`
  }).join('')
}
