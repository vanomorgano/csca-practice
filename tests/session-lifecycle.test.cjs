'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function section(first, next) {
  const start = source.indexOf('  function ' + first + '(');
  const end = source.indexOf('  function ' + next + '(', start + 1);
  assert.ok(start >= 0 && end > start, first + ' section missing');
  return source.slice(start, end);
}
const code = [
  section('practiceSessionKey', 'presentActiveSession'),
  section('readSavedSession', 'paintResumeSession'),
  section('saveActiveSession', 'recordDailyAnswer'),
  section('getExamPace', 'paintExamPace'),
  section('examComparisonStats', 'paintExamComparison'),
  section('updateClocks', 'stopClock')
].join('\n');

function harness() {
  let now = 1000000;
  const store = new Map();
  const questions = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const context = {
    localDay: () => '2026-12-25', Date: class extends Date { static now() { return now; } },
    Math, JSON, Number, Boolean, Array, Object, Set, Map,
    active: null, currentTab: 'home', lastOriginTab: 'home', examSize: 48, examDuration: 3600000,
    sessionKey: 'active', sessionsByModeKey: 'modes', dailyPlanKey: 'daily', questionDuration: 75000,
    questionById: new Map(questions.map(q => [q.id, q])),
    modules: [{ id: 'functions' }, { id: 'geometry' }],
    window: { CSCADailyPlan: require('../daily-plan.js'), CSCA: { createBalancedMockDeck: () => questions.slice() } },
    load: key => store.has(key) ? JSON.parse(store.get(key)) : null,
    save: (key, value) => store.set(key, JSON.stringify(value)),
    nonNegativeInt: x => Number.isSafeInteger(x) && x >= 0 ? x : 0,
    shuffle: x => x.slice(), unlockCardScroll: () => {}, stopClock: () => {},
    paintResumeSession: () => {}, paintClock: () => {}, paintExamPace: () => {}, clockLabel: String, byId: () => ({ textContent: '' }),
    finish: timeUp => { context.finished = timeUp; context.active = null; },
    presentActiveSession: restore => {
      context.resumeQuestionClock();
      if (!restore) {
        context.active.questionStartedAt = now;
        context.active.questionDeadline = now + (context.active.timed ? context.active.durationMs / context.active.deck.length : 75000);
      }
      context.updateClocks();
      context.saveActiveSession();
    }
  };
  vm.createContext(context);
  vm.runInContext(code, context);
  return { c: context, questions, advance: ms => { now += ms; }, now: () => now };
}

test('темп сравнивает остаток времени с числом ещё не пройденных вопросов', () => {
  const { c } = harness();
  assert.equal(c.getExamPace(3600000, 3600000, 48, 0, 0).state, 'on-track');
  assert.equal(c.getExamPace(3600000, 3500000, 48, 0, 0).state, 'behind');
  const ahead = c.getExamPace(3600000, 3300000, 48, 5, 1);
  assert.equal(ahead.state, 'ahead');
  assert.equal(ahead.remaining, 42);
  assert.equal(ahead.secondsEach, 78);
  assert.equal(c.getExamPace(3600000, 100000, 48, 45, 3).state, 'complete');
});

test('сравнение включает прежние пробники и исключает обычные тренировки с таймером', () => {
  const { c } = harness();
  const old = { startedAt: 1, label: 'Пробный экзамен · 48 вопросов' };
  const recent = { startedAt: 2, examMode: true };
  const custom = { startedAt: 3, label: 'Своя тренировка', examMode: false };
  assert.deepEqual(Array.from(c.comparisonExams([old, custom, recent])), [recent, old]);
});

test('сравнение учитывает пропуски в результате и измеряет время по ответам', () => {
  const { c } = harness();
  c.questionById.set('a', { module: 'functions', group: 'calculus' });
  c.questionById.set('b', { module: 'functions', group: 'calculus' });
  c.questionById.set('c', { module: 'geometry', group: 'vectors' });
  const summary = c.examComparisonStats({ answers: [
    { id: 'a', status: 'correct', elapsedMs: 20000 },
    { id: 'b', status: 'wrong', elapsedMs: 40000 },
    { id: 'c', status: 'skipped', elapsedMs: 10000 },
    { id: 'old-id', status: 'unanswered', elapsedMs: 0 }
  ] });
  const overall = summary.overall;
  assert.deepEqual([overall.correct, overall.total, overall.count, overall.totalMs], [1, 4, 2, 60000]);
  assert.equal(summary.sections.get('geometry').total, 1);
  assert.equal(summary.errorsByTopic.get('calculus'), 1);
});

test('обычная практика сохраняет остаток при выходе и возврате', () => {
  const { c, questions, advance, now } = harness();
  c.start(questions, 'Случайная практика');
  advance(10000);
  c.pauseQuestionClock();
  c.saveActiveSession();
  advance(120000);
  c.active = null;
  c.start(questions, 'Случайная практика');
  assert.equal(c.active.questionDeadline - now(), 65000);
  assert.equal(c.active.questionStartedAt, now() - 10000);
});

test('пробник продолжает отсчёт после выхода и истекает в фоне', () => {
  const { c, questions, advance, now } = harness();
  c.start(questions, 'Пробник', true, 'home', { balancedModules: true });
  const deadline = c.active.examDeadline;
  advance(10000);
  c.pauseQuestionClock();
  c.saveActiveSession();
  c.active = null;
  advance(3600000);
  c.start(questions, 'Пробник', true, 'home', { balancedModules: true });
  assert.equal(c.finished, true);
  assert.ok(deadline < now());
});

test('явная пауза сдвигает дедлайн пробника ровно на время паузы', () => {
  const { c, questions, advance } = harness();
  c.start(questions, 'Пробник', true, 'home', { balancedModules: true });
  const deadline = c.active.examDeadline;
  advance(5000);
  c.pauseQuestionClock(true);
  c.saveActiveSession();
  advance(45000);
  c.updateClocks();
  assert.ok(c.active);
  c.active = null;
  c.resumeSavedSession();
  assert.equal(c.active.examDeadline, deadline + 45000);
  assert.equal(c.active.pausedMs, 45000);
});

test('пауза ограниченной своей тренировки сохраняет общий таймер', () => {
  const { c, questions, advance, now } = harness();
  c.start(questions, 'Своя', true, 'home', { durationMinutes: 5 });
  advance(30000);
  c.pauseQuestionClock();
  c.saveActiveSession();
  advance(90000);
  c.active = null;
  c.start(questions, 'Своя', true, 'home', { durationMinutes: 5 });
  assert.equal(c.active.examDeadline - now(), 270000);
});

test('разные режимы сохраняются независимо и удаление не восстанавливает сессию', () => {
  const { c, questions, advance } = harness();
  c.start(questions, 'Первый');
  c.pauseQuestionClock(); c.saveActiveSession(); c.active = null;
  advance(1000);
  c.start(questions, 'Второй');
  c.pauseQuestionClock(); c.saveActiveSession(); c.active = null;
  assert.equal(c.savedPracticeSessions().length, 2);
  const first = c.savedPracticeSessions().find(s => s.label === 'Первый');
  c.discardSavedPractice(first);
  assert.equal(c.savedPracticeSessions().length, 1);
  c.start(questions, 'Первый');
  assert.equal(c.active.label, 'Первый');
  assert.equal(c.active.pausedMs, undefined);
});

test('дневное повторение восстанавливается после изменения списка', () => {
  const { c, questions } = harness();
  c.save('daily', { date:'2026-12-25', plan:{ reviewIds:['a','b','c'] }, completed:[] });
  c.start(questions, 'Повторение', false, 'home', { dailyPlanTaskId: 'review' });
  c.pauseQuestionClock(); c.saveActiveSession(); c.active = null;
  c.start(questions.slice(1), 'Повторение', false, 'home', { dailyPlanTaskId: 'review' });
  assert.equal(c.active.deck.length, 3);
});

test('старая дневная сессия восстанавливается только для своей темы', () => {
  const { c, questions } = harness();
  c.save('daily', { date:'2026-12-25', plan:{ reviewIds:['a','b','c'] }, completed:[] });
  c.start(questions, 'Повторение', false, 'home', { dailyPlanTaskId:'review' });
  c.saveActiveSession();
  const old=c.load('active');
  old.modeKey=JSON.stringify(['daily','2026-12-25','review']);
  delete old.dailyPlanTaskKey;
  c.save('modes',{[old.modeKey]:old});
  c.save('active',null); c.active=null;
  c.start(questions.slice(1), 'Повторение', false, 'home', { dailyPlanTaskId:'review' });
  assert.equal(c.active.deck.length,3);
  c.active=null;
  c.save('daily', { date:'2026-12-25', plan:{ reviewIds:['b','c'] }, completed:[] });
  c.start(questions.slice(1), 'Повторение', false, 'home', { dailyPlanTaskId:'review' });
  assert.equal(c.active.deck.length,2);
});

test('повреждённые сохранения не загружаются', () => {
  const { c } = harness();
  assert.equal(c.readSavedSession({ deck: ['missing'], index: 0 }), null);
  assert.equal(c.readSavedSession({ deck: ['a'], index: 4 }), null);
  assert.equal(c.readSavedSession({ deck: [], index: 0 }), null);
});

test('старое автоматическое сохранение не продлевает пробник', () => {
  const { c, questions, advance } = harness();
  c.start(questions, 'Пробник', true, 'home', { balancedModules: true });
  const deadline = c.active.examDeadline;
  c.active.questionPausedAt = 1000000;
  c.saveActiveSession();
  c.active = null;
  advance(120000);
  c.resumeSavedSession();
  assert.equal(c.active.examDeadline, deadline);
  assert.equal(c.active.questionPausedAt, null);
});

test('пробник заканчивается точно на границе срока', () => {
  const { c, questions, advance } = harness();
  c.start(questions, 'Пробник', true, 'home', { balancedModules: true });
  advance(3599999);
  c.updateClocks();
  assert.ok(c.active);
  advance(1);
  c.updateClocks();
  assert.equal(c.finished, true);
});
