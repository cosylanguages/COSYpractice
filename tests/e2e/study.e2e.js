#!/usr/bin/env node
'use strict';

/**
 * Browser tests for the study screen. Needs Playwright and axe-core (CI installs both):
 *   npm i --no-save playwright axe-core && npx playwright install chromium
 *   node tests/e2e/study.e2e.js
 * No real network: the page is served locally and COSYdictionary / COSYmanuals come from tests/e2e/fixtures.
 */
const fs = require('fs');
const { chromium } = require('playwright');
const { serve, stubNetwork, strip, reporter } = require('./helpers.js');

const t = reporter();
const S = '#study-section ';

(async () => {
  const server = await serve();
  const browser = await chromium.launch();
  const errors = [];

  const outDir = require('path').join(__dirname, 'out');
  async function shot(page, name) { try { fs.mkdirSync(outDir, { recursive: true }); await page.screenshot({ path: require('path').join(outDir, name + '.png') }); } catch (e) { /* best effort */ } }
  async function newPage(opts) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1000, height: 900 }, serviceWorkers: 'block' }, opts || {}));
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
    await stubNetwork(page, server.url);
    return { ctx, page };
  }
  async function open(page) {
    await page.goto(server.url + '/index.html');
    await ready(page);
  }
  async function ready(page, min) {
    await page.waitForFunction(m => { const n = parseInt((document.querySelector('#study-count') || {}).textContent, 10); return n >= (m || 1); },
      min || 1, { timeout: 15000 });
  }
  const mode = (page, id) => page.locator(S + `[data-mode=${id}]`).click();
  const result = page => page.locator(S + '.st-result');
  const done = page => page.locator('#study-section button:text-is("Done")').click();

  async function axeCheck(page, label) {
    await page.addScriptTag({ content: fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8') });
    const r = await page.evaluate(() => window.axe.run('#study-section', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }));
    const bad = r.violations.map(v => v.id + ' x' + v.nodes.length + ' (' + v.nodes[0].target.join(' ') + ')');
    t.ok(bad.length === 0, 'axe: ' + label + (bad.length ? ' -> ' + bad.join('; ') : ''));
  }

  /* ───────────────────────── free tier, English ───────────────────────── */
  {
    const { ctx, page } = await newPage();
    await open(page);
    t.ok(parseInt(await page.locator('#study-count').innerText(), 10) === 28, 'vocabulary: 28 fixture cards loaded');
    t.ok(await page.locator(S + '.st-mode:not(.off)').count() === 6, 'all six modes enabled');
    t.ok(await page.locator(S + '.st-pill', { hasText: 'Saved on this device' }).count() === 1, 'free tier badge');
    await axeCheck(page, 'home');
    await page.selectOption('#study-size', '10');

    // Flashcards
    await mode(page, 'flashcards');
    const face = page.locator(S + '.st-fcard');
    const name = await face.getAttribute('aria-label');
    const shown = await face.locator('.st-fcard-text').innerText();
    t.ok(name.includes(shown) && /flip/i.test(name), 'flashcards: accessible name carries the card text: ' + name);
    await axeCheck(page, 'flashcards');
    await face.click();
    t.ok(await page.locator(S + '.st-fcard.flipped').count() === 1, 'flashcards: click flips');
    await page.keyboard.press('Space');
    t.ok(await page.locator(S + '.st-fcard.flipped').count() === 0, 'flashcards: Space flips exactly once');
    for (let i = 0; i < 10; i++) await page.keyboard.press('2');
    t.ok(await result(page).count() === 1, 'flashcards: results after ten "know it"');
    await done(page);
    t.ok(await page.locator(S + '.st-grid').isVisible(), 'Done returns to the mode list');

    // Review
    await mode(page, 'review');
    let graded = 0;
    for (let i = 0; i < 60 && await result(page).count() === 0; i++) {
      await page.keyboard.press('Space');
      if (await page.locator(S + '.st-grades').count()) { await page.keyboard.press('3'); graded++; }
    }
    t.ok(graded >= 1 && await result(page).count() === 1, 'review: graded ' + graded + ' cards');
    await done(page);

    // Learn (answers are picked up from the feedback so the loop can finish)
    await mode(page, 'learn');
    const known = {};
    let steps = 0;
    for (; steps < 400 && await result(page).count() === 0; steps++) {
      const prompt = (await page.locator(S + '.st-prompt').first().innerText().catch(() => '')).trim();
      if (await page.locator(S + '.st-opt:not([disabled])').count()) {
        const texts = await page.locator(S + '.st-opt').allInnerTexts();
        const k = texts.findIndex(x => x.replace(/^\d\s*/, '').trim() === known[prompt]);
        await page.locator(S + '.st-opt').nth(k >= 0 ? k : 0).click();
        const cont = page.locator(S + '.st-slot .st-primary');
        if (await cont.count()) { known[prompt] = (await page.locator(S + '.st-opt.right').innerText()).replace(/^\d\s*/, '').replace(/\s*\(.*\)\s*✓?$/, '').replace(/✓$/, '').trim(); await cont.click(); }
        else await page.waitForTimeout(760);
      } else if (await page.locator(S + 'input.st-input').count()) {
        await page.locator(S + 'input.st-input').fill(known['T' + prompt] || 'zzz');
        await page.keyboard.press('Enter');
        const fb = page.locator(S + '.st-fb');
        await fb.waitFor();
        if (await fb.evaluate(e => e.classList.contains('bad'))) {
          known['T' + prompt] = await fb.locator('.st-fb-row b').last().innerText();
          await page.locator(S + '.st-fb .st-primary').first().click();
        } else await page.waitForTimeout(950);
      } else if (await page.getByRole('button', { name: 'Next round' }).count()) await page.getByRole('button', { name: 'Next round' }).click();
      else await page.waitForTimeout(60);
    }
    t.ok(steps < 400 && await result(page).count() === 1, 'learn: finished in ' + steps + ' steps');
    await done(page);

    // Write
    await mode(page, 'write');
    let w = 0;
    for (; w < 60 && await result(page).count() === 0; w++) {
      if (w % 2) { await page.locator(S + 'input.st-input').fill('zzz'); await page.keyboard.press('Enter'); }
      else await page.getByRole('button', { name: "Don't know" }).click();
      await page.locator(S + '.st-fb .st-primary').first().click();
    }
    t.ok(await result(page).count() === 1, 'write: finishes after ' + w + ' questions');
    await done(page);

    // Test
    await mode(page, 'test');
    await page.locator(S + 'button[type=submit]').click();
    t.ok(await page.locator(S + '.st-paper .st-opt').count() > 0, 'test: paper has choices');
    await axeCheck(page, 'test paper');
    await page.locator(S + '.st-paper .st-opt').first().click();
    await page.locator(S + '.st-actions .st-primary').last().click();
    t.ok(/%/.test(await result(page).innerText()), 'test: graded');
    await done(page);

    // Match: screen-reader support and play-through
    await mode(page, 'match');
    await page.selectOption('#st-pairs', '4');
    await page.locator(S + 'button[type=submit]').click();
    const board = page.locator(S + '.st-board');
    t.ok(/4 pairs/.test(await board.getAttribute('aria-label')), 'match: board has a group label');
    const firstTerm = page.locator(S + '.st-tile[data-side=term]').first();
    const lbl = await firstTerm.getAttribute('aria-label');
    t.ok(/, word$/.test(lbl), 'match: tile name says which side it is: ' + lbl);
    await axeCheck(page, 'match board');
    await firstTerm.click();
    t.ok(await firstTerm.getAttribute('aria-pressed') === 'true', 'match: selected tile is aria-pressed');
    await page.waitForFunction(() => /Selected/.test(document.querySelector('#study-live').textContent));
    t.ok(true, 'match: selection is announced in the live region');
    await firstTerm.click();
    t.ok(await firstTerm.getAttribute('aria-pressed') === 'false', 'match: deselect clears aria-pressed');
    let solved = 0;
    for (let k = 0; k < 4; k++) {
      const term = await page.locator(S + '.st-tile[data-side=term]:not(.done):not([disabled])').first().elementHandle();
      await term.click();
      const defs = page.locator(S + '.st-tile[data-side=def]:not(.done):not([disabled])');
      const n = await defs.count();
      for (let d = 0; d < n; d++) {
        await defs.nth(d).click();
        await page.waitForTimeout(30);
        if (await term.evaluate(e => e.classList.contains('done'))) { solved++; break; }
        await page.waitForTimeout(480);
        await term.click();
      }
    }
    t.ok(solved === 4, 'match: solved by elimination');
    await page.waitForSelector(S + '.st-result');
    t.ok(/Mistakes/.test(await result(page).innerText()), 'match: result screen');
    await done(page);

    // multiple choice marks right/wrong in text, not only colour
    await mode(page, 'learn');
    for (let i = 0; i < 30 && await page.locator(S + '.st-opt').count() === 0; i++) await page.waitForTimeout(50);
    const opts = page.locator(S + '.st-opt');
    const idx = await opts.count();
    if (idx) {
      await opts.first().click();
      t.ok(await page.locator(S + '.st-opt .st-sr').count() >= 1, 'choices: result is also available as text for screen readers');
    }
    await page.keyboard.press('Escape');
    t.ok(await page.locator(S + '.st-grid').isVisible(), 'Esc leaves a mode');

    // persisted locally
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('cosy_study_v1') || '{}'));
    t.ok(Object.keys(st.cards || {}).length >= 5 && (st.sessions || []).length >= 5, 'free tier: progress saved in this browser');

    // grammar from COSYmanuals fixture
    await page.locator(S + 'button:has-text("Grammar")').click();
    await ready(page);
    t.ok(parseInt(await page.locator('#study-count').innerText(), 10) >= 6, 'grammar: cards from COSYmanuals');
    await mode(page, 'learn');
    t.ok(await page.locator(S + '.st-qlabel').count() > 0, 'grammar: learn opens a question');
    await page.keyboard.press('Escape');

    // narrow screen, dark mode
    await page.setViewportSize({ width: 390, height: 800 });
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    // Only the study screen is ours to judge: nothing inside it may stick out of a phone-width window.
    const wide = await page.evaluate(() => Array.from(document.querySelectorAll('#study-section *'))
      .filter(e => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.st-sr'))
      .slice(0, 5).map(e => e.tagName.toLowerCase() + '.' + e.className + ' right=' + Math.round(e.getBoundingClientRect().right)));
    t.ok(wide.length === 0, 'study screen fits a 390px window' + (wide.length ? ': ' + wide.join('; ') : ''));
    await shot(page, 'mobile-home');
    await ctx.close();
  }

  /* ───────────────────────── reduced motion ───────────────────────── */
  {
    const { ctx, page } = await newPage({ reducedMotion: 'reduce' });
    await open(page);
    await page.selectOption('#study-size', '10');
    await mode(page, 'flashcards');
    await page.keyboard.press('2');
    const dur = await page.locator(S + '.st-meter-fill').evaluate(e => getComputedStyle(e).transitionDuration);
    t.ok(/^0s(, 0s)*$/.test(dur), 'reduced motion: progress bar does not animate (' + dur + ')');
    t.ok(await page.evaluate(() => document.getAnimations().length === 0), 'reduced motion: no running animations');
    await ctx.close();
  }

  /* ───────────────────────── typing: hints, accents, several answers ───────────────────────── */
  {
    const { ctx, page } = await newPage();
    await open(page);
    await page.getByRole('button', { name: 'Français' }).click();
    await ready(page, 20);
    await page.selectOption('#study-size', 'all');

    await mode(page, 'write');
    const hint = page.getByRole('button', { name: /Hint: first letter/ });
    await hint.click();
    const l1 = await page.locator(S + '.st-hintline').innerText();
    t.ok(/^\S( _)+/.test(l1), 'hint: first letter plus blanks: ' + JSON.stringify(l1));
    await page.getByRole('button', { name: /More letters/ }).click();
    t.ok((await page.locator(S + '.st-hintline').innerText()) !== l1, 'hint: second press reveals more');
    await page.locator(S + 'input.st-input').fill('zzz');
    await page.keyboard.press('Enter');
    const fb = page.locator(S + '.st-fb');
    await fb.waitFor();
    const expected = await fb.locator('.st-fb-row b').last().innerText();
    t.ok(l1.trim()[0].toLowerCase() === strip(expected)[0].toLowerCase(), 'hint: letter matches the answer (' + expected + ')');
    await page.keyboard.press('Escape');

    // collect the accented answers (the French fixture has twelve)
    const accented = {};
    await mode(page, 'write');
    for (let i = 0; i < 20 && await result(page).count() === 0; i++) {
      const prompt = (await page.locator(S + '.st-prompt').first().innerText()).trim();
      await page.getByRole('button', { name: "Don't know" }).click();
      const e = await page.locator(S + '.st-fb .st-fb-row b').last().innerText();
      if (strip(e) !== e && !/\s/.test(e)) accented[prompt] = e;
      await page.locator(S + '.st-fb .st-primary').first().click();
    }
    await page.keyboard.press('Escape');
    t.ok(Object.keys(accented).length >= 5, 'found accented answers: ' + Object.values(accented).slice(0, 6).join(', '));

    async function tryStripped(setting) {
      await page.selectOption('#study-accents', setting);
      await mode(page, 'write');
      for (let i = 0; i < 30; i++) {
        const prompt = (await page.locator(S + '.st-prompt').first().innerText()).trim();
        if (accented[prompt]) {
          await page.locator(S + 'input.st-input').fill(strip(accented[prompt]));
          await page.keyboard.press('Enter');
          const f = page.locator(S + '.st-fb');
          await f.waitFor();
          const out = { cls: await f.getAttribute('class'), text: await f.innerText(), override: await page.getByRole('button', { name: 'I was right' }).count() };
          await page.keyboard.press('Escape');
          return out;
        }
        await page.getByRole('button', { name: "Don't know" }).click();
        await page.locator(S + '.st-fb .st-primary').first().click();
      }
      await page.keyboard.press('Escape');
      return null;
    }
    const a = await tryStripped('ignore');
    t.ok(a && /ok/.test(a.cls), 'accents "ignore": accent-free answer is correct');
    const c = await tryStripped('almost');
    t.ok(c && /close/.test(c.cls) && c.override === 1, 'accents "almost": close, with "I was right"');
    const d = await tryStripped('strict');
    t.ok(d && /bad/.test(d.cls) && d.override === 0 && /accents must match/i.test(d.text), 'accents "strict": wrong, no override');
    t.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('cosy_study_prefs')).accents) === 'strict', 'accent setting is remembered');

    await page.selectOption('#study-size', '10');
    await mode(page, 'test');
    for (const k of ['mc', 'tf', 'match']) await page.locator('#st-t-' + k).uncheck();
    await page.locator(S + 'button[type=submit]').click();
    t.ok(await page.locator(S + '.st-paper .st-hintrow button').count() >= 3, 'test: hint buttons on written questions');
    t.ok(await page.locator(S + '.st-note').count() === 1, 'test: half-point note shown');
    await page.locator(S + '.st-actions .st-primary').last().click();
    t.ok(/%/.test(await result(page).innerText()), 'test: submits');
    await ctx.close();
  }

  /* ───────────────────────── account tier with a fake Supabase client ───────────────────────── */
  {
    const { ctx, page } = await newPage();
    await page.addInitScript(() => {
      window.__rows = [];
      const builder = () => {
        const b = { select: () => b, eq: () => b, gt: () => b, order: () => b, limit: () => b,
          upsert: r => { window.__rows.push(...r); return Promise.resolve({ error: null }); },
          then: res => Promise.resolve({ data: [], error: null }).then(res) };
        return b;
      };
      window.COSY_SUPABASE = {
        auth: { getSession: () => Promise.resolve({ data: { session: { user: { id: 'user-1' } } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
        from: () => builder()
      };
    });
    await open(page);
    await page.locator(S + '.st-pill-account').waitFor();
    t.ok(true, 'account tier: badge switches to the account state');
    await page.selectOption('#study-size', '10');
    await mode(page, 'flashcards');
    for (let i = 0; i < 10; i++) await page.keyboard.press('2');
    await result(page).waitFor();
    await page.waitForFunction(() => window.__rows.length > 0, null, { timeout: 8000 });
    t.ok(true, 'account tier: grades are pushed to Supabase (' + await page.evaluate(() => window.__rows.length) + ' rows)');
    t.ok(await page.evaluate(() => window.__rows.every(r => r.user_id === 'user-1')), 'account tier: rows belong to the signed-in user');
    await ctx.close();
  }

  t.ok(errors.length === 0, 'no console or page errors' + (errors.length ? ': ' + JSON.stringify(errors.slice(0, 3)) : ''));
  console.log(`\n${t.pass} passed, ${t.fail} failed`);
  await browser.close();
  await server.close();
  process.exit(t.fail ? 1 : 0);
})().catch(async e => { console.error('CRASH', e); process.exit(2); });
