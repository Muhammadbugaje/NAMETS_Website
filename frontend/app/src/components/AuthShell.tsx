import { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell">
      <aside className="auth-art" aria-hidden="true">
        <img className="auth-art-seal" src="/static/images/logo/namets-watermark.svg" alt="" />
        <div className="auth-art-inner">
          <span className="auth-art-badge">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</span>
          <h2>Knowledge, faith<br />&amp; community</h2>
          <p>
            Your NAMETS dashboard brings everything together — exam results,
            tutorial classes, subscriptions, applications and reminders.
          </p>
          <ul className="auth-art-list">
            <li>📊 Your results &amp; CBT scores, until you clear them</li>
            <li>🎓 Tutorial enrolment with class reminders</li>
            <li>📬 Announcement, event &amp; prayer-time updates</li>
            <li>🛍️ Purchases, applications and answers to your questions</li>
          </ul>
          <p className="auth-art-verse">
            “And Allah knows, while you do not know.” <span>— Al-Baqarah 2:216</span>
          </p>
        </div>
      </aside>
      <section className="auth-panel">
        <Link to="/" className="auth-back-home">← Back to Home</Link>
        <div className="auth-panel-card glass-card">
          <div className="auth-panel-brand">
            <span className="brand-logo has-dark"><img src="/static/images/logo/namets-mark.svg" className="brand-logo__img brand-logo__light logo-icon" alt="" /><img src="/static/images/logo/namets-mark-light.svg" className="brand-logo__img brand-logo__dark logo-icon" alt="" /></span>
            <span>NAMETS</span>
          </div>
          {children}
        </div>
        <p className="auth-panel-foot">
          National Association of Muslim Engineering and Technology Students · ABU Zaria
        </p>
      </section>
    </div>
  )
}
