(() => {
  'use strict';

  const { modules, questions } = window.CSCA;
  const byId = id => document.getElementById(id);
  const questionById = new Map(questions.map(item => [item.id, item]));
  const questionLookup = new Map(questions.flatMap(item => [[item.id, item], [item.prompt, item], [item.promptRu, item]]));
  const topicLookup = new Map(modules.flatMap(module => module.groups.map(group => [group.id, group])));
  const statsKey = 'cscaStats';
  const mistakesKey = 'cscaWrong';
  const deferredKey = 'cscaDeferred';
  const languageKey = 'cscaQuestionLanguage';
  const examSize = 48;
  const examDuration = 60 * 60 * 1000;
  const questionDuration = examDuration / examSize;

  const storedStats = load(statsKey) || {};
  const stats = {
    done: nonNegativeInt(storedStats.done),
    correct: Math.min(nonNegativeInt(storedStats.correct), nonNegativeInt(storedStats.done)),
    streak: nonNegativeInt(storedStats.streak),
    lastDay: typeof storedStats.lastDay === 'string' ? storedStats.lastDay : ''
  };
  const storedErrors = load(mistakesKey);
  const mistakes = new Set(Array.isArray(storedErrors) ? storedErrors.filter(value => typeof value === 'string') : []);
  const storedDeferred = load(deferredKey);
  const deferred = new Set(Array.isArray(storedDeferred) ? storedDeferred.filter(value => questionById.has(value)) : []);
  let promptLanguage = load(languageKey) === 'ru' ? 'ru' : 'en';
  let active = null;
  let clockInterval = null;
  let choiceButtons = [];
  let currentTab = 'home';
  let lastOriginTab = 'home';

  function load(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }

  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { /* The current session stays usable if storage is unavailable. */ }
  }

  function nonNegativeInt(value) {
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  }

  function create(tag, className = '', text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function fillList(container, lines) {
    container.replaceChildren(...lines.map(line => create('li', '', line)));
  }

  function shuffle(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function renderTopics() {
    const container = byId('topics');
    for (const module of modules) {
      const moduleQuestions = questions.filter(item => item.module === module.id);
      const section = create('section', 'topic-section');
      section.dataset.module = module.id;
      section.setAttribute('aria-labelledby', 'section-' + module.id);

      const heading = create('header', 'module-heading');
      const marker = create('span', 'module-marker');
      marker.setAttribute('aria-hidden', 'true');
      const headingCopy = create('span', 'module-heading-copy');
      headingCopy.append(
        create('strong', 'module-title', module.displayTitle),
        create('small', 'module-translation', module.translation)
      );
      const topicCount = create('span', 'module-count', module.groups.length + ' topics');
      heading.append(marker, headingCopy, topicCount);
      heading.id = 'section-' + module.id;
      section.append(heading);

      const list = create('div', 'module-topics');
      for (const group of module.groups) {
        const groupQuestions = moduleQuestions.filter(item => item.group === group.id);
        const topic = create('button', 'topic-row');
        topic.type = 'button';
        topic.setAttribute('aria-label', group.title + ', ' + groupQuestions.length + ' заданий');

        const copy = create('span', 'topic-row-copy');
        copy.append(
          create('strong', 'topic-title', group.title),
          create('small', 'topic-translation', group.translation),
          create('span', 'topic-count-label', groupQuestions.length + ' заданий')
        );
        const count = create('span', 'topic-count-pill', groupQuestions.length);
        count.setAttribute('aria-hidden', 'true');
        const arrow = create('span', 'topic-arrow', '›');
        arrow.setAttribute('aria-hidden', 'true');
        topic.append(copy, count, arrow);
        topic.addEventListener('click', () => start(groupQuestions, group.title, false, 'practice'));
        list.append(topic);
      }
      section.append(list);
      container.append(section);
    }
    byId('bankCount').textContent = questions.length;
    byId('randomCount').textContent = questions.length;
    byId('practiceBankCount').textContent = questions.length;
  }

  function start(list, label, timed = false, originTab = currentTab) {
    if (!list.length) return;
    stopClock();
    lastOriginTab = originTab;
    active = {
      deck: timed ? shuffle(list).slice(0, examSize) : shuffle(list),
      label,
      timed,
      index: 0,
      answered: 0,
      skipped: 0,
      correct: 0,
      locked: false,
      originTab,
      examDeadline: timed ? Date.now() + examDuration : null,
      questionDeadline: 0
    };

    document.querySelectorAll('.app-tab').forEach(tab => { tab.hidden = true; });
    byId('appNav').hidden = true;
    byId('statsBtn').hidden = true;
    byId('practiceView').hidden = false;
    byId('quiz').hidden = false;
    byId('result').hidden = true;
    byId('examClock').hidden = !timed;
    byId('modeLabel').textContent = label;
    document.querySelector('.shell').classList.add('is-practice');
    showQuestion();
    clockInterval = setInterval(updateClocks, 250);
  }

  function focusAtTop(element) {
    window.scrollTo(0, 0);
    element.focus({ preventScroll: true });
  }

  function showQuestion() {
    const item = active.deck[active.index];
    active.locked = false;
    active.questionDeadline = Date.now() + questionDuration;
    const finalQuestion = active.index === active.deck.length - 1;

    byId('qcount').textContent = (active.index + 1) + ' / ' + active.deck.length;
    byId('qtopic').textContent = (topicLookup.get(item.group)?.title || item.group) + ' · ' + item.lesson;
    updatePromptText(item);
    byId('theory').open = false;
    byId('theoryTitle').textContent = item.lesson;
    fillList(byId('theoryText'), item.theory);
    byId('solution').open = false;
    byId('solution').hidden = true;
    byId('feedback').hidden = true;
    byId('feedback').replaceChildren();
    byId('nextBtn').hidden = true;
    byId('skipBtn').hidden = false;
    byId('nextLabel').textContent = finalQuestion ? 'Посмотреть результат' : 'Следующий вопрос';

    choiceButtons = shuffle(item.options).map((value, index) => {
      const button = create('button', 'choice');
      button.type = 'button';
      button.append(
        create('span', 'choice-key', 'ABCD'[index]),
        create('span', 'choice-value', value),
        create('span', 'choice-result')
      );
      button.addEventListener('click', () => answer(button, value, item));
      return button;
    });
    byId('choices').replaceChildren(...choiceButtons);
    paintProgress();
    updateClocks();
    if (active) focusAtTop(byId('prompt'));
  }

  function answer(selected, value, item) {
    if (!active || active.locked) return;
    updateClocks();
    if (!active) return;

    active.locked = true;
    active.answered++;
    byId('skipBtn').hidden = true;
    clearDeferred(item);
    const correct = value === item.answer;
    for (const button of choiceButtons) button.disabled = true;
    showChoiceResult(selected, correct);
    if (correct) {
      active.correct++;
      stats.correct++;
    } else {
      rememberMistake(item);
      fillList(byId('solutionText'), item.solution);
      byId('solutionAnswer').textContent = 'Ответ — ' + item.answer;
      byId('solution').hidden = false;
    }

    stats.done++;
    recordActiveDay();
    save(statsKey, stats);
    paintStats();

    const feedback = byId('feedback');
    feedback.classList.toggle('is-wrong', !correct);
    feedback.hidden = false;
    feedback.append(create('strong', '', correct ? 'Верно!' : 'Неверно.'));
    if (!correct) feedback.append(' Ниже можно посмотреть ход решения.');
    byId('nextBtn').hidden = false;
    if (active.answered + active.skipped === active.deck.length) active.examDeadline = null;
    paintProgress();
  }

  function showChoiceResult(button, correct) {
    button.classList.add(correct ? 'is-correct' : 'is-wrong');
    const status = button.querySelector('.choice-result');
    status.textContent = correct ? '✓' : '×';
    status.setAttribute('aria-hidden', 'true');
  }

  function paintProgress() {
    const total = active.deck.length;
    const seen = active.answered + active.skipped;
    const progress = byId('progress');
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', total);
    progress.setAttribute('aria-valuenow', seen);
    progress.setAttribute('aria-valuetext', seen + ' из ' + total);
    byId('bar').style.width = (100 * seen / total) + '%';
  }

  function clockLabel(seconds) {
    const minutes = Math.floor(seconds / 60);
    return String(minutes).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }

  function paintClock(badgeId, timeId, value, urgent) {
    const time = byId(timeId);
    if (time.textContent !== value) time.textContent = value;
    byId(badgeId).classList.toggle('is-urgent', urgent);
  }

  function updateClocks() {
    if (!active) return;
    const now = Date.now();
    if (active.examDeadline !== null) {
      const left = Math.max(0, Math.ceil((active.examDeadline - now) / 1000));
      paintClock('examClock', 'examTimer', clockLabel(left), left <= 300);
      if (left === 0) {
        finish(true);
        return;
      }
    }

    if (active.locked) return;
    const remaining = active.questionDeadline - now;
    const overtime = remaining <= 0;
    const seconds = overtime ? Math.floor(-remaining / 1000) : Math.ceil(remaining / 1000);
    const label = overtime ? 'Сверх темпа' : 'Темп';
    if (byId('qTimerLabel').textContent !== label) byId('qTimerLabel').textContent = label;
    paintClock('questionClock', 'qTimer', (overtime ? '+' : '') + clockLabel(seconds), overtime);
  }

  function stopClock() {
    clearInterval(clockInterval);
    clockInterval = null;
  }

  function finish(timeUp = false) {
    const { answered, correct, deck, timed, skipped } = active;
    active = null;
    stopClock();
    byId('examClock').hidden = true;
    byId('quiz').hidden = true;
    byId('result').hidden = false;
    byId('resultTitle').textContent = timeUp ? 'Время пробника вышло' : 'Тренировка завершена';
    const resultLine = timed
      ? 'Правильных ответов ' + correct + ' из ' + deck.length + '.'
      : 'Правильных ответов ' + correct + ' из ' + answered + '.';
    byId('resultDescription').textContent = resultLine + (skipped ? ' Отложено: ' + skipped + '.' : '');
    byId('resultCorrect').textContent = correct;
    byId('resultAnswered').textContent = answered;
    byId('resultSkipped').textContent = skipped;
    byId('resultDeferred').hidden = deferred.size === 0;
    byId('resultDeferredCount').textContent = deferred.size;
    focusAtTop(byId('resultTitle'));
  }

  function home() {
    showTab('home', true);
  }

  function showTab(tab, moveFocus = false) {
    active = null;
    stopClock();
    currentTab = tab;
    document.querySelector('.shell').classList.remove('is-practice');
    byId('examClock').hidden = true;
    byId('practiceView').hidden = true;
    document.querySelectorAll('.app-tab').forEach(section => {
      section.hidden = section.id !== tab + 'Tab';
    });
    byId('appNav').hidden = false;
    byId('statsBtn').hidden = false;
    for (const button of document.querySelectorAll('.nav-item')) {
      const selected = button.dataset.tab === tab;
      button.classList.toggle('is-active', selected);
      if (selected) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    paintStats();
    window.scrollTo(0, 0);
    if (moveFocus) {
      const heading = tab === 'home' ? byId('homeTitle') : byId(tab + 'Title');
      if (heading) heading.focus({ preventScroll: true });
    }
  }

  function returnToOrigin() {
    showTab(active?.originTab || lastOriginTab, true);
  }

  function next() {
    updateClocks();
    if (!active || !active.locked) return;
    active.index++;
    if (active.index === active.deck.length) finish();
    else showQuestion();
  }

  function skipQuestion() {
    if (!active || active.locked) return;
    const item = active.deck[active.index];
    active.locked = true;
    active.skipped++;
    deferred.add(item.id);
    save(deferredKey, Array.from(deferred));
    paintDeferred();
    byId('skipBtn').hidden = true;
    paintProgress();
    next();
  }

  function getPrompt(item) {
    return promptLanguage === 'ru' ? (item.promptRu || item.prompt) : (item.promptEn || item.prompt);
  }

  function updatePromptText(item = active?.deck[active.index]) {
    if (!item) return;
    byId('prompt').textContent = getPrompt(item);
    byId('promptLanguage').textContent = promptLanguage === 'en' ? 'Вопрос на английском' : 'Вопрос на русском';
    byId('translateBtn').textContent = promptLanguage === 'en' ? 'Перевести на русский' : 'Показать на английском';
    byId('translateBtn').setAttribute('aria-label', byId('translateBtn').textContent);
  }

  function localDay(offset = 0) {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
  }

  function recordActiveDay() {
    const today = localDay();
    if (stats.lastDay === today) return;
    stats.streak = stats.lastDay === localDay(-1) ? stats.streak + 1 : 1;
    stats.lastDay = today;
  }

  function getMistakeLists() {
    const current = new Map();
    const archived = [];
    for (const key of mistakes) {
      const item = questionLookup.get(key);
      if (item) current.set(item.id, item);
      else archived.push(key);
    }
    return { current: Array.from(current.values()).reverse(), archived: archived.reverse() };
  }

  function rememberMistake(item) {
    if (mistakes.has(item.id)) return;
    mistakes.add(item.id);
    save(mistakesKey, Array.from(mistakes));
  }

  function clearDeferred(item) {
    if (!deferred.delete(item.id)) return;
    save(deferredKey, Array.from(deferred));
    paintDeferred();
  }

  function getDeferredQuestions() {
    return Array.from(deferred, id => questionById.get(id)).filter(Boolean);
  }

  function paintDeferred() {
    byId('deferredCount').textContent = deferred.size;
    byId('deferredBtn').disabled = deferred.size === 0;
  }

  function showDeferred() {
    const current = getDeferredQuestions();
    byId('deferredEmpty').hidden = current.length > 0;
    byId('practiceDeferred').hidden = current.length === 0;
    byId('deferredList').replaceChildren(...current.map(item => {
      const row = create('li', 'deferred-item');
      row.append(create('strong', '', (topicLookup.get(item.group)?.title || item.group) + ' · ' + item.lesson));
      row.append(create('span', 'math-copy', getPrompt(item)));
      return row;
    }));
    byId('deferredDialog').showModal();
  }

  function paintStats() {
    byId('done').textContent = stats.done;
    byId('accuracy').textContent = stats.done ? Math.round(stats.correct * 100 / stats.done) + '%' : '—';
    byId('homeDone').textContent = stats.done;
    byId('homeAccuracy').textContent = stats.done ? Math.round(stats.correct * 100 / stats.done) + '%' : '—';
    const streak = stats.lastDay === localDay() || stats.lastDay === localDay(-1) ? stats.streak : 0;
    byId('streak').textContent = streak;
    const lists = getMistakeLists();
    byId('wrongCount').textContent = lists.current.length + lists.archived.length;
  }

  function updateResetDescription() {
    const resetAll = byId('resetAllRadio').checked;
    byId('resetDescription').textContent = resetAll
      ? 'Будут удалены статистика, мои ошибки и отложенные задания. Язык условий сохранится. Это действие нельзя отменить.'
      : 'Будут сброшены количество ответов, точность и серия дней. Ошибки и отложенные задания останутся. Это действие нельзя отменить.';
    byId('confirmResetBtn').textContent = resetAll ? 'Сбросить весь прогресс' : 'Сбросить статистику';
  }

  function openResetDialog() {
    byId('resetStatus').hidden = true;
    byId('resetStatsRadio').checked = true;
    updateResetDescription();
    byId('resetDialog').showModal();
  }

  function resetProgress() {
    const resetAll = byId('resetAllRadio').checked;
    stats.done = 0;
    stats.correct = 0;
    stats.streak = 0;
    stats.lastDay = '';
    save(statsKey, stats);

    if (resetAll) {
      mistakes.clear();
      deferred.clear();
      save(mistakesKey, []);
      save(deferredKey, []);
      paintDeferred();
    }

    paintStats();
    byId('resetStatus').textContent = resetAll ? 'Весь прогресс сброшен.' : 'Статистика сброшена. Ошибки и отложенные задания сохранены.';
    byId('resetStatus').hidden = false;
    byId('resetDialog').close();
  }

  function showMistakes() {
    const { current, archived } = getMistakeLists();
    byId('mistakesEmpty').hidden = current.length + archived.length > 0;
    byId('practiceMistakes').hidden = current.length === 0;
    fillList(byId('mistakesList'), current.map(getPrompt));
    byId('legacyMistakes').open = false;
    byId('legacyMistakes').hidden = archived.length === 0;
    fillList(byId('legacyList'), archived);
    byId('mistakesDialog').showModal();
  }

  function drawHeroGraph() {
    const canvas = byId('heroGraph');
    const context = canvas.getContext('2d');
    if (!context) return;
    const { width, height } = canvas;
    const originX = 288;
    const originY = 279;
    const scaleX = 59;
    const scaleY = 30;

    context.lineWidth = 1;
    context.strokeStyle = '#c9ffe023';
    context.beginPath();
    for (let x = originX % scaleX; x < width; x += scaleX) {
      context.moveTo(x, 0);
      context.lineTo(x, height);
    }
    for (let y = originY % scaleY; y < height; y += scaleY) {
      context.moveTo(0, y);
      context.lineTo(width, y);
    }
    context.stroke();

    context.strokeStyle = '#c9ffe060';
    context.beginPath();
    context.moveTo(0, originY);
    context.lineTo(width, originY);
    context.moveTo(originX, height);
    context.lineTo(originX, 0);
    context.stroke();

    const curve = context.createLinearGradient(98, 0, 460, height);
    curve.addColorStop(0, '#62d49d');
    curve.addColorStop(0.55, '#dcffec');
    curve.addColorStop(1, '#91e6ba');
    context.strokeStyle = curve;
    context.lineWidth = 4;
    context.lineCap = 'round';
    context.shadowColor = '#82e6b170';
    context.shadowBlur = 17;
    context.beginPath();
    for (let x = -3.2; x <= 3.2; x += 0.035) {
      context.lineTo(originX + x * scaleX, originY - x * x * scaleY);
    }
    context.stroke();
    context.shadowBlur = 0;

    for (const x of [-2, 0, 2]) {
      context.fillStyle = '#e5fff0';
      context.beginPath();
      context.arc(originX + x * scaleX, originY - x * x * scaleY, 5, 0, 2 * Math.PI);
      context.fill();
    }
  }

  byId('homeBtn').addEventListener('click', home);
  byId('backBtn').addEventListener('click', returnToOrigin);
  byId('resultHome').addEventListener('click', home);
  byId('randomBtn').addEventListener('click', () => start(questions, 'Случайная практика', false, 'home'));
  byId('mockBtn').addEventListener('click', () => start(questions, 'Пробный экзамен', true));
  byId('examStartBtn').addEventListener('click', () => start(questions, 'Пробный экзамен', true, 'exams'));
  byId('nextBtn').addEventListener('click', next);
  byId('skipBtn').addEventListener('click', skipQuestion);
  byId('translateBtn').addEventListener('click', () => {
    promptLanguage = promptLanguage === 'en' ? 'ru' : 'en';
    save(languageKey, promptLanguage);
    updatePromptText();
  });
  byId('wrongBtn').addEventListener('click', showMistakes);
  byId('homeProgressBtn').addEventListener('click', () => showTab('profile', true));
  for (const button of document.querySelectorAll('.nav-item')) {
    button.addEventListener('click', () => showTab(button.dataset.tab, true));
  }
  byId('practiceMistakes').addEventListener('click', () => {
    byId('mistakesDialog').close();
    start(getMistakeLists().current, 'Работа над ошибками');
  });
  byId('statsBtn').addEventListener('click', () => showTab('profile', true));
  byId('deferredBtn').addEventListener('click', showDeferred);
  byId('resetProgressBtn').addEventListener('click', openResetDialog);
  byId('resetStatsRadio').addEventListener('change', updateResetDescription);
  byId('resetAllRadio').addEventListener('change', updateResetDescription);
  byId('cancelResetBtn').addEventListener('click', () => byId('resetDialog').close());
  byId('confirmResetBtn').addEventListener('click', resetProgress);
  byId('practiceDeferred').addEventListener('click', () => {
    byId('deferredDialog').close();
    start(getDeferredQuestions(), 'Отложенные задания');
  });
  byId('resultDeferred').addEventListener('click', () => start(getDeferredQuestions(), 'Отложенные задания', false, lastOriginTab));
  document.addEventListener('visibilitychange', updateClocks);

  renderTopics();
  paintStats();
  paintDeferred();
  drawHeroGraph();
})();
