#!/usr/bin/env node
'use strict';

// Card loader: COSYdictionary vocabulary through the page's own helpers, COSYmanuals grammar over fetch.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const loaderLib = require('../_engine/study/loader.js');

let n = 0;
const queue = [];
function test(name, fn) { queue.push({ name, fn }); }

const VOCAB = [
  { id: 'EN_A1_home_1', word: 'kitchen', level: 'starter', theme: 'home', definitions: [{ text: 'a room for cooking' }] },
  { id: 'EN_A1_home_2', word: 'bedroom', level: 'starter', theme: 'home', definitions: [{ text: 'a room for sleeping' }] },
  { id: 'EN_A1_food_1', word: 'bread', level: 'starter', theme: 'food', definitions: ['baked flour food'] },
  { id: 'EN_A2_food_2', word: 'recipe', level: 'elementary', theme: 'food', definitions: [{ text: 'instructions for cooking' }] },
  { id: 'EN_A1_x_1', word: 'broken', level: 'starter', theme: 'home' },                     // no meaning: dropped
  { id: 'EN_A1_home_1', word: 'kitchen', level: 'starter', theme: 'home', definitions: [{ text: 'a room for cooking' }] }  // duplicate
];

function fakeWindow() {
  const calls = [];
  return {
    calls,
    levelShortToId: s => ({ A1: 'starter', A2: 'elementary', B1: 'intermediate' })[s] || 'starter',
    COSY: { loadLanguageData: (...a) => { calls.push(['load', ...a]); return Promise.resolve([]); } },
    gameUtils: {
      getVocabPool: (lang, level, theme) => {
        calls.push(['pool', lang, level, theme]);
        return VOCAB.filter(v => (level === 'all' || v.level === level) && (theme === 'all' || v.theme === theme));
      }
    }
  };
}

test('vocabulary: loads through the page helpers and builds unique cards', async () => {
  const win = fakeWindow(), L = loaderLib.create({ win });
  const out = await L.loadVocab({ lang: 'EN', level: 'A1' });
  assert.deepStrictEqual(out.cards.map(c => c.term).sort(), ['bedroom', 'bread', 'kitchen']);
  assert.ok(out.cards.every(c => c.kind === 'vocab' && c.lang === 'en'));
  assert.deepStrictEqual(win.calls[0], ['load', 'en', 'starter', 'all', 'all']);
});

test('vocabulary: the theme list covers the level, the cards respect the chosen theme', async () => {
  const L = loaderLib.create({ win: fakeWindow() });
  const out = await L.loadVocab({ lang: 'en', level: 'A1', theme: 'food' });
  assert.deepStrictEqual(out.cards.map(c => c.term), ['bread']);
  assert.deepStrictEqual(out.themes.map(t => t.id), ['food', 'home']);
});

test('vocabulary: "all" levels and the level id mapping', async () => {
  const win = fakeWindow(), L = loaderLib.create({ win });
  assert.strictEqual(L.levelId('all'), 'all');
  assert.strictEqual(L.levelId(undefined), 'all');
  assert.strictEqual(L.levelId('A2'), 'elementary');
  const out = await L.loadVocab({ lang: 'en', level: 'all' });
  assert.strictEqual(out.cards.length, 4);
});

test('vocabulary: a page without the loaders reports a clear error', async () => {
  await assert.rejects(loaderLib.create({ win: {} }).loadVocab({ lang: 'en' }), /not available/);
});

const GRAMMAR_DIR = process.env.COSYMANUALS_GRAMMAR_DIR;
const SAMPLE = {
  language: 'en',
  levels: { a: [
    { id: 'a-vs-an', level: 'A1', point: 'a vs an', core_difference: 'sound decides', common_mistakes: ['❌ a hour → ✓ an hour'] },
    { id: 'for-since', level: 'B1', point: 'for vs since', core_difference: 'duration vs start', common_mistakes: [] }
  ] }
};

function fakeFetch(map, log) {
  return (url) => {
    (log || []).push(url);
    if (!(url in map)) return Promise.resolve({ ok: false, status: 404, json: () => Promise.reject(new Error('404')) });
    const v = map[url];
    return typeof v === 'function' ? v() : Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(v) });
  };
}

test('grammar: fetches the pinned COSYmanuals file and filters by level', async () => {
  const log = [], url = loaderLib.MANUALS_BASE + 'confusions_en.json';
  const L = loaderLib.create({ fetch: fakeFetch({ [url]: SAMPLE }, log), win: {} });
  const all = await L.loadGrammar({ lang: 'en' });
  assert.deepStrictEqual(all.cards.map(c => c.kind).sort(), ['fix', 'grammar', 'grammar']);
  const a1 = await L.loadGrammar({ lang: 'en', level: 'A1' });
  assert.deepStrictEqual(a1.cards.map(c => c.kind).sort(), ['fix', 'grammar']);
  assert.deepStrictEqual(log, [url], 'second call is served from the cache');
  assert.ok(/\/[0-9a-f]{40}\/data\/grammar\/$/.test(loaderLib.MANUALS_BASE), 'URL is pinned to a commit');
});

test('grammar: a failed fetch rejects and can be retried', async () => {
  const url = loaderLib.MANUALS_BASE + 'confusions_fr.json';
  let up = false;
  const L = loaderLib.create({
    win: {},
    fetch: (u) => up ? Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(SAMPLE) }) : Promise.resolve({ ok: false, status: 503, json: () => Promise.reject() })
  });
  await assert.rejects(L.loadGrammar({ lang: 'fr' }), /HTTP 503/);
  up = true;
  assert.strictEqual((await L.loadGrammar({ lang: 'fr' })).cards.length, 3);
  assert.ok(url.endsWith('confusions_fr.json'));
});

test('grammar: unsupported languages give an empty deck without a request', async () => {
  const log = [], L = loaderLib.create({ win: {}, fetch: fakeFetch({}, log) });
  assert.deepStrictEqual((await L.loadGrammar({ lang: 'de' })).cards, []);
  assert.strictEqual(log.length, 0);
});

test('grammar: the base URL can be overridden for self-hosting and tests', async () => {
  const log = [];
  const L = loaderLib.create({ win: { COSY_MANUALS_BASE: 'https://example.test/g/' }, fetch: fakeFetch({ 'https://example.test/g/confusions_en.json': SAMPLE }, log) });
  assert.strictEqual((await L.loadGrammar({ lang: 'en' })).cards.length, 3);
  assert.deepStrictEqual(log, ['https://example.test/g/confusions_en.json']);
});

test('load() routes by kind', async () => {
  const url = loaderLib.MANUALS_BASE + 'confusions_en.json';
  const L = loaderLib.create({ win: fakeWindow(), fetch: fakeFetch({ [url]: SAMPLE }) });
  assert.strictEqual((await L.load({ kind: 'grammar', lang: 'en' })).cards[0].kind, 'grammar');
  assert.strictEqual((await L.load({ kind: 'vocab', lang: 'en', level: 'A1' })).cards[0].kind, 'vocab');
});

test('a slow server is aborted by the timeout', async () => {
  const L = loaderLib.create({
    win: {}, timeoutMs: 20,
    fetch: (u, o) => new Promise((res, rej) => { o.signal.addEventListener('abort', () => rej(new Error('aborted'))); })
  });
  await assert.rejects(L.loadGrammar({ lang: 'en' }), /aborted/);
});

if (GRAMMAR_DIR && fs.existsSync(GRAMMAR_DIR)) {
  test('real COSYmanuals files (set COSYMANUALS_GRAMMAR_DIR) produce valid, unique cards', async () => {
    for (const lang of loaderLib.LANGS) {
      const json = JSON.parse(fs.readFileSync(path.join(GRAMMAR_DIR, 'confusions_' + lang + '.json'), 'utf8'));
      const L = loaderLib.create({ win: {}, fetch: () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(json) }) });
      const { cards: list } = await L.loadGrammar({ lang });
      assert.ok(list.length > 0, lang);
      assert.strictEqual(new Set(list.map(c => c.id)).size, list.length, lang + ' ids unique');
      list.forEach(c => assert.ok(c.term && c.definition, lang + ' ' + c.id));
    }
  });
}

(async () => {
  for (const t of queue) {
    try { await t.fn(); n += 1; console.log('ok  ' + t.name); }
    catch (e) { console.error('FAIL ' + t.name + '\n' + (e && e.stack || e)); process.exitCode = 1; }
  }
  console.log('\n' + n + '/' + queue.length + ' study loader tests passed.');
})();
