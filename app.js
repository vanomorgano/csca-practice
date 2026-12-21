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
  const reviewKey = 'cscaReviewSchedule';
  const favoritesKey = 'cscaFavorites';
  const formulaFavoritesKey = 'cscaFormulaFavorites';
  const examHistoryKey = 'cscaExamHistory';
  const wordStatsKey = 'cscaEnglishWordStats';
  const wordReviewKey = 'cscaEnglishWordReview';
  const wordBank = Array.isArray(window.CSCAWords) ? window.CSCAWords : [];
  const wordById = new Map(wordBank.map(item => [item.id, item]));
  const examSize = 48;
  const examDuration = 60 * 60 * 1000;
  const questionDuration = examDuration / examSize;
  const reviewIntervals = [15 * 60 * 1000, 24 * 60 * 60 * 1000, 3 * 24 * 60 * 60 * 1000, 7 * 24 * 60 * 60 * 1000];
  const customDifficultyLevels = {
    any: { label: 'Все уровни', note: 'Можно тренироваться на заданиях всех уровней.' },
    easy: { label: 'Лёгкая', note: 'В каждом типе заданий используются числовые варианты 1–3.' },
    medium: { label: 'Средняя', note: 'В каждом типе заданий используются числовые варианты 4–7.' },
    hard: { label: 'Сложная', note: 'В каждом типе заданий используются числовые варианты 8–10.' }
  };

  const formulaCards = [
    { id: 'set-operations', group: 'sets', title: 'Операции над множествами', formula: 'A ∪ B · A ∩ B · Aᶜ', explanation: 'A ∪ B содержит элементы хотя бы одного множества; A ∩ B — общие элементы; Aᶜ — элементы универсального множества, не входящие в A.', example: 'Если A = {1, 2} и B = {2, 3}, то A ∪ B = {1, 2, 3}, а A ∩ B = {2}.' },
    { id: 'de-morgan', group: 'sets', title: 'Законы де Моргана', formula: '(A ∪ B)ᶜ = Aᶜ ∩ Bᶜ · (A ∩ B)ᶜ = Aᶜ ∪ Bᶜ', explanation: 'При переходе к дополнению объединение меняется на пересечение, а пересечение — на объединение.', example: 'Отрицание «x ∈ A или x ∈ B» равносильно «x ∉ A и x ∉ B».' },
    { id: 'linear-inequality', group: 'inequalities', title: 'Линейное неравенство', formula: 'ax + b > c → x > (c − b)/a, если a > 0', explanation: 'Перенеси свободные слагаемые, затем раздели на коэффициент при x. При делении на отрицательное число знак неравенства нужно перевернуть.', example: '−2x + 4 > 0 → −2x > −4 → x < 2.' },
    { id: 'quadratic-inequality', group: 'inequalities', title: 'Квадратное неравенство', formula: 'ax² + bx + c = 0 · D = b² − 4ac', explanation: 'Найди корни квадратного трёхчлена, отметь их на числовой прямой и определи знак на промежутках. Для a > 0 знак снаружи корней положительный, между простыми корнями отрицательный.', example: 'x² − 5x + 6 < 0 имеет корни 2 и 3. Ответ: 2 < x < 3.' },
    { id: 'vieta', group: 'algebra', title: 'Теорема Виета', formula: 'x₁ + x₂ = −b/a · x₁x₂ = c/a', explanation: 'Для ax² + bx + c = 0 сумма корней равна −b/a, а произведение — c/a. Эти равенства помогают находить выражения с корнями без их вычисления.', example: 'У x² − 5x + 6 = 0 сумма корней 5, произведение 6; корни 2 и 3.' },
    { id: 'quadratic-vertex', group: 'elementary-functions', title: 'Вершина параболы', formula: 'xᵥ = −b/(2a) · yᵥ = f(xᵥ)', explanation: 'Для y = ax² + bx + c координата вершины по x равна −b/(2a). Подставь её в функцию, чтобы найти y. При a > 0 вершина — минимум, при a < 0 — максимум.', example: 'Для y = x² − 4x + 1: xᵥ = 2, yᵥ = −3.' },
    { id: 'domain', group: 'elementary-functions', title: 'Область определения', formula: 'знаменатель ≠ 0 · подкоренное выражение ≥ 0', explanation: 'Проверь ограничения каждого действия: знаменатель не равен нулю, подкоренное выражение чётного корня неотрицательно, аргумент логарифма положителен.', example: 'Для f(x) = √(x − 2)/(x − 4): нужны x ≥ 2 и x ≠ 4.' },
    { id: 'derivatives', group: 'calculus', title: 'Основные производные', formula: '(xⁿ)′ = n·xⁿ⁻¹ · (sin x)′ = cos x · (cos x)′ = −sin x', explanation: 'Производная суммы равна сумме производных; постоянный множитель можно вынести. Для сложной функции используй правило цепочки: (f(g(x)))′ = f′(g(x))·g′(x).', example: '(3x² + 2x − 5)′ = 6x + 2.' },
    { id: 'trig-identities', group: 'trig', title: 'Тригонометрические тождества', formula: 'sin²x + cos²x = 1 · tan x = sin x / cos x', explanation: 'Базовое тождество помогает заменить квадрат синуса или косинуса. Тангенс определён при cos x ≠ 0.', example: 'Если cos x = 3/5 и угол острый, то sin x = 4/5 и tan x = 4/3.' },
    { id: 'arithmetic-sequence', group: 'sequences', title: 'Арифметическая прогрессия', formula: 'aₙ = a₁ + (n − 1)d · Sₙ = n(a₁ + aₙ)/2', explanation: 'Разность соседних членов постоянна и равна d. Сумма равна числу членов, умноженному на среднее первого и последнего.', example: '2, 5, 8, 11: d = 3, a₄ = 11, S₄ = 4(2 + 11)/2 = 26.' },
    { id: 'geometric-sequence', group: 'sequences', title: 'Геометрическая прогрессия', formula: 'aₙ = a₁qⁿ⁻¹ · Sₙ = a₁(qⁿ − 1)/(q − 1), q ≠ 1', explanation: 'Каждый следующий член получается умножением на q. Для бесконечной суммы нужно |q| < 1: S = a₁/(1 − q).', example: '3, 6, 12: q = 2, а сумма первых трёх членов равна 21.' },
    { id: 'distance-coordinate', group: 'analytic-geometry', title: 'Расстояние между точками', formula: 'd = √((x₂ − x₁)² + (y₂ − y₁)²)', explanation: 'Вычти координаты по каждой оси, возведи разности в квадрат, сложи и извлеки корень. В пространстве добавь квадрат разности z-координат.', example: 'Между (1, 2) и (4, 6): d = √(3² + 4²) = 5.' },
    { id: 'space-distance', group: 'space-coordinates', title: 'Расстояние в пространстве', formula: 'd = √((x₂ − x₁)² + (y₂ − y₁)² + (z₂ − z₁)²)', explanation: 'Для каждой из трёх координат найди разность, возведи её в квадрат, сложи квадраты и извлеки корень.', example: 'Между (0, 0, 0) и (1, 2, 2): d = √(1 + 4 + 4) = 3.' },
    { id: 'vector-dot', group: 'vectors', title: 'Скалярное произведение', formula: 'a·b = a₁b₁ + a₂b₂ + a₃b₃ = |a||b|cos θ', explanation: 'Сложи произведения соответствующих координат. Векторы ненулевой длины перпендикулярны тогда и только тогда, когда скалярное произведение равно нулю.', example: '(1, 2, 0)·(2, −1, 3) = 2 − 2 + 0 = 0, значит, векторы перпендикулярны.' },
    { id: 'complex-modulus', group: 'complex-numbers', title: 'Модуль комплексного числа', formula: '|a + bi| = √(a² + b²)', explanation: 'Действительная и мнимая части образуют катеты прямоугольного треугольника. При делении на комплексное число домножь дробь на сопряжённое.', example: '|3 + 4i| = √(9 + 16) = 5.' },
    { id: 'circle', group: 'analytic-geometry', title: 'Окружность на координатной плоскости', formula: '(x − h)² + (y − k)² = r²', explanation: 'Центр окружности — (h, k), радиус — r. Приведи уравнение к этому виду, выделив полные квадраты.', example: 'x² + y² − 4x + 6y − 12 = 0 → (x − 2)² + (y + 3)² = 25; r = 5.' },
    { id: 'ellipse-hyperbola', group: 'analytic-geometry', title: 'Эллипс и гипербола', formula: 'Эллипс: x²/a² + y²/b² = 1 · Гипербола: x²/a² − y²/b² = 1', explanation: 'В каноническом уравнении эллипса сумма квадратов положительна. У гиперболы между квадратами стоит минус; для горизонтальной гиперболы асимптоты имеют уравнения y = ±(b/a)x.', example: 'x²/9 + y²/4 = 1 — эллипс с полуосями 3 и 2.' },
    { id: 'probability', group: 'probability', title: 'Вероятность и объединение событий', formula: 'P(A) = m/n · P(A ∪ B) = P(A) + P(B) − P(A ∩ B)', explanation: 'В классической модели раздели число подходящих исходов на число равновозможных исходов. Для объединения вычти пересечение, чтобы общие исходы не посчитать дважды.', example: 'При броске кубика P(чётное) = 3/6 = 1/2.' },
    { id: 'conditional-probability', group: 'probability', title: 'Условная вероятность', formula: 'P(A | B) = P(A ∩ B) / P(B), P(B) > 0', explanation: 'Если известно, что B уже произошло, пространство исходов сужается до B. Раздели вероятность пересечения A и B на вероятность B.', example: 'Из 10 шаров 4 красные, из них 2 большие. Вероятность красного при условии, что шар большой, зависит от числа больших шаров.' },
    { id: 'weighted-mean', group: 'probability', title: 'Среднее по таблице частот', formula: 'x̄ = (x₁f₁ + x₂f₂ + … + xₖfₖ)/(f₁ + f₂ + … + fₖ)', explanation: 'Каждое значение умножь на его частоту, сложи произведения и раздели на общее число наблюдений.', example: 'Значения 1 и 3 встречаются 2 и 1 раз: среднее = (1·2 + 3·1)/3 = 5/3.' },
    { id: 'solid-volume', group: 'solid-geometry', title: 'Объёмы простых тел', formula: 'Vпризмы = Sосн·h · Vцилиндра = πr²h · Vшара = 4πr³/3', explanation: 'Для призмы умножь площадь основания на высоту. Для цилиндра основание — круг. Объём шара зависит только от радиуса.', example: 'Цилиндр с r = 2 и h = 3 имеет объём 12π.' }
  ];

  const storedStats = load(statsKey) || {};
  const stats = {
    done: nonNegativeInt(storedStats.done),
    correct: Math.min(nonNegativeInt(storedStats.correct), nonNegativeInt(storedStats.done)),
    streak: nonNegativeInt(storedStats.streak),
    lastDay: typeof storedStats.lastDay === 'string' ? storedStats.lastDay : '',
    byTopic: storedStats.byTopic && typeof storedStats.byTopic === 'object' ? storedStats.byTopic : {}
  };
  const storedErrors = load(mistakesKey);
  const mistakes = new Set(Array.isArray(storedErrors) ? storedErrors.filter(value => typeof value === 'string') : []);
  const storedDeferred = load(deferredKey);
  const deferred = new Set(Array.isArray(storedDeferred) ? storedDeferred.filter(value => questionById.has(value)) : []);
  const favorites = new Set(Array.isArray(load(favoritesKey)) ? load(favoritesKey).filter(value => questionById.has(value)) : []);
  const formulaFavorites = new Set(Array.isArray(load(formulaFavoritesKey)) ? load(formulaFavoritesKey).filter(value => formulaCards.some(card => card.id === value)) : []);
  const examHistory = Array.isArray(load(examHistoryKey)) ? load(examHistoryKey).filter(entry => entry && Number.isFinite(entry.startedAt) && Array.isArray(entry.answers)) : [];
  const reviewSchedule = load(reviewKey) && typeof load(reviewKey) === 'object' ? load(reviewKey) : {};
  for (const key of Array.from(mistakes)) {
    const item = questionLookup.get(key);
    if (!item) continue;
    mistakes.delete(key);
    mistakes.add(item.id);
    if (!reviewSchedule[item.id]) reviewSchedule[item.id] = { step: 0, dueAt: 0, attempts: 0, lapses: 0 };
  }
  save(mistakesKey, Array.from(mistakes));
  save(reviewKey, reviewSchedule);
  let promptLanguage = load(languageKey) === 'ru' ? 'ru' : 'en';
  let active = null;
  let clockInterval = null;
  let choiceButtons = [];
  let currentTab = 'home';
  let lastOriginTab = 'home';
  let offlineCacheReady = false;
  let wordStats = readWordStats();
  let wordReview = readWordReview();
  let wordSession = null;
  let wordSwipe = null;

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

  function readWordStats() {
    const stored = load(wordStatsKey) || {};
    const result = {};
    for (const deck of ['technical', 'general']) {
      const entry = stored[deck] && typeof stored[deck] === 'object' ? stored[deck] : {};
      const seen = nonNegativeInt(entry.seen);
      result[deck] = { seen, correct: Math.min(seen, nonNegativeInt(entry.correct)) };
    }
    return result;
  }

  function readWordReview() {
    const stored = load(wordReviewKey);
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
    const result = {};
    for (const [id, entry] of Object.entries(stored)) {
      if (!wordById.has(id)) continue;
      result[id] = {
        misses: entry && Number.isSafeInteger(entry.misses) && entry.misses > 0 ? entry.misses : 1,
        dueAt: entry && Number.isFinite(entry.dueAt) ? entry.dueAt : 0
      };
    }
    return result;
  }

  function paintWordHome() {
    for (const deck of ['technical', 'general']) {
      const cards = wordBank.filter(item => item.deck === deck);
      const values = wordStats[deck];
      const percent = values.seen ? Math.round(values.correct * 100 / values.seen) + '%' : '—';
      byId(deck === 'technical' ? 'technicalWordCount' : 'generalWordCount').textContent = String(cards.length);
      byId(deck === 'technical' ? 'technicalWordAccuracy' : 'generalWordAccuracy').textContent = percent;
    }
  }

  function startWordSession(deck, onlyIds = null) {
    const deckItems = wordBank.filter(item => item.deck === deck);
    const chosenIds = Array.isArray(onlyIds) ? new Set(onlyIds) : null;
    const reviewItems = shuffle(deckItems.filter(item => wordReview[item.id] && (!chosenIds || chosenIds.has(item.id))));
    const freshItems = shuffle(deckItems.filter(item => !wordReview[item.id] && (!chosenIds || chosenIds.has(item.id))));
    const cards = reviewItems.concat(freshItems).slice(0, Math.min(10, deckItems.length));
    if (!cards.length) return;

    wordSession = { deck, cards, index: 0, correct: 0, missedIds: [], judged: false };
    active = null;
    stopClock();
    document.querySelectorAll('.app-tab').forEach(tab => { tab.hidden = true; });
    byId('practiceView').hidden = true;
    byId('englishView').hidden = false;
    byId('appNav').hidden = true;
    byId('statsBtn').hidden = true;
    document.querySelector('.shell').classList.remove('is-practice');

    const technical = deck === 'technical';
    byId('englishTitle').textContent = technical ? 'Технический английский' : 'Обычные английские слова';
    byId('wordDeckDescription').textContent = technical
      ? 'Слова и команды, которые часто встречаются в математических заданиях CSCA.'
      : 'Частые слова и связки, которые помогают читать английские условия.';
    byId('wordDeckLabel').textContent = technical ? 'ТЕХНИЧЕСКИЙ АНГЛИЙСКИЙ' : 'ОБЩИЕ СЛОВА';
    showWordCard();
    window.scrollTo(0, 0);
    byId('englishTitle').focus({ preventScroll: true });
  }

  function showWordCard() {
    if (!wordSession) return;
    const finished = wordSession.index >= wordSession.cards.length;
    byId('wordSessionCard').hidden = finished;
    byId('wordResultCard').hidden = !finished;
    if (finished) {
      const total = wordSession.cards.length;
      byId('wordResultSummary').textContent = `Ввёл или вспомнил правильно ${wordSession.correct} из ${total}. Отложено на повторение: ${wordSession.missedIds.length}.`;
      byId('wordResultReviewBtn').hidden = wordSession.missedIds.length === 0;
      byId('wordResultReviewCount').textContent = String(wordSession.missedIds.length);
      return;
    }

    const card = wordSession.cards[wordSession.index];
    const progress = byId('wordProgressTrack');
    byId('wordQuestionCount').textContent = `${wordSession.index + 1} / ${wordSession.cards.length}`;
    progress.setAttribute('aria-valuemax', String(wordSession.cards.length));
    progress.setAttribute('aria-valuenow', String(wordSession.index + 1));
    byId('wordProgressBar').style.width = `${100 * (wordSession.index + 1) / wordSession.cards.length}%`;
    byId('wordRussianPrompt').textContent = card.ru;
    byId('wordExample').textContent = card.example;
    byId('wordAnswerInput').value = '';
    byId('wordAnswerInput').disabled = false;
    byId('wordCheckBtn').hidden = false;
    byId('wordSelfActions').hidden = false;
    byId('wordNextBtn').hidden = true;
    byId('wordFeedback').hidden = true;
    byId('wordFeedback').textContent = '';
    byId('wordAnswerReveal').hidden = true;
    byId('wordAnswerReveal').textContent = '';
    byId('wordFace').style.transform = '';
    byId('wordFace').classList.remove('is-dragging-left', 'is-dragging-right');
    wordSession.judged = false;
  }

  function normaliseWordAnswer(value) {
    return value.normalize('NFKC').toLocaleLowerCase('en').replace(/[’']/g, "'").replace(/[.!?,;:]+$/g, '').trim().replace(/\s+/g, ' ');
  }

  function judgeWord(known) {
    if (!wordSession || wordSession.judged) return;
    const card = wordSession.cards[wordSession.index];
    wordSession.judged = true;
    if (!wordStats[wordSession.deck]) wordStats[wordSession.deck] = { seen: 0, correct: 0 };
    wordStats[wordSession.deck].seen++;
    if (known) {
      wordStats[wordSession.deck].correct++;
      wordSession.correct++;
      delete wordReview[card.id];
    } else {
      wordSession.missedIds.push(card.id);
      const previous = wordReview[card.id];
      wordReview[card.id] = { misses: (previous?.misses || 0) + 1, dueAt: Date.now() };
    }
    save(wordStatsKey, wordStats);
    save(wordReviewKey, wordReview);
    paintWordHome();

    byId('wordAnswerInput').disabled = true;
    byId('wordCheckBtn').hidden = true;
    byId('wordSelfActions').hidden = true;
    byId('wordFeedback').hidden = false;
    byId('wordFeedback').classList.toggle('is-correct', known);
    byId('wordFeedback').classList.toggle('is-wrong', !known);
    byId('wordFeedback').textContent = known ? 'Верно! Хорошая работа.' : 'Отложено. Это слово появится в повторении.';
    byId('wordAnswerReveal').hidden = false;
    byId('wordAnswerReveal').textContent = `Правильное слово: ${card.word}`;
    byId('wordNextBtn').hidden = false;
    byId('wordNextBtn').focus({ preventScroll: true });
  }

  function checkWordAnswer() {
    if (!wordSession || wordSession.judged) return;
    const entered = normaliseWordAnswer(byId('wordAnswerInput').value);
    if (!entered) {
      byId('wordAnswerInput').focus();
      return;
    }
    const expected = normaliseWordAnswer(wordSession.cards[wordSession.index].word);
    judgeWord(entered === expected);
  }

  function closeWordTrainer() {
    wordSession = null;
    showTab('home', true);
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

  function renderCustomTopics() {
    const container = byId('customTopicChoices');
    container.replaceChildren(create('legend', '', 'Темы'));
    for (const module of modules) {
      const heading = create('h3', 'custom-module-title', module.displayTitle);
      container.append(heading);
      for (const group of module.groups) {
        const label = create('label', 'custom-topic-option');
        const input = create('input');
        input.type = 'checkbox';
        input.name = 'customTopic';
        input.value = group.id;
        input.checked = true;
        input.addEventListener('change', updateCustomAvailable);
        const count = questions.filter(item => item.group === group.id).length;
        label.append(input, create('span', '', group.title), create('small', '', String(count)));
        container.append(label);
      }
    }
    updateCustomAvailable();
  }

  function selectedCustomQuestions() {
    const groups = new Set(Array.from(document.querySelectorAll('input[name="customTopic"]:checked'), input => input.value));
    const difficulty = byId('customDifficulty').value;
    return questions.filter(item => groups.has(item.group) && (difficulty === 'any' || item.difficulty === difficulty));
  }

  function updateCustomAvailable() {
    const available = selectedCustomQuestions().length;
    const level = customDifficultyLevels[byId('customDifficulty').value] || customDifficultyLevels.any;
    byId('customAvailable').textContent = 'Доступно: ' + available;
    byId('customDifficultyNote').textContent = level.note;
    byId('startCustomBtn').disabled = available === 0;
  }

  function startCustomPractice() {
    const pool = selectedCustomQuestions();
    if (!pool.length) {
      byId('customAvailable').textContent = 'Сначала выбери хотя бы одну тему.';
      return;
    }
    const requested = Math.max(1, Number.parseInt(byId('customQuestionCount').value, 10) || 20);
    const count = Math.min(requested, pool.length);
    const durationMinutes = Number.parseInt(byId('customDuration').value, 10) || 0;
    const level = customDifficultyLevels[byId('customDifficulty').value] || customDifficultyLevels.any;
    byId('customQuestionCount').value = count;
    byId('customPracticeDialog').close();
    start(pool, 'Своя тренировка · ' + level.label, durationMinutes > 0, 'home', { count, durationMinutes });
  }

  function start(list, label, timed = false, originTab = currentTab, options = {}) {
    if (!list.length) return;
    wordSession = null;
    stopClock();
    const requestedCount = Number.isSafeInteger(options.count) ? options.count : (timed ? examSize : list.length);
    const deck = shuffle(list).slice(0, Math.max(1, Math.min(requestedCount, list.length)));
    const durationMs = Number.isFinite(options.durationMinutes)
      ? options.durationMinutes * 60 * 1000
      : (timed ? examDuration : 0);
    const hasTimer = durationMs > 0;
    lastOriginTab = originTab;
    active = {
      deck,
      label,
      timed: hasTimer,
      index: 0,
      answered: 0,
      skipped: 0,
      correct: 0,
      locked: false,
      originTab,
      examDeadline: hasTimer ? Date.now() + durationMs : null,
      durationMs,
      startedAt: Date.now(),
      questionStartedAt: 0,
      questionDeadline: 0,
      responses: []
    };

    document.querySelectorAll('.app-tab').forEach(tab => { tab.hidden = true; });
    byId('appNav').hidden = true;
    byId('statsBtn').hidden = true;
    byId('practiceView').hidden = false;
    byId('quiz').hidden = false;
    byId('result').hidden = true;
    byId('examClock').hidden = !hasTimer;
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
    active.questionStartedAt = Date.now();
    active.questionDeadline = Date.now() + (active.timed ? active.durationMs / active.deck.length : questionDuration);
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
    active.responses.push({ id: item.id, status: correct ? 'correct' : 'wrong', selected: value, elapsedMs: Date.now() - active.questionStartedAt });
    for (const button of choiceButtons) button.disabled = true;
    showChoiceResult(selected, correct);
    if (correct) {
      active.correct++;
      stats.correct++;
    }
    recordReviewResult(item, correct);
    fillList(byId('solutionText'), item.solution);
    byId('solutionAnswer').textContent = 'Ответ — ' + item.answer;
    byId('solution').hidden = false;

    stats.done++;
    const topicProgress = stats.byTopic[item.group] && typeof stats.byTopic[item.group] === 'object'
      ? stats.byTopic[item.group]
      : { done: 0, correct: 0 };
    topicProgress.done = nonNegativeInt(topicProgress.done) + 1;
    topicProgress.correct = nonNegativeInt(topicProgress.correct) + (correct ? 1 : 0);
    stats.byTopic[item.group] = topicProgress;
    recordActiveDay();
    save(statsKey, stats);
    paintStats();

    const feedback = byId('feedback');
    feedback.classList.toggle('is-wrong', !correct);
    feedback.hidden = false;
    feedback.append(create('strong', '', correct ? 'Верно!' : 'Неверно.'));
    feedback.append(correct ? ' Подробный разбор доступен ниже.' : ' Ниже можно посмотреть ход решения.');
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
    const { answered, correct, deck, timed, skipped, startedAt, responses, label } = active;
    if (timed) {
      const byQuestion = new Map(responses.map(response => [response.id, response]));
      const savedAnswers = deck.map(item => {
        const response = byQuestion.get(item.id);
        return { id: item.id, status: response?.status || 'unanswered', selected: response?.selected || '', elapsedMs: response?.elapsedMs || 0 };
      });
      examHistory.unshift({ id: String(startedAt), label, startedAt, finishedAt: Date.now(), durationMs: Date.now() - startedAt, correct, answered, skipped, total: deck.length, answers: savedAnswers });
      examHistory.splice(30);
      save(examHistoryKey, examHistory);
      paintHistory();
    }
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
    wordSession = null;
    stopClock();
    currentTab = tab;
    document.querySelector('.shell').classList.remove('is-practice');
    byId('examClock').hidden = true;
    byId('practiceView').hidden = true;
    byId('englishView').hidden = true;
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
    updateClocks();
    if (!active || active.locked) return;
    const item = active.deck[active.index];
    active.locked = true;
    active.skipped++;
    active.responses.push({ id: item.id, status: 'skipped', selected: '', elapsedMs: Date.now() - active.questionStartedAt });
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
    const isFavorite = favorites.has(item.id);
    byId('favoriteQuestionBtn').classList.toggle('is-saved', isFavorite);
    byId('favoriteQuestionBtn').setAttribute('aria-pressed', String(isFavorite));
    byId('favoriteQuestionBtn').setAttribute('aria-label', isFavorite ? 'Убрать задание из избранного' : 'Добавить задание в избранное');
    byId('favoriteQuestionBtn').textContent = isFavorite ? '★' : '☆';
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

  function recordReviewResult(item, correct) {
    const existing = reviewSchedule[item.id];
    if (!correct) {
      mistakes.add(item.id);
      reviewSchedule[item.id] = {
        step: 0,
        dueAt: Date.now() + reviewIntervals[0],
        attempts: nonNegativeInt(existing?.attempts) + 1,
        lapses: nonNegativeInt(existing?.lapses) + 1
      };
    } else if (existing) {
      const nextStep = nonNegativeInt(existing.step) + 1;
      if (nextStep >= reviewIntervals.length) {
        delete reviewSchedule[item.id];
        mistakes.delete(item.id);
      } else {
        reviewSchedule[item.id] = {
          step: nextStep,
          dueAt: Date.now() + reviewIntervals[nextStep],
          attempts: nonNegativeInt(existing.attempts) + 1,
          lapses: nonNegativeInt(existing.lapses)
        };
      }
    }
    save(reviewKey, reviewSchedule);
    save(mistakesKey, Array.from(mistakes));
    paintReviewQueue();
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

  function paintFavorites() {
    const questionItems = Array.from(favorites, id => questionById.get(id)).filter(Boolean);
    const formulaItems = formulaCards.filter(card => formulaFavorites.has(card.id));
    byId('favoriteQuestionsList').replaceChildren(...questionItems.map(item => {
      const row = create('li', 'saved-item');
      const copy = create('div', 'saved-item-copy');
      copy.append(create('strong', '', (topicLookup.get(item.group)?.title || item.group) + ' · ' + item.lesson));
      copy.append(create('span', 'math-copy', getPrompt(item)));
      const remove = create('button', 'icon-action', 'Убрать');
      remove.type = 'button';
      remove.addEventListener('click', () => toggleQuestionFavorite(item.id));
      row.append(copy, remove);
      return row;
    }));
    byId('favoriteFormulasList').replaceChildren(...formulaItems.map(card => {
      const row = create('li', 'saved-item');
      const copy = create('div', 'saved-item-copy');
      copy.append(create('strong', '', card.title));
      copy.append(create('span', 'math-copy', card.formula));
      const remove = create('button', 'icon-action', 'Убрать');
      remove.type = 'button';
      remove.addEventListener('click', () => toggleFormulaFavorite(card.id));
      row.append(copy, remove);
      return row;
    }));
    byId('favoritesEmpty').hidden = questionItems.length + formulaItems.length > 0;
    byId('practiceFavorites').hidden = questionItems.length === 0;
    byId('favoriteCount').textContent = questionItems.length + formulaItems.length;
  }

  function toggleQuestionFavorite(id) {
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    save(favoritesKey, Array.from(favorites));
    if (active) updatePromptText();
    paintFavorites();
    paintStats();
  }

  function toggleFormulaFavorite(id) {
    if (formulaFavorites.has(id)) formulaFavorites.delete(id);
    else formulaFavorites.add(id);
    save(formulaFavoritesKey, Array.from(formulaFavorites));
    renderReference();
    paintFavorites();
    paintStats();
  }

  function openFavorites() {
    paintFavorites();
    byId('favoritesDialog').showModal();
  }

  function renderReference() {
    const query = byId('referenceSearch').value.trim().toLocaleLowerCase('ru');
    const visible = formulaCards.filter(card => {
      const group = topicLookup.get(card.group);
      const searchText = [card.title, card.formula, card.explanation, card.example, group?.title, group?.translation].join(' ').toLocaleLowerCase('ru');
      return searchText.includes(query);
    });
    byId('referenceResultCount').textContent = visible.length + (visible.length === 1 ? ' материал' : ' материалов');
    byId('referenceList').replaceChildren(...visible.map(card => {
      const article = create('article', 'reference-card');
      const heading = create('div', 'reference-card-heading');
      const titleWrap = create('div');
      const group = topicLookup.get(card.group);
      titleWrap.append(create('small', '', group?.title || card.group), create('h3', '', card.title));
      const favorite = create('button', 'icon-action formula-favorite', formulaFavorites.has(card.id) ? '★ В избранном' : '☆ В избранное');
      favorite.type = 'button';
      favorite.setAttribute('aria-pressed', String(formulaFavorites.has(card.id)));
      favorite.addEventListener('click', () => toggleFormulaFavorite(card.id));
      heading.append(titleWrap, favorite);
      article.append(heading, create('p', 'reference-formula math-copy', card.formula), create('p', 'reference-explanation', card.explanation));
      const example = create('p', 'reference-example');
      example.append(create('strong', '', 'Пример. '), card.example);
      article.append(example);
      return article;
    }));
  }

  function openReference() {
    byId('referenceSearch').value = '';
    renderReference();
    byId('referenceDialog').showModal();
  }

  function formatDuration(milliseconds) {
    const seconds = Math.max(0, Math.floor(milliseconds / 1000));
    return Math.floor(seconds / 60) + ' мин ' + (seconds % 60) + ' сек';
  }

  function paintHistory() {
    byId('historyCount').textContent = examHistory.length;
    byId('historyEmpty').hidden = examHistory.length > 0;
    byId('historyList').replaceChildren(...examHistory.map(entry => {
      const details = create('details', 'history-entry');
      const date = new Date(entry.startedAt);
      const dateText = Number.isNaN(date.getTime()) ? 'Пробный экзамен' : new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
      const summary = create('summary', 'history-summary');
      const title = create('span', 'history-summary-copy');
      title.append(create('strong', '', dateText), create('small', '', entry.correct + ' из ' + entry.total + ' верно · ' + formatDuration(entry.durationMs || 0)));
      summary.append(title, create('span', 'history-score', Math.round(entry.correct * 100 / Math.max(1, entry.total)) + '%'));
      details.append(summary);
      const answers = create('div', 'history-answers');
      for (const [index, response] of entry.answers.entries()) {
        const item = questionById.get(response.id);
        const question = create('details', 'history-question');
        const label = response.status === 'correct' ? 'Верно' : response.status === 'wrong' ? 'Ошибка' : response.status === 'skipped' ? 'Отложено' : 'Без ответа';
        const questionSummary = create('summary', 'history-question-summary');
        questionSummary.append(create('span', 'history-question-number', String(index + 1)), create('span', 'history-question-prompt math-copy', item ? getPrompt(item) : response.id), create('strong', 'history-answer-status status-' + response.status, label));
        question.append(questionSummary);
        if (item) {
          const review = create('div', 'history-question-review');
          if (response.selected) review.append(create('p', '', 'Твой ответ: ' + response.selected));
          review.append(create('p', '', 'Правильный ответ: ' + item.answer));
          const steps = create('ol');
          for (const line of item.solution) steps.append(create('li', '', line));
          review.append(steps);
          question.append(review);
        }
        answers.append(question);
      }
      details.append(answers);
      return details;
    }));
  }

  function openHistory() {
    paintHistory();
    byId('historyDialog').showModal();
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
    byId('favoriteCount').textContent = favorites.size + formulaFavorites.size;
    byId('historyCount').textContent = examHistory.length;
    paintTopicStats();
    paintReviewQueue();
  }

  function paintTopicStats() {
    const container = byId('topicStats');
    if (!container) return;
    container.replaceChildren(...modules.map(module => {
      const section = create('section', 'topic-stat-module');
      const heading = create('div', 'topic-stat-module-heading');
      heading.append(create('h3', 'topic-stat-module-title', module.displayTitle), create('small', '', module.translation));
      section.append(heading);
      for (const group of module.groups) {
        const record = stats.byTopic[group.id] || { done: 0, correct: 0 };
        const done = nonNegativeInt(record.done);
        const correct = Math.min(done, nonNegativeInt(record.correct));
        const row = create('div', 'topic-stat-row');
        const copy = create('div', 'topic-stat-copy');
        copy.append(create('strong', '', group.title));
        const accuracy = done ? Math.round(correct * 100 / done) + '% точность' : 'Пока нет ответов';
        copy.append(create('small', '', group.translation));
        copy.append(create('small', '', done ? done + (done === 1 ? ' ответ' : ' ответов') + ' · ' + accuracy : accuracy));
        const button = create('button', 'topic-stat-practice', 'Тренировать →');
        button.type = 'button';
        button.setAttribute('aria-label', 'Тренировать тему ' + group.title);
        button.addEventListener('click', () => start(questions.filter(item => item.group === group.id), group.title, false, 'profile'));
        row.append(copy, button);
        section.append(row);
      }
      return section;
    }));
  }

  function getDueReviewQuestions() {
    return Object.entries(reviewSchedule)
      .filter(([id, record]) => questionById.has(id) && Number.isFinite(record?.dueAt) && record.dueAt <= Date.now())
      .sort((a, b) => a[1].dueAt - b[1].dueAt)
      .map(([id]) => questionById.get(id));
  }

  function paintReviewQueue() {
    const due = getDueReviewQuestions();
    byId('reviewDueCount').textContent = due.length;
    byId('reviewDueBtn').disabled = due.length === 0;
    const future = Object.entries(reviewSchedule).filter(([id, record]) => questionById.has(id) && Number.isFinite(record?.dueAt) && record.dueAt > Date.now()).map(([, record]) => record);
    if (due.length) byId('reviewHint').textContent = due.length + ' заданий уже пора повторить.';
    else if (future.length) byId('reviewHint').textContent = 'Следующее повторение ' + relativeTime(Math.min(...future.map(record => record.dueAt))) + '.';
    else byId('reviewHint').textContent = 'После ошибки задание вернётся в повторение по расписанию.';
  }

  function relativeTime(timestamp) {
    const minutes = Math.max(1, Math.ceil((timestamp - Date.now()) / 60000));
    if (minutes < 60) return 'через ' + minutes + ' мин.';
    const hours = Math.ceil(minutes / 60);
    if (hours < 24) return 'через ' + hours + ' ч.';
    return 'через ' + Math.ceil(hours / 24) + ' дн.';
  }

  function updateResetDescription() {
    const resetAll = byId('resetAllRadio').checked;
    byId('resetDescription').textContent = resetAll
      ? 'Будут удалены вся статистика, история пробников, ошибки, расписание повторений, отложенные задания, избранное и список английских слов на повторение. Язык условий сохранится. Это действие нельзя отменить.'
      : 'Будут сброшены общая статистика, статистика по темам и точность тренажёра слов. История, ошибки, повторения, отложенные задания, избранное и очередь английских слов останутся. Это действие нельзя отменить.';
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
    stats.byTopic = {};
    save(statsKey, stats);
    wordStats = { technical: { seen: 0, correct: 0 }, general: { seen: 0, correct: 0 } };
    save(wordStatsKey, wordStats);

    if (resetAll) {
      mistakes.clear();
      deferred.clear();
      favorites.clear();
      formulaFavorites.clear();
      examHistory.splice(0);
      for (const id of Object.keys(reviewSchedule)) delete reviewSchedule[id];
      wordReview = {};
      save(mistakesKey, []);
      save(deferredKey, []);
      save(favoritesKey, []);
      save(formulaFavoritesKey, []);
      save(examHistoryKey, []);
      save(reviewKey, {});
      save(wordReviewKey, wordReview);
      paintDeferred();
    }

    paintStats();
    paintFavorites();
    paintHistory();
    paintWordHome();
    byId('resetStatus').textContent = resetAll ? 'Весь прогресс сброшен.' : 'Статистика сброшена. История, ошибки, повторения, отложенные задания, избранное и очередь английских слов сохранены.';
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

  function updateOfflineStatus() {
    const status = byId('offlineStatus');
    if (!navigator.onLine) {
      status.textContent = 'Нет сети. Открыта сохранённая версия приложения.';
      status.classList.add('is-offline');
    } else if ('serviceWorker' in navigator && (navigator.serviceWorker.controller || offlineCacheReady)) {
      status.textContent = 'Офлайн-режим готов: сайт сохранён на этом устройстве.';
      status.classList.remove('is-offline');
    } else {
      status.textContent = 'Подготавливаю офлайн-режим для этого устройства…';
      status.classList.remove('is-offline');
    }
  }

  function setupOfflineMode() {
    if (!('serviceWorker' in navigator)) {
      byId('offlineStatus').textContent = 'Этот браузер не поддерживает сохранение сайта для работы без сети.';
      return;
    }
    window.addEventListener('online', updateOfflineStatus);
    window.addEventListener('offline', updateOfflineStatus);
    navigator.serviceWorker.addEventListener('controllerchange', updateOfflineStatus);
    updateOfflineStatus();
    navigator.serviceWorker.register('./service-worker.js').then(() => navigator.serviceWorker.ready).then(() => {
      offlineCacheReady = true;
      updateOfflineStatus();
    }).catch(() => {
      byId('offlineStatus').textContent = 'Не удалось подготовить офлайн-режим. Открой сайт снова при подключении к интернету.';
    });
  }

  byId('homeBtn').addEventListener('click', home);
  byId('backBtn').addEventListener('click', returnToOrigin);
  byId('resultHome').addEventListener('click', home);
  byId('randomBtn').addEventListener('click', () => start(questions, 'Случайная практика', false, 'home'));
  byId('mockBtn').addEventListener('click', () => start(questions, 'Пробный экзамен', true));
  byId('customBtn').addEventListener('click', () => byId('customPracticeDialog').showModal());
  byId('selectAllTopics').addEventListener('click', () => {
    document.querySelectorAll('input[name="customTopic"]').forEach(input => { input.checked = true; });
    updateCustomAvailable();
  });
  byId('clearTopics').addEventListener('click', () => {
    document.querySelectorAll('input[name="customTopic"]').forEach(input => { input.checked = false; });
    updateCustomAvailable();
  });
  byId('customDifficulty').addEventListener('change', updateCustomAvailable);
  byId('startCustomBtn').addEventListener('click', startCustomPractice);
  byId('examStartBtn').addEventListener('click', () => start(questions, 'Пробный экзамен', true, 'exams'));
  byId('nextBtn').addEventListener('click', next);
  byId('skipBtn').addEventListener('click', skipQuestion);
  byId('translateBtn').addEventListener('click', () => {
    promptLanguage = promptLanguage === 'en' ? 'ru' : 'en';
    save(languageKey, promptLanguage);
    updatePromptText();
  });
  byId('wrongBtn').addEventListener('click', showMistakes);
  byId('reviewDueBtn').addEventListener('click', () => {
    const due = getDueReviewQuestions();
    if (due.length) start(due, 'Умное повторение', false, 'profile');
  });
  byId('favoritesBtn').addEventListener('click', openFavorites);
  byId('practiceFavorites').addEventListener('click', () => {
    byId('favoritesDialog').close();
    start(Array.from(favorites, id => questionById.get(id)).filter(Boolean), 'Избранные задания', false, 'profile');
  });
  byId('referenceBtn').addEventListener('click', openReference);
  byId('referenceSearch').addEventListener('input', renderReference);
  byId('historyBtn').addEventListener('click', openHistory);
  byId('homeProgressBtn').addEventListener('click', () => showTab('profile', true));
  byId('technicalWordsBtn').addEventListener('click', () => startWordSession('technical'));
  byId('generalWordsBtn').addEventListener('click', () => startWordSession('general'));
  byId('wordBackBtn').addEventListener('click', closeWordTrainer);
  byId('wordCheckBtn').addEventListener('click', checkWordAnswer);
  byId('wordAnswerInput').addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      checkWordAnswer();
    }
  });
  byId('wordUnknownBtn').addEventListener('click', () => judgeWord(false));
  byId('wordKnowBtn').addEventListener('click', () => judgeWord(true));
  byId('wordNextBtn').addEventListener('click', () => {
    if (!wordSession) return;
    wordSession.index++;
    showWordCard();
  });
  byId('wordResultReviewBtn').addEventListener('click', () => {
    if (!wordSession) return;
    const deck = wordSession.deck;
    const missedIds = wordSession.missedIds.slice();
    startWordSession(deck, missedIds);
  });
  byId('wordNewSessionBtn').addEventListener('click', () => {
    if (wordSession) startWordSession(wordSession.deck);
  });
  byId('wordResultHomeBtn').addEventListener('click', closeWordTrainer);
  byId('wordFace').addEventListener('pointerdown', event => {
    if (!wordSession || wordSession.judged || event.target.closest('button, input, label')) return;
    wordSwipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    try { byId('wordFace').setPointerCapture(event.pointerId); } catch { /* The browser may already have released this pointer. */ }
  });
  byId('wordFace').addEventListener('pointermove', event => {
    if (!wordSwipe || wordSwipe.id !== event.pointerId) return;
    const dx = event.clientX - wordSwipe.x;
    const dy = event.clientY - wordSwipe.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 12) {
      byId('wordFace').classList.toggle('is-dragging-left', dx < 0);
      byId('wordFace').classList.toggle('is-dragging-right', dx > 0);
      byId('wordFace').style.transform = `translateX(${Math.max(-90, Math.min(90, dx))}px) rotate(${Math.max(-5, Math.min(5, dx / 20))}deg)`;
    }
  });
  byId('wordFace').addEventListener('pointerup', event => {
    if (!wordSwipe || wordSwipe.id !== event.pointerId) return;
    const dx = event.clientX - wordSwipe.x;
    const dy = event.clientY - wordSwipe.y;
    wordSwipe = null;
    const face = byId('wordFace');
    if (Math.abs(dx) >= 80 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      face.style.transition = 'transform 180ms ease';
      face.style.transform = `translateX(${dx < 0 ? '-110%' : '110%'}) rotate(${dx < 0 ? '-8deg' : '8deg'})`;
      judgeWord(dx > 0);
      window.setTimeout(() => {
        face.style.transform = '';
        face.classList.remove('is-dragging-left', 'is-dragging-right');
        window.setTimeout(() => { face.style.transition = ''; }, 200);
      }, 180);
    } else {
      face.style.transform = '';
      face.classList.remove('is-dragging-left', 'is-dragging-right');
    }
  });
  byId('wordFace').addEventListener('pointercancel', () => {
    wordSwipe = null;
    byId('wordFace').style.transform = '';
    byId('wordFace').classList.remove('is-dragging-left', 'is-dragging-right');
  });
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
  byId('favoriteQuestionBtn').addEventListener('click', () => {
    if (active) toggleQuestionFavorite(active.deck[active.index].id);
  });
  byId('practiceDeferred').addEventListener('click', () => {
    byId('deferredDialog').close();
    start(getDeferredQuestions(), 'Отложенные задания');
  });
  byId('resultDeferred').addEventListener('click', () => start(getDeferredQuestions(), 'Отложенные задания', false, lastOriginTab));
  document.addEventListener('visibilitychange', updateClocks);

  renderTopics();
  renderCustomTopics();
  paintStats();
  paintDeferred();
  paintFavorites();
  paintHistory();
  paintWordHome();
  drawHeroGraph();
  setupOfflineMode();
})();
