import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'

/**
 * Quran & science: verses that invite looking at the heavens, the earth
 * and the human being — what they say, and what observatories measured
 * centuries later. Presented as reflection (tadabbur), with sources named.
 */

function Starfield() {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let raf = 0
    let w = 0
    let h = 0
    const stars: { x: number; y: number; r: number; p: number; s: number }[] = []
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      w = canvas.width = Math.max(300, Math.floor(rect.width))
      h = canvas.height = Math.max(180, Math.floor(rect.height))
      stars.length = 0
      for (let i = 0; i < 160; i++) {
        stars.push({
          x: Math.random() * w, y: Math.random() * h,
          r: Math.random() * 1.6 + 0.3, p: Math.random() * Math.PI * 2,
          s: 0.4 + Math.random() * 1.4,
        })
      }
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h)
      for (const star of stars) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(star.p + t / 900 * star.s))
        ctx.globalAlpha = a
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])
  return <canvas ref={ref} className="science-sky" aria-hidden="true" />
}

interface Topic {
  title: string
  ref: string
  verse: string
  body: string
  later: string
  img?: string
  imgAlt?: string
  imgCredit?: string
}

const TOPICS: Topic[] = [
  {
    title: 'The expanding heaven',
    ref: '51:47',
    verse: '“We built the heaven with power, and indeed, We are expanding it.”',
    body: 'The verse speaks of the heaven being actively stretched. Classical commentators read it as God’s vast power over creation.',
    later: 'In 1929 Edwin Hubble showed distant galaxies receding — space itself expands. Satellite measurements (COBE, WMAP, Planck) have since mapped that expansion across 13.8 billion years of cosmic history.',
    img: 'https://images-assets.nasa.gov/image/PIA12110/PIA12110~medium.jpg',
    imgAlt: 'Hubble Deep Field — thousands of galaxies in a patch of sky',
    imgCredit: 'NASA / Hubble Deep Field (PIA12110)',
  },
  {
    title: 'Sirius — “Lord of Sirius”',
    ref: '53:49',
    verse: '“And that He is the Lord of Sirius.”',
    body: 'Sirius, in the constellation Canis Major, is the brightest star in our night sky — known to every desert traveller long before telescopes.',
    later: 'Sirius was found to wobble: Bessel predicted an unseen companion in 1844, and Alvan Graham Clark caught the faint white dwarf Sirius B in its glare in 1862. Hubble later photographed the pair — the brilliant giant and its dense ember companion, imaged at right.',
    img: 'https://upload.wikimedia.org/wikipedia/commons/f/f3/Sirius_A_and_B_Hubble_photo.jpg',
    imgAlt: 'Hubble Space Telescope photo of Sirius A and its white-dwarf companion Sirius B',
    imgCredit: 'NASA / Hubble — Sirius A & B',
  },
  {
    title: 'Al-Ṭāriq — the piercing star',
    ref: '86:1–3',
    verse: '“By the heaven and the piercing star — and what will make you know what the piercing star is? The star of piercing brightness.”',
    body: 'Classical commentators understood al-Ṭāriq as the bright morning star that “pierces” the night. The surah opens by swearing by a star whose nature challenges the listener to ask.',
    later: 'In 1967 Jocelyn Bell Burnell discovered pulsars — neutron stars sweeping lighthouse beams of radio light across the sky. The Crab Nebula pulsar (below, imaged by Hubble) pulses 30 times a second: a star you can, in a sense, be pierced by its beam. Modern readers reflect on the resonance; the classical meaning stands on its own.',
    img: 'https://images-assets.nasa.gov/image/PIA03606/PIA03606~medium.jpg',
    imgAlt: 'The Crab Nebula and its pulsar',
    imgCredit: 'NASA / Hubble — Crab Nebula (PIA03606)',
  },
  {
    title: 'Pairs upon pairs',
    ref: '51:49 · 36:36',
    verse: '“And of all things We created pairs, that you might remember.”',
    body: 'Long before biology, the Quran insists that duality is woven through creation — the heavens and earth are not singletons.',
    later: 'Science kept finding the pattern: male and female in plants and animals, electric positive and negative charges, matter and antimatter, and binary stars — most stars, Sirius included, travel in pairs.',
  },
  {
    title: 'Iron sent down',
    ref: '57:25',
    verse: '“…and We sent down iron, in which there is great military might for people and benefits for them.”',
    body: 'Iron is spoken of not as dug from the earth first, but as sent down — language that reads differently after astrophysics.',
    later: 'Iron atoms are forged inside massive stars and scattered by supernovae; much of Earth’s iron arrived in meteorites. Every iron atom in your blood was once inside a star.',
  },
  {
    title: 'A barrier between the seas',
    ref: '25:53 · 55:19–20',
    verse: '“He released the two seas, meeting side by side; between them is a barrier, so neither transgresses.”',
    body: 'River mouths pour fresh water into salt seas, and mariners have always noticed sharp boundaries where the two waters meet without mixing.',
    later: 'Oceanographers now chart estuarine haloclines — thin boundary layers where fresh and salt water run side by side, measured precisely only with modern salinity instruments.',
  },
  {
    title: 'Stages of our beginnings',
    ref: '23:12–14 · 96:2',
    verse: '“Then We made him a drop (nuṭfah) in a firm lodging; then We made the drop a clot (ʿalaqah)…”',
    body: 'The Quran describes human beginnings in a sequence of stages, using everyday words for earliest development — a drop, a clinging clot, a morsel-like form, bones clothed with flesh.',
    later: 'Embryology only became an observational science with the microscope in the 17th century, and developmental stages were mapped in the 19th–20th. The linguistic descriptions continue to invite study alongside the classical commentaries.',
  },
  {
    title: 'Fingertips, precisely rejoined',
    ref: '75:3–4',
    verse: '“Does man think that We will not assemble his bones? Yes — We are able to put together even his very fingertips.”',
    body: 'Answering those who doubted resurrection, the verse singles out the fingertips — the smallest, most detailed architecture of the human frame.',
    later: 'Fingerprint patterns were shown unique to each person only in the 19th century (Purkinje’s pattern study 1823; Herschel’s and Galton’s identification work by 1892). No two fingertips, even an identical twin’s, match.',
  },
  {
    title: 'The sun runs its course',
    ref: '36:38 · 21:33',
    verse: '“And the sun runs to its settled course…”',
    body: 'The sun is pictured in motion toward an appointed resting place, within a cosmos of measured orbits — “each swimming in an orbit”.',
    later: 'Astronomy now tracks the Sun orbiting the centre of the Milky Way at ~230 km/s, completing a lap in roughly 230 million years — a “settled course” measured, not guessed.',
    img: 'https://images-assets.nasa.gov/image/PIA04227/PIA04227~small.jpg',
    imgAlt: 'The Orion Nebula, a stellar nursery — bow shock imaged by Spitzer',
    imgCredit: 'NASA / Spitzer — Orion Nebula (PIA04227)',
  },
]

const SOURCES = [
  'NASA Image Library — images.nasa.gov (deep field PIA12110 · Orion PIA04227 · Crab Nebula PIA03606)',
  'NASA / ESA Hubble imagery — Sirius A & B (Wikimedia Commons, Hubble photo)',
  'Edwin Hubble’s velocity–distance relation (1929); COBE/WMAP/Planck mission results on cosmic expansion',
  'Bessel (1844) prediction and Clark (1862) discovery of Sirius B',
  'Hewish & Bell Burnell et al., discovery of pulsars (Nature, 1968)',
  'Galton, Finger Prints (1892); Purkinje (1823) on fingerprint patterns',
]

export default function QuranScience() {
  return (
    <div className="islam-fade">
      <div className="science-hero">
        <Starfield />
        <div className="science-hero-text">
          <span className="islam-eyebrow" style={{ color: '#d8c48c' }}>Quran &amp; Science</span>
          <h2>Signs in the heavens and the earth</h2>
          <p>
            “Indeed, in the creation of the heavens and the earth and the alternation of
            night and day are signs for people of understanding” (3:190). These cards set
            verses beside what observatories and laboratories later measured — offered as
            reflection, with sources named, not as claims beyond their evidence.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '18px 0 24px' }}>
        <Link to="/islam/quran" className="islam-btn primary">Read the verses</Link>
        <Link to="/islam/quran/history" className="islam-btn ghost">How the Quran came to us</Link>
      </div>

      <div className="science-grid">
        {TOPICS.map((topic) => (
          <article key={topic.title} className="islam-card science-card">
            {topic.img && (
              <figure className="science-fig">
                <img src={topic.img} alt={topic.imgAlt || ''} loading="lazy"
                     onError={(e) => { (e.currentTarget.parentElement as HTMLElement).style.display = 'none' }} />
                {topic.imgCredit && <figcaption>{topic.imgCredit}</figcaption>}
              </figure>
            )}
            <div className="science-card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
                <h3 style={{ margin: 0 }}>{topic.title}</h3>
                <span className="islam-chip gold">Quran {topic.ref}</span>
              </div>
              <p className="science-verse">{topic.verse}</p>
              <p>{topic.body}</p>
              <p className="science-later"><Icon name="sparkle" size={13} /> {topic.later}</p>
            </div>
          </article>
        ))}
      </div>

      <section className="islam-card" style={{ padding: '22px 24px', marginTop: 22 }}>
        <h3 style={{ marginTop: 0 }}>Sources &amp; images</h3>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.65, color: 'var(--is-muted)' }}>
          {SOURCES.map((s) => <li key={s}>{s}</li>)}
        </ul>
        <p style={{ fontSize: 12.5, color: 'var(--is-faint)', marginBottom: 0, marginTop: 14 }}>
          A note on method: classical commentaries explain these verses in their own terms;
          the scientific notes above record where later observation resonates with the text.
          NAMETS presents both, and leaves judgement to the reader’s reflection.
        </p>
      </section>
    </div>
  )
}
