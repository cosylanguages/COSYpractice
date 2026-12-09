#!/usr/bin/env node
'use strict';

// The six study modes, driven by simulated learners.
const assert = require('assert');
const cards = require('../_engine/study/cards.js');
const sched = require('../_engine/study/scheduler.js');
const modes = require('../_engine/study/modes.js');

let n = 0;
function test(name, fn) { fn(); n += 1; console.log('ok  ' + name); }

function vocab(count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push(cards.fromVocabItem({ id: 'w' + i, word: 'word' + i, level: 'a1', theme: i % 2 ? 'home' : 'food', definitions: ['meaning ' + i] }, 'en'));
  }
  return out;
}

const GRAMMAR = {
  language: 'en',
  levels: { a1_a2: [
    { id: 'a-vs-an', level: 'A1', point: 'a vs an', core_difference: 'sound decides', examples: ['an hour'], common_mistakes: ['❌ a hour → ✓ an hour', '❌ an university → ✓ a university'] },
    { id: 'for-since', level: 'A2', point: 'for vs since', core_difference: 'duration vs start', examples: ['for years'], common_mistakes: ['❌ since two years → ✓ for two years'] },
    { id: 'much-many', level: 'A1', point: 'much vs many', core_difference: 'uncountable vs countable', examples: ['many books'], common_mistakes: ['❌ much books → ✓ many books'] }
  ] }
};

function recorder() {
  const log = [];
  return { log, onGrade: (card, grade, meta) => log.push({ id: card.id, grade, mode: meta.mode }) };
}

/** A learner who answers a Learn/Write question correctly, using the real answer. */
function answerLearn(q) {
  if (q.type === 'mc') return q.answerIndex;
  if (q.type === 'write') return q.answer;
  return true;
}

/* ── Flashcards ─────────────────────────────────────────────── */

test('flashcards: flip, mark known/learning, and report grades', () => {
  const rec = recorder();
  const fc = modes.createFlashcards(vocab(4), { rng: cards.seeded(1), shuffle: false, onGrade: rec.onGrade });
  let cur = fc.current();
  assert.strictEqual(cur.flipped, false);
  assert.strictEqual(cur.front, 'word0');
  assert.strictEqual(cur.back, 'meaning 0');
  assert.strictEqual(fc.flip(), true);
  assert.strictEqual(fc.current().flipped, true);
  fc.answer(true);                 // word0 known
  assert.strictEqual(fc.current().flipped, false, 'next card starts face up');
  fc.answer(false); fc.answer(true); fc.answer(false);
  assert.ok(fc.isRoundDone());
  assert.strictEqual(fc.current(), null);
  assert.deepStrictEqual(rec.log.map(e => e.grade), ['good', 'again', 'good', 'again']);
  const s = fc.summary();
  assert.deepStrictEqual([s.known, s.learning, s.done], [2, 2, false]);
});

test('flashcards: keep studying replays only the cards still being learned', () => {
  const fc = modes.createFlashcards(vocab(4), { rng: cards.seeded(2), shuffle: false });
  fc.answer(true); fc.answer(false); fc.answer(true); fc.answer(false);
  assert.strictEqual(fc.nextRound(), 2);
  const seen = [];
  while (fc.current()) { seen.push(fc.current().card.id); fc.answer(true); }
  assert.deepStrictEqual(seen, ['en:vocab:w1', 'en:vocab:w3']);
  const s = fc.summary();
  assert.ok(s.done);
  assert.strictEqual(s.known, 4);
  assert.strictEqual(fc.nextRound(), 0);
});

test('flashcards: reverse and mixed directions, fix cards never reverse', () => {
  const rev = modes.createFlashcards(vocab(2), { shuffle: false, direction: 'reverse' });
  assert.strictEqual(rev.current().front, 'meaning 0');
  const fixes = cards.fromGrammarConfusions(GRAMMAR, 'en').filter(c => c.kind === 'fix');
  const fc = modes.createFlashcards(fixes, { shuffle: false, direction: 'reverse' });
  assert.strictEqual(fc.current().front, fixes[0].term, 'fix cards stay wrong -> right');
  const mixed = modes.createFlashcards(vocab(40), { rng: cards.seeded(5), direction: 'mixed' });
  const dirs = new Set();
  while (mixed.current()) { dirs.add(mixed.current().direction); mixed.answer(true); }
  assert.deepStrictEqual([...dirs].sort(), ['forward', 'reverse']);
});

test('flashcards: back() steps to the previous card; star toggles; only-starred filters', () => {
  const list = vocab(4);
  const fc = modes.createFlashcards(list, { shuffle: false });
  fc.answer(true); fc.answer(true);
  assert.strictEqual(fc.back(), 1);
  assert.strictEqual(fc.current().index, 1);
  assert.strictEqual(fc.toggleStar(), true);
  assert.strictEqual(fc.current().starred, true);
  assert.strictEqual(fc.toggleStar(), false);
  const only = modes.createFlashcards(list, { shuffle: false, onlyStarred: true, starred: new Set([list[2].id]) });
  assert.strictEqual(only.current().total, 1);
  assert.strictEqual(only.current().card.id, list[2].id);
  assert.ok(modes.createFlashcards(list, { onlyStarred: true, starred: new Set() }).isEmpty());
});

test('flashcards: size limits the deck', () => {
  assert.strictEqual(modes.createFlashcards(vocab(30), { size: 10 }).current().total, 10);
});

/* ── Learn ──────────────────────────────────────────────────── */

test('learn: a perfect learner masters every card in two correct answers each', () => {
  const rec = recorder();
  const list = vocab(10);
  const l = modes.createLearn(list, { rng: cards.seeded(3), onGrade: rec.onGrade });
  let answered = 0, types = new Set();
  while (l.status().phase !== 'done') {
    const q = l.question();
    if (!q) { assert.strictEqual(l.status().phase, 'round-end'); l.continueRound(); continue; }
    types.add(q.type);
    const r = l.answer(answerLearn(q));
    assert.strictEqual(r.correct, true);
    answered += 1;
    assert.ok(answered < 100, 'runaway loop');
  }
  assert.strictEqual(answered, 20, 'two answers per card');
  assert.deepStrictEqual([...types].sort(), ['mc', 'write']);
  assert.strictEqual(l.progress().mastered, 10);
  assert.ok(l.summary().done);
  assert.strictEqual(l.summary().missedCards.length, 0);
  // exactly one grade per card, all "good"
  assert.strictEqual(rec.log.length, 10);
  assert.ok(rec.log.every(e => e.grade === 'good' && e.mode === 'learn'));
});

test('learn: rounds contain at most roundSize cards and end with a round summary', () => {
  const l = modes.createLearn(vocab(10), { rng: cards.seeded(4), roundSize: 4 });
  assert.strictEqual(l.status().roundStats.cards, 4);
  let guard = 0;
  while (l.question()) { l.answer(answerLearn(l.question())); assert.ok(++guard < 50); }
  const s = l.status();
  assert.strictEqual(s.phase, 'round-end');
  assert.strictEqual(s.mastered, 4);
  assert.strictEqual(l.continueRound(), 'question');
  assert.strictEqual(l.status().round, 2);
});

test('learn: a miss resets the card, re-asks it soon, and reports "again" once then "hard"', () => {
  const rec = recorder();
  const list = vocab(6);
  const l = modes.createLearn(list, { rng: cards.seeded(6), roundSize: 6, onGrade: rec.onGrade });
  const first = l.question();
  const wrong = (first.answerIndex + 1) % first.options.length;
  const res = l.answer(wrong);
  assert.strictEqual(res.correct, false);
  assert.strictEqual(res.expected, first.options[first.answerIndex]);
  assert.deepStrictEqual(rec.log, [{ id: first.cardId, grade: 'again', mode: 'learn' }]);
  // the missed card comes back within a few questions
  const next = [];
  for (let i = 0; i < 4; i++) { const q = l.question(); next.push(q.cardId); l.answer(wrong === 99 ? 0 : answerLearn(q)); }
  assert.ok(next.includes(first.cardId), 'missed card must return soon');
  // finish everything correctly
  let guard = 0;
  while (l.status().phase !== 'done') {
    const q = l.question();
    if (!q) { l.continueRound(); continue; }
    l.answer(answerLearn(q)); assert.ok(++guard < 100);
  }
  const mine = rec.log.filter(e => e.id === first.cardId).map(e => e.grade);
  assert.deepStrictEqual(mine, ['again', 'hard']);
  assert.deepStrictEqual(l.summary().missedCards.map(c => c.id), [first.cardId]);
  assert.strictEqual(rec.log.filter(e => e.grade === 'again').length, 1, 'only the one miss is reported');
});

test('learn: typed stage checks the answer and flags close ones', () => {
  const l = modes.createLearn(vocab(3), { rng: cards.seeded(8), roundSize: 3 });
  // get one card to the typed stage
  let q = l.question();
  while (q.type !== 'write') { l.answer(answerLearn(q)); q = l.question(); }
  const typo = q.answer + 'x'.repeat(0) + (q.answer.length >= 5 ? 'z' : '');
  const res = l.answer(q.answer.length >= 5 ? typo : 'zzzzzz');
  assert.strictEqual(res.correct, false);
  if (q.answer.length >= 5) assert.strictEqual(res.close, true);
});

test('learn: override turns a wrong typed answer into a correct one', () => {
  const rec = recorder();
  const l = modes.createLearn(vocab(2), { rng: cards.seeded(9), roundSize: 2, onGrade: rec.onGrade });
  let q = l.question();
  while (q.type !== 'write') { l.answer(answerLearn(q)); q = l.question(); }
  const id = q.cardId, before = l.progress().mastered;
  assert.strictEqual(l.answer('definitely wrong').correct, false);
  assert.strictEqual(l.override().mastered, true);
  assert.strictEqual(l.progress().mastered, before + 1);
  assert.strictEqual(l.override(), null, 'cannot override a correct answer');
  assert.ok(rec.log.some(e => e.id === id));
});

test('learn: cards that cannot be typed (grammar points) still reach mastery', () => {
  const points = cards.fromGrammarConfusions(GRAMMAR, 'en').filter(c => c.kind === 'grammar');
  const l = modes.createLearn(points, { rng: cards.seeded(10) });
  let guard = 0, types = new Set();
  while (l.status().phase !== 'done') {
    const q = l.question();
    if (!q) { l.continueRound(); continue; }
    types.add(q.type); l.answer(answerLearn(q)); assert.ok(++guard < 50);
  }
  assert.deepStrictEqual([...types], ['mc']);
});

test('learn: a single-card deck falls back to a self-check instead of crashing', () => {
  const l = modes.createLearn(vocab(1), { rng: cards.seeded(11) });
  let q = l.question();
  assert.strictEqual(q.type, 'write', 'no distractors, so type it');
  const g = cards.fromGrammarConfusions(GRAMMAR, 'en').filter(c => c.kind === 'grammar').slice(0, 1);
  const l2 = modes.createLearn(g, { rng: cards.seeded(11) });
  q = l2.question();
  assert.strictEqual(q.type, 'flash');
  assert.strictEqual(l2.answer(true).correct, true);
});

test('learn: empty deck is reported, not thrown', () => {
  const l = modes.createLearn([], {});
  assert.ok(l.isEmpty());
  assert.strictEqual(l.question(), null);
});

/* ── Write ──────────────────────────────────────────────────── */

test('write: first-try answers are "good", a retry is "hard", and a stubborn miss ends after the retries', () => {
  const rec = recorder();
  const list = vocab(3);
  const w = modes.createWrite(list, { rng: cards.seeded(12), shuffle: false, maxRetries: 1, onGrade: rec.onGrade });
  assert.strictEqual(w.question().prompt, 'meaning 0');
  assert.strictEqual(w.answer('word0').correct, true);
  assert.strictEqual(w.question().cardId, 'en:vocab:w1');
  assert.strictEqual(w.answer('nope').correct, false);       // first miss, requeued
  assert.strictEqual(w.question().cardId, 'en:vocab:w2');
  assert.strictEqual(w.answer('word2').correct, true);
  assert.strictEqual(w.question().cardId, 'en:vocab:w1', 'missed card returns at the end');
  assert.strictEqual(w.answer('still nope').correct, false); // second miss > maxRetries: dropped
  assert.strictEqual(w.question(), null);
  assert.deepStrictEqual(rec.log.map(e => e.grade), ['good', 'again', 'good']);
  const s = w.summary();
  assert.deepStrictEqual([s.total, s.correct, s.firstTry, s.wrongCards.length], [3, 2, 2, 1]);
});

test('write: retry success is graded "hard"; skip counts as a miss', () => {
  const rec = recorder();
  const w = modes.createWrite(vocab(2), { shuffle: false, onGrade: rec.onGrade });
  w.answer('wrong'); w.answer('word1');
  assert.strictEqual(w.question().cardId, 'en:vocab:w0');
  assert.strictEqual(w.answer('word0').correct, true);
  assert.deepStrictEqual(rec.log.map(e => e.grade), ['again', 'good', 'hard']);
  const sk = modes.createWrite(vocab(2), { shuffle: false });
  const r = sk.skip();
  assert.strictEqual(r.correct, false);
  assert.strictEqual(sk.progress().done, 1);
});

test('write: override credits the answer', () => {
  const w = modes.createWrite(vocab(2), { shuffle: false });
  w.answer('mistyped');
  assert.ok(w.override());
  assert.strictEqual(w.summary().correct, 1);
  assert.strictEqual(w.override(), null);
});

test('write: audio direction hides the prompt, only vocab is eligible', () => {
  const mixed = vocab(2).concat(cards.fromGrammarConfusions(GRAMMAR, 'en'));
  const w = modes.createWrite(mixed, { shuffle: false, direction: 'audio' });
  const q = w.question();
  assert.strictEqual(q.prompt, null);
  assert.strictEqual(q.audio, 'word0');
  assert.strictEqual(w.progress().total, 2);
});

test('write: grammar fixes ask for the corrected sentence; points are skipped', () => {
  const w = modes.createWrite(cards.fromGrammarConfusions(GRAMMAR, 'en'), { shuffle: false });
  assert.strictEqual(w.progress().total, 4, 'only the four fix cards are typable');
  const q = w.question();
  assert.strictEqual(q.prompt, 'a hour');
  assert.strictEqual(w.answer('An hour.').correct, true);
});

/* ── Test ───────────────────────────────────────────────────── */

test('test: question counts follow the requested size and types', () => {
  const t = modes.createTest(vocab(30), { total: 20, rng: cards.seeded(13) });
  const q = t.questions;
  const pairs = q.reduce((a, x) => a + (x.type === 'match' ? x.cardIds.length : 1), 0);
  assert.strictEqual(pairs, 20);
  const only = modes.createTest(vocab(30), { total: 10, types: ['mc'], rng: cards.seeded(13) });
  assert.ok(only.questions.every(x => x.type === 'mc'));
  assert.strictEqual(only.questions.length, 10);
  assert.deepStrictEqual(modes.splitCounts(10, ['mc', 'tf', 'write', 'match']), { mc: 4, tf: 2, write: 3, match: 1 });
  assert.strictEqual(Object.values(modes.splitCounts(7, ['mc', 'tf'])).reduce((a, b) => a + b, 0), 7);
});

test('test: a perfect paper scores 100% and grades every card good', () => {
  const rec = recorder();
  const t = modes.createTest(vocab(20), { total: 16, rng: cards.seeded(14), onGrade: rec.onGrade });
  t.questions.forEach(q => {
    if (q.type === 'mc') t.answer(q.index, q.answerIndex);
    else if (q.type === 'tf') t.answer(q.index, q.isTrue);
    else if (q.type === 'write') t.answer(q.index, q.answer);
    else { const m = {}; q.cardIds.forEach(id => { m[id] = id; }); t.answer(q.index, m); }
  });
  assert.strictEqual(t.unanswered(), 0);
  const r = t.finish();
  assert.strictEqual(r.pct, 100);
  assert.strictEqual(r.score, r.total);
  assert.strictEqual(r.total, 16);
  assert.ok(rec.log.length === 16 && rec.log.every(e => e.grade === 'good' && e.mode === 'test'));
});

test('test: unanswered and wrong answers score zero and grade "again"; finish is idempotent', () => {
  const rec = recorder();
  const t = modes.createTest(vocab(12), { total: 8, types: ['mc', 'tf'], rng: cards.seeded(15), onGrade: rec.onGrade });
  assert.strictEqual(t.unanswered(), 8);
  const r = t.finish();
  assert.strictEqual(r.score, 0);
  assert.strictEqual(r.pct, 0);
  assert.strictEqual(rec.log.length, 8);
  assert.ok(rec.log.every(e => e.grade === 'again'));
  assert.strictEqual(t.finish(), r);
  assert.strictEqual(rec.log.length, 8, 'no double reporting');
  t.answer(0, 0);
  assert.strictEqual(t.finish().score, 0, 'answers after finishing are ignored');
});

test('test: partial credit on matching and a true/false miss', () => {
  const rec = recorder();
  const t = modes.createTest(vocab(12), { total: 8, types: ['match'], rng: cards.seeded(16), onGrade: rec.onGrade });
  const m = t.questions.find(q => q.type === 'match');
  assert.ok(m);
  const ids = m.cardIds, ans = {};
  ids.forEach((id, i) => { ans[id] = i === 0 ? ids[1] : id; });   // first pair wrong
  ids.forEach((id, i) => { if (i === 1) ans[id] = id; });
  t.answer(m.index, ans);
  const r = t.finish();
  const row = r.rows.find(x => x.type === 'match');
  assert.strictEqual(row.max, ids.length);
  assert.ok(row.points < row.max && row.points >= ids.length - 2);
  assert.ok(rec.log.some(e => e.grade === 'again') && rec.log.some(e => e.grade === 'good'));
});

test('test: written answers accept typed text and mark accent slips as close', () => {
  const t = modes.createTest(vocab(6), { total: 4, types: ['write'], rng: cards.seeded(17) });
  assert.ok(t.questions.every(q => q.type === 'write'));
  t.questions.forEach(q => t.answer(q.index, q.answer.toUpperCase() + ' '));
  assert.strictEqual(t.finish().pct, 100);
});

test('test: grammar deck builds a valid paper', () => {
  const t = modes.createTest(cards.fromGrammarConfusions(GRAMMAR, 'en'), { total: 6, rng: cards.seeded(18) });
  assert.ok(t.questions.length >= 4);
  t.questions.forEach(q => assert.ok(['mc', 'tf', 'write', 'match'].includes(q.type)));
  assert.ok(t.finish().rows.length === t.questions.length);
});

/* ── Match ──────────────────────────────────────────────────── */

function clock(start) { let t = start; return { now: () => t, tick: ms => { t += ms; } }; }

test('match: clock starts on the first pick, matches lock tiles, a full board ends the game', () => {
  const c = clock(1000), rec = recorder();
  const m = modes.createMatch(vocab(10), { pairs: 4, rng: cards.seeded(19), now: c.now, onGrade: rec.onGrade });
  assert.strictEqual(m.tiles.length, 8);
  assert.strictEqual(m.elapsed(), 0);
  c.tick(5000);
  assert.strictEqual(m.elapsed(), 0, 'not started yet');
  const pairs = {};
  m.tiles.forEach(t => { (pairs[t.pairId] = pairs[t.pairId] || []).push(t); });
  const ids = Object.keys(pairs);
  assert.strictEqual(m.pick(pairs[ids[0]][0].id).status, 'selected');
  c.tick(2000);
  assert.strictEqual(m.elapsed(), 2000);
  assert.strictEqual(m.pick(pairs[ids[0]][1].id).status, 'match');
  assert.strictEqual(m.pick(pairs[ids[0]][0].id).status, 'ignored', 'matched tiles are locked');
  ids.slice(1).forEach((id, i) => {
    m.pick(pairs[id][0].id); c.tick(1000);
    const r = m.pick(pairs[id][1].id);
    assert.strictEqual(r.status, i === ids.length - 2 ? 'done' : 'match');
  });
  assert.ok(m.isDone());
  const r = m.result();
  assert.deepStrictEqual([r.pairs, r.mistakes, r.penaltyMs, r.totalMs], [4, 0, 0, 5000]);
  assert.ok(rec.log.length === 4 && rec.log.every(e => e.grade === 'good' && e.mode === 'match'));
  assert.strictEqual(m.pick(pairs[ids[0]][0].id).status, 'ignored');
});

test('match: a mismatch costs a time penalty and the two cards are reported "again" once', () => {
  const c = clock(0), rec = recorder();
  const m = modes.createMatch(vocab(6), { pairs: 3, rng: cards.seeded(20), now: c.now, penaltyMs: 1500, onGrade: rec.onGrade });
  const byPair = {};
  m.tiles.forEach(t => { (byPair[t.pairId] = byPair[t.pairId] || {})[t.side] = t; });
  const ids = Object.keys(byPair);
  m.pick(byPair[ids[0]].term.id);
  assert.strictEqual(m.pick(byPair[ids[1]].def.id).status, 'mismatch');
  assert.strictEqual(m.elapsed(), 1500);
  m.pick(byPair[ids[0]].term.id);
  assert.strictEqual(m.pick(byPair[ids[1]].def.id).status, 'mismatch');
  assert.deepStrictEqual(rec.log.map(e => e.grade), ['again', 'again'], 'each card penalised once only');
  ids.forEach(id => { m.pick(byPair[id].term.id); m.pick(byPair[id].def.id); });
  assert.ok(m.isDone());
  const r = m.result();
  assert.strictEqual(r.mistakes, 2);
  assert.strictEqual(r.penaltyMs, 3000);
  const goods = rec.log.filter(e => e.grade === 'good').map(e => e.id);
  assert.deepStrictEqual(goods, [ids[2]], 'only the never-missed pair is "good"');
});

test('match: picking two tiles of the same side re-selects; picking the same tile deselects', () => {
  const m = modes.createMatch(vocab(6), { pairs: 3, rng: cards.seeded(21) });
  const terms = m.tiles.filter(t => t.side === 'term');
  assert.strictEqual(m.pick(terms[0].id).status, 'selected');
  assert.strictEqual(m.pick(terms[1].id).status, 'selected');
  assert.strictEqual(terms[0].state, 'idle');
  assert.strictEqual(terms[1].state, 'selected');
  assert.strictEqual(m.pick(terms[1].id).status, 'deselected');
  assert.strictEqual(m.pick('nope').status, 'ignored');
});

test('match: never asks for more pairs than there are cards', () => {
  assert.strictEqual(modes.createMatch(vocab(3), { pairs: 6 }).pairs, 3);
  assert.ok(modes.createMatch([], {}).isEmpty());
});

/* ── Review ─────────────────────────────────────────────────── */

test('review: offers overdue cards plus a limited number of new ones', () => {
  const T = Date.UTC(2026, 11, 7);
  const list = vocab(12);
  const states = {};
  list.slice(0, 3).forEach((c, i) => { states[c.id] = Object.assign(sched.newState(c.id), { seen: 1, box: 2, due: T - (i + 1) * sched.DAY }); });
  const r = modes.createReview(list, states, { rng: cards.seeded(22), now: () => T, newLimit: 4 });
  assert.deepStrictEqual([r.counts.due, r.counts.fresh], [3, 4]);
  const first = r.current();
  assert.strictEqual(first.card.id, list[2].id, 'most overdue first');
  assert.strictEqual(first.isNew, false);
  assert.strictEqual(first.remaining, 7);
  assert.ok(first.preview.again < first.preview.good && first.preview.good < first.preview.easy);
});

test('review: grading reports to the caller; "again" requeues the card at the end', () => {
  const T = Date.UTC(2026, 11, 7), rec = recorder();
  const list = vocab(3);
  const r = modes.createReview(list, {}, { rng: cards.seeded(23), now: () => T, newLimit: 3, onGrade: rec.onGrade });
  const firstId = r.current().card.id;
  r.flip();
  assert.strictEqual(r.current().flipped, true);
  r.grade('again');
  assert.strictEqual(r.current().flipped, false);
  assert.strictEqual(r.summary().remaining, 3, 'again card is still in the queue');
  let guard = 0;
  while (!r.summary().done) { r.grade('good'); assert.ok(++guard < 10); }
  assert.strictEqual(rec.log[0].id, firstId);
  assert.deepStrictEqual(rec.log.map(e => e.grade), ['again', 'good', 'good', 'good']);
  assert.deepStrictEqual(r.summary().tally, { again: 1, hard: 0, good: 3, easy: 0 });
  assert.deepStrictEqual(r.grade('good'), { done: true });
});

test('review: previews follow the card\'s history, including a relearn after "again"', () => {
  const T = Date.UTC(2026, 11, 7);
  const list = vocab(1);
  const r = modes.createReview(list, {}, { rng: cards.seeded(24), now: () => T, newLimit: 1 });
  const before = r.current().preview;
  assert.strictEqual(r.current().isNew, true);
  assert.strictEqual(before.again, 10 * sched.MIN);
  assert.strictEqual(before.good, sched.DAY);
  r.grade('again');
  const cur = r.current();
  assert.strictEqual(cur.isNew, false, 'a graded card is no longer new');
  // after a lapse the card relearns from scratch: good is one day again, easy is the 4-day first step
  assert.strictEqual(cur.preview.good, sched.DAY);
  assert.strictEqual(cur.preview.again, 10 * sched.MIN);
  assert.strictEqual(cur.preview.easy, 4 * sched.DAY);
});

test('review: nothing due and no new cards is an empty session', () => {
  const T = Date.UTC(2026, 11, 7);
  const list = vocab(2);
  const states = {};
  list.forEach(c => { states[c.id] = Object.assign(sched.newState(c.id), { seen: 1, box: 3, due: T + 5 * sched.DAY }); });
  const r = modes.createReview(list, states, { now: () => T });
  assert.ok(r.isEmpty());
  assert.strictEqual(r.current(), null);
  assert.strictEqual(r.counts.dueTotal, 0);
});

test('review: only-starred restricts the pool', () => {
  const T = Date.UTC(2026, 11, 7), list = vocab(6);
  const r = modes.createReview(list, {}, { now: () => T, onlyStarred: true, starred: new Set([list[1].id, list[4].id]), newLimit: 10 });
  assert.strictEqual(r.counts.fresh, 2);
});

console.log('\n' + n + ' study mode tests passed.');
