import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { TutorialVideoCard, VideoModal, useTutorialVideos } from '../components/VideoKit'
import type { IslamVideoItem } from '../lib/islam'
import { liveGuide, type LiveTour } from '../lib/liveGuide'
import './tutorialVideos.css'
import '../styles/Guide.css'

const SECTIONS: { title: string; to: string; cta: string; steps: string[] }[] = [
  {
    title: 'Create your account & complete your profile', to: '/signup', cta: 'Create an account',
    steps: [
      'Tap Sign in (top right) and choose “Continue with Google” or register with your email.',
      'On your dashboard, complete your full name, matric number, department, level, gender and phone so that it links your results and applications to you automatically.',
    ],
  },
  {
    title: 'Manage your subscriptions', to: '/dashboard', cta: 'Open my dashboard',
    steps: [
      'In the Subscription card, choose what reaches you: announcements, events, or prayer-time changes.',
      'Results-release notices and class reminders appear under Notifications (bell at the top) without any email.',
    ],
  },
  {
    title: 'Enrol in tutorials', to: '/academics/tutorials', cta: 'Browse tutorials',
    steps: [
      'Open a course and press “Register for this tutorial”.',
      'Your classes then appear under “Class Reminders” on your dashboard so you never miss a session.',
    ],
  },
  {
    title: 'Practise with CBT', to: '/academics/cbt', cta: 'Start CBT practice',
    steps: [
      'Choose a course, difficulty and number of questions. Every test is different.',
      'Scores save to your dashboard (CBT Results) until you clear them with the Clear button.',
    ],
  },
  {
    title: 'Check your results', to: '/academics/exams', cta: 'Open the Exam Centre',
    steps: [
      'Your exam results, competition positions and purchases appear on your dashboard automatically once published.',
      'Use “Print results” to keep a copy. Everyone can also browse the public Exam Centre.',
    ],
  },
  {
    title: 'Register for Islamiyya', to: '/academics/islamiyya/register', cta: 'Register for Islamiyya',
    steps: [
      'Registration opens each session. Your application ID and pending/paid status stay on your dashboard.',
      'Check your status any time, even without an account, on the Islamiyya status page.',
    ],
  },
  {
    title: 'Apply to be a tutor or a member', to: '/dashboard', cta: 'See open applications',
    steps: [
      'When tutor or membership applications are open, the Quick Actions tiles on your dashboard say “Open”.',
      'Your application status and dates are tracked under “Applications” on your dashboard.',
    ],
  },
  {
    title: 'Executives: your dashboard', to: '/dashboard', cta: 'Go to my dashboard',
    steps: [
      'Office holders see “Exco Panel” in their account menu. It opens the executive dashboard.',
      'Every page there has its own live guides. Open the compass button at the bottom of the screen.',
    ],
  },
]

type Player = Awaited<ReturnType<typeof liveGuide>>

export default function Guide() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [playing, setPlaying] = useState<IslamVideoItem | null>(null)
  const [player, setPlayer] = useState<Player | null>(null)
  const [failed, setFailed] = useState(false)
  const [, refresh] = useState(0)
  const q = query.trim()
  const { loading, error, videos, categories } = useTutorialVideos(q, category)

  useEffect(() => {
    liveGuide().then(setPlayer).catch(() => setFailed(true))
    const again = () => refresh((n) => n + 1)
    window.addEventListener('namets:guide', again)
    return () => window.removeEventListener('namets:guide', again)
  }, [])

  const all = player?.list() ?? []
  const tours = q && player ? all.filter((t) => player.match(t, q)) : all
  const done = player?.done() ?? []
  const groups = [...new Set(tours.map((t) => t.group))]
  const written = SECTIONS.filter((s) => !q || `${s.title} ${s.steps.join(' ')}`.toLowerCase().includes(q.toLowerCase()))
  const finished = all.filter((t) => done.includes(t.id)).length

  return (
    <div className="gd">
      <PageHero badge="Student guide" title="How can we help?"
        subtitle="Watch a short video, or start a live guide and see it done on the real page.">
        <label className="gd-find">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try results, profile or Quran" aria-label="Search videos and guides" />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search">×</button>}
        </label>
      </PageHero>

      <section id="tutorial-videos" className="gd-part" aria-labelledby="gd-videos">
        <div className="gd-head">
          <h2 id="gd-videos">Tutorial videos</h2>
          {categories.length > 1 && (
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter videos by category">
              <option value="">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <Link to="/tutorial-videos">All videos</Link>
        </div>
        {loading ? <div className="vk-grid" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="tv-skeleton" />)}</div>
          : error ? <p className="gd-note">The videos did not load. Check your connection and reload the page. The live guides below still work.</p>
          : videos.length ? <div className="vk-grid guide-tut-embed">{videos.slice(0, q ? 9 : 3).map((v) => <TutorialVideoCard key={v.id} video={v} onPlay={setPlaying} />)}</div>
          : <p className="gd-note">{q || category ? 'No video matches that.' : 'No videos yet.'} The live guides below show every step on the real page.</p>}
      </section>

      <section className="gd-part" aria-labelledby="gd-live">
        <div className="gd-head">
          <h2 id="gd-live">Live guides</h2>
          {!!finished && !q && <span>{finished} of {all.length} finished</span>}
        </div>
        <p className="gd-lead">A guide opens the page, moves the pointer and explains as it goes. Pause it, go back, or press “Let me do it” and take over. It never sends, pays or deletes anything for you.</p>
        {failed && <p className="gd-note" role="alert">The live guides did not load. Check your connection and reload the page.</p>}
        {!player && !failed && <div className="gd-list" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="gd-wait" />)}</div>}
        {player && !tours.length && <p className="gd-note">No guide matches “{q}”. <Link to="/ask">Ask the team</Link> and we will help you.</p>}
        {groups.map((g) => (
          <div key={g} className="gd-group">
            <h3>{g}</h3>
            <ul className="gd-list">
              {tours.filter((t) => t.group === g).map((t) => <Tour key={t.id} tour={t} time={player!.time(t)} done={done.includes(t.id)} start={(m) => player!.start(t.id, m)} />)}
            </ul>
          </div>
        ))}
      </section>

      {!!written.length && (
        <section className="gd-part" aria-labelledby="gd-written">
          <div className="gd-head"><h2 id="gd-written">Read it instead</h2></div>
          {written.map((s) => (
            <details key={s.title} className="gd-read">
              <summary>{s.title}</summary>
              <ol className="guide-steps">{s.steps.map((step) => <li key={step}>{step}</li>)}</ol>
              <Link to={s.to} className="btn btn-secondary btn-sm">{s.cta}</Link>
            </details>
          ))}
        </section>
      )}
      <p className="gd-foot">Still stuck? <Link to="/ask">Ask a question</Link> and the team will answer on your dashboard.</p>
      <VideoModal video={playing} onClose={() => setPlaying(null)} />
    </div>
  )
}

function Tour({ tour, time, done, start }: { tour: LiveTour; time: string; done: boolean; start: (mode: 'watch' | 'try') => void }) {
  return (
    <li className={`gd-tour${done ? ' is-done' : ''}`}>
      <div>
        <strong>{tour.title}</strong>
        <p>{tour.sum}</p>
        <small>{tour.steps.length} steps, {time}{done ? ', finished' : ''}</small>
      </div>
      <div className="gd-acts">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => start('watch')} aria-label={`Show me: ${tour.title}`}>Show me</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => start('try')} aria-label={`Let me do it: ${tour.title}`}>Let me do it</button>
      </div>
    </li>
  )
}
