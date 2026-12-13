/**
 * NAMETS service worker (served at /sw.js so its scope covers /app/).
 *
 * 1) Offline Quran audio: recitation MP3s are cache-first. The reader
 *    downloads the current surah in the background; after that the same
 *    URLs play from Cache Storage even offline. Range requests are never
 *    stored (206 partials would poison the cache) and only complete 200
 *    responses are kept.
 * 2) Offline narration: /api/tts responses (hadith, stories, lessons) are
 *    cached in the same store the page writes to, so background-prefetched
 *    chunks play with no network.
 * 3) Notification clicks: focus an open tab (and navigate it) or open a
 *    fresh one at the notification's target URL.
 */
const AUDIO_CACHE = 'namets-quran-audio-v1';
const NARRATION_CACHE = 'namets-audio-store-v1';
const AUDIO_HOSTS = [
  'cdn.islamic.network',
  'download.quranicaudio.com',
  'server8.mp3quran.net',
  'server7.mp3quran.net',
  'server11.mp3quran.net',
  'everyayah.com',
];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('namets-quran-audio-') && k !== AUDIO_CACHE)
          .map((k) => caches.delete(k)),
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

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch { return; }

  // TTS narration: same-origin and safe to cache for as long as the text
  // and voice pair exists. The page writes here too (background prefetch),
  // so offline playback does not depend on which side stored the response.
  if (url.origin === self.location.origin && url.pathname === '/api/tts') {
    event.respondWith(serveCached(request, NARRATION_CACHE));
    return;
  }

  if (!AUDIO_HOSTS.includes(url.hostname)) return;
  event.respondWith(serveCached(request, AUDIO_CACHE));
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
