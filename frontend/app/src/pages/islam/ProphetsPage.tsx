import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import { PROPHETS, Prophet, nextProphet, prevProphet, prophetBySlug } from './prophetsData'
import Narrator, { NarratorSegment } from './Narrator'
import TreeIntro from './TreeIntro'
import ProphetScene from './ProphetScenes'
import Icon from './Icon'

/* -------------------------------------------------------------- index */
export function ProphetsIndex() {
  const [selected, setSelected] = useState<Prophet | null>(null)
  const [lang, setLang] = useState<'en' | 'ar'>('en')

  return (
    <div className="islam-fade prophets-page">
      <div className="prophets-hero">
        <div>
          <span className="islam-eyebrow">The 25 prophets · قصص الأنبياء</span>
          <h2>Stories of the Prophets</h2>
          <p>
            The Qur&apos;an names twenty-five prophets, each sent to call people to the worship of
            Allah alone. Their stories — adapted from Ibn Kathir&apos;s <i>Stories of the Prophets</i>
            with references from the Qur&apos;an and ḥadīth — carry lessons in patience, trust and
            courage for every generation. Listen with your narrator, or read scene by scene.
          </p>
          <div className="prophets-hero-actions">
            <div className="quran-seg" role="group" aria-label="Story language">
              <button type="button" aria-pressed={lang === 'en'} className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>English narration</button>
              <button type="button" aria-pressed={lang === 'ar'} className={lang === 'ar' ? 'active' : ''} onClick={() => setLang('ar')}>Arabic narration</button>
            </div>
            <span className="prophets-hero-note"><Icon name="volume" size={14} /> Real voices, every scene narrated</span>
          </div>
        </div>
      </div>

      <TreeIntro onSelect={setSelected} />

      <div className="prophets-grid" aria-label="All prophets">
        {PROPHETS.map((p) => (
          <button key={p.slug} type="button" className={`prophet-tile${p.ululAzm ? ' is-gold' : ''}`} onClick={() => setSelected(p)}>
            <span className="prophet-tile-num" style={{ background: p.color }}>{p.order}</span>
            <span className="prophet-tile-main">
              <strong>{p.name_en} <span className="prophet-tile-ar" dir="rtl">{p.name_ar}</span></strong>
              <small>{p.relation}</small>
              <span>{p.tagline}</span>
            </span>
            <span className="prophet-tile-scene" aria-hidden="true">{p.sceneTitle}</span>
            {p.ululAzm && <span className="prophet-tile-gold" title="Ulul ʿAzm — messenger of firm resolve">✦</span>}
          </button>
        ))}
      </div>

      {selected && (
        <div className="prophet-modal-scrim" onClick={() => setSelected(null)}>
          <div className="prophet-modal namets-glass" role="dialog" aria-label={`${selected.name_en} story`} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="prophet-modal-close" onClick={() => setSelected(null)} aria-label="Close">×</button>
            <div className="prophet-modal-scene"><ProphetScene kind={selected.scenes[0]?.kind ?? 'generic'} caption={selected.sceneTitle} /></div>
            <div className="prophet-modal-body">
              <span className="islam-eyebrow">{selected.order} · {selected.relation}{selected.ululAzm ? ' · Ulul ʿAzm ✦' : ''}</span>
              <h3>{selected.name_en} <span dir="rtl">{selected.name_ar}</span></h3>
              <p className="prophet-modal-tag">{selected.tagline}</p>
              <p>{selected.bio}</p>
              <div className="prophet-modal-actions">
                <Link to={`/islam/prophets/${selected.slug}`} className="islam-btn primary" onClick={() => setSelected(null)}>
                  <Icon name="play" size={15} /> Step into his story {lang === 'ar' ? '(Arabic)' : ''}
                </Link>
                <button type="button" className="islam-btn ghost" onClick={() => setSelected(null)}>Keep browsing</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------- detail */
const ARABIC_OPENERS = [
  'بسم الله الرحمن الرحيم. كان يا ما كان، في قديم الزمان كانت قصة نبي من أنبياء الله',
  'وفي القرآن الكريم يقص الله علينا قصته لنأخذ منها العبرة والعظة',
  'وتستمر القصة بما أخبرنا الله به في كتابه الكريم',
]

const MOODS = ['warm', 'serious', 'awe', 'happy', 'sad', 'warm'] as const

export function ProphetStoryPage() {
  const { slug = '' } = useParams()
  const prophet = prophetBySlug(slug)
  const [lang, setLang] = useState<'en' | 'ar'>('en')
  const [sceneIdx, setSceneIdx] = useState(0)
  const [quizDone, setQuizDone] = useState(false)
  const [quizAnswers, setQuizAnswers] = useState<(string | null)[]>([])
  const sceneRefs = useRef<(HTMLElement | null)[]>([])
  const mainRef = useRef<HTMLDivElement | null>(null)

  const hadiths = useCachedData(
    `islam:hadith:collections`,
    () => apiIslam.hadithCollections(),
  )
  void hadiths

  useEffect(() => {
    setSceneIdx(0)
    setQuizDone(false)
    setQuizAnswers([])
    window.scrollTo({ top: 0 })
  }, [slug])

  const segments: NarratorSegment[] = useMemo(() => {
    if (!prophet) return []
    const intro = lang === 'ar'
      ? `${ARABIC_OPENERS[0]}. إنه ${prophet.name_en}، عليه السلام. ${prophet.bio}`
      : `Once upon a time, in a land long ago, there lived a prophet of Allah. His name was ${prophet.name_en} — peace be upon him. ${prophet.bio}`
    const parts: NarratorSegment[] = [{ text: intro, arabicText: `${ARABIC_OPENERS[0]}. ${prophet.name_ar} عليه السلام.`, mood: 'warm' }]
    prophet.story.forEach((para, i) => {
      parts.push({
        text: para,
        arabicText: `${ARABIC_OPENERS[1 + (i % 2)]}. ${para}`,
        mood: MOODS[i % MOODS.length],
      })
    })
    parts.push({
      text: `And the lessons we carry away from ${prophet.name_en} are these: ${prophet.lessons.join('. ')}. Wallahu a'lam — Allah knows best.`,
      arabicText: 'والله أعلم. ونسأل الله أن ينفعنا بقصص الأنبياء وأن يجعلنا من الصابرين.',
      mood: 'warm',
    })
    return parts
  }, [prophet, lang])

  const onSegment = useCallback((i: number) => {
    setSceneIdx(i)
    const el = sceneRefs.current[i]
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [])

  if (!prophet) {
    return (
      <div className="islam-fade">
        <div className="islam-empty">
          <strong>Story not found</strong>
          <p><Link to="/islam/prophets">Back to all 25 prophets</Link>.</p>
        </div>
      </div>
    )
  }

  const prev = prevProphet(prophet.slug)
  const next = nextProphet(prophet.slug)
  const quiz = buildQuiz(prophet)
  const quizScore = quizAnswers.filter((a, i) => a === quiz[i]?.answer).length

  return (
    <div className="islam-fade prophet-story" ref={mainRef}>
      <div className="prophet-crumb">
        <Link to="/islam/prophets">Prophets</Link>
        <span>/</span>
        <span>{prophet.order}. {prophet.name_en}</span>
        <span className="prophet-crumb-spacer" />
        <div className="quran-seg" role="group" aria-label="Narration language">
          <button type="button" aria-pressed={lang === 'en'} className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>English</button>
          <button type="button" aria-pressed={lang === 'ar'} className={lang === 'ar' ? 'active' : ''} onClick={() => setLang('ar')}>العربية</button>
        </div>
      </div>

      <header className="prophet-story-head">
        <div className="prophet-story-head-text">
          <span className="islam-eyebrow">{prophet.order} of 25 · {prophet.relation}{prophet.ululAzm ? ' · Ulul ʿAzm ✦' : ''}</span>
          <h2>{prophet.name_en} <span dir="rtl" className="prophet-story-ar">{prophet.name_ar}</span>{prophet.biblical && <small> ({prophet.biblical})</small>}</h2>
          <p className="prophet-story-tag">{prophet.tagline}</p>
          <p className="prophet-story-meaning"><b>{prophet.meaning}</b> · Sent to: {prophet.people} · {prophet.period}</p>
          <div className="prophet-refs">
            {prophet.quranRefs.map((r) => (
              <span key={r} className="islam-chip gold" title="Qur'an reference [Q]">Q {r}</span>
            ))}
          </div>
        </div>
        <div className="prophet-story-head-scene">
          <ProphetScene kind={prophet.scenes[0]?.kind ?? 'generic'} caption={prophet.sceneTitle} />
        </div>
      </header>

      <Narrator segments={segments} lang={lang} onSegmentChange={onSegment} />

      <div className="prophet-scenes">
        {prophet.story.map((para, i) => {
          const scene = prophet.scenes[i % prophet.scenes.length]
          const segIndex = i + 1
          return (
            <section key={i}
                     ref={(el) => { sceneRefs.current[segIndex] = el }}
                     className={`prophet-scene-card${sceneIdx === segIndex ? ' is-narrating' : ''}`}
                     aria-label={`Scene ${i + 1}: ${scene.caption}`}>
              <div className="prophet-scene-media">
                <ProphetScene kind={scene.kind} caption={scene.caption} active={sceneIdx === segIndex || Math.abs(sceneIdx - segIndex) <= 1} />
              </div>
              <div className="prophet-scene-body">
                <span className="prophet-scene-kicker">Scene {i + 1} · {scene.caption}</span>
                <p>{para}</p>
              </div>
            </section>
          )
        })}
      </div>

      <section className="prophet-lessons namets-glass-soft" aria-label="Lessons">
        <h3>Five lessons for today</h3>
        <ol>
          {prophet.lessons.map((l) => <li key={l}>{l}</li>)}
        </ol>
        <p className="prophet-age"><b>Age &amp; death:</b> {prophet.ageNote}</p>
        <p className="prophet-sources">
          <b>Sources:</b> Qur&apos;an references above [Q] · story details from classical tradition [T] —
          Ibn Kathir, <i>Qisas al-Anbiya</i>; al-Tabari; al-Tha&apos;labi. Ages marked [T] differ between scholars.
        </p>
      </section>

      <section className="prophet-quiz namets-glass-soft" aria-label="Quick check">
        <h3>Quick check — did the story stay with you?</h3>
        {!quizDone ? (
          <div className="prophet-quiz-list">
            {quiz.map((qq, qi) => (
              <fieldset key={qi} className="prophet-quiz-item">
                <legend>{qi + 1}. {qq.q}</legend>
                <div className="prophet-quiz-opts">
                  {qq.options.map((o) => (
                    <button key={o} type="button"
                            aria-pressed={quizAnswers[qi] === o}
                            className={quizAnswers[qi] === o ? 'active' : ''}
                            onClick={() => { const next = [...quizAnswers]; next[qi] = o; setQuizAnswers(next) }}>
                      {o}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
            <button type="button" className="islam-btn primary" disabled={quizAnswers.filter(Boolean).length < quiz.length}
                    onClick={() => setQuizDone(true)}>
              Check my answers
            </button>
          </div>
        ) : (
          <div className="prophet-quiz-result" role="status">
            <p className={quizScore >= 4 ? 'pass' : ''}>
              {quizScore >= 4 ? 'Masha Allah! 🌟' : 'Good effort — re-read the scenes and try again.'}{' '}
              You scored <b>{quizScore} of {quiz.length}</b>.
            </p>
            <ul>
              {quiz.map((qq, qi) => (
                <li key={qi} className={quizAnswers[qi] === qq.answer ? 'ok' : 'bad'}>
                  {qq.q} — <b>{qq.answer}</b>
                </li>
              ))}
            </ul>
            <button type="button" className="islam-btn ghost" onClick={() => { setQuizDone(false); setQuizAnswers([]) }}>Try again</button>
          </div>
        )}
      </section>

      <nav className="prophet-prevnext" aria-label="Previous and next prophet">
        {prev ? (
          <Link to={`/islam/prophets/${prev.slug}`} className="islam-btn ghost prophet-nav-btn">
            <Icon name="arrow-left" size={15} /> Previous: {prev.name_en} <span dir="rtl">{prev.name_ar}</span>
          </Link>
        ) : <span className="islam-btn ghost prophet-nav-btn is-disabled">← Previous</span>}
        <Link to="/islam/prophets" className="islam-btn ghost prophet-nav-btn">All 25 prophets</Link>
        {next ? (
          <Link to={`/islam/prophets/${next.slug}`} className="islam-btn ghost prophet-nav-btn">
            Next: {next.name_en} <span dir="rtl">{next.name_ar}</span> <Icon name="arrow-right" size={15} />
          </Link>
        ) : <Link to="/islam/sirah" className="islam-btn primary prophet-nav-btn">Continue to the Seerah →</Link>}
      </nav>
    </div>
  )
}

/* -------------------------------------------------------------- quiz */
interface QuizQ { q: string; options: string[]; answer: string }

function buildQuiz(p: Prophet): QuizQ[] {
  const others = PROPHETS.filter((x) => x.slug !== p.slug)
  const pick = (n: number) => others[(p.order * 7 + n * 11) % others.length].name_en
  return [
    {
      q: `Which prophet's story did you just read?`,
      options: [pick(1), p.name_en, pick(2)],
      answer: p.name_en,
    },
    {
      q: `According to the Qur'an, which verse passage tells part of ${p.name_en}'s story?`,
      options: [p.quranRefs[0], pick(3), pick(4)],
      answer: p.quranRefs[0],
    },
    {
      q: `What was ${p.name_en} sent to call people to?`,
      options: ['Worship of Allah alone', 'Building great cities', 'Following new customs'],
      answer: 'Worship of Allah alone',
    },
    {
      q: `Which lesson opens this story's lessons?`,
      options: [p.lessons[0], 'Wealth guarantees success', 'Silence is always safest'],
      answer: p.lessons[0],
    },
    {
      q: `How is information beyond the Qur'an labelled in this story?`,
      options: ['[T] tradition', 'Always [Q] Qur\'an', 'Never checked'],
      answer: '[T] tradition',
    },
  ]
}
