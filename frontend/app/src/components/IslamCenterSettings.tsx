import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useCachedData } from '../lib/cache'
import { apiIslam, savedPosition } from '../lib/islam'

/**
 * Member-dashboard Islam Center widget: real progress from the learning
 * APIs (completed units, XP, level, streak, certificates), replacing the
 * old hardcoded 0/100 placeholder.
 */
export default function IslamCenterSettings() {
  const { user } = useAuth()
  const progress = useCachedData('islam:progress:me', () => apiIslam.progress())
  const modules = useCachedData('islam:modules', () => apiIslam.modules())
  const [resume] = useState(() => savedPosition())

  useEffect(() => {
    // Keep the widget fresh when returning to the dashboard.
  }, [user])

  if (!user) {
    return (
      <div className="glass-card card-reveal">
        <div className="card-body">
          <h3 className="card-title"><i className="fas fa-mosque" aria-hidden="true" /> Islam Center</h3>
          <p className="card-desc">
            Sign in to track your lessons, XP, streak and certificates.{' '}
            <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    )
  }

  const totalUnits = (modules.data?.results ?? []).reduce(
    (sum, m) => sum + (m.unit_count ?? 0), 0)
  const completed = progress.data?.completed_units?.length ?? 0
  const xp = progress.data?.xp ?? 0
  const level = progress.data?.level ?? 1
  const streak = progress.data?.streak ?? 0
  const pct = totalUnits > 0 ? Math.min(100, Math.round((completed / totalUnits) * 100)) : 0
  const certificate = progress.data?.certificates?.[0]
  const loading = progress.loading || modules.loading

  return (
    <div className="glass-card card-reveal">
      <div className="card-body">
        <h3 className="card-title"><i className="fas fa-mosque" aria-hidden="true" /> Islam Center</h3>

        {loading && !progress.data ? (
          <p className="card-desc">Loading your progress…</p>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <strong style={{ fontSize: 15 }}>
                {completed}/{totalUnits > 0 ? totalUnits : '—'} units
              </strong>
              <span className="muted" style={{ fontSize: 13 }}>{pct}%</span>
            </div>
            <div
              role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
              style={{ height: 8, borderRadius: 999, background: 'rgba(15,61,46,.12)', overflow: 'hidden', margin: '8px 0 14px' }}
            >
              <div style={{
                width: `${pct}%`, height: '100%', borderRadius: 999,
                background: 'linear-gradient(90deg,#2d7d5a,#0f3d2e)', transition: 'width .5s ease',
              }} />
            </div>

            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13.5, marginBottom: 12 }}>
              <span>Level <strong>{level}</strong></span>
              <span><strong>{xp.toLocaleString()}</strong> XP</span>
              <span><strong>{streak}</strong>-day streak</span>
            </div>

            {certificate && (
              <p className="card-desc" style={{ marginBottom: 10 }}>
                Certificate <strong>{certificate.number}</strong> · {certificate.status}
                {certificate.module ? ` · ${certificate.module}` : ''}
              </p>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {resume && (
                <Link to={`/islam/quran/${resume.surah}?ayah=${resume.ayah}`} className="btn btn-primary btn-sm">
                  Continue reading
                </Link>
              )}
              <Link to="/islam/learn" className="btn btn-secondary btn-sm">Learning paths</Link>
              <Link to="/islam" className="btn btn-secondary btn-sm">Enter the Center</Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
