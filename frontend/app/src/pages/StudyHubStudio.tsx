import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import EmptyState from '../components/EmptyState'
import { useExcoProfile } from '../lib/excoProfile'
import { useAuth } from '../lib/auth'
import { useCachedData, userCacheKey } from '../lib/cache'
import {
  IslamAdminOverview, IslamLearner, apiAdminIslamLearners, apiAdminIslamOverview,
} from '../lib/exco'
import {
  LEVEL_IMAGE, LEVEL_META, LEVEL_MODULES, PASS_MARK,
} from './islam/studyHubContent'
import { assetUrl } from './islam/storyLoader'

const LEVELS = [1, 2, 3, 4, 5, 6] as const

const LEVEL_TOTAL_MODULES = LEVELS.reduce(
  (sum, lvl) => sum + (LEVEL_MODULES[lvl]?.length ?? 0), 0)

function initials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((word) => word[0]).join('').toUpperCase() || '?'
}

export default function StudyHubStudio() {
  const { user } = useAuth()
  const email = user?.email || null
  const profile = useExcoProfile()
  const canManage = Boolean(
    profile?.can_manage_islam || profile?.is_superuser || profile?.is_staff)

  const overviewKey = userCacheKey(email, 'islam-overview')
  const {
    data: overview, error: overviewError, loading: overviewLoading, refetch: refetchOverview,
  } = useCachedData<IslamAdminOverview>(overviewKey, () => apiAdminIslamOverview())

  const [learnerQuery, setLearnerQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [levelFilter, setLevelFilter] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(learnerQuery.trim()), 280)
    return () => window.clearTimeout(timer)
  }, [learnerQuery])

  const learnersKey = userCacheKey(email, `islam-learners:${debouncedQuery || 'all'}`)
  const {
    data: learnersPayload, error: learnersError, loading: learnersLoading, refetch: refetchLearners,
  } = useCachedData<{ results: IslamLearner[] }>(
    learnersKey,
    () => apiAdminIslamLearners(debouncedQuery),
    { freshMs: 30 * 1000 },
  )

  const allLearners = learnersPayload?.results ?? []
  const learners = useMemo(() => {
    if (!levelFilter) return allLearners
    return allLearners.filter((learner) => String(learner.level) === levelFilter)
  }, [allLearners, levelFilter])

  const levelCards = useMemo(() => {
    const modules = overview?.modules ?? []
    return LEVELS.map((level) => {
      const meta = LEVEL_META[level]
      const image = assetUrl(LEVEL_IMAGE[level])
      const contentModules = LEVEL_MODULES[level] ?? []
      const slugs = new Set(contentModules.map((m) => m.slug))
      const matched = modules.filter((m) => slugs.has(m.slug))
      const publishedModules = matched.filter((m) => m.enabled).length
      const liveUnits = matched.reduce((sum, m) => sum + (m.published_units || 0), 0)
      const totalUnits = matched.reduce((sum, m) => sum + (m.unit_count || 0), 0)
      const exams = matched.reduce((sum, m) => sum + (m.quiz_count || 0), 0)
      const lessons = contentModules.filter((m) => !/exam/i.test(m.title)).length
      return {
        level, meta, image, contentModules, matched,
        publishedModules, liveUnits, totalUnits, exams, lessons,
      }
    })
  }, [overview])

  const forbidden = Boolean(
    (profile && !canManage)
    || overviewError.includes('403')
    || overviewError.toLowerCase().includes('permission'),
  )

  const counts = overview?.counts

  if (forbidden) {
    return (
      <DashboardShell title="Study Hub studio">
        <div className="exco-panel sh-studio-forbidden">
          <span className="sh-studio-forbidden-icon" aria-hidden="true">
            <i className="fas fa-lock" />
          </span>
          <h2>Islam Center access is restricted</h2>
          <p>
            The Study Hub studio is available to staff and members with the Islam Center
            management permission. Ask an administrator if you need access.
          </p>
          <div className="exco-head-actions">
            <Link to="/exco" className="exco-btn primary small">Back to overview</Link>
            <Link to="/islam/studyhub" className="exco-btn ghost small">Open Study Hub</Link>
          </div>
        </div>
      </DashboardShell>
    )
  }

  if (overviewLoading && !overview && !overviewError) {
    return (
      <DashboardShell title="Study Hub studio">
        <PageLoading label="Loading the Study Hub overview…" />
      </DashboardShell>
    )
  }

  return (
    <DashboardShell title="Study Hub studio">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Islam Center · Study Hub studio</span>
          <h1>Study Hub levels &amp; learners</h1>
          <p>
            Six structured levels, from Foundations to History &amp; Civilization — with
            lesson coverage from the live content library, level exams, and learner progress
            in one workspace.
          </p>
        </div>
        <div className="exco-head-actions">
          <Link to="/islam-studio" className="exco-btn ghost small">
            <i className="fas fa-layer-group" aria-hidden="true" /> Content editor
          </Link>
          <Link to="/islam-studio?tab=certificates" className="exco-btn ghost small">
            <i className="fas fa-certificate" aria-hidden="true" /> Certificates
          </Link>
          <a href="/islam/studyhub" target="_blank" rel="noreferrer" className="exco-btn primary">
            <i className="fas fa-graduation-cap" aria-hidden="true" /> Open learner view
            <i className="fas fa-arrow-up-right-from-square sh-studio-ext" aria-hidden="true" />
          </a>
        </div>
      </div>

      {overviewError && !overview && (
        <p className="exco-alert" role="alert">
          {overviewError}{' '}
          <button type="button" className="exco-inline-link" onClick={() => void refetchOverview()}>
            Try again
          </button>
        </p>
      )}

      <div className="exco-stat-row">
        <article>
          <span>Levels</span>
          <strong>{LEVELS.length}</strong>
          <small>{LEVEL_TOTAL_MODULES} modules in the Hub map</small>
        </article>
        <article>
          <span>Content library</span>
          <strong>{counts ? counts.published_units : '—'}</strong>
          <small>{counts ? `of ${counts.units} lessons published` : 'Published lessons'}</small>
        </article>
        <article>
          <span>Learners</span>
          <strong>{counts ? counts.learners : '—'}</strong>
          <small>{counts ? `${counts.enrollments} path enrolments` : 'Active learners'}</small>
        </article>
        <article className="accent">
          <span>Certificates</span>
          <strong>{counts ? counts.certificates_pending : '—'}</strong>
          <small>pending review</small>
        </article>
      </div>

      <section className="exco-panel" aria-labelledby="sh-studio-levels-title">
        <div className="exco-panel-head">
          <div>
            <h2 id="sh-studio-levels-title">The six levels</h2>
            <p>
              Each level carries its own cover art, themes, 34 lessons and a final 20-question
              exam. Coverage below is matched against the live module library.
            </p>
          </div>
          <Link to="/islam-studio" className="exco-btn ghost small">
            <i className="fas fa-pen-to-square" aria-hidden="true" /> Edit modules
          </Link>
        </div>

        <div className="sh-studio-grid">
          {levelCards.map(({ level, meta, image, lessons, matched, publishedModules, liveUnits, exams }) => (
            <article
              key={level}
              className="sh-studio-card"
              style={{
                ['--lvl-accent' as string]: meta.accent,
                ['--lvl-soft' as string]: meta.soft,
              }}
            >
              <div className="sh-studio-cover">
                <img src={image} alt={`Level ${level}: ${meta.name}`} loading="lazy" />
                <span className="sh-studio-cover-shade" aria-hidden="true" />
                <span className="sh-studio-level-tag">Level {level}</span>
                <div className="sh-studio-cover-title">
                  <strong>{meta.name}</strong>
                  <span dir="rtl" lang="ar">{meta.ar}</span>
                </div>
              </div>
              <div className="sh-studio-card-body">
                <p className="sh-studio-blurb">{meta.blurb}</p>
                <div className="sh-studio-themes">
                  {meta.themes.map((theme) => (
                    <span key={theme} className="exco-chip">{theme}</span>
                  ))}
                </div>
                <dl className="sh-studio-metrics">
                  <div>
                    <dt>Lessons</dt>
                    <dd>{lessons}</dd>
                  </div>
                  <div>
                    <dt title="Live modules">Modules</dt>
                    <dd>
                      {matched.length
                        ? `${publishedModules}/${matched.length}`
                        : `${lessons}`}
                    </dd>
                  </div>
                  <div>
                    <dt title="Published units">Published</dt>
                    <dd>{matched.length ? liveUnits : '—'}</dd>
                  </div>
                  <div>
                    <dt>Quizzes</dt>
                    <dd>{matched.length ? exams : '—'}</dd>
                  </div>
                </dl>
                <div className="sh-studio-card-foot">
                  <a href="/islam/studyhub" target="_blank" rel="noreferrer"
                     className="exco-btn ghost small">
                    <i className="fas fa-graduation-cap" aria-hidden="true" /> Learner view
                  </a>
                  <Link to="/islam-studio" className="exco-btn ghost small">
                    <i className="fas fa-layer-group" aria-hidden="true" /> Content
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="sh-studio-two">
        <section className="exco-panel sh-studio-learners" aria-labelledby="sh-studio-learners-title">
          <div className="exco-panel-head">
            <div>
              <h2 id="sh-studio-learners-title">Learner progress</h2>
              <p>
                Search by name, email or matric number, and filter by the level a learner is
                currently on.
              </p>
            </div>
            <button type="button" className="exco-btn ghost small" onClick={() => void refetchLearners()}>
              <i className="fas fa-rotate" aria-hidden="true" /> Refresh
            </button>
          </div>

          <div className="sh-studio-filters">
            <div className="task-search">
              <i className="fas fa-magnifying-glass" aria-hidden="true" />
              <input
                value={learnerQuery}
                onChange={(e) => setLearnerQuery(e.target.value)}
                placeholder="Search learners by name, email or matric number"
                aria-label="Search learners"
              />
              {learnerQuery && (
                <button type="button" className="msg-search-clear" aria-label="Clear search"
                        onClick={() => setLearnerQuery('')}>
                  <i className="fas fa-xmark" aria-hidden="true" />
                </button>
              )}
            </div>
            <select value={levelFilter} aria-label="Filter learners by level"
                    onChange={(e) => setLevelFilter(e.target.value)}>
              <option value="">All levels</option>
              {LEVELS.map((lvl) => (
                <option key={lvl} value={String(lvl)}>Level {lvl} · {LEVEL_META[lvl].name}</option>
              ))}
            </select>
            <span className="exco-muted small">
              {learnersLoading ? 'Searching…' : `${learners.length} learner${learners.length === 1 ? '' : 's'}`}
            </span>
          </div>

          {learnersError && !learnersPayload && (
            <p className="exco-alert" role="alert">{learnersError}</p>
          )}

          {learnersLoading && !learnersPayload ? (
            <PageLoading label="Loading learners…" />
          ) : !learners.length ? (
            <EmptyState
              icon="🎓"
              title={debouncedQuery || levelFilter ? 'No learners match these filters' : 'No Study Hub learners yet'}
              message={debouncedQuery || levelFilter
                ? 'Try a different search or clear the level filter.'
                : 'When members begin lessons or enrol on a path, their progress will appear here.'}
            >
              {(debouncedQuery || levelFilter) && (
                <button type="button" className="exco-btn ghost small"
                        onClick={() => { setLearnerQuery(''); setLevelFilter('') }}>
                  Clear filters
                </button>
              )}
            </EmptyState>
          ) : (
            <div className="exco-table-wrap sh-studio-table">
              <table className="exco-table">
                <thead>
                  <tr>
                    <th>Learner</th>
                    <th>Level</th>
                    <th>XP</th>
                    <th>Lessons</th>
                    <th>Streak</th>
                    <th>Certificates</th>
                  </tr>
                </thead>
                <tbody>
                  {learners.map((learner) => (
                    <tr key={learner.id}>
                      <td>
                        <div className="sh-studio-learner">
                          <span className="exco-avatar" aria-hidden="true">{initials(learner.name)}</span>
                          <span>
                            <strong>{learner.name}</strong>
                            <small>{learner.email}{learner.matric_number ? ` · ${learner.matric_number}` : ''}</small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="exco-status sh-studio-level-pill">
                          Level {learner.level || 1}
                        </span>
                        <small>{LEVEL_META[learner.level]?.name || LEVEL_META[1].name}</small>
                      </td>
                      <td className="num">{Number(learner.xp || 0).toLocaleString()}</td>
                      <td>
                        <strong>{learner.completed} completed</strong>
                        <small>{learner.started} started</small>
                      </td>
                      <td className="num">
                        {learner.streak > 0 ? `🔥 ${learner.streak}d` : '—'}
                      </td>
                      <td>
                        <strong>{learner.certificates}</strong>
                        {learner.certificates_pending > 0 && (
                          <small>{learner.certificates_pending} pending</small>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="exco-panel sh-studio-exams" aria-labelledby="sh-studio-exams-title">
          <div className="exco-panel-head">
            <div>
              <h2 id="sh-studio-exams-title">Level exams &amp; certificates</h2>
              <p>How learners advance and earn their Study Hub certificate.</p>
            </div>
          </div>

          <ul className="sh-studio-exam-list">
            <li>
              <span className="sh-studio-exam-icon"><i className="fas fa-list-check" aria-hidden="true" /></span>
              <div>
                <strong>20 questions per level exam</strong>
                <p>Each level closes with a timed bank of 20 questions drawn from its lessons.</p>
              </div>
            </li>
            <li>
              <span className="sh-studio-exam-icon gold"><i className="fas fa-medal" aria-hidden="true" /></span>
              <div>
                <strong>Pass mark {Math.max(80, PASS_MARK)}% (16/20)</strong>
                <p>
                  Level exams require at least 16 of 20 correct; everyday practice checks pass
                  at {PASS_MARK}%.
                </p>
              </div>
            </li>
            <li>
              <span className="sh-studio-exam-icon green"><i className="fas fa-certificate" aria-hidden="true" /></span>
              <div>
                <strong>Certificate on pass</strong>
                <p>
                  Passing a level exam awards a signed certificate. Pending awards wait in the
                  certificate review queue for dual sign-off.
                </p>
              </div>
            </li>
          </ul>

          <div className="sh-studio-exam-actions">
            <Link to="/islam-studio?tab=certificates" className="exco-btn primary small">
              <i className="fas fa-stamp" aria-hidden="true" /> Review certificates
            </Link>
            <Link to="/islam-studio" className="exco-btn ghost small">
              <i className="fas fa-pen-to-square" aria-hidden="true" /> Manage exams
            </Link>
            <a href="/islam/studyhub" target="_blank" rel="noreferrer" className="exco-btn ghost small">
              <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /> Learner flow
            </a>
          </div>

          <p className="sh-studio-exam-foot exco-muted small">
            Learners take exams at <code>/islam/studyhub</code>; results and certificates sync
            back to this studio automatically.
          </p>
        </aside>
      </div>
    </DashboardShell>
  )
}
