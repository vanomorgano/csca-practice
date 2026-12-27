'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createDriver, siteUrl, startServer, wait } = require('./ios-appium-helper.cjs');

(async () => {
  let server;
  let driver;
  const errors = [];
  try {
    server = await startServer();
    driver = await createDriver();
    await driver.setTimeout({ implicit: 0, pageLoad: 45_000 });
    await driver.url(siteUrl);
    await driver.$('#homeTab').waitForDisplayed({ timeout: 45_000 });
    assert.match(await driver.getTitle(), /CSCA/);

    await driver.execute(() => {
      window.__cscaIosErrors = [];
      window.addEventListener('error', event => window.__cscaIosErrors.push(event.message || 'Ошибка ресурса'), true);
      window.addEventListener('unhandledrejection', event => window.__cscaIosErrors.push(String(event.reason)));
    });
    for (const [tab, selector] of [
      ['practice', '#practiceTab'],
      ['reference', '#referenceTab'],
      ['profile', '#profileTab'],
      ['home', '#homeTab']
    ]) {
      await driver.$(`[data-tab="${tab}"]`).click();
      await driver.$(selector).waitForDisplayed();
    }

    const layout = await driver.execute(() => ({
      viewport: { width: window.innerWidth, height: window.innerHeight },
      documentWidth: document.documentElement.scrollWidth,
      documentHeight: document.documentElement.scrollHeight
    }));
    assert.ok(layout.documentWidth <= layout.viewport.width + 1, 'Обнаружена горизонтальная прокрутка: ' + JSON.stringify(layout));

    await driver.$('#generalWordsBtn').click();
    await driver.$('#englishView').waitForDisplayed();
    const wordCount = await driver.$('#wordQuestionCount').getText();
    assert.match(wordCount, /^1\s*\/\s*\d+$/);
    const input = await driver.$('#wordAnswerInput');
    await input.setValue('temporary test text');
    assert.equal(await input.getValue(), 'temporary test text');
    await input.clearValue();

    // A short touch verifies real touch delivery without grading or saving a word.
    const prompt = await driver.$('#wordRussianPrompt').getRect();
    const x = Math.round(prompt.x + Math.min(prompt.width * 0.35, 90));
    const y = Math.round(prompt.y + Math.max(12, prompt.height / 2));
    await driver.performActions([{
      type: 'pointer',
      id: 'finger1',
      parameters: { pointerType: 'touch' },
      actions: [
        { type: 'pointerMove', duration: 0, x, y },
        { type: 'pointerDown', button: 0 },
        { type: 'pointerMove', duration: 150, x: x + 24, y },
        { type: 'pointerUp', button: 0 }
      ]
    }]);
    await driver.releaseActions();
    await wait(250);
    assert.equal(await driver.$('#wordQuestionCount').getText(), wordCount, 'Короткое касание не должно засчитывать слово');

    const artifactDir = path.resolve(process.cwd(), 'test-results', 'ios');
    fs.mkdirSync(artifactDir, { recursive: true });
    const screenshot = path.join(artifactDir, 'safari-iphone.png');
    await driver.saveScreenshot(screenshot);
    await driver.$('#wordBackBtn').click();
    const runtimeErrors = await driver.execute(() => window.__cscaIosErrors || []);
    errors.push(...runtimeErrors.map(String));
    assert.deepEqual(errors, [], 'Ошибки JavaScript на iPhone');

    console.log('Safari на iPhone: загрузка, вкладки, адаптивность, поле ввода и короткий touch-жест пройдены.');
    console.log('Скриншот: ' + screenshot);
    console.log('Тест не отправляет ответы и не меняет статистику/облачный прогресс.');
  } catch (error) {
    console.error(error.stack || error);
    process.exitCode = 1;
  } finally {
    try { await driver?.deleteSession(); } catch {}
    try { server?.kill(); } catch {}
  }
})();
