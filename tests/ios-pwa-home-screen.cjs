'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createDriver, siteUrl, startServer, wait } = require('./ios-appium-helper.cjs');

(async () => {
  let server;
  let driver;
  try {
    server = await startServer();
    driver = await createDriver();
    await driver.setTimeout({ implicit: 0, pageLoad: 45_000 });
    await driver.url(siteUrl);
    await driver.$('#homeTab').waitForDisplayed({ timeout: 45_000 });

    const pwaSetup = await driver.execute(async () => {
      const manifestUrl = document.querySelector('link[rel="manifest"]')?.href;
      if (!manifestUrl) throw new Error('На странице нет manifest.json');
      const response = await fetch(manifestUrl);
      const manifest = await response.json();
      return {
        name: manifest.name,
        shortName: manifest.short_name,
        display: manifest.display,
        scope: new URL(manifest.scope, manifestUrl).pathname,
        iosMeta: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.content
      };
    });
    assert.equal(pwaSetup.display, 'standalone');
    assert.equal(pwaSetup.scope, '/csca-practice/');
    assert.equal(pwaSetup.iosMeta, 'yes');

    const label = (process.env.CSCA_PWA_ICON_LABEL || pwaSetup.shortName || 'CSCA').replace(/'/g, "\\'");
    await driver.execute('mobile: pressButton', { name: 'home' });
    await driver.switchContext('NATIVE_APP');
    const icon = await driver.$(`-ios predicate string:type == 'XCUIElementTypeIcon' AND label CONTAINS[c] '${label}'`);
    await icon.waitForDisplayed({ timeout: 20_000 });
    await icon.click();
    await wait(3_000);

    const artifactDir = path.resolve(process.cwd(), 'test-results', 'ios');
    fs.mkdirSync(artifactDir, { recursive: true });
    const screenshot = path.join(artifactDir, 'pwa-home-screen-iphone.png');
    await driver.saveScreenshot(screenshot);

    const deadline = Date.now() + 15_000;
    let contexts = [];
    while (Date.now() < deadline) {
      try { contexts = await driver.getContexts(); } catch { contexts = []; }
      if (contexts.some(context => String(context).startsWith('WEBVIEW'))) break;
      await wait(500);
    }
    const webContext = contexts.find(context => String(context).startsWith('WEBVIEW'));
    if (!webContext) {
      throw new Error(`Иконка открылась, скриншот сохранён, но iOS не отдала WebView для DOM-проверки. Проверь Safari → Дополнительно → Веб-инспектор и удалённую автоматизацию. Скриншот: ${screenshot}`);
    }

    await driver.switchContext(webContext);
    const mode = await driver.execute(() => ({
      standalone: window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches,
      title: document.title,
      url: window.location.href,
      viewport: { width: window.innerWidth, height: window.innerHeight }
    }));
    assert.equal(mode.standalone, true, 'Запуск с иконки не включил standalone-режим: ' + JSON.stringify(mode));
    assert.match(mode.url, /github\.io\/csca-practice\//);

    console.log('PWA с экрана «Домой»: иконка открылась в standalone-режиме.');
    console.log(JSON.stringify(mode));
    console.log('Скриншот: ' + screenshot);
  } catch (error) {
    console.error(error.stack || error);
    process.exitCode = 1;
  } finally {
    try { await driver?.deleteSession(); } catch {}
    try { server?.kill(); } catch {}
  }
})();
