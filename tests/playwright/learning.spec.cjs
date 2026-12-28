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
  await page.locator('#questionTools > summary').click();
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
  await page.locator('#questionTools > summary').click();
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

test('keeps task tools compact, preserves notes and hides them on pause', async ({ page }) => {
  await page.goto('./');
  await page.locator('#randomBtn').click();
  await expect(page.locator('#graphBtn')).toBeHidden();
  await expect(page.locator('#translateBtn')).toBeVisible();
  await page.locator('#questionTools > summary').click();
  await page.locator('#questionNote > summary').click();
  await page.locator('#questionNoteInput').fill('Проверь знак');
  await expect(page.locator('#questionTools > summary')).toContainText('есть заметка');
  await page.locator('#pauseBtn').click();
  await expect(page.locator('#questionNoteInput')).toBeHidden();
  await page.locator('#pauseBtn').click();
  await expect(page.locator('#questionNoteInput')).toHaveValue('Проверь знак');
  await page.locator('#skipBtn').click();
  await expect(page.locator('#graphBtn')).toBeHidden();
  await page.locator('#backBtn').click();
  await expect(page.locator('#resumeSessionBtn')).toBeVisible();
});

test('retries only mistakes and omissions from the completed session', async ({ page }) => {
  await page.goto('./');
  const ids = await page.evaluate(() => {
    const cards = window.CSCA.questions.slice(0, 3);
    const startedAt = Date.now();
    localStorage.setItem('cscaActiveSession', JSON.stringify({
      deck: cards.map(item => item.id), label: 'Проверка закрепления', index: 0, startedAt,
      questionStartedAt: startedAt, questionDeadline: startedAt + 75000, examDeadline: null,
      timed: false, responses: [], answered: 0, correct: 0, skipped: 0
    }));
    return cards.map(item => item.id);
  });
  await page.reload();
  await page.locator('#resumeSessionBtn').click();
  for (let index = 0; index < 2; index++) {
    const value = await page.evaluate(({ id, correct }) => {
      const item = window.CSCA.questions.find(item => item.id === id);
      return correct ? item.answer : item.options.find(value => value !== item.answer);
    }, { id: ids[index], correct: index === 1 });
    const buttons = page.locator('#choices .choice');
    const values = await buttons.evaluateAll(list => list.map(button => button.dataset.answer));
    await buttons.nth(values.indexOf(value)).click();
    await page.locator('#nextBtn').click();
  }
  await page.locator('#skipBtn').click();
  await expect(page.locator('#retrySessionBtn')).toContainText('2');
  await page.locator('#retrySessionBtn').click();
  const deck = await page.evaluate(() => JSON.parse(localStorage.getItem('cscaActiveSession')).deck);
  expect(deck.sort()).toEqual([ids[0], ids[2]].sort());
  await expect(page.locator('#examClock')).toBeHidden();
});

test('filters exam review and includes unanswered tasks after timeout', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    const cards = window.CSCA.questions.slice(0, 3);
    const startedAt = Date.now() - 600000;
    localStorage.setItem('cscaActiveSession', JSON.stringify({
      deck: cards.map(item => item.id), label: 'Пробный экзамен', index: 2, startedAt,
      questionStartedAt: startedAt, questionDeadline: startedAt + 75000,
      examDeadline: Date.now() - 1000, durationMs: 600000, timed: true, examMode: true,
      answered: 2, correct: 1, skipped: 0,
      responses: [
        { id: cards[0].id, status: 'wrong', selected: 'other', elapsedMs: 10000 },
        { id: cards[1].id, status: 'correct', selected: cards[1].answer, elapsedMs: 81000 }
      ]
    }));
  });
  await page.reload();
  await page.locator('#resumeSessionBtn').click();
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#examReviewList > details:visible')).toHaveCount(3);
  await page.selectOption('#examReviewFilter','slow');
  await expect(page.locator('#examReviewList > details:visible')).toHaveCount(1);
  await expect(page.locator('#examReviewList > details:visible summary')).toContainText('81 с');
  await page.locator('#examReviewFilter').selectOption('wrong');
  await expect(page.locator('#examReviewList > details:visible')).toHaveCount(1);
  await expect(page.locator('#examReviewList > details:visible')).toHaveAttribute('data-status', 'wrong');
  await page.locator('#examReviewFilter').selectOption('unanswered');
  await expect(page.locator('#examReviewList > details:visible')).toHaveCount(1);
  await expect(page.locator('#examReviewList > details:visible')).toHaveAttribute('data-status', 'unanswered');
  await page.locator('#retrySessionBtn').click();
  await expect(page.locator('#qcount')).toHaveText('1 / 2');
  await expect(page.locator('#examClock')).toBeHidden();
});

test('keeps exam learning aids hidden while report tools stay accessible', async ({ page }) => {
  await page.goto('./');
  await page.locator('#mockBtn').click();
  const summary = page.locator('#questionTools > summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#reportQuestionBtn')).toBeVisible();
  await expect(page.locator('#graphBtn')).toBeHidden();
  await expect(page.locator('#questionNote')).toBeHidden();
  await expect(page.locator('#questionHistoryBtn')).toBeHidden();
  await summary.focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#reportQuestionBtn')).toBeHidden();
});

test('shows an empty review filter and hides retry when every answer is correct', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    const item = window.CSCA.questions[0], startedAt = Date.now() - 600000;
    localStorage.setItem('cscaActiveSession', JSON.stringify({
      deck: [item.id], label: 'Пробный экзамен', index: 0, startedAt,
      questionStartedAt: startedAt, questionDeadline: startedAt + 75000, locked: true,
      examDeadline: Date.now() - 1000, durationMs: 600000, timed: true, examMode: true,
      answered: 1, correct: 1, skipped: 0,
      responses: [{ id: item.id, status: 'correct', selected: item.answer, elapsedMs: 10000 }]
    }));
  });
  await page.reload();
  await page.locator('#resumeSessionBtn').click();
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#retrySessionBtn')).toBeHidden();
  await page.locator('#examReviewFilter').selectOption('wrong');
  await expect(page.locator('#examReviewEmpty')).toBeVisible();
  await expect(page.locator('#examReviewToggle')).toBeHidden();
  await page.locator('#examReviewFilter').selectOption('all');
  await expect(page.locator('#examReviewEmpty')).toBeHidden();
  await expect(page.locator('#examReviewList > details:visible')).toHaveCount(1);
});

test('keeps copy management compact at phone and tablet widths', async ({ page }) => {
  await page.goto('./');
  await page.locator('#statsBtn').click();
  await page.evaluate(() => {
    document.getElementById('cloudControls').hidden = false;
    document.getElementById('cloudStatus').textContent = 'Прогресс синхронизирован.';
  });
  await expect(page.locator('#cloudUpload')).toBeHidden();
  await expect(page.locator('#cloudStatus')).toBeVisible();
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator('.cloud-copy-tools > summary').click();
    await expect(page.locator('#cloudUpload')).toBeVisible();
    expect(await page.locator('#profileTab').evaluate(element =>
      element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
    await page.locator('.cloud-copy-tools > summary').click();
  }
  await page.locator('[data-tab="home"]').click();
  await page.locator('#randomBtn').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.locator('#prompt').evaluate(element => ({
    prompt: getComputedStyle(element).fontSize,
    words: [...element.querySelectorAll('.glossary-word')].map(word => getComputedStyle(word).fontSize)
  })).then(font => font.words.every(size => size === font.prompt))).toBe(true);
  await page.screenshot({ path: '/tmp/csca-minimal-question.png', fullPage: true });
});

test('remember paper and select only search matches',async({page})=>{
 await page.goto('./');
 await page.selectOption('#mockPaper','');
 await page.reload();
 await expect(page.locator('#mockPaper')).toHaveValue('');
 await page.click('#customBtn');
 await page.fill('#customSearch','тригонометрия');
 await page.click('#selectAllTopics');
 await page.fill('#customSearch','');
 await expect(page.locator('[name=customTopic]:checked')).toHaveCount(1);
 await expect(page.locator('[name=customTopic]:checked')).toHaveValue('trig');
 await page.fill('#customSearch','xxmissing');
 await expect(page.locator('#selectAllTopics')).toBeDisabled();
});

test('graph inputs stay separate with focus and accept coefficients', async ({page}) => {
  await page.goto('./');
  await page.click('#speedBtn');
  await page.click('#questionTools > summary');
  await page.click('#graphBtn');
  for (const [width,height] of [[320,568],[390,844],[844,390],[768,1024],[1366,768]]) {
    await page.setViewportSize({width,height});
    await page.fill('#graphFirst','-2x/(x-2)');
    await page.fill('#graphSecond','2x+1');
    const boxes = await page.locator('#graphForm input').evaluateAll(inputs =>
      inputs.map(input => input.getBoundingClientRect().toJSON()));
    for (const [i,a] of boxes.entries()) {
      expect(a.left).toBeGreaterThanOrEqual(0);
      expect(a.right).toBeLessThanOrEqual(width);
      for (const b of boxes.slice(i+1)) {
        expect(a.right+6 <= b.left || a.bottom+6 <= b.top).toBeTruthy();
      }
    }
    await page.click('#graphForm button');
    await expect(page.locator('#graphSummary')).toContainText('g — зелёный');
  }
});
