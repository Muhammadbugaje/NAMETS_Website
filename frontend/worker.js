/**
 * NAMETS frontend Worker (Cloudflare, module syntax).
 *
 * - "/"           -> Noor Glass SSR landing (live data from Django /api/v1, fetched server-side)
 * - "/api/*"      -> proxied to Django (same origin => no CORS, session cookies work)
 * - everything else -> proxied to Django (full site behind one origin)
 *
 * DJANGO_ORIGIN is read from the WORKER_DJANGO_ORIGIN environment variable.
 * If unset, falls back to https://namets-website.onrender.com for local development.
 * CP1: tokens lifted from static/css/noor.css; theme init mirrors static/js/theme-init.js.
 * Islamic design rule: light/geometry only — no human or prophetic figures.
 */

const DJANGO_ORIGIN = (
  process.env.WORKER_DJANGO_ORIGIN || 'https://namets-website.onrender.com'
);
const UPSTREAM_TIMEOUT_MS = 6000;

/* ------------------------------------------------------------------ theme */
const THEME_INIT = `
(function(){var d=document.documentElement;
function hex(c){return /^#[0-9a-fA-F]{6}$/.test(c||'')}
function ink(c){var r=parseInt(c.substr(1,2),16),g=parseInt(c.substr(3,2),16),b=parseInt(c.substr(5,2),16);return (0.299*r+0.587*g+0.114*b)>160?'#14231c':'#ffffff'}
function apply(p){p=p||{};var theme=p.theme||'auto';
d.setAttribute('data-theme',theme==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):theme);
['accent','glass','motion','density'].forEach(function(k){if(p[k])d.setAttribute('data-'+k,p[k]);else d.removeAttribute('data-'+k)});
if(hex(p.custom)){d.style.setProperty('--n-acc',p.custom);d.style.setProperty('--n-acc-ink',ink(p.custom));d.setAttribute('data-accent','custom')}else{d.style.removeProperty('--n-acc');d.style.removeProperty('--n-acc-ink')}}
window.NoorPrefs={apply:apply,load:function(){try{return JSON.parse(localStorage.getItem('noor.prefs')||'{}')}catch(e){return{}}}};
try{apply(window.NoorPrefs.load())}catch(e){d.setAttribute('data-theme','light')}})();
`;

/* ------------------------------------------------------------- noor tokens */
const NOOR_CSS = `
:root{
  --n-g9:#051a13;--n-g8:#0a2b20;--n-g7:#0f3d2e;--n-g6:#14563a;--n-g5:#1a6b45;--n-g4:#3f8f63;
  --n-gold:#c8a951;--n-gold2:#e6d39a;--n-cream:#faf4e8;
  --n-bg:#eef2ee;--n-ink:#14231c;--n-mut:#5d6b63;--n-card:rgba(255,255,255,.64);--n-bd:rgba(255,255,255,.78);
  --n-sh:0 8px 30px rgba(10,43,32,.12);--n-acc:var(--n-g5);--n-acc-ink:#fff;--n-blur:18px;
  --n-r:20px;--n-gap:14px;--n-pad:18px;--n-font:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;--n-serif:'Merriweather',Georgia,serif;
  --n-surface:#fff;--n-surface2:#f4f6f4;--n-line:#e0e6e2;--n-ok:#1a7f4b;--n-warn:#b7791f;--n-bad:#b23a30;--n-info:#2f5fb3;
}
html[data-theme=dark]{--n-surface:#0e2a1f;--n-surface2:#12362a;--n-line:rgba(255,255,255,.14);--n-bg:#06150f;--n-ink:#e8f1eb;--n-mut:#9db3a5;--n-card:rgba(20,50,38,.58);--n-bd:rgba(255,255,255,.12);--n-sh:0 8px 30px rgba(0,0,0,.45);--n-acc:#3f8f63;--n-ok:#6fd49b;--n-warn:#e0b45a;--n-bad:#ef8a80;--n-info:#8ab4f0}
html[data-accent=gold]{--n-acc:#a8872a}html[data-accent=sapphire]{--n-acc:#2f5fb3}
*{box-sizing:border-box}
body{margin:0;font-family:var(--n-font);color:var(--n-ink);background:var(--n-bg);font-size:14px;line-height:1.5;min-height:100vh;overflow-x:hidden}
body:before{content:"";position:fixed;inset:0;z-index:-1;background:radial-gradient(900px 500px at 8% -5%,rgba(200,169,81,.26),transparent 60%),radial-gradient(800px 600px at 100% 10%,rgba(63,143,99,.28),transparent 60%)}
html[data-theme=dark] body:before{background:radial-gradient(900px 500px at 8% -5%,rgba(200,169,81,.1),transparent 60%),radial-gradient(800px 600px at 100% 10%,rgba(63,143,99,.18),transparent 60%)}
h1,h2,h3{font-family:var(--n-serif);letter-spacing:-.01em;margin:0 0 .4em;line-height:1.25}
a{color:inherit;text-decoration:none}
.n-glass{background:var(--n-card);-webkit-backdrop-filter:blur(var(--n-blur)) saturate(1.5);backdrop-filter:blur(var(--n-blur)) saturate(1.5);border:1px solid var(--n-bd);border-radius:var(--n-r);box-shadow:var(--n-sh),inset 0 1px 0 rgba(255,255,255,.5)}
.n-pad{padding:var(--n-pad)}
.n-mut{color:var(--n-mut)}
.n-sm{font-size:12.5px}
.n-b{font-weight:700}
.n-center{text-align:center}
.n-row{display:flex;gap:var(--n-gap);align-items:center;flex-wrap:wrap}
.n-col{display:flex;flex-direction:column;gap:var(--n-gap)}
.n-grow{flex:1;min-width:0}
.n-between{justify-content:space-between}
.n-grid{display:grid;gap:var(--n-gap)}
.n-g3{grid-template-columns:repeat(3,minmax(0,1fr))}
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--n-gap)}
.n-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 18px;border-radius:999px;font-weight:600;font-size:13px;border:1px solid transparent;background:var(--n-acc);color:var(--n-acc-ink);cursor:pointer;font-family:inherit;min-height:40px;transition:filter .15s,transform .15s}
.n-btn:hover{filter:brightness(1.08);transform:translateY(-1px)}
.n-btn:focus-visible,.n-tog:focus-visible{outline:3px solid var(--n-gold);outline-offset:2px}
.n-btn.gold{background:linear-gradient(135deg,var(--n-gold2),var(--n-gold));color:#2a2006}.n-btn.ghost{background:var(--n-card);border-color:var(--n-bd);color:var(--n-ink)}
.n-chip{display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(26,107,69,.13);color:var(--n-ok)}
.n-chip.gold{background:rgba(200,169,81,.22);color:#8a6d1a}html[data-theme=dark] .n-chip.gold{color:var(--n-gold2)}
.n-chip.grey{background:rgba(120,130,125,.18);color:var(--n-mut)}
.n-pub{max-width:1180px;margin:0 auto;padding:22px 20px}
.n-hero{border-radius:28px;color:#fff;position:relative;overflow:hidden;padding:64px 48px;min-height:380px;background:linear-gradient(150deg,var(--n-g9),var(--n-g7) 60%,var(--n-g6));display:flex;flex-direction:column;justify-content:center}
.n-hero h1{font-size:clamp(28px,5vw,48px);color:#fff;max-width:720px}
.n-hero p{font-size:16px;opacity:.88;max-width:560px;margin:0 0 1.2em}
.n-hero .badges{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;position:relative;z-index:1}
.n-hero .badge{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:4px 12px;border-radius:999px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25);color:#faf4e8}
.n-hero .badge.gold{background:rgba(200,169,81,.25);border-color:rgba(200,169,81,.5);color:#e6d39a}
.n-hero .cta{display:flex;gap:12px;flex-wrap:wrap;position:relative;z-index:1}
.n-hero .cta .n-btn{min-height:46px;padding:12px 26px;font-size:14px}
header.site{display:flex;align-items:center;gap:14px;padding:16px 4px 20px}
header.site .logo{display:flex;gap:10px;align-items:center;font-weight:800;font-size:17px;font-family:var(--n-serif)}
header.site .logo b{width:36px;height:36px;border-radius:11px;background:linear-gradient(135deg,var(--n-gold2),var(--n-gold));display:grid;place-items:center;color:#2a2006;font-size:16px;font-family:var(--n-font)}
header.site nav{display:flex;gap:4px;margin-left:auto;align-items:center}
header.site nav a{padding:8px 14px;border-radius:999px;font-size:13px;font-weight:600;color:var(--n-mut)}
header.site nav a:hover{background:var(--n-card);color:var(--n-ink)}
.n-tog{width:40px;height:40px;border-radius:50%;border:1px solid var(--n-bd);background:var(--n-card);cursor:pointer;font-size:16px;display:grid;place-items-center;color:var(--n-ink)}
section.block{margin-top:26px}
section.block h2{font-size:22px;display:flex;align-items:center;gap:10px}
section.block h2:after{content:"";flex:1;height:2px;border-radius:2px;background:linear-gradient(90deg,var(--n-gold),transparent)}
.card{padding:var(--n-pad);display:flex;flex-direction:column;gap:8px;min-height:120px}
.card h3{font-size:16px;margin:0}
.card .meta{font-size:12px;color:var(--n-mut);display:flex;gap:12px;flex-wrap:wrap}
.card p{margin:0;font-size:13.5px;color:var(--n-mut);flex:1}
.card .go{font-size:13px;font-weight:700;color:var(--n-acc)}
.status-strip{display:flex;gap:var(--n-gap);flex-wrap:wrap;align-items:center;padding:12px 18px;font-size:13px}
.dot{width:9px;height:9px;border-radius:50%;background:var(--n-mut);display:inline-block;margin-right:7px;box-shadow:0 0 0 0 rgba(26,127,75,.5)}
.dot.ok{background:var(--n-ok);animation:pulse 2.4s infinite}
.dot.bad{background:var(--n-bad)}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(26,127,75,.45)}70%{box-shadow:0 0 0 9px rgba(26,127,75,0)}100%{box-shadow:0 0 0 0 rgba(26,127,75,0)}}
@keyframes beamPulse{0%,100%{opacity:.4;transform:scale(1)}50%{opacity:.7;transform:scale(1.05)}}
html[data-motion=off] .dot.ok{animation:none}
html[data-motion=off] .n-hero .beam{animation:none}
.n-hero .beam{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(135deg,rgba(255,255,255,.35),transparent 60%,rgba(255,255,255,.1));opacity:.5;animation:beamPulse 4s ease-in-out infinite;pointer-events:none;z-index:0}
.n-hero .glow{position:absolute;inset:-20%;border-radius:50%;background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.25),transparent 50%);opacity:.6;filter:blur(24px);pointer-events:none;z-index:0}
@media(prefers-reduced-motion:reduce){.n-hero .beam{animation:none}}
@media(max-width:900px){.n-g3{grid-template-columns:1fr}.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.n-hero{padding:38px 22px;min-height:320px;border-radius:22px}header.site nav a:not(.keep){display:none}}
@media(max-width:520px){.kpis{grid-template-columns:1fr}}
`;

/* ------------------------------------------------------------------ utils */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function fmtDate(v) {
  try {
    return new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) { return ''; }
}
async function getJSON(path) {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), UPSTREAM_TIMEOUT_MS);
    const r = await fetch(DJANGO_ORIGIN + path, {
      signal: ctl.signal,
      headers: { accept: 'application/json', host: 'localhost' },
    });
    clearTimeout(t);
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

/* ------------------------------------------------------------ page render */
function landingPage(data) {
  const health = data.health;
  const apiUp = !!health && health.status === 'ok';
  const dbUp = apiUp && health.db === 'up';

  const courses = (data.courses && data.courses.results) || [];
  const events = (data.events && data.events.results) || [];
  const anns = (data.announcements && data.announcements.results) || [];

  const courseCards = courses.length ? courses.slice(0, 6).map(c => `
    <div class="n-glass card">
      <span class="n-chip gold">Course</span>
      <h3>${esc(c.name)}</h3>
      <p>${esc((c.description || '').slice(0, 140))}</p>
      <a class="go" href="/academics/courses/${encodeURIComponent(c.slug)}/">Open course →</a>
    </div>`).join('') : `<div class="empty n-glass" style="grid-column:1/-1">No courses published yet — check back soon.</div>`;

  const eventRows = events.length ? events.slice(0, 5).map(e => `
    <div class="n-glass card">
      <div class="n-row n-between">
        <span class="n-chip">Upcoming</span>
        <span class="meta">${esc(fmtDate(e.start_datetime))}</span>
      </div>
      <h3>${esc(e.title)}</h3>
      <div class="meta"><span>📍 ${esc(e.location || 'TBA')}</span></div>
      <a class="go" href="/events/${encodeURIComponent(e.slug)}/">Event details →</a>
    </div>`).join('') : `<div class="empty n-glass" style="grid-column:1/-1">No upcoming events on the calendar.</div>`;

  const annRows = anns.length ? anns.slice(0, 4).map(a => `
    <div class="n-glass card">
      <div class="n-row n-between">
        <span class="n-chip grey">${esc(a.category || 'Notice')}</span>
        <span class="meta">${esc(fmtDate(a.publish_at))}</span>
      </div>
      <h3>${esc(a.title)}</h3>
      <a class="go" href="/communications/announcements/${encodeURIComponent(a.slug)}/">Read announcement →</a>
    </div>`).join('') : `<div class="empty n-glass" style="grid-column:1/-1">No announcements yet.</div>`;

  return `<!doctype html>
<html lang="en" data-theme="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>NAMETS — Learn, practise, excel</title>
<meta name="description" content="NAMETS: courses, events, CBT practice and community for students and tutors.">
<script>${THEME_INIT}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Merriweather:wght@700&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
<style>${NOOR_CSS}</style>
</head>
<body>
<div class="n-pub">
  <header class="site">
    <div class="logo"><b>ن</b><span>NAMETS</span></div>
    <nav>
      <a href="/academics/">Courses</a>
      <a href="/events/">Events</a>
      <a href="/communications/announcements/">Notices</a>
      <a class="keep" href="/accounts/namets-exco/">Sign in</a>
      <button class="n-tog" id="themeTog" title="Toggle light / dark" aria-label="Toggle theme">◐</button>
    </nav>
  </header>

  <div class="n-hero">
    <div class="glow" aria-hidden="true"></div>
    <div class="beam" aria-hidden="true"></div>
    <div class="badges">
      <span class="badge gold">Noor Glass</span>
      <span class="badge">Courses · CBT · Community</span>
    </div>
    <h1>Knowledge carried by light — learn, practise, excel.</h1>
    <p>NAMETS brings courses, timed CBT practice, results, events and announcements into one calm, focused space.</p>
    <div class="cta">
      <a class="n-btn gold" href="/academics/">Browse courses</a>
      <a class="n-btn ghost" href="/community/apply/membership/" style="background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.3);color:#fff">Join NAMETS</a>
    </div>
  </div>

  <div class="n-glass status-strip n-mt" id="statusStrip" style="margin-top:18px">
    <span><span class="dot ${apiUp ? 'ok' : 'bad'}" id="dotApi"></span>API <b id="stApi">${apiUp ? 'online' : 'degraded'}</b></span>
    <span><span class="dot ${dbUp ? 'ok' : 'bad'}" id="dotDb"></span>Database <b id="stDb">${dbUp ? 'up' : 'unknown'}</b></span>
    <span class="n-mut n-sm" id="stTime">${health && health.time ? 'checked ' + esc(new Date(health.time).toLocaleTimeString()) : ''}</span>
    <span class="n-grow"></span>
    <a class="n-sm" href="/api/v1/docs" style="font-weight:700;color:var(--n-acc)">API docs →</a>
  </div>

  <div class="kpis n-mt" style="margin-top:18px">
    <div class="n-glass kpi"><b>${courses.length || '—'}</b><span>Active courses</span></div>
    <div class="n-glass kpi"><b>${events.length || '—'}</b><span>Upcoming events</span></div>
    <div class="n-glass kpi"><b>${anns.length || '—'}</b><span>Latest notices</span></div>
    <div class="n-glass kpi"><b>${apiUp ? 'Live' : '…'}</b><span>Backend status</span></div>
  </div>

  <section class="block">
    <h2>Courses</h2>
    <div class="n-grid n-g3">${courseCards}</div>
  </section>

  <section class="block">
    <h2>Upcoming events</h2>
    <div class="n-grid n-g3">${eventRows}</div>
  </section>

  <section class="block">
    <h2>Announcements</h2>
    <div class="n-grid n-g3">${annRows}</div>
  </section>

  <footer class="site">
    <span>© ${new Date().getFullYear()} NAMETS</span>
    <span class="n-mut">Django brain · Noor Glass face · Cloudflare edge</span>
    <span class="sep"></span>
    <a href="/admin/">Admin</a>
    <a href="/api/v1/openapi.json">OpenAPI</a>
  </footer>
</div>
<script>
document.getElementById('themeTog').addEventListener('click', function () {
  var p = window.NoorPrefs.load();
  var cur = document.documentElement.getAttribute('data-theme');
  p.theme = cur === 'dark' ? 'light' : 'dark';
  localStorage.setItem('noor.prefs', JSON.stringify(p));
  window.NoorPrefs.apply(p);
});
setInterval(async function () {
  try {
    var r = await fetch('/api/v1/health', { headers: { accept: 'application/json' } });
    var h = await r.json();
    var up = h.status === 'ok';
    document.getElementById('dotApi').className = 'dot ' + (up ? 'ok' : 'bad');
    document.getElementById('stApi').textContent = up ? 'online' : 'degraded';
    document.getElementById('dotDb').className = 'dot ' + (h.db === 'up' ? 'ok' : 'bad');
    document.getElementById('stDb').textContent = h.db === 'up' ? 'up' : 'down';
    document.getElementById('stTime').textContent = 'checked ' + new Date().toLocaleTimeString();
  } catch (e) {
    document.getElementById('dotApi').className = 'dot bad';
    document.getElementById('stApi').textContent = 'offline';
  }
}, 15000);
</script>
</body>
</html>`;
}

/* ------------------------------------------------------- content cache */
/**
 * GET /api/cache/<key>            -> one namets_content_cache row (edge-cached)
 * GET /api/cache/__manifest       -> key + updated_at list for local invalidation
 *
 * The SPA reads public catalogues here instead of querying Supabase from every
 * browser. Cloudflare caches each payload for ~45s per data centre, so many
 * users share a single Supabase read. Payloads come from the same table the
 * Django backend writes when content changes.
 */
async function contentCache(request, url, env, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  }

  const cacheKey = new Request(url.toString(), { method: 'GET' });
  const cache = caches.default;
  try {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const headers = new Headers(hit.headers);
      headers.set('x-namets-cache', 'HIT');
      return new Response(request.method === 'HEAD' ? null : hit.body, { status: hit.status, headers });
    }
  } catch (e) { /* cache API unavailable: fall through */ }

  const supabaseUrl = (env && env.SUPABASE_URL) || process.env.SUPABASE_URL || '';
  const anonKey = (env && env.SUPABASE_ANON_KEY) || process.env.SUPABASE_ANON_KEY || '';
  if (!supabaseUrl || !anonKey) {
    return new Response(JSON.stringify({ error: 'cache not configured' }), {
      status: 503,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  const rawKey = url.pathname.slice('/api/cache/'.length);
  const isManifest = rawKey === '__manifest';
  const key = decodeURIComponent(rawKey);
  if (!isManifest && !/^[A-Za-z0-9:_-]{1,120}$/.test(key)) {
    return new Response(JSON.stringify({ error: 'invalid key' }), {
      status: 400,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  const table = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/namets_content_cache`;
  const target = isManifest
    ? `${table}?select=key,updated_at&order=key.asc&limit=500`
    : `${table}?select=payload,updated_at&key=eq.${encodeURIComponent(key)}&limit=1`;

  let upstream;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 5000);
    upstream = await fetch(target, {
      signal: ctl.signal,
      headers: {
        apikey: anonKey,
        authorization: `Bearer ${anonKey}`,
        accept: 'application/json',
      },
    });
    clearTimeout(timer);
  } catch (e) {
    return new Response(JSON.stringify({ error: 'cache unavailable' }), {
      status: 502,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  if (!upstream.ok) {
    return new Response(JSON.stringify({ error: 'cache lookup failed' }), {
      status: 502,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  const rows = await upstream.json();
  let body;
  if (isManifest) {
    body = JSON.stringify({ rows: Array.isArray(rows) ? rows : [] });
  } else {
    if (!Array.isArray(rows) || !rows.length) {
      return new Response(JSON.stringify({ error: 'not cached' }), {
        status: 404,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
      });
    }
    body = JSON.stringify(rows[0]);
  }

  const maxAge = isManifest ? 60 : 45;
  const response = new Response(request.method === 'HEAD' ? null : body, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=30, s-maxage=${maxAge}, stale-while-revalidate=600`,
      'x-namets-cache': 'MISS',
    },
  });
  if (ctx) ctx.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}

/* ------------------------------------------------------ shared at the edge */
/**
 * Answers that are the same for every visitor are kept at Cloudflare, so most
 * page views never reach Django. Django decides which ones: it marks them
 * `x-namets-shared`. Anything unmarked is passed through and never stored.
 *
 * Within EDGE_FRESH_S the copy is served as is. Up to EDGE_STALE_S it is still
 * served at once while a new one is fetched behind it. After that, visitors
 * wait for a fresh answer, so an edit is visible within minutes at worst.
 */
const EDGE_FRESH_S = 60;
const EDGE_STALE_S = 600;
// Quran, hadith, duas and lessons hardly change: always answer at once.
const LIBRARY_STALE_S = 24 * 3600;
const staleLimit = (url) => (url.pathname.startsWith('/api/v1/islam/') ? LIBRARY_STALE_S : EDGE_STALE_S);
const STORED_AT = 'x-namets-stored-at';

function mayBeShared(request, url) {
  if (request.method !== 'GET') return false;
  if (url.pathname.startsWith('/api/v1/')) return url.search.length < 200;
  // A query string on a page asks for a fresh copy (see templates/spa.html).
  if (url.pathname === '/app' || url.pathname.startsWith('/app/')) return !url.search;
  return /^\/static\/spa\/content\/.+\.json$/.test(url.pathname);
}

/** Give a visitor without one their own form token; never a stored one. */
function withCsrfCookie(request, headers) {
  headers.delete('set-cookie');
  if (/(?:^|;\s*)csrftoken=/.test(request.headers.get('cookie') || '')) return;
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let token = '';
  while (token.length < 32) {
    // 248 is the largest multiple of 62 in a byte: skip the rest, no bias.
    for (const byte of crypto.getRandomValues(new Uint8Array(48))) {
      if (byte < 248 && token.length < 32) token += alphabet[byte % 62];
    }
  }
  headers.append('set-cookie', `csrftoken=${token}; Path=/; Max-Age=31449600; SameSite=Lax; Secure`);
}

async function sharedAtEdge(request, url, ctx) {
  const cache = caches.default;
  const key = new Request(url.origin + url.pathname + url.search, { method: 'GET' });

  const fetchAndStore = async (from) => {
    const response = await proxy(from, url, ctx);
    const isContent = url.pathname.startsWith('/static/');
    if (response.status !== 200 || !(isContent || response.headers.get('x-namets-shared') === '1')) {
      return response;
    }
    const headers = new Headers(response.headers);
    headers.delete('set-cookie');
    headers.set(STORED_AT, String(Date.now()));
    const stored = new Headers(headers);
    stored.set('cache-control', `public, max-age=${staleLimit(url)}`);
    stored.set('x-namets-browser-cache', headers.get('cache-control') || 'no-cache');
    const [toVisitor, toEdge] = response.body.tee();
    ctx.waitUntil(cache.put(key, new Response(toEdge, { status: 200, headers: stored })));
    withCsrfCookie(from, headers);
    headers.set('x-namets-cache', 'MISS');
    return new Response(toVisitor, { status: 200, headers });
  };

  const hit = await cache.match(key).catch(() => undefined);
  const age = hit ? (Date.now() - Number(hit.headers.get(STORED_AT) || 0)) / 1000 : Infinity;
  if (!hit || age > staleLimit(url)) return fetchAndStore(request);

  if (age > EDGE_FRESH_S) {
    // Ask without the visitor's cookies: this copy is for everyone.
    const anonymous = new Request(request.url, {
      headers: { accept: request.headers.get('accept') || '*/*' },
    });
    ctx.waitUntil(fetchAndStore(anonymous).then((r) => r.body && r.body.cancel()).catch(() => {}));
  }
  const headers = new Headers(hit.headers);
  headers.set('cache-control', headers.get('x-namets-browser-cache') || 'no-cache');
  headers.delete('x-namets-browser-cache');
  headers.set('x-namets-cache', age > EDGE_FRESH_S ? 'STALE' : 'HIT');
  withCsrfCookie(request, headers);
  const etag = headers.get('etag');
  if (etag && (request.headers.get('if-none-match') || '').split(',').some((t) => t.trim() === etag)) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(hit.body, { status: 200, headers });
}

/* ----------------------------------------------------------------- proxy */
/**
 * Everything the browser said reaches Django. This was once a short list, and it
 * left out X-Requested-With: the executives' buttons saved their change, got a
 * whole page back instead of an answer, and reported a failure that never was.
 */
function forwardedHeaders(request) {
  const headers = new Headers(request.headers);
  const own = /^(cf-|x-forwarded-|x-real-ip$|true-client-ip$|forwarded$|host$|connection$|keep-alive$|upgrade$|te$|transfer-encoding$|content-length$)/;
  // The edge keeps whole copies, so it never asks for a part or for "has it changed?".
  const partial = /^(range|if-none-match|if-modified-since|if-match|if-unmodified-since|if-range)$/;
  for (const name of [...headers.keys()]) {
    if (own.test(name) || partial.test(name)) headers.delete(name);
  }
  headers.set('host', new URL(DJANGO_ORIGIN).host);
  if (!headers.has('accept')) headers.set('accept', '*/*');
  if (!headers.has('user-agent')) headers.set('user-agent', 'namets-worker');
  headers.set('x-forwarded-for', request.headers.get('cf-connecting-ip') || '');
  headers.set('x-forwarded-proto', 'https');
  return headers;
}

async function proxy(request, url, ctx) {
  const target = DJANGO_ORIGIN + url.pathname + url.search;
  const init = { method: request.method, headers: forwardedHeaders(request), redirect: 'manual' };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body;
    init.duplex = 'half';
  }

  // Files whose name carries a content hash can be kept for ever: a new
  // version has a new address. Other scripts and styles are revalidated,
  // because an old copy beside a new page once left the site blank.
  const assetPath = url.pathname;
  const isHashedChunk = /^\/static\/spa\/(chunk|assets\/)[^/]*-[A-Za-z0-9_-]{8,}\.(js|css)$/.test(assetPath)
    || /^\/static\/(?!spa\/).+\.[0-9a-f]{12}\.(js|css)$/.test(assetPath);
  const isTextAsset = /\.(js|css|json)$/.test(assetPath);
  const isAsset = /^\/(static|media)\//.test(assetPath) && (isHashedChunk || !isTextAsset);
  const isRevalidatedAsset = /^\/static\//.test(assetPath) && isTextAsset && !isHashedChunk;
  const cache = caches.default;
  if (isAsset && request.method === 'GET') {
    const hit = await cache.match(request);
    if (hit) {
      const h = new Headers(hit.headers);
      h.set('x-namets-cache', 'HIT');
      return new Response(hit.body, { status: hit.status, headers: h });
    }
  }

  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 100000);
    const r = await fetch(target, { ...init, signal: ctl.signal });
    clearTimeout(t);
    const headers = new Headers(r.headers);
    headers.delete('content-encoding');
    headers.delete('content-length');
    headers.set('x-namets-origin', 'worker');
    // Cloudflare only compresses the types on its list, and 3D models are not on
    // it. The page reads them as plain bytes, so send them as one that is: a
    // scene is a third of the size.
    if (assetPath.endsWith('.glb')) headers.set('content-type', 'application/wasm');
    if (isAsset && request.method === 'GET' && r.status === 200) {
      headers.set('cache-control', 'public, max-age=31536000, immutable');
      headers.set('x-namets-cache', 'MISS');
      const cacheable = new Response(r.body, { status: r.status, headers });
      const toStore = cacheable.clone();
      if (ctx) ctx.waitUntil(cache.put(request, toStore));
      return cacheable;
    }
    if (isRevalidatedAsset && request.method === 'GET') {
      headers.set('cache-control', 'public, max-age=0, must-revalidate');
      headers.set('x-namets-cache', 'MISS');
      return new Response(r.body, { status: r.status, headers });
    }
    return new Response(r.body, { status: r.status, headers });
  } catch (e) {
    return new Response(
      `<!doctype html><html><head><meta charset="utf-8"><title>Backend unreachable</title></head>
       <body style="font-family:system-ui;padding:40px;background:#06150f;color:#e8f1eb">
       <h1>Backend is waking up…</h1>
       <p>The Django API could not be reached from the edge.</p>
       <p><a href="/" style="color:#e6d39a">Retry</a></p></body></html>`,
      { status: 502, headers: { 'content-type': 'text/html; charset=utf-8' } },
    );
  }
}

/* ------------------------------------------------------------- keep-warm */
// Render's free tier spins Django down after ~15 minutes idle, so the next
// visitor waits 30-60s (and some requests surface as 502). A cron trigger
// pings the health endpoint every 10 minutes so the API stays awake.
async function keepWarm() {
  const origin = process.env.WORKER_DJANGO_ORIGIN || DJANGO_ORIGIN;
  try {
    await fetch(origin + '/api/v1/health', {
      headers: { accept: 'application/json', 'user-agent': 'namets-keepwarm' },
    });
  } catch (e) {
    /* best effort: a missed ping only means Render may sleep */
  }
}

/* --------------------------------------------------------------- handler */
export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(keepWarm());
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // Shared edge cache for public catalogue payloads (see contentCache).
    if (url.pathname.startsWith('/api/cache/')) {
      return contentCache(request, url, env, ctx);
    }
    // Our pages may use the voices; other sites may not run them on our account.
    if (url.pathname === '/api/tts' && request.headers.get('sec-fetch-site') === 'cross-site') {
      return new Response('Forbidden', { status: 403 });
    }
    // Hadith narration voices: GET /api/tts?lang=ar|en&voice=<id>&text=...
    // Streams a real Arabic/English voice (Google Translate TTS) so phones
    // without an Arabic system voice still pronounce Arabic correctly.
    // Cached at the edge per text+voice.
    if (url.pathname === '/api/tts') {
      const langRaw = (url.searchParams.get('lang') || 'ar').toLowerCase();
      const lang = langRaw === 'en' ? 'en' : 'ar';
      let text = (url.searchParams.get('text') || '').replace(/\s+/g, ' ').trim().slice(0, 900);
      if (!text) return new Response('text required', { status: 400 });
      const voice = (url.searchParams.get('voice') || '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
      const cacheKey = new Request(`https://tts.namets.local/${lang}/${voice}/${encodeURIComponent(text)}`);
      const edge = caches.default;
      const hit = await edge.match(cacheKey);
      if (hit) return hit;
      // Deepgram Aura-2 (documentary voices: orion, atlas, arcas, zeus, …).
      // Voice ids of the form aura-<speaker> are served by the [ai] binding.
      if (/^aura-/.test(voice)) {
        if (!env.AI) return new Response('AI binding not configured', { status: 503 });
        try {
          const stream = await env.AI.run('@cf/deepgram/aura-2-en', {
            text,
            speaker: voice.slice('aura-'.length),
            encoding: 'mp3',
          });
          const headers = {
            'content-type': 'audio/mpeg',
            'cache-control': 'public, max-age=86400',
            'access-control-allow-origin': '*',
          };
          /* Aura generates audio in real time. Buffer-then-reply meant 6–30s
           * of silence before the first word, so stream the bytes to the
           * client as they arrive and tee a copy into the edge cache. */
          if (stream && typeof stream.tee === 'function') {
            const [toClient, toCache] = stream.tee();
            ctx.waitUntil(
              new Response(toCache).arrayBuffer()
                .then((body) => edge.put(cacheKey, new Response(body, { headers })))
                .catch(() => { /* a missed cache fill only costs one repeat run */ })
            );
            return new Response(toClient, { headers });
          }
          const resp = new Response(stream, { headers });
          ctx.waitUntil(edge.put(cacheKey, resp.clone()));
          return resp;
        } catch (e) {
          return new Response('aura tts failed: ' + (e && e.message ? e.message : e), { status: 502 });
        }
      }
      const upstream = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(text)}`;
      try {
        const r = await fetch(upstream, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML/605.1.15 Safari/604.1)',
            'Referer': 'https://translate.google.com/',
          },
        });
        if (!r.ok) return new Response('tts upstream ' + r.status, { status: 502 });
        const body = await r.arrayBuffer();
        const resp = new Response(body, {
          headers: {
            'content-type': 'audio/mpeg',
            'cache-control': 'public, max-age=86400',
            'access-control-allow-origin': '*',
          },
        });
        ctx.waitUntil(edge.put(cacheKey, resp.clone()));
        return resp;
      } catch (e) {
        return new Response('tts failed', { status: 502 });
      }
    }

    // The public entry point is the SPA (sign-in modal, guide dock, theme
    // toggle, dashboard). The Django homepage remains at /django-home/.
    // Service worker must be served from the origin root to control /app/.
    if (url.pathname === '/sw.js') {
      try {
        const r = await fetch(DJANGO_ORIGIN + '/static/spa/sw.js');
        const headers = new Headers(r.headers);
        headers.set('content-type', 'application/javascript; charset=utf-8');
        headers.set('service-worker-allowed', '/');
        headers.set('cache-control', 'no-cache');
        return new Response(r.body, { status: r.status, headers });
      } catch (e) {
        return new Response("self.addEventListener('fetch',function(){});", {
          headers: { 'content-type': 'application/javascript; charset=utf-8' },
        });
      }
    }
    // Legacy Django-rendered public pages now live in the TypeScript app:
    // send those paths to their /app/ equivalents (portal/admin paths,
    // auth email flows and file downloads are untouched).
    const LEGACY_PUBLIC = [
      ['/django-home/', '/app/'],
      ['/academics/competition-results/', '/app/competition-results/'],
      ['/academics/islamiyya/register/', '/app/academics/islamiyya/register/'],
      ['/academics/islamiyya/status/', '/app/academics/islamiyya/status/'],
      ['/academics/islamiyya/dashboard/', '/app/dashboard'],
      ['/academics/islamiyya/', '/app/academics/islamiyya/'],
      ['/academics/tutorials/', '/app/academics/tutorials/'],
      ['/academics/courses/', '/app/academics/courses/'],
      ['/academics/exams/', '/app/academics/exams/'],
      ['/academics/results/', '/app/academics/exams/'],
      ['/academics/resources/', '/app/resources/'],
      ['/academics/submit-resource/', '/app/resources/submit/'],
      ['/academics/cbt/', '/app/academics/cbt/'],
      ['/academics/', '/app/courses/'],
      ['/events/upcoming/', '/app/events/'],
      ['/events/past/', '/app/events/'],
      ['/events/', '/app/events/'],
      ['/gallery/', '/app/gallery/'],
      ['/patrons/', '/app/patrons/'],
      ['/executives/', '/app/executives/'],
      ['/questions/', '/app/questions/'],
      ['/ask/', '/app/ask/'],
      ['/about/', '/app/about/'],
      ['/developers/', '/app/developers/'],
      ['/apply/tutor/', '/app/apply/tutor/'],
      ['/apply/membership/', '/app/apply/membership/'],
      ['/announcements/', '/app/announcements/'],
      ['/prayer-times/', '/app/prayer-times/'],
      ['/donations/', '/app/donations/'],
      ['/mosque/', '/app/mosque/'],
      ['/article/', '/app/articles/'],
      ['/magazine/', '/app/magazines/'],
      ['/shop/', '/app/business/'],
      ['/free-claims/', '/app/business/free-claims/'],
      ['/bookings/', '/app/business/'],
      ['/forms/', '/app/business/forms/'],
    ];
    const LEGACY_EXCLUDED = [
      '/academics/admin/', '/academics/students/', '/academics/material/',
      '/academics/download/', '/academics/islamiyya/pay', '/academics/islamiyya/slip/',
      '/academics/library/', '/events/calendar/',
    ];
    // Only reading moves: a form sent to an old address must reach Django.
    if ((request.method === 'GET' || request.method === 'HEAD')
        && !LEGACY_EXCLUDED.some((pre) => url.pathname.startsWith(pre))
        && !/^\/academics\/islamiyya\/[^/]+\/pay\//.test(url.pathname)
        && !url.pathname.includes('/admin/')
        && !url.pathname.startsWith('/dashboard/')
        && !url.pathname.startsWith('/app/')
        && !url.pathname.startsWith('/api/')
        && !url.pathname.startsWith('/static/')
        && !url.pathname.startsWith('/media/')
        && !url.pathname.startsWith('/accounts/')) {
      const courseResults = url.pathname.match(/^\/academics\/courses\/([^/]+)\/results\/?$/);
      if (courseResults) {
        return Response.redirect(new URL(`/app/academics/courses/${courseResults[1]}/exams/` + url.search, url).toString(), 302);
      }
      for (const [from, to] of LEGACY_PUBLIC) {
        if (url.pathname === from || url.pathname.startsWith(from)) {
          return Response.redirect(new URL(to + url.pathname.slice(from.length) + url.search, url).toString(), 302);
        }
      }
    }

    if (url.pathname === '/' || url.pathname === '') {
      return Response.redirect(new URL('/app/', url).toString(), 302);
    }
    return mayBeShared(request, url) ? sharedAtEdge(request, url, ctx) : proxy(request, url, ctx);
  },
};
