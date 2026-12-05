#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const code = fs.readFileSync(path.join(__dirname, '..', 'data', 'greek_b1_lesson_exercises.js'), 'utf8');
const window = {};
vm.runInNewContext(code, { window, console }, { filename: 'data/greek_b1_lesson_exercises.js' });

const lessons = window.COSY_GREEK_B1_LESSONS;
const sets = window.COSY_GREEK_B1_LESSON_SETS;

assert.ok(Array.isArray(lessons), 'COSY_GREEK_B1_LESSONS must be an array');
assert.strictEqual(lessons.length, 65, 'Greek B1 must expose 65 lesson sets');
assert.strictEqual(Object.keys(sets).length, 65, 'every lesson must be addressable by id');

const ids = new Set();
const units = new Map();
const grammarTopics = new Set();
let questionCount = 0;
const allQuestions = new Set();

for (const lesson of lessons) {
  assert.ok(lesson.id && !ids.has(lesson.id), `duplicate or empty lesson id: ${lesson.id}`);
  ids.add(lesson.id);
  assert.strictEqual(sets[lesson.id], lesson, `set lookup mismatch for ${lesson.id}`);
  assert.ok(lesson.title, `${lesson.id}: missing title`);
  assert.ok(lesson.unit, `${lesson.id}: missing unit`);
  assert.ok(lesson.canDo, `${lesson.id}: missing canDo`);
  assert.ok(lesson.grammar, `${lesson.id}: missing grammar topic`);
  grammarTopics.add(lesson.grammar);
  assert.ok(
    /^https:\/\/cosylanguages\.github\.io\/COSYManuals\/manuals\/el\/grammar\/b1\/topics\/[^/]+\.html$/.test(lesson.grammarUrl),
    `${lesson.id}: invalid grammarUrl ${lesson.grammarUrl}`
  );

  units.set(lesson.unit, (units.get(lesson.unit) || 0) + 1);

  assert.strictEqual(lesson.questions.length, 4, `${lesson.id}: expected 4 questions`);
  const types = lesson.questions.map(question => question.type).sort();
  assert.strictEqual(types.join(','), 'mc,mc,mc,mc', `${lesson.id}: expected four multiple-choice questions`);
  assert.strictEqual(lesson.questions.filter(question => question.q.startsWith('Τι σημαίνει «')).length, 3,
    `${lesson.id}: expected three vocabulary questions`);

  const seen = new Set();
  for (const question of lesson.questions) {
    questionCount += 1;
    assert.strictEqual(question.level, 'b1', `${lesson.id}: question level must be b1`);
    assert.strictEqual(question.theme, lesson.id, `${lesson.id}: question theme must match the lesson`);
    assert.ok(question.q, `${lesson.id}: question text is empty`);
    assert.ok(Array.isArray(question.opts) && question.opts.length >= 3, `${lesson.id}: question needs four options`);
    assert.ok(Number.isInteger(question.ans) && question.ans >= 0 && question.ans < question.opts.length,
      `${lesson.id}: answer index out of range`);
    assert.ok(question.opts[question.ans], `${lesson.id}: correct option is empty`);
    assert.strictEqual(new Set(question.opts.map(option => String(option).toLowerCase())).size,
      question.opts.length, `${lesson.id}: duplicate options`);
    assert.ok(question.ruleHint, `${lesson.id}: missing rule hint`);
    assert.ok(Array.isArray(question.practice_links) && question.practice_links.length > 0,
      `${lesson.id}: missing practice link`);
    assert.ok(question.practice_links.every(link => link === lesson.grammarUrl),
      `${lesson.id}: practice link must point at the lesson grammar page`);
    const key = `${question.q}|${question.opts.join('|')}`;
    assert.ok(!seen.has(key), `${lesson.id}: duplicate question`);
    seen.add(key);
    assert.ok(!allQuestions.has(question.q), `${lesson.id}: question prompt repeats another lesson: ${question.q}`);
    allQuestions.add(question.q);
  }
}

assert.strictEqual(units.size, 13, 'Greek B1 must cover 13 units');
for (const [unit, count] of units) {
  assert.strictEqual(count, 5, `${unit}: expected 5 lessons, got ${count}`);
}
assert.ok(grammarTopics.size >= 20, 'the sets must span the B1 grammar topics');
assert.strictEqual(questionCount, 260, 'Greek B1 must expose 260 questions');

console.log(`Greek B1 exercises OK: ${lessons.length} lessons, ${questionCount} questions, ` +
  `${units.size} units, ${grammarTopics.size} grammar topics.`);
