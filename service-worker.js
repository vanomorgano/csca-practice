'use strict';

const CACHE_NAME = 'csca-math-v26';
const APP_SHELL = [
  './',
  './index.html',
  './style.css?v=26',
  './questions.js?v=26',
  './vocabulary.js?v=26',
  './app.js?v=26',
  './manifest.json?v=26'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME)
    .then(cache => cache.addAll(APP_SHELL.map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('csca-math-') && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).then(async response => {
        const home = new URL('./', self.registration.scope);
        const index = new URL('./index.html', self.registration.scope);
        if (response.ok && response.headers.get('content-type')?.includes('text/html') &&
            (url.pathname === home.pathname || url.pathname === index.pathname)) {
          await caches.open(CACHE_NAME).then(cache => cache.put(home, response.clone())).catch(() => {});
        }
        return response;
      }).catch(async () => (await caches.match(request)) || (await caches.match(new URL('./', self.registration.scope))) || caches.match(new URL('./index.html', self.registration.scope)))
    );
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Query versions are part of the key; never mix assets from older releases.
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  })());
});
