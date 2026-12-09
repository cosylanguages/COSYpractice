#!/usr/bin/env node
'use strict';

// Smarter typing: several accepted answers, letter hints, accent strictness.
const assert = require('assert');
const cards = require('../_engine/study/cards.js');
const modes = require('../_engine/study/modes.js');

let n = 0;
const queue = [];
function test(name, fn) { queue.push({ name, fn }); }

const V = (id, term, def) => cards.fromVocabItem({ id, word: term, definitions: [{ text: def }], level: 'starter' }, 'fr');

/* ── accents ─────────────────────────────────────────────────── */

test('accents "almost" (default): wrong but close', () => {
  const r = cards.checkAnswer('cafe', 'café');
  assert.deepStrictEqual([r.correct, r.close, r.reason], [false, true, 'accent']);
});
test('accents "ignore": accent-only differences are correct', () => {
  assert.strictEqual(cards.checkAnswer('cafe', 'café', { accents: 'ignore' }).correct, true);
  assert.strictEqual(cards.checkAnswer('cafe', 'café', { ignoreAccents: true }).correct, true, 'old option still works');
});
test('accents "strict": wrong and not close, reason still tells why', () => {
  const r = cards.checkAnswer('cafe', 'café', { accents: 'strict' });
  assert.deepStrictEqual([r.correct, r.close, r.reason], [false, false, 'accent']);
  assert.strictEqual(cards.checkAnswer('café', 'café', { accents: 'strict' }).correct, true);
});
test('accents also cover Greek tonos and Russian breve', () => {
  assert.strictEqual(cards.checkAnswer('καλημερα', 'καλημέρα', { accents: 'ignore' }).correct, true);
  assert.strictEqual(cards.checkAnswer('идти', 'идти́', { accents: 'ignore' }).correct, true);
  assert.strictEqual(cards.checkAnswer('καλημερα', 'καλημέρα', { accents: 'strict' }).correct, false);
});
test('strict still treats a real typo as close', () => {
  assert.strictEqual(cards.checkAnswer('restaurent', 'restaurant', { accents: 'strict' }).close, true);
});

/* ── several accepted answers ────────────────────────────────── */

test('an array or "a / b" lists every accepted answer', () => {
  assert.strictEqual(cards.checkAnswer('color', ['colour', 'color']).correct, true);
  assert.strictEqual(cards.checkAnswer('color', 'colour / color').correct, true);
  assert.deepStrictEqual(cards.checkAnswer('x', 'colour / color').accepted, ['color']);
});
test('cards with the same prompt accept each other\'s answers', () => {
  const a = V('1', 'maison', 'a place to live'), b = V('2', 'logement', 'a place to live'), c = V('3', 'arbre', 'a plant with a trunk');
  cards.attachAccepted([a, b, c]);
  assert.deepStrictEqual(a.accepted, ['logement']);
  assert.deepStrictEqual(b.accepted, ['maison']);
  assert.deepStrictEqual(c.accepted, []);
  cards.attachAccepted([a, b, c]);
  assert.deepStrictEqual(a.accepted, ['logement'], 'running twice changes nothing');
});
test('two right versions of the same wrong sentence are both accepted', () => {
  const mk = (id, right) => ({ id, kind: 'fix', lang: 'en', term: 'He go home', definition: right, canType: true, typedDirection: 'forward' });
  const x = mk('a', 'He goes home'), y = mk('b', 'He went home');
  cards.attachAccepted([x, y]);
  const q = modes.createWrite([x, y], { rng: () => 0.5, size: 2 }).question();
  assert.ok(q.answers.length === 2, 'both versions listed');
});
test('write mode accepts a different card\'s word for the same meaning', () => {
  const a = V('1', 'maison', 'a place to live'), b = V('2', 'logement', 'a place to live');
  cards.attachAccepted([a, b]);
  const grades = [];
  const w = modes.createWrite([a, b], { onGrade: (c, g) => grades.push([c.term, g]), size: 2 });
  const q = w.question();
  const other = q.card.term === 'maison' ? 'logement' : 'maison';
  const res = w.answer(other);
  assert.strictEqual(res.correct, true);
  assert.deepStrictEqual(res.accepted.length >= 1, true);
});

/* ── hints ───────────────────────────────────────────────────── */

test('hint text reveals letters step by step and keeps punctuation', () => {
  assert.strictEqual(cards.hintText('colour', 1), 'c _ _ _ _ _');
  assert.strictEqual(cards.hintText('colour', 2), 'c o _ _ _ _');
  assert.strictEqual(cards.hintText("l'eau", 1), "l ' _ _ _");
  assert.strictEqual(cards.hintText('an hour', 1), 'a _   h _ _ _');
});
test('hint steps stop before half of the letters are shown', () => {
  assert.strictEqual(cards.maxHintLevel('colour'), 3);
  assert.strictEqual(cards.maxHintLevel('a'), 1);
  assert.strictEqual(cards.maxHintLevel(''), 0);
  assert.ok(cards.maxHintLevel('I have been waiting for an hour') <= 2);
});
test('write: a hinted correct answer is graded hard and is not "first try"', () => {
  const grades = [];
  const w = modes.createWrite([V('1', 'chat', 'a pet that purrs')], { onGrade: (c, g) => grades.push(g) });
  const h = w.hint();
  assert.deepStrictEqual([h.text, h.level], ['c _ _ _', 1]);
  assert.strictEqual(w.hint().level, 2);
  const res = w.answer('chat');
  assert.deepStrictEqual([res.correct, res.hinted], [true, true]);
  assert.deepStrictEqual(grades, ['hard']);
  const s = w.summary();
  assert.deepStrictEqual([s.firstTry, s.hinted, s.correct], [0, 1, 1]);
});
test('write: hints run out and never go past the maximum', () => {
  const w = modes.createWrite([V('1', 'chat', 'a pet')], {});
  let last, k = 0;
  while ((last = w.hint()) && k++ < 20);
  assert.strictEqual(w.hint(), null);
  assert.ok(k <= 3);
});
test('write: an unhinted right answer is still good', () => {
  const grades = [];
  const w = modes.createWrite([V('1', 'chat', 'a pet')], { onGrade: (c, g) => grades.push(g) });
  w.answer('chat');
  assert.deepStrictEqual(grades, ['good']);
});
test('write: "I was right" keeps the hint penalty', () => {
  const grades = [];
  const w = modes.createWrite([V('1', 'café', 'a coffee shop')], { onGrade: (c, g) => grades.push(g), accents: 'strict' });
  w.hint();
  const res = w.answer('cafe');
  assert.strictEqual(res.correct, false);
  w.override();
  assert.deepStrictEqual(grades.slice(-1), ['hard']);
});
test('learn: hint on a typed question makes the final grade hard; multiple choice has no hint', () => {
  const list = ['a', 'b', 'c', 'd'].map((x, i) => V(String(i), 'mot' + x, 'meaning of ' + x));
  const grades = [];
  const l = modes.createLearn(list, { size: 4, onGrade: (c, g) => grades.push([c.term, g]), rng: () => 0.3 });
  let q = l.question(), hintedCard = null, sawMc = false;
  for (let k = 0; k < 40 && l.status().phase !== 'done'; k++) {
    if (l.status().phase === 'round-end') { l.continueRound(); continue; }
    q = l.question();
    if (q.type === 'mc') { sawMc = true; assert.strictEqual(l.hint(), null); l.answer(q.answerIndex); }
    else if (!hintedCard) { hintedCard = q.card.term; assert.ok(l.hint()); l.answer(q.answer); }
    else l.answer(q.answer);
  }
  assert.ok(sawMc && hintedCard);
  assert.deepStrictEqual(grades.find(g => g[0] === hintedCard), [hintedCard, 'hard']);
  assert.ok(grades.some(g => g[1] === 'good'), 'cards without hints stay good');
});
test('test: a hinted correct written answer scores half a point', () => {
  const list = ['a', 'b', 'c', 'd', 'e'].map((x, i) => V(String(i), 'mot' + x, 'meaning of ' + x));
  const grades = [];
  const t = modes.createTest(list, { total: 5, types: ['write'], onGrade: (c, g) => grades.push(g), rng: () => 0.4 });
  const qs = t.questions;
  assert.ok(qs.every(q => q.type === 'write'));
  assert.ok(t.hint(0));
  qs.forEach(q => t.answer(q.index, q.answer));
  const res = t.finish();
  assert.strictEqual(res.score, 4.5);
  assert.strictEqual(res.pct, 90);
  assert.deepStrictEqual(grades.sort(), ['good', 'good', 'good', 'good', 'hard']);
  assert.strictEqual(t.hint(1), null, 'no hints after submitting');
});
test('test: a hint on a wrong answer costs nothing extra', () => {
  const list = ['a', 'b', 'c'].map((x, i) => V(String(i), 'mot' + x, 'meaning of ' + x));
  const t = modes.createTest(list, { total: 3, types: ['write'] });
  t.hint(0); t.answer(0, 'zzz');
  assert.strictEqual(t.finish().rows[0].points, 0);
});
test('accent setting reaches the modes', () => {
  const mk = accents => { const w = modes.createWrite([V('1', 'café', 'a coffee shop')], { accents }); return w.answer('cafe'); };
  assert.deepStrictEqual([mk('ignore').correct, mk('almost').close, mk('strict').close], [true, true, false]);
});

(async () => {
  for (const t of queue) {
    try { await t.fn(); n += 1; console.log('ok  ' + t.name); }
    catch (e) { console.error('FAIL ' + t.name + '\n' + (e && e.stack || e)); process.exitCode = 1; }
  }
  console.log('\n' + n + '/' + queue.length + ' study typing tests passed.');
})();
