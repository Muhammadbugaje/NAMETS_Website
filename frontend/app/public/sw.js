/**
 * NAMETS service worker (served at /sw.js so its scope covers /app/ and /dashboard/).
 *
 * 1) App shell: the HTML shell and the content-hashed JS/CSS chunks listed in
 *    /static/spa/precache.json (written by the Vite build) are precached on
 *    install. Navigations are network-first with a cached shell fallback, so a
 *    cold offline launch still paints the app, on both base paths.
 * 2) Study JSON: `/learn/paths*`, `/modules*` and `/units/*` are cached
 *    stale-while-revalidate. Per-user endpoints (`/progress`, `/quiz`,
 *    `/placement`) are never cached.
 * 3) Public catalogue JSON (home, events, courses, cbt, business, ...) is also
 *    stale-while-revalidate, so repeat pages open before the network answers.
 *    Anything with `Cache-Control: private|no-store` or a `Set-Cookie` header
 *    is never stored, whatever the URL says.
 * 4) Offline Quran audio and `/api/tts` narration remain cache-first.
 * 5) Notification clicks focus an open tab (and navigate it) or open a fresh one.
 */
const SHELL_CACHE = 'namets-shell-v6';
const STATIC_CACHE = 'namets-static-v6';
const API_CACHE = 'namets-api-v2';
const STUDY_CACHE = 'namets-study-json-v2';
const AUDIO_CACHE = 'namets-quran-audio-v1';
const NARRATION_CACHE = 'namets-audio-store-v1';
const SHELL_URL = '/app/';
const AUDIO_HOSTS = [
  'cdn.islamic.network',
  'download.quranicaudio.com',
  'server8.mp3quran.net',
  'server7.mp3quran.net',
  'server11.mp3quran.net',
  'everyayah.com',
];
/** Kept as a fallback if the build manifest is unavailable. */
const CORE_ASSETS = ['/static/spa/app.css', '/static/spa/app.js'];
/** Optional heavy chunks stay on-demand (3D world, Three.js, audio ambience). */
const SKIP_PRECACHE = /(three\.module|prophetWorldEngine|storyLoader|ambience|draco)/;

/** Top-level /api/v1/<name> resources that are public catalogues. */
const PUBLIC_API_ROOTS = new Set([
  'home', 'events', 'courses', 'announcements', 'patrons', 'executives',
  'developers', 'contributors', 'about', 'questions', 'gallery', 'mosque',
  'contact', 'prayer-times', 'articles', 'magazines', 'library', 'business',
  'donations', 'competition-results', 'resources', 'apply', 'islamiyya', 'exams',
]);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL_CACHE);
    const staticCache = await caches.open(STATIC_CACHE);
    // The shell response is what every /app/* and /dashboard/* navigation falls back to.
    try {
      const page = await fetch(SHELL_URL, { cache: 'reload' });
      if (page.ok) await shell.put(SHELL_URL, page.clone());
    } catch { /* first install may be offline */ }

    const urls = new Set(CORE_ASSETS);
    try {
      const manifestResponse = await fetch('/static/spa/precache.json', { cache: 'reload' });
      if (manifestResponse.ok) {
        const manifest = await manifestResponse.json();
        const files = Array.isArray(manifest.files) ? manifest.files : [];
        for (const name of files) {
          if (typeof name === 'string' && /\.(js|css)$/.test(name)
              && (name.indexOf('/') === -1
                  || (name.indexOf('assets/') === 0 && name.indexOf('..') === -1))
              && !SKIP_PRECACHE.test(name)) {
            urls.add(`/static/spa/${name}`);
          }
        }
      }
    } catch { /* manifest not built yet: core assets still cache */ }

    await Promise.all([...urls].map(async (url) => {
      try {
        const res = await fetch(url, { cache: 'reload' });
        if (res.ok) await staticCache.put(url, res);
      } catch { /* a missing optional chunk must not fail install */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => (
          (k.startsWith('namets-quran-audio-') && k !== AUDIO_CACHE)
          || (k.startsWith('namets-shell-') && k !== SHELL_CACHE)
          || (k.startsWith('namets-static-') && k !== STATIC_CACHE)
          || (k.startsWith('namets-api-') && k !== API_CACHE)
          || (k.startsWith('namets-study-json-') && k !== STUDY_CACHE)
        )).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

/** Cache-first handler shared by recitation files and streamed narration. */
async function serveCached(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  const response = await fetch(request);
  // Only complete responses are cacheable; 206 partials (Range seeks)
  // must never be stored or later plays would be truncated.
  if (response.status === 200) {
    try { await cache.put(request, response.clone()); } catch { /* quota etc. */ }
  }
  return response;
}

/** Never store a private, uncacheable or cookie-setting response. */
function canStore(response) {
  if (!response || response.status !== 200) return false;
  if (response.headers.has('set-cookie')) return false;
  const control = (response.headers.get('cache-control') || '').toLowerCase();
  if (control.includes('no-store') || control.includes('private')) return false;
  return true;
}

function isStudyApi(url) {
  const path = url.pathname;
  if (!path.startsWith('/api/v1/islam/')) return false;
  if (path.startsWith('/api/v1/islam/progress')) return false;
  if (path.startsWith('/api/v1/islam/quiz')) return false;
  if (path.startsWith('/api/v1/islam/placement')) return false;
  return (
    path.startsWith('/api/v1/islam/learn/')
    || path.startsWith('/api/v1/islam/units/')
    || path.startsWith('/api/v1/islam/modules')
  );
}

function isPublicApi(url) {
  const path = url.pathname;
  if (!path.startsWith('/api/v1/')) return false;
  const rest = path.slice('/api/v1/'.length);
  const root = rest.split('/')[0];
  if (root === 'cbt') return rest === 'cbt';
  if (!PUBLIC_API_ROOTS.has(root)) return false;
  if (path.includes('/enrollment')) return false;
  return true;
}

/** Stale-while-revalidate: answer from cache at once, refresh behind. */
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const key = request.url;
  const hit = await cache.match(key, { ignoreVary: true });
  const network = fetch(request).then((response) => {
    if (canStore(response)) cache.put(key, response.clone()).catch(() => {});
    return response;
  });
  if (hit) {
    network.catch(() => {});
    return hit;
  }
  try {
    return await network;
  } catch (error) {
    const fallback = await cache.match(key, { ignoreVary: true });
    if (fallback) return fallback;
    throw error;
  }
}

async function navigation(request) {
  const shell = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
      shell.put(SHELL_URL, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    const cached = await shell.match(SHELL_URL, { ignoreVary: true });
    if (cached) return cached;
    return new Response(
      '<!doctype html><meta charset="utf-8"><title>Offline</title>'
      + '<body style="font-family:system-ui;padding:40px;line-height:1.6">'
      + '<h1>You are offline</h1><p>Open the app once with a connection to store the shell.</p></body>',
      { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }
}

function isAppPath(pathname) {
  return pathname === '/app' || pathname.startsWith('/app/')
    || pathname === '/dashboard' || pathname.startsWith('/dashboard/');
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch { return; }

  if (request.mode === 'navigate' && url.origin === self.location.origin
      && isAppPath(url.pathname)) {
    event.respondWith(navigation(request));
    return;
  }

  // Static SPA assets. Content-hashed chunks are safe to serve cache-first
  // by their exact URL. The fixed-name entry shell (app.js / app.css) is
  // NOT content-hashed, so it must always revalidate over the network and
  // only fall back to cache when offline. Caching it by path and ignoring
  // the ?v= query pinned old bundles in browsers across deploys.
  if (url.origin === self.location.origin && url.pathname.startsWith('/static/spa/')) {
    if (url.pathname.endsWith('/sw.js') || url.pathname.endsWith('/precache.json')) return;
    const pathname = url.pathname;
    const isFixedEntry = pathname === '/static/spa/app.js' || pathname === '/static/spa/app.css';
    if (isFixedEntry) {
      event.respondWith((async () => {
        const cache = await caches.open(STATIC_CACHE);
        try {
          const response = await fetch(request, { cache: 'no-cache' });
          if (response.ok) {
            // Store under the canonical path; ?v= changes every deploy and
            // must not create an unbounded set of stale copies.
            cache.put(pathname, response.clone()).catch(() => {});
          }
          return response;
        } catch (error) {
          const fallback = await cache.match(pathname, { ignoreVary: true });
          if (fallback) return fallback;
          throw error;
        }
      })());
      return;
    }
    event.respondWith((async () => {
      const cache = await caches.open(STATIC_CACHE);
      const hit = await cache.match(request, { ignoreVary: true });
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok) cache.put(request, response.clone()).catch(() => {});
      return response;
    })());
    return;
  }

  // TTS narration: same-origin and safe to cache for as long as the text
  // and voice pair exists.
  if (url.origin === self.location.origin && url.pathname === '/api/tts') {
    event.respondWith(serveCached(request, NARRATION_CACHE));
    return;
  }

  if (url.origin === self.location.origin && isStudyApi(url)) {
    event.respondWith(staleWhileRevalidate(request, STUDY_CACHE));
    return;
  }

  if (url.origin === self.location.origin && isPublicApi(url)) {
    event.respondWith(staleWhileRevalidate(request, API_CACHE));
    return;
  }

  if (!AUDIO_HOSTS.includes(url.hostname)) return;
  event.respondWith(serveCached(request, AUDIO_CACHE));
});

/** The page can ask the worker to store a level after it has fetched the
    JSON itself. Keeping this message makes the two caches converge. */
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'CLEAR_API_CACHE') {
    event.waitUntil(caches.delete(API_CACHE).then(() => undefined));
    return;
  }
  if (data.type !== 'CACHE_STUDY_URLS' || !Array.isArray(data.urls)) return;
  event.waitUntil((async () => {
    const cache = await caches.open(STUDY_CACHE);
    await Promise.all(data.urls.map(async (url) => {
      try {
        const absolute = new URL(url, self.location.origin).href;
        const response = await fetch(absolute, { headers: { accept: 'application/json' } });
        if (response.ok) await cache.put(absolute, response);
      } catch { /* best effort */ }
    }));
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || '/app/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) client.navigate(target).catch(() => {});
          return undefined;
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
      return undefined;
    }),
  );
});
