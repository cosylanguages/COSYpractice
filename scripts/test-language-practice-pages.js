'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { LANGUAGES, check } = require('./build-language-practice-pages.js');

test('every language has a fresh practice landing page', () => {
  assert.equal(LANGUAGES.length, 14);
  assert.deepEqual(check(), []);
});

test('each page links to its language and skill entry points', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  for (const { code } of LANGUAGES) {
    const html = fs.readFileSync(path.join(__dirname, '..', 'practice', code, 'index.html'), 'utf8');
    assert.match(html, new RegExp(`index\\.html\\?lang=${code}&cat=vocabulary`));
    assert.match(html, new RegExp(`index\\.html\\?lang=${code}&cat=grammar`));
    assert.match(html, new RegExp(`index\\.html\\?lang=${code}&cat=speaking`));
    assert.match(html, new RegExp(`COSYdictionary/vocabulary/${code}/`));
    assert.match(html, new RegExp(`COSYtools/tools/${code}/`));
  }
});

test('the hub lists every language practice page', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const { code } of LANGUAGES) assert.match(html, new RegExp(`href="practice/${code}/"`));
});
