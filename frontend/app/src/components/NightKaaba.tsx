/**
 * Flat SVG night courtyard: moon, stars, arcade and a floating Kaaba with
 * golden tawaf trails. Cheap enough for every route change, and the backdrop
 * behind the Three.js scene while that downloads.
 */
const STARS = Array.from({ length: 46 }, (_, i) => ({
  x: (i * 137.5) % 400,
  y: (i * 61.8) % 230,
  r: 0.5 + (i % 4) * 0.28,
  d: (i % 7) * 0.5,
}))

export default function NightKaaba() {
  return (
    <svg className="nk" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="nk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#030711" /><stop offset=".6" stopColor="#0c1f30" /><stop offset="1" stopColor="#1d2c34" />
        </linearGradient>
        <radialGradient id="nk-floor" cx=".5" cy=".1" r=".75">
          <stop offset="0" stopColor="#a89877" /><stop offset=".45" stopColor="#4b463d" /><stop offset="1" stopColor="#0a0c10" />
        </radialGradient>
        <radialGradient id="nk-aura">
          <stop offset="0" stopColor="#ffd27c" stopOpacity=".6" /><stop offset="1" stopColor="#ffd27c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="nk-gold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9a7428" /><stop offset=".5" stopColor="#ffeebd" /><stop offset="1" stopColor="#a98033" />
        </linearGradient>
        <pattern id="nk-arch" width="34" height="46" patternUnits="userSpaceOnUse" x="0" y="314">
          <rect width="34" height="46" fill="#15181b" />
          <path d="M6 46V22Q8 8 17 6Q26 8 28 22V46Z" fill="#d99b48" opacity=".72" />
          <circle cx="17" cy="21" r="2.6" fill="#fff2c9" />
          <rect width="34" height="2.5" fill="#c7a354" />
        </pattern>
      </defs>
      <rect width="400" height="600" fill="url(#nk-sky)" />
      <g className="nk-stars" fill="#e6efff">
        {STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} style={{ animationDelay: `${s.d}s` }} />)}
      </g>
      <path className="nk-moon" d="M306 74a26 26 0 1 0 22 40 21 21 0 1 1-22-40z" fill="#fff1c4" />
      <rect y="314" width="400" height="46" fill="url(#nk-arch)" />
      <rect y="360" width="400" height="240" fill="url(#nk-floor)" />
      <circle className="nk-aura" cx="200" cy="318" r="190" fill="url(#nk-aura)" />
      <g fill="none" stroke="url(#nk-gold)" strokeLinecap="round">
        <ellipse className="nk-trail" cx="200" cy="402" rx="168" ry="38" strokeWidth="2.6" />
        <ellipse className="nk-trail nk-trail--b" cx="200" cy="408" rx="214" ry="54" strokeWidth="1.6" />
      </g>
      <g className="nk-kaaba">
        <path d="M122 232 214 214 288 236 200 258Z" fill="#26292c" />
        <path d="M122 232 200 258V404L122 372Z" fill="#0d0f11" />
        <path d="M200 258 288 236V376L200 404Z" fill="#15181a" />
        <path d="M122 258 200 285V304L122 276Z" fill="url(#nk-gold)" />
        <path d="M200 285 288 262V280L200 304Z" fill="url(#nk-gold)" />
        <path d="M230 322 258 315V383L230 391Z" fill="url(#nk-gold)" />
        <path d="M118 372 200 405 292 377V384L200 413 118 379Z" fill="#c9a659" />
      </g>
    </svg>
  )
}
