import { useEffect, useRef, useState } from 'react'

/**
 * Single Share button: uses the native share sheet when available,
 * otherwise opens a tidy popover with WhatsApp / X / Facebook /
 * Telegram / LinkedIn + copy-link. Closes on outside click.
 */
export default function ShareButton({ title, text }: { title: string; text?: string }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const url = typeof window !== 'undefined' ? window.location.href : ''

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  async function mainClick() {
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({ title, text: text || title, url })
        return
      } catch { /* user cancelled — fall through to popover */ }
    }
    setOpen((v) => !v)
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => { setCopied(false); setOpen(false) }, 1200)
    } catch { /* clipboard unavailable */ }
  }

  const u = encodeURIComponent(url)
  const t = encodeURIComponent(text || title)
  const links = [
    { label: 'WhatsApp', icon: 'fab fa-whatsapp', cls: 'wa', href: `https://wa.me/?text=${t}%20${u}` },
    { label: 'X (Twitter)', icon: 'fab fa-x-twitter', cls: 'tw', href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { label: 'Facebook', icon: 'fab fa-facebook-f', cls: 'fb', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: 'Telegram', icon: 'fab fa-telegram-plane', cls: 'tg', href: `https://t.me/share/url?url=${u}&text=${t}` },
    { label: 'LinkedIn', icon: 'fab fa-linkedin-in', cls: 'li', href: `https://www.linkedin.com/shareArticle?mini=true&url=${u}&title=${t}` },
  ]

  return (
    <span className="share-wrap" ref={ref}>
      <button type="button" className="btn btn-secondary btn-sm" onClick={mainClick}
              aria-expanded={open} aria-label="Share this page">
        <i className="fas fa-share-alt"></i> Share
      </button>
      {open && (
        <span className="share-pop" role="menu">
          {links.map((l) => (
            <a key={l.label} className={`share-ic ${l.cls}`} href={l.href} target="_blank"
               rel="noreferrer" aria-label={`Share on ${l.label}`} title={l.label}>
              <i className={l.icon}></i>
            </a>
          ))}
          <button type="button" className="share-ic copy" onClick={copyLink}
                  aria-label="Copy link" title="Copy link">
            <i className={copied ? 'fas fa-check' : 'fas fa-link'}></i>
          </button>
          {copied && <span className="share-copied">Link copied</span>}
        </span>
      )}
    </span>
  )
}
