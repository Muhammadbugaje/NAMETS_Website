import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCachedData } from '../lib/cache'
import { apiPrayerTimes } from '../lib/api'
import { apiIslam, VotdPayload } from '../lib/islam'

const PRAYER_NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const

export default function PrayerBar() {
  const { data } = useCachedData('prayer-times', apiPrayerTimes)
  const [votd, setVotd] = useState<VotdPayload | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  // One shared, server-cached Hijri calendar for the whole site.
  useEffect(() => {
    let alive = true
    apiIslam.votd().then((d) => { if (alive) setVotd(d) }).catch(() => { /* keep Intl fallback */ })
    return () => { alive = false }
  }, [])
  const sched = data?.schedule
  if (!sched) return null

  // Use today's date with the schedule's times (the stored schedule date
  // may be the day it was published, like Django's prayer_topbar.js).
  const base = new Date(now)
  base.setHours(0, 0, 0, 0)
  const entries = PRAYER_NAMES.map((name) => {
    const [h, m] = String(sched[name].adhan).split(':').map(Number)
    const at = new Date(base); at.setHours(h || 0, m || 0, 0, 0)
    const [ih, im] = String(sched[name].iqama).split(':').map(Number)
    const iq = new Date(base); iq.setHours(ih || 0, im || 0, 0, 0)
    return { name, at, iq, adhan: sched[name].adhan }
  }).filter((e) => !isNaN(e.at.getTime()))

  let next = entries.find((e) => e.at.getTime() > now)
  let live: (typeof entries)[number] | null = null
  for (const e of entries) {
    if (now >= e.at.getTime() && now < e.iq.getTime()) live = e
  }
  if (!next) {
    const f = entries[0]
    next = { ...f, at: new Date(f.at.getTime() + 86400000) }
  }
  const diff = Math.max(0, next.at.getTime() - now)
  const hh = String(Math.floor(diff / 3600000)).padStart(2, '0')
  const mm = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0')
  const ss = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0')
  const hijri = votd?.hijri?.formatted
    || new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(now)) + ' AH'
  const greg = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(now))

  return (
    <div className="prayer-bar">
      <div className="prayer-bar-inner">
        <div className="pb-left">
          <span id="pbHijri">{hijri}</span>
          <span id="pbGreg">{greg}</span>
        </div>
        <Link to="/prayer-times" className={`pb-centre${live ? ' live' : ''}`}>
          <span className="pb-label">{live ? 'Now' : 'Next'}</span>
          <span className="pb-name">{(live || next).name}</span>
          <span className="pb-sep">·</span>
          <span className="pb-time">{(live || next).adhan}</span>
        </Link>
        <div className="pb-right">
          <span className="pb-cd-lbl" id="pbLbl">{live ? 'until iqama' : 'in'}</span>
          <span className={`pb-cd-val${live ? ' live-cd' : diff < 300000 ? ' soon' : ''}`} id="pbCd">
            {live ? 'Ongoing' : `${hh}:${mm}:${ss}`}
          </span>
        </div>
      </div>
    </div>
  )
}
