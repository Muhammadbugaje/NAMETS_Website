import { useEffect, useState } from 'react'
import DashboardShell from '../components/DashboardShell'
import { useAuth } from '../lib/auth'
import {
  AdminMember, AdminOffice, apiAdminMember, apiAdminMembers, apiSetOffice,
} from '../lib/api'
import '../styles/AdminMembers.css'

export default function AdminMembers() {
  const { user, ready } = useAuth()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<AdminMember[]>([])
  const [selected, setSelected] = useState<AdminMember | null>(null)
  const [offices, setOffices] = useState<AdminOffice[]>([])
  const [canManageProtected, setCanManageProtected] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!ready || !user) return
    search('')
  }, [ready, user])

  async function search(q: string) {
    setError('')
    try {
      const r = await apiAdminMembers(q)
      setResults(r.results)
      if (!selected && r.results.length) open(r.results[0].id)
    } catch (e) {
      setError(String(e).includes('403')
        ? 'You do not have permission to administer members.'
        : String(e))
    }
  }

  async function open(id: number) {
    setError('')
    try {
      const r = await apiAdminMember(id)
      setSelected(r.member)
      setOffices(r.offices)
      setCanManageProtected(r.can_manage_protected)
    } catch (e) {
      setError(String(e))
    }
  }

  async function toggle(office: AdminOffice) {
    if (!selected) return
    setBusy(office.id)
    setNotice('')
    try {
      await apiSetOffice(selected.id, office.id, !office.active)
      await open(selected.id)
      setNotice(`${office.active ? 'Detached' : 'Granted'} ${office.name}.`)
    } catch (e) {
      setError(String(e).includes('403')
        ? 'Only a superuser can change that office.'
        : String(e))
    } finally {
      setBusy(null)
    }
  }

  if (!ready) return <p>Loading…</p>
  if (!user) return <p className="error">Sign in to manage members.</p>

  return (
    <DashboardShell title="Members & Offices">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">People · Offices</span>
          <h1>Members &amp; offices</h1>
          <p>Find a registered member and grant or detach an office. No new account is ever created here.</p>
        </div>
        <div className="exco-head-actions">
          <span className="exco-chip"><i className="fas fa-users" aria-hidden="true" /> {results.length} shown</span>
        </div>
      </div>

      <div className="exco-page-body">
      <div className="admin-members">
        <div className="glass-card card-reveal">
          <div className="card-body">
            <label>
              Search by name, email or matric number
              <input
                value={query}
                placeholder="e.g. CPE/21/009 or name@example.com"
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && search(query)}
              />
            </label>
            <button className="btn btn-primary btn-sm mt-sm" onClick={() => search(query)}>
              Search
            </button>
            {error && <p className="error">{error}</p>}

            <ul className="admin-member-list">
              {results.map((m) => (
                <li key={m.id}>
                  <button
                    className={selected?.id === m.id ? 'active' : ''}
                    onClick={() => open(m.id)}
                  >
                    <strong>{m.full_name || m.email}</strong>
                    <span>{m.matric_number || '—'} · {m.department || 'No department'}</span>
                    {m.is_exco && <em className="badge badge-general">Exco</em>}
                  </button>
                </li>
              ))}
              {!results.length && <li className="muted">No members match that search.</li>}
            </ul>
          </div>
        </div>

        {selected && (
          <div className="glass-card card-reveal">
            <div className="card-body">
              <h3 className="card-title">
                {selected.full_name || selected.email}
                {selected.is_exco && <span className="badge badge-general" style={{ marginLeft: 8 }}>Exco</span>}
              </h3>
              <p className="card-desc">
                {selected.email} · {selected.matric_number || 'no matric'} ·{' '}
                {selected.department || 'no department'} · Level {selected.level || '—'}
              </p>
              <p className="card-desc" style={{ fontStyle: 'italic' }}>
                Granting an office marks this existing member as an executive. Detaching the last
                office returns the account to student.
              </p>

              <ul className="admin-office-list">
                {offices.map((o) => (
                  <li key={o.id} className={o.active ? 'on' : ''}>
                    <div>
                      <strong>{o.name}</strong>
                      {o.is_protected && <span className="badge badge-sale" style={{ marginLeft: 6 }}>protected</span>}
                    </div>
                    <button
                      className={`btn btn-sm ${o.active ? 'btn-secondary' : 'btn-primary'}`}
                      disabled={busy === o.id || (o.is_protected && !canManageProtected)}
                      title={o.is_protected && !canManageProtected
                        ? 'Only a superuser can change this office'
                        : undefined}
                      onClick={() => toggle(o)}
                    >
                      {busy === o.id ? 'Saving…' : o.active ? 'Detach' : 'Grant'}
                    </button>
                  </li>
                ))}
              </ul>
              {notice && <p className="subscription-note">{notice}</p>}
            </div>
          </div>
        )}
      </div>
      </div>
    </DashboardShell>
  )
}
