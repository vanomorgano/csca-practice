'use strict';

const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push('JavaScript: ' + error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push('Console: ' + message.text());
  });
  page.on('dialog', dialog => dialog.dismiss());
  page.__cscaErrors = errors;
  await page.goto('./');
  await expect(page.locator('#homeTab')).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect(page.__cscaErrors, 'Ошибки JavaScript или консоли').toEqual([]);
});

test('переключает основные разделы и не создаёт горизонтальную прокрутку', async ({ page }, testInfo) => {
  const sizes = [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 }
  ];

  for (const size of sizes) {
    await page.setViewportSize(size);
    for (const tab of ['home', 'practice', 'reference', 'profile']) {
      await page.locator(`[data-tab="${tab}"]`).click();
      await expect(page.locator(`#${tab}Tab`)).toBeVisible();
      const layout = await page.evaluate(() => {
        const nav = [...document.querySelectorAll('.nav-item')].map(element => {
          const rect = element.getBoundingClientRect();
          return { left: rect.left, right: rect.right };
        });
        return {
          width: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          navOverlap: nav.some((rect, index) => index > 0 && rect.left < nav[index - 1].right - 1)
        };
      });
      expect(layout.scrollWidth, `${tab}: ${size.width}×${size.height} overflow`).toBeLessThanOrEqual(layout.width + 1);
      expect(layout.navOverlap, `${tab}: навигация перекрывается при ${size.width}×${size.height}`).toBe(false);
    }
  }

  await page.locator('[data-tab="home"]').click();
  await page.screenshot({ path: testInfo.outputPath('home-webkit.png'), fullPage: true });
});

test('открывает вопрос, принимает ответ и показывает подробное решение', async ({ page }, testInfo) => {
  await page.locator('#randomBtn').click();
  await expect(page.locator('#practiceView')).toBeVisible();
  await expect(page.locator('#prompt')).not.toBeEmpty();
  await expect(page.locator('#choices .choice')).toHaveCount(4);
  await page.locator('#choices .choice').first().click();
  await expect(page.locator('#feedback')).toBeVisible();
  await expect(page.locator('#solution')).toBeVisible();
  await page.locator('#solution summary').click();
  await expect(page.locator('#solution')).toHaveAttribute('open', '');
  await expect(page.locator('#solutionAnswer')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('question-solution-webkit.png'), fullPage: true });
});

test('запускает все прототипы выбранной темы', async ({ page }) => {
  await page.locator('[data-tab="practice"]').click();
  await page.locator('#pastPapers > summary').click();
  await page.locator('#pastPaperTopic').selectOption('sets');
  await expect(page.locator('#pastPaperCount')).toHaveText('10 карточек');
  await page.locator('#pastPaperResults .past-paper-solve').click();
  await expect(page.locator('#practiceView')).toBeVisible();
  await expect(page.locator('#qcount')).toContainText('1 / 10');
});

test('вводит слово и обрабатывает свайп карточки без вертикального сдвига страницы', async ({ page }, testInfo) => {
  await page.locator('#generalWordsBtn').click();
  await expect(page.locator('#englishView')).toBeVisible();
  await expect(page.locator('#wordQuestionCount')).toHaveText('1 / 10');
  await page.locator('#wordAnswerInput').fill('sample word');
  await expect(page.locator('#wordAnswerInput')).toHaveValue('sample word');
  await page.screenshot({ path: testInfo.outputPath('vocabulary-webkit.png'), fullPage: true });

  const scrollBefore = await page.evaluate(() => window.scrollY);
  const card = await page.locator('#wordRussianPrompt').boundingBox();
  expect(card).not.toBeNull();
  const startX = card.x + 30;
  const startY = card.y + Math.max(12, card.height / 2);
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 120, startY, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('#wordQuestionCount')).toHaveText('2 / 10');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrollBefore);
});

test('проверяет manifest, иконки и регистрацию Service Worker', async ({ page }) => {
  const pwa = await page.evaluate(async () => {
    const response = await fetch(document.querySelector('link[rel="manifest"]').href);
    const manifest = await response.json();
    const icons = await Promise.all(manifest.icons.map(async icon => {
      const result = await fetch(new URL(icon.src, response.url));
      return { src: icon.src, status: result.status, type: result.headers.get('content-type') };
    }));
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Service Worker не готов')), 12_000))
    ]);
    return {
      manifestOk: response.ok,
      display: manifest.display,
      scope: new URL(manifest.scope, response.url).pathname,
      startUrl: new URL(manifest.start_url, response.url).pathname,
      icons,
      workerScope: new URL(registration.scope).pathname,
      iosMeta: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.content,
      csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content
    };
  });

  expect(pwa.manifestOk).toBe(true);
  expect(pwa.display).toBe('standalone');
  expect(pwa.scope).toBe('/csca-practice/');
  expect(pwa.startUrl).toBe('/csca-practice/');
  expect(pwa.workerScope).toBe('/csca-practice/');
  expect(pwa.iosMeta).toBe('yes');
  expect(pwa.csp).toContain("script-src 'self'");
  expect(pwa.csp).not.toMatch(/script-src[^;]*unsafe-inline/);
  expect(pwa.icons.length).toBeGreaterThanOrEqual(4);
  for (const icon of pwa.icons) {
    expect(icon.status, icon.src).toBe(200);
    expect(icon.type).toContain('image/png');
  }

  await page.context().setOffline(true);
  try {
    await page.goto('./index.html?offline-check=1');
    await expect(page.locator('#homeTab')).toBeVisible();
    await expect(page.locator('#homeTitle')).toContainText('CSCA');
    expect(await page.evaluate(()=>window.CSCA.questions.filter(q=>q.prototype).length)).toBe(60);
  } finally {
    await page.context().setOffline(false);
  }
});

test('официальный образец работает в обычной тренировке', async ({ page }) => {
  await page.locator('[data-tab="practice"]').click();
  await page.locator('#officialSampleStart').click();
  await expect(page.locator('#prompt')).toContainText('inverse function');
  await expect(page.locator('#questionSource a')).toHaveAttribute('href', /#page=8$/);
  await expect(page.locator('#questionSource')).toContainText('Официальный источник');
  await page.screenshot({ path: '/private/tmp/csca-official-card.png' });
  await expect(page.locator('.past-paper-topic-count')).toHaveCount(0);
});

test('проходит все 60 новых карточек с переводом, решениями и сохранением результата', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const cards = await page.evaluate(() => {
    const list = window.CSCA.questions.filter(q => q.prototype);
    const now = Date.now();
    localStorage.setItem('cscaActiveSession', JSON.stringify({
      deck: list.map(q=>q.id), index: 0, label: 'Проверка 60 новых прототипов',
      timed: false, examMode: false, examDeadline: null, durationMs: 0,
      originTab: 'home', startedAt: now, savedAt: now, questionStartedAt: now,
      questionDeadline: now+75000, questionPausedAt: now, locked: false,
      answered: 0, correct: 0, skipped: 0, responses: []
    }));
    return list.map(q=>({ id:q.id,en:q.promptEn,ru:q.promptRu,answer:q.answer,number:q.inspiredBy.number }));
  });
  expect(cards).toHaveLength(60);
  await page.reload();
  await expect(page.locator('#bankCount')).toHaveText('1018');
  await page.locator('#resumeSessionBtn').click();
  for (const [index,card] of cards.entries()) {
    await expect(page.locator('#qcount')).toHaveText((index+1)+' / 60');
    await expect(page.locator('#questionSource')).toContainText('Авторский прототип');
    await expect(page.locator('#questionSource a')).toHaveAttribute('href', /csca\.cn\/files\/.+#page=\d+$/);
    await expect(page.locator('#choices .choice')).toHaveCount(4);
    await page.locator('#translateBtn').click();
    await expect(page.locator('#promptLanguage')).toHaveText('Вопрос на русском');
    await expect(page.locator('#prompt')).not.toBeEmpty();
    await page.locator('#translateBtn').click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth-document.documentElement.clientWidth);
    expect(overflow, card.id+' горизонтальное переполнение').toBeLessThanOrEqual(1);
    const button = page.locator('#choices .choice').filter({ has: page.locator('.choice-value') });
    const choices = await button.evaluateAll(elements=>elements.map(el=>el.dataset.answer));
    await button.nth(choices.indexOf(card.answer)).click();
    await expect(page.locator('#feedback')).toContainText('Верно');
    await page.locator('#solution summary').click();
    await expect(page.locator('#solutionAnswer')).toContainText('Ответ:');
    await expect(page.locator('#solutionText li')).toHaveCount(await page.evaluate(id=>window.CSCA.questions.find(q=>q.id===id).solution.length,card.id));
    if ([0,24,54].includes(index)) await page.screenshot({path:testInfo.outputPath('prototype-'+card.number+'.png'),fullPage:true});
    await page.locator('#nextBtn').click();
  }
  await expect(page.locator('#resultCorrect')).toHaveText('60');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('cscaStats')).done)).toBe(60);
});

test('ответы двух вкладок сохраняют общий счётчик, включая старые браузеры', async ({ page }) => {
  const context = page.context();
  await context.addInitScript(() => Object.defineProperty(navigator,'locks',{value:undefined}));
  await page.reload();
  const other = await context.newPage();
  await other.goto('./');
  await page.locator('#randomBtn').click();
  await other.locator('[data-tab="practice"]').click();
  await other.locator('#officialSampleStart').click();
  await Promise.all([page.locator('#choices .choice').first().click(),other.locator('#choices .choice').first().click()]);
  await expect(page.locator('#feedback')).toBeVisible();
  await expect(other.locator('#feedback')).toBeVisible();
  const saved = await page.evaluate(()=>({stats:JSON.parse(localStorage.cscaStats),timing:JSON.parse(localStorage.cscaTimingStats)}));
  expect(saved.stats.done).toBe(2);
  expect(saved.timing.all.count).toBe(2);
  await other.close();
});
test('показывает сбой сохранения и не засчитывает пропуски как выполненный план', async ({ page }) => {
  await page.locator('#dailyPlanItems button').first().click();
  const task = await page.evaluate(()=>JSON.parse(localStorage.cscaActiveSession).dailyPlanTaskId);
  while(await page.locator('#skipBtn').isVisible()) await page.locator('#skipBtn').click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.cscaDailyPlan).completed)).not.toContain(task);
  await page.addInitScript(()=>{
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='cscaStats') throw new DOMException('Quota','QuotaExceededError');
      return original.call(this,key,value);
    };
  });
  await page.reload();
  await page.locator('#randomBtn').click();
  await page.locator('#choices .choice').first().click();
  await expect(page.locator('#storageFailure')).toBeVisible();
});
test('скрывает интерфейс при встраивании во фрейм', async ({ page }) => {
  const url = page.url();
  const host = await page.context().newPage();
  await host.setContent('<iframe></iframe>');
  const response = host.waitForResponse(response => response.url() === url);
  await host.locator('iframe').evaluate((frame,url)=>frame.src=url,url);
  await response;
  await expect.poll(()=>host.frames().filter(f=>f!==host.mainFrame()).map(f=>f.url())).toEqual(['about:blank']);
  await host.close();
});

test('ответ из очереди не применяется к следующему вопросу', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'locks', { value: {
      request(_name, run) {
        return new Promise(resolve => {
          window.releaseAnswerForTest = () => resolve(run());
        });
      }
    } });
  });
  await page.reload();
  await page.locator('#randomBtn').click();
  await page.locator('#choices .choice').first().click();
  await page.locator('#skipBtn').click();
  await page.evaluate(() => window.releaseAnswerForTest());
  await expect(page.locator('#qcount')).toContainText('2 /');
  await expect(page.locator('#choices .choice').first()).toBeEnabled();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cscaStats'))?.done ?? 0)).toBe(0);
});
