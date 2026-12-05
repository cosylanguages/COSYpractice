#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const dataCode = fs.readFileSync(path.join(root, 'data', 'greek_b1_lesson_exercises.js'), 'utf8');
const practiceCode = fs.readFileSync(path.join(root, 'types', 'vocabulary', 'vocabulary.js'), 'utf8');

let poolCalls = 0;
const window = {
  COSY_GREEK_B1_LESSON_SETS: null,
  gameUtils: {
    getVocabPool: () => {
      poolCalls += 1;
      return [{ word: 'θέση', form: 'noun', level: 'b1', theme: 'work', definitions: [{ text: 'position' }] }];
    },
    filterVocabulary: () => []
  },
  phrasesData: {},
  morphologyData: {},
  cosyPracticeEngine: {
    startSession(lang, cat, level, theme, isChallenge, questions) {
      window.captured = { lang, cat, level, theme, questions };
    }
  }
};
const sandbox = {
  window,
  document: { getElementById: () => null },
  console,
  setTimeout,
  clearTimeout
};
vm.runInNewContext(dataCode, sandbox, { filename: 'data/greek_b1_lesson_exercises.js' });
vm.runInNewContext(practiceCode, sandbox, { filename: 'types/vocabulary/vocabulary.js' });

const lessons = window.COSY_GREEK_B1_LESSONS;
assert.strictEqual(lessons.length, 65);

window.beginSession('el', 'Grammar', 'b1', lessons[0].id);
assert.ok(window.captured, 'the session should start');
assert.strictEqual(window.captured.lang, 'el');
assert.strictEqual(window.captured.cat, 'Grammar');
assert.strictEqual(window.captured.level, 'b1');
assert.strictEqual(window.captured.theme, lessons[0].id);
assert.strictEqual(window.captured.questions.length, 4, 'a lesson set must yield four questions');
assert.ok(window.captured.questions.every(question => question.theme === lessons[0].id));

window.beginSession('el', 'Grammar', 'b1', 'all');
assert.strictEqual(window.captured.questions.length, 10, 'an all-lessons session samples ten questions');
assert.strictEqual(poolCalls, 0, 'Greek lesson sets must bypass the vocabulary pool');

console.log('Greek B1 practice integration OK: lesson sets and all-lessons sampling.');
