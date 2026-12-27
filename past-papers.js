(() => {
  'use strict';
  // Bibliographic metadata locates source material while the archive presents it by topic.
  const sessions = [
    { id: 'dec-2025', title: 'Декабрь 2025', topics: {
      'sets': [1, 2],
      'inequalities': [3, 12],
      'elementary-functions': [4, 8, 9, 10, 15, 20, 24, 26, 30, 36, 42],
      'sequences': [5, 13, 17, 23, 41, 47],
      'analytic-geometry': [6, 11, 14, 18, 21, 25, 28, 29, 32, 33, 39, 43, 44],
      'trig': [16, 19, 22, 27, 31, 34, 35, 37, 40],
      'vectors': [45],
      'complex-numbers': [46],
      'probability': [48],
    } },
    { id: 'jan-2026', title: 'Январь 2026', topics: {
      'sets': [1, 2],
      'inequalities': [3, 12, 22],
      'sequences': [4, 13, 16, 21, 40, 47],
      'elementary-functions': [5, 8, 9, 11, 23, 27, 29, 35, 41],
      'analytic-geometry': [6, 14, 17, 18, 19, 25, 26, 31, 32, 43],
      'trig': [7, 20, 24, 30, 34, 36, 37, 38, 39],
      'vectors': [44],
      'complex-numbers': [46],
      'probability': [48],
    } },
    { id: 'mar-2026', title: 'Март 2026', topics: {
      'sets': [1, 2],
      'inequalities': [3, 11, 23, 42],
      'elementary-functions': [4, 7, 8, 25, 29, 36],
      'analytic-geometry': [5, 13, 17, 18, 20, 24, 27, 28, 32, 33, 43],
      'trig': [6, 9, 14, 21, 26, 31, 35, 38, 39, 40],
      'sequences': [12, 15, 22, 41, 47],
      'vectors': [44],
      'complex-numbers': [46],
      'probability': [48],
    } },
    { id: 'apr-2026', title: 'Апрель 2026', topics: {
      'sets': [1, 2],
      'inequalities': [4, 12, 24],
      'elementary-functions': [5, 8, 10, 11, 25, 30, 36, 42],
      'analytic-geometry': [6, 9, 14, 18, 19, 20, 23, 27, 28, 32, 33, 40, 43],
      'trig': [7, 16, 21, 26, 31, 35, 37, 38, 39],
      'sequences': [13, 15, 17, 22, 29, 41, 45, 47],
      'vectors': [44],
      'complex-numbers': [46],
      'probability': [48],
    } },
    { id: 'jun-2026', title: 'Июнь 2026', topics: {
      'sets': [1, 2],
      'elementary-functions': [4, 7, 8, 9, 23, 29, 35, 42],
      'analytic-geometry': [5, 13, 17, 18, 19, 26, 28, 32, 33, 43],
      'trig': [6, 14, 20, 25, 31, 34, 36, 37, 39],
      'inequalities': [10, 22],
      'sequences': [12, 16, 21, 41, 47],
      'vectors': [44],
      'complex-numbers': [46],
      'probability': [48],
    } },
    { id: 'nov-2026', title: 'Ноябрь 2026', topics: {
      'analytic-geometry': [5, 13],
      'elementary-functions': [8],
    } },
  ];
  const duplicates = {
    'apr-2026:3': 'dec-2025:11',
    'jan-2026:10': 'dec-2025:11',
    'mar-2026:16': 'dec-2025:11',
    'jun-2026:11': 'dec-2025:11',
    'jan-2026:28': 'dec-2025:18',
    'jan-2026:33': 'dec-2025:25',
    'mar-2026:30': 'dec-2025:25',
    'jan-2026:42': 'dec-2025:39',
    'mar-2026:37': 'dec-2025:39',
    'jan-2026:45': 'dec-2025:44',
    'mar-2026:45': 'dec-2025:44',
    'mar-2026:10': 'jan-2026:4',
    'mar-2026:19': 'jan-2026:27',
    'apr-2026:34': 'jan-2026:37',
    'mar-2026:34': 'jan-2026:37',
    'jun-2026:38': 'jan-2026:37',
    'jun-2026:15': 'apr-2026:9',
    'jun-2026:24': 'apr-2026:15',
    'jun-2026:27': 'apr-2026:23',
    'jun-2026:30': 'apr-2026:29',
    'jun-2026:40': 'apr-2026:40',
    'jun-2026:45': 'apr-2026:45',
  };
  const excluded = {
    'dec-2025:7': 'В англоязычном блоке отсутствует условие.',
    'dec-2025:38': 'В условии спрашивают о производных, в вариантах приведены тригонометрические тождества.',
    'jan-2026:15': 'Прямая через одну точку не определяет угол. В условии не сказано, что она проходит через начало координат.',
    'jun-2026:3': 'Две публикации июньской сессии приводят разные условия под этим номером.',
  };
  const novemberSource = 'https://birdtoldmeso.com/csca/past-papers/mathematics-november-2026';

  function questionUrl(sessionId, number) {
    if (sessionId === 'nov-2026') return novemberSource + '#mathematics-november-2026-q' + number;
    const page = Math.ceil(number / 6);
    return 'https://cscamathexam.com/exam-' + sessionId + '-p' + page + '.html#:~:text=' +
      encodeURIComponent('Question #' + number);
  }

  function prototypeDeck(questions, topicId) {
    const entries = sessions.flatMap(session => (session.topics[topicId] || []).map(number => ({ session, number })));
    const bySource = new Map(questions.filter(question => question.source).map(question =>
      [question.source.session + ':' + question.source.number, question]));
    const prototypes = questions.filter(question => question.group === topicId && !question.source)
      .sort((left, right) =>
        Number(left.id.split('-').pop()) - Number(right.id.split('-').pop()) ||
        left.lesson.localeCompare(right.lesson));
    let nextPrototype = 0;
    const deck = entries.map(({ session, number }) =>
      bySource.get(session.id + ':' + number) || prototypes[nextPrototype++]);
    if (deck.some(question => !question) || new Set(deck.map(question => question.id)).size !== entries.length) {
      throw new Error('Недостаточно уникальных проверенных прототипов для темы ' + topicId);
    }
    return deck;
  }

  window.CSCAPastPapers = { sessions, questionUrl, prototypeDeck, duplicates, excluded };
})();
