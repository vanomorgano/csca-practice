(() => {
  'use strict';

  const { modules, questions } = window.CSCA;
  const byId = id => document.getElementById(id);
  const questionLookup = new Map(questions.flatMap(item => [[item.id, item], [item.prompt, item]]));
  const statsKey = 'cscaStats';
  const mistakesKey = 'cscaWrong';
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
  let active = null;
  let clockInterval = null;
  let choiceButtons = [];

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
      const card = create('div', 'topic-card');
      card.dataset.module = module.id;

      const button = create('button', 'topic-start');
      button.type = 'button';
      const icon = create('span', 'topic-icon', module.icon);
      icon.setAttribute('aria-hidden', 'true');
      const label = create('span');
      label.append(create('strong', 'topic-title', module.title), create('small', 'topic-size', moduleQuestions.length + ' задач'));
      const arrow = create('span', 'topic-arrow', '→');
      arrow.setAttribute('aria-hidden', 'true');
      button.append(icon, label, arrow);
      button.addEventListener('click', () => start(moduleQuestions, module.title));
      card.append(button);

      if (module.groups.length > 1) {
        const groupList = create('div', 'subtopics');
        for (const group of module.groups) {
          const groupQuestions = moduleQuestions.filter(item => item.group === group.id);
          const topic = create('button', 'subtopic');
          topic.type = 'button';
          topic.append(create('span', '', group.title), create('small', '', groupQuestions.length));
          topic.addEventListener('click', () => start(groupQuestions, group.title));
          groupList.append(topic);
        }
        card.append(groupList);
      } else {
        card.append(create('p', 'topic-description', module.description));
      }

      container.append(card);
    }
    byId('bankCount').textContent = questions.length;
  }

  function start(list, label, timed = false) {
    if (!list.length) return;
    stopClock();
    active = {
      deck: timed ? shuffle(list).slice(0, examSize) : shuffle(list),
      label,
      timed,
      index: 0,
      answered: 0,
      correct: 0,
      locked: false,
      examDeadline: timed ? Date.now() + examDuration : null,
      questionDeadline: 0
    };

    byId('homeView').hidden = true;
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
    byId('qtopic').textContent = item.lesson;
    byId('prompt').textContent = item.prompt;
    byId('theory').open = false;
    byId('theoryTitle').textContent = item.lesson;
    fillList(byId('theoryText'), item.theory);
    byId('solution').open = false;
    byId('solution').hidden = true;
    byId('feedback').hidden = true;
    byId('feedback').replaceChildren();
    byId('nextBtn').hidden = true;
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
    if (active.answered === active.deck.length) active.examDeadline = null;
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
    const progress = byId('progress');
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', total);
    progress.setAttribute('aria-valuenow', active.answered);
    progress.setAttribute('aria-valuetext', active.answered + ' из ' + total);
    byId('bar').style.width = (100 * active.answered / total) + '%';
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
    const { answered, correct, deck, timed } = active;
    active = null;
    stopClock();
    byId('examClock').hidden = true;
    byId('quiz').hidden = true;
    byId('result').hidden = false;
    byId('resultTitle').textContent = timeUp ? 'Время пробника вышло' : 'Тренировка завершена';
    byId('resultDescription').textContent = timed
      ? 'Правильных ответов ' + correct + ' из ' + deck.length + '.'
      : 'Правильных ответов ' + correct + ' из ' + answered + '.';
    byId('resultCorrect').textContent = correct;
    byId('resultAnswered').textContent = answered;
    byId('resultSkipped').textContent = deck.length - answered;
    focusAtTop(byId('resultTitle'));
  }

  function home() {
    active = null;
    stopClock();
    document.querySelector('.shell').classList.remove('is-practice');
    byId('examClock').hidden = true;
    byId('practiceView').hidden = true;
    byId('homeView').hidden = false;
    byId('statsBtn').hidden = false;
    paintStats();
    focusAtTop(byId('homeTitle'));
  }

  function next() {
    updateClocks();
    if (!active || !active.locked) return;
    active.index++;
    if (active.index === active.deck.length) finish();
    else showQuestion();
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

  function paintStats() {
    byId('done').textContent = stats.done;
    byId('accuracy').textContent = stats.done ? Math.round(stats.correct * 100 / stats.done) + '%' : '—';
    const streak = stats.lastDay === localDay() || stats.lastDay === localDay(-1) ? stats.streak : 0;
    byId('streak').textContent = streak;
    const lists = getMistakeLists();
    byId('wrongCount').textContent = lists.current.length + lists.archived.length;
  }

  function showMistakes() {
    const { current, archived } = getMistakeLists();
    byId('mistakesEmpty').hidden = current.length + archived.length > 0;
    byId('practiceMistakes').hidden = current.length === 0;
    fillList(byId('mistakesList'), current.map(item => item.prompt));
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
    context.strokeStyle = '#d7b6ff23';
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

    context.strokeStyle = '#d7b6ff60';
    context.beginPath();
    context.moveTo(0, originY);
    context.lineTo(width, originY);
    context.moveTo(originX, height);
    context.lineTo(originX, 0);
    context.stroke();

    const curve = context.createLinearGradient(98, 0, 460, height);
    curve.addColorStop(0, '#ab93f8');
    curve.addColorStop(0.55, '#f2d5ff');
    curve.addColorStop(1, '#be9ff7');
    context.strokeStyle = curve;
    context.lineWidth = 4;
    context.lineCap = 'round';
    context.shadowColor = '#cf9fff70';
    context.shadowBlur = 17;
    context.beginPath();
    for (let x = -3.2; x <= 3.2; x += 0.035) {
      context.lineTo(originX + x * scaleX, originY - x * x * scaleY);
    }
    context.stroke();
    context.shadowBlur = 0;

    for (const x of [-2, 0, 2]) {
      context.fillStyle = '#f1daff';
      context.beginPath();
      context.arc(originX + x * scaleX, originY - x * x * scaleY, 5, 0, 2 * Math.PI);
      context.fill();
    }
  }

  byId('homeBtn').addEventListener('click', home);
  byId('backBtn').addEventListener('click', home);
  byId('resultHome').addEventListener('click', home);
  byId('randomBtn').addEventListener('click', () => start(questions, 'Случайная практика'));
  byId('mockBtn').addEventListener('click', () => start(questions, 'Пробный экзамен', true));
  byId('nextBtn').addEventListener('click', next);
  byId('wrongBtn').addEventListener('click', showMistakes);
  byId('practiceMistakes').addEventListener('click', () => {
    byId('mistakesDialog').close();
    start(getMistakeLists().current, 'Работа над ошибками');
  });
  byId('statsBtn').addEventListener('click', () => {
    const panel = byId('progressPanel');
    panel.focus();
    panel.scrollIntoView({ block: 'center' });
  });
  document.addEventListener('visibilitychange', updateClocks);

  renderTopics();
  paintStats();
  drawHeroGraph();
})();
