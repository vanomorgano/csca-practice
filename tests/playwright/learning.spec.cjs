const { test, expect } = require('@playwright/test');

test('adapts difficulty and records a wrong answer, reason and task history', async ({ page }) => {
  await page.goto('./');
  await page.locator('#adaptiveBtn').click();
  await expect(page.locator('#modeLabel')).toContainText('Средняя');
  const current = await page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('cscaActiveSession'));
    return window.CSCA.questions.find(item => item.id === session.deck[0]);
  });
  const choices = page.locator('#choices .choice');
  const values = await choices.evaluateAll(buttons => buttons.map(button => button.dataset.answer));
  await choices.nth(values.findIndex(value => value !== current.answer)).click();
  await page.locator('#mistakeReason').selectOption('calculation');
  await page.locator('#questionHistoryBtn').click();
  await expect(page.locator('#learningContent')).toContainText('Ошибка в вычислениях');
  await page.locator('#learningDialog button').click();
  await expect(page.locator('#similarBtn')).toBeVisible();
  expect(await page.evaluate(id => {
    const review = JSON.parse(localStorage.getItem('cscaReviewSchedule'))[id];
    return Math.round((review.dueAt - Date.now()) / 86400000);
  }, current.id)).toBe(1);
  await page.locator('#nextBtn').click();
  await expect(page.locator('#modeLabel')).toContainText('Лёгкая');
  await expect(page.locator('#qcount')).toHaveText('2 / 15');
});

test('sets an exam date, draws functions and runs a separate speed mode', async ({ page }) => {
  await page.goto('./');
  const date = await page.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() + 10);
    return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(x => String(x).padStart(2, '0')).join('-');
  });
  await expect(page.locator('#examDate')).toBeHidden();
  await expect(page.locator('#handoffPanel')).toBeHidden();
  await page.locator('#statsBtn').click();
  await page.locator('#examDate').fill(date);
  await expect(page.locator('#examCountdown')).toContainText('До экзамена 10 дней');
  await page.reload();
  await expect(page.locator('#examDate')).toBeHidden();
  await page.locator('#statsBtn').click();
  await expect(page.locator('#examDate')).toHaveValue(date);
  await page.locator('[data-tab="home"]').click();
  await expect(page.locator('#examCountdown')).toBeHidden();
  await page.locator('#speedBtn').click();
  await expect(page.locator('#qcount')).toHaveText('1 / 10');
  await expect(page.locator('#examTimer')).toBeVisible();
  await page.locator('#graphBtn').click();
  await page.locator('#graphSecond').fill('1');
  await page.locator('#graphPoint').fill('2');
  await page.locator('#graphForm button').click();
  await expect(page.locator('#graphSummary')).toContainText('Наклон касательной ≈ 4');
  await expect(page.locator('#graphSummary')).toContainText('(-1; 1), (1; 1)');
});

test('opens the glossary from a question and restores the font preference', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    const item = window.CSCA.questions.find(question =>
      /\bfind\b/iu.test(question.promptEn || question.prompt));
    const startedAt = Date.now();
    localStorage.setItem('cscaActiveSession', JSON.stringify({
      deck: [item.id], label: 'Тест словаря', index: 0, startedAt, questionStartedAt: startedAt,
      questionDeadline: startedAt + 75000, examDeadline: null, timed: false
    }));
  });
  await page.reload();
  await page.locator('#resumeSessionBtn').click();
  await page.locator('.glossary-word').first().click();
  await expect(page.locator('#promptGlossary')).toBeVisible();
  await page.locator('#promptGlossary button').click();
  await expect(page.locator('#promptGlossary button')).toBeDisabled();
  await page.locator('#backBtn').click();
  await expect(page.locator('#savedWordActions')).toBeVisible();
  await page.locator('#statsBtn').click();
  await page.locator('#learningSize').selectOption('xl');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-learning-size', 'xl');
});

test('excludes a recorded answer from custom practice', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    const item = window.CSCA.questions[0];
    localStorage.setItem('cscaAttemptHistory', JSON.stringify({
      [item.id]: [{ key: 'sample', date: Date.now(), status: 'correct', elapsedMs: 2000 }]
    }));
  });
  await page.locator('#customBtn').click();
  const total = await page.locator('#customAvailable').textContent();
  await page.locator('#customUnseen').check();
  await expect(page.locator('#customAvailable')).toHaveText('Доступно: ' + (Number(total.match(/\d+/u)[0]) - 1));
});

test('restores a transferred question with the time remaining on the source device', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    const sourceTime = Date.now() + 120000;
    const session = {
      deck: window.CSCA.questions.slice(0, 3).map(item => item.id),
      label: 'Перенос тренировки', index: 1, startedAt: sourceTime - 30000,
      questionStartedAt: sourceTime - 20000, questionDeadline: sourceTime + 55000,
      questionPausedAt: sourceTime, examDeadline: null, timed: false
    };
    localStorage.setItem('cscaTrainingTransfer', JSON.stringify({
      id: 'testing-transfer', session, expires: Date.now() + 86400000
    }));
    document.getElementById('cloudControls').hidden = false;
  });
  await page.locator('#resumeHandoff').click();
  await expect(page.locator('#qcount')).toHaveText('2 / 3');
  await expect(page.locator('#qTimer')).toHaveText(/00:5[3-5]/u);
  await page.locator('#backBtn').click();
  await expect(page.locator('#resumeHandoff')).toBeHidden();
});

test('searches custom practice topics and task types as the user types', async ({ page }) => {
  await page.goto('./');
  await page.locator('#customBtn').click();
  const search = page.locator('#customSearch');
  const topics = page.locator('#customTopicChoices .custom-topic-option:visible');
  const initialCount = await topics.count();
  const available = await page.locator('#customAvailable').textContent();
  await search.pressSequentially('множ');
  await expect(topics.first()).toContainText('Sets');
  await expect(page.locator('#customTopicChoices .custom-module-options:visible')).toHaveCount(1);
  await expect(page.locator('#customAvailable')).toHaveText(available);
  await page.locator('#clearCustomSearch').click();
  await expect(topics).toHaveCount(initialCount);
  await search.fill('TRIG');
  await expect(topics).toHaveCount(1);
  await expect(topics.first()).toContainText('Trigonometry');

  await page.locator('[data-pool-mode="lesson"]').click();
  await expect(search).toHaveAccessibleName('Поиск типов задач');
  await search.fill('нерав квадрат');
  const lessons = page.locator('#customLessonChoices .custom-topic-option:visible');
  const target = lessons.filter({ hasText: 'Квадратное неравенство' }).first();
  await target.locator('input').check();
  await search.fill('неттакоготипа');
  await expect(lessons).toHaveCount(0);
  await expect(page.locator('#customSearchStatus')).toContainText('Ничего не найдено');
  await expect(page.locator('#startCustomBtn')).toBeEnabled();
  await page.locator('#clearCustomSearch').click();
  await expect(lessons.first()).toBeVisible();
  await expect(page.locator('#customLessonChoices input:checked')).toHaveCount(1);
  await expect.poll(() => page.locator('#customPracticeDialog').evaluate(dialog => dialog.scrollWidth - dialog.clientWidth)).toBeLessThanOrEqual(1);
});
