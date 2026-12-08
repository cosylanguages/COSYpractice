/**
 * _engine/study/boot.js
 *
 * Creates the one study store of the page and decides which tier the learner is on.
 *
 *   free      no Supabase project configured, or nobody is signed in. Nothing leaves the browser and
 *             the Supabase library is never downloaded.
 *   account   a project is configured AND the learner has a Supabase session: the library is loaded
 *             (pinned, with an integrity hash), the store is attached to the adapter and synced.
 *
 * Browser: window.COSYStudy.boot.start() -> the app object, also kept on window.COSYStudy.app.
 * Node: require() and createApp(env) with fakes.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./cards.js'), require('./store.js'), require('./supabase-adapter.js'), require('./loader.js'));
  } else {
    var ns = root.COSYStudy = root.COSYStudy || {};
    ns.boot = factory(ns.cards, ns.store, ns.supabaseAdapter, ns.loader);
  }
})(typeof self !== 'undefined' ? self : this, function (cards, storeLib, adapter, loaderLib) {
  'use strict';

  // The exact UMD build that jsdelivr serves for this path (hash computed from the npm tarball).
  var SUPABASE_JS = {
    version: '2.119.2',
    src: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js',
    integrity: 'sha384-A97u3Qnt9GZHURO9YJZRe7VQgGUeFzcv6I1oIGnUTxQrCxnpQMwR0/G8F2zt9abZ'
  };

  /** A project URL (https) and an anon key are both present. */
  function isConfigured(cfg) {
    if (!cfg || String(cfg.anonKey || '').length <= 20) return false;
    try { return new URL(String(cfg.url)).protocol === 'https:'; } catch (e) { return false; }
  }

  /** True when this browser holds a Supabase session for the configured project (no network). */
  function hasStoredSession(win, cfg) {
    try {
      var host = new URL(cfg.url).hostname, ref = host.split('.')[0];
      var ls = win.localStorage;
      for (var i = 0; i < ls.length; i++) {
        var k = ls.key(i);
        if (k === 'sb-' + ref + '-auth-token' && ls.getItem(k)) return true;
      }
    } catch (e) { /* storage blocked */ }
    return false;
  }

  function loadScript(doc, spec) {
    return new Promise(function (resolve, reject) {
      var s = doc.createElement('script');
      s.src = spec.src; s.integrity = spec.integrity; s.crossOrigin = 'anonymous'; s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('Could not load the sign-in library')); };
      (doc.head || doc.documentElement).appendChild(s);
    });
  }

  function createApp(env) {
    env = env || {};
    var win = env.win || (typeof window !== 'undefined' ? window : {});
    var doc = env.doc || (typeof document !== 'undefined' ? document : null);
    var store = env.store || storeLib.createStudyStore({ now: env.now });
    var loader = env.loader || loaderLib.create({ win: win });
    var info = { tier: 'free', userId: null, reason: 'not-started', configured: false };
    var listeners = [];

    function setInfo(patch) {
      info = Object.assign({}, info, patch);
      listeners.slice().forEach(function (fn) { try { fn(info); } catch (e) { /* ignore */ } });
    }

    store.on('tier', function (e) { setInfo({ tier: e.tier, userId: store.userId() }); });

    function ensureClient() {
      if (win.COSY_SUPABASE) return Promise.resolve(win.COSY_SUPABASE);
      var cfg = win.COSY_SUPABASE_CONFIG;
      if (!isConfigured(cfg)) return Promise.resolve(null);
      setInfo({ configured: true });
      if (!hasStoredSession(win, cfg)) return Promise.resolve(null);       // nobody signed in: stay free, download nothing
      var ready = win.supabase && win.supabase.createClient ? Promise.resolve() : loadScript(doc, env.supabaseScript || SUPABASE_JS);
      return ready.then(function () {
        win.COSY_SUPABASE = win.supabase.createClient(String(cfg.url).replace(/\/+$/, ''), cfg.anonKey);
        return win.COSY_SUPABASE;
      });
    }

    var app = {
      store: store, loader: loader, cards: cards,
      info: function () { return Object.assign({}, info); },
      onInfo: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },
      SUPABASE_JS: SUPABASE_JS,
      /** Import old quiz progress, then try to reach the account tier. Never throws. */
      start: function () {
        try { store.importLegacy(win.localStorage ? storeLib.resilientStorage(win.localStorage) : undefined); } catch (e) { /* optional */ }
        return ensureClient().then(function (client) {
          if (!client) { setInfo({ tier: 'free', reason: info.configured ? 'signed-out' : 'not-configured' }); return info; }
          var getClient = function () { return client; };
          if (env.noWatch !== true) adapter.watchAuth(store, { getClient: getClient });
          return adapter.connect(store, { getClient: getClient }).then(function (r) { setInfo({ tier: r.tier, userId: r.userId, reason: r.reason || 'ok', error: r.error }); return info; });
        }).catch(function (e) {
          setInfo({ tier: store.tier(), reason: 'error', error: String(e && e.message || e) });
          return info;
        });
      },
      syncNow: function () { return store.sync(); }
    };
    return app;
  }

  function start() {
    var ns = (typeof window !== 'undefined' ? window : {}).COSYStudy;
    if (!ns) return null;
    if (!ns.app) { ns.app = createApp(); ns.ready = ns.app.start(); }
    return ns.app;
  }

  return { createApp: createApp, start: start, isConfigured: isConfigured, hasStoredSession: hasStoredSession, SUPABASE_JS: SUPABASE_JS };
});
