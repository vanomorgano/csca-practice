'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const appSource = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const htmlSource = fs.readFileSync(require.resolve('../index.html'), 'utf8');

const context = { window: {} };
for (const filename of ['session-questions.js', 'questions.js', 'past-papers.js']) {
  vm.runInNewContext(fs.readFileSync(require.resolve('../' + filename), 'utf8'), context);
}
const { sessions, questionUrl, prototypeDeck, duplicates, excluded } = context.window.CSCAPastPapers;
const topicIds = new Set(context.window.CSCA.modules.flatMap(module => module.groups.map(topic => topic.id)));

test('each archived number appears once under an existing topic and opens the right source page', () => {
  const seen = new Set();
  for (const session of sessions) {
    for (const [topic, numbers] of Object.entries(session.topics)) {
      assert.ok(topicIds.has(topic), topic);
      for (const number of numbers) {
        assert.ok(Number.isInteger(number) && number >= 1 && number <= 48);
        const key = session.id + ':' + number;
        assert.ok(!seen.has(key), key);
        assert.ok(!Object.hasOwn(excluded, key) && !Object.hasOwn(duplicates, key), key);
        seen.add(key);
        const url = new URL(questionUrl(session.id, number));
        if (session.id === 'nov-2026') {
          assert.equal(url.host, 'birdtoldmeso.com');
          assert.equal(url.hash, '#mathematics-november-2026-q' + number);
        } else {
          assert.equal(url.host, 'cscamathexam.com');
          assert.equal(url.pathname, '/exam-' + session.id + '-p' + Math.ceil(number / 6) + '.html');
          assert.equal(decodeURIComponent(url.hash), '#:~:text=Question #' + number);
        }
      }
    }
  }
  for (const canonical of Object.values(duplicates)) assert.ok(seen.has(canonical), canonical);
  assert.equal(seen.size, 217);
});

test('all inspected source numbers have an explicit outcome', () => {
  for (const session of sessions) {
    const included = new Set(Object.values(session.topics).flat());
    const sourceNumbers = session.id === 'nov-2026' ? [5, 8, 13] : Array.from({ length: 48 }, (_, i) => i + 1);
    for (const number of sourceNumbers) {
      const key = session.id + ':' + number;
      const outcomes = [included.has(number), Object.hasOwn(duplicates, key), Object.hasOwn(excluded, key)];
      assert.equal(outcomes.filter(Boolean).length, 1, key);
    }
  }
});

test('every archived position opens a distinct verified question from the same topic', () => {
  const allQuestions = context.window.CSCA.questions;
  const allIds = new Set(allQuestions.map(question => question.id));
  let total = 0;
  for (const topic of topicIds) {
    const expected = sessions.reduce((sum, session) => sum + (session.topics[topic] || []).length, 0);
    if (!expected) continue;
    const deck = prototypeDeck(allQuestions, topic);
    assert.equal(deck.length, expected, topic);
    assert.equal(new Set(deck.map(question => question.id)).size, expected, topic);
    for (const question of deck) {
      assert.equal(question.group, topic);
      assert.ok(allIds.has(question.id));
      assert.equal(question.options.length, 4);
      assert.ok(question.options.includes(question.answer));
      assert.ok(question.solution.length >= 2);
    }
    total += deck.length;
  }
  assert.equal(total, 217);
});

test('the archive is grouped by topic without visible numbered links or the provenance banner', () => {
  assert.doesNotMatch(htmlSource, /id="pastPaperSession"/);
  assert.doesNotMatch(appSource, /происхождение варианта не подтверждено организатором/);
  assert.doesNotMatch(appSource, /item \? 'Источник ↗' : '№ ' \+ number/);
  assert.doesNotMatch(appSource, /Решить № /);
  assert.match(appSource, /past-paper-topic/);
  assert.match(appSource, /past-paper-source-links/);
});
