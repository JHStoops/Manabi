// IF-02, SDD section 9 (PWA): caches the app shell and recently played audio. No offline study:
// API calls are never cached, so progress always comes from the server.
// #362: the build stamps its id here (scripts/serviceWorkerBuild.cjs), so every deploy changes
// this file, installs a new worker and gets a fresh shell cache; activate deletes the old ones.
const BUILD = '__BUILD_ID__';
const SHELL = `shell-${BUILD}`;
const AUDIO = 'audio-v1';
const AUDIO_LIMIT = 50;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.add('/'))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  const keep = [SHELL, AUDIO];
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !keep.includes(k)).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') && request.destination !== 'audio') return;

  if (request.destination === 'audio') {
    // #370, FR-132: network first, so a new recording or a regenerated clip plays at once; the
    // cached copy only covers a failed network.
    event.respondWith(networkFirst(request, AUDIO, AUDIO_LIMIT));
  } else if (request.mode === 'navigate') {
    // Network first so a new deploy shows at once; the cached shell only covers a failed network.
    event.respondWith(
      fetch(request).catch(() => caches.match('/').then((r) => r ?? Response.error())),
    );
  } else if (url.pathname.startsWith('/assets/')) {
    // Hashed file names never change, so cache them for this build.
    event.respondWith(cacheFirst(request, SHELL));
  }
});

async function cacheFirst(request, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.status === 200) await cache.put(request, response.clone());
  return response;
}

async function networkFirst(request, name, limit) {
  const cache = await caches.open(name);
  let response;
  try {
    response = await fetch(request);
  } catch (err) {
    const hit = await cache.match(request);
    if (hit) return hit;
    throw err;
  }
  // A stopped API container answers 502/503/504 through the proxy: that is offline too.
  if (response.status >= 500) return (await cache.match(request)) ?? response;
  // 206 (range) responses cannot be cached. The limit assumes cache.keys() lists entries in
  // insertion order and that put appends (the Cache API spec's "put" removes a matching entry,
  // then appends), so a replayed clip moves to the end and the least recently played go first.
  if (response.status === 200) {
    try {
      await cache.put(request, response.clone());
      const keys = await cache.keys();
      await Promise.all(
        keys.slice(0, Math.max(0, keys.length - limit)).map((k) => cache.delete(k)),
      );
    } catch {
      // A full or unavailable cache must not stop the clip from playing.
    }
  }
  return response;
}
