/**
 * _engine/study/supabase-adapter.js
 *
 * Connects the study store to Supabase for logged-in learners. It only translates between the
 * store's plain objects and the rows of the study_* tables (see supabase/migrations/). It never
 * creates a client, reads a key or opens a session on its own: the caller passes in an already
 * signed-in supabase-js client, so nothing secret lives in this repository.
 *
 *   var remote = COSYStudy.supabaseAdapter.create(client, { userId });
 *   studyStore.attachRemote(remote);
 *
 * `connect()` is the convenience wrapper: it finds the client and the signed-in user, then attaches.
 * Browser: window.COSYStudy.supabaseAdapter. Node: require().
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.COSYStudy = root.COSYStudy || {}; root.COSYStudy.supabaseAdapter = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PAGE = 500;      // rows per request when pulling
  var BATCH = 200;     // rows per request when pushing
  var EPOCH = '1970-01-01T00:00:00.000Z';

  function fail(error, what) {
    var e = new Error((what ? what + ': ' : '') + (error && error.message ? error.message : String(error)));
    e.cause = error;
    return e;
  }
  function chunks(list, size) {
    var out = [];
    for (var i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    return out;
  }
  function cursorValue(c) { return c ? String(c) : EPOCH; }

  /* ── Row mapping ────────────────────────────────────────────── */

  function stateToRow(s) {
    return {
      card_id: s.id, lang: s.lang || null, kind: s.kind || null, level: s.level || null, theme: s.theme || null,
      box: s.box | 0, ease: Number(s.ease) || 2.5, interval_days: s.interval | 0, due_ms: Math.round(s.due || 0),
      reps: s.reps | 0, lapses: s.lapses | 0, correct: s.correct | 0, wrong: s.wrong | 0, seen: s.seen | 0,
      last_ms: Math.round(s.last || 0), starred: !!s.starred, updated_ms: Math.round(s.updated || 0)
    };
  }

  function rowToState(r) {
    return {
      id: r.card_id, lang: r.lang || undefined, kind: r.kind || undefined, level: r.level || null, theme: r.theme || null,
      box: r.box, ease: r.ease, interval: r.interval_days, due: Number(r.due_ms), reps: r.reps, lapses: r.lapses,
      correct: r.correct, wrong: r.wrong, seen: r.seen, last: Number(r.last_ms), starred: !!r.starred,
      updated: Number(r.updated_ms)
    };
  }

  function sessionToRow(s) {
    return {
      id: s.id, mode: s.mode, lang: s.lang || null,
      started_at: new Date(s.startedAt || Date.now()).toISOString(),
      duration_ms: Math.max(0, Math.round(s.durationMs || 0)),
      total: Math.max(0, s.total | 0), correct: Math.max(0, s.correct | 0), meta: s.meta || {}
    };
  }

  /* ── Adapter ────────────────────────────────────────────────── */

  function create(client, opts) {
    opts = opts || {};
    if (!client || typeof client.from !== 'function') throw new Error('A supabase-js client is required');
    var userId = opts.userId;
    if (!userId) throw new Error('userId is required (the signed-in user\'s id)');

    /** Page through rows newer than the cursor. Rows are ordered so the last one is the new cursor. */
    function pull(table, cursor, map) {
      var rows = [], last = cursor;
      function next(from) {
        return client.from(table).select('*').eq('user_id', userId).gt('synced_at', from)
          .order('synced_at', { ascending: true }).limit(PAGE).then(function (res) {
            if (res.error) throw fail(res.error, 'pull ' + table);
            var data = res.data || [];
            data.forEach(function (r) { rows.push(map(r)); });
            if (data.length) last = data[data.length - 1].synced_at;
            if (data.length === PAGE) return next(last);
            return { rows: rows, cursor: last };
          });
      }
      return next(cursorValue(cursor));
    }

    function push(table, rows, conflict, extra) {
      return chunks(rows, BATCH).reduce(function (p, part) {
        return p.then(function () {
          return client.from(table).upsert(part, Object.assign({ onConflict: conflict }, extra || {})).then(function (res) {
            if (res.error) throw fail(res.error, 'push ' + table);
          });
        });
      }, Promise.resolve());
    }

    return {
      userId: userId,
      pullStates: function (cursor) { return pull('study_card_state', cursor, rowToState); },
      pullRecords: function (cursor) {
        return pull('study_records', cursor, function (r) {
          return { key: r.key, value: r.value, updated: Number(r.updated_ms), synced_at: r.synced_at };
        });
      },
      pushStates: function (states) {
        return push('study_card_state', states.map(function (s) { return Object.assign({ user_id: userId }, stateToRow(s)); }), 'user_id,card_id');
      },
      pushRecords: function (records) {
        return push('study_records', records.map(function (r) {
          return { user_id: userId, key: r.key, value: r.value, updated_ms: Math.round(r.updated || 0) };
        }), 'user_id,key');
      },
      pushSessions: function (sessions) {
        return push('study_sessions', sessions.map(function (s) { return Object.assign({ user_id: userId }, sessionToRow(s)); }),
          'id', { ignoreDuplicates: true });
      }
    };
  }

  /* ── Wiring to the page (browser only) ──────────────────────── */

  /**
   * Find a signed-in supabase-js client and attach it to the study store.
   * The page (or a sibling COSY app on the same origin) provides the client as
   * `window.COSY_SUPABASE` or via `getClient()`; with no client or no session the learner simply
   * stays on the free tier. Returns { tier, userId } and never throws.
   */
  function connect(store, env) {
    env = env || {};
    var getClient = env.getClient || function () { return typeof window !== 'undefined' ? window.COSY_SUPABASE : null; };
    return Promise.resolve().then(function () {
      var client = getClient();
      if (!client || !client.auth || typeof client.auth.getSession !== 'function') return { tier: 'free', userId: null, reason: 'no-client' };
      return client.auth.getSession().then(function (res) {
        var session = res && res.data && res.data.session;
        if (!session || !session.user) { store.detachRemote(); return { tier: 'free', userId: null, reason: 'signed-out' }; }
        store.attachRemote(create(client, { userId: session.user.id }));
        return store.sync().then(function () { return { tier: 'account', userId: session.user.id }; });
      });
    }).catch(function (e) {
      return { tier: store.tier(), userId: store.userId(), reason: 'error', error: String(e && e.message || e) };
    });
  }

  /** Follow sign-in and sign-out for the life of the page. Returns an unsubscribe function. */
  function watchAuth(store, env) {
    env = env || {};
    var getClient = env.getClient || function () { return typeof window !== 'undefined' ? window.COSY_SUPABASE : null; };
    var client = getClient();
    if (!client || !client.auth || typeof client.auth.onAuthStateChange !== 'function') return function () {};
    var sub = client.auth.onAuthStateChange(function (event) {
      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') connect(store, env);
      else if (event === 'SIGNED_OUT') store.detachRemote();
    });
    var s = sub && sub.data && sub.data.subscription;
    return function () { if (s && s.unsubscribe) s.unsubscribe(); };
  }

  return { create: create, connect: connect, watchAuth: watchAuth, stateToRow: stateToRow, rowToState: rowToState, sessionToRow: sessionToRow, PAGE: PAGE };
});
