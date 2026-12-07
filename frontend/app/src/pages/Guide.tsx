import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'

const SECTIONS: { icon: string; title: string; to: string; cta: string; steps: string[] }[] = [
  {
    icon: '👤', title: '1. Create your account & complete your profile', to: '/signup', cta: 'Create an account',
    steps: [
      'Tap Sign in (top right) and choose “Continue with Google” or register with your email.',
      'On your dashboard, complete your full name, matric number, department, level, gender and phone — this links your results and applications to you automatically.',
    ],
  },
  {
    icon: '📬', title: '2. Manage your subscriptions', to: '/dashboard', cta: 'Open my dashboard',
    steps: [
      'In the Subscription card, choose what reaches you: announcements, events, or prayer-time changes.',
      'Results-release notices and class reminders appear under Notifications (bell at the top) — no email needed.',
    ],
  },
  {
    icon: '🎓', title: '3. Enrol in tutorials', to: '/academics/tutorials', cta: 'Browse tutorials',
    steps: [
      'Open a course and press “Enroll in this tutorial”.',
      'Your classes then appear under “Class Reminders” on your dashboard so you never miss a session.',
    ],
  },
  {
    icon: '🧠', title: '4. Practise with CBT', to: '/academics/cbt', cta: 'Start CBT practice',
    steps: [
      'Choose a course, difficulty and number of questions — every test is randomised.',
      'Scores save to your dashboard (CBT Results) until you clear them with the Clear button.',
    ],
  },
  {
    icon: '📊', title: '5. Check your results', to: '/academics/exams', cta: 'Open the Exam Centre',
    steps: [
      'Your exam results, competition positions and purchases appear on your dashboard automatically once published.',
      'Use “Print results” to keep a copy. Everyone can also browse the public Exam Centre.',
    ],
  },
  {
    icon: '📖', title: '6. Register for Islamiyya', to: '/academics/islamiyya/register', cta: 'Register for Islamiyya',
    steps: [
      'Registration opens each session — your application ID and pending/paid status stay on your dashboard.',
      'Check your status any time, even without an account, on the Islamiyya status page.',
    ],
  },
  {
    icon: '🙋', title: '7. Apply — tutor or membership', to: '/dashboard', cta: 'See open applications',
    steps: [
      'When tutor or membership applications are open, the Quick Actions tiles on your dashboard say “● Open”.',
      'Your application status and dates are tracked under “Applications” on your dashboard.',
    ],
  },
  {
    icon: '🏛️', title: '8. Executives: the Exco Panel', to: '/dashboard', cta: 'Go to my dashboard',
    steps: [
      'Office holders see “🏛️ Exco Panel” in their account menu — that opens the NAMETS Exco admin panel.',
      'There you grant offices to existing members, manage the Data Centre, tutorial rosters and site content.',
    ],
  },
]

export default function Guide() {
  return (
    <>
      <PageHero badge="Student Guide" title="How NAMETS Works"
        subtitle="Everything you can do with your account, step by step. New here? Start at step 1." />
      {SECTIONS.map((s) => (
        <div key={s.title} className="glass-card card-reveal mt-md">
          <div className="card-body">
            <h3 className="card-title">{s.icon} {s.title}</h3>
            <ol className="guide-steps">
              {s.steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
            <div className="mt-md">
              <Link to={s.to} className="btn btn-primary btn-sm">{s.cta} →</Link>
            </div>
          </div>
        </div>
      ))}
      <p className="card-desc mt-lg" style={{ textAlign: 'center' }}>
        Still stuck? <Link to="/ask">Ask a question</Link> and the NAMETS team will answer on your dashboard.
      </p>
    </>
  )
}
