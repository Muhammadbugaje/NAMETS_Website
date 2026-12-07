import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import {
  AboutInfo, ArticleItem, Developer, apiAbout, apiArticles, apiDevelopers,
  apiExecutives, apiGallery, apiLostFound, apiMagazines, apiMosque,
  apiPatrons, apiPrayerTimes, apiQuestions, Executive, GalleryItem,
  LostFoundItem, MagazineItem, MosqueInfo, Patron, PrayerDay, QuestionItem,
} from '../lib/api'
import { useCachedData } from '../lib/cache'

function useData<T>(key: string, load: () => Promise<T>) {
  // Cache-backed: revisits paint instantly from sessionStorage, then refresh.
  const { data, error } = useCachedData<T>(key, load)
  return { data, error }
}

const Loading = () => <p>Loading…</p>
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
        {!data.results.length && <p className="text-muted">Patron profiles will appear here soon.</p>}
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
      <div className="glass-card card-reveal"><div className="card-body">
        {patron.image && <img className="detail-img" src={patron.image} alt={patron.name} style={{ borderRadius: 16, marginBottom: 18 }} />}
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
  const [year, setYear] = useState('all')
  const all = data?.results ?? []
  const years = [...new Set(all.map((x: Executive) => x.year).filter(Boolean))]
  const items = year === 'all' ? all : all.filter((x: Executive) => x.year === year)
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
          <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Filter executives by year">
            <option value="all">🌍 All Years</option>
            {years.map((y) => <option key={String(y)} value={String(y)}>{String(y)}</option>)}
          </select>
        </div>
        <span className="exec-count-chip"><i className="fas fa-users"></i> {items.length} total</span>
      </div>
      {!data ? <Loading /> : items.length ? (
        <div className="exec-grid">
          {items.map((x: Executive) => (
            <div key={x.id} className="exec-card">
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
            </div>
          ))}
        </div>
      ) : (
        <div className="exec-empty">
          <span className="icon">🏛️</span>
          <h3>No executives to show</h3>
          <p>{year !== 'all' ? `No executives recorded for ${year}.` : "Executive records haven't been added yet."}</p>
        </div>
      )}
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
          <div key={d.id} className="glass-card hover-lift card-reveal">
            {d.photo && <img className="card-img" src={d.photo} alt={d.name} />}
            <div className="card-body">
              <h3 className="card-title">{d.name}</h3>
              <span className="card-meta">{d.role}</span>
              <p className="card-desc">{d.bio}</p>
              <div className="card-footer">
                {d.github_link && <a className="btn btn-secondary btn-sm" href={d.github_link} target="_blank" rel="noreferrer"><i className="fab fa-github"></i> GitHub</a>}
                {d.linkedin_link && <a className="btn btn-secondary btn-sm" href={d.linkedin_link} target="_blank" rel="noreferrer"><i className="fab fa-linkedin"></i> LinkedIn</a>}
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
                  ? <img src={dev.photo} alt={dev.name} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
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
  </>)
}

export function Questions() {
  const { data, error } = useData('questions', apiQuestions)
  return (<>
    <PageHero badge="Ask & Learn" title="Q&A" subtitle="Questions from the community, answered by NAMETS." />
    <ErrorLine error={error} />
    {!data ? <Loading /> : (
      <div className="card-grid-1">
        {data.results.map((q: QuestionItem) => (
          <div key={q.id} className="glass-card card-reveal">
            <div className="card-body">
              {q.category && <span className="card-meta">{q.category}</span>}
              <h3 className="card-title">{q.question_text}</h3>
              <p className="card-desc">Asked by {q.name}</p>
            </div>
          </div>
        ))}
      </div>
    )}
    <div className="mt-md"><Link to="/ask" className="btn btn-primary">Ask a Question</Link></div>
  </>)
}

export function Gallery() {
  const { data, error } = useData('gallery', apiGallery)
  const [albumId, setAlbumId] = useState<number | null>(null)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const albums = data?.results ?? []
  const album = albums.find((g) => g.id === albumId) ?? null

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
    <PageHero badge="Memories" title="Gallery" subtitle="Moments from NAMETS programs and events." />
    <ErrorLine error={error} />
    <Loading />
  </>)

  if (album) {
    return (<>
      <PageHero badge="Gallery Album" title={album.title}
                subtitle={album.description || 'Photos from this NAMETS moment.'} />
      <ErrorLine error={error} />
      <div className="btn-row" style={{ marginBottom: 18 }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAlbumId(null)}>
          ← All albums
        </button>
        <span className="card-meta">{album.date || ''} · {album.images.length} photo{album.images.length === 1 ? '' : 's'}</span>
      </div>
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

  return (<>
    <PageHero badge="Memories" title="Gallery" subtitle="Pick an album to see its moments, full size." />
    <ErrorLine error={error} />
    <div className="album-picker">
      {albums.map((g) => {
        const cover = g.cover_image || g.images?.[0]?.image
        return (
          <button key={g.id} type="button" className="album-card glass-card hover-lift"
                  onClick={() => setAlbumId(g.id)}>
            {cover
              ? <img src={cover} alt={g.title} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
              : <span className="album-card-empty">🖼️</span>}
            <span className="album-card-body">
              <strong>{g.title}</strong>
              <span>{g.date || ''} · {g.images?.length ?? 0} photo{(g.images?.length ?? 0) === 1 ? '' : 's'}</span>
              <span className="album-card-cta">View album <i className="fas fa-arrow-right"></i></span>
            </span>
          </button>
        )
      })}
      {!albums.length && <p className="text-muted">No albums yet — photos will appear here soon.</p>}
    </div>
  </>)
}

export function LostFound() {
  const { data, error } = useData('lostfound', apiLostFound)
  const [filter, setFilter] = useState<'all' | 'lost' | 'found' | 'claimed'>('all')
  const [query, setQuery] = useState('')
  const all = data?.results ?? []
  const q = query.trim().toLowerCase()
  const items = all.filter((i) => {
    const status = String(i.status || '').toLowerCase()
    if (filter !== 'all' && status !== filter) return false
    if (!q) return true
    return `${i.title} ${i.description} ${i.category}`.toLowerCase().includes(q)
  })
  const countFor = (f: string) => f === 'all' ? all.length
    : all.filter((i) => String(i.status || '').toLowerCase() === f).length
  return (<>
    <PageHero badge="Lost & Found" title="Lost & Found" subtitle="Report lost items or help return found ones." />
    <ErrorLine error={error} />
    <div className="filter-bar">
      <div className="filter-tabs">
        {(['all', 'lost', 'found', 'claimed'] as const).map((f) => (
          <button key={f} type="button"
                  className={`filter-tab${filter === f ? ' active' : ''}`}
                  data-filter={f}
                  onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f[0].toUpperCase() + f.slice(1)} ({countFor(f)})
          </button>
        ))}
      </div>
      <input type="text" className="search-input" placeholder="Search items…"
             value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search lost and found items" />
      <span className="result-count">{items.length} item{items.length === 1 ? '' : 's'}</span>
    </div>
    {!data ? <Loading /> : !items.length ? (
      <div className="empty-card card-reveal">
        <span className="empty-card-icon" aria-hidden="true">🔍</span>
        <p>{q || filter !== 'all' ? 'No items match that search.' : 'Nothing here yet — lost or found something? It will appear here.'}</p>
      </div>
    ) : (
      <div className="card-grid-2">
        {items.map((i: LostFoundItem) => (
          <div key={i.id} className="glass-card hover-lift card-reveal">
            {i.image && <img className="card-img" src={i.image} alt={i.title} />}
            <div className="card-body">
              <span className="card-meta">{i.status} · {i.category}</span>
              <h3 className="card-title">{i.title}</h3>
              <p className="card-desc">{i.description}</p>
            </div>
          </div>
        ))}
      </div>
    )}
  </>)
}

export function Mosque() {
  const { data, error } = useData('mosque', apiMosque)
  const m = data as MosqueInfo | null
  return (<>
    <PageHero badge="The Masjid" title="NAMETS Mosque" subtitle="Our campus mosque and prayer community." />
    <ErrorLine error={error} />
    {!m ? <Loading /> : (
      <div className="glass-card card-reveal">
        <div className="card-body">
          {m.location && <p className="card-desc"><i className="fas fa-map-marker-alt"></i> {m.location}</p>}
          {m.description && <p className="card-desc">{m.description}</p>}
          {m.imam_name && <p className="card-desc"><strong>Imam:</strong> {m.imam_name}</p>}
          {m.contact_email && <p className="card-desc"><strong>Email:</strong> {m.contact_email}</p>}
          {m.contact_phone && <p className="card-desc"><strong>Phone:</strong> {m.contact_phone}</p>}
        </div>
      </div>
    )}
    <div className="mt-md"><Link to="/prayer-times" className="btn btn-primary">Prayer Times</Link></div>
  </>)
}

export function PrayerTimes() {
  const { data, error } = useData('prayer-times', apiPrayerTimes)
  const s = data?.schedule as PrayerDay | null | undefined
  const names = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const
  return (<>
    <PageHero badge="Daily" title="Prayer Times" subtitle="Adhan and iqama times for today." />
    <ErrorLine error={error} />
    {!data ? <Loading /> : !s ? <p>No prayer schedule published yet.</p> : (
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
    <PageHero badge="Read" title="Articles" subtitle="Writings from the NAMETS community." />
    <ErrorLine error={error} />
    {!data ? <Loading /> : (
      <div className="card-grid-2">
        {data.results.map((a: ArticleItem) => (
          <div key={a.id} className="glass-card hover-lift card-reveal">
            {a.image && <img className="card-img" src={a.image} alt={a.title} />}
            <div className="card-body">
              <span className="card-meta">{a.category} · {a.author}</span>
              <h3 className="card-title"><Link to={`/articles/${a.slug}`}>{a.title}</Link></h3>
            </div>
          </div>
        ))}
      </div>
    )}
  </>)
}

export function Magazines() {
  const { data, error } = useData('magazines', apiMagazines)
  return (<>
    <PageHero badge="Publications" title="Magazine" subtitle="NAMETS magazine issues." />
    <ErrorLine error={error} />
    {!data ? <Loading /> : (
      <div className="card-grid-2">
        {data.results.map((m: MagazineItem) => (
          <div key={m.id} className="glass-card hover-lift card-reveal">
            {m.cover_image && <img className="card-img" src={m.cover_image} alt={m.title} />}
            <div className="card-body">
              <h3 className="card-title">{m.title}</h3>
              <p className="card-desc">{m.description}</p>
              {m.pdf && <a className="btn btn-primary btn-sm" href={m.pdf} target="_blank" rel="noreferrer">Read Issue</a>}
            </div>
          </div>
        ))}
      </div>
    )}
  </>)
}

export function ArticleDetail() {
  const { slug } = useParams()
  const { data } = useData('articles', apiArticles)
  const a = data?.results.find((x: ArticleItem) => x.slug === slug)
  if (!a) return <p>Loading…</p>
  return (<>
    <PageHero badge={a.category || 'Article'} title={a.title} subtitle={`By ${a.author}`} />
    <div className="glass-card card-reveal">
      {a.image && <img className="card-img" src={a.image} alt={a.title} />}
      <div className="card-body">
        <div className="content-text" dangerouslySetInnerHTML={{ __html: a.content }} />
      </div>
    </div>
    <div className="mt-md"><Link to="/articles" className="btn btn-secondary">← All Articles</Link></div>
  </>)
}
