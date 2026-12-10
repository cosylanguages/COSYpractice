#!/usr/bin/env node
/**
 * Audit daily follow-up uniqueness.
 *
 * The target is one authored set per card: no individual question may repeat
 * anywhere in a language, and no question may come from the shared template
 * bank. This script reports the gap and only fails with --strict, so it can be
 * used during the content rewrite before it becomes a CI gate.
 *
 *   node scripts/audit-followup-quality.js
 *   node scripts/audit-followup-quality.js --strict
 *   node scripts/audit-followup-quality.js --strict --lang=en
 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', 'data', 'daily');
const allLanguages = ['en', 'fr', 'it', 'ru', 'el', 'de', 'es', 'pt', 'hy', 'ka', 'tt', 'ba', 'cv', 'br'];
const langIndex = process.argv.findIndex((arg) => arg === '--lang' || arg.startsWith('--lang='));
const requested = langIndex === -1
  ? null
  : (process.argv[langIndex].includes('=')
    ? process.argv[langIndex].split('=')[1]
    : process.argv[langIndex + 1]);
const languages = requested ? requested.split(',').filter(Boolean) : allLanguages;
const unknown = languages.filter((lang) => !allLanguages.includes(lang));
if (unknown.length) {
  console.error(`Unknown language code(s): ${unknown.join(', ')}`);
  process.exit(2);
}
const strict = process.argv.includes('--strict');
const norm = (text) => String(text).trim().replace(/\s+/g, ' ').toLowerCase();

function bankQuestions() {
  const file = path.join(root, '_question-bank.json');
  const bank = JSON.parse(fs.readFileSync(file, 'utf8'));
  const questions = new Set();
  for (const language of Object.values(bank)) {
    for (const category of Object.values(language.speaking || {})) {
      for (const tier of Object.values(category)) {
        for (const question of tier) questions.add(norm(question));
      }
    }
    for (const tier of Object.values(language.writing || {})) {
      for (const question of tier) questions.add(norm(question));
    }
  }
  return questions;
}

const bank = bankQuestions();
let totalCards = 0;
let totalQuestions = 0;
let totalRepeated = 0;
let totalBank = 0;
const failures = [];

for (const lang of languages) {
  const cards = [];
  for (const kind of ['speaking', 'writing']) {
    const file = path.join(root, lang, `${kind}.json`);
    for (const card of JSON.parse(fs.readFileSync(file, 'utf8'))) {
      if (card.curated) cards.push({ ...card, kind });
    }
  }
  const counts = new Map();
  for (const card of cards) {
    const questions = Array.isArray(card.follow_ups) ? card.follow_ups : [];
    if (questions.length !== 3) {
      failures.push(`${card.id}: has ${questions.length} follow-ups, expected 3`);
    }
    for (const question of questions) {
      const key = norm(question);
      if (!counts.has(key)) counts.set(key, []);
      counts.get(key).push(card.id);
      if (bank.has(key)) {
        totalBank += 1;
        failures.push(`${card.id}: copies a question-bank template: ${question}`);
      }
    }
  }
  const repeated = [...counts.values()].filter((ids) => ids.length > 1);
  const repeatedQuestions = repeated.reduce((sum, ids) => sum + ids.length, 0);
  const max = repeated.reduce((top, ids) => Math.max(top, ids.length), 0);
  totalCards += cards.length;
  totalQuestions += [...counts.values()].reduce((sum, ids) => sum + ids.length, 0);
  totalRepeated += repeatedQuestions;
  console.log(
    `${lang}: ${cards.length} cards, ${counts.size} unique questions, ` +
    `${repeatedQuestions} in duplicate groups, max repeat ${max}, ` +
    `${[...counts.keys()].filter((q) => bank.has(q)).length} bank templates`
  );
}

console.log(
  `\nTotals: ${totalCards} cards, ${totalQuestions} questions, ` +
  `${totalRepeated} in duplicate groups, ${totalBank} bank-template uses`
);

if (strict && failures.length) {
  for (const failure of failures.slice(0, 50)) console.error(`ERROR ${failure}`);
  if (failures.length > 50) console.error(`... ${failures.length - 50} more`);
  process.exit(1);
}
