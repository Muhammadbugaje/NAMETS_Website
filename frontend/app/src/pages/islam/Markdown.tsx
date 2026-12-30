import { memo, type ReactNode } from 'react'

/**
 * A deliberately small Markdown renderer: headings, paragraphs, lists,
 * blockquotes, bold and italic. It builds React nodes — never raw HTML — so
 * admin-authored Markdown cannot inject script into the page.
 */
function inline(
  text: string,
  keyPrefix: string,
  hl?: { start: number; end: number },
  counter?: { n: number },
): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g
  let last = 0
  let match: RegExpExecArray | null
  let i = 0
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) out.push(renderWords(text.slice(last, match.index), `${keyPrefix}-t${i}`, hl, counter))
    const token = match[0]
    if (token.startsWith('**')) out.push(<strong key={`${keyPrefix}-b${i}`}>{renderWords(token.slice(2, -2), `${keyPrefix}-bi${i}`, hl, counter)}</strong>)
    else if (token.startsWith('`')) out.push(<code key={`${keyPrefix}-c${i}`}>{renderWords(token.slice(1, -1), `${keyPrefix}-ci${i}`, hl, counter)}</code>)
    else out.push(<em key={`${keyPrefix}-i${i}`}>{renderWords(token.slice(1, -1), `${keyPrefix}-ii${i}`, hl, counter)}</em>)
    last = match.index + token.length
    i += 1
  }
  if (last < text.length) out.push(renderWords(text.slice(last), `${keyPrefix}-tail`, hl, counter))
  return out
}

/** Wrap meaningful words in spans so narration can light them one at a time. */
function renderWords(
  text: string,
  keyBase: string,
  hl?: { start: number; end: number },
  counter?: { n: number },
): ReactNode {
  if (!hl || !counter || hl.end < hl.start) return text
  const parts = text.split(/(\s+)/)
  return parts.map((part, idx) => {
    if (!part) return null
    if (/^\s+$/.test(part)) return part
    const cleaned = part
      .replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+/g, ' ')
      .replace(/[^\p{L}\p{N}]+/gu, '')
      .trim()
    if (!cleaned) return part
    const n = counter.n
    counter.n += 1
    if (n < hl.start || n > hl.end) return part
    return (
      <span key={`${keyBase}-w${idx}`} className={`md-word${n === hl.end ? ' is-current' : ''}`}>{part}</span>
    )
  })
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

/** Comparable word tokens (lowercase, punctuation-free). */
function wordTokens(value: string): string[] {
  return norm(value)
    .split(' ')
    .map((w) => w.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase())
    .filter(Boolean)
}

function findSeq(haystack: string[], needle: string[], from = 0): number {
  if (!needle.length || needle.length > haystack.length) return -1
  for (let i = from; i <= haystack.length - needle.length; i += 1) {
    let ok = true
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) { ok = false; break }
    }
    if (ok) return i
  }
  return -1
}

function Markdown({ text, className, follow, followRatio }: {
  text: string
  className?: string
  /** The chunk currently being narrated. */
  follow?: string | null
  /** 0..1 progress inside the current chunk, so highlighting never runs
      ahead of the voice. Defaults to the whole chunk when omitted. */
  followRatio?: number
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
  const chunkWords = wordTokens(follow || '')
  const progress = typeof followRatio === 'number' && Number.isFinite(followRatio)
    ? Math.max(0, Math.min(1, followRatio))
    : 1
  const spokenCount = followNorm ? Math.max(1, Math.ceil(progress * chunkWords.length)) : 0

  const matchesFollow = (plain: string) => {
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

  /** Word range inside `plain` that has already been spoken (never ahead).
      Returns 'pending' when the chunk reaches this block later on. */
  const highlightFor = (plain: string): { start: number; end: number } | 'pending' | null => {
    const block = wordTokens(plain)
    if (!chunkWords.length || !block.length) return null
    for (let k = 0; k < chunkWords.length; k += 1) {
      const seqLen = Math.min(3, chunkWords.length - k)
      if (seqLen < 2) break
      const at = findSeq(block, chunkWords.slice(k, k + seqLen))
      if (at < 0) continue
      const remaining = spokenCount - k
      if (remaining <= 0) return 'pending'
      return { start: at, end: Math.min(block.length - 1, at + remaining - 1) }
    }
    return null
  }

  const blockInfo = (plain: string): { following: boolean; hl: { start: number; end: number } | null; pending: boolean } => {
    if (!matchesFollow(plain)) return { following: false, hl: null, pending: false }
    const res = highlightFor(plain)
    if (res === 'pending') return { following: true, hl: null, pending: true }
    return { following: true, hl: res, pending: false }
  }

  const renderBlockContent = (plain: string, prefix: string) => {
    const hl = blockInfo(plain).hl
    return inline(plain, prefix, hl || undefined, hl ? { n: 0 } : undefined)
  }
  const followClass = (plain: string) => {
    const info = blockInfo(plain)
    if (!info.following || info.pending) return undefined
    // If we could not align specific words, still wash the matched block.
    return 'md-follow'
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
          return (
            <p key={idx} className={followClass(text)}>
              {renderBlockContent(text, `q${key}-${idx}`)}
            </p>
          )
        })}
      </blockquote>,
    )
    quote = []
  }
  const flushPara = () => {
    if (!para.length) return
    const joined = para.join(' ').trim()
    if (joined) {
      nodes.push(
        <p key={`p${key++}`} className={followClass(joined)}>
          {renderBlockContent(joined, `p${key}`)}
        </p>,
      )
    }
    para = []
  }
  const flushList = () => {
    if (!list.length) return
    nodes.push(
      <ul key={`u${key++}`}>
        {list.map((item, idx) => (
          <li key={idx} className={followClass(item)}>
            {renderBlockContent(item, `l${key}-${idx}`)}
          </li>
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

export default memo(Markdown)
