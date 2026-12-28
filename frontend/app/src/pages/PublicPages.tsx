import { FormEvent, SyntheticEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import {
  AboutInfo, ArticleItem, Developer, apiAbout, apiArticles, apiDevelopers,
  apiContributors, apiExecutives, apiGallery, apiLostFound, apiMagazines, apiMosque,
  apiPatrons, apiPrayerTimes, apiQuestions, Contributor, Executive, GalleryItem,
  LostFoundItem, MagazineItem, MosqueInfo, Patron, PrayerDay, QuestionItem,
} from '../lib/api'
import { useCachedData } from '../lib/cache'
import PageLoading from '../components/PageSkeleton'
import EmptyState from '../components/EmptyState'
import { useI18n } from '../lib/i18n'

function useData<T>(key: string, load: () => Promise<T>) {
  // Cache-backed: revisits paint instantly from sessionStorage, then refresh.
  const { data, error } = useCachedData<T>(key, load)
  return { data, error }
}

const Loading = () => <PageLoading label="Loading…" />
const ErrorLine = ({ error }: { error: string }) =>
  error ? <p className="text-danger">{error}</p> : null

export function Patrons() {
  const { data, error } = useData('patrons', apiPatrons)
  return (<>
    <section className="patron-hero">
      <div className="patron-hero-inner">
        <div className="patron-hero-content">
          <span className="patron-eyebrow">🤲 Guidance &amp; Support</span>
          <h1>Our Patrons</h1>
          <p>Esteemed scholars, lecturers, and community leaders who guide, support, and mentor NAMETS.</p>
        </div>
      </div>
    </section>
    <ErrorLine error={error} />
    {!data ? <Loading /> : (
      <div className="patron-container">
        <div className="patron-grid">
          {data.results.map((p: Patron) => (
            <Link key={p.id} to={`/patrons/${p.slug}`} className="patron-card">
              <div className="patron-photo-wrap">
                {p.image
                  ? <img src={p.image} alt={p.name} className="patron-photo" loading="lazy" />
                  : <div className="patron-photo-placeholder"><span>{p.name.charAt(0)}</span></div>}
              </div>
              <div className="patron-body">
                <h3 className="patron-name">{p.name}</h3>
                <div className="patron-designation">{p.designation}</div>
                <p className="patron-bio">{(p.bio || '').split(/\s+/).slice(0, 28).join(' ')}</p>
                <div className="patron-read-more">Read Profile <i className="fas fa-arrow-right"></i></div>
              </div>
            </Link>
          ))}
        </div>
        {!data.results.length && (
          <EmptyState icon="🤲" title="No patron profiles yet"
                      message="Patron profiles will appear here once they are published." />
        )}
      </div>
    )}
  </>)
}

export function PatronDetail() {
  const { slug } = useParams()
  const { data, error } = useData('patrons', apiPatrons)
  const patron = data?.results.find((x: Patron) => x.slug === slug)
  if (!data) return <Loading />
  if (error) return <ErrorLine error={error} />
  if (!patron) {
    return (<>
      <PageHero badge="🤲 Guidance & Support" title="Patron not found" subtitle="This patron profile could not be found." />
      <div className="mt-md"><Link to="/patrons" className="btn btn-secondary">← All Patrons</Link></div>
    </>)
  }
  return (<>
    <section className="patron-hero">
      <div className="patron-hero-inner">
        <div className="patron-hero-content">
          <span className="patron-eyebrow">🤲 Guidance &amp; Support</span>
          <h1>{patron.name}</h1>
          <p>{patron.designation}</p>
        </div>
      </div>
    </section>
    <div className="patron-container">
      <div className="glass-card card-reveal editorial-flow"><div className="card-body">
        {patron.image && (
          <div className="editorial-media">
            <img className="detail-img" src={patron.image} alt={patron.name} />
          </div>
        )}
        <div className="patron-dets">
          {patron.bio.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
        </div>
        <div className="btn-row mt-md">
          <Link to="/patrons" className="btn btn-secondary">← All Patrons</Link>
          <Link to="/about" className="btn btn-secondary">About NAMETS</Link>
        </div>
      </div></div>
    </div>
  </>)
}

export function Executives() {
  const { data, error } = useData('executives', apiExecutives)
  const [year, setYear] = useState<string | null>(() => {
    try { return sessionStorage.getItem('namets:exec-year') } catch { return null }
  })
  const chooseYear = (value: string) => {
    setYear(value)
    try { sessionStorage.setItem('namets:exec-year', value) } catch { /* ignore */ }
  }
  const all = data?.results ?? []
  const years = data?.years?.length
    ? data.years
    : [...new Set(all.map((x: Executive) => x.year).filter(Boolean))]
  const effectiveYear = year ?? (data?.default_year || 'all')
  const items = effectiveYear === 'all' ? all : all.filter((x: Executive) => x.year === effectiveYear)
  return (<>
    <div className="exec-page">
      <div className="exec-head">
        <span className="exec-eyebrow">🏛️ Leadership</span>
        <h1>Executives</h1>
        <p>The brothers and sisters who serve and have served NAMETS — past and present.</p>
      </div>
      <ErrorLine error={error} />
      <div className="exec-filter">
        <span className="exec-filter-label"><i className="fas fa-filter"></i> Filter by Year</span>
        <div className="exec-year-select">
          <select value={effectiveYear} onChange={(e) => chooseYear(e.target.value)} aria-label="Filter executives by year">
            <option value="all">🌍 All Years</option>
            {years.map((y) => <option key={String(y)} value={String(y)}>{String(y)}</option>)}
          </select>
        </div>
        <span className="exec-count-chip"><i className="fas fa-users"></i> {items.length} total</span>
      </div>
      {!data ? <Loading /> : items.length ? (
        <div className="exec-grid">
          {items.map((x: Executive) => (
            <Link key={x.id} to={`/executives/${x.slug || x.id}`} className="exec-card exec-card-link">
              <div className="exec-photo">
                {x.photo
                  ? <img src={x.photo} alt={x.name} loading="lazy" />
                  : <div className="exec-photo-placeholder">
                      <svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
                      </svg>
                    </div>}
              </div>
              <div className="exec-body">
                <h3 className="exec-name">{x.name}</h3>
                <span className="exec-role">{x.role}{x.year ? ` · ${x.year}` : ''}</span>
                {x.contribution_summary && (
                  <p className="exec-desc">{x.contribution_summary.split(/\s+/).slice(0, 14).join(' ')}</p>
                )}
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="exec-empty">
          <span className="icon">🏛️</span>
          <h3>No executives to show</h3>
          <p>{effectiveYear !== 'all' ? `No executives recorded for ${effectiveYear}.` : "Executive records haven't been added yet."}</p>
        </div>
      )}
    </div>
  </>)
}


const EXEC_BIO_DEFAULT = (name: string, role: string) =>
  `${name} serves NAMETS as ${role}. Like every executive here, they give their time and skills in service of the association and its members — a role carried out with sincerity, teamwork and dedication to the well-being of Muslim students.`
const EXEC_MANIFESTO_DEFAULT =
  'No manifesto has been published for this executive yet. When campaign promises or an agenda are available, they will be published here for the benefit of members.'
const EXEC_CONTRIBUTIONS_DEFAULT =
  'This executive\'s contributions will be published here as they are recorded. Every office holder contributes to the lectures, programmes and services that keep NAMETS running throughout the year.'
const DEV_BIO_DEFAULT = (name: string, role: string) =>
  `${name} is one of the dedicated developers who contributed to the well-being of NAMETS online — designing, building and maintaining this website and member dashboard so students can learn, register and stay connected with ease. Their work is part of serving the community through technology.`

export function ExecutiveDetail() {
  const { slug } = useParams()
  const { data, error } = useData('executives', apiExecutives)
  const ex = data?.results.find((x: Executive) => (x.slug || String(x.id)) === slug || String(x.id) === slug)
  if (!data) return <Loading />
  if (error) return (<>
    <PageHero badge="🏛️ Leadership" title="Executive" subtitle="This profile could not be loaded." />
    <ErrorLine error={error} />
    <div className="mt-md"><Link to="/executives" className="btn btn-secondary">← All Executives</Link></div>
  </>)
  if (!ex) return (<>
    <PageHero badge="🏛️ Leadership" title="Executive not found" subtitle="This executive profile could not be found." />
    <EmptyState icon="🏛️" title="Executive not found" message="The profile you are looking for may have been removed.">
      <Link to="/executives" className="btn btn-primary btn-sm">← All Executives</Link>
    </EmptyState>
  </>)
  const first = ex.name.split(/\s+/)[0]
  return (<>
    <div className="person-detail-page exec-detail-page">
      <Link to="/executives" className="back-link"><i className="fas fa-arrow-left"></i> Back to Executives</Link>

      <section className="exec-profile card-reveal">
        <div className="exec-profile-media">
          <div className="exec-profile-frame">
            {ex.photo
              ? <img src={ex.photo} alt={ex.name} />
              : <span className="person-photo-initials">{ex.name.charAt(0)}</span>}
          </div>
          <span className="exec-profile-caption">
            <i className="fas fa-camera-retro" aria-hidden="true" /> Official portrait
          </span>
        </div>
        <div className="exec-profile-body">
          <span className="exec-profile-eyebrow">Leadership · {ex.year || 'NAMETS'}</span>
          <h1>{ex.name}</h1>
          <p className="exec-profile-role">{ex.role}</p>
          {ex.contribution_summary && <p className="exec-profile-summary">{ex.contribution_summary}</p>}
          <div className="exec-profile-pills">
            <span className="badge badge-general">{ex.role}</span>
            {ex.year && <span className="badge badge-general">{ex.year}</span>}
          </div>
          <div className="btn-row" style={{ marginTop: 18 }}>
            <Link to="/executives" className="btn btn-secondary btn-sm">← All Executives</Link>
            <Link to="/about" className="btn btn-secondary btn-sm">About NAMETS</Link>
          </div>
        </div>
      </section>

      <section className="glass-card card-reveal"><div className="card-body person-section">
        <h2>About {first}</h2>
        <Paras text={ex.bio?.trim() ? ex.bio : EXEC_BIO_DEFAULT(ex.name, ex.role)} />
      </div></section>

      <section className="glass-card card-reveal"><div className="card-body person-section">
        <h2>Manifesto</h2>
        <Paras text={ex.manifesto?.trim() ? ex.manifesto : EXEC_MANIFESTO_DEFAULT} />
      </div></section>

      <section className="glass-card card-reveal"><div className="card-body person-section">
        <h2>Contributions</h2>
        <Paras text={ex.contributions?.trim() ? ex.contributions : (ex.contribution_summary?.trim() ? ex.contribution_summary : EXEC_CONTRIBUTIONS_DEFAULT)} />
      </div></section>
    </div>
  </>)
}

export function Developers() {
  const { data, error } = useData('developers', apiDevelopers)
  return (<>
    <PageHero badge="Tech Team" title="Developers" subtitle="The people who build and maintain the NAMETS platform." />
    <ErrorLine error={error} />
    {!data ? <Loading /> : (
      <div className="card-grid-2">
        {data.results.map((d: Developer) => (
          <div key={d.id} className="glass-card hover-lift card-reveal dev-person-card">
            <Link to={`/developers/${d.slug || d.id}`} className="dev-person-photo" aria-label={`View ${d.name}`}>
              {d.photo
                ? <img src={d.photo} alt={d.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                : <span className="person-photo-initials">{d.name.charAt(0)}</span>}
            </Link>
            <div className="card-body">
              <h3 className="card-title"><Link to={`/developers/${d.slug || d.id}`}>{d.name}</Link></h3>
              <span className="card-meta">{d.role}</span>
              <p className="card-desc">{d.bio || 'Dedicated developer behind the NAMETS platform.'}</p>
              <div className="card-footer">
                <Link to={`/developers/${d.slug || d.id}`} className="btn btn-primary btn-sm">View Profile</Link>
                {d.github_link && <a className="btn btn-secondary btn-sm" href={d.github_link} target="_blank" rel="noreferrer"><i className="fab fa-github"></i> GitHub</a>}
                {d.linkedin_link && <a className="btn btn-secondary btn-sm" href={d.linkedin_link} target="_blank" rel="noreferrer"><i className="fab fa-linkedin"></i> LinkedIn</a>}
              </div>
            </div>
          </div>
        ))}
        {!data.results.length && (
          <EmptyState icon="💻" title="Developer credits not yet added"
                      message="The team behind the NAMETS platform will be credited here soon." />
        )}
      </div>
    )}
    <ContributorsSection />
  </>)
}


export function DeveloperDetail() {
  const { slug } = useParams()
  const { data, error } = useData('developers', apiDevelopers)
  const dev = data?.results.find((d: Developer) => (d.slug || String(d.id)) === slug || String(d.id) === slug)
  if (!data) return <Loading />
  if (error) return (<>
    <PageHero badge="Tech Team" title="Developer" subtitle="This profile could not be loaded." />
    <ErrorLine error={error} />
    <div className="mt-md"><Link to="/developers" className="btn btn-secondary">← All Developers</Link></div>
  </>)
  if (!dev) return (<>
    <PageHero badge="Tech Team" title="Developer not found" subtitle="This developer profile could not be found." />
    <EmptyState icon="💻" title="Developer not found" message="The profile you are looking for may have been removed.">
      <Link to="/developers" className="btn btn-primary btn-sm">← All Developers</Link>
    </EmptyState>
  </>)
  return (<>
    <div className="person-detail-page">
      <Link to="/developers" className="back-link"><i className="fas fa-arrow-left"></i> Back to Developers</Link>
      <section className="person-hero card-reveal">
        <div className="person-photo">
          {dev.photo
            ? <img src={dev.photo} alt={dev.name} onError={(e) => { e.currentTarget.style.display = 'none' }} />
            : <span className="person-photo-initials">{dev.name.charAt(0)}</span>}
        </div>
        <div className="person-hero-body">
          <span className="badge badge-general">{dev.role}</span>
          <h1>{dev.name}</h1>
          <div className="btn-row" style={{ marginTop: 12 }}>
            {dev.github_link && <a className="btn btn-secondary btn-sm" href={dev.github_link} target="_blank" rel="noreferrer"><i className="fab fa-github"></i> GitHub</a>}
            {dev.linkedin_link && <a className="btn btn-secondary btn-sm" href={dev.linkedin_link} target="_blank" rel="noreferrer"><i className="fab fa-linkedin-in"></i> LinkedIn</a>}
            <Link to="/developers" className="btn btn-secondary btn-sm">← All Developers</Link>
          </div>
        </div>
      </section>
      <section className="glass-card card-reveal"><div className="card-body person-section">
        <h2>About</h2>
        <Paras text={dev.bio?.trim() ? dev.bio : DEV_BIO_DEFAULT(dev.name, dev.role)} />
      </div></section>
      <ContributorsSection />
    </div>
  </>)
}

export function ContributorsSection() {
  const { data } = useData('contributors', apiContributors)
  const items = data?.results ?? []
  if (!data) return null
  return (<>
    <div className="about-section-heading" style={{ marginTop: 34 }}>
      <div className="label"><span className="emoji">🤝</span> Website Contributors</div>
      <p className="sub">The brothers and sisters who helped test, refine and support this platform.</p>
    </div>
    {!items.length ? (
      <EmptyState icon="🤝" title="No contributors listed yet"
                  message="Contributors to the website will be credited here. Jazakumullah khairan to everyone who helps." />
    ) : (
      <div className="card-grid-2">
        {items.map((c: Contributor) => (
          <div key={c.id} className="glass-card hover-lift card-reveal dev-person-card">
            <div className="dev-person-photo">
              {c.photo
                ? <img src={c.photo} alt={c.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                : <span className="person-photo-initials">{c.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>}
            </div>
            <div className="card-body">
              <h3 className="card-title">{c.name}</h3>
              <span className="card-meta">{c.role}</span>
              <p className="card-desc">{c.contribution || c.bio}</p>
              <div className="card-footer">
                {c.github_link && <a className="btn btn-secondary btn-sm" href={c.github_link} target="_blank" rel="noreferrer"><i className="fab fa-github"></i> GitHub</a>}
                {c.linkedin_link && <a className="btn btn-secondary btn-sm" href={c.linkedin_link} target="_blank" rel="noreferrer"><i className="fab fa-linkedin-in"></i> LinkedIn</a>}
              </div>
            </div>
          </div>
        ))}
      </div>
    )}
  </>)
}

function Paras({ text }: { text: string }) {
  const parts = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
  return <>{parts.length > 1
    ? parts.map((p, i) => <p key={i}>{p}</p>)
    : <p>{text}</p>}</>
}

function SubscribePanel() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [prefs, setPrefs] = useState({ notify_announcements: true, notify_events: true, notify_prayer_changes: false })
  const [message, setMessage] = useState('')

  function cookie(name: string): string {
    const m = document.cookie.match(new RegExp('(^|; )' + name + '=([^;]*)'))
    return m ? decodeURIComponent(m[2]) : ''
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const body = new URLSearchParams({
      email,
      notify_announcements: String(prefs.notify_announcements),
      notify_events: String(prefs.notify_events),
      notify_prayer_changes: String(prefs.notify_prayer_changes),
    })
    const res = await fetch('/communications/subscribe/', {
      method: 'POST',
      headers: { 'X-CSRFToken': cookie('csrftoken') },
      body,
      redirect: 'manual',
    })
    setMessage(res.status === 429
      ? 'Too many attempts. Please wait a few minutes and try again.'
      : 'Thanks! Check your inbox to confirm your subscription.')
    setEmail('')
  }

  return (
    <section className="about-subscribe" aria-labelledby="about-subscribe-title">
      <div className="about-subscribe-card">
        <div className="about-subscribe-head">
          <span className="about-subscribe-icon" aria-hidden="true"><i className="far fa-bell" /></span>
          <div>
            <h2 id="about-subscribe-title">{t('Stay Updated')}</h2>
            <p>{t('Subscribe to receive notifications about announcements, events, and prayer time changes.')}</p>
          </div>
        </div>
        <form onSubmit={submit} className="about-subscribe-form" id="aboutSubscribeForm">
          <div className="about-subscribe-row">
            <label className="about-subscribe-field">
              <span className="about-subscribe-label">{t('Your email address')}</span>
              <input type="email" name="email" placeholder={t('Your email address')} required
                     value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </label>
            <button type="submit" className="btn btn-primary about-subscribe-btn">{t('Subscribe')}</button>
          </div>
          <fieldset className="about-subscribe-prefs">
            <legend>{t('Notify me about')}</legend>
            <div className="about-subscribe-chips">
              <label className="about-subscribe-chip">
                <input type="checkbox" checked={prefs.notify_announcements}
                       onChange={(e) => setPrefs({ ...prefs, notify_announcements: e.target.checked })} />
                <span>{t('Announcements')}</span>
              </label>
              <label className="about-subscribe-chip">
                <input type="checkbox" checked={prefs.notify_events}
                       onChange={(e) => setPrefs({ ...prefs, notify_events: e.target.checked })} />
                <span>{t('Events')}</span>
              </label>
              <label className="about-subscribe-chip">
                <input type="checkbox" checked={prefs.notify_prayer_changes}
                       onChange={(e) => setPrefs({ ...prefs, notify_prayer_changes: e.target.checked })} />
                <span>{t('Prayer time changes')}</span>
              </label>
            </div>
          </fieldset>
        </form>
        {message && <p className="about-subscribe-message" role="status">{message}</p>}
        <p className="about-subscribe-note">
          {t('We respect your privacy.')} <Link to="/unsubscribe"><b>{t('Unsubscribe')}</b></Link> {t('at any time.')}
        </p>
      </div>
    </section>
  )
}

export function About() {
  const { data, error } = useData('about', apiAbout)
  const a = data as AboutInfo | null
  return (<>
    <section className="about-hero">
      <div className="about-hero-inner">
        <span className="about-hero-eyebrow">🕌 Our Story</span>
        <h1>About <span className="accent">NAMETS</span></h1>
        <p>
          The university-based Islamic student association fostering community,
          knowledge, and faith on the campus of Ahmadu Bello University, Zaria.
        </p>
      </div>
    </section>
    <ErrorLine error={error} />
    {!a ? <Loading /> : (
      <><section className="mvh-section">
        <div className="mvh-grid-top">
          {a.mission_statement && (
            <div className="mvh-card mission">
              <div className="mvh-icon">🎯</div>
              <div className="mvh-label">Mission</div>
              <h2>Our Purpose</h2>
              <div className="mvh-body"><Paras text={a.mission_statement} /></div>
            </div>
          )}
          {a.vision_statement && (
            <div className="mvh-card vision">
              <div className="mvh-icon">🌅</div>
              <div className="mvh-label">Vision</div>
              <h2>Where We&apos;re Going</h2>
              <div className="mvh-body"><Paras text={a.vision_statement} /></div>
            </div>
          )}
        </div>
        {a.history && (
          <div className="mvh-history-row">
            <div className="mvh-card history">
              <div className="mvh-icon">📜</div>
              <div className="mvh-label">History</div>
              <h2>Our Journey</h2>
              <div className="mvh-body"><Paras text={a.history} /></div>
              {a.established_year && (
                <div className="mvh-established">
                  <i className="fas fa-calendar-alt"></i>
                  Established: <strong>{a.established_year}</strong>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="about-section-heading">
        <div className="label"><span className="emoji">👨‍💻</span> Meet the Developers</div>
        <p className="sub">The brothers behind NAMETS' digital home — architects of the platform you're using right now.</p>
      </div>
      <div className="dev-wrap">
        <div className="dev-grid">
          {(a.developers ?? []).map((dev) => (
            <div key={dev.id} className="dev-card">
              <div className="dev-avatar">
                {dev.photo
                  ? <img src={dev.photo} alt={dev.name} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', objectPosition: 'top center' }} />
                  : dev.name.charAt(0).toUpperCase()}
              </div>
              <div className="dev-name">{dev.name}</div>
              <div className="dev-role">{dev.role}</div>
              {dev.bio && <div className="dev-bio">{dev.bio.split(/\s+/).slice(0, 18).join(' ')}</div>}
              <div className="dev-social">
                {dev.github_link && <a href={dev.github_link} target="_blank" rel="noopener" title="GitHub"><i className="fab fa-github"></i></a>}
                {dev.linkedin_link && <a href={dev.linkedin_link} target="_blank" rel="noopener" title="LinkedIn"><i className="fab fa-linkedin-in"></i></a>}
                {!dev.github_link && !dev.linkedin_link && <span style={{ fontSize: '0.75rem', color: '#8a9b95' }}>NAMETS · ABU Zaria</span>}
              </div>
            </div>
          ))}
          {!(a.developers ?? []).length && (
            <p style={{ textAlign: 'center', color: '#8a9b95', padding: '2rem' }}>Developer credits not yet added.</p>
          )}
        </div>
      </div>

      {!!a.documents?.length && (
        <>
          <div className="about-section-heading">
            <div className="label"><span className="emoji">📄</span> Official Documents</div>
            <p className="sub">Constitution, bylaws, reports, and other official NAMETS publications.</p>
          </div>
          <div className="docs-wrap">
            <div className="docs-grid">
              {a.documents.map((doc) => (
                <div key={doc.id} className="doc-card">
                  <div className="doc-icon">📄</div>
                  <div className="doc-title">{doc.title}</div>
                  {doc.description && <div className="doc-desc">{doc.description}</div>}
                  {doc.file && (
                    <a href={doc.file} className="doc-download" download target="_blank" rel="noopener">
                      <i className="fas fa-download"></i> Download
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="about-section-heading">
        <div className="label"><span className="emoji">📖</span> Publications &amp; Media</div>
        <p className="sub">Read our magazine, articles, and interviews — stories of faith, scholarship, and community.</p>
      </div>
      <div className="pub-wrap">
        <div className="pub-grid">
          <Link to="/magazines" className="pub-card magazine">
            <span className="pub-eyebrow">📘 Annual Publication</span>
            <h3 className="pub-title">Al‑Irshad Magazine</h3>
            <p className="pub-desc">
              NAMETS' flagship magazine — thought pieces, campus stories, interviews,
              Islamic reflections, and a snapshot of the year gone by.
            </p>
            <span className="pub-cta">Read Issues <i className="fas fa-arrow-right"></i></span>
          </Link>
          <Link to="/articles" className="pub-card articles">
            <span className="pub-eyebrow">📄 Ongoing Series</span>
            <h3 className="pub-title">Articles &amp; Interviews</h3>
            <p className="pub-desc">
              Short-form pieces from members, alumni, and guests — Q&amp;A spotlights,
              campus reflections, and topical Islamic commentary.
            </p>
            <span className="pub-cta">Browse Articles <i className="fas fa-arrow-right"></i></span>
          </Link>
        </div>
      </div>

      <div className="about-section-heading">
        <div className="label"><span className="emoji">👥</span> Our Leadership &amp; Supporters</div>
        <p className="sub">The people behind NAMETS — past and present — who make all of this possible.</p>
      </div>
      <div className="lead-wrap">
        <div className="lead-grid">
          <Link to="/executives" className="lead-card execs">
            <div className="lead-icon">🏛️</div>
            <div className="lead-title">Meet the Executives</div>
            <div className="lead-desc">The current EXCO team running NAMETS — presidents, secretaries, coordinators, and office heads.</div>
            <span className="lead-arrow">View Team <i className="fas fa-arrow-right"></i></span>
          </Link>
          <Link to="/patrons" className="lead-card patrons">
            <div className="lead-icon">🤲</div>
            <div className="lead-title">Our Patrons</div>
            <div className="lead-desc">Esteemed scholars, lecturers, and community leaders who guide, support, and mentor NAMETS.</div>
            <span className="lead-arrow">See Patrons <i className="fas fa-arrow-right"></i></span>
          </Link>
          <Link to="/developers" className="lead-card devs">
            <div className="lead-icon">💻</div>
            <div className="lead-title">Developers</div>
            <div className="lead-desc">The team that built and maintains the NAMETS website — designers, backend engineers, and content managers.</div>
            <span className="lead-arrow">Meet Devs <i className="fas fa-arrow-right"></i></span>
          </Link>
        </div>
      </div>
      </>
    )}
    <SubscribePanel />
  </>)
}

export function Questions() {
  const { data, error } = useData('questions', apiQuestions)
  const [category, setCategory] = useState('')
  const all = data?.results ?? []
  const categories = [...new Set(all.map((q) => q.category).filter(Boolean))]
  const countFor = (c: string) => c ? all.filter((q) => q.category === c).length : all.length
  const items = category ? all.filter((q) => q.category === category) : all
  return (<>
    <div className="questions-page">
      <PageHero badge="Ask & Learn" title="Questions & Answers" subtitle="Questions from the community, answered by NAMETS." />
      <ErrorLine error={error} />
      <div className="qa-filter-bar">
        <label htmlFor="qa-category">Filter by category</label>
        <select id="qa-category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories ({all.length})</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c} ({countFor(c)})</option>
          ))}
        </select>
        <span className="result-count">{items.length} question{items.length === 1 ? '' : 's'}</span>
        <Link to="/ask" className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }}>Ask a Question</Link>
      </div>
      {!data ? <Loading /> : !items.length ? (
        <EmptyState
          icon="💬"
          title={category ? `No ${category} questions yet` : 'No questions yet'}
          message={category
            ? 'Be the first to ask in this category — our team answers regularly.'
            : 'Questions from the community will appear here once they are answered. Ask the first one!'}
        >
          <Link to="/ask" className="btn btn-primary btn-sm">Ask a Question</Link>
        </EmptyState>
      ) : (
        <div className="qa-list">
          {items.map((q: QuestionItem) => (
            <article key={q.id} className="qa-item card-reveal">
              <div className="question">
                <p className="question-meta">
                  Asked by {q.name}
                  {q.submitted_at ? ` · ${new Date(q.submitted_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
                </p>
                <h3 className="qa-question-text">{q.question_text}</h3>
                {q.category && <span className="category-tag">{q.category}</span>}
              </div>
              {q.answer?.trim() ? (
                <div className="answer">
                  <span className="answer-label">
                    <i className="fas fa-check-circle"></i> Answered by NAMETS
                    {q.answered_at ? ` · ${new Date(q.answered_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
                  </span>
                  <p className="answer-text">{q.answer}</p>
                </div>
              ) : (
                <p className="qa-pending-note">Answer coming soon — thank you for asking.</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  </>)
}

function albumMedia(g: GalleryItem) {
  const unique = [...new Set((g.images ?? []).map((i) => i.image).filter(Boolean))]
  const main = g.cover_image || unique[0] || ''
  const rest = unique.filter((src) => src !== main)
  return { main, rest, total: g.images?.length ?? unique.length }
}

export function Gallery() {
  const { data, error } = useData('gallery', apiGallery)
  const [previewId, setPreviewId] = useState<number | null>(null)
  const albums = data?.results ?? []
  const preview = albums.find((g) => g.id === previewId) ?? null

  useEffect(() => {
    if (!preview) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPreviewId(null) }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [preview])

  return (<>
    <div className="gallery-page">
      <PageHero badge="Memories" title="Gallery" subtitle="Moments from NAMETS programs and events — pick an album to relive it." />
      <ErrorLine error={error} />
      {!data ? <Loading /> : !albums.length ? (
        <EmptyState icon="🖼️" title="No albums yet"
                    message="Photos from NAMETS programs and events will appear here soon in albums." />
      ) : (
        <div className="album-picker">
          {albums.map((g) => {
            const { main, rest, total } = albumMedia(g)
            const pool = [main, ...rest].filter(Boolean)
            const shown = pool.slice(0, 4)
            const remaining = Math.max(0, total - shown.length)
            return (
              <article key={g.id} className="album-card glass-card hover-lift card-reveal">
                <button type="button" className="album-card-collage"
                        onClick={() => setPreviewId(g.id)}
                        aria-label={`Preview album: ${g.title}`}
                        style={{ display: 'block', width: '100%', padding: 0, border: 0, background: 'none', cursor: 'zoom-in' }}>
                  <span className={`album-card-media${shown.length <= 1 ? ' single' : shown.length >= 4 ? ' many' : ''}`}>
                    {shown.length ? shown.map((src, i) => {
                      const fallback = pool[(i + 1) % pool.length]
                      const onErr = (e: SyntheticEvent<HTMLImageElement>) => {
                        const t = e.currentTarget
                        if (fallback && t.dataset.fbk !== '1') { t.dataset.fbk = '1'; t.src = fallback }
                        else t.style.display = 'none'
                      }
                      return (i === 3 && remaining > 0) ? (
                        <span key={`${src}-${i}`} className="album-cell-more">
                          <img src={src} alt="" loading="lazy" data-fallback={fallback} onError={onErr} />
                          <span className="album-cell-more-count">+{remaining} more</span>
                        </span>
                      ) : (
                        <img key={`${src}-${i}`} src={src} alt={i === 0 ? g.title : ''} loading="lazy"
                             data-fallback={fallback} onError={onErr} />
                      )
                    }) : <span className="album-card-empty">🖼️</span>}
                  </span>
                </button>
                <span className="album-card-body">
                  {g.category_label && <span className="album-card-cat">{g.category_label}</span>}
                  <strong>{g.title}</strong>
                  <span>{g.date || ''} · {total} photo{total === 1 ? '' : 's'}</span>
                  <span className="album-card-actions">
                    <button type="button" className="btn btn-secondary btn-sm album-btn-preview" onClick={() => setPreviewId(g.id)}>
                      <i className="fas fa-expand"></i> Preview
                    </button>
                    <Link to={`/gallery/${g.id}`} className="btn btn-primary btn-sm album-btn-entire"
                          onClick={(e) => e.stopPropagation()}>
                      View entire album <i className="fas fa-arrow-right"></i>
                    </Link>
                  </span>
                </span>
              </article>
            )
          })}
        </div>
      )}
    </div>

    {preview && (
      <div className="album-preview-backdrop" role="dialog" aria-modal="true"
           aria-label={`Preview of ${preview.title}`} onClick={() => setPreviewId(null)}>
        <div className="album-preview" onClick={(e) => e.stopPropagation()}>
          <div className="album-preview-head">
            <div>
              <span className="card-meta">Gallery Album</span>
              <h2>{preview.title}</h2>
              <p>{preview.description || 'Photos from this NAMETS moment.'} · {preview.images.length} photo{preview.images.length === 1 ? '' : 's'}</p>
            </div>
            <button type="button" className="guide-close" aria-label="Close preview"
                    onClick={() => setPreviewId(null)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="album-preview-grid">
            {preview.images.slice(0, 9).map((img) => (
              <img key={img.id} src={img.image} alt={img.caption || preview.title} loading="lazy"
                   onError={(e) => { e.currentTarget.style.display = 'none' }} />
            ))}
          </div>
          <div className="album-preview-foot">
            <span className="card-meta">Showing a preview of this album</span>
            <span className="btn-row" style={{ margin: 0 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPreviewId(null)}>Close</button>
              <Link to={`/gallery/${preview.id}`} className="btn btn-primary btn-sm">
                View entire album <i className="fas fa-arrow-right"></i>
              </Link>
            </span>
          </div>
        </div>
      </div>
    )}
  </>)
}

export function GalleryDetail() {
  const { id } = useParams()
  const { data, error } = useData('gallery', apiGallery)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const album = data?.results.find((g) => g.id === Number(id)) ?? null

  useEffect(() => {
    if (lightbox === null || !album) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null)
      if (e.key === 'ArrowRight') setLightbox((i) => (i === null ? i : (i + 1) % album.images.length))
      if (e.key === 'ArrowLeft') setLightbox((i) => (i === null ? i : (i - 1 + album.images.length) % album.images.length))
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [lightbox, album])

  if (!data) return (<>
    <PageHero badge="Gallery Album" title="Gallery" subtitle="Loading this album…" />
    <Loading />
  </>)

  if (error) return (<>
    <PageHero badge="Gallery Album" title="Gallery" subtitle="This album could not be loaded." />
    <ErrorLine error={error} />
    <div className="mt-md"><Link to="/gallery" className="btn btn-secondary">← All albums</Link></div>
  </>)

  if (!album) return (<>
    <div className="gallery-detail-page">
      <PageHero badge="Gallery Album" title="Album not found" subtitle="This album may have been removed." />
      <EmptyState icon="🖼️" title="Album not found"
                  message="The album you are looking for could not be found. Browse the other albums instead.">
        <Link to="/gallery" className="btn btn-primary btn-sm">← All albums</Link>
      </EmptyState>
    </div>
  </>)

  return (<>
    <div className="gallery-detail-page">
      <PageHero badge={album.category_label || 'Gallery Album'} title={album.title}
                subtitle={album.description || 'Photos from this NAMETS moment.'} />
      <div className="btn-row" style={{ margin: '4px 0 22px' }}>
        <Link to="/gallery" className="btn btn-secondary btn-sm">← All albums</Link>
        <span className="card-meta">{album.date || ''} · {album.images.length} photo{album.images.length === 1 ? '' : 's'}</span>
      </div>
      {!album.images.length ? (
        <EmptyState icon="🖼️" title="No photos in this album yet"
                    message="Photos for this album will appear here as soon as they are added." />
      ) : (
        <div className="album-grid">
          {album.images.map((img, ii) => (
            <button key={img.id} type="button" className="album-tile" onClick={() => setLightbox(ii)}
                    aria-label={`Enlarge photo${img.caption ? ': ' + img.caption : ''}`}>
              <img src={img.image} alt={img.caption || album.title} loading="lazy"
                   onError={(e) => { e.currentTarget.style.display = 'none' }} />
              {img.caption && <span className="album-tile-cap">{img.caption}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
    {lightbox !== null && album.images[lightbox] && (
      <div className="lightbox-backdrop" role="dialog" aria-modal="true" aria-label="Photo viewer"
           onClick={() => setLightbox(null)}>
        <figure className="lightbox-card" onClick={(e) => e.stopPropagation()}>
          <img src={album.images[lightbox].image} alt={album.images[lightbox].caption || album.title} />
          <figcaption>
            <span>{album.images[lightbox].caption || album.title}</span>
            <span className="lightbox-count">{lightbox + 1} / {album.images.length}</span>
          </figcaption>
          <button type="button" className="lightbox-nav prev" aria-label="Previous photo"
                  onClick={() => setLightbox((lightbox - 1 + album.images.length) % album.images.length)}>
            <i className="fas fa-chevron-left"></i>
          </button>
          <button type="button" className="lightbox-nav next" aria-label="Next photo"
                  onClick={() => setLightbox((lightbox + 1) % album.images.length)}>
            <i className="fas fa-chevron-right"></i>
          </button>
          <button type="button" className="lightbox-close" aria-label="Close viewer" onClick={() => setLightbox(null)}>
            <i className="fas fa-times"></i>
          </button>
        </figure>
      </div>
    )}
  </>)
}

const LF_CATEGORIES: Record<string, string> = {
  electronics: 'Electronics', clothing: 'Clothing', watches: 'Watches', caps: 'Caps',
  accessories: 'Accessories', books: 'Books', other: 'Other',
}
const LF_STATUSES = ['lost', 'found', 'claimed'] as const

export function LostFound() {
  const { data, error } = useData('lostfound', apiLostFound)
  const [filter, setFilter] = useState<(typeof LF_STATUSES)[number]>('lost')
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const all = data?.results ?? []
  const q = query.trim().toLowerCase()
  const items = all.filter((i) => {
    if (String(i.status || '').toLowerCase() !== filter) return false
    if (category && i.category !== category) return false
    if (!q) return true
    return `${i.title} ${i.description} ${i.category}`.toLowerCase().includes(q)
  })
  const countFor = (f: string) => all.filter((i) => String(i.status || '').toLowerCase() === f).length
  return (<>
    <div className="lf-page">
      <h1 className="page-title">Lost &amp; Found</h1>
      <ErrorLine error={error} />

      <div className="lf-search-bar">
        <form className="lf-search-form" onSubmit={(e) => e.preventDefault()}>
          <div className="lf-search-group">
            <input type="text" placeholder="Search by title or description"
                   value={query} onChange={(e) => setQuery(e.target.value)}
                   aria-label="Search by title or description" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
              <option value="">All Categories</option>
              {Object.entries(LF_CATEGORIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <button type="submit" className="btn btn-primary">Search</button>
          </div>
        </form>
      </div>

      <div className="lf-filter-tabs" role="tablist" aria-label="Filter by status">
        {LF_STATUSES.map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f}
                  className={`lf-filter-tab${filter === f ? ' active' : ''}`} data-filter={f}
                  onClick={() => setFilter(f)}>
            {f[0].toUpperCase() + f.slice(1)}
            {filter !== f && countFor(f) > 0 && (
              <span className="tab-count" aria-label={`${countFor(f)} items`}>{countFor(f)}</span>
            )}
          </button>
        ))}
      </div>

      {!data ? <Loading /> : (
        <div className="lf-item-grid">
          {items.map((i: LostFoundItem) => (
            <Link key={i.id} to={`/lostfound/${i.id}`} className="lf-item-card card-reveal">
              {i.image ? (
                <div className="lf-card-image">
                  <img src={i.image} alt={i.title} loading="lazy"
                       onError={(e) => { e.currentTarget.parentElement?.classList.add('no-image'); e.currentTarget.remove() }} />
                </div>
              ) : (
                <div className="lf-card-image no-image"><span>No Image</span></div>
              )}
              <div className="lf-card-content">
                <div className="lf-card-header">
                  <span className={`badge badge-${i.status}`}>{i.status}</span>
                  <span className="lf-category-tag">{LF_CATEGORIES[i.category] || i.category}</span>
                </div>
                <h3 className="lf-item-title">{i.title}</h3>
                <p className="lf-item-description">{(i.description || '').split(/\s+/).slice(0, 15).join(' ')}</p>
                <div className="lf-card-footer">
                  <span className="date">{i.reported_at ? new Date(i.reported_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''}</span>
                  <span className="lf-click-indicator">Details →</span>
                </div>
              </div>
            </Link>
          ))}
          {!items.length && (
            <EmptyState
              icon="🔍"
              title={q || category ? 'No items match that search' : `No ${filter} items right now`}
              message={q || category
                ? 'Try a different search term or category.'
                : 'Lost or found something? It will appear here once reported.'}
            />
          )}
        </div>
      )}
    </div>
  </>)
}

function MosqueSlideshow({ mosque }: { mosque: MosqueInfo }) {
  const slides = (() => {
    const list: { id: string; url: string; caption: string }[] = []
    const seen = new Set<string>()
    const push = (id: string, url: string, caption: string) => {
      if (!url || seen.has(url)) return
      seen.add(url)
      list.push({ id, url, caption: caption || '' })
    }
    const cover = mosque.cover_url || mosque.photo
    if (cover) push('cover', cover, '')
    ;(mosque.slideshow?.length ? mosque.slideshow : mosque.photos || []).forEach((photo, index) => {
      push(`slide-${photo.id ?? index}`, photo.url, photo.caption)
    })
    return list
  })()
  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (slides.length < 2 || paused) return
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setIdx((i) => (i + 1) % slides.length), 5500)
    return () => window.clearInterval(timer)
  }, [slides.length, paused])

  if (!slides.length) return null
  const current = slides[Math.min(idx, slides.length - 1)]
  const prev = () => setIdx((i) => (i - 1 + slides.length) % slides.length)
  const next = () => setIdx((i) => (i + 1) % slides.length)

  return (
    <section
      className={`mosque-slideshow${slides.length > 1 ? ' has-many' : ''}`}
      aria-roledescription="carousel"
      aria-label="Engineering Mosque photos"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="mosque-slideshow-track">
        {slides.map((slide, i) => (
          <img
            key={slide.id}
            src={slide.url}
            alt={slide.caption || 'The NAMETS Engineering Mosque'}
            loading={i === 0 ? 'eager' : 'lazy'}
            decoding="async"
            className={`mosque-slide-img${i === idx ? ' active' : ''}`}
            onError={(e) => { e.currentTarget.style.display = 'none' }}
          />
        ))}
        <span className="mosque-slideshow-shade" aria-hidden="true" />
        {current?.caption && <span className="mosque-slideshow-caption">{current.caption}</span>}
        {slides.length > 1 && (
          <>
            <button type="button" className="mosque-slide-arrow prev" aria-label="Previous photo" onClick={prev}>
              <i className="fas fa-chevron-left" aria-hidden="true" />
            </button>
            <button type="button" className="mosque-slide-arrow next" aria-label="Next photo" onClick={next}>
              <i className="fas fa-chevron-right" aria-hidden="true" />
            </button>
            <span className="mosque-slideshow-count" aria-live="polite">
              {Math.min(idx, slides.length - 1) + 1} / {slides.length}
            </span>
            <div className="mosque-slide-dots" role="tablist" aria-label="Choose a mosque photo">
              {slides.map((slide, i) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={i === idx}
                  aria-label={`Show photo ${i + 1} of ${slides.length}`}
                  className={i === idx ? 'active' : ''}
                  onClick={() => setIdx(i)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  )
}

export function Mosque() {
  const { data, error } = useData('mosque', apiMosque)
  const m = data as MosqueInfo | null
  const hasInfo = Boolean(m && (
    m.location || m.description || m.imam_name || m.imam_phone || m.imam_email ||
    m.chairman_name || m.chairman_phone || m.chairman_email || m.contact_email || m.contact_phone
  ))
  const rules = m?.rules ?? []
  return (<>
    <div className="mosque-page">
      <ErrorLine error={error} />
      {m && <MosqueSlideshow mosque={m} />}
      <div className="info-card card-reveal">
        <h1>🕌 Engineering Mosque</h1>
        {!m ? <Loading /> : hasInfo ? (
          <div className="info-detail">
            {m.location && (
              <div className="info-item">
                <strong>Location:</strong>
                <span className="value">{m.location}</span>
              </div>
            )}
            {m.description && (
              <div className="info-item">
                <strong>Description:</strong>
                <span className="value">{m.description}</span>
              </div>
            )}
            {(m.imam_name || m.imam_phone || m.imam_email) && (
              <div className="info-item">
                <strong>Imam:</strong>
                <span className="value">
                  {m.imam_name}
                  {m.imam_phone && (
                    <> · <a href={`tel:${m.imam_phone.replace(/\s+/g, '')}`}>{m.imam_phone}</a></>
                  )}
                  {m.imam_email && (
                    <> · <a href={`mailto:${m.imam_email}`}>{m.imam_email}</a></>
                  )}
                </span>
              </div>
            )}
            {(m.chairman_name || m.chairman_phone || m.chairman_email) && (
              <div className="info-item">
                <strong>Masjid Chairman:</strong>
                <span className="value">
                  {m.chairman_name}
                  {m.chairman_phone && (
                    <> · <a href={`tel:${m.chairman_phone.replace(/\s+/g, '')}`}>{m.chairman_phone}</a></>
                  )}
                  {m.chairman_email && (
                    <> · <a href={`mailto:${m.chairman_email}`}>{m.chairman_email}</a></>
                  )}
                </span>
              </div>
            )}
            {(m.contact_email || m.contact_phone) && (
              <div className="info-item">
                <strong>Mosque Office:</strong>
                <span className="value">
                  {m.contact_email && <a href={`mailto:${m.contact_email}`}>{m.contact_email}</a>}
                  {m.contact_email && m.contact_phone ? ' | ' : ''}
                  {m.contact_phone && (
                    <a href={`tel:${m.contact_phone.replace(/\s+/g, '')}`}>{m.contact_phone}</a>
                  )}
                </span>
              </div>
            )}
          </div>
        ) : (
          <p className="no-content">Mosque information has not been added yet.</p>
        )}
      </div>

      <div className="rules-section card-reveal">
        <h2>Mosque Rules &amp; Guidelines</h2>
        {!m ? <Loading /> : rules.length ? (
          <ol className="rules-list">
            {rules.map((r) => (
              <li key={r.id} className="rule-item">
                <h3>{r.title}</h3>
                {r.content.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
              </li>
            ))}
          </ol>
        ) : (
          <EmptyState icon="📜" title="No rules published yet"
                      message="Mosque rules and guidelines will appear here once they are published by the Masjid Committee." />
        )}
      </div>

      <div className="mt-md"><Link to="/prayer-times" className="btn btn-primary">Prayer Times</Link></div>
    </div>
  </>)
}

export function PrayerTimes() {
  const { data, error } = useData('prayer-times', apiPrayerTimes)
  const s = data?.schedule as PrayerDay | null | undefined
  const names = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const
  return (<>
    <PageHero badge="Daily" title="Prayer Times" subtitle="Adhan and iqama times for today." />
    <ErrorLine error={error} />
    {!data ? <Loading /> : !s ? (
      <EmptyState icon="🕌" title="No prayer schedule published yet"
                  message="Today's adhan and iqama times will appear here once the schedule is published." />
    ) : (
      <div className="glass-card card-reveal">
        <div className="card-body">
          <p className="card-meta">{s.date}</p>
          <table className="table">
            <thead><tr><th>Prayer</th><th>Adhan</th><th>Iqama</th></tr></thead>
            <tbody>
              {names.map((n) => (
                <tr key={n}><td>{n}</td><td>{s[n].adhan}</td><td>{s[n].iqama}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )}
  </>)
}

export function Articles() {
  const { data, error } = useData('articles', apiArticles)
  return (<>
    <div className="articles-page">
      <div className="articles-header">
        <h1>📄 Articles &amp; Interviews</h1>
        <p>Insights from the NAMETS community on faith, science, and daily life</p>
      </div>
      <ErrorLine error={error} />
      {!data ? <Loading /> : !data.results.length ? (
        <EmptyState icon="📄" title="No articles yet"
                    message="Articles and interviews from the NAMETS community will appear here once published. Check back soon!" />
      ) : (
        <div className="article-grid">
          {data.results.map((a: ArticleItem) => (
            <div key={a.id} className="article-card card-reveal">
              {a.image && (
                <Link to={`/articles/${a.slug}`} aria-label={`Read: ${a.title}`}>
                  <img className="article-card-img" src={a.image} alt={a.title} loading="lazy"
                       onError={(e) => { e.currentTarget.style.display = 'none' }} />
                </Link>
              )}
              <div className="article-card-body">
                <div className="article-card-category">{a.category || 'Article'}</div>
                <h3 className="article-card-title">
                  <Link to={`/articles/${a.slug}`}>{a.title}</Link>
                </h3>
                <p className="article-card-excerpt">
                  {(a.content || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).slice(0, 25).join(' ')}
                </p>
                <div className="article-card-footer">
                  <span>{a.published_at ? new Date(a.published_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''}</span>
                  {a.author && <span>by {a.author}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </>)
}

export function Magazines() {
  const { data, error } = useData('magazines', apiMagazines)
  return (<>
    <div className="magazine-page">
      <div className="magazine-header">
        <h1>📘 Al‑Irshad Magazine</h1>
        <p>Official publications of NAMETS – exploring Islam, science, and community</p>
      </div>
      <ErrorLine error={error} />
      {!data ? <Loading /> : !data.results.length ? (
        <EmptyState icon="📘" title="No magazine issues yet"
                    message="No magazine issues available yet. Past and current Al-Irshad issues will appear here once uploaded — check back soon!" />
      ) : (
        <div className="magazine-grid">
          {data.results.map((m: MagazineItem) => (
            <div key={m.id} className="magazine-card card-reveal">
              <Link to={`/magazines/${m.slug}`} aria-label={`Open issue: ${m.title}`}>
                {m.cover_image
                  ? <img className="magazine-cover" src={m.cover_image} alt={m.title} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                  : <div className="magazine-cover magazine-cover-empty">📖</div>}
              </Link>
              <div className="magazine-body">
                <div className="magazine-date">
                  {m.published_date ? new Date(m.published_date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : ''}
                </div>
                <h2 className="magazine-title">
                  <Link to={`/magazines/${m.slug}`}>{m.title}</Link>
                </h2>
                <p className="magazine-description">
                  {(m.description || '').split(/\s+/).filter(Boolean).slice(0, 20).join(' ')}
                </p>
                {m.pdf ? (
                  <a href={m.pdf} className="magazine-download-btn" download target="_blank" rel="noreferrer">
                    📥 Download PDF
                  </a>
                ) : (
                  <span className="btn btn-secondary disabled">PDF coming soon</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </>)
}

export function ArticleDetail() {
  const { slug } = useParams()
  const { data } = useData('articles', apiArticles)
  const a = data?.results.find((x: ArticleItem) => x.slug === slug)
  if (!a) return <p>Loading…</p>
  return (<>
    <PageHero badge={a.category || 'Article'} title={a.title} subtitle={`By ${a.author}`} />
    <div className="glass-card card-reveal editorial-flow">
      {a.image && (
        <div className="editorial-media">
          <img src={a.image} alt={a.title} />
        </div>
      )}
      <div className="card-body">
        <div className="content-text" dangerouslySetInnerHTML={{ __html: a.content }} />
      </div>
    </div>
    <div className="mt-md"><Link to="/articles" className="btn btn-secondary">← All Articles</Link></div>
  </>)
}
