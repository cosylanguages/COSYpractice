#!/usr/bin/env node
'use strict';

// Study store: free tier (local only), account tier (sync), merge rules and account switching.
const assert = require('assert');
const cards = require('../_engine/study/cards.js');
const sched = require('../_engine/study/scheduler.js');
const storeLib = require('../_engine/study/store.js');

let n = 0;
const queue = [];
function test(name, fn) { queue.push({ name, fn }); }

function card(i) {
  return cards.fromVocabItem({ id: 'w' + i, word: 'word' + i, level: 'a1', theme: 'home', definitions: ['meaning ' + i] }, 'en');
}

function newStore(storage, clockRef) {
  const local = storeLib.createLocalStore({ storage: storage || storeLib.memoryStorage(), debounceMs: 0 });
  return storeLib.createStudyStore({ local, now: () => clockRef.t, autoSyncMs: -1 });
}

/** In-memory stand-in for the Supabase adapter, with the same interface and a server-side cursor. */
function fakeRemote(userId) {
  const db = { states: new Map(), records: new Map(), sessions: [], seq: 0, calls: [], fail: null };
  return {
    userId, db,
    pullStates(cursor) {
      db.calls.push('pullStates');
      if (db.fail) return Promise.reject(new Error(db.fail));
      const rows = [...db.states.values()].filter(r => r.seq > cursor).sort((a, b) => a.seq - b.seq);
      return Promise.resolve({ rows: rows.map(r => r.state), cursor: rows.length ? rows[rows.length - 1].seq : cursor });
    },
    pullRecords(cursor) {
      db.calls.push('pullRecords');
      const rows = [...db.records.values()].filter(r => r.seq > cursor).sort((a, b) => a.seq - b.seq);
      return Promise.resolve({ rows: rows.map(r => ({ key: r.key, value: r.value, updated: r.updated })), cursor: rows.length ? rows[rows.length - 1].seq : cursor });
    },
    pushStates(list) {
      db.calls.push('pushStates:' + list.length);
      list.forEach(s => db.states.set(s.id, { seq: ++db.seq, state: JSON.parse(JSON.stringify(s)) }));
      return Promise.resolve();
    },
    pushRecords(list) {
      db.calls.push('pushRecords:' + list.length);
      list.forEach(r => db.records.set(r.key, { seq: ++db.seq, key: r.key, value: r.value, updated: r.updated }));
      return Promise.resolve();
    },
    pushSessions(list) { db.calls.push('pushSessions:' + list.length); db.sessions.push(...list); return Promise.resolve(); }
  };
}

/* ── free tier ─────────────────────────────────────────────────── */

test('free tier: grading is saved locally with no remote', () => {
  const clk = { t: 1000 }, s = newStore(null, clk);
  assert.strictEqual(s.tier(), 'free');
  assert.strictEqual(s.userId(), null);
  const next = s.grade(card(1), 'good');
  assert.strictEqual(next.box, 1);
  assert.strictEqual(next.lang, 'en');
  assert.strictEqual(next.kind, 'vocab');
  assert.strictEqual(next.level, 'A1');
  assert.strictEqual(s.getState('en:vocab:w1').seen, 1);
  assert.strictEqual(next.updated, 1000);
});

test('free tier: progress survives a reload (same storage)', () => {
  const storage = storeLib.memoryStorage(), clk = { t: 5 };
  const a = newStore(storage, clk);
  a.grade(card(1), 'good'); a.grade(card(1), 'good');
  a.setStar(card(2), true);
  a.recordSession({ mode: 'learn', total: 5, correct: 4 });
  a.flush();
  const b = newStore(storage, clk);
  assert.strictEqual(b.getState('en:vocab:w1').reps, 2);
  assert.ok(b.starredIds([card(1), card(2)]).has('en:vocab:w2'));
  assert.strictEqual(b.sessions().length, 1);
});

test('free tier: a corrupt blob does not break studying', () => {
  const storage = storeLib.memoryStorage();
  storage.setItem(storeLib.KEY, '{not json');
  const s = newStore(storage, { t: 1 });
  assert.strictEqual(s.grade(card(1), 'good').box, 1);
  const wrongVersion = storeLib.memoryStorage();
  wrongVersion.setItem(storeLib.KEY, JSON.stringify({ v: 99, cards: { x: 1 } }));
  assert.strictEqual(newStore(wrongVersion, { t: 1 }).getState('x'), null);
});

test('free tier: storage that throws falls back to memory', () => {
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); }, removeItem() { throw new Error('denied'); } };
  const resilient = storeLib.resilientStorage(broken);
  const s = newStore(resilient, { t: 1 });
  s.grade(card(1), 'good'); s.flush();
  assert.strictEqual(newStore(resilient, { t: 2 }).getState('en:vocab:w1').seen, 1);
});

test('free tier: sync is a harmless no-op', async () => {
  const s = newStore(null, { t: 1 });
  assert.deepStrictEqual(await s.sync(), { ok: false, reason: 'free' });
});

test('starring does not change scheduling and is a no-op when unchanged', () => {
  const clk = { t: 10 }, s = newStore(null, clk);
  const c = card(3);
  const first = s.setStar(c, true);
  assert.strictEqual(first.starred, true);
  assert.strictEqual(first.seen, 0, 'still a new card');
  clk.t = 20;
  assert.strictEqual(s.setStar(c, true).updated, 10, 'unchanged star does not bump updated');
  clk.t = 30;
  assert.strictEqual(s.setStar(c, false).starred, false);
});

test('best records only improve; times are lower-is-better', () => {
  const s = newStore(null, { t: 1 });
  assert.strictEqual(s.best('match:x'), null);
  assert.strictEqual(s.putBest('match:x', 9000, true), true);
  assert.strictEqual(s.putBest('match:x', 12000, true), false);
  assert.strictEqual(s.putBest('match:x', 7000, true), true);
  assert.strictEqual(s.best('match:x'), 7000);
  assert.strictEqual(s.putBest('test:x', 70, false), true);
  assert.strictEqual(s.putBest('test:x', 60, false), false);
});

test('sessions are capped so storage cannot grow forever', () => {
  const s = newStore(null, { t: 1 });
  for (let i = 0; i < 320; i++) s.recordSession({ mode: 'match', total: 1, correct: 1 });
  assert.strictEqual(s.sessions().length, 300);
});

/* ── account tier ──────────────────────────────────────────────── */

test('first login adopts anonymous progress and pushes it', async () => {
  const clk = { t: 100 }, s = newStore(null, clk);
  s.grade(card(1), 'good'); s.grade(card(2), 'again'); s.setStar(card(3), true);
  s.putBest('match:x', 8000, true);
  s.recordSession({ mode: 'learn', total: 3, correct: 2 });
  const r = fakeRemote('user-a');
  s.attachRemote(r);
  assert.strictEqual(s.tier(), 'account');
  assert.strictEqual(s.userId(), 'user-a');
  const out = await s.sync();
  assert.deepStrictEqual([out.ok, out.pushed], [true, 3 + 1 + 1]);
  assert.strictEqual(r.db.states.size, 3);
  assert.strictEqual(r.db.records.size, 1);
  assert.strictEqual(r.db.sessions.length, 1);
  const again = await s.sync();
  assert.deepStrictEqual([again.ok, again.pushed], [true, 0], 'nothing left to push');
});

test('only changed cards are pushed after the first sync', async () => {
  const clk = { t: 100 }, s = newStore(null, clk), r = fakeRemote('user-a');
  s.attachRemote(r);
  s.grade(card(1), 'good'); s.grade(card(2), 'good');
  await s.sync();
  r.db.calls.length = 0;
  clk.t = 200; s.grade(card(2), 'good');
  const out = await s.sync();
  assert.strictEqual(out.pushed, 1);
  assert.ok(r.db.calls.includes('pushStates:1'));
});

test('a newer remote state wins; a newer local state is kept and pushed', async () => {
  const clk = { t: 1000 }, s = newStore(null, clk), r = fakeRemote('user-a');
  s.attachRemote(r);
  s.grade(card(1), 'good');                       // local updated = 1000
  s.grade(card(2), 'good');
  await s.sync();
  // another device reviews card 1 later and card 2 earlier than this device did
  const remote1 = Object.assign({}, r.db.states.get('en:vocab:w1').state, { box: 4, updated: 5000 });
  const remote2 = Object.assign({}, r.db.states.get('en:vocab:w2').state, { box: 0, updated: 10 });
  r.pushStates([remote1, remote2]);
  clk.t = 6000;
  const out = await s.sync();
  assert.strictEqual(out.ok, true);
  assert.strictEqual(s.getState('en:vocab:w1').box, 4, 'newer remote wins');
  assert.strictEqual(s.getState('en:vocab:w2').box, 1, 'newer local is kept');
  assert.strictEqual(out.merged, 1);
});

test('merged remote rows are not pushed straight back', async () => {
  const clk = { t: 10 }, s = newStore(null, clk), r = fakeRemote('user-a');
  r.pushStates([Object.assign(sched.newState('en:vocab:w9'), { seen: 2, box: 2, updated: 99, lang: 'en', kind: 'vocab' })]);
  s.attachRemote(r);
  const out = await s.sync();
  assert.deepStrictEqual([out.merged, out.pushed], [1, 0]);
  assert.strictEqual(s.getState('en:vocab:w9').box, 2);
});

test('the pull cursor advances so the next sync only fetches new rows', async () => {
  const s = newStore(null, { t: 1 }), r = fakeRemote('user-a');
  r.pushStates([Object.assign(sched.newState('a'), { seen: 1, updated: 5 })]);
  s.attachRemote(r);
  assert.strictEqual((await s.sync()).merged, 1);
  assert.strictEqual((await s.sync()).merged, 0);
  r.pushStates([Object.assign(sched.newState('b'), { seen: 1, updated: 6 })]);
  assert.strictEqual((await s.sync()).merged, 1);
});

test('records merge by newest timestamp', async () => {
  const clk = { t: 100 }, s = newStore(null, clk), r = fakeRemote('user-a');
  s.putBest('match:x', 9000, true);               // local, updated 100
  s.attachRemote(r);
  r.pushRecords([{ key: 'match:x', value: 6000, updated: 500 }, { key: 'match:y', value: 1, updated: 1 }]);
  await s.sync();
  assert.strictEqual(s.best('match:x'), 6000);
  assert.strictEqual(s.best('match:y'), 1);
});

test('a failed sync keeps everything dirty and reports the error; a retry succeeds', async () => {
  const s = newStore(null, { t: 1 }), r = fakeRemote('user-a');
  s.attachRemote(r);
  s.grade(card(1), 'good');
  r.db.fail = 'network down';
  const events = [];
  s.on('sync', e => events.push(e.status));
  const bad = await s.sync();
  assert.deepStrictEqual([bad.ok, bad.error], [false, 'network down']);
  assert.strictEqual(s.lastSync().ok, false);
  assert.deepStrictEqual(events, ['start', 'error']);
  assert.strictEqual(s.getState('en:vocab:w1').seen, 1, 'local progress is untouched');
  r.db.fail = null;
  const good = await s.sync();
  assert.deepStrictEqual([good.ok, good.pushed], [true, 1]);
  assert.strictEqual(r.db.states.size, 1);
});

test('concurrent sync calls share one run', async () => {
  const s = newStore(null, { t: 1 }), r = fakeRemote('user-a');
  s.attachRemote(r); s.grade(card(1), 'good');
  const [a, b] = await Promise.all([s.sync(), s.sync()]);
  assert.strictEqual(a, b);
  assert.strictEqual(r.db.calls.filter(c => c === 'pullStates').length, 1);
});

/* ── account switching ─────────────────────────────────────────── */

test('a different account on the same browser never receives the previous learner\'s progress', async () => {
  const storage = storeLib.memoryStorage(), clk = { t: 1 };
  const a = newStore(storage, clk), ra = fakeRemote('user-a');
  a.attachRemote(ra); a.grade(card(1), 'good'); await a.sync(); a.flush();

  const b = newStore(storage, clk), rb = fakeRemote('user-b');
  b.attachRemote(rb);
  assert.strictEqual(b.getState('en:vocab:w1'), null, "user A's data is dropped");
  await b.sync();
  assert.strictEqual(rb.db.states.size, 0, 'nothing of A is pushed to B');
  assert.strictEqual(ra.db.states.size, 1, "A's remote copy is untouched");
});

test('the same account logging in again keeps its local copy', async () => {
  const storage = storeLib.memoryStorage(), clk = { t: 1 };
  const a = newStore(storage, clk), r = fakeRemote('user-a');
  a.attachRemote(r); a.grade(card(1), 'good'); await a.sync(); a.flush();
  const again = newStore(storage, clk);
  again.attachRemote(r);
  assert.strictEqual(again.getState('en:vocab:w1').seen, 1);
});

test('logging out returns to the free tier but keeps the local data', async () => {
  const s = newStore(null, { t: 1 }), r = fakeRemote('user-a'), tiers = [];
  s.on('tier', e => tiers.push(e.tier));
  s.attachRemote(r); s.grade(card(1), 'good');
  s.detachRemote();
  assert.strictEqual(s.tier(), 'free');
  assert.strictEqual(s.getState('en:vocab:w1').seen, 1);
  assert.deepStrictEqual(tiers, ['account', 'free']);
  assert.strictEqual((await s.sync()).reason, 'free');
});

/* ── legacy import ─────────────────────────────────────────────── */

test('importLegacy brings old quiz SRS records into the new store once', () => {
  const legacy = storeLib.memoryStorage();
  legacy.setItem('cosy_srs_data', JSON.stringify({
    'en:kitchen': { lang: 'en', level: 'a2', item: { id: 'EN_A2_home_1', word: 'kitchen' }, repetition: 3, easeFactor: 2.1, interval: 6, nextReview: 9e12, lastReviewed: 1000 },
    'en:broken': { lang: 'en', item: null }
  }));
  const s = newStore(null, { t: 5 });
  assert.strictEqual(s.importLegacy(legacy), 1);
  const st = s.getState('en:vocab:en_a2_home_1');
  assert.deepStrictEqual([st.box, st.reps, st.interval, st.ease, st.level, st.kind], [3, 3, 6, 2.1, 'A2', 'vocab']);
  assert.strictEqual(s.importLegacy(legacy), 0, 'only once');
});

test('importLegacy never overwrites newer progress and tolerates garbage', () => {
  const legacy = storeLib.memoryStorage();
  legacy.setItem('cosy_srs_data', JSON.stringify({ k: { lang: 'en', item: { id: 'w1', word: 'w' }, repetition: 1 } }));
  const s = newStore(null, { t: 5 });
  s.grade(card(1), 'easy');
  const before = s.getState('en:vocab:w1').box;
  s.importLegacy(legacy);
  assert.strictEqual(s.getState('en:vocab:w1').box, before);
  const bad = storeLib.memoryStorage(); bad.setItem('cosy_srs_data', '%%%');
  assert.strictEqual(newStore(null, { t: 5 }).importLegacy(bad), 0);
});

/* ── runner ────────────────────────────────────────────────────── */

(async () => {
  for (const t of queue) {
    try { await t.fn(); n += 1; console.log('ok  ' + t.name); }
    catch (e) { console.error('FAIL ' + t.name + '\n' + (e && e.stack || e)); process.exitCode = 1; }
  }
  console.log('\n' + n + '/' + queue.length + ' study store tests passed.');
})();
