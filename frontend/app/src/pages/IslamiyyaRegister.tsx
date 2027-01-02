import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useCachedData } from '../lib/cache'
import { apiIslamiyya, apiProfile, IslamiyyaPayload } from '../lib/api'
import { useAuth } from '../lib/auth'

function cookie(n: string): string {
  const m = document.cookie.match(new RegExp('(^|; )' + n + '=([^;]*)'))
  return m ? decodeURIComponent(m[2]) : ''
}

const EMPTY = {
  name: '', email: '', gender: '', phone: '', department: '',
  registration_number: '', level: 'beginner', other_course: '',
}

export default function IslamiyyaRegister() {
  const { data } = useCachedData<IslamiyyaPayload>('islamiyya', apiIslamiyya)
  const { user } = useAuth()
  const [form, setForm] = useState(EMPTY)
  const [courses, setCourses] = useState<number[]>([])
  const [photo, setPhoto] = useState<File | null>(null)
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)

  // Signed-in students: prefill from their NAMETS profile.
  useEffect(() => {
    if (!user) return
    apiProfile().then((d) => {
      const p = d.profile
      setForm((f) => ({
        ...f,
        name: f.name || p.full_name || '',
        email: f.email || p.email || '',
        phone: f.phone || p.phone_number || '',
        department: f.department || p.department?.name || '',
        registration_number: f.registration_number || p.matric_number || '',
        gender: f.gender || p.gender || '',
      }))
    }).catch(() => {})
  }, [user])

  if (data && !data.open) {
    return (<>
      <PageHero badge="NAMETS Islamiyya" title="Registration Closed" />
      <div className="empty-state glass card-reveal">
        <span className="empty-state-icon">🕌</span>
        <h3>Registration is not open right now</h3>
        <p>
          {data.settings?.academic_session
            ? `The ${data.settings.academic_session} session registration is closed.`
            : 'Please check back soon.'}
        </p>
        <Link to="/academics/islamiyya/status" className="btn btn-secondary">Check my status</Link>
      </div>
    </>)
  }

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    const body = new FormData()
    Object.entries(form).forEach(([k, v]) => body.append(k, v))
    courses.forEach((id) => body.append('courses', String(id)))
    if (photo) body.append('photo', photo)

    const res = await fetch('/academics/islamiyya/register/', {
      method: 'POST',
      headers: { 'X-CSRFToken': cookie('csrftoken') },
      body,
      redirect: 'manual',
    })
    if (res.type === 'opaqueredirect' || res.status === 302) {
      setDone(true)
      setMessage('Registration received! Continue to payment to complete your application.')
    } else if (res.status === 429) {
      setMessage('Too many attempts. Please wait a few minutes and try again.')
    } else {
      setMessage('Please check the form: some fields are missing or invalid.')
    }
  }

  return (<>
    <PageHero badge="NAMETS Islamiyya" title="Islamiyya Registration"
              subtitle={data?.settings?.academic_session
                ? `Session ${data.settings.academic_session}`
                : 'Register for our structured Islamic classes.'} />
    {data?.settings?.registration_fee && Number(data.settings.registration_fee) > 0 && (
      <p className="card-meta">Registration fee: ₦{Number(data.settings.registration_fee).toLocaleString()}</p>
    )}
    {data?.settings?.instructions && (
      <div className="glass-card card-reveal"><div className="card-body">
        <p className="card-desc">{data.settings.instructions}</p>
      </div></div>
    )}

    <div className="glass-card card-reveal form-shell">
      <form className="card-body" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input placeholder="Full name *" aria-label="Full name *" required value={form.name} onChange={set('name')} />
        <input type="email" placeholder="Email *" aria-label="Email *" required value={form.email} onChange={set('email')} />
        <select required value={form.gender} onChange={set('gender')}>
          <option value="">Gender *</option>
          {data?.genders.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input placeholder="Phone *" aria-label="Phone *" required value={form.phone} onChange={set('phone')} />
        <input placeholder="Department" aria-label="Department" value={form.department} onChange={set('department')} />
        <input placeholder="Registration number *" aria-label="Registration number *" required value={form.registration_number} onChange={set('registration_number')} />
        <select required value={form.level} onChange={set('level')}>
          {data?.levels.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <label>Photo (optional)
          <input type="file" accept="image/*"
                 onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        <fieldset>
          <legend>Courses</legend>
          {data?.courses.map((c) => (
            <label key={c.id} style={{ display: 'block' }}>
              <input type="checkbox" checked={courses.includes(c.id)}
                     onChange={(e) => setCourses(e.target.checked
                       ? [...courses, c.id]
                       : courses.filter((x) => x !== c.id))} /> {c.name}
            </label>
          ))}
        </fieldset>
        <input placeholder="Other course (not listed)" aria-label="Other course (not listed)" value={form.other_course} onChange={set('other_course')} />
        <button type="submit" className="btn btn-primary" disabled={done}>Register</button>
        {message && <p className={done ? 'subscription-note' : 'error'}>{message}</p>}
        {done && <Link to="/academics/islamiyya" className="btn btn-secondary">Continue to payment →</Link>}
      </form>
    </div>
    <div className="mt-md"><Link to="/academics/islamiyya" className="btn btn-link">← Back to Islamiyya</Link></div>
  </>)
}
