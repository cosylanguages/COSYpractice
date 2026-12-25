/**
 * _engine/study/loader.js
 *
 * Turns the data the site already loads into study cards.
 *   vocabulary  COSYdictionary, through the existing COSY.loadLanguageData() + gameUtils.getVocabPool()
 *   grammar     COSYmanuals data/grammar/confusions_<lang>.json (point cards and "fix the sentence" cards)
 *
 * All outside access (window, fetch) is injected, so the loader runs unchanged in Node tests.
 * Browser: window.COSYStudy.loader. Node: require().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else { var ns = root.COSYStudy = root.COSYStudy || {}; ns.loader = factory(ns.cards); }
})(typeof self !== 'undefined' ? self : this, function (cards) {
  'use strict';

  // Pinned to a COSYmanuals commit, like the other raw.githubusercontent references in this repo
  // (scripts/check-external-refs.js). Bump the sha to pick up new grammar data.
  var MANUALS_SHA = 'ec08a7b79db53e787876087e333c985df29fdfc8';
  var MANUALS_BASE = 'https://raw.githubusercontent.com/cosylanguages/COSYmanuals/' + MANUALS_SHA + '/data/grammar/';
  var LANGS = ['en', 'fr', 'it', 'ru', 'el'];
  var LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

  function create(env) {
    env = env || {};
    var win = env.win || (typeof window !== 'undefined' ? window : {});
    var doFetch = env.fetch || (typeof fetch === 'function' ? fetch.bind(typeof window !== 'undefined' ? window : undefined) : null);
    var base = env.manualsBase || win.COSY_MANUALS_BASE || MANUALS_BASE;
    var timeoutMs = env.timeoutMs || 12000;
    var grammarCache = {};

    function getJSON(url) {
      if (!doFetch) return Promise.reject(new Error('fetch is not available'));
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, timeoutMs) : null;
      return doFetch(url, ctl ? { signal: ctl.signal } : undefined).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).then(function (d) { if (timer) clearTimeout(timer); return d; },
        function (e) { if (timer) clearTimeout(timer); throw e; });
    }

    function levelId(level) {
      var short = cards.levelShort(level);
      if (!short) return 'all';
      return typeof win.levelShortToId === 'function' ? win.levelShortToId(short) : short.toLowerCase();
    }

    /**
     * Vocabulary cards for a language, level ("A1".."C2" or "all") and theme ("all" or a theme id).
     * Resolves to { cards, themes } where themes lists the themes present, for the theme picker.
     */
    function loadVocab(opts) {
      opts = opts || {};
      var lang = String(opts.lang || 'en').toLowerCase();
      var id = levelId(opts.level);
      var theme = opts.theme && opts.theme !== 'all' ? opts.theme : 'all';
      var core = win.COSY, utils = win.gameUtils;
      if (!core || typeof core.loadLanguageData !== 'function' || !utils || typeof utils.getVocabPool !== 'function') {
        return Promise.reject(new Error('Vocabulary loader is not available'));
      }
      return Promise.resolve(core.loadLanguageData(lang, id, 'all', 'all')).then(function () {
        // themes are read before the theme filter so the picker keeps showing every theme of the level
        var all = utils.getVocabPool(lang, id, 'all', 'all', { excludeExtra: true });
        var themes = {};
        all.forEach(function (it) { var t = it && (it.theme || it._raw_theme); if (t) themes[t] = (themes[t] || 0) + 1; });
        var pool = theme === 'all' ? all : utils.getVocabPool(lang, id, theme, 'all', { excludeExtra: true });
        var list = cards.attachAccepted(cards.dedupe(pool.map(function (it) { return cards.fromVocabItem(it, lang); }).filter(Boolean)));
        return {
          cards: list,
          themes: Object.keys(themes).sort().map(function (t) { return { id: t, count: themes[t] }; })
        };
      });
    }

    /** Grammar cards (points and sentence fixes) for a language and level. */
    function loadGrammar(opts) {
      opts = opts || {};
      var lang = String(opts.lang || 'en').toLowerCase();
      if (LANGS.indexOf(lang) < 0) return Promise.resolve({ cards: [], themes: [] });
      var p = grammarCache[lang];
      if (!p) {
        p = grammarCache[lang] = getJSON(base + 'confusions_' + lang + '.json');
        p.catch(function () { delete grammarCache[lang]; });   // a failed load can be retried
      }
      return p.then(function (json) {
        return { cards: cards.attachAccepted(cards.dedupe(cards.fromGrammarConfusions(json, lang, { level: opts.level }))), themes: [] };
      });
    }

    function load(opts) {
      return (opts && opts.kind === 'grammar') ? loadGrammar(opts) : loadVocab(opts);
    }

    return { load: load, loadVocab: loadVocab, loadGrammar: loadGrammar, levelId: levelId, base: base };
  }

  return { create: create, MANUALS_BASE: MANUALS_BASE, MANUALS_SHA: MANUALS_SHA, LANGS: LANGS, LEVELS: LEVELS };
});
