#!/usr/bin/env node
'use strict';

// Card model, answer checking and the spaced-repetition scheduler of the study engine.
const assert = require('assert');
const cards = require('../_engine/study/cards.js');
const sched = require('../_engine/study/scheduler.js');

let n = 0;
function test(name, fn) { fn(); n += 1; console.log('ok  ' + name); }

/* ── cards: randomness ─────────────────────────────────────────── */

test('shuffle keeps every item and does not mutate the input', () => {
  const src = [1, 2, 3, 4, 5, 6, 7, 8];
  const out = cards.shuffle(src, cards.seeded(7));
  assert.deepStrictEqual(src, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepStrictEqual(out.slice().sort(), src);
});

test('seeded generator is deterministic', () => {
  const a = cards.shuffle([1, 2, 3, 4, 5, 6], cards.seeded(42));
  const b = cards.shuffle([1, 2, 3, 4, 5, 6], cards.seeded(42));
  assert.deepStrictEqual(a, b);
});

/* ── cards: answer checking ────────────────────────────────────── */

test('checkAnswer ignores case, spacing, edge punctuation and curly apostrophes', () => {
  assert.strictEqual(cards.checkAnswer('  An   HOUR! ', 'an hour').correct, true);
  assert.strictEqual(cards.checkAnswer('it’s', "it's").correct, true);
  assert.strictEqual(cards.checkAnswer('«bonjour»', 'bonjour').correct, true);
});

test('checkAnswer accepts any listed alternative', () => {
  assert.strictEqual(cards.checkAnswer('color', 'colour / color').correct, true);
  assert.strictEqual(cards.checkAnswer('color', ['colour', 'color']).correct, true);
  assert.strictEqual(cards.checkAnswer('colr', 'colour / color').correct, false);
});

test('checkAnswer marks accent-only differences as close, not correct', () => {
  const r = cards.checkAnswer('cafe', 'café');
  assert.strictEqual(r.correct, false);
  assert.strictEqual(r.close, true);
  assert.strictEqual(r.reason, 'accent');
  assert.strictEqual(cards.checkAnswer('cafe', 'café', { ignoreAccents: true }).correct, true);
});

test('checkAnswer marks small typos in longer words as close', () => {
  assert.strictEqual(cards.checkAnswer('elephent', 'elephant').close, true);
  assert.strictEqual(cards.checkAnswer('elephent', 'elephant').correct, false);
  // too short for typo tolerance
  assert.strictEqual(cards.checkAnswer('cta', 'cat').close, false);
  // too far away
  assert.strictEqual(cards.checkAnswer('table', 'elephant').close, false);
});

test('checkAnswer works for Greek and Russian', () => {
  assert.strictEqual(cards.checkAnswer('καλημέρα', 'καλημέρα').correct, true);
  assert.strictEqual(cards.checkAnswer('καλημερα', 'καλημέρα').close, true);
  assert.strictEqual(cards.checkAnswer('ПРИВЕТ', 'привет').correct, true);
});

test('checkAnswer never marks an empty answer correct', () => {
  assert.strictEqual(cards.checkAnswer('', 'x').correct, false);
  assert.strictEqual(cards.checkAnswer('   ', '').correct, false);
});

/* ── cards: builders ───────────────────────────────────────────── */

test('levelShort understands CEFR codes and COSY level ids', () => {
  assert.strictEqual(cards.levelShort('a2'), 'A2');
  assert.strictEqual(cards.levelShort('B1-B2'), 'B1');
  assert.strictEqual(cards.levelShort('upper-intermediate'), 'B2');
  assert.strictEqual(cards.levelShort('all'), null);
  assert.strictEqual(cards.levelShort(undefined), null);
});

test('fromVocabItem builds a card and rejects entries without word or meaning', () => {
  const c = cards.fromVocabItem({
    id: 'EN_A1_home_0001', word: 'kitchen', level: 'a1', theme: 'home', domain: 'general',
    definitions: [{ text: 'a room where you cook' }], examples: [{ text: 'We eat in the kitchen.' }], emoji: '🍳'
  }, 'EN');
  assert.strictEqual(c.id, 'en:vocab:en_a1_home_0001');
  assert.strictEqual(c.level, 'A1');
  assert.strictEqual(c.term, 'kitchen');
  assert.strictEqual(c.definition, 'a room where you cook');
  assert.strictEqual(c.example, 'We eat in the kitchen.');
  assert.strictEqual(c.canType, true);
  assert.strictEqual(cards.fromVocabItem({ word: 'x' }, 'en'), null);
  assert.strictEqual(cards.fromVocabItem({ definitions: ['y'] }, 'en'), null);
  assert.strictEqual(cards.fromVocabItem(null, 'en'), null);
});

test('fromVocabItem accepts plain-string definitions and falls back to the word as id', () => {
  const c = cards.fromVocabItem({ word: 'Cat', definitions: ['a small pet'] }, 'en');
  assert.strictEqual(c.id, 'en:vocab:cat');
  assert.strictEqual(c.definition, 'a small pet');
});

test('parseMistake reads the COSYmanuals format', () => {
  assert.deepStrictEqual(cards.parseMistake('❌ a hour → ✓ an hour'), { wrong: 'a hour', right: 'an hour' });
  assert.deepStrictEqual(cards.parseMistake('❌ I like the dogs in general. → ✓ I like dogs.'), { wrong: 'I like the dogs in general.', right: 'I like dogs.' });
  assert.strictEqual(cards.parseMistake('no arrow here'), null);
  assert.strictEqual(cards.parseMistake('❌ same → ✓ same'), null);
});

const GRAMMAR = {
  title: 'Confusing grammar', language: 'en',
  levels: {
    a1_a2: [
      { id: 'a-vs-an', level: 'A1', point: 'a vs an', core_difference: "Use 'a' before consonant sounds; 'an' before vowel sounds.",
        usage_a: 'a car', usage_b: 'an apple', examples: ['I bought a car.', 'She has an apple.'], quick_logic: 'Listen to the first sound.',
        common_mistakes: ['❌ a hour → ✓ an hour', '❌ an university → ✓ a university'], memory_trick: 'Sound decides.' },
      { id: 'for-since', level: 'A2', point: 'for vs since', core_difference: 'for = duration; since = starting point.',
        usage_a: 'for two years', usage_b: 'since 2020', examples: ['I have lived here for two years.'], quick_logic: 'Length or start?',
        common_mistakes: ['❌ since two years → ✓ for two years'], memory_trick: 'Since = start.' }
    ],
    b1_b2: [
      { id: 'few-vs-a-few', level: 'B1-B2', point: 'few vs a few', core_difference: 'few = hardly any; a few = some.',
        usage_a: 'few people', usage_b: 'a few people', examples: ['Few people came.'], quick_logic: 'Positive or negative?',
        common_mistakes: [], memory_trick: 'a = positive.' }
    ]
  }
};

test('fromGrammarConfusions makes a point card and one fix card per parsable mistake', () => {
  const all = cards.fromGrammarConfusions(GRAMMAR, 'en');
  assert.strictEqual(all.filter(c => c.kind === 'grammar').length, 3);
  assert.strictEqual(all.filter(c => c.kind === 'fix').length, 3);
  const fix = all.find(c => c.id === 'en:fix:a-vs-an:0');
  assert.strictEqual(fix.term, 'a hour');
  assert.strictEqual(fix.definition, 'an hour');
  assert.strictEqual(fix.reversible, false);
  assert.strictEqual(fix.canType, true);
  assert.strictEqual(fix.parentId, 'en:grammar:a-vs-an');
  assert.strictEqual(all.length, cards.dedupe(all).length, 'ids must be unique');
});

test('fromGrammarConfusions filters by level and treats B1-B2 as both', () => {
  const a1 = cards.fromGrammarConfusions(GRAMMAR, 'en', { level: 'A1' });
  assert.deepStrictEqual(a1.filter(c => c.kind === 'grammar').map(c => c.term), ['a vs an']);
  const b2 = cards.fromGrammarConfusions(GRAMMAR, 'en', { level: 'b2' });
  assert.deepStrictEqual(b2.filter(c => c.kind === 'grammar').map(c => c.term), ['few vs a few']);
  assert.strictEqual(cards.fromGrammarConfusions(GRAMMAR, 'en', { level: 'all' }).length, 6);
});

test('fromGrammarConfusions skips malformed points and tolerates empty input', () => {
  assert.deepStrictEqual(cards.fromGrammarConfusions(null, 'en'), []);
  assert.deepStrictEqual(cards.fromGrammarConfusions({ levels: { x: [{ id: 'a' }, null] } }, 'en'), []);
});

test('signature is order independent and changes with content', () => {
  const a = [{ id: 'x' }, { id: 'y' }], b = [{ id: 'y' }, { id: 'x' }], c = [{ id: 'x' }, { id: 'z' }];
  assert.strictEqual(cards.signature(a), cards.signature(b));
  assert.notStrictEqual(cards.signature(a), cards.signature(c));
});

/* ── cards: questions ──────────────────────────────────────────── */

function vocab(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(cards.fromVocabItem({ id: 'w' + i, word: 'word' + i, level: 'a1', theme: i % 2 ? 'home' : 'food', definitions: ['meaning ' + i] }, 'en'));
  }
  return out;
}

test('mcQuestion builds unique options that contain the right answer', () => {
  const pool = vocab(10);
  const q = cards.mcQuestion(pool[0], pool, 'forward', cards.seeded(3));
  assert.strictEqual(q.options.length, 4);
  assert.strictEqual(new Set(q.options).size, 4);
  assert.strictEqual(q.options[q.answerIndex], 'meaning 0');
  assert.strictEqual(q.prompt, 'word0');
  const r = cards.mcQuestion(pool[0], pool, 'reverse', cards.seeded(3));
  assert.strictEqual(r.options[r.answerIndex], 'word0');
  assert.strictEqual(r.prompt, 'meaning 0');
});

test('mcQuestion prefers distractors from the same theme', () => {
  const pool = vocab(10);
  const q = cards.mcQuestion(pool[0], pool, 'forward', cards.seeded(9), 4);
  const sameTheme = pool.filter(c => c.theme === pool[0].theme).map(c => c.definition);
  q.options.forEach(o => assert.ok(sameTheme.includes(o), o + ' should share the theme'));
});

test('mcQuestion returns null when no distractor exists', () => {
  const pool = vocab(1);
  assert.strictEqual(cards.mcQuestion(pool[0], pool, 'forward'), null);
});

test('mcQuestion never repeats the correct answer as a distractor', () => {
  const pool = vocab(4).concat([cards.fromVocabItem({ id: 'dup', word: 'dup', definitions: ['meaning 0'] }, 'en')]);
  const q = cards.mcQuestion(pool[0], pool, 'forward', cards.seeded(5));
  assert.strictEqual(q.options.filter(o => o === 'meaning 0').length, 1);
});

test('mcQuestion for a fix card offers the right and the wrong sentence', () => {
  const fix = cards.fromGrammarConfusions(GRAMMAR, 'en').find(c => c.kind === 'fix');
  const q = cards.mcQuestion(fix, [], 'reverse', cards.seeded(1));
  assert.deepStrictEqual(q.options.slice().sort(), [fix.definition, fix.term].sort());
  assert.strictEqual(q.options[q.answerIndex], fix.definition);
  assert.strictEqual(q.prompt, null);
});

test('typedPair: vocab asks for the word, fix asks for the corrected sentence, audio hides the prompt', () => {
  const v = vocab(1)[0];
  assert.deepStrictEqual([cards.typedPair(v).prompt, cards.typedPair(v).answer], ['meaning 0', 'word0']);
  const a = cards.typedPair(v, 'audio');
  assert.strictEqual(a.prompt, null);
  assert.strictEqual(a.answer, 'word0');
  assert.strictEqual(a.audio, 'word0');
  const fix = cards.fromGrammarConfusions(GRAMMAR, 'en').find(c => c.kind === 'fix');
  assert.deepStrictEqual([cards.typedPair(fix).prompt, cards.typedPair(fix).answer], ['a hour', 'an hour']);
});

test('tfQuestion states a true or a false pairing consistently', () => {
  const pool = vocab(6);
  for (let s = 0; s < 20; s++) {
    const q = cards.tfQuestion(pool[0], pool, cards.seeded(s));
    assert.strictEqual(q.isTrue, q.shown === pool[0].definition);
  }
});

/* ── scheduler ─────────────────────────────────────────────────── */

const T0 = Date.UTC(2026, 11, 7, 12, 0, 0);

test('a correct answer on a new card moves it to box 1 and schedules a day later', () => {
  const s = sched.review(sched.newState('c'), 'good', T0);
  assert.strictEqual(s.box, 1);
  assert.strictEqual(s.interval, 1);
  assert.strictEqual(s.due, T0 + sched.DAY);
  assert.strictEqual(s.seen, 1);
  assert.strictEqual(s.correct, 1);
});

test('review never mutates its input', () => {
  const s0 = sched.newState('c');
  const copy = JSON.stringify(s0);
  sched.review(s0, 'good', T0);
  assert.strictEqual(JSON.stringify(s0), copy);
});

test('consecutive good answers grow the interval: 1, 3, then by ease', () => {
  let s = sched.newState('c');
  const days = [];
  for (let i = 0; i < 5; i++) { s = sched.review(s, 'good', T0 + i); days.push(s.interval); }
  assert.deepStrictEqual(days.slice(0, 2), [1, 3]);
  for (let i = 1; i < days.length; i++) assert.ok(days[i] > days[i - 1], 'intervals must strictly grow: ' + days);
  assert.strictEqual(s.box, 5);
});

test('box never exceeds 5 and interval never exceeds a year', () => {
  let s = sched.newState('c');
  for (let i = 0; i < 40; i++) s = sched.review(s, 'easy', T0 + i);
  assert.strictEqual(s.box, 5);
  assert.ok(s.interval <= 365);
  assert.ok(s.ease <= 4);
});

test('again resets the streak, lowers the box and ease, and relearns in ten minutes', () => {
  let s = sched.newState('c');
  s = sched.review(s, 'good', T0); s = sched.review(s, 'good', T0 + 1);
  const before = s;
  const lapsed = sched.review(before, 'again', T0 + 2);
  assert.strictEqual(lapsed.box, before.box - 1);
  assert.strictEqual(lapsed.reps, 0);
  assert.strictEqual(lapsed.interval, 0);
  assert.strictEqual(lapsed.lapses, 1);
  assert.strictEqual(lapsed.wrong, 1);
  assert.ok(lapsed.ease < before.ease);
  assert.strictEqual(lapsed.due, T0 + 2 + 10 * sched.MIN);
});

test('ease never drops below 1.3', () => {
  let s = sched.newState('c');
  for (let i = 0; i < 30; i++) s = sched.review(s, 'again', T0 + i);
  assert.strictEqual(s.ease, 1.3);
  assert.strictEqual(s.box, 0);
});

test('forgetting a card that was never learned is not a lapse', () => {
  const s = sched.review(sched.newState('c'), 'again', T0);
  assert.strictEqual(s.lapses, 0);
});

test('hard grows slower than good, easy faster', () => {
  let base = sched.newState('c');
  base = sched.review(base, 'good', T0); base = sched.review(base, 'good', T0 + 1);
  const hard = sched.review(base, 'hard', T0 + 2), good = sched.review(base, 'good', T0 + 2), easy = sched.review(base, 'easy', T0 + 2);
  assert.ok(hard.interval <= good.interval, 'hard <= good');
  assert.ok(good.interval < easy.interval, 'good < easy');
  assert.ok(hard.ease < good.ease && good.ease < easy.ease);
});

test('review rejects unknown grades', () => {
  assert.throws(() => sched.review(sched.newState('c'), 'meh', T0), /Unknown grade/);
});

test('previewIntervals are ordered again < hard <= good < easy', () => {
  let s = sched.newState('c');
  s = sched.review(s, 'good', T0); s = sched.review(s, 'good', T0 + 1);
  const p = sched.previewIntervals(s, T0 + 2);
  assert.ok(p.again < p.hard && p.hard <= p.good && p.good < p.easy, JSON.stringify(p));
});

test('formatInterval is short and readable', () => {
  assert.strictEqual(sched.formatInterval(10 * sched.MIN), '10m');
  assert.strictEqual(sched.formatInterval(3 * 3600000), '3h');
  assert.strictEqual(sched.formatInterval(sched.DAY), '1d');
  assert.strictEqual(sched.formatInterval(3 * sched.DAY), '3d');
  assert.strictEqual(sched.formatInterval(60 * sched.DAY), '2mo');
  assert.strictEqual(sched.formatInterval(400 * sched.DAY), '1y');
});

test('isDue / isNew / bucket', () => {
  const fresh = sched.newState('c');
  assert.ok(sched.isNew(fresh) && !sched.isDue(fresh, T0));
  const s = sched.review(fresh, 'good', T0);
  assert.ok(!sched.isNew(s));
  assert.ok(!sched.isDue(s, T0 + 1000));
  assert.ok(sched.isDue(s, T0 + sched.DAY));
  assert.strictEqual(sched.bucket(fresh), 'new');
  assert.strictEqual(sched.bucket(s), 'learning');
  assert.strictEqual(sched.bucket(Object.assign({}, s, { box: 3 })), 'reviewing');
  assert.strictEqual(sched.bucket(Object.assign({}, s, { box: 5 })), 'mastered');
});

test('selectDue puts the most overdue first, then new cards up to the limit', () => {
  const pool = vocab(8);
  const states = {};
  states[pool[0].id] = Object.assign(sched.newState(pool[0].id), { seen: 1, due: T0 - 5 * sched.DAY });
  states[pool[1].id] = Object.assign(sched.newState(pool[1].id), { seen: 1, due: T0 - 1 * sched.DAY });
  states[pool[2].id] = Object.assign(sched.newState(pool[2].id), { seen: 1, due: T0 + 2 * sched.DAY }); // not due
  const sel = sched.selectDue(pool, states, T0, { newLimit: 3, limit: 50, rng: cards.seeded(1) });
  assert.deepStrictEqual(sel.due.map(c => c.id), [pool[0].id, pool[1].id]);
  assert.strictEqual(sel.fresh.length, 3);
  assert.ok(sel.fresh.every(c => !states[c.id]));
  assert.strictEqual(sel.queue.length, 5);
  assert.strictEqual(sel.freshTotal, 5);
});

test('selectDue caps the whole session at the limit', () => {
  const pool = vocab(30);
  const sel = sched.selectDue(pool, {}, T0, { newLimit: 20, limit: 12 });
  assert.strictEqual(sel.queue.length, 12);
});

test('stats counts buckets, due and starred', () => {
  const pool = vocab(4);
  const states = {};
  states[pool[0].id] = Object.assign(sched.review(sched.newState(pool[0].id), 'good', T0 - 3 * sched.DAY), { starred: true });
  states[pool[1].id] = Object.assign(sched.newState(pool[1].id), { seen: 1, box: 5, due: T0 + 30 * sched.DAY });
  const st = sched.stats(pool, states, T0);
  assert.deepStrictEqual([st.total, st.new, st.learning, st.mastered, st.due, st.starred], [4, 2, 1, 1, 1, 1]);
});

test('fromVocabItem reads cefr_views definitions and examples (COSYdictionary 2026 schema)', () => {
  const card = cards.fromVocabItem({
    id: 'en:postcode:noun',
    word: 'postcode',
    level: 'A2',
    level_code: 'A2',
    theme: 'society',
    cefr_views: {
      A2: {
        definitions: ['a group of letters and numbers added to a postal address'],
        examples: ['Include your new postcode when updating your bank records.']
      }
    }
  }, 'en');
  assert.ok(card);
  assert.strictEqual(card.definition, 'a group of letters and numbers added to a postal address');
  assert.strictEqual(card.example, 'Include your new postcode when updating your bank records.');
  assert.strictEqual(card.level, 'A2');
});

console.log('\n' + n + ' study core tests passed.');
