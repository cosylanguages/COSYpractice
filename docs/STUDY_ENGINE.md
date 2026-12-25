# Study engine

Flashcards, Learn, Review (spaced repetition), Test, Match and Write, built on COSY dictionary.
The screen is `#study-section` on the home page. Code is in `_engine/study/`.

## Cards

- **Vocabulary** comes from COSYdictionary through the page's own loaders (`COSY.loadLanguageData`, `gameUtils.getVocabPool`).
- **Grammar** comes from COSYmanuals `data/grammar/confusions_<lang>.json` (en, fr, it, ru, el).
  Each point becomes a grammar card; each `common_mistakes` entry becomes a "fix" card.
  The URL is pinned to a commit (`MANUALS_SHA` in `loader.js`). To update, change the SHA, the URL in
  `scripts/check-external-refs.js`, and run `node scripts/test-study-loader.js`.
  Self-hosting: set `window.COSY_MANUALS_BASE` before the scripts load.

## Two tiers

| | Free | Signed in (Supabase) |
|---|---|---|
| All six modes | yes | yes |
| Progress, history, best times | this browser (`localStorage`, key `cosy_study_v1`) | same, plus synced to your account |
| Supabase code downloaded | never | only when a project is configured and a session exists |

Sync is background and last-write-wins per card. The local copy always drives the UI, so the site works offline.
A different account on the same browser starts from an empty local copy; the first sign-in adopts existing anonymous progress.

## Turning on sync

1. Apply `supabase/migrations/20261208000000_study_engine.sql` (tables, RLS, stale-write trigger).
2. Put the project URL and the **anon** key in `_engine/study/config.js`. Never use a service_role key.
   The pinned supabase-js is loaded from jsDelivr with a subresource-integrity hash (`SUPABASE_JS` in `boot.js`).
3. Learners who already have a Supabase session for that project (same origin) are recognised automatically.
   This repo has no sign-in form of its own.

## Typing: several answers, hints, accents

- **More than one correct answer.** Cards with the same prompt accept each other's answers (two words with the same
  meaning; two right versions of one wrong sentence), and `a / b` in an answer lists variants. Feedback shows "Also accepted".
- **Hints.** Write, Learn and Test show a hint button on typed questions. Each press reveals one more letter (of every word
  for sentences), up to about half. A correct answer after a hint is graded Hard in the scheduler; in a Test it scores half a point.
- **Accents.** "Accents when typing" has three settings: forgive (accent-only differences are correct), warn
  (default: wrong but shown as "almost", with an "I was right" button) and strict (wrong, no override). Saved per browser.

## Accessibility

Card text is the accessible name of a flashcard; Match tiles say whether they are a word or a meaning and are
`aria-pressed` while selected; answers, matches and results are announced through one polite live region; right and wrong
answers carry text and a symbol as well as colour; `prefers-reduced-motion` turns animation off; forced-colors mode has its own states.

## Scheduling

SM-2-like: boxes 0-5, grades again/hard/good/easy, 10 minute relearn, intervals capped at 365 days.
Every mode reports grades; only the scheduler decides due dates. Legacy `cosy_srs_data` is imported once.

## Tests

`node scripts/test-study-{core,modes,store,supabase,loader,boot}.js` (run in CI).
Browser tests: `tests/e2e/study.e2e.js` drives every mode in headless Chromium against committed fixtures
(`tests/e2e/fixtures`, no real network), runs axe-core on each screen, checks reduced motion, and runs the account
tier against a fake Supabase client. CI runs it as the `e2e` job. Locally:
`npm i --no-save playwright axe-core && npx playwright install chromium && node tests/e2e/study.e2e.js`.

Set `COSYMANUALS_GRAMMAR_DIR` to a COSYmanuals `data/grammar` folder to also check the real files.
