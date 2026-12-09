#!/usr/bin/env node
'use strict';

// Supabase adapter against a fake supabase-js client (no network, no keys).
const assert = require('assert');
const adapter = require('../_engine/study/supabase-adapter.js');
const sched = require('../_engine/study/scheduler.js');
const storeLib = require('../_engine/study/store.js');
const cards = require('../_engine/study/cards.js');

let n = 0;
const queue = [];
function test(name, fn) { queue.push({ name, fn }); }

/** Minimal supabase-js look-alike: from().select().eq().gt().order().limit() and from().upsert(). */
function fakeClient(opts) {
  opts = opts || {};
  const tables = {}, calls = [];
  let tick = 0;
  function table(name) { return tables[name] || (tables[name] = []); }
  const client = {
    tables, calls, failOn: null,
    from(name) {
      return {
        select() {
          const q = { filters: [], order: null, lim: Infinity };
          const b = {
            eq(c, v) { q.filters.push(r => r[c] === v); return b; },
            gt(c, v) { q.filters.push(r => String(r[c]) > String(v)); calls.push({ gt: v }); return b; },
            order(c) { q.order = c; return b; },
            limit(l) { q.lim = l; return b; },
            then(res, rej) {
              let out;
              if (client.failOn === name) out = { data: null, error: { message: 'permission denied' } };
              else {
                let rows = table(name).filter(r => q.filters.every(f => f(r)));
                if (q.order) rows = rows.slice().sort((a, b2) => String(a[q.order]).localeCompare(String(b2[q.order])));
                out = { data: rows.slice(0, q.lim), error: null };
              }
              return Promise.resolve(out).then(res, rej);
            }
          };
          return b;
        },
        upsert(rows, o) {
          calls.push({ upsert: name, n: rows.length, o });
          return {
            then(res, rej) {
              let out;
              if (client.failOn === name) out = { error: { message: 'row-level security' } };
              else {
                const keys = String(o.onConflict).split(',');
                rows.forEach(r => {
                  // like the real server: an ISO timestamp, strictly increasing per row
                  const row = Object.assign({}, r, { synced_at: new Date(Date.UTC(2026, 0, 1) + (++tick) * 1000).toISOString() });
                  const i = table(name).findIndex(x => keys.every(k => x[k] === r[k]));
                  if (i >= 0) { if (!o.ignoreDuplicates) table(name)[i] = row; } else table(name).push(row);
                });
                out = { error: null };
              }
              return Promise.resolve(out).then(res, rej);
            }
          };
        }
      };
    },
    auth: { session: null, getSession() { return Promise.resolve({ data: { session: client.auth.session } }); },
      onAuthStateChange(cb) { client.auth.cb = cb; return { data: { subscription: { unsubscribe() { client.auth.cb = null; } } } }; } }
  };
  return client;
}

function vocabCard(i) { return cards.fromVocabItem({ id: 'w' + i, word: 'word' + i, level: 'b1', definitions: ['m' + i] }, 'en'); }

test('create() requires a client and a user id', () => {
  assert.throws(() => adapter.create(null, { userId: 'u' }), /client is required/);
  assert.throws(() => adapter.create(fakeClient(), {}), /userId is required/);
});

test('state <-> row mapping round-trips every field', () => {
  const s = Object.assign(sched.review(sched.newState('en:vocab:w1'), 'good', 1700000000000), { lang: 'en', kind: 'vocab', level: 'B1', theme: 'home', starred: true });
  const row = adapter.stateToRow(s);
  assert.strictEqual(row.card_id, 'en:vocab:w1');
  assert.strictEqual(row.interval_days, s.interval);
  assert.strictEqual(row.due_ms, s.due);
  const back = adapter.rowToState(Object.assign({}, row));
  assert.deepStrictEqual(back, s);
});

test('rows respect the database constraints', () => {
  let s = sched.newState('x');
  for (let i = 0; i < 60; i++) s = sched.review(s, 'easy', i);
  const r = adapter.stateToRow(s);
  assert.ok(r.box >= 0 && r.box <= 5 && r.ease >= 1.3 && r.ease <= 4 && r.interval_days <= 365);
  const bad = adapter.stateToRow({ id: 'x', box: 7.9, ease: NaN, interval: 2.6 });
  assert.strictEqual(bad.ease, 2.5);
  assert.ok(Number.isInteger(bad.box) && Number.isInteger(bad.interval_days));
});

test('push then pull returns the same states and always scopes by user', async () => {
  const c = fakeClient(), mine = adapter.create(c, { userId: 'u1' }), other = adapter.create(c, { userId: 'u2' });
  const s1 = Object.assign(sched.review(sched.newState('a'), 'good', 5), { lang: 'en', kind: 'vocab', level: 'A1' });
  await mine.pushStates([s1]);
  await other.pushStates([Object.assign(sched.newState('z'), { seen: 1 })]);
  const out = await mine.pullStates(0);
  assert.strictEqual(out.rows.length, 1);
  assert.strictEqual(out.rows[0].id, 'a');
  assert.deepStrictEqual(out.rows[0], Object.assign({}, s1, { theme: null }));
  assert.ok(c.tables.study_card_state.every(r => r.user_id === 'u1' || r.user_id === 'u2'));
});

test('pull uses an epoch cursor first, then the last synced_at it saw', async () => {
  const c = fakeClient(), a = adapter.create(c, { userId: 'u1' });
  await a.pushStates([sched.newState('a'), sched.newState('b')]);
  const first = await a.pullStates(0);
  assert.strictEqual(c.calls.find(x => x.gt).gt, '1970-01-01T00:00:00.000Z');
  assert.strictEqual(first.rows.length, 2);
  const second = await a.pullStates(first.cursor);
  assert.strictEqual(second.rows.length, 0);
  assert.strictEqual(second.cursor, first.cursor, 'cursor is kept when nothing is new');
});

test('pull pages through large result sets', async () => {
  const c = fakeClient(), a = adapter.create(c, { userId: 'u1' });
  const list = [];
  for (let i = 0; i < adapter.PAGE * 2 + 30; i++) list.push(Object.assign(sched.newState('c' + i), { seen: 1 }));
  await a.pushStates(list);
  const out = await a.pullStates(0);
  assert.strictEqual(out.rows.length, list.length);
  assert.strictEqual(new Set(out.rows.map(r => r.id)).size, list.length);
});

test('push is batched', async () => {
  const c = fakeClient(), a = adapter.create(c, { userId: 'u1' });
  const list = [];
  for (let i = 0; i < 450; i++) list.push(sched.newState('c' + i));
  await a.pushStates(list);
  assert.deepStrictEqual(c.calls.filter(x => x.upsert).map(x => x.n), [200, 200, 50]);
});

test('sessions are pushed idempotently (a retry does not duplicate)', async () => {
  const c = fakeClient(), a = adapter.create(c, { userId: 'u1' });
  const s = { id: '11111111-1111-4111-8111-111111111111', mode: 'learn', startedAt: 1700000000000, durationMs: 4200, total: 10, correct: 8, meta: { level: 'A1' } };
  await a.pushSessions([s]); await a.pushSessions([s]);
  assert.strictEqual(c.tables.study_sessions.length, 1);
  const row = c.tables.study_sessions[0];
  assert.deepStrictEqual([row.mode, row.total, row.correct, row.duration_ms, row.user_id], ['learn', 10, 8, 4200, 'u1']);
  assert.strictEqual(row.started_at, '2023-11-14T22:13:20.000Z');
  assert.strictEqual(c.calls.find(x => x.upsert === 'study_sessions').o.ignoreDuplicates, true);
});

test('records round-trip', async () => {
  const c = fakeClient(), a = adapter.create(c, { userId: 'u1' });
  await a.pushRecords([{ key: 'match:x', value: 7300, updated: 123 }]);
  const out = await a.pullRecords(0);
  assert.deepStrictEqual([out.rows[0].key, out.rows[0].value, out.rows[0].updated], ['match:x', 7300, 123]);
});

test('database errors become readable exceptions', async () => {
  const c = fakeClient(), a = adapter.create(c, { userId: 'u1' });
  c.failOn = 'study_card_state';
  await assert.rejects(a.pullStates(0), /pull study_card_state: permission denied/);
  await assert.rejects(a.pushStates([sched.newState('a')]), /push study_card_state: row-level security/);
});

test('end to end: two devices of one account converge through the adapter', async () => {
  const c = fakeClient();
  const clock = { t: 1000 };
  function device() {
    const local = storeLib.createLocalStore({ storage: storeLib.memoryStorage(), debounceMs: 0 });
    const st = storeLib.createStudyStore({ local, now: () => clock.t, autoSyncMs: -1 });
    st.attachRemote(adapter.create(c, { userId: 'u1' }));
    return st;
  }
  const phone = device(), laptop = device();
  phone.grade(vocabCard(1), 'good'); phone.setStar(vocabCard(2), true);
  await phone.sync(); await laptop.sync();
  assert.strictEqual(laptop.getState('en:vocab:w1').seen, 1);
  assert.strictEqual(laptop.getState('en:vocab:w2').starred, true);
  clock.t = 2000;
  laptop.grade(vocabCard(1), 'good');
  await laptop.sync(); await phone.sync();
  assert.strictEqual(phone.getState('en:vocab:w1').reps, 2);
  assert.strictEqual(phone.getState('en:vocab:w1').box, 2);
});

test('connect(): no client or no session means the free tier, never an exception', async () => {
  const s = storeLib.createStudyStore({ local: storeLib.createLocalStore({ storage: storeLib.memoryStorage(), debounceMs: 0 }), autoSyncMs: -1 });
  assert.deepStrictEqual(await adapter.connect(s, { getClient: () => null }), { tier: 'free', userId: null, reason: 'no-client' });
  const c = fakeClient();
  assert.strictEqual((await adapter.connect(s, { getClient: () => c })).reason, 'signed-out');
  assert.strictEqual(s.tier(), 'free');
  const boom = { auth: { getSession() { return Promise.reject(new Error('offline')); } } };
  const r = await adapter.connect(s, { getClient: () => boom });
  assert.strictEqual(r.reason, 'error');
});

test('connect(): a signed-in user moves the store to the account tier and syncs', async () => {
  const c = fakeClient();
  c.auth.session = { user: { id: 'u9' } };
  const s = storeLib.createStudyStore({ local: storeLib.createLocalStore({ storage: storeLib.memoryStorage(), debounceMs: 0 }), autoSyncMs: -1 });
  s.grade(vocabCard(1), 'good');
  const r = await adapter.connect(s, { getClient: () => c });
  assert.deepStrictEqual([r.tier, r.userId], ['account', 'u9']);
  assert.strictEqual(c.tables.study_card_state.length, 1);
  assert.strictEqual(c.tables.study_card_state[0].user_id, 'u9');
});

test('watchAuth(): sign-out drops back to free, sign-in connects, unsubscribe stops listening', async () => {
  const c = fakeClient();
  const s = storeLib.createStudyStore({ local: storeLib.createLocalStore({ storage: storeLib.memoryStorage(), debounceMs: 0 }), autoSyncMs: -1 });
  const stop = adapter.watchAuth(s, { getClient: () => c });
  c.auth.session = { user: { id: 'u5' } };
  c.auth.cb('SIGNED_IN');
  await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(s.tier(), 'account');
  c.auth.session = null;
  c.auth.cb('SIGNED_OUT');
  assert.strictEqual(s.tier(), 'free');
  stop();
  assert.strictEqual(c.auth.cb, null);
  assert.strictEqual(typeof adapter.watchAuth(s, { getClient: () => null }), 'function');
});

(async () => {
  for (const t of queue) {
    try { await t.fn(); n += 1; console.log('ok  ' + t.name); }
    catch (e) { console.error('FAIL ' + t.name + '\n' + (e && e.stack || e)); process.exitCode = 1; }
  }
  console.log('\n' + n + '/' + queue.length + ' study supabase tests passed.');
})();
