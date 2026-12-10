/**
 * NAMETS service worker (served at /sw.js so its scope covers /app/).
 *
 * 1) Offline Quran audio: recitation MP3s are cache-first. The reader's
 *    "Download surah" button fetches every ayah file once; after that the
 *    same URLs play from Cache Storage even offline. Range requests are
 *    never stored (206 partials would poison the cache) and only complete
 *    200 responses are kept.
 * 2) Notification clicks: focus an open tab (and navigate it) or open a
 *    fresh one at the notification's target URL.
 */
const AUDIO_CACHE = 'namets-quran-audio-v1';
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

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch { return; }
  if (!AUDIO_HOSTS.includes(url.hostname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(AUDIO_CACHE);
    const hit = await cache.match(request, { ignoreVary: true });
    if (hit) return hit;
    const response = await fetch(request);
    // Only complete responses are cacheable; 206 partials (Range seeks)
    // must never be stored or later plays would be truncated.
    if (response.status === 200) {
      try { await cache.put(request, response.clone()); } catch { /* quota etc. */ }
    }
    return response;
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
