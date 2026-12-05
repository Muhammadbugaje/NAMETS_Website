import { FormEvent, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useCachedData } from '../lib/cache'
import { apiApply, ApplyInfo } from '../lib/api'

function cookie(n: string): string {
  const m = document.cookie.match(new RegExp('(^|; )' + n + '=([^;]*)'))
  return m ? decodeURIComponent(m[2]) : ''
}

function useSubmit(url: string) {
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)
  async function post(fields: Record<string, string | string[]>) {
    const body = new URLSearchParams()
    Object.entries(fields).forEach(([k, v]) =>
      Array.isArray(v) ? v.forEach((x) => body.append(k, x)) : body.append(k, v))
    const res = await fetch(url, {
      method: 'POST', headers: { 'X-CSRFToken': cookie('csrftoken') },
      body, redirect: 'manual',
    })
    if (res.type === 'opaqueredirect' || res.status === 302) {
      setDone(true)
      setMessage('Application submitted. We will contact you soon, in shaa Allah.')
    } else if (res.status === 429) {
      setMessage('Too many attempts. Please wait a few minutes.')
    } else {
      setMessage('Please fill every required field correctly.')
    }
  }
  return { message, done, post }
}

export default function Apply() {
  const { type } = useParams()
  const isTutor = type !== 'membership'
  const { data } = useCachedData<ApplyInfo>('apply', apiApply)
  const [f, setF] = useState<Record<string, string>>({})
  const [skills, setSkills] = useState<number[]>([])
  const { message, done, post } = useSubmit(isTutor ? '/community/apply/tutor/' : '/community/apply/membership/')
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const open = isTutor ? data?.tutor_open : data?.membership_open
  if (data && !open) {
    return (<>
      <PageHero badge="NAMETS Community" title={isTutor ? 'Tutor Applications' : 'Membership Applications'} />
      <div className="empty-state glass card-reveal">
        <span className="empty-state-icon">📝</span>
        <h3>Applications are closed</h3>
        <p>Please check back later.</p>
      </div>
    </>)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (isTutor) {
      post({ name: f.name || '', reg_number: f.reg_number || '', department: f.department || '',
        cgpa: f.cgpa || '', email: f.email || '', phone: f.phone || '',
        strong_courses: f.strong_courses || '', preferred_course: f.preferred_course || '',
        comfort_level: f.comfort_level || '3', recommendations: f.recommendations || '',
        past_experience: f.past_experience || '', availability: f.availability || '' })
    } else {
      post({ name: f.name || '', email: f.email || '', phone: f.phone || '',
        gender: f.gender || 'M', reg_number: f.reg_number || '', department: f.department || '',
        islamic_knowledge: f.islamic_knowledge || 'beginner',
        quran_memorization: f.quran_memorization || 'none',
        other_skill: f.other_skill || '',
        how_work_with_people: f.how_work_with_people || '',
        recommendations: f.recommendations || '',
        skills: skills.map(String) })
    }
  }

  return (<>
    <PageHero badge="NAMETS Community" title={isTutor ? 'Apply as a Tutor' : 'Apply for Membership'}
              subtitle={isTutor ? data?.tutor_intro : data?.membership_intro} />
    <div className="glass-card card-reveal" style={{ maxWidth: 680 }}>
      <form className="card-body" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input placeholder="Full name *" required onChange={set('name')} />
        <input type="email" placeholder="Email *" required onChange={set('email')} />
        <input placeholder="Phone *" required onChange={set('phone')} />
        {isTutor ? (<>
          <input placeholder="Registration number *" required onChange={set('reg_number')} />
          <input placeholder="Department *" required onChange={set('department')} />
          <input placeholder="CGPA" onChange={set('cgpa')} />
          <input placeholder="Strong courses *" required onChange={set('strong_courses')} />
          <input placeholder="Preferred course to tutor *" required onChange={set('preferred_course')} />
          <select required onChange={set('comfort_level')} defaultValue="3">
            {data?.comfort_levels.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <input placeholder="Recommendations *" required onChange={set('recommendations')} />
          <textarea placeholder="Past tutoring experience" rows={3} onChange={set('past_experience')} />
          <textarea placeholder="Availability *" rows={2} required onChange={set('availability')} />
        </>) : (<>
          <select required onChange={set('gender')} defaultValue="M">
            {data?.genders.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <input placeholder="Registration number" onChange={set('reg_number')} />
          <input placeholder="Department" onChange={set('department')} />
          <select required onChange={set('islamic_knowledge')} defaultValue="beginner">
            {data?.islamic_knowledge.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select required onChange={set('quran_memorization')} defaultValue="none">
            {data?.quran_memorization.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <fieldset>
            <legend>Skills</legend>
            {data?.skills.map((sk) => (
              <label key={sk.id} style={{ display: 'inline-block', marginRight: 12 }}>
                <input type="checkbox" checked={skills.includes(sk.id)}
                       onChange={(e) => setSkills(e.target.checked
                         ? [...skills, sk.id] : skills.filter((x) => x !== sk.id))} /> {sk.name}
              </label>
            ))}
          </fieldset>
          <input placeholder="Other skill" onChange={set('other_skill')} />
          <textarea placeholder="How do you work with people? *" rows={3} required onChange={set('how_work_with_people')} />
          <input placeholder="Recommendations *" required onChange={set('recommendations')} />
        </>)}
        <button type="submit" className="btn btn-primary" disabled={done}>Submit Application</button>
        {message && <p className={done ? 'subscription-note' : 'error'}>{message}</p>}
      </form>
    </div>
    <div className="mt-md">
      <Link to={isTutor ? '/app/apply/membership' : '/app/apply/tutor'} className="btn btn-link">
        {isTutor ? 'Apply for membership instead →' : 'Apply as a tutor instead →'}
      </Link>
    </div>
  </>)
}
