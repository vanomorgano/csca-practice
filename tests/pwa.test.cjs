'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file));
const manifest = JSON.parse(read('manifest.json'));
const html = read('index.html').toString();
const worker = read('service-worker.js').toString();
const scope = 'https://vanomorgano.github.io/csca-practice/';

function png(file) {
  const data = read(file);
  assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  let width, height, color, depth;
  const compressed = [];
  for (let offset = 8; offset < data.length;) {
    const length = data.readUInt32BE(offset);
    const kind = data.toString('ascii', offset + 4, offset + 8);
    const chunk = data.subarray(offset + 8, offset + 8 + length);
    const crc = data.readUInt32BE(offset + 8 + length);
    assert.equal(crc32(data.subarray(offset + 4, offset + 8 + length)), crc, file + ' CRC');
    if (kind === 'IHDR') {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      depth = chunk[8];
      color = chunk[9];
    }
    if (kind === 'IDAT') compressed.push(chunk);
    offset += length + 12;
    if (kind === 'IEND') break;
  }
  assert.equal(depth, 8);
  assert.equal(color, 6);
  const pixels = zlib.inflateSync(Buffer.concat(compressed));
  assert.equal(pixels.length, height * (1 + width * 4));
  for (let y = 0; y < height; y++) assert.equal(pixels[y * (1 + width * 4)], 0);
  return { width, height, pixels };
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

test('manifest preserves the installed iOS identity and GitHub Pages scope', () => {
  const manifestUrl = new URL('manifest.json?v=40', scope);
  assert.equal(manifest.name, 'CSCA · Математика');
  assert.equal(manifest.short_name, 'CSCA');
  assert.equal(new URL(manifest.start_url, manifestUrl).href, scope);
  assert.equal(new URL(manifest.scope, manifestUrl).href, scope);
  // Before an explicit id was added, the resolved start_url was the app id.
  assert.equal(new URL(manifest.id, new URL(scope).origin).href, scope);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.prefer_related_applications, false);
  assert.match(html, /name="apple-mobile-web-app-capable" content="yes"/);
  assert.match(html, /name="apple-mobile-web-app-status-bar-style" content="black-translucent"/);
  assert.match(html, /rel="apple-touch-icon" sizes="180x180" href="\.\/icons\/apple-touch-icon\.png"/);
  assert.equal(png('icons/apple-touch-icon.png').width, 180);
});

test('each required PNG resolves under the published path and maskable marks fit the safe circle', () => {
  for (const purpose of ['any', 'maskable']) {
    for (const size of [192, 512]) {
      const icon = manifest.icons.find(i => i.purpose === purpose && i.sizes === size + 'x' + size);
      assert.ok(icon);
      assert.equal(icon.type, 'image/png');
      assert.ok(new URL(icon.src, new URL('manifest.json', scope)).href.startsWith(scope + 'icons/'));
      const { width, height, pixels } = png(icon.src);
      assert.equal(width, size);
      assert.equal(height, size);
      if (purpose === 'maskable') {
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
          const at = y * (1 + size * 4) + 1 + x * 4;
          assert.equal(pixels[at + 3], 255, 'maskable background must be opaque');
          if (pixels[at] > 100) {
            assert.ok(Math.hypot((x + .5) / size - .5, (y + .5) / size - .5) <= .4, 'mark outside safe circle');
          }
        }
      }
    }
  }
});

function workerHarness() {
  const listeners = {};
  const buckets = new Map();
  let network = async req => {
    const url = new URL(typeof req === 'string' || req instanceof URL ? req : req.url);
    const relative = url.pathname.slice(new URL(scope).pathname.length) || 'index.html';
    const file = path.join(root, relative);
    if (!fs.existsSync(file)) return new Response('missing', { status: 404 });
    return new Response(fs.readFileSync(file), { headers: { 'Content-Type': relative.endsWith('.html') ? 'text/html' : 'application/octet-stream' } });
  };
  const key = req => typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
  const caches = {
    async open(name) {
      if (!buckets.has(name)) buckets.set(name, new Map());
      const entries = buckets.get(name);
      return {
        async match(req) { return entries.get(key(req))?.clone(); },
        async put(req, response) { entries.set(key(req), response.clone()); },
        async addAll(requests) {
          const results = await Promise.all(requests.map(async req => [req, await network(req)]));
          if (results.some(([, response]) => !response.ok)) throw new Error('precache failed');
          for (const [req, response] of results) entries.set(key(req), response.clone());
        }
      };
    },
    async keys() { return [...buckets.keys()]; },
    async delete(name) { return buckets.delete(name); }
  };
  const state = { skipped: false, claimed: false };
  const self = {
    location: new URL(scope + 'service-worker.js'),
    registration: { scope },
    addEventListener(type, fn) { listeners[type] = fn; },
    async skipWaiting() { state.skipped = true; },
    clients: { async claim() { state.claimed = true; } }
  };
  vm.runInNewContext(worker, { self, caches, URL, Request, Response, fetch: (...args) => network(...args) });
  return {
    buckets, caches, state,
    setNetwork(fn) { network = fn; },
    async lifecycle(type) {
      let pending;
      listeners[type]({ waitUntil(p) { pending = p; } });
      await pending;
    },
    async fetch(url, mode = 'cors', method = 'GET') {
      let pending;
      listeners.fetch({ request: { url, mode, method }, respondWith(p) { pending = p; } });
      return pending;
    }
  };
}

test('worker installs a complete offline shell and retains earlier releases on activation', async () => {
  const h = workerHarness();
  for (const name of ['csca-math-v38', 'csca-math-v39', 'csca-math-v40', 'unrelated']) await h.caches.open(name);
  await h.lifecycle('install');
  assert.equal(h.state.skipped, true);
  await h.lifecycle('activate');
  assert.equal(h.state.claimed, true);
  assert.deepEqual([...h.buckets.keys()].sort(), ['csca-math-v39', 'csca-math-v40', 'csca-math-v62', 'unrelated'].sort());
  h.setNetwork(async () => { throw new Error('offline'); });
  const home = await h.fetch(scope, 'navigate');
  assert.match(await home.text(), /app\.js\?v=62/);
  assert.equal((await h.fetch(scope + 'app.js?v=62')).status, 200);
  assert.equal((await h.fetch(scope + 'sample-prototypes.js?v=62')).status, 200);
  assert.equal((await h.fetch(scope + 'icons/maskable-512.png')).status, 200);
  assert.equal(await h.fetch('https://example.com/app.js'), undefined);
  assert.equal(await h.fetch('https://vanomorgano.github.io/other/app.js'), undefined);
  assert.equal(await h.fetch(scope + 'app.js?v=62', 'cors', 'POST'), undefined);
});

test('failed or stale deployments do not activate or replace the previous shell', async () => {
  const h = workerHarness();
  await h.caches.open('csca-math-v40');
  h.setNetwork(async () => new Response('old page', { headers: { 'Content-Type': 'text/html' } }));
  await assert.rejects(h.lifecycle('install'), /does not match/);
  assert.equal(h.state.skipped, false);
  assert.equal(h.buckets.has('csca-math-v40'), true);
  assert.equal(h.buckets.has('csca-math-v62'), false);
  const missing = workerHarness();
  missing.setNetwork(async () => new Response('missing', { status: 404 }));
  await assert.rejects(missing.lifecycle('install'), /precache failed/);
  assert.equal(missing.state.skipped, false);
});

test('a newer online page cannot poison the current offline shell', async () => {
  const h = workerHarness();
  await h.lifecycle('install');
  h.setNetwork(async () => new Response(html.replaceAll('?v=62', '?v=63'), { headers: { 'Content-Type': 'text/html' } }));
  assert.match(await (await h.fetch(scope, 'navigate')).text(), /app\.js\?v=63/);
  h.setNetwork(async () => { throw new Error('offline'); });
  assert.match(await (await h.fetch(scope, 'navigate')).text(), /app\.js\?v=62/);
});

test('open older pages can still load their versioned assets', async () => {
  const h = workerHarness();
  const old = await h.caches.open('csca-math-v39');
  await old.put(scope + 'app.js?v=39', new Response('old application'));
  await h.lifecycle('install');
  h.setNetwork(async () => { throw new Error('offline'); });
  assert.equal(await (await h.fetch(scope + 'app.js?v=39')).text(), 'old application');
});

test('application updates never automatically reload the page', () => {
  const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');
  assert.doesNotMatch(html, /location\.reload\s*\(/);
  assert.doesNotMatch(app, /registration\.update\s*\(/);
});
