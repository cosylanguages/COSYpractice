/**
 * _engine/study/cards.js
 *
 * Card model and helpers shared by every study mode (flashcards, learn, test, match, write, review).
 * Dependency-free. Runs in the browser as window.COSYStudy.cards and in Node via require(),
 * so scripts/test-study-*.js can exercise it without a DOM.
 *
 * A card is a plain object:
 *   id             stable id, "<lang>:<kind>:<source id>"
 *   kind           "vocab" | "grammar" | "fix"
 *   lang, level    level is "A1".."C2" or null
 *   term           front side by default (vocab: the word; grammar: the point; fix: the wrong sentence)
 *   definition     back side by default  (vocab: the meaning; grammar: the core difference; fix: the right sentence)
 *   example, hint, emoji, transcription, speak   optional extras
 *   canType        a typed answer makes sense for this card
 *   reversible     the sides can be swapped (not for "fix": right -> wrong is meaningless)
 *   typedDirection "reverse" (prompt = definition, answer = term) or "forward" (prompt = term, answer = definition)
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.COSYStudy = root.COSYStudy || {}; root.COSYStudy.cards = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ── Randomness ─────────────────────────────────────────────── */

  function defaultRng() { return Math.random(); }

  /** Fisher-Yates on a copy. `rng` is injectable so tests are deterministic. */
  function shuffle(arr, rng) {
    var a = arr.slice(), r = rng || defaultRng;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /** Small seeded generator (mulberry32) for tests. */
  function seeded(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── Answer checking ────────────────────────────────────────── */

  var APOSTROPHES = /[‘’ʼ`´]/g;
  var EDGE_NOISE = /^[\s"'«»“”‘’(¿¡]+|[\s"'«»“”‘’.!?,;:)…]+$/g;

  function normalize(s) {
    return String(s == null ? '' : s)
      .normalize('NFC')
      .replace(APOSTROPHES, "'")
      .replace(/[‐-―]/g, '-')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim()
      .replace(EDGE_NOISE, '');
  }

  /** Same as normalize() but with combining marks removed (accents, Greek tonos, Russian breve). */
  function stripMarks(s) {
    return normalize(s).normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
  }

  function levenshtein(a, b, max) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur[0] = i;
      var rowMin = cur[0];
      for (j = 1; j <= b.length; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (cur[j] < rowMin) rowMin = cur[j];
      }
      if (rowMin > max) return max + 1;
      var t = prev; prev = cur; cur = t;
    }
    return prev[b.length];
  }

  /** "colour / color" or ["colour", "color"] -> acceptable answers. */
  function alternatives(expected) {
    var list = Array.isArray(expected) ? expected : String(expected == null ? '' : expected).split(/\s\/\s|;|\|/);
    return list.map(function (x) { return String(x).trim(); }).filter(Boolean);
  }

  /**
   * Compare a typed answer with the expected one.
   *   correct  exact match after normalisation (case, spacing, edge punctuation, apostrophes)
   *   close    not correct, but only an accent difference or a one/two-letter typo away.
   *            The UI shows these as "almost" and offers an "I was right" override.
   * Accent handling, opts.accents:
   *   "ignore"  accent-only differences are correct
   *   "almost"  (default) wrong but reported as close, with an "I was right" override
   *   "strict"  wrong, not close: the learner has to get the accents right
   * opts.ignoreAccents: true is the older spelling of accents: "ignore".
   * `expected` may be one answer, "a / b", or an array: any of them is correct.
   */
  function checkAnswer(input, expected, opts) {
    opts = opts || {};
    var given = normalize(input);
    var alts = alternatives(expected);
    var shown = alts.length ? alts[0] : '';
    var mode = opts.accents || (opts.ignoreAccents ? 'ignore' : 'almost');
    var out = { correct: false, close: false, reason: null, given: given, expected: shown, accepted: alts.slice(1) };
    if (!given || !alts.length) return out;

    var norm = alts.map(normalize);
    if (norm.indexOf(given) >= 0) { out.correct = true; return out; }

    var bare = stripMarks(given), i;
    for (i = 0; i < norm.length; i++) {
      if (stripMarks(norm[i]) === bare) {
        if (mode === 'ignore') { out.correct = true; return out; }
        out.close = mode !== 'strict'; out.reason = 'accent'; return out;
      }
    }
    for (i = 0; i < norm.length; i++) {
      var len = norm[i].length;
      if (len < 5) continue;
      var max = len >= 9 ? 2 : 1;
      if (levenshtein(bare, stripMarks(norm[i]), max) <= max) { out.close = true; out.reason = 'typo'; return out; }
    }
    return out;
  }

  /* ── Builders ───────────────────────────────────────────────── */

  var LEVEL_WORDS = {
    starter: 'A1', elementary: 'A2', intermediate: 'B1',
    'upper-intermediate': 'B2', upper_intermediate: 'B2', advanced: 'C1', proficiency: 'C2'
  };

  /** "a2", "A2", "B1-B2", "starter" -> "A2" / "B1" / "A1" (first CEFR level found) or null. */
  function levelShort(value) {
    var s = String(value == null ? '' : value).toLowerCase().trim();
    if (!s || s === 'all' || s === 'mixed') return null;
    if (LEVEL_WORDS[s]) return LEVEL_WORDS[s];
    var m = /([abc][12])/.exec(s);
    return m ? m[1].toUpperCase() : null;
  }

  function levelsOf(value) {
    var found = String(value == null ? '' : value).toUpperCase().match(/[ABC][12]/g);
    return found ? found.filter(function (x, i) { return found.indexOf(x) === i; }) : [];
  }

  function textOf(x) {
    if (x == null) return '';
    if (typeof x === 'string') return x;
    return String(x.text || x.definition || '');
  }

  /** COSYdictionary vocabulary entry -> card, or null when the entry has no word or no meaning. */
  function fromVocabItem(item, lang) {
    if (!item) return null;
    var word = item.word || item.text;
    var level = item.level_code || item.level;
    var views = item.cefr_views || {};
    var view = views[level] || views[String(level || '').toUpperCase()] || views[Object.keys(views)[0]] || {};
    var def = textOf(item.definitions && item.definitions[0]) || item.definition || item.subtext ||
              textOf(view.definitions && view.definitions[0]);
    if (!word || !def) return null;
    var l = String(lang || item.lang || 'en').toLowerCase();
    return {
      id: l + ':vocab:' + String(item.id || word).toLowerCase(),
      kind: 'vocab',
      lang: l,
      level: levelShort(level),
      theme: item.theme || item._raw_theme || null,
      domain: item.domain || null,
      term: String(word),
      definition: String(def),
      example: textOf(item.examples && item.examples[0]) || textOf(view.examples && view.examples[0]) || null,
      hint: item.usage_hint || null,
      emoji: item.emoji || null,
      transcription: item.transcription || null,
      speak: String(word),
      canType: true,
      reversible: true,
      typedDirection: 'reverse'
    };
  }

  var MISTAKE = /❌\s*(.+?)\s*(?:→|->)\s*(?:✓|✔|✅)?\s*(.+)$/;

  /** "❌ a hour → ✓ an hour" -> { wrong: "a hour", right: "an hour" } or null. */
  function parseMistake(line) {
    var m = MISTAKE.exec(String(line || '').trim());
    if (!m) return null;
    var wrong = m[1].trim(), right = m[2].trim();
    return wrong && right && wrong !== right ? { wrong: wrong, right: right } : null;
  }

  /**
   * COSYmanuals data/grammar/confusions_<lang>.json -> grammar cards.
   * Each point gives one "grammar" card (point <-> core difference) and one "fix" card per
   * parsable entry of common_mistakes (wrong sentence -> right sentence).
   * opts.level: "A1".."C2" keeps points that cover that level ("B1-B2" covers B1 and B2).
   */
  function fromGrammarConfusions(json, lang, opts) {
    opts = opts || {};
    var l = String(lang || (json && json.language) || 'en').toLowerCase();
    var want = levelShort(opts.level);
    var out = [];
    var bands = (json && json.levels) || {};
    Object.keys(bands).forEach(function (band) {
      (bands[band] || []).forEach(function (pt) {
        if (!pt || !pt.id || !pt.point || !pt.core_difference) return;
        var levels = levelsOf(pt.level);
        if (want && levels.length && levels.indexOf(want) < 0) return;
        var level = levels[0] || null;
        var examples = Array.isArray(pt.examples) ? pt.examples.filter(Boolean) : [];
        var usage = [pt.usage_a, pt.usage_b, pt.usage_c, pt.usage_d].filter(Boolean);
        out.push({
          id: l + ':grammar:' + String(pt.id).toLowerCase(),
          kind: 'grammar', lang: l, level: level, theme: 'grammar',
          term: String(pt.point), definition: String(pt.core_difference),
          example: examples[0] || null,
          hint: pt.quick_logic || null,
          extra: { usage: usage, trick: pt.memory_trick || null, examples: examples },
          speak: examples[0] || String(pt.point),
          canType: false, reversible: true, typedDirection: 'reverse'
        });
        (pt.common_mistakes || []).forEach(function (line, idx) {
          var pair = parseMistake(line);
          if (!pair) return;
          out.push({
            id: l + ':fix:' + String(pt.id).toLowerCase() + ':' + idx,
            kind: 'fix', lang: l, level: level, theme: 'grammar', parentId: l + ':grammar:' + String(pt.id).toLowerCase(),
            term: pair.wrong, definition: pair.right,
            example: null, hint: pt.memory_trick || pt.quick_logic || null,
            speak: pair.right,
            canType: true, reversible: false, typedDirection: 'forward'
          });
        });
      });
    });
    return out;
  }

  function dedupe(list) {
    var seen = {}, out = [];
    list.forEach(function (c) { if (c && !seen[c.id]) { seen[c.id] = true; out.push(c); } });
    return out;
  }

  /** Stable short signature of a set of cards (order independent), for record keys. */
  function signature(list) {
    var s = list.map(function (c) { return c.id; }).sort().join('|');
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return list.length + '-' + (h >>> 0).toString(36);
  }

  /**
   * Cards that share the same prompt accept each other's answers: two words with the same meaning,
   * two correct versions of the same wrong sentence. Sets card.accepted (a short list of strings).
   * Safe to call more than once.
   */
  function attachAccepted(list) {
    var groups = {};
    list.forEach(function (c) {
      var fwd = c.typedDirection === 'forward';
      var key = c.kind + '|' + (fwd ? 'f' : 'r') + '|' + normalize(fwd ? c.term : c.definition);
      var ans = fwd ? c.definition : c.term;
      if (!normalize(ans)) return;
      (groups[key] = groups[key] || []).push({ card: c, answer: ans });
    });
    Object.keys(groups).forEach(function (k) {
      var g = groups[k];
      g.forEach(function (e) {
        var own = alternatives(e.answer).map(normalize), seen = {};
        own.forEach(function (o) { seen[o] = true; });
        e.card.accepted = [];
        g.forEach(function (o) {
          if (o === e) return;
          alternatives(o.answer).forEach(function (a) {
            var n = normalize(a);
            if (n && !seen[n] && e.card.accepted.length < 6) { seen[n] = true; e.card.accepted.push(a); }
          });
        });
      });
    });
    return list;
  }

  /** Letters (and digits) that a hint can hide or reveal. */
  var LETTER = /[\p{L}\p{N}]/u;

  function wordsOf(answer) { return String(answer == null ? '' : answer).split(/(\s+)/); }

  function revealedCount(answer, level) {
    var n = 0;
    wordsOf(answer).forEach(function (w) {
      var seen = 0;
      Array.from(w).forEach(function (ch) { if (LETTER.test(ch)) { seen += 1; if (seen <= level) n += 1; } });
    });
    return n;
  }

  /** How many hint steps make sense: stop before more than about half of the letters are shown. */
  function maxHintLevel(answer) {
    var total = revealedCount(answer, 1e6), level = 1;
    if (total < 2) return total ? 1 : 0;
    while (level < 6 && revealedCount(answer, level + 1) <= Math.ceil(total / 2)) level += 1;
    return level;
  }

  /**
   * "colour" level 1 -> "c _ _ _ _ _", level 2 -> "c o _ _ _ _". For a sentence, every word shows its
   * first `level` letters. Punctuation stays visible; word breaks are shown with a wider gap.
   */
  function hintText(answer, level) {
    level = Math.max(1, level | 0);
    return wordsOf(answer).map(function (w) {
      if (/^\s+$/.test(w)) return '   ';
      var seen = 0;
      return Array.from(w).map(function (ch) {
        if (!LETTER.test(ch)) return ch;
        seen += 1;
        return seen <= level ? ch : '_';
      }).join(' ');
    }).join('');
  }

  /* ── Question builders (used by learn / test / write) ───────── */

  /** What to ask and what to expect when the learner types. */
  function typedPair(card, direction) {
    if (direction === 'audio' && card.kind === 'vocab') {
      return { prompt: null, audio: card.speak || card.term, answer: card.term, labelKey: 'study.q_listen', label: 'Type what you hear' };
    }
    var tp = typedPairBase(card);
    tp.accepted = card.accepted || [];
    return tp;
  }

  function typedPairBase(card) {
    if (card.typedDirection === 'forward') {
      return card.kind === 'fix'
        ? { prompt: card.term, answer: card.definition, labelKey: 'study.q_fix_type', label: 'Correct the sentence' }
        : { prompt: card.term, answer: card.definition, labelKey: 'study.q_type_def', label: 'Type the meaning' };
    }
    return { prompt: card.definition, answer: card.term, labelKey: 'study.q_type_term', label: 'Type the word' };
  }

  function pinnedUnique(list) {
    var seen = {}, out = [];
    list.forEach(function (v) { var k = normalize(v); if (k && !seen[k]) { seen[k] = true; out.push(v); } });
    return out;
  }

  /**
   * Multiple-choice question for one card.
   * direction "forward": prompt = term, choose the definition. "reverse": the other way round.
   * Returns null when fewer than two distinct options can be built (tiny pools).
   */
  function mcQuestion(card, pool, direction, rng, n) {
    n = n || 4;
    var r = rng || defaultRng;

    if (card.kind === 'fix') {
      var opts2 = shuffle([card.definition, card.term], r);
      return {
        type: 'mc', cardId: card.id, card: card, direction: 'forward',
        labelKey: 'study.q_fix', label: 'Which sentence is correct?', prompt: null,
        options: opts2, answerIndex: opts2.indexOf(card.definition)
      };
    }

    var dir = (direction === 'reverse' && card.reversible) ? 'reverse' : 'forward';
    var prompt = dir === 'forward' ? card.term : card.definition;
    var correct = dir === 'forward' ? card.definition : card.term;
    var field = dir === 'forward' ? 'definition' : 'term';

    var candidates = (pool || []).filter(function (c) {
      return c && c.id !== card.id && c.kind === card.kind && c[field] && normalize(c[field]) !== normalize(correct);
    });
    // Prefer look-alikes from the same theme, then the rest, each group shuffled.
    var same = shuffle(candidates.filter(function (c) { return card.theme && c.theme === card.theme; }), r);
    var rest = shuffle(candidates.filter(function (c) { return !(card.theme && c.theme === card.theme); }), r);
    var picked = pinnedUnique(same.concat(rest).map(function (c) { return c[field]; })
      .filter(function (v) { return normalize(v) !== normalize(correct); })).slice(0, n - 1);
    if (!picked.length) return null;

    var options = shuffle([correct].concat(picked), r);
    return {
      type: 'mc', cardId: card.id, card: card, direction: dir,
      labelKey: dir === 'forward' ? 'study.q_pick_def' : 'study.q_pick_term',
      label: dir === 'forward' ? 'Choose the meaning' : 'Choose the word',
      prompt: prompt, options: options, answerIndex: options.indexOf(correct)
    };
  }

  /** True/false statement for one card. For "fix" cards the statement is a sentence, right or wrong. */
  function tfQuestion(card, pool, rng) {
    var r = rng || defaultRng;
    if (card.kind === 'fix') {
      var truthful = r() < 0.5;
      return {
        type: 'tf', cardId: card.id, card: card, labelKey: 'study.q_tf_fix', label: 'Is this sentence correct?',
        prompt: null, shown: truthful ? card.definition : card.term, isTrue: truthful
      };
    }
    var others = (pool || []).filter(function (c) {
      return c && c.id !== card.id && c.kind === card.kind && c.definition && normalize(c.definition) !== normalize(card.definition);
    });
    var truthful2 = !others.length || r() < 0.5;
    var shown = truthful2 ? card.definition : others[Math.floor(r() * others.length)].definition;
    return {
      type: 'tf', cardId: card.id, card: card, labelKey: 'study.q_tf', label: 'True or false?',
      prompt: card.term, shown: shown, isTrue: truthful2
    };
  }

  return {
    shuffle: shuffle, seeded: seeded,
    normalize: normalize, stripMarks: stripMarks, levenshtein: levenshtein, checkAnswer: checkAnswer,
    levelShort: levelShort, parseMistake: parseMistake,
    fromVocabItem: fromVocabItem, fromGrammarConfusions: fromGrammarConfusions,
    dedupe: dedupe, signature: signature,
    typedPair: typedPair, mcQuestion: mcQuestion, tfQuestion: tfQuestion,
    alternatives: alternatives, attachAccepted: attachAccepted, hintText: hintText, maxHintLevel: maxHintLevel
  };
});
