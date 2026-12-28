'use strict';

const CACHE_PREFIX = 'csca-math-';
const VERSION = 72;
const CACHE_NAME = CACHE_PREFIX + 'v' + VERSION;
const APP_SHELL = [
  './',
  './index.html',
  './style.css?v=72',
  './design.css?v=72',
  './theme.js?v=72',
  './frame-guard.js?v=72',
  './questions.js?v=72',
  './sample-prototypes.js?v=72',
  './session-questions.js?v=72',
  './vocabulary.js?v=72',
  './archive.js?v=72',
  './app.js?v=72',
  './learning-tools.js?v=72',
  './sync-config.js?v=72',
  './daily-plan.js?v=72',
  './past-papers.js?v=72',
  './sync.js?v=72',
  './manifest.json?v=72',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-192.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png'
];
const inScope = path => new URL(path, self.registration.scope);

function isCurrentPage(html) {
  return ['archive.js', 'frame-guard.js', 'theme.js', 'design.css', 'style.css', 'sample-prototypes.js', 'questions.js', 'session-questions.js', 'vocabulary.js', 'learning-tools.js', 'app.js', 'sync-config.js', 'daily-plan.js', 'past-papers.js', 'sync.js', 'manifest.json']
    .every(file => html.includes(file + '?v=' + VERSION + '"'));
}

function isHome(url) {
  return url.pathname === inScope('./').pathname || url.pathname === inScope('./index.html').pathname;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL.map(path => new Request(inScope(path), { cache: 'reload' })));
    // A partially propagated deployment must never replace a working offline shell.
    const home = await cache.match(inScope('./'));
    if (!home || !isCurrentPage(await home.text())) {
      await caches.delete(CACHE_NAME);
      throw new Error('The application shell does not match the worker version.');
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = (await caches.keys())
      .filter(key => /^csca-math-v\d+$/.test(key) && key !== CACHE_NAME)
      .sort((a, b) => Number(b.split('v').pop()) - Number(a.split('v').pop()));
    // Keep two earlier releases for pages that are still open during an update.
    await Promise.all(keys.slice(2).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function cachedAsset(request) {
  const current = await caches.open(CACHE_NAME);
  const match = await current.match(request);
  if (match) return match;
  const previous = (await caches.keys()).filter(key => /^csca-math-v\d+$/.test(key) && key !== CACHE_NAME);
  for (const key of previous) {
    const found = await (await caches.open(key)).match(request);
    if (found) return found;
  }
  return null;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;

  if (request.mode === 'navigate' && isHome(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request, { cache: 'no-store' });
        if (response.ok && response.headers.get('content-type')?.includes('text/html') &&
            isCurrentPage(await response.clone().text())) {
          await cache.put(inScope('./'), response.clone()).catch(() => {});
        }
        return response;
      } catch {
        return (await cache.match(inScope('./'))) || (await cache.match(inScope('./index.html'))) ||
          new Response('Нет сети и сохранённой версии.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  // Only application resources are cached. Other requests keep normal browser behaviour.
  const relativePath = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (!/^(?:archive\.js|frame-guard\.js|theme\.js|(?:style|design)\.css|questions\.js|sample-prototypes\.js|session-questions\.js|vocabulary\.js|learning-tools\.js|app\.js|daily-plan\.js|past-papers\.js|sync(?:-config)?\.js|manifest\.json|icons\/[\w-]+\.png)$/.test(relativePath)) return;
  event.respondWith((async () => {
    const cached = await cachedAsset(request);
    if (cached) return cached;
    const response = await fetch(request);
    // Cache only this release's known resources, never a new release under an old key.
    if (response.ok && APP_SHELL.some(path => inScope(path).href === url.href)) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  })());
});
