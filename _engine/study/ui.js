/**
 * _engine/study/ui.js
 *
 * The "Study modes" screen: pick what to study (language, vocabulary or grammar, level, theme), then
 * pick a mode. The modes themselves live in modes.js; this file only draws them and wires the keyboard.
 *
 * Rules this file keeps:
 *   - Card text comes from remote data, so it is only ever inserted with textContent / setAttribute.
 *   - Keyboard shortcuts are listened for on this section only, while a mode is open.
 *   - Every string goes through T(key, english) so the i18n files can translate it.
 *   - Progress is saved through app.store, which decides between "this device" and "your account".
 *
 * Browser: window.COSYStudy.ui.mount(rootElement, app).
 */
(function (root) {
  'use strict';
  var NS = root.COSYStudy = root.COSYStudy || {};

  var LANG_NAMES = { en: 'English', fr: 'Français', it: 'Italiano', ru: 'Русский', el: 'Ελληνικά' };
  var LEVELS = ['all', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  var PREFS_KEY = 'cosy_study_prefs';
  var MODE_INFO = [
    { id: 'flashcards', icon: '🃏', title: ['study.mode_flashcards', 'Flashcards'], desc: ['study.mode_flashcards_d', 'Flip cards and sort what you know from what you are still learning.'], min: 1 },
    { id: 'learn', icon: '🧠', title: ['study.mode_learn', 'Learn'], desc: ['study.mode_learn_d', 'Short rounds that adapt: choices first, then typing, until each card sticks.'], min: 1 },
    { id: 'review', icon: '🔁', title: ['study.mode_review', 'Review due'], desc: ['study.mode_review_d', 'Spaced repetition: only what is due today, plus a few new cards.'], min: 1 },
    { id: 'test', icon: '📝', title: ['study.mode_test', 'Test'], desc: ['study.mode_test_d', 'A graded mix of questions with a score and a review at the end.'], min: 4 },
    { id: 'match', icon: '⚡', title: ['study.mode_match', 'Match'], desc: ['study.mode_match_d', 'Race the clock to pair every word with its meaning.'], min: 3 },
    { id: 'write', icon: '⌨️', title: ['study.mode_write', 'Write'], desc: ['study.mode_write_d', 'Type the answer from memory. Missed cards come back.'], min: 1, needsTyping: true }
  ];

  function mount(rootEl, app, env) {
    env = env || {};
    var win = env.win || root, doc = env.doc || root.document;
    var C = NS.cards, S = NS.scheduler, M = NS.modes;
    var store = app.store, loader = app.loader;
    var now = env.now || Date.now;

    /* ── helpers ──────────────────────────────────────────────── */

    function T(key, fallback, params) {
      var s = (win.t && win.t(key)) || fallback;
      if (params) s = s.replace(/\{(\w+)\}/g, function (m, k) { return params[k] != null ? params[k] : m; });
      return s;
    }
    function h(tag, attrs) {
      var el = doc.createElement(tag), i, k, v;
      attrs = attrs || {};
      for (k in attrs) {
        v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, String(v));
      }
      for (i = 2; i < arguments.length; i++) append(el, arguments[i]);
      return el;
    }
    function append(el) {
      for (var n = 1; n < arguments.length; n++) {
        var kid = arguments[n];
        if (kid == null || kid === false) continue;
        if (Array.isArray(kid)) { kid.forEach(function (x) { append(el, x); }); continue; }
        el.appendChild(typeof kid === 'string' || typeof kid === 'number' ? doc.createTextNode(String(kid)) : kid);
      }
    }
    // Move focus a moment later: if it moves during a keypress (Enter), the key would also press the new button.
    function focusSoon(el) { if (el) setTimeout(function () { try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 150); }
    function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
    function btn(text, cls, onclick, extra) { return h('button', Object.assign({ type: 'button', class: 'st-btn ' + (cls || ''), text: text, onclick: onclick }, extra || {})); }
    function speak(text, lang) {
      try { if (win.gameUtils && win.gameUtils.speak) win.gameUtils.speak(text, lang); } catch (e) { /* speech is optional */ }
    }
    function canSpeak() { return !!(win.speechSynthesis && win.gameUtils && win.gameUtils.speak); }
    function fmtPts(n) { return Number.isInteger(n) ? String(n) : n.toFixed(1); }
    function fmtMs(ms) {
      var s = Math.max(0, ms) / 1000, m = Math.floor(s / 60);
      return (m ? m + ':' + String((s % 60).toFixed(1)).padStart(4, '0') : s.toFixed(1)) + (m ? '' : 's');
    }
    function loadPrefs() {
      try { return JSON.parse(win.localStorage.getItem(PREFS_KEY) || '{}') || {}; } catch (e) { return {}; }
    }
    function savePrefs() {
      try {
        win.localStorage.setItem(PREFS_KEY, JSON.stringify({ lang: st.lang, kind: st.kind, level: st.level, direction: st.direction, size: st.size, accents: st.accents }));
      } catch (e) { /* private mode */ }
    }

    /* ── state ────────────────────────────────────────────────── */

    var prefs = loadPrefs();
    var uiLang = (function () {
      try { return String(win.localStorage.getItem('cosy_last_language') || '').slice(0, 2).toLowerCase(); } catch (e) { return ''; }
    })();
    var st = {
      lang: LANG_NAMES[prefs.lang] ? prefs.lang : (LANG_NAMES[uiLang] ? uiLang : 'en'),
      kind: prefs.kind === 'grammar' ? 'grammar' : 'vocab',
      level: LEVELS.indexOf(prefs.level) >= 0 ? prefs.level : 'all',
      theme: 'all', direction: ['forward', 'reverse', 'mixed', 'audio'].indexOf(prefs.direction) >= 0 ? prefs.direction : 'forward',
      size: prefs.size === 'all' ? 'all' : (Number(prefs.size) || 20),
      accents: ['ignore', 'almost', 'strict'].indexOf(prefs.accents) >= 0 ? prefs.accents : 'almost',
      onlyStarred: false,
      cards: [], themes: [], loading: true, error: null, seq: 0,
      active: null
    };

    var els = {};

    /* ── shell ────────────────────────────────────────────────── */

    function build() {
      clear(rootEl);
      rootEl.classList.add('study-root');
      els.tier = h('div', { class: 'st-tier', role: 'status', 'aria-live': 'polite' });
      els.setup = h('div', { class: 'st-setup' });
      els.stats = h('div', { class: 'st-stats', 'aria-label': T('study.progress', 'Your progress') });
      els.grid = h('div', { class: 'st-grid' });
      els.opts = h('div', { class: 'st-opts' });
      els.home = h('div', { class: 'st-home' }, els.setup, els.stats, els.opts, els.grid);
      els.stage = h('div', { class: 'st-stage', hidden: true });
      append(rootEl,
        h('div', { class: 'st-head' },
          h('div', null,
            h('h2', { class: 'st-title', id: 'study-title', text: T('study.title', 'Study modes') }),
            h('p', { class: 'st-sub', text: T('study.subtitle', 'Flashcards, learn, test, match, write and spaced review.') })),
          els.tier),
        els.home, els.stage);
      renderSetup(); renderOpts(); renderTier(); renderHome();
    }

    function renderTier() {
      var info = app.info(), last = store.lastSync();
      clear(els.tier);
      if (store.tier() === 'account') {
        var msg;
        if (last.ok === false) msg = T('study.sync_failed', 'Sync failed. Your progress is safe on this device.');
        else if (last.ok) msg = T('study.synced', 'Synced to your account');
        else msg = T('study.syncing', 'Syncing…');
        append(els.tier, h('span', { class: 'st-pill st-pill-account', text: '☁️ ' + msg }));
        if (last.ok === false) append(els.tier, btn(T('study.retry', 'Retry'), 'st-link', function () { store.sync(); }));
      } else {
        append(els.tier, h('span', { class: 'st-pill', text: '💾 ' + T('study.saved_here', 'Saved on this device') }));
        if (info.configured) append(els.tier, h('span', { class: 'st-hint', text: T('study.signin_hint', 'Sign in to keep your progress on every device.') }));
      }
    }

    function field(labelText, control, id) {
      return h('div', { class: 'st-field' }, h('label', { class: 'st-label', for: id, text: labelText }), control);
    }
    function select(id, options, value, onchange) {
      var s = h('select', { id: id, class: 'st-select', onchange: function () { onchange(s.value); } });
      options.forEach(function (o) { s.appendChild(h('option', { value: o[0], text: o[1], selected: String(o[0]) === String(value) })); });
      return s;
    }

    function renderSetup() {
      clear(els.setup);
      var pills = h('div', { class: 'st-pills', role: 'group', 'aria-label': T('study.language', 'Language') });
      Object.keys(LANG_NAMES).forEach(function (code) {
        pills.appendChild(h('button', { type: 'button', class: 'st-pill-btn' + (code === st.lang ? ' on' : ''), 'aria-pressed': code === st.lang ? 'true' : 'false', text: LANG_NAMES[code],
          onclick: function () { if (st.lang !== code) { st.lang = code; st.theme = 'all'; savePrefs(); renderSetup(); refreshCards(); } } }));
      });
      var kind = h('div', { class: 'st-seg', role: 'group', 'aria-label': T('study.content', 'Content') });
      [['vocab', T('study.vocab', 'Vocabulary')], ['grammar', T('study.grammar', 'Grammar')]].forEach(function (o) {
        kind.appendChild(h('button', { type: 'button', class: 'st-seg-btn' + (st.kind === o[0] ? ' on' : ''), 'aria-pressed': st.kind === o[0] ? 'true' : 'false', text: o[1],
          onclick: function () { if (st.kind !== o[0]) { st.kind = o[0]; st.theme = 'all'; savePrefs(); renderSetup(); renderOpts(); refreshCards(); } } }));
      });
      var levelSel = select('study-level', LEVELS.map(function (l) { return [l, l === 'all' ? T('study.all_levels', 'All levels') : l]; }), st.level,
        function (v) { st.level = v; st.theme = 'all'; savePrefs(); refreshCards(); });
      var row = h('div', { class: 'st-row' },
        field(T('study.content', 'Content'), kind, 'study-kind'),
        field(T('study.level', 'Level'), levelSel, 'study-level'));
      if (st.kind === 'vocab') {
        var themeOpts = [['all', T('study.all_themes', 'All themes')]].concat(st.themes.map(function (t) { return [t.id, t.id.replace(/_/g, ' ') + ' (' + t.count + ')']; }));
        row.appendChild(field(T('study.theme', 'Theme'), select('study-theme', themeOpts, st.theme, function (v) { st.theme = v; refreshCards(true); }), 'study-theme'));
      }
      append(els.setup, field(T('study.language', 'Language'), pills, 'study-lang'), row,
        h('div', { class: 'st-count', id: 'study-count', 'aria-live': 'polite' }));
      renderCount();
    }

    function renderCount() {
      var c = rootEl.querySelector('#study-count');
      if (!c) return;
      c.className = 'st-count' + (st.error ? ' err' : '');
      c.textContent = '';
      if (st.loading) c.textContent = T('study.loading', 'Loading cards…');
      else if (st.error) {
        c.appendChild(doc.createTextNode(T('study.load_error', 'Could not load cards. Check your connection.') + ' '));
        c.appendChild(btn(T('study.retry', 'Retry'), 'st-link', function () { refreshCards(); }));
      } else c.textContent = T('study.cards_n', '{n} cards', { n: st.cards.length });
    }

    function renderOpts() {
      clear(els.opts);
      var dirs = [['forward', T('study.dir_forward', 'Term first')], ['reverse', T('study.dir_reverse', 'Meaning first')], ['mixed', T('study.dir_mixed', 'Mixed')]];
      if (st.kind === 'vocab') dirs.push(['audio', T('study.dir_audio', 'Listen first')]);
      if (!dirs.some(function (d) { return d[0] === st.direction; })) st.direction = 'forward';
      var sizes = [[10, '10'], [20, '20'], [30, '30'], ['all', T('study.all', 'All')]];
      var star = h('input', { type: 'checkbox', id: 'study-starred', onchange: function () { st.onlyStarred = star.checked; renderHome(); } });
      star.checked = st.onlyStarred;
      append(els.opts,
        field(T('study.direction', 'Start with'), select('study-dir', dirs, st.direction, function (v) { st.direction = v; savePrefs(); }), 'study-dir'),
        field(T('study.size', 'Cards per session'), select('study-size', sizes, st.size, function (v) { st.size = v === 'all' ? 'all' : Number(v); savePrefs(); }), 'study-size'),
        field(T('study.accents', 'Accents when typing'), select('study-accents', [['ignore', T('study.acc_ignore', 'Forgive accents')], ['almost', T('study.acc_almost', 'Warn about accents')], ['strict', T('study.acc_strict', 'Strict accents')]], st.accents, function (v) { st.accents = v; savePrefs(); }), 'study-accents'),
        h('label', { class: 'st-check', for: 'study-starred' }, star, h('span', { text: '★ ' + T('study.only_starred', 'Starred only') })));
    }

    function deck() {
      var starred = store.starredIds(st.cards);
      var list = st.onlyStarred ? st.cards.filter(function (c) { return starred.has(c.id); }) : st.cards;
      return { list: list, starred: starred };
    }
    function sizeOpt() { return st.size === 'all' ? 0 : st.size; }

    function renderHome() {
      var d = deck(), states = store.statesFor(d.list), stats = S.stats(d.list, states, now());
      clear(els.stats);
      [['new', T('study.s_new', 'New'), stats.new], ['learning', T('study.s_learning', 'Learning'), stats.learning],
        ['reviewing', T('study.s_reviewing', 'Reviewing'), stats.reviewing], ['mastered', T('study.s_mastered', 'Mastered'), stats.mastered]].forEach(function (s) {
        els.stats.appendChild(h('div', { class: 'st-stat st-' + s[0] }, h('b', { text: s[2] }), h('span', { text: s[1] })));
      });
      clear(els.grid);
      var typable = d.list.filter(function (c) { return c.canType; }).length;
      MODE_INFO.forEach(function (m) {
        var have = m.needsTyping ? typable : d.list.length;
        var off = st.loading || have < m.min;
        var extra = m.id === 'review' && !off ? stats.due : null;
        var why = off && !st.loading ? T('study.need_more', 'Needs at least {n} cards', { n: m.min }) : null;
        els.grid.appendChild(h('button', { type: 'button', class: 'st-mode' + (off ? ' off' : ''), disabled: off, 'data-mode': m.id, title: why, onclick: function () { open(m.id); } },
          h('span', { class: 'st-mode-ic', 'aria-hidden': 'true', text: m.icon }),
          h('span', { class: 'st-mode-t', text: T(m.title[0], m.title[1]) }),
          h('span', { class: 'st-mode-d', text: why || T(m.desc[0], m.desc[1]) }),
          extra != null ? h('span', { class: 'st-badge', text: T('study.due_n', '{n} due', { n: extra }) }) : null));
      });
    }

    function refreshCards(themeOnly) {
      var seq = ++st.seq;
      st.loading = true; st.error = null; renderCount(); renderHome();
      return loader.load({ kind: st.kind, lang: st.lang, level: st.level, theme: st.theme }).then(function (res) {
        if (seq !== st.seq) return;
        st.cards = res.cards;
        if (!themeOnly) st.themes = res.themes;
        st.loading = false;
        if (!themeOnly && st.kind === 'vocab') renderSetup(); else renderCount();
        renderHome();
      }, function (e) {
        if (seq !== st.seq) return;
        st.loading = false; st.error = e; st.cards = [];
        renderCount(); renderHome();
      });
    }

    /* ── stage plumbing ───────────────────────────────────────── */

    function close() {
      if (st.active) { try { st.active.destroy(); } catch (e) { /* ignore */ } st.active = null; }
      els.stage.hidden = true; clear(els.stage);
      els.home.hidden = false;
      renderHome(); renderTier();
      try { var b = els.grid.querySelector('.st-mode:not(.off)'); if (b) b.focus(); } catch (e) { /* ignore */ }
    }

    function open(modeId) {
      var info = MODE_INFO.filter(function (m) { return m.id === modeId; })[0];
      var d = deck();
      if (!info || !d.list.length) return;
      if (st.active) close();
      els.home.hidden = true; els.stage.hidden = false; clear(els.stage);
      var bar = h('div', { class: 'st-bar' },
        btn('← ' + T('study.back', 'Back'), 'st-ghost', close, { id: 'study-exit' }),
        h('div', { class: 'st-bar-t', text: T(info.title[0], info.title[1]) }),
        h('div', { class: 'st-meter', role: 'progressbar', 'aria-label': T('study.progress_bar', 'Progress'), 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, h('div', { class: 'st-meter-fill' })));
      var body = h('div', { class: 'st-body' });
      // One polite live region for the whole stage: new nodes with role=status are announced unreliably,
      // text changed inside an existing region is announced by every screen reader.
      var live = h('div', { class: 'st-sr', 'aria-live': 'polite', 'aria-atomic': 'true', id: 'study-live' });
      append(els.stage, bar, body, live);
      var meter = bar.querySelector('.st-meter'), fill = bar.querySelector('.st-meter-fill');
      var keyHandlers = [];
      var timers = [];
      var startedAt = now();
      var ctx = {
        body: body, cards: d.list, starred: d.starred, mode: modeId,
        setProgress: function (pct) {
          var p = Math.max(0, Math.min(100, Math.round(pct)));
          fill.style.width = p + '%'; meter.setAttribute('aria-valuenow', String(p));
        },
        onKey: function (fn) { keyHandlers = [fn]; },
        announce: function (msg) {
          live.textContent = '';
          timers.push(setTimeout(function () { live.textContent = msg; }, 60));
        },
        later: function (fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; },
        every: function (fn, ms) { var t = setInterval(fn, ms); timers.push(t); return t; },
        grade: function (card, g) { store.grade(card, g); },
        star: function (card, on) { store.setStar(card, on); },
        save: function (total, correct, meta) {
          store.recordSession({ mode: modeId, lang: st.lang, startedAt: startedAt, durationMs: now() - startedAt, total: total, correct: correct,
            meta: Object.assign({ kind: st.kind, level: st.level, theme: st.theme }, meta || {}) });
        },
        restart: function () { open(modeId); }
      };
      function onKeydown(e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        var tag = e.target && e.target.tagName;
        keyHandlers.forEach(function (fn) { fn(e, tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'); });
      }
      rootEl.addEventListener('keydown', onKeydown);
      // After an answer the focused field is disabled and focus falls back to the page: Esc must still leave the mode.
      function onDocEsc(e) { if (e.key === 'Escape' && !e.defaultPrevented && !rootEl.contains(e.target)) close(); }
      doc.addEventListener('keydown', onDocEsc);
      st.active = {
        destroy: function () {
          rootEl.removeEventListener('keydown', onKeydown);
          doc.removeEventListener('keydown', onDocEsc);
          timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
        }
      };
      var runner = RUNNERS[modeId];
      runner(ctx);
      var first = body.querySelector('[data-autofocus]') || body.querySelector('button, input');
      if (first) try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }

    function resultsScreen(ctx, o) {
      // o: { title, big, lines:[], buttons:[[text, cls, fn]], extra:node }
      clear(ctx.body);
      var box = h('div', { class: 'st-result' },
        h('h3', { text: o.title }),
        o.big ? h('div', { class: 'st-big', text: o.big }) : null,
        o.lines && o.lines.length ? h('ul', { class: 'st-lines' }, o.lines.map(function (l) { return h('li', { text: l }); })) : null,
        o.extra || null,
        h('div', { class: 'st-actions' }, (o.buttons || []).map(function (b, i) { return btn(b[0], b[1], b[2], i === 0 ? { 'data-autofocus': 'true' } : null); })));
      ctx.body.appendChild(box);
      ctx.announce(o.title + (o.big ? '. ' + o.big : ''));
      focusSoon(box.querySelector('[data-autofocus]'));
    }

    function configScreen(ctx, o) {
      clear(ctx.body);
      var form = h('form', { class: 'st-config', onsubmit: function (e) { e.preventDefault(); o.onStart(o.read()); } });
      o.fields.forEach(function (f) { form.appendChild(f); });
      form.appendChild(h('div', { class: 'st-actions' }, h('button', { type: 'submit', class: 'st-btn st-primary', text: o.startText || T('study.start', 'Start'), 'data-autofocus': 'true' })));
      ctx.body.appendChild(h('div', { class: 'st-config-wrap' }, h('h3', { text: o.title }), form));
    }

    /* ── shared pieces ────────────────────────────────────────── */

    function cardExtras(card) {
      return h('div', { class: 'st-extras' },
        card.emoji ? h('div', { class: 'st-emoji', 'aria-hidden': 'true', text: card.emoji }) : null,
        card.transcription ? h('div', { class: 'st-trans', text: card.transcription }) : null,
        card.example ? h('div', { class: 'st-example', text: card.example }) : null,
        card.hint ? h('div', { class: 'st-tip', text: '💡 ' + card.hint }) : null);
    }

    /** A button that reveals one more letter each time, writing it into `line`. Returns the button. */
    function hintButton(ask, line, input) {
      var b = h('button', { type: 'button', class: 'st-btn st-ghost', text: '\uD83D\uDCA1 ' + T('study.hint', 'Hint: first letter') });
      b.addEventListener('click', function () {
        var r = ask();
        if (!r) { b.disabled = true; return; }
        line.textContent = r.text;
        b.textContent = '\uD83D\uDCA1 ' + T('study.hint_more', 'More letters');
        if (r.level >= r.max) b.disabled = true;
        if (input) input.focus();
      });
      return b;
    }

    function typedPanel(q, h2) {
      // h2: { submit(text), skip(), lang }
      var input = h('input', { type: 'text', class: 'st-input', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false',
        'aria-label': T('study.your_answer', 'Your answer'), lang: st.lang, 'data-autofocus': 'true' });
      var hintLine = h('div', { class: 'st-hintline', 'aria-live': 'polite' });
      var hintBtn = hintButton(function () { return h2.hint && h2.hint(); }, hintLine, input);
      var form = h('form', { class: 'st-typed', onsubmit: function (e) { e.preventDefault(); if (input.value.trim()) h2.submit(input.value); } },
        h('div', { class: 'st-qlabel', text: T(q.labelKey, q.label) }),
        q.prompt ? h('div', { class: 'st-prompt', text: q.prompt }) : null,
        q.audio ? h('button', { type: 'button', class: 'st-btn st-listen', text: '🔊 ' + T('study.play', 'Play'), onclick: function () { speak(q.audio, st.lang); } }) : null,
        input,
        hintLine,
        h('div', { class: 'st-actions' },
          h('button', { type: 'submit', class: 'st-btn st-primary', text: T('study.check', 'Check') }),
          h2.hint && q.hintMax ? hintBtn : null,
          btn(T('study.dont_know', "Don't know"), 'st-ghost', function () { h2.skip(); })));
      if (q.audio) setTimeout(function () { speak(q.audio, st.lang); }, 150);
      return form;
    }

    function typedFeedback(res, handlers) {
      var kind = res.correct ? 'ok' : (res.close ? 'close' : 'bad');
      var title = res.correct ? (res.hinted ? T('study.correct_hint', 'Correct, with a hint') : T('study.correct', 'Correct!'))
        : (res.close ? (res.reason === 'accent' ? T('study.almost_accent', 'Almost. Check the accents.') : T('study.almost_typo', 'Almost. Small typo.')) : (res.reason === 'accent' ? T('study.accents_must', 'Not quite. The accents must match.') : T('study.not_quite', 'Not quite')));
      var box = h('div', { class: 'st-fb ' + kind },
        h('div', { class: 'st-fb-t', text: title }),
        !res.correct ? h('div', { class: 'st-fb-row' }, h('span', { text: T('study.you_wrote', 'You wrote') + ': ' }), h('b', { class: 'st-given', text: res.given || '—' })) : null,
        h('div', { class: 'st-fb-row' }, h('span', { text: T('study.answer', 'Answer') + ': ' }), h('b', { text: res.expected })),
        res.accepted && res.accepted.length ? h('div', { class: 'st-fb-row st-also' }, h('span', { text: T('study.also_accepted', 'Also accepted') + ': ' }), h('b', { text: res.accepted.join(', ') })) : null,
        h('div', { class: 'st-actions' },
          h('button', { type: 'button', class: 'st-btn st-primary', text: T('study.continue', 'Continue'), 'data-autofocus': 'true', onclick: handlers.next }),
          !res.correct && handlers.override && !(res.reason === 'accent' && st.accents === 'strict') ? btn(T('study.i_was_right', 'I was right'), 'st-ghost', handlers.override) : null));
      return box;
    }

    /* ── mode runners ─────────────────────────────────────────── */

    var RUNNERS = {};

    RUNNERS.flashcards = function (ctx) {
      var fc = M.createFlashcards(ctx.cards, { size: sizeOpt(), direction: st.direction, starred: ctx.starred, onGrade: ctx.grade });
      var total0 = fc.current() ? fc.current().total : 0;

      function draw() {
        var cur = fc.current();
        clear(ctx.body);
        if (!cur) return end();
        ctx.setProgress(cur.index * 100 / cur.total);
        var face = h('button', { type: 'button', class: 'st-fcard' + (cur.flipped ? ' flipped' : ''), 'data-autofocus': 'true',
          // The name carries the card text: a fixed label such as "Flip card" would hide it from screen readers.
          'aria-label': (cur.flipped ? T('study.back_side', 'Meaning') : T('study.front_side', 'Term')) + ': ' + (cur.flipped ? cur.back : cur.front) + '. ' + T('study.flip', 'Flip card'),
          onclick: function () { fc.flip(); draw(); } },
          h('span', { class: 'st-fcard-side', text: cur.flipped ? T('study.back_side', 'Meaning') : T('study.front_side', 'Term') }),
          h('span', { class: 'st-fcard-text', text: cur.flipped ? cur.back : cur.front }),
          cur.flipped ? cardExtras(cur.card) : null);
        append(ctx.body,
          h('div', { class: 'st-meta', text: (cur.index + 1) + ' / ' + cur.total + (cur.round > 1 ? ' · ' + T('study.round_n', 'Round {n}', { n: cur.round }) : '') }),
          face,
          h('div', { class: 'st-actions st-fc-actions' },
            btn('✗ ' + T('study.still_learning', 'Still learning') + ' (1)', 'st-bad', function () { answer(false); }),
            btn('✓ ' + T('study.know_it', 'Know it') + ' (2)', 'st-good', function () { answer(true); })),
          h('div', { class: 'st-tools' },
            btn('←', 'st-ghost', function () { fc.back(); draw(); }, { 'aria-label': T('study.previous', 'Previous card'), title: T('study.previous', 'Previous card') }),
            btn(cur.starred ? '★' : '☆', 'st-ghost' + (cur.starred ? ' on' : ''), function () { ctx.star(cur.card, fc.toggleStar()); draw(); },
              { 'aria-label': T('study.star', 'Star this card'), 'aria-pressed': cur.starred ? 'true' : 'false', title: T('study.star', 'Star this card') + ' (S)' }),
            canSpeak() ? btn('🔊', 'st-ghost', function () { speak(cur.card.speak || cur.card.term, st.lang); }, { 'aria-label': T('study.listen', 'Listen'), title: T('study.listen', 'Listen') + ' (L)' }) : null),
          h('div', { class: 'st-keys', text: T('study.keys_fc', 'Space: flip · 1/←: still learning · 2/→: know it · S: star · L: listen · Esc: back') }));
        var f = ctx.body.querySelector('[data-autofocus]'); if (f) f.focus({ preventScroll: true });
      }
      function answer(known) { fc.answer(known); draw(); }
      function end() {
        var s = fc.summary();
        ctx.setProgress(100);
        if (!ctx.saved) { ctx.saved = true; ctx.save(total0, s.known, { rounds: s.round }); }
        var lines = [T('study.known_n', 'Known: {n}', { n: s.known }), T('study.learning_n', 'Still learning: {n}', { n: s.learning })];
        resultsScreen(ctx, {
          title: s.learning ? T('study.round_done', 'Round complete') : T('study.all_known', 'You know them all!'),
          big: s.known + ' / ' + s.total, lines: lines,
          buttons: [].concat(s.learning ? [[T('study.keep_studying', 'Keep studying ({n})', { n: s.learning }), 'st-primary', function () { ctx.saved = false; fc.nextRound(); draw(); }]] : [],
            [[T('study.restart', 'Start over'), s.learning ? 'st-ghost' : 'st-primary', ctx.restart], [T('study.done', 'Done'), 'st-ghost', close]])
        });
      }
      ctx.onKey(function (e, typing) {
        if (typing || !fc.current()) return;
        if (e.key === ' ' || e.key === 'Enter') { if (e.target && e.target.closest && e.target.closest('button')) return; e.preventDefault(); fc.flip(); draw(); }
        else if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); answer(false); }
        else if (e.key === '2' || e.key === 'ArrowRight') { e.preventDefault(); answer(true); }
        else if (e.key === 's' || e.key === 'S') { var c = fc.current(); ctx.star(c.card, fc.toggleStar()); draw(); }
        else if (e.key === 'l' || e.key === 'L') { var c2 = fc.current(); speak(c2.card.speak || c2.card.term, st.lang); }
      });
      draw();
    };

    /** Shared "answer and feedback" screen for the typed question of Learn and Write. */
    function typedStep(ctx, q, api, after) {
      var slot = h('div', { class: 'st-slot' });
      var panel = typedPanel(q, {
        submit: function (text) { settle(api.answer(text)); },
        skip: function () { settle(api.skip ? api.skip() : api.answer('')); },
        hint: api.hint
      });
      var advanced = false;
      function go(r, extra) { if (advanced) return; advanced = true; after(r, extra); }
      function settle(res) {
        if (!res) return;
        clear(slot);
        panel.querySelectorAll('input,button').forEach(function (x) { x.disabled = true; });
        var node = typedFeedback(res, {
          next: function () { go(res); },
          override: api.override ? function () { var r = api.override(); go(Object.assign({}, res, { correct: true }), r); } : null
        });
        slot.appendChild(node);
        ctx.announce(Array.prototype.map.call(node.querySelectorAll('.st-fb-t, .st-fb-row'), function (x) { return x.textContent; }).join('. '));
        focusSoon(node.querySelector('[data-autofocus]'));
        if (res.correct) ctx.later(function () { go(res); }, 900);
      }
      return h('div', { class: 'st-qwrap' }, panel, slot);
    }

    function mcStep(ctx, q, answerFn, after) {
      var slot = h('div', { class: 'st-slot' });
      var opts = h('div', { class: 'st-opts-list', role: 'group', 'aria-label': T('study.choices', 'Choices') });
      var locked = false;
      function pick(i) {
        if (locked) return; locked = true;
        var res = answerFn(i), buttons = opts.querySelectorAll('button');
        buttons.forEach(function (b, k) {
          b.disabled = true;
          if (k === q.answerIndex) { b.classList.add('right'); b.appendChild(h('span', { class: 'st-sr', text: ' (' + T('study.sr_correct', 'correct answer') + ')' })); }
          else if (k === i) { b.classList.add('wrong'); b.appendChild(h('span', { class: 'st-sr', text: ' (' + T('study.sr_yours', 'your answer, wrong') + ')' })); }
        });
        if (res.correct) { slot.appendChild(h('div', { class: 'st-fb ok', text: T('study.correct', 'Correct!') })); ctx.announce(T('study.correct', 'Correct!')); ctx.later(function () { after(res); }, 700); }
        else {
          var nb = h('button', { type: 'button', class: 'st-btn st-primary', text: T('study.continue', 'Continue'), 'data-autofocus': 'true', onclick: function () { after(res); } });
          slot.appendChild(h('div', { class: 'st-fb bad' }, h('div', { class: 'st-fb-t', text: T('study.not_quite', 'Not quite') }), h('div', { class: 'st-actions' }, nb)));
          ctx.announce(T('study.not_quite', 'Not quite') + '. ' + T('study.answer', 'Answer') + ': ' + q.options[q.answerIndex]);
          focusSoon(nb);
        }
      }
      q.options.forEach(function (o, i) {
        opts.appendChild(h('button', { type: 'button', class: 'st-opt', onclick: function () { pick(i); } }, h('kbd', { text: String(i + 1) }), h('span', { text: o })));
      });
      ctx.onKey(function (e, typing) {
        if (typing) return;
        var n = parseInt(e.key, 10);
        if (n >= 1 && n <= q.options.length && !locked) { e.preventDefault(); pick(n - 1); }
        else if (e.key === 'Enter' && locked) { var b = slot.querySelector('button'); if (b) { e.preventDefault(); b.click(); } }
      });
      return h('div', { class: 'st-qwrap' },
        h('div', { class: 'st-qlabel', text: T(q.labelKey, q.label) }),
        q.prompt ? h('div', { class: 'st-prompt', text: q.prompt }) : null, opts, slot);
    }

    RUNNERS.learn = function (ctx) {
      var l = M.createLearn(ctx.cards, { size: sizeOpt(), direction: st.direction, accents: st.accents, onGrade: ctx.grade });

      function progressBar() { var p = l.progress(); ctx.setProgress(p.total ? p.mastered * 100 / p.total : 0); return p; }

      function next() {
        clear(ctx.body);
        var status = l.status(), p = progressBar();
        if (status.phase === 'done') return finish();
        if (status.phase === 'round-end') return roundEnd(status);
        var q = l.question();
        if (!q) return finish();
        ctx.onKey(function () {});
        append(ctx.body, h('div', { class: 'st-meta', text: T('study.round_n', 'Round {n}', { n: status.round }) + ' · ' + T('study.mastered_of', '{a} of {b} learned', { a: p.mastered, b: p.total }) }));
        if (q.type === 'mc') {
          ctx.body.appendChild(mcStep(ctx, q, function (i) { return l.answer(i); }, next));
        } else if (q.type === 'write') {
          ctx.onKey(function () {});
          ctx.body.appendChild(typedStep(ctx, q, { answer: function (t) { return l.answer(t); }, hint: function () { return l.hint(); }, override: function () { return l.override(); } }, function () { next(); }));
        } else {
          var back = h('div', { class: 'st-slot' });
          var show = btn(T('study.show_answer', 'Show answer'), 'st-primary', function () {
            show.hidden = true;
            append(back, h('div', { class: 'st-answer', text: q.back }),
              h('div', { class: 'st-actions' }, btn('✗ ' + T('study.didnt_know', "I didn't know"), 'st-bad', function () { l.answer(false); next(); }),
                btn('✓ ' + T('study.knew_it', 'I knew it'), 'st-good', function () { l.answer(true); next(); })));
          }, { 'data-autofocus': 'true' });
          append(ctx.body, h('div', { class: 'st-qwrap' }, h('div', { class: 'st-qlabel', text: T(q.labelKey, q.label) }), h('div', { class: 'st-prompt', text: q.front }), show, back));
        }
        var f = ctx.body.querySelector('[data-autofocus]'); if (f) f.focus({ preventScroll: true });
      }

      function roundEnd(status) {
        var r = status.roundStats;
        resultsScreen(ctx, { title: T('study.round_done', 'Round complete'), big: r.correct + ' / ' + (r.correct + r.wrong),
          lines: [T('study.mastered_of', '{a} of {b} learned', { a: status.mastered, b: status.total })],
          buttons: [[T('study.next_round', 'Next round'), 'st-primary', function () { l.continueRound(); next(); }], [T('study.done', 'Done'), 'st-ghost', close]] });
      }

      function finish() {
        var s = l.summary();
        ctx.setProgress(100);
        ctx.save(s.total, s.total - s.missedCards.length, { rounds: s.rounds });
        var extra = s.missedCards.length ? h('div', { class: 'st-missed' }, h('h4', { text: T('study.tricky', 'Cards that tripped you up') }),
          h('ul', null, s.missedCards.map(function (c) { return h('li', null, h('b', { text: c.term }), ' — ', c.definition); }))) : null;
        resultsScreen(ctx, { title: T('study.learned_all', 'Everything learned!'), big: s.mastered + ' / ' + s.total, extra: extra,
          buttons: [[T('study.restart', 'Start over'), 'st-primary', ctx.restart], [T('study.done', 'Done'), 'st-ghost', close]] });
      }
      next();
    };

    RUNNERS.write = function (ctx) {
      var w = M.createWrite(ctx.cards, { size: sizeOpt(), direction: st.direction, accents: st.accents, onGrade: ctx.grade });
      function next() {
        clear(ctx.body);
        var q = w.question(), p = w.progress();
        ctx.setProgress(p.total ? p.done * 100 / p.total : 0);
        if (!q) return finish();
        append(ctx.body, h('div', { class: 'st-meta', text: p.done + ' / ' + p.total }));
        ctx.body.appendChild(typedStep(ctx, q, { answer: function (t) { return w.answer(t); }, hint: function () { return w.hint(); }, skip: function () { return w.skip(); }, override: function () { return w.override(); } }, function () { next(); }));
        var f = ctx.body.querySelector('[data-autofocus]'); if (f) f.focus({ preventScroll: true });
      }
      function finish() {
        var s = w.summary();
        ctx.setProgress(100);
        ctx.save(s.total, s.correct, { firstTry: s.firstTry });
        var extra = s.wrongCards.length ? h('div', { class: 'st-missed' }, h('h4', { text: T('study.to_revisit', 'To revisit') }),
          h('ul', null, s.wrongCards.map(function (c) { return h('li', null, h('b', { text: c.term }), ' — ', c.definition); }))) : null;
        resultsScreen(ctx, { title: T('study.write_done', 'Writing complete'), big: s.correct + ' / ' + s.total,
          lines: [T('study.first_try_n', 'Right first time: {n}', { n: s.firstTry })].concat(s.hinted ? [T('study.hinted_n', 'Answered with a hint: {n}', { n: s.hinted })] : []), extra: extra,
          buttons: [[T('study.restart', 'Start over'), 'st-primary', ctx.restart], [T('study.done', 'Done'), 'st-ghost', close]] });
      }
      ctx.onKey(function () {});
      next();
    };

    RUNNERS.review = function (ctx) {
      var states = store.statesFor(ctx.cards);
      var r = M.createReview(ctx.cards, states, { direction: st.direction === 'audio' ? 'forward' : st.direction, starred: ctx.starred, onGrade: ctx.grade, newLimit: 10, limit: 50, now: now });
      var total0 = r.counts.due + r.counts.fresh;

      function draw() {
        var cur = r.current();
        clear(ctx.body);
        if (!cur) return end();
        var done = r.summary().reviewed;
        ctx.setProgress(total0 ? Math.min(100, done * 100 / (done + cur.remaining)) : 100);
        var face = h('button', { type: 'button', class: 'st-fcard' + (cur.flipped ? ' flipped' : ''), 'data-autofocus': 'true',
          'aria-label': (cur.flipped ? T('study.back_side', 'Meaning') : T('study.front_side', 'Term')) + ': ' + (cur.flipped ? cur.back : cur.front) + '. ' + T('study.flip', 'Flip card'),
          onclick: function () { r.flip(); draw(); } },
          cur.isNew ? h('span', { class: 'st-badge', text: T('study.new', 'New') }) : null,
          h('span', { class: 'st-fcard-text', text: cur.flipped ? cur.back : cur.front }),
          cur.flipped ? cardExtras(cur.card) : null);
        append(ctx.body, h('div', { class: 'st-meta', text: T('study.left_n', '{n} left', { n: cur.remaining }) }), face);
        if (cur.flipped) {
          var labels = { again: T('study.g_again', 'Again'), hard: T('study.g_hard', 'Hard'), good: T('study.g_good', 'Good'), easy: T('study.g_easy', 'Easy') };
          append(ctx.body, h('div', { class: 'st-actions st-grades' }, S.GRADES.map(function (g, i) {
            return btn(labels[g] + ' · ' + S.formatInterval(cur.preview[g]) + ' (' + (i + 1) + ')', 'st-grade st-g-' + g, function () { r.grade(g); draw(); });
          })));
        } else {
          append(ctx.body, h('div', { class: 'st-actions' }, btn(T('study.show_answer', 'Show answer') + ' (Space)', 'st-primary', function () { r.flip(); draw(); })));
        }
        append(ctx.body, h('div', { class: 'st-tools' },
          btn(cur.starred ? '★' : '☆', 'st-ghost' + (cur.starred ? ' on' : ''), function () { ctx.star(cur.card, r.toggleStar()); draw(); }, { 'aria-label': T('study.star', 'Star this card'), 'aria-pressed': cur.starred ? 'true' : 'false' }),
          canSpeak() ? btn('🔊', 'st-ghost', function () { speak(cur.card.speak || cur.card.term, st.lang); }, { 'aria-label': T('study.listen', 'Listen') }) : null));
        var f = ctx.body.querySelector('[data-autofocus]'); if (f) f.focus({ preventScroll: true });
      }
      function end() {
        var s = r.summary();
        ctx.setProgress(100);
        if (s.reviewed) ctx.save(s.reviewed, s.reviewed - s.tally.again, { tally: s.tally });
        var caught = !s.reviewed;
        resultsScreen(ctx, {
          title: caught ? T('study.caught_up', 'All caught up!') : T('study.review_done', 'Review complete'),
          big: caught ? '✅' : String(s.reviewed),
          lines: caught ? [T('study.nothing_due', 'Nothing is due right now. Come back later, or try Learn for new cards.')]
            : [T('study.g_again', 'Again') + ': ' + s.tally.again, T('study.g_hard', 'Hard') + ': ' + s.tally.hard, T('study.g_good', 'Good') + ': ' + s.tally.good, T('study.g_easy', 'Easy') + ': ' + s.tally.easy],
          buttons: [[T('study.done', 'Done'), 'st-primary', close]] });
      }
      ctx.onKey(function (e, typing) {
        var cur = r.current();
        if (typing || !cur) return;
        if (e.key === ' ' || (e.key === 'Enter' && !cur.flipped)) { if (e.target && e.target.closest && e.target.closest('button')) return; e.preventDefault(); r.flip(); draw(); }
        else if (cur.flipped && ['1', '2', '3', '4'].indexOf(e.key) >= 0) { e.preventDefault(); r.grade(S.GRADES[Number(e.key) - 1]); draw(); }
        else if (e.key === 's' || e.key === 'S') { ctx.star(cur.card, r.toggleStar()); draw(); }
        else if (e.key === 'l' || e.key === 'L') speak(cur.card.speak || cur.card.term, st.lang);
      });
      draw();
    };

    RUNNERS.match = function (ctx) {
      var sel = h('select', { id: 'st-pairs', class: 'st-select' });
      [4, 6, 8, 10].filter(function (n) { return n <= ctx.cards.length || n === 4; }).forEach(function (n) { sel.appendChild(h('option', { value: n, text: n + ' ' + T('study.pairs', 'pairs'), selected: n === 6 })); });
      configScreen(ctx, {
        title: T('study.mode_match', 'Match'), fields: [field(T('study.how_many', 'How many pairs?'), sel, 'st-pairs')],
        read: function () { return { pairs: Number(sel.value) }; },
        onStart: function (o) { play(o.pairs); }
      });
      function play(pairs) {
        var game = M.createMatch(ctx.cards, { pairs: pairs, now: now, onGrade: ctx.grade });
        var key = 'match:' + st.lang + ':' + st.kind + ':' + st.level + ':' + st.theme + ':' + game.pairs;
        var timer = h('div', { class: 'st-timer', role: 'timer', 'aria-live': 'off', text: '0.0s' });
        var board = h('div', { class: 'st-board', role: 'group', 'aria-label': T('study.match_board', 'Match board: {n} pairs', { n: game.pairs }), style: 'grid-template-columns: repeat(' + (game.pairs > 6 ? 4 : 2) + ', minmax(0, 1fr))' });
        var nodes = {};
        game.tiles.forEach(function (t) {
          var b = h('button', { type: 'button', class: 'st-tile', text: t.text, 'data-side': t.side, 'aria-pressed': 'false', onclick: function () { pick(t); } });
          nodes[t.id] = b; board.appendChild(b);
          label(t);
        });
        clear(ctx.body); append(ctx.body, h('p', { class: 'st-sr', text: T('study.match_help', 'Pick a word, then pick its meaning. Matched pairs are removed.') }), timer, board);
        ctx.setProgress(0);
        var matched = 0;
        ctx.every(function () { if (!game.isDone()) timer.textContent = fmtMs(game.elapsed()); }, 100);
        // The visible text stays the name; the side and state are added so a screen reader hears them.
        function label(t, state) {
          var side = t.side === 'term' ? T('study.side_word', 'word') : T('study.side_meaning', 'meaning');
          nodes[t.id].setAttribute('aria-label', t.text + ', ' + side + (state ? ', ' + state : ''));
        }
        function resetSel() { Object.keys(nodes).forEach(function (id) { nodes[id].classList.remove('sel'); nodes[id].setAttribute('aria-pressed', 'false'); }); }
        function pick(t) {
          var res = game.pick(t.id);
          if (res.status === 'selected') {
            resetSel(); nodes[t.id].classList.add('sel'); nodes[t.id].setAttribute('aria-pressed', 'true');
            ctx.announce(T('study.sr_selected', 'Selected: {t}', { t: t.text }));
          } else if (res.status === 'deselected') {
            resetSel(); ctx.announce(T('study.sr_deselected', 'Selection cleared'));
          } else if (res.status === 'match' || res.status === 'done') {
            resetSel();
            res.tiles.forEach(function (x) { nodes[x.id].className = 'st-tile done'; nodes[x.id].disabled = true; label(x, T('study.sr_matched', 'matched')); });
            matched += 1; ctx.setProgress(matched * 100 / game.pairs);
            if (res.status === 'done') finish();
            else ctx.announce(T('study.sr_match', 'Matched. {n} pairs left', { n: game.pairs - matched }));
          } else if (res.status === 'mismatch') {
            resetSel();
            res.tiles.forEach(function (x) { nodes[x.id].className = 'st-tile wrong'; });
            ctx.announce(T('study.sr_mismatch', 'Not a match. Try again'));
            ctx.later(function () { res.tiles.forEach(function (x) { if (!nodes[x.id].disabled) nodes[x.id].className = 'st-tile'; }); }, 450);
          }
        }
        function finish() {
          var r = game.result(), prev = store.best(key), record = store.putBest(key, r.totalMs, true);
          timer.textContent = fmtMs(r.totalMs);
          ctx.announce(T('study.match_done', 'Matched!') + ' ' + fmtMs(r.totalMs));
          ctx.save(r.pairs, r.pairs - r.mistakes, { totalMs: r.totalMs, mistakes: r.mistakes });
          ctx.later(function () {
            resultsScreen(ctx, {
              title: record ? T('study.new_record', 'New best time!') : T('study.match_done', 'Matched!'), big: fmtMs(r.totalMs),
              lines: [T('study.mistakes_n', 'Mistakes: {n}', { n: r.mistakes }) + (r.penaltyMs ? ' (+' + fmtMs(r.penaltyMs) + ')' : ''),
                prev != null && !record ? T('study.best_time', 'Best time: {t}', { t: fmtMs(prev) }) : null].filter(Boolean),
              buttons: [[T('study.play_again', 'Play again'), 'st-primary', ctx.restart], [T('study.done', 'Done'), 'st-ghost', close]] });
          }, 500);
        }
        ctx.onKey(function () {});
      }
    };

    RUNNERS.test = function (ctx) {
      var maxQ = Math.min(30, ctx.cards.length);
      var countOpts = [5, 10, 20, 30].filter(function (n) { return n <= maxQ; });
      if (!countOpts.length || countOpts[countOpts.length - 1] < maxQ) countOpts.push(maxQ);
      var sel = h('select', { id: 'st-count', class: 'st-select' });
      countOpts.forEach(function (n) { sel.appendChild(h('option', { value: n, text: String(n), selected: n === Math.min(10, maxQ) || (n === countOpts[countOpts.length - 1] && maxQ < 10) })); });
      var types = [['mc', T('study.t_mc', 'Multiple choice')], ['tf', T('study.t_tf', 'True / false')], ['write', T('study.t_write', 'Written')], ['match', T('study.t_match', 'Matching')]];
      var checks = types.map(function (t) {
        var cb = h('input', { type: 'checkbox', value: t[0], id: 'st-t-' + t[0] }); cb.checked = true;
        return { cb: cb, node: h('label', { class: 'st-check', for: 'st-t-' + t[0] }, cb, h('span', { text: t[1] })) };
      });
      configScreen(ctx, {
        title: T('study.mode_test', 'Test'),
        fields: [field(T('study.questions', 'Questions'), sel, 'st-count'), h('div', { class: 'st-field' }, h('span', { class: 'st-label', text: T('study.question_types', 'Question types') }), h('div', { class: 'st-checks' }, checks.map(function (c) { return c.node; })))],
        read: function () {
          var chosen = checks.filter(function (c) { return c.cb.checked; }).map(function (c) { return c.cb.value; });
          return { total: Number(sel.value), types: chosen.length ? chosen : ['mc'] };
        },
        startText: T('study.start_test', 'Start test'),
        onStart: function (o) { paper(o); }
      });

      function paper(o) {
        var t = M.createTest(ctx.cards, { total: o.total, types: o.types, direction: st.direction === 'audio' ? 'forward' : st.direction, accents: st.accents, onGrade: ctx.grade });
        var inputs = {};
        var list = h('ol', { class: 'st-paper' });
        var submit = h('button', { type: 'button', class: 'st-btn st-primary', 'data-autofocus': 'true', onclick: function () { grade(); } });
        function updateSubmit() { var u = t.unanswered(); submit.textContent = u ? T('study.submit_n', 'Submit ({n} unanswered)', { n: u }) : T('study.submit', 'Submit test'); ctx.setProgress((t.questions.length - u) * 100 / t.questions.length); }

        t.questions.forEach(function (q) {
          var body = h('div', { class: 'st-qbody' });
          if (q.type === 'mc') {
            q.options.forEach(function (op, i) {
              var b = h('button', { type: 'button', class: 'st-opt', 'aria-pressed': 'false', onclick: function () {
                body.querySelectorAll('.st-opt').forEach(function (x) { x.classList.remove('picked'); x.setAttribute('aria-pressed', 'false'); });
                b.classList.add('picked'); b.setAttribute('aria-pressed', 'true'); t.answer(q.index, i); updateSubmit(); } }, h('span', { text: op }));
              body.appendChild(b);
            });
          } else if (q.type === 'tf') {
            [[true, T('study.true', 'True')], [false, T('study.false', 'False')]].forEach(function (o2) {
              var b = h('button', { type: 'button', class: 'st-opt', 'aria-pressed': 'false', text: o2[1], onclick: function () {
                body.querySelectorAll('.st-opt').forEach(function (x) { x.classList.remove('picked'); x.setAttribute('aria-pressed', 'false'); });
                b.classList.add('picked'); b.setAttribute('aria-pressed', 'true'); t.answer(q.index, o2[0]); updateSubmit(); } });
              body.appendChild(b);
            });
          } else if (q.type === 'write') {
            var inp = h('input', { type: 'text', class: 'st-input', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', lang: st.lang, 'aria-label': T('study.your_answer', 'Your answer'),
              oninput: function () { if (inp.value.trim()) t.answer(q.index, inp.value); else t.answer(q.index, undefined); updateSubmit(); } });
            var hintLine = h('div', { class: 'st-hintline', 'aria-live': 'polite' });
            body.appendChild(inp);
            if (q.hintMax) body.appendChild(h('div', { class: 'st-hintrow' }, hintButton(function () { return t.hint(q.index); }, hintLine, inp), hintLine));
          } else {
            var chosen = {};
            q.left.forEach(function (lft) {
              var s2 = h('select', { class: 'st-select', 'aria-label': lft.text, onchange: function () {
                if (s2.value) chosen[lft.id] = s2.value; else delete chosen[lft.id];
                t.answer(q.index, Object.keys(chosen).length ? Object.assign({}, chosen) : undefined); updateSubmit(); } });
              s2.appendChild(h('option', { value: '', text: '—' }));
              q.right.forEach(function (rt) { s2.appendChild(h('option', { value: rt.id, text: rt.text })); });
              body.appendChild(h('div', { class: 'st-match-row' }, h('b', { text: lft.text }), s2));
            });
          }
          var prompt = q.type === 'tf' ? h('div', { class: 'st-prompt' }, q.prompt ? h('b', { text: q.prompt + ' = ' }) : null, q.shown)
            : (q.prompt ? h('div', { class: 'st-prompt', text: q.prompt }) : null);
          list.appendChild(h('li', { class: 'st-q' }, h('div', { class: 'st-qlabel', text: T(q.labelKey, q.label) }), prompt, body));
        });

        clear(ctx.body);
        var hasHints = t.questions.some(function (q) { return q.type === 'write' && q.hintMax; });
        append(ctx.body, h('div', { class: 'st-paper-wrap' }, hasHints ? h('p', { class: 'st-note', text: '\uD83D\uDCA1 ' + T('study.hint_cost', 'Written questions have a hint button. A correct answer after a hint scores half a point.') }) : null, list, h('div', { class: 'st-actions' }, submit)));
        updateSubmit();

        function grade() {
          var res = t.finish();
          ctx.setProgress(100);
          ctx.save(res.total, Math.round(res.score), { pct: res.pct, types: o.types });
          var breakdown = Object.keys(res.byType).map(function (k) { var tn = types.filter(function (x) { return x[0] === k; })[0]; return (tn ? tn[1] : k) + ': ' + fmtPts(res.byType[k].points) + ' / ' + res.byType[k].max; });
          var wrong = res.rows.filter(function (r) { return r.points < r.max; });
          var review = wrong.length ? h('div', { class: 'st-missed' }, h('h4', { text: T('study.review_mistakes', 'Review your mistakes') }),
            h('ul', null, wrong.map(function (r) { return h('li', null, describe(r)); }))) : null;
          resultsScreen(ctx, { title: res.pct >= 80 ? T('study.great', 'Great work!') : T('study.test_done', 'Test complete'), big: res.pct + '%', lines: [fmtPts(res.score) + ' / ' + res.total].concat(breakdown), extra: review,
            buttons: [[T('study.new_test', 'New test'), 'st-primary', ctx.restart], [T('study.done', 'Done'), 'st-ghost', close]] });
          try { rootEl.scrollIntoView({ block: 'start', behavior: (win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'instant' : 'auto' }); } catch (e) { /* ignore */ }
        }
        function describe(r) {
          var q = r.question, you = T('study.you_wrote', 'You wrote'), ans = T('study.answer', 'Answer');
          if (q.type === 'match') return h('span', null, h('b', { text: T('study.q_match', 'Match each pair') }), ' — ' + r.points + ' / ' + r.max + ': ', q.cards.map(function (c) { return c.term + ' = ' + c.definition; }).join('; '));
          if (q.type === 'tf') return h('span', null, h('b', { text: (q.prompt ? q.prompt + ' = ' : '') + q.shown }), ' — ' + ans + ': ' + (q.isTrue ? T('study.true', 'True') : T('study.false', 'False')));
          var given = r.answered ? String(r.given == null ? '' : r.given) : '—';
          return h('span', null, h('b', { text: q.prompt || T(q.labelKey, q.label) }), ' — ' + you + ': ' + given + ' · ' + ans + ': ' + r.expected + (r.accepted && r.accepted.length ? ' (' + T('study.also_accepted', 'Also accepted') + ': ' + r.accepted.join(', ') + ')' : '') + (r.hinted ? ' · \uD83D\uDCA1 ' + T('study.hint_used', 'hint used') : ''));
        }
        ctx.onKey(function () {});
      }
    };

    /* ── go ───────────────────────────────────────────────────── */

    // The practice hub listens for keys on the whole document (Enter starts a session while the setup
    // panel is visible). Keys typed inside the study screen are ours, so keep them from reaching it.
    rootEl.addEventListener('keydown', function (e) { e.stopPropagation(); });

    build();
    store.on('sync', function (e) { renderTier(); if (e && e.status === 'done' && !st.active) renderHome(); });
    store.on('tier', function () { renderTier(); });
    app.onInfo(function () { renderTier(); });
    store.on('change', function (e) { if (!st.active && (e.type === 'star' || e.type === 'reset')) renderHome(); });
    if (doc.addEventListener) doc.addEventListener('cosyI18nReady', function () { if (!st.active) { build(); } });
    refreshCards();

    return { state: st, open: open, close: close, refresh: refreshCards, rebuild: build };
  }

  NS.ui = { mount: mount, LANG_NAMES: LANG_NAMES };
})(typeof self !== 'undefined' ? self : this);
