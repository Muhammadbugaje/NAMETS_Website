import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useAuth } from '../lib/auth'
import { accessToken } from '../lib/supabase'
import { apiSaveSettings, apiSettings, SettingsPayload } from '../lib/api'

const LABELS: Record<string, string> = {
  profile: 'My Profile', subscription: 'Subscription', notifications: 'Notifications',
  pinned_events: 'Pinned Events',
  cbt_attempts: 'CBT Results', tutorials: 'My Tutorials', class_reminders: 'Class Reminders',
  exam_results: 'Exam Results', competition_results: 'Competition Results',
  purchases: 'Purchases', applications: 'Applications', questions: 'My Questions',
}

export default function Settings() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState<SettingsPayload | null>(null)
  const [sections, setSections] = useState<Record<string, boolean>>({})
  const [saved, setSaved] = useState('')

  useEffect(() => { if (ready && !user) navigate('/login') }, [ready, user, navigate])
  useEffect(() => {
    accessToken().then((t) => {
      if (!t) return
      apiSettings().then((d) => { setData(d); setSections(d.dashboard_sections) })
    })
  }, [user])

  async function save() {
    const r = await apiSaveSettings(sections)
    setSaved(r.saved ? 'Saved. Your dashboard now shows only what you selected.' : 'Could not save.')
  }

  return (
    <>
      <PageHero badge="Account" title="Settings"
                subtitle="Control what appears on your dashboard and how the app behaves." />
      <div className="glass-card card-reveal" style={{ maxWidth: 640 }}>
        <div className="card-body">
          <h3 className="card-title">Profile</h3>
          <p className="card-desc">
            {data?.profile.full_name || user?.email}<br />
            {data?.profile.department && <>{data.profile.department} · </>}
            {data?.profile.level && <>Level {data.profile.level} · </>}
            {data?.profile.matric_number && <>Matric {data.profile.matric_number}</>}
          </p>
          <a href="/accounts/profile/" className="btn btn-primary btn-sm">Edit Profile on NAMETS</a>

          <h3 className="card-title mt-lg">Dashboard sections</h3>
          <p className="card-desc">Turn off anything you don't want to see on your dashboard.</p>
          {data?.sections.map((key) => (
            <label key={key} style={{ display: 'block', margin: '6px 0' }}>
              <input type="checkbox" checked={sections[key] ?? true}
                     onChange={(e) => setSections({ ...sections, [key]: e.target.checked })} />{' '}
              {LABELS[key] || key}
            </label>
          ))}
          <button className="btn btn-primary mt-md" onClick={save}>Save preferences</button>
          {saved && <p className="subscription-note">{saved}</p>}
        </div>
      </div>
    </>
  )
}
