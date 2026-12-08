#!/usr/bin/env node
'use strict';

// Boot: which tier a learner lands on, and that the sign-in library is only fetched when needed.
const assert = require('assert');
const boot = require('../_engine/study/boot.js');
const storeLib = require('../_engine/study/store.js');

let n = 0;
const queue = [];
function test(name, fn) { queue.push({ name, fn }); }

const KEY = 'a'.repeat(40);
const CFG = { url: 'https://abcd1234.supabase.co', anonKey: KEY };

function fakeStorage(init) {
  const m = Object.assign({}, init || {});
  return {
    get length() { return Object.keys(m).length; },
    key: i => Object.keys(m)[i] || null,
    getItem: k => (k in m ? m[k] : null),
    setItem: (k, v) => { m[k] = String(v); },
    removeItem: k => { delete m[k]; }
  };
}

/** A window plus a document that records every script the page tries to add. */
function fakeEnv(opts) {
  opts = opts || {};
  const scripts = [];
  const win = { localStorage: fakeStorage(opts.storage), COSY_SUPABASE_CONFIG: opts.config };
  const doc = {
    head: { appendChild(s) { scripts.push(s); setTimeout(() => {
      if (opts.scriptFails) { s.onerror(); return; }
      win.supabase = { createClient: (url, key) => { win.created = { url, key }; return opts.client || fakeClient(opts.session); } };
      s.onload();
    }, 0); } },
    createElement: () => ({})
  };
  const store = storeLib.createStudyStore({ local: storeLib.createLocalStore({ storage: storeLib.memoryStorage(), debounceMs: 0 }), autoSyncMs: -1 });
  return { win, doc, scripts, store, env: { win, doc, store, loader: {} } };
}

function fakeClient(session) {
  const rows = [];
  return {
    auth: { getSession: () => Promise.resolve({ data: { session } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
    from() {
      const b = { select: () => b, eq: () => b, gt: () => b, order: () => b, limit: () => b,
        upsert: r => { rows.push(...r); return Promise.resolve({ error: null }); },
        then: (res) => Promise.resolve({ data: [], error: null }).then(res) };
      return b;
    }
  };
}

test('isConfigured needs an https URL and a real-looking key', () => {
  assert.strictEqual(boot.isConfigured(CFG), true);
  assert.strictEqual(boot.isConfigured({ url: '', anonKey: '' }), false);
  assert.strictEqual(boot.isConfigured({ url: 'http://x.supabase.co', anonKey: KEY }), false);
  assert.strictEqual(boot.isConfigured({ url: 'not a url', anonKey: KEY }), false);
  assert.strictEqual(boot.isConfigured({ url: CFG.url, anonKey: 'short' }), false);
  assert.strictEqual(boot.isConfigured(undefined), false);
});

test('hasStoredSession looks for this project\'s auth token only', () => {
  const w = { localStorage: fakeStorage({ 'sb-abcd1234-auth-token': '{"x":1}' }) };
  assert.strictEqual(boot.hasStoredSession(w, CFG), true);
  assert.strictEqual(boot.hasStoredSession({ localStorage: fakeStorage({ 'sb-other-auth-token': '{}' }) }, CFG), false);
  assert.strictEqual(boot.hasStoredSession({ localStorage: fakeStorage({}) }, CFG), false);
  assert.strictEqual(boot.hasStoredSession({}, CFG), false, 'blocked storage is not an error');
});

test('free tier: nothing configured, so nothing is downloaded', async () => {
  const e = fakeEnv({ config: { url: '', anonKey: '' } });
  const app = boot.createApp(e.env);
  const info = await app.start();
  assert.deepStrictEqual([info.tier, info.reason, info.configured], ['free', 'not-configured', false]);
  assert.strictEqual(e.scripts.length, 0);
});

test('free tier: configured but nobody signed in, so the library is still not downloaded', async () => {
  const e = fakeEnv({ config: CFG });
  const info = await boot.createApp(e.env).start();
  assert.deepStrictEqual([info.tier, info.reason, info.configured], ['free', 'signed-out', true]);
  assert.strictEqual(e.scripts.length, 0);
});

test('account tier: a stored session loads the pinned, integrity-checked library and syncs', async () => {
  const session = { user: { id: 'user-1' } };
  const e = fakeEnv({ config: CFG, storage: { 'sb-abcd1234-auth-token': '{"x":1}' }, session });
  e.store.grade({ id: 'en:vocab:w1', lang: 'en', kind: 'vocab', level: 'A1' }, 'good');
  const app = boot.createApp(e.env);
  const seen = [];
  app.onInfo(i => seen.push(i.tier));
  const info = await app.start();
  assert.deepStrictEqual([info.tier, info.userId], ['account', 'user-1']);
  assert.strictEqual(e.scripts.length, 1);
  assert.strictEqual(e.scripts[0].src, boot.SUPABASE_JS.src);
  assert.ok(/^sha384-[A-Za-z0-9+/]{64}$/.test(e.scripts[0].integrity), 'sha384 integrity');
  assert.strictEqual(e.scripts[0].crossOrigin, 'anonymous');
  assert.ok(/@2\.\d+\.\d+\//.test(boot.SUPABASE_JS.src), 'version is pinned exactly');
  assert.deepStrictEqual(e.win.created, { url: CFG.url, key: KEY });
  assert.ok(seen.includes('account'));
});

test('a session whose token has no valid user falls back to free', async () => {
  const e = fakeEnv({ config: CFG, storage: { 'sb-abcd1234-auth-token': '{}' }, session: null });
  const info = await boot.createApp(e.env).start();
  assert.strictEqual(info.tier, 'free');
});

test('a library that fails to load leaves the learner on the free tier, with the error', async () => {
  const e = fakeEnv({ config: CFG, storage: { 'sb-abcd1234-auth-token': '{}' }, scriptFails: true });
  const info = await boot.createApp(e.env).start();
  assert.deepStrictEqual([info.tier, info.reason], ['free', 'error']);
  assert.ok(/sign-in library/.test(info.error));
});

test('a client provided by another COSY script is reused without loading anything', async () => {
  const e = fakeEnv({ config: { url: '', anonKey: '' } });
  e.win.COSY_SUPABASE = fakeClient({ user: { id: 'u-shared' } });
  const info = await boot.createApp(e.env).start();
  assert.deepStrictEqual([info.tier, info.userId], ['account', 'u-shared']);
  assert.strictEqual(e.scripts.length, 0);
});

test('start imports old quiz progress once and never throws on broken storage', async () => {
  const e = fakeEnv({ config: { url: '', anonKey: '' }, storage: { cosy_srs_data: JSON.stringify({ k: { lang: 'en', item: { id: 'w1', word: 'cat' }, repetition: 2 } }) } });
  await boot.createApp(e.env).start();
  assert.strictEqual(e.store.getState('en:vocab:w1').reps, 2);
  const broken = fakeEnv({ config: undefined });
  broken.win.localStorage = { get length() { throw new Error('denied'); }, getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() {}, key() { return null; } };
  const info = await boot.createApp(broken.env).start();
  assert.strictEqual(info.tier, 'free');
});

(async () => {
  for (const t of queue) {
    try { await t.fn(); n += 1; console.log('ok  ' + t.name); }
    catch (e) { console.error('FAIL ' + t.name + '\n' + (e && e.stack || e)); process.exitCode = 1; }
  }
  console.log('\n' + n + '/' + queue.length + ' study boot tests passed.');
})();
