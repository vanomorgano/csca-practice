'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const sourcePath = path.join(__dirname, '..', 'questions.js');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(sourcePath, 'utf8'), context, { filename: sourcePath });
const { modules, questions, createBalancedMockDeck } = context.window.CSCA;

test('the bank has 890 generated tasks from 89 families', () => {
  assert.equal(questions.length, 890);
  assert.equal(new Set(questions.map(question => question.lesson)).size, 89);
});

test('every task has a unique ID and English prompt', () => {
  assert.equal(new Set(questions.map(question => question.id)).size, questions.length);
  assert.equal(new Set(questions.map(question => question.promptEn)).size, questions.length);
  for (const question of questions) {
    assert.ok(question.promptEn.trim(), `${question.id} has no English prompt`);
    assert.ok(question.promptRu.trim(), `${question.id} has no Russian prompt`);
  }
});

test('every task belongs to a known official module and visible topic', () => {
  for (const question of questions) {
    const module = modules.find(item => item.id === question.module);
    assert.ok(module, `${question.id} has unknown module ${question.module}`);
    assert.ok(module.groups.some(group => group.id === question.group), `${question.id} has unknown topic ${question.group}`);
  }
});

test('every task has four distinct choices and exactly one correct answer', () => {
  for (const question of questions) {
    assert.equal(question.options.length, 4, `${question.id} must have four choices`);
    assert.equal(new Set(question.options).size, 4, `${question.id} has duplicate choices: ${question.options.join(' | ')}`);
    assert.equal(question.options.filter(option => option === question.answer).length, 1, `${question.id} does not have exactly one correct choice`);
  }
});

test('every task contains stepwise solution text', () => {
  for (const question of questions) {
    assert.ok(Array.isArray(question.solution) && question.solution.length >= 2, `${question.id} has no stepwise solution`);
    assert.ok(question.solution.every(step => typeof step === 'string' && step.trim()), `${question.id} has an empty solution step`);
    assert.ok(Array.isArray(question.theory) && question.theory.length >= 2, `${question.id} has no topic algorithm`);
  }
});

test('difficulty describes the method shared by a family rather than the variant number', () => {
  const difficultyByFamily = new Map();
  for (const question of questions) {
    assert.ok(['easy', 'medium', 'hard'].includes(question.difficulty), question.id);
    if (difficultyByFamily.has(question.lesson)) {
      assert.equal(question.difficulty, difficultyByFamily.get(question.lesson), question.id);
    }
    difficultyByFamily.set(question.lesson, question.difficulty);
  }
  assert.equal(difficultyByFamily.get('Медиана набора данных'), 'easy');
  assert.equal(difficultyByFamily.get('Рациональное неравенство'), 'hard');
});

test('every new family covers one visible topic in the official syllabus modules', () => {
  const additions = questions.filter(question => question.id.startsWith('additional-'));
  assert.equal(additions.length, 140);
  assert.equal(new Set(additions.map(question => question.lesson)).size, 14);
  assert.equal(new Set(additions.map(question => question.group)).size, 13);
});

test('derivative questions accept symbolic function answers, not only numbers', () => {
  const derivativeQuestions = questions.filter(question => question.lesson === 'Производная степенной функции как функция');
  assert.equal(derivativeQuestions.length, 10);
  for (const question of derivativeQuestions) {
    assert.match(question.answer, /x\^\(/, `${question.id} should store a function expression as the answer`);
    assert.ok(question.options.every(option => typeof option === 'string'), `${question.id} options should be expressions`);
  }
  assert.ok(derivativeQuestions.some(question => question.prompt.includes('x^(4/5)') && question.answer === '(4/5) · x^(−1/5)'), 'the x^(4/5) example should differentiate to (4/5) · x^(−1/5)');
});

test('a practice mock has 48 unique questions with the documented app-created module balance', () => {
  let state = 17;
  const random = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  const deck = createBalancedMockDeck(random);
  assert.equal(deck.length, 48);
  assert.equal(new Set(deck.map(question => question.id)).size, 48);

  for (const module of modules) {
    const moduleQuestions = deck.filter(question => question.module === module.id);
    assert.equal(moduleQuestions.length, 12, `${module.id} should contribute 12 questions`);
    const base = Math.floor(12 / module.groups.length);
    const max = Math.ceil(12 / module.groups.length);
    for (const group of module.groups) {
      const count = moduleQuestions.filter(question => question.group === group.id).length;
      assert.ok(count === base || count === max, `${group.title} has an unexpected quota of ${count}`);
    }
  }

  assert.deepEqual(new Set(deck.map(question => question.difficulty)), new Set(['easy', 'medium', 'hard']));
});

test('every generated answer in the new families matches an independent calculation', () => {
  const additions = questions.filter(question => question.id.startsWith('additional-'));
  const num = value => String(value).replace('-', '−');
  const gcd = (a, b) => b === 0 ? Math.abs(a) : gcd(b, a % b);
  const frac = (a, b) => {
    const divisor = gcd(a, b);
    const top = a / divisor;
    const bottom = b / divisor;
    return bottom === 1 ? num(top) : `${num(top)}/${bottom}`;
  };
  const expected = new Map([
    ['Количество элементов объединения', v => num((v + 3) + (v + 5) - (v + 1))],
    ['Минимальное целое решение показательного неравенства', v => num(v + 2)],
    ['Составная функция по формулам', v => num((2 * 3 - 1) + v)],
    ['Производная многочлена в точке', v => num(3 * 2 ** 2 - 3 * v)],
    ['Производная степенной функции как функция', v => {
      const powers = [[2, 3], [3, 5], [4, 5], [2, 5], [3, 7], [4, 7], [5, 7], [2, 9], [4, 9], [5, 9]];
      const [numerator, denominator] = powers[v - 1];
      return `(${frac(numerator, denominator)}) · x^(${frac(numerator - denominator, denominator)})`;
    }],
    ['Тригонометрическое тождество с дополнительным углом', v => frac(v, 13)],
    ['Пятый член арифметической прогрессии', v => num(v + (5 - 1) * 3)],
    ['Расстояние от точки до плоскости yz', v => num(Math.abs(v))],
    ['Действительная часть сопряжённого числа', v => num(v)],
    ['Длина вектора по координатам', v => v === 1 ? '√10' : `${v}√10`],
    ['Объём цилиндра', v => `${4 * (v + 1)}π`],
    ['Уравнение окружности по центру и радиусу', v => `(x − ${v})² + (y − 2)² = 9`],
    ['Больший корень квадратного уравнения', v => num(v + 1)],
    ['Медиана набора данных', v => num(v + 5)]
  ]);

  for (const question of additions) {
    const variant = Number(question.id.split('-').at(-1));
    const calculate = expected.get(question.lesson);
    assert.ok(calculate, `${question.lesson} has no independent answer rule`);
    const answer = calculate(variant);
    assert.equal(question.answer, answer, `${question.id} has the wrong answer`);
    assert.equal(question.solution.length, 3, `${question.id} should have three solution steps`);
    assert.ok(question.solution.at(-1).includes(answer), `${question.id} solution does not end with its answer`);
  }
});
