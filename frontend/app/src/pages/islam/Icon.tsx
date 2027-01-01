import type { CSSProperties } from 'react'

type IconName =
  | 'book-open' | 'scroll' | 'route' | 'users' | 'compass' | 'scale' | 'wave'
  | 'hands' | 'graduation' | 'star' | 'search' | 'play' | 'pause' | 'bookmark'
  | 'arrow-right' | 'arrow-left' | 'check' | 'close' | 'sun' | 'moon' | 'copy'
  | 'chevron-down' | 'chevron-up' | 'chevron-left' | 'chevron-right' | 'sparkle' | 'award' | 'flame' | 'clock' | 'lock' | 'mute' | 'menu' | 'external'
  | 'book' | 'info' | 'quote' | 'download' | 'expand' | 'mic' | 'sliders' | 'volume' | 'tree' | 'ark' | 'cave' | 'stop' | 'more' | 'pen'

const paths: Record<IconName, JSX.Element> = {
  pen: <><path d="M4 20l1.2-4.6L16.6 4a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z" /><path d="M14.6 6l3.4 3.4" /></>,
  stop: <rect x="6" y="6" width="12" height="12" rx="2.5" />,
  more: <><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>,
  'book-open': <><path d="M12 6.5C10.5 5.2 8.6 4.5 6.5 4.5H3v13h3.5c2.1 0 4 .7 5.5 2 1.5-1.3 3.4-2 5.5-2H21v-13h-3.5c-2.1 0-4 .7-5.5 2Z" /><path d="M12 6.5v13" /></>,
  scroll: <><path d="M6 4h11a2 2 0 0 1 2 2v13a1 1 0 0 0 1 1H8a2 2 0 0 1-2-2V4Z" /><path d="M6 4a2 2 0 0 0-2 2v1h4" /><path d="M9 9h7M9 13h7M9 17h4" /></>,
  route: <><circle cx="6" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M8.5 6H14a4 4 0 0 1 0 8H9a4 4 0 0 0 0 8h1" /></>,
  users: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><path d="M16 5.2a3 3 0 0 1 0 5.6" /><path d="M18 14.2c2.4.6 4 2.8 4 5.8" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></>,
  scale: <><path d="M12 4v16M7 20h10" /><path d="M5 7h14" /><path d="m5 7-3 6h6L5 7Z" /><path d="m19 7-3 6h6l-3-6Z" /></>,
  wave: <><path d="M3 12c2 0 2-4 4-4s2 8 4 8 2-8 4-8 2 4 4 4 2-2 2-2" /><path d="M3 18c2 0 2-2 4-2s2 4 4 4 2-4 4-4 2 2 4 2 2-1 2-1" /></>,
  hands: <><path d="M8 11V5.5a1.5 1.5 0 0 1 3 0V11" /><path d="M11 11V4.5a1.5 1.5 0 0 1 3 0V11" /><path d="M14 11V6.5a1.5 1.5 0 0 1 3 0V13" /><path d="M17 13v-1.5a1.5 1.5 0 0 1 3 0V16a5 5 0 0 1-5 5h-2.5a6 6 0 0 1-4.2-1.8L5 15.5a1.6 1.6 0 0 1 2.3-2.3L9 14.5" /></>,
  graduation: <><path d="m2 9 10-5 10 5-10 5L2 9Z" /><path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" /><path d="M22 9v6" /></>,
  star: <><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  play: <><path d="M8 5.5v13l11-6.5-11-6.5Z" /></>,
  pause: <><path d="M9 5v14M15 5v14" /></>,
  bookmark: <><path d="M6 4h12v17l-6-4-6 4V4Z" /></>,
  'arrow-right': <><path d="M4 12h16M14 6l6 6-6 6" /></>,
  'arrow-left': <><path d="M20 12H4M10 6l-6 6 6 6" /></>,
  check: <><path d="m4 12 5 5L20 6" /></>,
  close: <><path d="m6 6 12 12M18 6 6 18" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /></>,
  moon: <><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" /></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></>,
  'chevron-down': <><path d="m6 9 6 6 6-6" /></>,
  'chevron-up': <><path d="m6 15 6-6 6 6" /></>,
  'chevron-left': <><path d="m15 6-6 6 6 6" /></>,
  'chevron-right': <><path d="m9 6 6 6-6 6" /></>,
  sparkle: <><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></>,
  award: <><circle cx="12" cy="9" r="5" /><path d="m8.5 13.5-2 7 5.5-3 5.5 3-2-7" /></>,
  flame: <><path d="M12 22c4 0 7-2.7 7-6.5 0-3.2-2.2-5.4-4-7.5-.7-.8-1.4-1.7-2-2.5-.6.8-1.3 1.7-2 2.5-1.8 2.1-4 4.3-4 7.5C7 19.3 8 22 12 22Z" /><path d="M12 18c1.7 0 3-1.2 3-2.8 0-1.4-1-2.4-1.8-3.3-.4-.4-.8-.9-1.2-1.4-.4.5-.8 1-1.2 1.4C10 12.8 9 13.8 9 15.2 9 16.8 10.3 18 12 18Z" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  external: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>,
  book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" /><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5Z" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  quote: <><path d="M7 7h4v4c0 3-1.5 5-4 6M14 7h4v4c0 3-1.5 5-4 6" /></>,
  download: <><path d="M12 4v11M7 11l5 5 5-5" /><path d="M4 19h16" /></>,
  expand: <><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  sliders: <><path d="M5 7h9M18 7h1M5 17h3M12 17h7" /><circle cx="16" cy="7" r="2.4" /><circle cx="10" cy="17" r="2.4" /><path d="M5 12h14" /></>,
  volume: <><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5H4Z" /><path d="M15.5 9.5a3.8 3.8 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10" /></>,
  mute: <><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" /><path d="m16 9.5 5 5M21 9.5l-5 5" /></>,
  tree: <><path d="M12 21v-7" /><path d="M12 14C12 10 9 9 5.5 9c0 4 2.5 6 6.5 5ZM12 14c0-4 3-5 6.5-5 0 4-2.5 6-6.5 5ZM12 14c0-5 0-8 0-12 3 1.5 4.5 4 4.5 7" /><path d="M5 9c0-3 2-5 5.5-5" /></>,
  ark: <><path d="M4 16c2 0 3-1 4-2l1.5 2h5L16 14c1 1 2 2 4 2v2.5H4Z" /><path d="M6 14V9.5h12V14M12 9.5V6M9 6h6" /></>,
  cave: <><path d="M3 20c2-9 5-14 9-14s7 5 9 14" /><path d="M9.5 20c.5-5.5 1.3-8 2.5-8s2 2.5 2.5 8" /></>,
}

export default function Icon({
  name, size = 20, className, style,
}: { name: string; size?: number; className?: string; style?: CSSProperties }) {
  const path = paths[name as IconName] ?? paths.book
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
      strokeLinejoin="round" className={className} style={style} aria-hidden="true"
    >
      {path}
    </svg>
  )
}
