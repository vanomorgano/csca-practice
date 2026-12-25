'use strict';
// Run with a Chrome or Edge executable as the first argument. No user profile is used.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');

const binary = process.argv[2];
if (!binary) throw new Error('Укажите путь к Chrome или Edge.');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitFor(fn, description, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { const result = await fn(); if (result) return result; } catch {}
    await delay(100);
  }
  throw new Error('Не дождались: ' + description);
}
async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

class Protocol {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.pending = new Map();
    this.events = new Map();
    this.sequence = 0;
    this.open = new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve, { once: true });
      this.socket.addEventListener('error', reject, { once: true });
    });
    this.socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const waiter = this.pending.get(message.id);
        if (!waiter) return;
        this.pending.delete(message.id);
        clearTimeout(waiter.timer);
        if (message.error) waiter.reject(new Error(message.error.message));
        else waiter.resolve(message.result);
      } else {
        for (const listener of this.events.get(message.method) || []) listener(message.params);
      }
    });
  }
  async send(method, params = {}) {
    await this.open;
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(method + ' timeout')); }, 30000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, callback) {
    if (!this.events.has(method)) this.events.set(method, new Set());
    this.events.get(method).add(callback);
  }
  once(method) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.events.get(method)?.delete(callback); reject(new Error(method + ' timeout')); }, 30000);
      const callback = params => { clearTimeout(timer); this.events.get(method).delete(callback); resolve(params); };
      this.on(method, callback);
    });
  }
  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
}

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'csca-browser-profile-'));
  const port = await freePort();
  const base = 'http://127.0.0.1:' + port;
  let server, browser, protocol;
  let stderr = '';
  try {
    server = spawn('python3', [path.join(__dirname, 'pwa-test-server.py'), '--port', String(port)], { stdio: 'ignore' });
    await waitFor(async () => (await fetch(base + '/__pwa_test/status')).ok, 'локальный сервер');
    browser = spawn(binary, ['--headless=new', '--remote-debugging-address=127.0.0.1',
      '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run',
      '--no-default-browser-check', '--disable-background-networking', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    browser.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-6000); });
    const debuggingPort = await waitFor(() => {
      const file = path.join(profile, 'DevToolsActivePort');
      return fs.existsSync(file) && Number(fs.readFileSync(file, 'utf8').split('\n')[0]);
    }, 'браузер');
    const pages = await (await fetch('http://127.0.0.1:' + debuggingPort + '/json/list')).json();
    protocol = new Protocol(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
    const errors = [];
    protocol.on('Runtime.exceptionThrown', event => errors.push(event.exceptionDetails.text));
    protocol.on('Runtime.consoleAPICalled', event => {
      if (event.type === 'error') errors.push(event.args.map(arg => arg.value || arg.description).join(' '));
    });
    await protocol.send('Page.enable');
    await protocol.send('Runtime.enable');
    const loaded = protocol.once('Page.loadEventFired');
    await protocol.send('Page.navigate', { url: base + '/csca-practice/' });
    await loaded;
    await protocol.evaluate(`(async () => {
      const registration = await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
      return registration.scope;
    })()`);
    const manifest = await protocol.send('Page.getAppManifest');
    const installability = await protocol.send('Page.getInstallabilityErrors');
    console.log('Manifest errors:', JSON.stringify(manifest.errors));
    console.log('Installability errors:', JSON.stringify(installability.installabilityErrors));
    assert.deepEqual(installability.installabilityErrors, []);
    assert.deepEqual((manifest.errors || []).filter(error => error.critical), []);
    for (const [width, height] of [[768, 1024], [800, 1280], [1024, 768], [1280, 800]]) {
      await protocol.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
      await protocol.send('Emulation.setTouchEmulationEnabled', { enabled: true });
      const result = await protocol.evaluate(`(async () => {
        const results = [];
        for (const tab of ['home', 'practice', 'reference', 'profile']) {
          document.querySelector('[data-tab="' + tab + '"]').click();
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const nav = [...document.querySelectorAll('.nav-item')].map(e => e.getBoundingClientRect());
          const overlap = nav.some((r, i) => i && r.left < nav[i - 1].right - 1);
          results.push({tab, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
            overlap, visible: !document.getElementById(tab + 'Tab').hidden});
        }
        document.querySelector('[data-tab="home"]').click();
        return results;
      })()`);
      for (const item of result) assert.ok(!item.overflow && !item.overlap && item.visible, width + '×' + height + ': ' + JSON.stringify(item));
      console.log('Tablet layout OK:', width + '×' + height);
    }
    assert.deepEqual(errors, [], 'Ошибки JavaScript');
    await fetch(base + '/__pwa_test/offline?on=1');
    try {
      const offlineLoaded = protocol.once('Page.loadEventFired');
      await protocol.send('Page.navigate', { url: base + '/csca-practice/index.html?offline-test=1' });
      await offlineLoaded;
      const offline = await protocol.evaluate(`({title: document.title, topics: document.querySelector('#topics')?.children.length, controlled: Boolean(navigator.serviceWorker.controller)})`);
      assert.ok(offline.topics > 0 && offline.controlled, 'Офлайн-страница не загрузилась');
      console.log('Offline navigation OK');
    } finally { await fetch(base + '/__pwa_test/offline?on=0'); }
    console.log('PWA checks passed');
  } catch (error) {
    console.error(error.stack, stderr);
    process.exitCode = 1;
  } finally {
    protocol?.socket.close();
    browser?.kill();
    server?.kill();
    if (browser && browser.exitCode === null) await Promise.race([new Promise(resolve => browser.once('exit', resolve)), delay(3000)]);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); } catch {}
  }
})();
