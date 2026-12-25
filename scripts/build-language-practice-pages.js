#!/usr/bin/env node
/**
 * Builds one practice landing page per language.
 *
 * The practice engine is shared; these pages are stable, indexable entry points
 * that open the hub with the language and skill preselected.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'practice');

const LANGUAGES = [
  { code: 'en', name: 'English', native: 'English', badge: 'EN', grammar: true },
  { code: 'fr', name: 'French', native: 'Français', badge: 'FR', grammar: true },
  { code: 'it', name: 'Italian', native: 'Italiano', badge: 'IT', grammar: true },
  { code: 'ru', name: 'Russian', native: 'Русский', badge: 'RU', grammar: true },
  { code: 'el', name: 'Greek', native: 'Ελληνικά', badge: 'EL', grammar: true },
  { code: 'de', name: 'German', native: 'Deutsch', badge: 'DE', grammar: false },
  { code: 'es', name: 'Spanish', native: 'Español', badge: 'ES', grammar: false },
  { code: 'pt', name: 'Portuguese', native: 'Português', badge: 'PT', grammar: false },
  { code: 'hy', name: 'Armenian', native: 'Հայերեն', badge: 'HY', grammar: false },
  { code: 'ka', name: 'Georgian', native: 'ქართული', badge: 'KA', grammar: false },
  { code: 'tt', name: 'Tatar', native: 'Татарча', badge: 'TT', grammar: false },
  { code: 'ba', name: 'Bashkir', native: 'Башҡортса', badge: 'BA', grammar: false },
  { code: 'cv', name: 'Chuvash', native: 'Чӑвашла', badge: 'CV', grammar: false },
  { code: 'br', name: 'Breton', native: 'Brezhoneg', badge: 'BR', grammar: false }
];

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function page(language) {
  const { code, name, native, badge, grammar } = language;
  const base = `https://cosylanguages.github.io/COSYpractice/practice/${code}/`;
  const hub = `../../index.html?lang=${code}`;
  const dictionary = `https://cosylanguages.github.io/COSYdictionary/vocabulary/${code}/`;
  const tools = `https://cosylanguages.github.io/COSYtools/tools/${code}/`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(name)} practice · COSYpractice</title>
  <meta name="description" content="Choose vocabulary, grammar, speaking or the daily challenge to practise ${esc(name)} with COSYpractice.">
  <link rel="canonical" href="${base}">
  <link rel="icon" href="/COSYpractice/images/cosylanguages-192.png" type="image/png" sizes="192x192">
  <meta name="theme-color" content="#0ABBB5">
  <link rel="stylesheet" href="../../css/language-practice.css">
  <link rel="stylesheet" href="https://cosylanguages.github.io/COSYlanguages/css/ecosystem-strip.css?v=20261202-3">
</head>
<body data-product="practice">
  <div data-ecosystem-strip data-self="practice"></div>

  <header class="lp-topbar">
    <a class="lp-brand" href="../../index.html">COSYpractice</a>
    <span class="lp-sep" aria-hidden="true">/</span>
    <span class="lp-current">${esc(name)}</span>
  </header>

  <main class="lp-main">
    <p class="lp-eyebrow">Practice · <span lang="${code}">${esc(native)}</span></p>
    <h1>Practise ${esc(name)}</h1>
    <p class="lp-lede">Pick a skill, or start with today’s challenge. Your progress is shared across COSYdictionary, COSYtools and COSYpractice.</p>

    <section class="lp-grid" aria-label="Practice modes for ${esc(name)}">
      <a class="lp-card" href="${hub}&cat=vocabulary">
        <span class="lp-badge" aria-hidden="true">${badge}</span>
        <h2>Vocabulary</h2>
        <p>Recognise words and meanings from the ${esc(name)} dictionary.</p>
        <span class="lp-go">Start vocabulary →</span>
      </a>
      <a class="lp-card" href="${hub}&cat=grammar">
        <span class="lp-badge" aria-hidden="true">${badge}</span>
        <h2>Grammar${grammar ? '' : ' <small>· coming soon</small>'}</h2>
        <p>${grammar
          ? 'Practise forms, patterns and common confusions in short sets.'
          : `Grammar practice for ${esc(name)} is not ready yet. Try vocabulary or today’s challenge in the meantime.`}</p>
        <span class="lp-go">${grammar ? 'Start grammar →' : 'See what is available →'}</span>
      </a>
      <a class="lp-card" href="${hub}&cat=speaking">
        <span class="lp-badge" aria-hidden="true">${badge}</span>
        <h2>Speaking</h2>
        <p>Use the language aloud with guided prompts and feedback.</p>
        <span class="lp-go">Start speaking →</span>
      </a>
      <a class="lp-card lp-card-accent" href="${hub}#daily">
        <span class="lp-badge" aria-hidden="true">${badge}</span>
        <h2>Daily challenge</h2>
        <p>One short mixed task for today, with streaks and COSY points.</p>
        <span class="lp-go">Open today’s challenge →</span>
      </a>
      <a class="lp-card" href="../../progress-dashboard.html">
        <span class="lp-badge" aria-hidden="true">${badge}</span>
        <h2>Progress</h2>
        <p>See your streak, review queue and weak spots.</p>
        <span class="lp-go">Open progress →</span>
      </a>
      <a class="lp-card" href="https://cosylanguages.github.io/COSYdictionary/products/word-lab/?lang=${code}">
        <span class="lp-badge" aria-hidden="true">${badge}</span>
        <h2>Word Lab</h2>
        <p>Drill the word knowledge this language has: gender, number, plurals and vocabulary.</p>
        <span class="lp-go">Open Word Lab →</span>
      </a>
    </section>

    <section class="lp-note" aria-labelledby="lp-note-title">
      <h2 id="lp-note-title">Where each practice lives</h2>
      <p>Word drills belong to COSYdictionary Word Lab, form drills to COSYtools Form Lab, and speaking and writing to COSYpractice. This page is the ${esc(name)} entry point for the skill practice.</p>
      <p><a href="${tools}">Open the ${esc(name)} grammar tools</a> · <a href="${dictionary}">Open the ${esc(name)} dictionary</a></p>
    </section>
  </main>

  <footer class="lp-footer">
    <p><strong>COSYpractice</strong> — speaking, writing and mixed review across 14 languages.</p>
    <p><small>© COSYlanguages. Free, no account needed.</small></p>
  </footer>

  <script src="https://cosylanguages.github.io/COSYlanguages/js/ecosystem-strip.js?v=20261202-3" defer></script>
</body>
</html>
`;
}

function build() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const language of LANGUAGES) {
    const dir = path.join(OUT, language.code);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page(language));
  }
}

function check() {
  const stale = [];
  for (const language of LANGUAGES) {
    const file = path.join(OUT, language.code, 'index.html');
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== page(language)) stale.push(language.code);
  }
  return stale;
}

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const stale = check();
    if (stale.length) {
      console.error(`Language practice pages are stale: ${stale.join(', ')}`);
      process.exit(1);
    }
    console.log(`Language practice pages are up to date (${LANGUAGES.length}).`);
  } else {
    build();
    console.log(`Built ${LANGUAGES.length} language practice pages.`);
  }
}

module.exports = { LANGUAGES, page, check };
