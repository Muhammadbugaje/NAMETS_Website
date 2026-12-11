import type { ReactNode } from 'react'

/**
 * A deliberately small Markdown renderer: headings, paragraphs, lists,
 * blockquotes, bold and italic. It builds React nodes — never raw HTML — so
 * admin-authored Markdown cannot inject script into the page.
 */
function inline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g
  let last = 0
  let match: RegExpExecArray | null
  let i = 0
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) out.push(text.slice(last, match.index))
    const token = match[0]
    if (token.startsWith('**')) out.push(<strong key={`${keyPrefix}-b${i}`}>{token.slice(2, -2)}</strong>)
    else if (token.startsWith('`')) out.push(<code key={`${keyPrefix}-c${i}`}>{token.slice(1, -1)}</code>)
    else out.push(<em key={`${keyPrefix}-i${i}`}>{token.slice(1, -1)}</em>)
    last = match.index + token.length
    i += 1
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export default function Markdown({ text, className }: { text: string; className?: string }) {
  if (!text) return null
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const nodes: ReactNode[] = []
  let list: string[] = []
  let para: string[] = []
  let quote: string[] = []
  let key = 0

  const flushQuote = () => {
    if (!quote.length) return
    nodes.push(
      <blockquote key={`q${key++}`}>
        {quote.map((q, idx) => {
          const isArabic = q.startsWith('[ar] ')
          const text = isArabic ? q.slice(5) : q
          return isArabic
            ? <p key={idx} className="md-ar" dir="rtl" lang="ar">{inline(text, `q${key}-${idx}`)}</p>
            : <p key={idx}>{inline(text, `q${key}-${idx}`)}</p>
        })}
      </blockquote>,
    )
    quote = []
  }
  const flushPara = () => {
    if (!para.length) return
    const joined = para.join(' ').trim()
    if (joined) nodes.push(<p key={`p${key++}`}>{inline(joined, `p${key}`)}</p>)
    para = []
  }
  const flushList = () => {
    if (!list.length) return
    nodes.push(
      <ul key={`u${key++}`}>
        {list.map((item, idx) => <li key={idx}>{inline(item, `l${key}-${idx}`)}</li>)}
      </ul>,
    )
    list = []
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!line.trim()) { flushPara(); flushList(); flushQuote(); continue }
    if (line.startsWith('### ')) { flushPara(); flushList(); flushQuote(); nodes.push(<h4 key={`h${key++}`}>{inline(line.slice(4), `h${key}`)}</h4>); continue }
    if (line.startsWith('## ')) { flushPara(); flushList(); flushQuote(); nodes.push(<h3 key={`h${key++}`}>{inline(line.slice(3), `h${key}`)}</h3>); continue }
    if (line.startsWith('# ')) { flushPara(); flushList(); flushQuote(); nodes.push(<h2 key={`h${key++}`}>{inline(line.slice(2), `h${key}`)}</h2>); continue }
    if (line.startsWith('> ')) { flushPara(); flushList(); quote.push(line.slice(2)); continue }
    if (/^[-*] /.test(line)) { flushPara(); flushQuote(); list.push(line.slice(2)); continue }
    flushList(); flushQuote()
    para.push(line.trim())
  }
  flushPara()
  flushList()
  flushQuote()

  return <div className={className ? `islam-md ${className}` : 'islam-md'}>{nodes}</div>
}
