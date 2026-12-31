import { FormEvent, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useCachedData } from '../lib/cache'
import { apiApply, ApplyInfo } from '../lib/api'
import ActionButton from '../components/ActionButton'
import { burstConfetti } from '../lib/micro'
import '../styles/Apply.css'

function cookie(n: string): string {
  const m = document.cookie.match(new RegExp('(^|; )' + n + '=([^;]*)'))
  return m ? decodeURIComponent(m[2]) : ''
}

function useSubmit(url: string) {
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  async function post(fields: Record<string, string | string[]>) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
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
        burstConfetti({ x: window.innerWidth / 2, y: window.innerHeight * 0.42 })
      } else if (res.status === 429) {
        setMessage('Too many attempts. Please wait a few minutes.')
      } else {
        setMessage('Please fill every required field correctly.')
      }
    } catch {
      setMessage('Network issue — please check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }
  return { message, done, busy, post }
}

export default function Apply() {
  const { type } = useParams()
  const isTutor = type !== 'membership'
  const { data } = useCachedData<ApplyInfo>('apply', apiApply)
  const [f, setF] = useState<Record<string, string>>({})
  const [skills, setSkills] = useState<number[]>([])
  const { message, done, busy, post } = useSubmit(isTutor ? '/community/apply/tutor/' : '/community/apply/membership/')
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
    <div className="apply-wrap card-reveal">
      <form className="glass-card apply-card" onSubmit={submit}>
        <div className="apply-form">
          <section className="apply-section">
            <h2 className="apply-section-title"><i className="fa-solid fa-user" aria-hidden="true" /> Personal details</h2>
            <div className="pf-grid pf-grid--two">
              <div className="pf-field">
                <label className="pf-label" htmlFor="ap-name">Full name *</label>
                <input id="ap-name" required autoComplete="name" placeholder="e.g. Aisha Muhammad" onChange={set('name')} />
              </div>
              <div className="pf-field">
                <label className="pf-label" htmlFor="ap-email">Email *</label>
                <input id="ap-email" type="email" required autoComplete="email" placeholder="you@example.com" onChange={set('email')} />
              </div>
              <div className="pf-field">
                <label className="pf-label" htmlFor="ap-phone">Phone *</label>
                <input id="ap-phone" type="tel" required autoComplete="tel" placeholder="0803 000 0000" onChange={set('phone')} />
              </div>
              {isTutor ? (
                <div className="pf-field">
                  <label className="pf-label" htmlFor="ap-reg">Registration number *</label>
                  <input id="ap-reg" required placeholder="e.g. U15ME1056" onChange={set('reg_number')} />
                </div>
              ) : (
                <div className="pf-field">
                  <label className="pf-label" htmlFor="ap-gender">Gender *</label>
                  <select id="ap-gender" required onChange={set('gender')} defaultValue="M">
                    {data?.genders.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              )}
              <div className="pf-field">
                <label className="pf-label" htmlFor="ap-dept">Department{isTutor ? ' *' : ''}</label>
                <input id="ap-dept" required={isTutor} placeholder="e.g. Mechanical Engineering" onChange={set('department')} />
              </div>
              {isTutor ? (
                <div className="pf-field">
                  <label className="pf-label" htmlFor="ap-cgpa">CGPA</label>
                  <input id="ap-cgpa" inputMode="decimal" placeholder="e.g. 4.20" onChange={set('cgpa')} />
                </div>
              ) : (
                <div className="pf-field">
                  <label className="pf-label" htmlFor="ap-reg">Registration number</label>
                  <input id="ap-reg" placeholder="e.g. U15ME1056" onChange={set('reg_number')} />
                </div>
              )}
            </div>
          </section>

          {isTutor ? (
            <section className="apply-section">
              <h2 className="apply-section-title"><i className="fa-solid fa-chalkboard-user" aria-hidden="true" /> Tutoring details</h2>
              <div className="pf-grid pf-grid--two">
                <div className="pf-field">
                  <label className="pf-label" htmlFor="ap-strong">Strong courses *</label>
                  <input id="ap-strong" required placeholder="e.g. MTH101, ENG201" onChange={set('strong_courses')} />
                </div>
                <div className="pf-field">
                  <label className="pf-label" htmlFor="ap-pref">Preferred course to tutor *</label>
                  <input id="ap-pref" required placeholder="e.g. MTH101" onChange={set('preferred_course')} />
                </div>
                <div className="pf-field">
                  <label className="pf-label" htmlFor="ap-comfort">Comfort level *</label>
                  <select id="ap-comfort" required onChange={set('comfort_level')} defaultValue="3">
                    {data?.comfort_levels.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div className="pf-field">
                  <label className="pf-label" htmlFor="ap-avail">Availability *</label>
                  <input id="ap-avail" required placeholder="e.g. Weekdays after 4pm" onChange={set('availability')} />
                </div>
                <div className="pf-field pf-field--full">
                  <label className="pf-label" htmlFor="ap-exp">Past tutoring experience</label>
                  <textarea id="ap-exp" rows={3} placeholder="Courses, levels, or students you have tutored before" onChange={set('past_experience')} />
                </div>
                <div className="pf-field pf-field--full">
                  <label className="pf-label" htmlFor="ap-reco">Recommendations *</label>
                  <input id="ap-reco" required placeholder="Name and contact of a lecturer or course rep" onChange={set('recommendations')} />
                </div>
              </div>
            </section>
          ) : (
            <>
              <section className="apply-section">
                <h2 className="apply-section-title"><i className="fa-solid fa-book-quran" aria-hidden="true" /> Islamic studies background</h2>
                <div className="pf-grid pf-grid--two">
                  <div className="pf-field">
                    <label className="pf-label" htmlFor="ap-knowledge">Islamic knowledge *</label>
                    <select id="ap-knowledge" required onChange={set('islamic_knowledge')} defaultValue="beginner">
                      {data?.islamic_knowledge.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div className="pf-field">
                    <label className="pf-label" htmlFor="ap-quran">Qur'an memorization *</label>
                    <select id="ap-quran" required onChange={set('quran_memorization')} defaultValue="none">
                      {data?.quran_memorization.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                </div>
              </section>

              <section className="apply-section">
                <h2 className="apply-section-title"><i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" /> Skills &amp; experience</h2>
                <fieldset className="pf-field pf-field--full apply-skills-field">
                  <legend className="pf-label">Skills you can contribute</legend>
                  <div className="apply-skills">
                    {data?.skills.map((sk) => (
                      <label key={sk.id} className="apply-skill">
                        <input type="checkbox" checked={skills.includes(sk.id)}
                               onChange={(e) => setSkills(e.target.checked
                                 ? [...skills, sk.id] : skills.filter((x) => x !== sk.id))} />
                        <span>{sk.name}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="pf-grid pf-grid--two">
                  <div className="pf-field pf-field--full">
                    <label className="pf-label" htmlFor="ap-other">Other skills</label>
                    <input id="ap-other" placeholder="e.g. Public speaking, Arabic, graphic design" onChange={set('other_skill')} />
                  </div>
                  <div className="pf-field pf-field--full">
                    <label className="pf-label" htmlFor="ap-people">How do you work with people? *</label>
                    <textarea id="ap-people" required rows={3} placeholder="Tell us about your teamwork and communication style" onChange={set('how_work_with_people')} />
                  </div>
                  <div className="pf-field pf-field--full">
                    <label className="pf-label" htmlFor="ap-reco">Recommendations *</label>
                    <input id="ap-reco" required placeholder="Name and contact of a lecturer or student leader" onChange={set('recommendations')} />
                  </div>
                </div>
              </section>
            </>
          )}

          <div className="profile-save-bar apply-save">
            <ActionButton type="submit" className="btn btn-primary" disabled={done || busy}
                          loading={busy} done={done}>
              {done ? 'Application Submitted' : busy ? 'Submitting…' : 'Submit Application'}
            </ActionButton>
            {message && <p className={done ? 'profile-save-note' : 'error'} role="status">{message}</p>}
          </div>
        </div>
      </form>
    </div>
    <div className="apply-switch">
      <Link to={isTutor ? '/apply/membership' : '/apply/tutor'} className="btn btn-link">
        {isTutor ? 'Apply for membership instead →' : 'Apply as a tutor instead →'}
      </Link>
    </div>
  </>)
}
