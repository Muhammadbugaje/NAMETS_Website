import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Narrator, { NarratorSegment } from './Narrator'
import { assetUrl } from './storyLoader'
import { VERSION } from './world/places'
import { SIRAH_EVENTS, CALIPHS, EMPIRES, GOLDEN_AGE, WEST_AFRICA } from './sirahData'
import Icon from './Icon'

/** One picture of a place for each event, in the order of SIRAH_EVENTS. */
const PICTURES = [
  'muhammad-makkah', 'ismail-zamzam', 'shuayb-market', 'muhammad-hira', 'muhammad-makkah',
  'yunus-ship', 'dhul-kifl-lamp', 'alyasa-palms', 'muhammad-aqsa', 'idris-height',
  'muhammad-madinah', 'muhammad-badr', 'muhammad-thawr', 'muhammad-madinah', 'musa-madyan',
  'muhammad-makkah', 'yusuf-well', 'muhammad-arafat', 'muhammad-madinah',
]

export default function SirahPage() {
  const [active, setActive] = useState(0)
  const [lang, setLang] = useState<'en' | 'ar'>('en')
  const itemRefs = useRef<(HTMLElement | null)[]>([])
  const rootRef = useRef<HTMLDivElement | null>(null)

  const segments: NarratorSegment[] = useMemo(() => SIRAH_EVENTS.map((e, i) => ({
    text: `${e.date}. ${e.title}. ${e.detail}${e.quranRef ? ` The Qur'an mentions this time at ${e.quranRef}.` : ''}`,
    arabicText: `في عام ${e.date}، حدث ${e.title}. ${e.detail}`,
    mood: (['warm', 'serious', 'awe', 'happy', 'sad', 'warm'] as const)[i % 6],
  })), [])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          const idx = Number((en.target as HTMLElement).dataset.idx || 0)
          setActive(idx)
        }
      })
    }, { rootMargin: '-40% 0px -45% 0px' })
    itemRefs.current.forEach((el) => { if (el) obs.observe(el) })
    return () => obs.disconnect()
  }, [])

  const jumpTo = (i: number) => {
    itemRefs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="islam-fade sirah-page" ref={rootRef}>
      <header className="sirah-hero">
        <span className="islam-eyebrow">السيرة النبوية · The Seerah</span>
        <h2>The Life of Prophet Muhammad ﷺ</h2>
        <p>
          From a baby born in Makkah around 570 CE to the Farewell Pilgrimage of 632 — the standard
          account from the earliest biographies [T], with Qur&apos;an links [Q] at every turn.
          Scroll the timeline, or let the narrator walk you through it.
        </p>
        <div className="quran-seg" role="group" aria-label="Narration language">
          <button type="button" aria-pressed={lang === 'en'} className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>English narration</button>
          <button type="button" aria-pressed={lang === 'ar'} className={lang === 'ar' ? 'active' : ''} onClick={() => setLang('ar')}>العربية</button>
        </div>
      </header>

      <Narrator segments={segments} lang={lang} onSegmentChange={(i) => jumpTo(i)} />

      <nav className="sirah-jump namets-glass" aria-label="Jump to an era">
        {SIRAH_EVENTS.map((e, i) => (
          <button key={i} type="button" className={active === i ? 'active' : ''} onClick={() => jumpTo(i)}>
            <small>{e.date}</small>{e.title}
          </button>
        ))}
      </nav>

      <div className="sirah-timeline" aria-label="Timeline of the Seerah">
        <div className="sirah-line" aria-hidden="true"><span style={{ height: `${((active + 1) / SIRAH_EVENTS.length) * 100}%` }} /></div>
        {SIRAH_EVENTS.map((e, i) => (
          <article key={i}
                   ref={(el) => { itemRefs.current[i] = el }}
                   data-idx={i}
                   className={`sirah-item${active === i ? ' is-active' : ''}`}>
            <span className="sirah-dot" aria-hidden="true" />
            <div className="sirah-card namets-glass-soft">
              <div className="sirah-media">
                <img src={assetUrl(`world/posters/${PICTURES[i % PICTURES.length]}.webp?v=${VERSION}`)} alt="" width={960} height={600} loading="lazy" decoding="async" />
                <p className="scene-caption">{e.scene}</p>
              </div>
              <div className="sirah-body">
                <span className="sirah-date">{e.date}</span>
                <h3>{e.title}</h3>
                <p>{e.detail}</p>
                {e.quranRef && <span className="islam-chip gold">Qur&apos;an {e.quranRef} [Q]</span>}
              </div>
            </div>
          </article>
        ))}
      </div>

      <section className="sirah-after" aria-label="After the Prophet">
        <h2>After the Prophet ﷺ — the Rightly Guided Caliphs</h2>
        <div className="sirah-era-grid">
          {CALIPHS.map((c) => (
            <article key={c.name} className="sirah-era-card namets-glass-soft">
              <span>{c.period}</span><strong>{c.name}</strong><p>{c.points}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="sirah-after" aria-label="Empires">
        <h2>Empires &amp; turning points</h2>
        <div className="sirah-era-grid">
          {EMPIRES.map((c) => (
            <article key={c.name} className="sirah-era-card namets-glass-soft">
              <span>{c.period}</span><strong>{c.name}</strong><p>{c.points}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="sirah-after" aria-label="Golden age scholars">
        <h2>The Golden Age of scholars (c. 786–1258)</h2>
        <p className="sirah-note">Scholars of the Islamic world translated Greek, Persian and Indian works into Arabic, then added original work. These figures were of Persian, Central Asian and Andalusian origin among others — scholars of the Islamic world. Sources: the guide §14; Jim al-Khalili, <i>Pathfinders</i> [T].</p>
        <div className="sirah-scholars">
          {GOLDEN_AGE.map((s) => (
            <article key={s.name} className="namets-glass-soft sirah-scholar">
              <strong>{s.name}</strong><span>{s.field}</span><p>{s.knownFor}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="sirah-after" aria-label="West Africa">
        <h2>Islam in West Africa &amp; Hausaland</h2>
        <p className="sirah-note">The history closest to our own audience — Kanem, Kano, Katsina, and the Sokoto Caliphate of Usman dan Fodio. Verify details against Murray Last&apos;s <i>Sokoto Caliphate</i>, Hunwick&apos;s <i>Arabic Literature of Africa</i> and the <i>Kano Chronicle</i> [T].</p>
        <ol className="wa-timeline">
          {WEST_AFRICA.map((w) => (
            <li key={w.date + w.title}>
              <span>{w.date}</span>
              <div><strong>{w.title}</strong><p>{w.detail}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="sirah-foot">
        <p>
          <Icon name="scroll" size={15} /> Read the full story in the Study Hub (Level 6: History &amp; Civilization), or listen to the Qur&apos;an passages themselves in the{' '}
          <Link to="/islam/quran">Quran reader</Link>.
        </p>
      </footer>
    </div>
  )
}
