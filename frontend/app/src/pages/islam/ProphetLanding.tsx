import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'
import { PROPHETS, type Prophet } from './prophetsData'
import { assetUrl, latestProgress } from './storyLoader'
import { storyMeta } from './storyManifest'
import { PLACES, VERSION } from './world/places'
import './prophets.css'

const openStage = () => import('./world/Stage')
const Stage = lazy(openStage)

const BY_SLUG = Object.fromEntries(PROPHETS.map((p) => [p.slug, p]))
const AGES: { title: string; note: string; slugs: string[] }[] = [
  { title: 'The first people', note: 'From the garden to the flood', slugs: ['adam', 'idris', 'nuh'] },
  { title: 'The peoples of Arabia', note: 'Towers in the sand, houses in the rock', slugs: ['hud', 'salih', 'shuayb'] },
  { title: 'The house of Ibrahim', note: 'One family, from Iraq to Makkah and Egypt', slugs: ['ibrahim', 'lut', 'ismail', 'ishaq', 'yaqub', 'yusuf', 'ayyub', 'dhul-kifl'] },
  { title: 'The Children of Israel', note: 'The sea, the mountain, the kingdom and the prayer room', slugs: ['musa', 'harun', 'dawud', 'sulayman', 'ilyas', 'alyasa', 'yunus', 'zakariyya', 'yahya', 'isa'] },
  { title: 'The last messenger', note: 'From the valley of Makkah to the plain of Arafat', slugs: ['muhammad'] },
]
const hours = Math.round(PROPHETS.reduce((n, p) => n + (storyMeta(p.slug)?.totalMinutes ?? 0), 0) / 60)
const chapters = PROPHETS.reduce((n, p) => n + (storyMeta(p.slug)?.chapters.length ?? 0), 0)
const places = Object.values(PLACES).reduce((n, list) => n + list.length, 0)

function length(minutes: number) {
  return minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 6) / 10} hours`
}

function Card({ p, onVisit }: { p: Prophet; onVisit: (slug: string) => void }) {
  const meta = storyMeta(p.slug)
  if (!meta) return null
  const spots = PLACES[p.slug]
  return (
    <li className={spots.length > 5 ? 'pr-card is-wide' : 'pr-card'}>
      <Link to={`/islam/prophets/${p.slug}`} aria-label={`${p.name_en}: ${meta.chapters.length} chapters, ${length(meta.totalMinutes)}`}>
        <img src={assetUrl(`world/posters/${spots[0].id}.webp?v=${VERSION}`)} alt="" width={960} height={600} loading="lazy" decoding="async" />
        <h3>{p.name_en}<span lang="ar" dir="rtl">{p.name_ar}</span></h3>
        <p>{p.tagline}</p>
        <small>{meta.chapters.length} chapters, {length(meta.totalMinutes)}</small>
      </Link>
      <button type="button" onClick={() => onVisit(p.slug)} onPointerEnter={openStage}>
        <Icon name="compass" size={15} /> {spots.length > 1 ? `${spots.length} places in 3D` : 'See it in 3D'}
      </button>
    </li>
  )
}

export function ProphetsIndex() {
  // `?world=` opens the 3D world straight away. The phone app uses it.
  const [asked] = useState(() => new URLSearchParams(location.search).get('world'))
  const [stage, setStage] = useState<{ slug: string | null } | null>(
    asked === null ? null : { slug: BY_SLUG[asked] ? asked : null })
  const [last] = useState(latestProgress)
  const reading = last && storyMeta(last.slug)

  return (
    <div className="pr">
      <header className="pr-hero">
        <img src={assetUrl(`world/posters/tree.webp?v=${VERSION}`)} alt="" width={960} height={600} fetchPriority="high" />
        <div>
          <h1>Stories of the prophets</h1>
          <p>All twenty-five prophets named in the Qur’an, in {chapters} chapters to read or listen to, and {places} places to stand in. Every claim says whether it comes from the Qur’an, a hadith or later tradition.</p>
          <div className="pr-acts">
            <button type="button" className="pr-btn is-main" onClick={() => setStage({ slug: null })} onPointerEnter={openStage}><Icon name="tree" size={17} /> Enter the 3D world</button>
            {reading
              ? <Link className="pr-btn" to={`/islam/prophets/${last.slug}`}>Continue {reading.nameEn}, chapter {last.chapter + 1}</Link>
              : <Link className="pr-btn" to="/islam/prophets/adam">Start with Adam</Link>}
          </div>
          <small>About {hours} hours of story</small>
        </div>
      </header>

      {AGES.map((age) => (
        <section key={age.title} className="pr-age">
          <h2>{age.title}</h2>
          <p>{age.note}</p>
          <ul>{age.slugs.map((s) => <Card key={s} p={BY_SLUG[s]} onVisit={(slug) => setStage({ slug })} />)}</ul>
        </section>
      ))}

      {stage && <Suspense fallback={null}><Stage initialSlug={stage.slug} onClose={() => {
        setStage(null)
        if (asked !== null) (window as { NametsApp?: { postMessage: (m: string) => void } }).NametsApp?.postMessage('close')
      }} /></Suspense>}
    </div>
  )
}
