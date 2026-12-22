// Lets Spooky Cafe open without the internet.
// It always tries for the newest game first, and uses the saved copy when offline or when the internet is very slow.
const SAVED = 'spooky-cafe-1';
const FILES = ['./', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const PATIENCE = 3000;

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(SAVED).then(saved => saved.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', e => e.waitUntil((async () => {
  // other games can share this web address, so only tidy up our own old copies
  for (const name of await caches.keys()) if (name.startsWith('spooky-cafe-') && name !== SAVED) await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), home = new URL('./', self.location).href;
  const key = [home, home + 'index.html'].includes(url.origin + url.pathname) ? home : url.href;
  if (e.request.method !== 'GET' || !FILES.some(f => new URL(f, home).href === key)) return;

  // 'no-store' so that one stuck request can't hold up the next
  const newest = fetch(key, { cache: 'no-store' }).then(async reply => {
    if (!reply.ok || reply.redirected) throw new Error('not the game');       // such as a hotel wifi sign-in page
    const copy = reply.clone();
    await caches.open(SAVED).then(saved => saved.put(key, copy)).catch(() => {});
    return reply;
  });
  e.waitUntil(newest.catch(() => {}));
  e.respondWith((async () => {
    const copy = await caches.open(SAVED).then(saved => saved.match(key)).catch(() => {});
    if (!copy) return newest;
    return Promise.race([newest.catch(() => copy), new Promise(done => setTimeout(done, PATIENCE, copy))]);
  })());
});
