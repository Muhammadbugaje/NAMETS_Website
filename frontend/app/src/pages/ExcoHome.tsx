import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import { useExcoProfile } from '../lib/excoProfile'
import { useAuth } from '../lib/auth'
import { apiDashboard, DashboardPayload } from '../lib/api'
import { useCachedData, userCacheKey } from '../lib/cache'
import {
  apiAdminIslamOverview, apiMessagesUnread, apiTaskMeta, apiThreads, IslamAdminOverview,
  TaskMeta, ThreadListPayload,
} from '../lib/exco'
import { apiMemoMeta, MemoMetaPayload } from '../lib/memos'
import { assetUrl } from './islam/storyLoader'

const HERO_BACKDROPS = [
  '/art/study-hub/Glowing%20Tree%20of%20Knowledge%20in%20a%20Mosque%20Landscape.png',
  '/art/study-hub/ornament-arch.jpg',
  '/art/study-hub/Tree%20of%20Knowledge%20Beneath%20Golden%20Skies-4.png',
  '/art/study-hub/path-hero.jpg',
]

interface ToolCard {
  to: string
  icon: string
  title: string
  desc: string
  tint: string
  show: boolean
  external?: boolean
  tag?: string
}

function greeting() {
  const h = new Date().getHours()
  if (h < 5) return 'Peaceful night'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function ExcoHome() {
  const { user } = useAuth()
  const mini = useExcoProfile()
  const email = user?.email || mini?.email || null
  const backdrop = useMemo(() => {
    const day = Math.floor(Date.now() / 86400000)
    return assetUrl(HERO_BACKDROPS[day % HERO_BACKDROPS.length])
  }, [])

  const { data: d } = useCachedData<DashboardPayload>(
    userCacheKey(email, 'dashboard'),
    () => apiDashboard(),
  )

  const p = d?.profile
  const canManageIslam = Boolean(
    mini?.can_manage_islam || mini?.is_superuser || mini?.is_staff || p?.can_manage_islam)
  const isExcoLike = Boolean(
    mini?.is_exco || mini?.is_superuser || mini?.is_staff || p?.is_exco || p?.is_superuser || p?.is_staff)
  const canTasks = Boolean(
    mini?.can_manage_tasks || mini?.is_exco || mini?.is_superuser || mini?.is_staff || isExcoLike)

  const { data: taskMeta } = useCachedData<TaskMeta>(
    userCacheKey(email, 'tasks-meta'),
    () => apiTaskMeta(),
  )

  const { data: threads } = useCachedData<ThreadListPayload>(
    userCacheKey(email, 'messages-threads'),
    () => apiThreads(''),
  )

  const { data: memoMeta } = useCachedData<MemoMetaPayload>(
    userCacheKey(email, 'memo-meta'),
    () => apiMemoMeta(),
  )

  const { data: islamOverview } = useCachedData<IslamAdminOverview | null>(
    userCacheKey(email, 'islam-overview'),
    () => apiAdminIslamOverview().catch(() => null),
  )

  /* Live unread badge fallback (cheap call, skipped if threads already loaded). */
  const { data: unreadBrief } = useCachedData<{ unread: number }>(
    userCacheKey(email, 'messages-unread'),
    () => apiMessagesUnread(),
  )

  const firstName = ((p?.full_name || mini?.full_name || '').trim().split(/\s+/)[0]) || 'Executive'
  const offices = p?.offices ?? mini?.offices ?? []
  const roleLabel = mini?.is_superuser
    ? 'Superadmin'
    : mini?.is_staff
      ? 'Staff'
      : offices[0]?.label || offices[0]?.name || (mini?.is_exco ? 'Exco member' : 'Member')

  const stats = taskMeta?.stats ?? { total: 0, pending: 0, in_progress: 0, completed: 0, cancelled: 0, overdue: 0, urgent: 0 }
  const apps = d?.applications
  const pendingApps = apps ? apps.tutor.length + apps.membership.length + apps.islamiyya.length : 0
  const unreadThreads = threads?.unread ?? unreadBrief?.unread ?? 0
  const unreadNotif = d?.notifications.unread ?? 0
  const pendingMemos = memoMeta?.counts.approvals_pending ?? 0
  const openTasks = stats.pending + stats.in_progress

  const canCommunity = Boolean(mini?.can_manage_community || mini?.is_superuser || mini?.is_staff || p?.can_manage_community)
  const canPeople = Boolean(mini?.can_assign_offices || p?.can_assign_offices)
  const canSettings = Boolean(mini?.can_manage_settings || mini?.is_superuser || mini?.is_staff || p?.can_manage_settings)
  const canData = Boolean(mini?.can_use_datahub || canPeople)
  const canMemos = Boolean(mini?.can_use_memos ?? true)
  const canMemoPolicy = Boolean(mini?.can_manage_memo_policy || mini?.is_superuser || mini?.is_staff)
  const canMosque = Boolean(mini?.can_manage_mosque || mini?.is_superuser || mini?.is_staff)

  const tools: ToolCard[] = [
    {
      to: '/islam-studio', icon: 'fa-mosque', tint: 'sand',
      title: 'Islam Center studio',
      desc: 'Modules, lessons, quizzes, learners and certificate sign-off.',
      show: canManageIslam,
    },
    {
      to: '/islam-studio/studyhub', icon: 'fa-graduation-cap', tint: 'sand',
      title: 'Study Hub studio',
      desc: 'Six levels, lesson coverage, level exams and learner progress.',
      show: canManageIslam,
    },
    {
      to: '/tasks', icon: 'fa-list-check', tint: 'mint',
      title: 'Work Desk',
      desc: 'Assign tasks, track progress, proofs, CSV export & import.',
      show: canTasks,
      tag: openTasks ? `${openTasks} open` : undefined,
    },
    {
      to: '/messages', icon: 'fa-comments', tint: 'sky',
      title: 'Messages',
      desc: 'Direct and group threads with attachments across the workspace.',
      show: true,
      tag: unreadThreads ? `${unreadThreads} unread` : undefined,
    },
    {
      to: '/memos', icon: 'fa-envelope-open-text', tint: 'lilac',
      title: 'Memo desk',
      desc: 'Internal & external memoranda, approvals and signatures.',
      show: canMemos,
      tag: pendingMemos ? `${pendingMemos} awaiting` : undefined,
    },
    {
      to: '/settings-studio?tab=memo', icon: 'fa-shield-halved', tint: 'lilac',
      title: 'Memo routing rules',
      desc: 'Rank and role policy deciding who sends internal or external memos.',
      show: canMemoPolicy,
    },
    {
      to: '/settings-studio?tab=mosque', icon: 'fa-image', tint: 'sand',
      title: 'Mosque showcase',
      desc: 'Cover photo and slideshow shown on the homepage and Mosque page.',
      show: canMosque,
    },
    {
      to: '/executives-studio', icon: 'fa-users', tint: 'mint',
      title: 'Executives & manifestos',
      desc: 'Photos, bios, manifestos and contributions.',
      show: canCommunity,
    },
    {
      to: '/roles-studio', icon: 'fa-key', tint: 'mint',
      title: 'Roles & permissions',
      desc: 'Offices, ranks and the permission map behind every page.',
      show: canPeople,
    },
    {
      to: '/cbt-studio', icon: 'fa-brain', tint: 'sky',
      title: 'CBT Studio',
      desc: 'Practice question bank, courses and attempts.',
      show: true,
    },
    {
      to: '/settings-studio', icon: 'fa-sliders', tint: 'sky',
      title: 'Settings hub',
      desc: 'Appearance, site rules, roles, memo policy, mosque and data.',
      show: canSettings || true,
    },
    {
      to: '/notifications', icon: 'fa-bell', tint: 'lilac',
      title: 'Notifications',
      desc: 'Applications, results, tasks and reminder alerts.',
      show: true,
      tag: unreadNotif ? `${unreadNotif} unread` : undefined,
    },
    {
      to: '/dashboard/datahub/', icon: 'fa-database', tint: 'sand',
      title: 'Data Hub',
      desc: 'Export datasets, safe import and the audit trail.',
      show: canData, external: true,
    },
  ]

  const appRows = apps ? [
    ...(canPeople ? [
      { label: 'Tutor applications', count: apps.tutor.length, to: '/dashboard/offices/', icon: 'fa-chalkboard-user' },
      { label: 'Membership applications', count: apps.membership.length, to: '/dashboard/offices/', icon: 'fa-id-card' },
      { label: 'Islamiyya registrations', count: apps.islamiyya.length, to: '/dashboard/offices/', icon: 'fa-book-open-reader' },
    ] : []),
    ...(canManageIslam && islamOverview ? [
      {
        label: 'Certificates awaiting decision',
        count: islamOverview.counts.certificates_pending,
        to: '/islam-studio?tab=certificates',
        icon: 'fa-award',
      },
      {
        label: 'Draft lessons not yet live',
        count: Math.max(0, islamOverview.counts.units - islamOverview.counts.published_units),
        to: '/islam-studio',
        icon: 'fa-book-open',
      },
    ] : []),
  ] : []

  const quickActions = [
    canMemos && { to: '/memos/new', icon: 'fa-file-signature', label: 'New memo' },
    canTasks && { to: '/tasks?new=1', icon: 'fa-square-plus', label: 'New task' },
    { to: '/messages?compose=1', icon: 'fa-pen-nib', label: 'New message' },
    canMosque && { to: '/settings-studio?tab=mosque', icon: 'fa-camera', label: 'Mosque photos' },
    canSettings && { to: '/settings-studio', icon: 'fa-sliders', label: 'Settings hub' },
  ].filter(Boolean) as { to: string; icon: string; label: string }[]

  return (
    <DashboardShell title="Exco Panel">
      <div className="exco-overview">
        <section className="exco-hero exco-hero-photo">
          <img className="exco-hero-bg" src={backdrop} alt="" aria-hidden="true" />
          <div className="exco-hero-shade" aria-hidden="true" />
          <div className="exco-hero-main">
            <span className="exco-eyebrow"><i className="fas fa-shield-halved" aria-hidden="true" /> Executive workspace</span>
            <h1>{greeting()}, {firstName}</h1>
            <p>{[roleLabel, p?.department, p?.level ? `Level ${p.level}` : ''].filter(Boolean).join(' · ') || mini?.email || ''}</p>
            <div className="exco-hero-pills">
              {offices.length ? offices.map((o) => (
                <span key={o.id} className="exco-chip"><i className="fas fa-user-tie" aria-hidden="true" /> {o.label || o.name}</span>
              )) : <span className="exco-chip">No office assigned yet</span>}
            </div>
            <div className="exco-hero-actions">
              {quickActions.slice(0, 3).map((a) => (
                <Link key={a.to + a.label} to={a.to} className="exco-hero-action">
                  <i className={`fas ${a.icon}`} aria-hidden="true" /> {a.label}
                </Link>
              ))}
            </div>
          </div>
          <div className="exco-hero-stats">
            <div><strong>{pendingApps}</strong><span>Applications</span></div>
            <div><strong>{openTasks}</strong><span>Open tasks</span></div>
            <div><strong>{unreadThreads + unreadNotif}</strong><span>Unread</span></div>
            <div><strong>{pendingMemos}</strong><span>Memos due</span></div>
          </div>
        </section>

        {stats.overdue > 0 && (
          <Link to="/tasks?scope=overdue" className="exco-home-alert">
            <i className="fas fa-triangle-exclamation" aria-hidden="true" />
            <span><strong>{stats.overdue} task{stats.overdue === 1 ? '' : 's'} overdue.</strong> Open the Work Desk to review deadlines.</span>
            <i className="fas fa-arrow-right" aria-hidden="true" />
          </Link>
        )}

        <div className="exco-section-head">
          <div>
            <span className="exco-eyebrow">Your studio</span>
            <h2>Everything you can run, in one place</h2>
            <p>Permission-aware shortcuts inside the Exco workspace — nothing jumps to another dashboard.</p>
          </div>
          <Link to="/settings-studio" className="exco-btn ghost small">
            <i className="fas fa-sliders" aria-hidden="true" /> Preferences
          </Link>
        </div>

        <div className="exco-tool-grid">
          {tools.filter((t) => t.show).map((tool) => {
            const inner = (
              <>
                <span className="exco-tool-icon"><i className={`fas ${tool.icon}`} aria-hidden="true" /></span>
                <span className="exco-tool-body">
                  <strong>{tool.title}{tool.tag && <em className="exco-tool-tag">{tool.tag}</em>}</strong>
                  <span>{tool.desc}</span>
                </span>
                <i className={`fas ${tool.external ? 'fa-arrow-up-right-from-square' : 'fa-arrow-right'} exco-tool-arrow`} aria-hidden="true" />
              </>
            )
            return tool.external ? (
              <a key={tool.to + tool.title} href={tool.to} className={`exco-tool ${tool.tint}`}>{inner}</a>
            ) : (
              <Link key={tool.to + tool.title} to={tool.to} className={`exco-tool ${tool.tint}`}>{inner}</Link>
            )
          })}
        </div>

        <div className="exco-split">
          <section className="exco-panel">
            <div className="exco-panel-head">
              <div><h2>Action queue</h2><p>Open items that need an executive decision.</p></div>
              {canPeople && <a href="/dashboard/offices/" className="exco-chip-btn">Open queue</a>}
            </div>
            {appRows.length ? (
              <div className="exco-app-list">
                {appRows.map((row) => (
                  <Link key={row.label} to={row.to} className="exco-app-row">
                    <span className="exco-app-icon"><i className={`fas ${row.icon}`} aria-hidden="true" /></span>
                    <span><strong>{row.label}</strong><small>{row.count ? 'Awaiting review' : 'Nothing pending'}</small></span>
                    <b>{row.count}</b>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="exco-muted small">No application queues are attached to this office.</p>
            )}

            <div className="exco-home-tasks">
              <div className="exco-panel-head tight">
                <h3>Work Desk snapshot</h3>
                <Link to="/tasks" className="exco-chip-btn">Open desk</Link>
              </div>
              <div className="exco-mini-metrics">
                <Link to="/tasks?status=pending"><strong>{stats.pending}</strong><span>Pending</span></Link>
                <Link to="/tasks?status=in_progress"><strong>{stats.in_progress}</strong><span>In progress</span></Link>
                <Link to="/tasks?status=completed"><strong>{stats.completed}</strong><span>Completed</span></Link>
                <Link to="/tasks?priority=urgent" className={stats.urgent ? 'warn' : ''}><strong>{stats.urgent}</strong><span>Urgent</span></Link>
              </div>
            </div>
          </section>

          <section className="exco-panel">
            <div className="exco-panel-head">
              <div><h2>Recent notifications</h2><p>The last five updates across the workspace.</p></div>
              <Link to="/notifications" className="exco-chip-btn">All</Link>
            </div>
            {d?.notifications.items.length ? (
              <ul className="exco-notif-list">
                {d.notifications.items.slice(0, 5).map((n) => (
                  <li key={n.id} className={n.is_read ? '' : 'unread'}>
                    <Link to="/notifications">
                      <span className="exco-notif-dot" aria-hidden="true" />
                      <span><strong>{n.title}</strong>{n.message && <small>{n.message}</small>}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="exco-muted small">No notifications yet. Task assignments, messages and decisions will appear here.</p>
            )}
          </section>
        </div>

        <section className="exco-panel exco-quiet">
          <div className="exco-panel-head">
            <div><h2>Public surfaces &amp; console</h2><p>See what members see, or drop into the legacy console.</p></div>
          </div>
          <div className="exco-link-grid">
            <a href="/" target="_blank" rel="noreferrer">Public homepage <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
            <a href="/mosque" target="_blank" rel="noreferrer">Mosque page <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
            <a href="/islam/studyhub" target="_blank" rel="noreferrer">Study Hub learner view <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
            <a href="/dashboard/" target="_blank" rel="noreferrer">Member portal <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
            <a href="/dashboard/datahub/" target="_blank" rel="noreferrer">DataHub archive <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
            <a href="/admin/" target="_blank" rel="noreferrer">Django admin <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
          </div>
        </section>
      </div>
    </DashboardShell>
  )
}
