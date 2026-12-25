# COSYpractice

Free vocabulary and speaking practice in 14 languages, with grammar sets in English, French, Italian, Russian and Greek. Static site, no build step, no backend, no account.
Live at https://cosylanguages.github.io/COSYpractice/

## What is here
- `index.html` + `hub.js`: start a session, quick start, daily challenge, weak spots, projector mode.
- `_engine/`: the exercise engine (sessions, scoring, feedback, renderers) and the cross-course SRS store (`progress.js`). `types/`: vocabulary, writing (daily challenge) and concept check.
- `practice/<lang>/index.html`: a stable landing page for each of the 14 languages. It links vocabulary, grammar, speaking, the daily challenge, Word Lab and the dictionary; `index.html?lang=<code>&cat=<skill>` opens the hub with that language and skill selected. Regenerate with `node scripts/build-language-practice-pages.js`.
- `progress-dashboard.html`: cross-course CEFR progress, stored in the browser.
- `cognitive-immersion.html`: planning tools for immersion, spacing and retrieval practice.
- `css/`: `core.css` pulls the shared foundation (fonts, tokens, base, layout) from COSYlanguages and keeps only practice components locally; `practice-new.css`, `daily.css`, `shell.css`, `practice-modern.css` are the design layer.
- `js/shell.js`: top bar and footer shared with the other COSY sites. Theme and language live in localStorage and follow the reader across COSY sites.
- `i18n/`: interface strings for the same 5 languages.

## Data & Content Integration
Lesson content is dynamically integrated from **COSYdictionary** and **COSYplatform**:
- `data/schemas/themes.json` is a vendored copy of **COSYdictionary** `schemas/themes.json`; `hub.js` loads it locally and falls back to a pinned COSYdictionary commit. `scripts/check-shared-themes.js` fails CI when the copy drifts. `vocabulary/<lang>/index.json` is still loaded from COSYdictionary at runtime.
- `taxonomy/vocab-confusion-pairs.json`, `taxonomy/grammar-confusion-pairs.json` and `taxonomy/french-grammar-confusion-pairs.json` from **COSYdictionary**. `js/taxonomy.js` loads the vocabulary taxonomy at start-up; the grammar taxonomies are metadata for data tooling and future content, while the curated grammar banks in `data/` supply the questions. The vocabulary file supplies the 273 pair options in the category picker; a pair is selected as `pair:<id>` and `js/shared.js` filters the COSYdictionary vocabulary pool to the two terms.
- Grammar lessons and curriculum from **COSYplatform**; CCQ and phonology reference from **COSYmanuals** (loaded at runtime from `https://cosylanguages.github.io/COSYmanuals/data/grammar/reference/`)
- The exercise engine and SRS store live in `_engine/`; shared practice helpers (speech, vocabulary filtering, theme matching) live in `js/shared.js`. They depend on practice runtime globals (`vocabularyData`, `getLevelCode`, theme helpers), so they stay practice-owned. COSYtools vendors the scheduler/store as `shared/vendor/practice-kit-*.js` and writes `cosy_study_v1` through a compatibility adapter in `shared/engines/srs-store.js`.
- Vocabulary and grammar sessions are generated at runtime from COSYdictionary entries, plus the curated grammar banks in `data/grammar_confusion_pairs.js` and `data/french_grammar_confusion_pairs.js`. Greek B1 also has a committed lesson-aligned set in `data/greek_b1_lesson_exercises.js`.

### Practice ownership
Practice has three axes. COSYpractice owns the engine (scheduler, grading, session shape, progress store and item contract), not the knowledge itself:
- **Word knowledge** — gender, number, plural, articles, agreement, vocabulary — belongs to COSYdictionary Word Lab.
- **Form knowledge** — conjugation, declension, case government, verb + preposition, phrasal verbs and collocations — belongs to COSYtools Form Lab.
- **Usage and skills** — speaking, writing, mixed review and the cross-course SRS — belongs to COSYpractice Practice Studio.

A surface may reuse the engine without owning the data, and a data owner may ship a small drill without owning the scheduler. The canonical map is `COSYdictionary/docs/practice.md` and `COSYdictionary/taxonomy/practice-facets.json`.

### Greek B1 lesson exercises
`data/greek_b1_lesson_exercises.js` maps the 65 Greek B1 lessons to 260 practice
questions: three vocabulary meaning questions built from each lesson's own word
list and one grammar question from the lesson's B1 grammar topic. Every question
prompt is unique across the 65 sets. Glosses live in
`data/greek_b1_lesson_glosses.json`; the grammar picker shows the 65 lessons
grouped by unit when Greek B1 is selected. Regenerate the exercise file with
`python3 scripts/build-greek-b1-exercises.py` after changing a lesson or gloss,
and validate it with `node scripts/test-greek-b1-exercises.js`.

### Repository boundaries
| Content | Owner |
|---|---|
| Vocabulary, themes, word/verb of the day | COSYdictionary |
| Vocabulary and grammar confusion-pair taxonomy | COSYdictionary (`taxonomy/*-confusion-pairs.json`) |
| Curriculum, grammar lessons | COSYplatform |
| CCQ, phonology reference | COSYmanuals |
| Daily speaking and writing prompts, practice engine, SRS store | COSYpractice |
| Word knowledge drills (gender, number, plural, articles, agreement, vocabulary) | COSYdictionary Word Lab |
| Form knowledge drills (conjugation, declension, case government, verb + preposition, phrasal verb, collocation) | COSYtools Form Lab |
| Shared fonts, design tokens, base CSS, logo | COSYlanguages |
| Practice data and speech helpers | COSYpractice (`js/shared.js`); COSYtools vendors the scheduler/store; its form session UI stays local |

## DELF/DALF theme catalogue
`data/exam/fr/delf-dalf-themes.json` is the canonical list of French exam themes supplied for
DELF B1, DELF B2, DALF C1 and DALF C2: 55 categories and 545 themes, with the official speaking
and writing parts, timings and word targets for each level. It also records exam-format notes,
method advice and example subjects for speaking, writing and reading. French daily cards carry a
`theme` field pointing at a category, so a prompt can be traced back to the exam theme it practises.
COSYlanguages renders the catalogue on its Exam Preparation course page; COSYplatform and
COSYmanuals build their French exam track from the same category ids. DALF C2 writing is a single
structured text of 700 words minimum in 3 h 30. Check it with `node scripts/test-exam-themes.js`.

## Daily elements
This repository owns the daily speaking and writing prompts (`data/daily/<lang>/speaking.json`,
`writing.json`) and the rotating Daily Challenge. The other daily elements live where they belong;
the page links out to them instead of copying their content.

| Element | Owner |
|---|---|
| Speaking and writing prompts, Daily Challenge | COSYpractice (`data/daily/<lang>/`, `hub.js`) |
| Word, verb, verb + preposition, phrasal verb and idiom of the day | [COSYdictionary](https://github.com/cosylanguages/COSYdictionary) |
| Fun fact and the hub daily strip | [COSYlanguages](https://github.com/cosylanguages/COSYlanguages) |
| Cultural spotlights | [COSYevents](https://github.com/cosylanguages/COSYevents) |

The page mounts the shared directory from COSYlanguages with
`<div data-daily-directory data-self="practice">`. Validate the prompts with
`node scripts/validate-daily-prompts.js`.

Armenian, Georgian, Tatar, Bashkir, Chuvash and Breton teach the general course
only. Their exam-track cards were removed on 2026-12-11, so each holds 700 curated
general cards. The coverage scripts and `audit-daily-library.js` enforce that scope.

## Develop
`python3 -m http.server 8000` and open http://localhost:8000/. Nothing to install.

## Conventions
Never commit tokens or keys. Keep the site free of tracking. Prefer editing `practice-modern.css` over the legacy sheets.

## Notes
- Vocabulary is loaded from COSYdictionary per request (own timeouts). A chosen level only loads that level's files; "all levels + all themes" loads a random sample of about 900 entries, so a session starts in a second or two instead of pulling every theme file.
- Confusion-pair sessions use a `pair:<id>` theme. The picker shows the COSYdictionary taxonomy; selecting a pair sets the level to the pair's level and filters the loaded pool to `termA`/`termB`, so no per-pair drill file is needed. Only pairs marked `covered` (both terms present in COSYdictionary) are offered; the taxonomy keeps uncovered pairs for future vocabulary work. A pair's level sets the picker, but both terms stay in the session even when their COSYdictionary entries are tagged at different CEFR levels. Inflected pairs such as `person`/`people` or `relative`/`relatives` are expanded to the surface form the pair names, so the session quizzes the actual contrast.
- Phonology and CCQ reference files are fetched from COSYmanuals GitHub Pages; no local copy is bundled.
- COSYdictionary stores definitions and examples as plain strings; the loader converts them to `{ text }` objects the engine expects.
- Interface language (`i18n/`): static text uses `data-i18n` / `data-translate-key`; engine text (session header, feedback, buttons) is translated at run time from `_phrases` and `_patterns` in each language file. To add a string, add it to all five files.
- Exercise data covers 14 languages in COSYdictionary. The interface, setup pills and i18n cover five (en, fr, it, ru, el); `quickStart` can still launch the other nine from a URL.
- The course-progress store in `_engine/progress.js` keeps one record per existing course item in `localStorage`, with intervals of 0, 1, 3, 7, 14 and 30 days. The progress dashboard reads it; no account or backend is involved. New practice items use the canonical shared store below.
- `_engine/study/scheduler.js` and `_engine/study/store.js` are the canonical shared SRS for practice items. COSYdictionary's Word Lab vendors a pinned copy under `shared/vendor/practice-kit/` and writes the same `cosy_study_v1` store, so one item is scheduled the same way on both surfaces. COSYtools form drills now write the same `cosy_study_v1` store through a compatibility adapter that migrates their old per-tool keys. Their cards use the COSYdictionary entry id plus facet when the tool dataset carries one; generated maps cover every form page and prefer the real COSYdictionary entry id, so phrase keys such as `avoir besoin` migrate to `fr:avoir-besoin-de:phrase` rather than a slug guess. COSYtools also generates a lexical snapshot from COSYdictionary for definitions, examples, transcription, relations, level and grammatical metadata; drill rules stay in COSYtools. Bump the pinned commit in COSYdictionary when these files change. The cross-repo ownership map is `COSYdictionary/docs/practice.md`.
- `cosy_srs_data` (`_engine/core.js`) and `cosy-progress-v1` (`_engine/progress.js`) are legacy stores. The study store imports `cosy_srs_data` once; the course dashboard still reads `cosy-progress-v1`. The study engine and Word Lab write `cosy_study_v1`; `_engine/core.js` still writes the legacy map for the old course practice and should be migrated. COSYtools uses `shared/engines/srs-store.js` as an adapter: it reads the old per-tool keys, imports or merges them into `cosy_study_v1`, and keeps the old keys as a rollback snapshot. Do not add a third key.

## License

Copyright (c) 2026 COSY Languages. All rights reserved. This repository is public so that it can be read and used online; it is not open source. See `LICENSE`.
