/**
 * _engine/study/modes.js
 *
 * The study modes as plain state machines: no DOM, no storage, no timers of their own.
 *   createFlashcards  flip cards, "know it / still learning" piles, keep studying the pile you missed
 *   createLearn       adaptive rounds: multiple choice first, then typed, until each card is mastered
 *   createWrite       typed recall, missed cards come back; "audio" direction for listening practice
 *   createTest        a graded mix of multiple choice, true/false, written and matching questions
 *   createMatch       timed matching game with a time penalty per mismatch
 *   createReview      spaced repetition: only what is due plus a few new cards, four grade buttons
 *
 * Every mode takes options { rng, onGrade } and reports what happened through
 *   onGrade(card, grade, { mode })     grade is "again" | "hard" | "good" | "easy"
 * so the caller (the study store) decides how that changes scheduling. Modes never schedule anything.
 *
 * Browser: window.COSYStudy.modes. Node: require().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'), require('./scheduler.js'));
  else { var ns = root.COSYStudy = root.COSYStudy || {}; ns.modes = factory(ns.cards, ns.scheduler); }
})(typeof self !== 'undefined' ? self : this, function (cards, sched) {
  'use strict';

  var MODES = ['flashcards', 'learn', 'test', 'match', 'write', 'review'];
  function noop() {}
  function byId(list) { var m = {}; list.forEach(function (c) { m[c.id] = c; }); return m; }

  /** Which way round one card is shown. Cards that are not reversible always go forward. */
  function orient(card, direction, rng) {
    if (!card.reversible) return 'forward';
    if (direction === 'mixed') return rng() < 0.5 ? 'forward' : 'reverse';
    return direction === 'reverse' ? 'reverse' : 'forward';
  }

  function sides(card, dir) {
    return dir === 'reverse'
      ? { front: card.definition, back: card.term }
      : { front: card.term, back: card.definition };
  }

  /**
   * A typed question. Vocabulary is always "see the meaning, type the word" (typing whole definitions
   * is hostile) or, with direction "audio", "hear the word, type it". Corrections ("fix" cards) are
   * "see the wrong sentence, type the right one". The card's own typedDirection decides, not the mode.
   */
  function typedQ(card, direction, extra) {
    var tp = cards.typedPair(card, direction === 'audio' ? 'audio' : null);
    var answers = [tp.answer].concat(tp.accepted || []).reduce(function (all, a) { return all.concat(cards.alternatives(a)); }, []);
    return Object.assign({
      type: 'write', cardId: card.id, card: card, prompt: tp.prompt, audio: tp.audio || null,
      answer: tp.answer, answers: answers, labelKey: tp.labelKey, label: tp.label,
      hintLevel: 0, hintMax: cards.maxHintLevel(cards.alternatives(tp.answer)[0] || tp.answer)
    }, extra || {});
  }

  /** Check a typed answer against every accepted answer, with the mode's accent setting. */
  function checkTyped(q, value, opts) {
    return cards.checkAnswer(value, q.answers || q.answer, { accents: opts.accents, ignoreAccents: opts.ignoreAccents });
  }

  /** Reveal one more letter of the current typed question. Returns { text, level, max } or null. */
  function revealHint(q) {
    if (!q || q.type !== 'write' || !q.hintMax || q.hintLevel >= q.hintMax) return null;
    q.hintLevel += 1;
    return { text: cards.hintText(cards.alternatives(q.answer)[0] || q.answer, q.hintLevel), level: q.hintLevel, max: q.hintMax };
  }

  function sliceDeck(list, opts, rng) {
    var pool = list.slice();
    if (opts.onlyStarred && opts.starred) pool = pool.filter(function (c) { return opts.starred.has(c.id); });
    if (opts.shuffle !== false) pool = cards.shuffle(pool, rng);
    if (opts.size && opts.size > 0) pool = pool.slice(0, opts.size);
    return pool;
  }

  /* ── Flashcards ─────────────────────────────────────────────── */

  function createFlashcards(list, opts) {
    opts = opts || {};
    var rng = opts.rng || Math.random, onGrade = opts.onGrade || noop;
    var starred = opts.starred || new Set();
    var direction = opts.direction || 'forward';
    var pool = sliceDeck(list, opts, rng);
    var deck, i, flipped, round = 1;
    var known = new Set(), learning = new Set();

    function build(cs) {
      deck = cs.map(function (c) { return { card: c, dir: orient(c, direction, rng) }; });
      i = 0; flipped = false;
    }
    build(pool);

    return {
      mode: 'flashcards',
      isEmpty: function () { return pool.length === 0; },
      current: function () {
        if (i >= deck.length) return null;
        var e = deck[i], s = sides(e.card, e.dir);
        return {
          card: e.card, direction: e.dir, front: s.front, back: s.back, flipped: flipped,
          index: i, total: deck.length, starred: starred.has(e.card.id), round: round
        };
      },
      flip: function () { flipped = !flipped; return flipped; },
      answer: function (isKnown) {
        if (i >= deck.length) return { done: true };
        var c = deck[i].card;
        if (isKnown) { known.add(c.id); learning.delete(c.id); } else { learning.add(c.id); known.delete(c.id); }
        onGrade(c, isKnown ? 'good' : 'again', { mode: 'flashcards' });
        i += 1; flipped = false;
        return { done: i >= deck.length };
      },
      back: function () { if (i > 0) { i -= 1; flipped = false; } return i; },
      toggleStar: function () {
        if (i >= deck.length) return false;
        var id = deck[i].card.id;
        if (starred.has(id)) starred.delete(id); else starred.add(id);
        return starred.has(id);
      },
      isRoundDone: function () { return i >= deck.length; },
      /** Start another round with only the cards still marked "learning". Returns how many. */
      nextRound: function () {
        var again = pool.filter(function (c) { return learning.has(c.id); });
        if (!again.length) return 0;
        round += 1;
        build(opts.shuffle === false ? again : cards.shuffle(again, rng));
        return again.length;
      },
      summary: function () {
        return {
          round: round, total: pool.length, known: known.size, learning: learning.size,
          done: i >= deck.length && learning.size === 0,
          learningCards: pool.filter(function (c) { return learning.has(c.id); })
        };
      }
    };
  }

  /* ── Learn ──────────────────────────────────────────────────── */

  /**
   * Each card needs two correct answers in a row of difficulty: a multiple-choice, then a typed
   * answer (or a second multiple-choice, in the other direction, when typing makes no sense).
   * A miss sends the card back to the start and re-asks it a couple of questions later.
   * Scheduling is told once per card: "again" on the first miss, "good"/"hard" when it is mastered.
   */
  function createLearn(list, opts) {
    opts = opts || {};
    var rng = opts.rng || Math.random, onGrade = opts.onGrade || noop;
    var roundSize = opts.roundSize || 7, direction = opts.direction || 'forward';
    var typed = opts.typed !== false;
    var pool = sliceDeck(list, opts, rng), map = byId(pool);
    var st = {};
    pool.forEach(function (c) { st[c.id] = { stage: 0, misses: 0, mastered: false, reportedMiss: false }; });

    var queue = [], current = null, last = null, phase = 'question', round = 0;
    var roundStats = { correct: 0, wrong: 0, cards: 0 };
    var missed = {};

    function startRound() {
      var open = pool.filter(function (c) { return !st[c.id].mastered; });
      if (!open.length) { queue = []; phase = 'done'; return false; }
      var started = open.filter(function (c) { return st[c.id].stage > 0 || st[c.id].misses > 0; });
      var fresh = open.filter(function (c) { return !(st[c.id].stage > 0 || st[c.id].misses > 0); });
      var chosen = cards.shuffle(started, rng).concat(cards.shuffle(fresh, rng)).slice(0, roundSize);
      round += 1;
      roundStats = { correct: 0, wrong: 0, cards: chosen.length };
      queue = cards.shuffle(chosen, rng).map(function (c) { return c.id; });
      phase = 'question';
      return true;
    }

    function endRound() {
      var anyOpen = pool.some(function (c) { return !st[c.id].mastered; });
      phase = anyOpen ? 'round-end' : 'done';
    }

    function build(card) {
      var s = st[card.id];
      var base = orient(card, direction, rng);
      var wantTyped = typed && card.canType && s.stage >= 1;
      if (wantTyped) return typedQ(card, direction, { stage: s.stage, round: round });
      var dir = (s.stage >= 1 && card.reversible) ? (base === 'forward' ? 'reverse' : 'forward') : base;
      var mc = cards.mcQuestion(card, pool, dir, rng);
      if (mc) { mc.stage = s.stage; mc.round = round; return mc; }
      if (card.canType) return typedQ(card, direction, { stage: s.stage, round: round });
      var sd = sides(card, base);
      return { type: 'flash', cardId: card.id, card: card, stage: s.stage, round: round,
        front: sd.front, back: sd.back, labelKey: 'study.q_self', label: 'Did you know it?' };
    }

    function evaluate(q, value) {
      if (q.type === 'mc') {
        var idx = typeof value === 'number' ? value : q.options.indexOf(value);
        return { correct: idx === q.answerIndex, close: false, expected: q.options[q.answerIndex], given: q.options[idx] };
      }
      if (q.type === 'write') {
        var r = checkTyped(q, value, opts);
        return { correct: r.correct, close: r.close, reason: r.reason, expected: q.answer, accepted: r.accepted,
          hinted: q.hintLevel > 0, given: String(value == null ? '' : value) };
      }
      return { correct: !!value, close: false, expected: q.back, given: null };
    }

    function apply(id, correct, hintedNow) {
      var s = st[id], c = map[id];
      if (correct) {
        roundStats.correct += 1; s.stage += 1;
        if (hintedNow) s.hinted = true;
        if (s.stage >= 2) { s.mastered = true; onGrade(c, (s.misses || s.hinted) ? 'hard' : 'good', { mode: 'learn' }); }
        else queue.push(id);
      } else {
        roundStats.wrong += 1; s.misses += 1; s.stage = 0; missed[id] = true;
        if (!s.reportedMiss) { s.reportedMiss = true; onGrade(c, 'again', { mode: 'learn' }); }
        queue.splice(Math.min(queue.length, 2), 0, id);
      }
    }

    startRound();

    return {
      mode: 'learn',
      isEmpty: function () { return pool.length === 0; },
      status: function () {
        var m = pool.filter(function (c) { return st[c.id].mastered; }).length;
        return { phase: phase, round: round, mastered: m, total: pool.length, roundStats: Object.assign({}, roundStats) };
      },
      question: function () {
        if (phase !== 'question' || !queue.length) return null;
        if (!current) current = build(map[queue[0]]);
        return current;
      },
      answer: function (value) {
        var q = current || this.question();
        if (!q) return null;
        var res = evaluate(q, value);
        last = {
          q: q, res: res,
          snap: { s: Object.assign({}, st[q.cardId]), queue: queue.slice(), stats: Object.assign({}, roundStats), missed: !!missed[q.cardId] }
        };
        queue.shift(); current = null;
        apply(q.cardId, res.correct, res.hinted);
        if (!queue.length) endRound();
        var s = st[q.cardId];
        return Object.assign({ question: q, card: q.card, mastered: s.mastered, phase: phase }, res);
      },
      /** Show one more letter of the current typed answer; the card then counts as "hard" if it is answered. */
      hint: function () { return revealHint(current || this.question()); },
      /** "I was right": turn the last wrong typed answer into a correct one. */
      override: function () {
        if (!last || last.res.correct || last.q.type !== 'write') return null;
        var id = last.q.cardId;
        st[id] = Object.assign({}, last.snap.s);
        queue = last.snap.queue.slice(); roundStats = Object.assign({}, last.snap.stats);
        if (!last.snap.missed) delete missed[id];
        phase = 'question'; current = null;
        queue.shift();
        apply(id, true, last.res.hinted);
        if (!queue.length) endRound();
        last = { q: last.q, res: Object.assign({}, last.res, { correct: true, overridden: true }), snap: last.snap };
        return { card: last.q.card, mastered: st[id].mastered, phase: phase };
      },
      continueRound: function () { if (phase === 'round-end') startRound(); return phase; },
      progress: function () {
        var s = this.status();
        var inProgress = pool.filter(function (c) { return !st[c.id].mastered && (st[c.id].stage > 0 || st[c.id].misses > 0); }).length;
        return { mastered: s.mastered, total: s.total, inProgress: inProgress, fresh: s.total - s.mastered - inProgress };
      },
      summary: function () {
        var s = this.status();
        return { rounds: round, total: s.total, mastered: s.mastered, done: phase === 'done',
          missedCards: pool.filter(function (c) { return missed[c.id]; }) };
      }
    };
  }

  /* ── Write ──────────────────────────────────────────────────── */

  function createWrite(list, opts) {
    opts = opts || {};
    var rng = opts.rng || Math.random, onGrade = opts.onGrade || noop;
    var direction = opts.direction || 'reverse', maxRetries = opts.maxRetries == null ? 2 : opts.maxRetries;
    var eligible = list.filter(function (c) { return c.canType && (direction !== 'audio' || c.kind === 'vocab'); });
    var pool = sliceDeck(eligible, opts, rng), map = byId(pool);
    var queue = pool.map(function (c) { return c.id; });
    var st = {}; pool.forEach(function (c) { st[c.id] = { misses: 0, done: false, correct: false, reported: false }; });
    var current = null, last = null, answered = 0, firstTry = 0;

    function build(card) { return typedQ(card, direction); }

    function settle(id, correct, skipped, hinted) {
      var s = st[id], c = map[id];
      answered += 1;
      if (correct) {
        s.done = true; s.correct = true;
        if (hinted) s.hinted = true;
        if (s.misses === 0 && !hinted) { firstTry += 1; onGrade(c, 'good', { mode: 'write' }); } else onGrade(c, 'hard', { mode: 'write' });
      } else {
        s.misses += 1;
        if (!s.reported) { s.reported = true; onGrade(c, 'again', { mode: 'write' }); }
        if (s.misses > maxRetries || skipped) { s.done = true; } else queue.push(id);
      }
    }

    return {
      mode: 'write',
      isEmpty: function () { return pool.length === 0; },
      question: function () {
        if (!queue.length) return null;
        if (!current) current = build(map[queue[0]]);
        return current;
      },
      answer: function (text) {
        var q = current || this.question();
        if (!q) return null;
        var r = checkTyped(q, text, opts);
        last = { q: q, r: r, hinted: q.hintLevel > 0, queue: queue.slice(), s: Object.assign({}, st[q.cardId]), answered: answered, firstTry: firstTry };
        queue.shift(); current = null;
        settle(q.cardId, r.correct, false, q.hintLevel > 0);
        return { question: q, card: q.card, correct: r.correct, close: r.close, reason: r.reason, expected: q.answer, accepted: r.accepted,
          hinted: q.hintLevel > 0, given: String(text == null ? '' : text), done: queue.length === 0 };
      },
      skip: function () {
        var q = current || this.question();
        if (!q) return null;
        queue.shift(); current = null;
        settle(q.cardId, false, true);
        return { question: q, card: q.card, correct: false, close: false, expected: q.answer, given: '', done: queue.length === 0 };
      },
      hint: function () { return revealHint(current || this.question()); },
      override: function () {
        if (!last || last.r.correct) return null;
        var id = last.q.cardId;
        queue = last.queue.slice(); st[id] = Object.assign({}, last.s); answered = last.answered; firstTry = last.firstTry;
        current = null; queue.shift();
        settle(id, true, false, last.hinted);
        last = { q: last.q, r: { correct: true }, hinted: last.hinted, queue: last.queue, s: last.s, answered: last.answered, firstTry: last.firstTry };
        return { card: map[id], done: queue.length === 0 };
      },
      progress: function () {
        var done = pool.filter(function (c) { return st[c.id].done; }).length;
        return { done: done, total: pool.length, remaining: queue.length };
      },
      summary: function () {
        var right = pool.filter(function (c) { return st[c.id].correct; });
        return { total: pool.length, correct: right.length, firstTry: firstTry,
          hinted: pool.filter(function (c) { return st[c.id].hinted; }).length,
          wrongCards: pool.filter(function (c) { return !st[c.id].correct; }) };
      }
    };
  }

  /* ── Test ───────────────────────────────────────────────────── */

  var TEST_WEIGHTS = { mc: 0.4, tf: 0.2, write: 0.3, match: 0.1 };

  /** Largest-remainder split of n questions across the enabled types. */
  function splitCounts(n, types) {
    var totalW = types.reduce(function (a, t) { return a + TEST_WEIGHTS[t]; }, 0);
    var counts = {}, used = 0, rem = [];
    types.forEach(function (t) {
      var exact = n * TEST_WEIGHTS[t] / totalW, base = Math.floor(exact);
      counts[t] = base; used += base; rem.push({ t: t, r: exact - base });
    });
    rem.sort(function (a, b) { return b.r - a.r; });
    for (var k = 0; used < n; k++, used++) counts[rem[k % rem.length].t] += 1;
    return counts;
  }

  function createTest(list, opts) {
    opts = opts || {};
    var rng = opts.rng || Math.random, onGrade = opts.onGrade || noop;
    var direction = opts.direction || 'mixed';
    var types = (opts.types && opts.types.length ? opts.types : ['mc', 'tf', 'write', 'match']).filter(function (t) { return TEST_WEIGHTS[t]; });
    var total = Math.min(opts.total || 20, list.length);
    var pool = cards.shuffle(list, rng).slice(0, total);
    var counts = splitCounts(pool.length, types);
    var seq = [];
    Object.keys(counts).forEach(function (t) { for (var k = 0; k < counts[t]; k++) seq.push(t); });
    seq = cards.shuffle(seq, rng);

    var questions = [], matchCards = [];
    pool.forEach(function (card, idx) {
      var t = seq[idx];
      if (t === 'write' && !card.canType) t = 'mc';
      if (t === 'match') { matchCards.push(card); return; }
      var q = null;
      if (t === 'write') q = typedQ(card, null);
      else if (t === 'mc') q = cards.mcQuestion(card, list, orient(card, direction, rng), rng);
      // Tiny pools cannot always build multiple choice; true/false always works.
      questions.push(q || cards.tfQuestion(card, list, rng));
    });
    // One grouped matching question; a lone leftover card is asked as multiple choice instead.
    if (matchCards.length === 1) {
      var only = cards.mcQuestion(matchCards[0], list, 'forward', rng) || cards.tfQuestion(matchCards[0], list, rng);
      questions.push(only);
    } else if (matchCards.length > 1) {
      var group = matchCards.slice(0, 6), leftovers = matchCards.slice(6);
      questions.push({
        type: 'match', cardIds: group.map(function (c) { return c.id; }), cards: group, labelKey: 'study.q_match', label: 'Match each pair',
        left: group.map(function (c) { return { id: c.id, text: c.term }; }),
        right: cards.shuffle(group.map(function (c) { return { id: c.id, text: c.definition }; }), rng)
      });
      leftovers.forEach(function (c) { questions.push(cards.tfQuestion(c, list, rng)); });
    }
    questions = cards.shuffle(questions, rng);
    questions.forEach(function (q, i) { q.index = i; });

    var given = {}, result = null, HINT_COST = 0.5;

    function mark(q, v) {
      if (q.type === 'mc') {
        var idx = typeof v === 'number' ? v : q.options.indexOf(v);
        return { correct: idx === q.answerIndex, points: idx === q.answerIndex ? 1 : 0, max: 1, expected: q.options[q.answerIndex], given: q.options[idx] };
      }
      if (q.type === 'tf') {
        var ok = typeof v === 'boolean' && v === q.isTrue;
        return { correct: ok, points: ok ? 1 : 0, max: 1, expected: q.isTrue, given: typeof v === 'boolean' ? v : null };
      }
      if (q.type === 'write') {
        var r = checkTyped(q, v, opts), hinted = q.hintLevel > 0;
        return { correct: r.correct, close: r.close, reason: r.reason, hinted: hinted, accepted: r.accepted,
          points: r.correct ? (hinted ? HINT_COST : 1) : 0, max: 1, expected: q.answer, given: v == null ? '' : String(v) };
      }
      var map2 = v || {}, pts = 0;
      q.cardIds.forEach(function (id) { if (map2[id] === id) pts += 1; });
      return { correct: pts === q.cardIds.length, points: pts, max: q.cardIds.length, expected: null, given: map2 };
    }

    return {
      mode: 'test',
      isEmpty: function () { return questions.length === 0; },
      questions: questions,
      answer: function (index, value) { if (!result && questions[index]) given[index] = value; },
      /** Reveal one more letter on a written question. A hinted correct answer scores half a point. */
      hint: function (index) { return result ? null : revealHint(questions[index]); },
      unanswered: function () { return questions.filter(function (q) { return given[q.index] === undefined; }).length; },
      finish: function () {
        if (result) return result;
        var rows = questions.map(function (q) {
          var m = mark(q, given[q.index]);
          return Object.assign({ index: q.index, type: q.type, question: q, answered: given[q.index] !== undefined }, m);
        });
        var score = rows.reduce(function (a, r) { return a + r.points; }, 0);
        var max = rows.reduce(function (a, r) { return a + r.max; }, 0);
        rows.forEach(function (r) {
          if (r.type === 'match') {
            r.question.cards.forEach(function (c) { onGrade(c, (r.given && r.given[c.id] === c.id) ? 'good' : 'again', { mode: 'test' }); });
          } else {
            onGrade(r.question.card, r.correct ? (r.hinted ? 'hard' : 'good') : 'again', { mode: 'test' });
          }
        });
        var byType = {};
        rows.forEach(function (r) {
          var b = byType[r.type] || (byType[r.type] = { points: 0, max: 0 });
          b.points += r.points; b.max += r.max;
        });
        result = { score: score, total: max, pct: max ? Math.round(score * 100 / max) : 0, rows: rows, byType: byType };
        return result;
      }
    };
  }

  /* ── Match ──────────────────────────────────────────────────── */

  function createMatch(list, opts) {
    opts = opts || {};
    var rng = opts.rng || Math.random, onGrade = opts.onGrade || noop, now = opts.now || Date.now;
    var penaltyMs = opts.penaltyMs == null ? 1000 : opts.penaltyMs;
    var chosen = cards.shuffle(list, rng).slice(0, Math.min(opts.pairs || 6, list.length));
    var tiles = [];
    chosen.forEach(function (c, k) {
      tiles.push({ id: 't' + k, pairId: c.id, side: 'term', text: c.term, state: 'idle' });
      tiles.push({ id: 'd' + k, pairId: c.id, side: 'def', text: c.definition, state: 'idle' });
    });
    tiles = cards.shuffle(tiles, rng);
    var cardOf = byId(chosen);
    var selected = null, startedAt = null, finishedAt = null, mistakes = 0, matched = 0;
    var penalised = {};

    function tileById(id) { for (var k = 0; k < tiles.length; k++) if (tiles[k].id === id) return tiles[k]; return null; }
    function penalise(pairId) {
      if (penalised[pairId]) return;
      penalised[pairId] = true;
      onGrade(cardOf[pairId], 'again', { mode: 'match' });
    }

    return {
      mode: 'match',
      isEmpty: function () { return chosen.length === 0; },
      tiles: tiles,
      pairs: chosen.length,
      started: function () { return startedAt != null; },
      pick: function (tileId) {
        var t = tileById(tileId);
        if (!t || t.state === 'matched' || finishedAt != null) return { status: 'ignored' };
        if (startedAt == null) startedAt = now();
        if (!selected) { selected = t; t.state = 'selected'; return { status: 'selected', tile: t }; }
        if (selected.id === t.id) { t.state = 'idle'; selected = null; return { status: 'deselected', tile: t }; }
        if (selected.side === t.side) { selected.state = 'idle'; selected = t; t.state = 'selected'; return { status: 'selected', tile: t }; }
        var a = selected;
        selected = null;
        if (a.pairId === t.pairId) {
          a.state = 'matched'; t.state = 'matched'; matched += 1;
          if (!penalised[a.pairId]) onGrade(cardOf[a.pairId], 'good', { mode: 'match' });
          if (matched === chosen.length) finishedAt = now();
          return { status: matched === chosen.length ? 'done' : 'match', pairId: a.pairId, tiles: [a, t] };
        }
        mistakes += 1;
        a.state = 'idle'; t.state = 'idle';
        penalise(a.pairId); penalise(t.pairId);
        return { status: 'mismatch', tiles: [a, t] };
      },
      elapsed: function () {
        if (startedAt == null) return 0;
        return (finishedAt != null ? finishedAt : now()) - startedAt + mistakes * penaltyMs;
      },
      isDone: function () { return finishedAt != null; },
      result: function () {
        if (finishedAt == null) return null;
        var raw = finishedAt - startedAt;
        return { pairs: chosen.length, mistakes: mistakes, rawMs: raw, penaltyMs: mistakes * penaltyMs, totalMs: raw + mistakes * penaltyMs };
      },
      /** The cards on the board, so the caller can build a record key or restart with the same set. */
      cards: chosen
    };
  }

  /* ── Review (spaced repetition) ─────────────────────────────── */

  function createReview(list, states, opts) {
    opts = opts || {};
    var rng = opts.rng || Math.random, onGrade = opts.onGrade || noop, now = opts.now || Date.now;
    var direction = opts.direction || 'forward';
    var starred = opts.starred || new Set();
    var pool = opts.onlyStarred ? list.filter(function (c) { return starred.has(c.id); }) : list;
    var sel = sched.selectDue(pool, states || {}, now(), { newLimit: opts.newLimit, limit: opts.limit, rng: rng });
    var local = {};
    var queue = sel.queue.map(function (c) { return { card: c, dir: orient(c, direction, rng) }; });
    var flipped = false;
    var tally = { again: 0, hard: 0, good: 0, easy: 0 }, reviewed = 0;

    function stateOf(c) { return local[c.id] || (states && states[c.id]) || sched.newState(c.id); }

    return {
      mode: 'review',
      isEmpty: function () { return queue.length === 0 && reviewed === 0; },
      counts: { due: sel.due.length, fresh: sel.fresh.length, dueTotal: sel.dueTotal, freshTotal: sel.freshTotal },
      current: function () {
        if (!queue.length) return null;
        var e = queue[0], sd = sides(e.card, e.dir), s = stateOf(e.card);
        return {
          card: e.card, direction: e.dir, front: sd.front, back: sd.back, flipped: flipped,
          isNew: sched.isNew(s), remaining: queue.length, reviewed: reviewed,
          preview: sched.previewIntervals(s, now()), starred: starred.has(e.card.id)
        };
      },
      flip: function () { flipped = !flipped; return flipped; },
      /** Grade the current card. "again" puts it back at the end of this session. */
      grade: function (g) {
        if (!queue.length) return { done: true };
        var e = queue.shift(), s = stateOf(e.card);
        local[e.card.id] = sched.review(s, g, now());
        tally[g] += 1; reviewed += 1; flipped = false;
        onGrade(e.card, g, { mode: 'review' });
        if (g === 'again') queue.push(e);
        return { done: queue.length === 0 };
      },
      toggleStar: function () {
        if (!queue.length) return false;
        var id = queue[0].card.id;
        if (starred.has(id)) starred.delete(id); else starred.add(id);
        return starred.has(id);
      },
      summary: function () {
        return { reviewed: reviewed, tally: Object.assign({}, tally), remaining: queue.length, done: queue.length === 0 };
      }
    };
  }

  return {
    MODES: MODES, orient: orient,
    createFlashcards: createFlashcards, createLearn: createLearn, createWrite: createWrite,
    createTest: createTest, createMatch: createMatch, createReview: createReview,
    splitCounts: splitCounts
  };
});
