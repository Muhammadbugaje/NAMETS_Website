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

/** Strip the same markdown/source marks the narrator strips, then normalise
    whitespace, so a TTS chunk can be matched to rendered prose. */
function norm(value: string) {
  return value
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[ar\]/gi, ' ')
    .replace(/\[[QHTC]\]/g, ' ')
    .replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+/g, ' ')
    .replace(/[#*_>`|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export default function Markdown({ text, className, follow }: {
  text: string
  className?: string
  /** The sentence/section currently being narrated. The block containing it
      gets a soft highlight so the reader can follow the voice. */
  follow?: string | null
}) {
  if (!text) return null
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const nodes: ReactNode[] = []
  let list: string[] = []
  let para: string[] = []
  let quote: string[] = []
  let key = 0
  const followNorm = norm(follow || '')
  const followProbe = followNorm.slice(0, 72)
  // A speech chunk may span two paragraphs (it groups whole sentences up to
  // the length budget), so also try each sentence: the correct paragraph then
  // still lights up even when the chunk begins in the previous paragraph.
  const followSentences = followNorm
    .split(/(?<=[.!?؟:;])\s+/)
    .map(norm)
    .filter((s) => s.length > 18)
  const isFollowing = (plain: string) => {
    if (!followNorm) return false
    const p = norm(plain)
    if (!p) return false
    if (p.includes(followNorm) || followNorm.includes(p)) return true
    if (followProbe.length > 14 && p.includes(followProbe)) return true
    for (const sentence of followSentences) {
      if (p.includes(sentence.slice(0, 72))) return true
    }
    return false
  }

  const flushQuote = () => {
    if (!quote.length) return
    nodes.push(
      <blockquote key={`q${key++}`}>
        {quote.map((q, idx) => {
          const isArabic = q.startsWith('[ar] ')
          const isTranslit = q.startsWith('[tr] ')
          const text = isArabic ? q.slice(5) : isTranslit ? q.slice(5) : q
          if (isArabic) {
            return <p key={idx} className="md-ar" dir="rtl" lang="ar">{inline(text, `q${key}-${idx}`)}</p>
          }
          if (isTranslit) {
            return <p key={idx} className="md-tr" lang="ar-Latn">{inline(text, `q${key}-${idx}`)}</p>
          }
          return <p key={idx} className={isFollowing(text) ? 'md-follow' : undefined}>{inline(text, `q${key}-${idx}`)}</p>
        })}
      </blockquote>,
    )
    quote = []
  }
  const flushPara = () => {
    if (!para.length) return
    const joined = para.join(' ').trim()
    if (joined) nodes.push(<p key={`p${key++}`} className={isFollowing(joined) ? 'md-follow' : undefined}>{inline(joined, `p${key}`)}</p>)
    para = []
  }
  const flushList = () => {
    if (!list.length) return
    nodes.push(
      <ul key={`u${key++}`}>
        {list.map((item, idx) => (
          <li key={idx} className={isFollowing(item) ? 'md-follow' : undefined}>{inline(item, `l${key}-${idx}`)}</li>
        ))}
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
