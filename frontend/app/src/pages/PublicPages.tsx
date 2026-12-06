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
    <PageHero badge="Our Guides" title="Patrons" subtitle="The respected patrons of NAMETS." />
    <ErrorLine error={error} />
    {!data ? <Loading /> : (
      <div className="card-grid-2">
        {data.results.map((p: Patron) => (
          <div key={p.id} className="glass-card hover-lift card-reveal">
            {p.image && <img className="card-img" src={p.image} alt={p.name} />}
            <div className="card-body">
              <h3 className="card-title">{p.name}</h3>
              <span className="card-meta">{p.designation}</span>
              <p className="card-desc">{p.bio}</p>
            </div>
          </div>
        ))}
      </div>
    )}
  </>)
}

export function Executives() {
  const { data, error } = useData('executives', apiExecutives)
  return (<>
    <PageHero badge="Leadership" title="Executives" subtitle="The NAMETS executive council." />
    <ErrorLine error={error} />
    {!data ? <Loading /> : (
      <div className="card-grid-2">
        {data.results.map((x: Executive) => (
          <div key={x.id} className="glass-card hover-lift card-reveal">
            {x.photo && <img className="card-img" src={x.photo} alt={x.name} />}
            <div className="card-body">
              <h3 className="card-title">{x.name}</h3>
              <span className="card-meta">{x.role}{x.year ? ` · ${x.year}` : ''}</span>
              <p className="card-desc">{x.contribution_summary}</p>
            </div>
          </div>
        ))}
      </div>
    )}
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
      <section className="mvh-section">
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
  return (<>
    <PageHero badge="Memories" title="Gallery" subtitle="Moments from NAMETS programs and events." />
    <ErrorLine error={error} />
    {!data ? <Loading /> : data.results.map((g: GalleryItem) => (
      <section key={g.id} className="mt-lg">
        <div className="section-heading reveal"><h2>{g.title}</h2><div className="section-heading-line"></div></div>
        <p className="text-muted">{g.description}</p>
        <div className="card-grid-2">
          {g.images.map((img) => (
            <figure key={img.id} className="glass-card card-reveal">
              <img className="card-img" src={img.image} alt={img.caption || g.title} />
              {img.caption && <figcaption className="card-body card-desc">{img.caption}</figcaption>}
            </figure>
          ))}
        </div>
      </section>
    ))}
  </>)
}

export function LostFound() {
  const { data, error } = useData('lostfound', apiLostFound)
  return (<>
    <PageHero badge="Lost & Found" title="Lost & Found" subtitle="Report lost items or help return found ones." />
    <ErrorLine error={error} />
    {!data ? <Loading /> : (
      <div className="card-grid-2">
        {data.results.map((i: LostFoundItem) => (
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
