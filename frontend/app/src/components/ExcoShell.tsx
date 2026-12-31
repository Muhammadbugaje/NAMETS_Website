import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { apiNotifications } from '../lib/api'
import { apiMessagesUnread as fetchMessageUnread } from '../lib/exco'
import { useExcoProfile } from '../lib/excoProfile'
import '../styles/studio.css'

/** Profile shared by every studio page, provided above the router outlet. */
export { ExcoProfileContext, useExcoProfile } from '../lib/excoProfile'

const TITLES: Record<string, { eyebrow: string; title: string }> = {
  '/exco': { eyebrow: 'Executive workspace', title: 'Overview' },
  '/islam-studio': { eyebrow: 'Islam Center', title: 'Content studio' },
  '/islam-studio/studyhub': { eyebrow: 'Islam Center', title: 'Study Hub studio' },
  '/settings-studio': { eyebrow: 'Workspace', title: 'Settings' },
  '/executives-studio': { eyebrow: 'Community', title: 'Executives & manifestos' },
  '/roles-studio': { eyebrow: 'Access', title: 'Roles & permissions' },
  '/cbt-studio': { eyebrow: 'Academics', title: 'CBT Studio' },
  '/memos': { eyebrow: 'Memoranda', title: 'Memo desk' },
  '/memos/new': { eyebrow: 'Memoranda', title: 'New memo' },
  '/messages': { eyebrow: 'Correspondence', title: 'Messages' },
  '/notifications': { eyebrow: 'Workspace', title: 'Notifications' },
  '/tasks': { eyebrow: 'Operations', title: 'Work Desk' },
}

function pageTitle(pathname: string): { eyebrow: string; title: string } {
  const clean = pathname.replace(/\/+$/, '') || '/'
  if (TITLES[clean]) return TITLES[clean]
  if (/^\/memos\/\d+\/edit$/.test(clean)) return { eyebrow: 'Memoranda', title: 'Edit memo' }
  if (/^\/memos\/\d+$/.test(clean)) return { eyebrow: 'Memoranda', title: 'Memo' }
  return { eyebrow: 'Executive workspace', title: 'Workspace' }
}

function isNavActive(pathname: string, search: string, to: string): boolean {
  const clean = pathname.replace(/\/+$/, '') || '/'
  const [base, query] = to.split('?')
  if (base === '/memos/new') return clean === '/memos/new'
  if (base === '/memos') return clean === '/memos' || /^\/memos\/\d+(\/edit)?$/.test(clean)
  if (base === '/islam-studio') {
    if (clean !== base) return false
    const wanted = new URLSearchParams(query || '').get('tab') || 'content'
    const current = new URLSearchParams(search).get('tab') || 'content'
    return current === wanted
  }
  if (base === '/exco') return clean === '/exco'
  return clean === base || clean.startsWith(base + '/')
}

interface NavItem {
  to: string
  icon: string
  label: string
  note?: string
  external?: boolean
  badge?: 'messages' | 'notifications'
  keywords?: string
}
interface NavGroup { label: string; items: NavItem[] }

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 15000)
    return () => window.clearInterval(t)
  }, [])
  return now
}

export default function ExcoShell({ children }: { children: ReactNode }) {
  const { user, ready, signOut } = useAuth()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const profile = useExcoProfile()
  const [menu, setMenu] = useState(false)
  const [menuPop, setMenuPop] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [sel, setSel] = useState(0)
  const [notifUnread, setNotifUnread] = useState(0)
  const [msgUnread, setMsgUnread] = useState(0)
  const [dark, setDark] = useState(() => {
    try { return document.documentElement.getAttribute('data-theme') === 'dark' }
    catch { return false }
  })
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const popRef = useRef<HTMLDivElement | null>(null)
  const now = useClock()

  useEffect(() => {
    if (ready && !user) navigate('/login')
  }, [ready, user, navigate])

  const loadBadges = useCallback(async () => {
    if (!user || document.hidden) return
    try {
      const [n, m] = await Promise.allSettled([
        apiNotifications(1),
        fetchMessageUnread(),
      ])
      if (n.status === 'fulfilled') setNotifUnread(n.value.unread_count || 0)
      if (m.status === 'fulfilled') setMsgUnread(m.value.unread || 0)
    } catch { /* quiet */ }
  }, [user])

  useEffect(() => {
    void loadBadges()
    const t = window.setInterval(() => { void loadBadges() }, 45000)
    const onFocus = () => { void loadBadges() }
    window.addEventListener('focus', onFocus)
    return () => { window.clearInterval(t); window.removeEventListener('focus', onFocus) }
  }, [loadBadges, pathname])

  useEffect(() => { setMenu(false); setMenuPop(false); setSearchOpen(false); setQuery('') }, [pathname])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try { localStorage.setItem('namets:theme', dark ? 'dark' : 'light') } catch { /* ignore */ }
  }, [dark])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((v) => !v)
      } else if (e.key === 'Escape') {
        setSearchOpen(false)
        setMenuPop(false)
        setMenu(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (searchOpen) {
      const t = window.setTimeout(() => searchInputRef.current?.focus(), 30)
      setSel(0)
      return () => window.clearTimeout(t)
    }
  }, [searchOpen])

  useEffect(() => {
    if (!menuPop) return
    function onDoc(e: MouseEvent) {
      if (popRef.current && !popRef.current.contains(e.target as Node)) setMenuPop(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [menuPop])

  const p = profile
  const canPeople = Boolean(p?.can_assign_offices)
  const canCommunity = Boolean(p?.can_manage_community || p?.is_superuser || p?.is_staff)
  const canIslam = Boolean(p?.can_manage_islam || p?.is_superuser || p?.is_staff)
  const canRoles = Boolean(p?.can_assign_offices)
  const canSettings = Boolean(p?.can_manage_settings || p?.is_superuser || p?.is_staff)
  const canData = Boolean(p?.can_use_datahub || canPeople)
  const canMemos = Boolean(p?.can_use_memos)
  const canTasks = Boolean(p?.can_manage_tasks || p?.is_superuser || p?.is_staff || p?.is_exco)

  const groups: NavGroup[] = useMemo(() => [
    {
      label: 'Workspace',
      items: [
        { to: '/exco', icon: 'fas fa-gauge-high', label: 'Overview', note: 'Command' },
        { to: '/notifications', icon: 'fas fa-bell', label: 'Notifications', badge: 'notifications' },
        { to: '/messages', icon: 'fas fa-comments', label: 'Messages', note: 'Threads', badge: 'messages' },
        { to: '/tasks', icon: 'fas fa-list-check', label: 'Work Desk', note: 'Tasks' },
      ],
    },
    ...(canMemos ? [{
      label: 'Correspondence',
      items: [
        { to: '/memos', icon: 'fas fa-envelope-open-text', label: 'Memo desk', note: 'Inbox · approvals' },
        { to: '/memos/new', icon: 'fas fa-pen-to-square', label: 'New memo', note: 'Draft · submit' },
      ],
    }] : []),
    ...(canCommunity ? [{
      label: 'Community',
      items: [
        { to: '/executives-studio', icon: 'fas fa-users', label: 'Executives', note: 'Manifestos' },
      ],
    }] : []),
    ...(canIslam ? [{
      label: 'Islam Center',
      items: [
        { to: '/islam-studio', icon: 'fas fa-mosque', label: 'Content studio', note: 'Modules · lessons' },
        { to: '/islam-studio/studyhub', icon: 'fas fa-graduation-cap', label: 'Study Hub', note: 'Levels · exams' },
        { to: '/islam-studio?tab=learners', icon: 'fas fa-chart-line', label: 'Learners', note: 'XP · progress' },
        { to: '/islam-studio?tab=certificates', icon: 'fas fa-certificate', label: 'Certificates', note: 'Sign-off · design' },
      ],
    }] : []),
    {
      label: 'Operations',
      items: [
        { to: '/cbt-studio', icon: 'fas fa-brain', label: 'CBT Studio', note: 'Question bank' },
        ...(canRoles ? [{ to: '/roles-studio', icon: 'fas fa-key', label: 'Roles & permissions', note: 'Rank · office' }] : []),
        ...(canSettings ? [{ to: '/settings-studio', icon: 'fas fa-sliders', label: 'Settings hub', note: 'Theme · rules' }] : []),
        ...(canData ? [{ to: '/dashboard/datahub/', icon: 'fas fa-database', label: 'Data Hub', note: 'ZIP · audit', external: true }] : []),
      ],
    },
    {
      label: 'Surfaces',
      items: [
        { to: '/dashboard', icon: 'fas fa-table-cells-large', label: 'Member portal', external: true },
        { to: '/app/', icon: 'fas fa-globe', label: 'Public site', external: true },
      ],
    },
  ], [canMemos, canCommunity, canIslam, canRoles, canSettings, canData])

  const flatItems = useMemo(() => groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label }))), [groups])
  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return flatItems
    return flatItems.filter((i) => `${i.label} ${i.note || ''} ${i.group} ${i.keywords || ''}`.toLowerCase().includes(q))
  }, [flatItems, query])

  function runSearch(item: NavItem) {
    setSearchOpen(false)
    setQuery('')
    if (item.external) window.location.href = item.to
    else navigate(item.to)
  }

  const name = p?.full_name || user?.email || ''
  const initials = (name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase()
  const roleLabel = p?.is_superuser ? 'Superadmin' : p?.is_staff ? 'Staff' : p?.offices?.[0]?.label || p?.offices?.[0]?.name || (p?.is_exco ? 'Executive' : 'Member')
  const meta = pageTitle(pathname)
  const timeLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const dateLabel = now.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  function badgeText(kind?: 'messages' | 'notifications') {
    const n = kind === 'messages' ? msgUnread : kind === 'notifications' ? notifUnread : 0
    if (!n) return ''
    return n > 99 ? '99+' : String(n)
  }

  return (
    <div className={`exco-shell${menu ? ' menu-open' : ''}`}>
      <div className="exco-scrim" onClick={() => setMenu(false)} aria-hidden="true" />
      <aside className="exco-side" aria-label="Exco workspace menu">
        <div className="exco-brand">
          <img src="/static/images/logo/namets-mark.svg" alt="" width={38} height={38} />
          <span>
            <strong>NAMETS</strong>
            <small>EXCO STUDIO</small>
          </span>
          <button type="button" className="exco-side-close" aria-label="Close menu"
                  onClick={() => setMenu(false)}>×</button>
        </div>

        {p ? (
          <div className="exco-me">
            <span className="exco-avatar" aria-hidden="true">{initials}</span>
            <span className="exco-me-text">
              <strong>{name}</strong>
              <small>{roleLabel}</small>
            </span>
            <span className={`exco-role-dot${p.is_superuser ? ' super' : ''}`} title={roleLabel} />
          </div>
        ) : (
          <div className="exco-me exco-me-skeleton" aria-hidden="true">
            <span className="exco-avatar" />
            <span className="exco-me-text"><span className="sk sk-1" /><span className="sk sk-2" /></span>
          </div>
        )}

        <div className="exco-quick-actions" aria-label="Quick actions">
          <Link to="/messages?compose=1" className="exco-quick-btn" title="New message">
            <i className="fas fa-pen-nib" aria-hidden="true" /><span>Message</span>
          </Link>
          {canMemos && (
            <Link to="/memos/new" className="exco-quick-btn" title="New memo">
              <i className="fas fa-file-signature" aria-hidden="true" /><span>Memo</span>
            </Link>
          )}
          {canTasks && (
            <Link to="/tasks?new=1" className="exco-quick-btn" title="New task">
              <i className="fas fa-square-plus" aria-hidden="true" /><span>Task</span>
            </Link>
          )}
        </div>

        <nav className="exco-nav">
          {!p && (
            <div className="exco-nav-skeleton" aria-hidden="true">
              {Array.from({ length: 9 }).map((_, i) => <span key={i} />)}
            </div>
          )}
          {p && groups.filter((g) => g.items.length).map((group) => (
            <div key={group.label} className="exco-nav-group">
              <span className="exco-nav-label">{group.label}</span>
              {group.items.map((item) => {
                const active = !item.external && isNavActive(pathname, search, item.to)
                const cls = `exco-nav-link${active ? ' active' : ''}`
                const badge = badgeText(item.badge)
                const inner = (
                  <>
                    <span className="exco-nav-icon" aria-hidden="true"><i className={item.icon} /></span>
                    <span className="exco-nav-text">{item.label}</span>
                    {badge && <span className="exco-nav-badge" aria-label={`${badge} unread`}>{badge}</span>}
                    {item.note && !badge && <span className="exco-nav-note">{item.note}</span>}
                  </>
                )
                return item.external ? (
                  <a key={item.to + item.label} href={item.to} className={cls}>{inner}</a>
                ) : (
                  <Link key={item.to + item.label} to={item.to} className={cls}>{inner}</Link>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="exco-side-foot">
          <button type="button" className="exco-side-quiet" onClick={handleSignOut}>
            <i className="fas fa-arrow-right-from-bracket" aria-hidden="true" /> Sign out
          </button>
          <span className="exco-build">NAMETS · Exco Studio v2</span>
        </div>
      </aside>

      <div className="exco-main">
        <header className="exco-top">
          <button type="button" className="exco-menu-btn" aria-label="Open menu"
                  onClick={() => setMenu(true)}>
            <span /><span /><span />
          </button>
          <div className="exco-top-title">
            <small>{meta.eyebrow}</small>
            <strong>{meta.title}</strong>
          </div>

          <button type="button" className="exco-search-trigger" onClick={() => setSearchOpen(true)}>
            <i className="fas fa-magnifying-glass" aria-hidden="true" />
            <span>Search workspace…</span>
            <kbd>⌘K</kbd>
          </button>

          <div className="exco-clock" title={now.toLocaleString()}>
            <strong>{timeLabel}</strong>
            <span>{dateLabel}</span>
          </div>

          <div className="exco-top-actions">
            <a href="/app/" className="exco-top-link" title="Open the public site">
              <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /> <span>Public site</span>
            </a>
            <Link to="/messages" className="exco-icon-btn" aria-label={`Messages${msgUnread ? `, ${msgUnread} unread` : ''}`} title="Messages">
              <i className="fas fa-comments" aria-hidden="true" />
              {msgUnread > 0 && <span className="exco-badge">{msgUnread > 99 ? '99+' : msgUnread}</span>}
            </Link>
            <Link to="/notifications" className="exco-icon-btn" aria-label={`Notifications${notifUnread ? `, ${notifUnread} unread` : ''}`} title="Notifications">
              <i className="fas fa-bell" aria-hidden="true" />
              {notifUnread > 0 && <span className="exco-badge">{notifUnread > 99 ? '99+' : notifUnread}</span>}
            </Link>
            <button type="button" className="exco-icon-btn" aria-label="Toggle dark mode"
                    onClick={() => setDark((v) => !v)} title="Light / dark">
              <i className={dark ? 'fas fa-sun' : 'fas fa-moon'} aria-hidden="true" />
            </button>

            <div className="exco-profile-wrap" ref={popRef}>
              <button type="button" className="exco-top-user" aria-haspopup="menu"
                      aria-expanded={menuPop} onClick={() => setMenuPop((v) => !v)}>
                <span className="exco-avatar small">{initials}</span>
                <span className="exco-top-user-name">{name.split(/\s+/)[0] || 'Profile'}</span>
                <i className="fas fa-chevron-down" aria-hidden="true" />
              </button>
              {menuPop && (
                <div className="exco-profile-pop" role="menu">
                  <div className="exco-profile-pop-head">
                    <span className="exco-avatar">{initials}</span>
                    <span>
                      <strong>{name}</strong>
                      <small>{p?.email || user?.email}</small>
                      <em>{roleLabel}</em>
                    </span>
                  </div>
                  <Link to="/profile" role="menuitem" onClick={() => setMenuPop(false)}>
                    <i className="fas fa-user" aria-hidden="true" /> My profile &amp; signature
                  </Link>
                  <Link to="/exco" role="menuitem" onClick={() => setMenuPop(false)}>
                    <i className="fas fa-gauge-high" aria-hidden="true" /> Exco overview
                  </Link>
                  {canSettings && (
                    <Link to="/settings-studio" role="menuitem" onClick={() => setMenuPop(false)}>
                      <i className="fas fa-sliders" aria-hidden="true" /> Settings hub
                    </Link>
                  )}
                  <Link to="/dashboard" role="menuitem" onClick={() => setMenuPop(false)}>
                    <i className="fas fa-table-cells-large" aria-hidden="true" /> Member portal
                  </Link>
                  <button type="button" role="menuitem" className="danger" onClick={() => { setMenuPop(false); void handleSignOut() }}>
                    <i className="fas fa-arrow-right-from-bracket" aria-hidden="true" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="exco-content">
          {children}
        </main>
      </div>

      {searchOpen && (
        <div className="exco-cmd-scrim" onClick={() => setSearchOpen(false)} aria-hidden="true">
          <div className="exco-cmd" role="dialog" aria-modal="true" aria-label="Search workspace"
               onClick={(e) => e.stopPropagation()}>
            <div className="exco-cmd-input">
              <i className="fas fa-magnifying-glass" aria-hidden="true" />
              <input
                ref={searchInputRef}
                value={query}
                placeholder="Jump to a page, tool or setting…"
                aria-label="Search workspace"
                onChange={(e) => { setQuery(e.target.value); setSel(0) }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)) }
                  else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
                  else if (e.key === 'Enter' && results[sel]) { e.preventDefault(); runSearch(results[sel]) }
                }}
              />
              <kbd>ESC</kbd>
            </div>
            <div className="exco-cmd-list">
              {results.length === 0 && <p className="exco-cmd-empty">No workspace page matches “{query}”.</p>}
              {results.map((item, idx) => (
                <button key={`${item.group}-${item.label}`} type="button"
                        className={`exco-cmd-row${idx === sel ? ' active' : ''}`}
                        onMouseEnter={() => setSel(idx)}
                        onClick={() => runSearch(item)}>
                  <span className="exco-nav-icon" aria-hidden="true"><i className={item.icon} /></span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.group}{item.note ? ` · ${item.note}` : ''}</small>
                  </span>
                  {item.external && <i className="fas fa-arrow-up-right-from-square exco-cmd-ext" aria-hidden="true" />}
                </button>
              ))}
            </div>
            <div className="exco-cmd-foot">
              <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
              <span><kbd>↵</kbd> open</span>
              <span><kbd>⌘K</kbd> toggle</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
