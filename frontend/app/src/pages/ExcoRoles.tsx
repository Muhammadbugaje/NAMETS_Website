import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import { useAuth } from '../lib/auth'
import { useCachedData, userCacheKey } from '../lib/cache'
import { apiAdminRoles, RoleOffice, RolesPayload } from '../lib/exco'

function prettyPermission(name: string) {
  const tail = name.includes('.') ? name.split('.').pop() || name : name
  return tail.replace(/_/g, ' ')
}

function appOf(name: string) {
  return name.includes('.') ? name.split('.')[0] : 'general'
}

export default function ExcoRoles() {
  const { user } = useAuth()
  const cacheKey = userCacheKey(user?.email, 'admin-roles')
  const { data, error: rawError, loading, refetch } = useCachedData<RolesPayload>(
    cacheKey, apiAdminRoles)
  const error = rawError
    ? (rawError.includes('403') ? 'You do not have permission to review roles.' : rawError)
    : ''
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<number | null>(null)

  const offices = useMemo(() => {
    const q = query.trim().toLowerCase()
    const rows = data?.offices ?? []
    if (!q) return rows
    return rows.filter((o) =>
      `${o.name} ${o.description} ${o.holders.map((h) => `${h.name} ${h.email}`).join(' ')}`
        .toLowerCase().includes(q))
  }, [data, query])

  if (loading && !data && !error) {
    return <DashboardShell title="Roles & permissions"><PageLoading label="Reading the permission map…" /></DashboardShell>
  }

  return (
    <DashboardShell title="Roles & permissions">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Access · Offices</span>
          <h1>Roles &amp; permissions</h1>
          <p>
            A role is an office. An office carries Django permissions, so access follows the
            office a member holds — not a hard-coded dashboard. Grant offices from the
            office directory, or adjust seniority ranks and memo routing in Settings.
          </p>
        </div>
        <div className="exco-head-actions">
          <Link to="/settings-studio?tab=roles" className="exco-btn ghost small">
            <i className="fas fa-ranking-star" aria-hidden="true" /> Ranks &amp; access
          </Link>
          <Link to="/settings-studio?tab=memo" className="exco-btn ghost small">
            <i className="fas fa-shield-halved" aria-hidden="true" /> Memo routing
          </Link>
          <a href="/dashboard/offices/" className="exco-btn primary">
            <i className="fas fa-user-shield" aria-hidden="true" /> Assign offices
          </a>
        </div>
      </div>

      {error && (
        <p className="exco-alert" role="alert">
          {error}{' '}
          {data && (
            <button type="button" className="exco-inline-link" onClick={() => refetch()}>
              Try again
            </button>
          )}
        </p>
      )}
      {data && (
        <>
          <div className="exco-stat-row">
            <article><span>Offices</span><strong>{data.totals.offices}</strong><small>roles defined</small></article>
            <article><span>Office holders</span><strong>{data.totals.holders}</strong><small>active assignments</small></article>
            <article><span>Executives</span><strong>{data.totals.exco}</strong><small>of {data.totals.members} members</small></article>
            <article className="accent"><span>Model</span><strong>Role → rights</strong><small>every page checks an office permission</small></article>
          </div>

          <div className="exco-section-head">
            <div><h2>Offices</h2><p>Protected offices cannot be deleted. Open one to inspect its permission set.</p></div>
            <div className="exco-search">
              <i className="fas fa-magnifying-glass" aria-hidden="true" />
              <input value={query} onChange={(e) => setQuery(e.target.value)}
                     placeholder="Search office, holder or email" aria-label="Search offices" />
            </div>
          </div>

          <div className="exco-role-grid">
            {offices.map((office) => (
              <RoleCard key={office.id} office={office}
                        open={open === office.id}
                        onToggle={() => setOpen(open === office.id ? null : office.id)} />
            ))}
            {!offices.length && <p className="exco-muted">No offices match that search.</p>}
          </div>
        </>
      )}
    </DashboardShell>
  )
}

function RoleCard({ office, open, onToggle }: { office: RoleOffice; open: boolean; onToggle: () => void }) {
  const apps = useMemo(() => {
    const groups = new Map<string, string[]>()
    office.permissions.forEach((permission) => {
      const app = appOf(permission)
      const list = groups.get(app) || []
      list.push(permission)
      groups.set(app, list)
    })
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [office.permissions])

  const status = office.is_protected ? 'Protected' : office.can_manage_all_offices ? 'Full access' : 'Standard'

  // Plain-English studio capabilities this office unlocks (the same checks the
  // API enforces server-side), so the raw permission names stay one tap away
  // under "Show rights" instead of being the whole story.
  const has = (perm: string) => office.permissions.includes(perm)
  const capabilities: string[] = []
  if (has('community.change_executive')) capabilities.push('Executive studio')
  if (has('islamcenter.change_islammodule') || has('islamcenter.change_islamunit')) capabilities.push('Islam Center studio')
  if (has('accounts.change_officeassignment')) capabilities.push('Assign offices')
  if (has('core.change_sitesettings')) capabilities.push('Site settings')

  return (
    <article className={`exco-panel exco-role-card${open ? ' open' : ''}`}>
      <div className="exco-role-top">
        <span className="exco-module-icon">
          {office.icon && !office.icon.startsWith('fa-')
            ? <span aria-hidden="true">{office.icon}</span>
            : <i className={`fas ${office.icon || 'fa-user-tie'}`} aria-hidden="true" />}
        </span>
        <div>
          <strong>{office.name}</strong>
          <small>{status}{office.is_custom_dashboard ? ' · custom dashboard' : ''}</small>
        </div>
        <span className={`exco-status${office.is_protected ? ' wait' : ' on'}`}>{office.holder_count} holder{office.holder_count === 1 ? '' : 's'}</span>
      </div>

      {office.description && <p className="exco-role-copy">{office.description}</p>}
      {!office.description && office.duties && <p className="exco-role-copy">{office.duties}</p>}
      {capabilities.length > 0 && (
        <div className="exco-chip-row">
          {capabilities.map((cap) => (
            <span key={cap} className="exco-chip accent"><i className="fas fa-key" aria-hidden="true" /> {cap}</span>
          ))}
        </div>
      )}

      <div className="exco-role-holders">
        {office.holders.slice(0, 3).map((h) => (
          <span key={h.id} className="exco-chip">
            <b>{initials(h.name)}</b> {h.name}
          </span>
        ))}
        {!office.holders.length && <span className="exco-muted small">No one holds this office yet.</span>}
        {office.holder_count > 3 && <span className="exco-muted small">+{office.holder_count - 3} more</span>}
      </div>

      <div className="exco-role-foot">
        <span className="exco-rank-chip" title="Seniority rank — higher ranks are more senior for memo routing">
          <i className="fas fa-ranking-star" aria-hidden="true" /> Rank {office.rank ?? 0}
        </span>
        <span>{office.permissions.length} permission{office.permissions.length === 1 ? '' : 's'}</span>
        <button type="button" className="exco-chip-btn" aria-expanded={open} onClick={onToggle}>
          {open ? 'Hide rights' : 'Show rights'}
        </button>
      </div>

      {open && (
        <div className="exco-perm-groups">
          {apps.map(([app, perms]) => (
            <div key={app} className="exco-perm-group">
              <span className="exco-perm-app">{app}</span>
              <div className="exco-perm-list">
                {perms.map((permission) => (
                  <span key={permission} className="exco-perm-badge">{prettyPermission(permission)}</span>
                ))}
              </div>
            </div>
          ))}
          {!apps.length && <p className="exco-muted small">This office carries no explicit permissions yet.</p>}
          {office.duties && <p className="exco-role-duties">{office.duties}</p>}
        </div>
      )}
    </article>
  )
}

function initials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((word) => word[0]).join('').toUpperCase() || '?'
}
