/**
 * Offline recitation storage.
 *
 * A tiny link to Google Drive would need OAuth credentials and a consent
 * screen we don't have — and it would only help Drive users. What actually
 * serves students better: download a whole surah's recitation (one file
 * per ayah from the same CDN the player streams from) into the browser's
 * Cache Storage via the service worker. After that, plays hit the cache
 * first and keep working offline, per reciter, per surah.
 */
export const AUDIO_CACHE = 'namets-quran-audio-v1';

export function registerOfflineWorker(): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  void navigator.serviceWorker
    .register('/sw.js', { updateViaCache: 'none' })
    .then((registration) => {
      // Ask for a fresh worker check on every load so a deploy is picked up
      // even if the browser's own update timer has not fired yet.
      registration.update().catch(() => { /* offline is best-effort */ });
    })
    .catch(() => { /* offline is best-effort */ });
  if (!hadController) return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
}

export async function cachedAudioCount(urls: string[]): Promise<number> {
  if (typeof caches === 'undefined') return 0;
  try {
    const cache = await caches.open(AUDIO_CACHE);
    let count = 0;
    for (const u of urls) {
      if (await cache.match(u, { ignoreVary: true })) count += 1;
    }
    return count;
  } catch {
    return 0;
  }
}

/** Only the files that still need a network trip. */
export async function uncachedAudioUrls(urls: string[]): Promise<string[]> {
  if (typeof caches === 'undefined') return urls;
  try {
    const cache = await caches.open(AUDIO_CACHE);
    const missing: string[] = [];
    for (const u of urls) {
      if (!(await cache.match(u, { ignoreVary: true }))) missing.push(u);
    }
    return missing;
  } catch {
    return urls;
  }
}

/**
 * Download every ayah file for a surah so it plays offline. Requests go
 * through the service worker, which stores complete 200 responses.
 * `no-cors` because the audio CDN does not send CORS headers for fetch();
 * opaque responses are still perfectly playable and cacheable.
 */
export async function downloadAyahsAudio(
  urls: string[],
  onProgress?: (done: number, total: number) => void,
): Promise<{ done: number; failed: number }> {
  let done = 0;
  let failed = 0;
  const queue = [...urls];
  const workers = Array.from({ length: 4 }, async () => {
    for (;;) {
      const url = queue.shift();
      if (!url) return;
      try {
        const res = await fetch(url, { mode: 'no-cors', cache: 'force-cache' });
        // Opaque (no-cors) responses report status 0; a thrown error is a
        // genuine failure. Basic responses must be ok.
        if (res.type !== 'opaque' && !res.ok) throw new Error(`HTTP ${res.status}`);
        done += 1;
      } catch {
        failed += 1;
      }
      onProgress?.(done + failed, urls.length);
    }
  });
  await Promise.all(workers);
  return { done, failed };
}
