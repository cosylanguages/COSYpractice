# Daily speaking and writing prompts: audit and repairs

> Superseded in part: the site is adults-only since 2026-12-07. Audience tags
> and the age-coverage work below were removed with the audience system; the
> findings about images, partners, level fit and duplicates still stand.

Audit of `data/daily/<lang>/{speaking,writing}.json` (14 languages) against how the
COSYlanguages daily strip actually works: no images, no audio, no source texts, no
teacher and usually no partner. The learner reads one prompt, speaks or writes alone,
and continues with follow-up questions.

## Language scope (2026-12-11)

Armenian, Georgian, Tatar, Bashkir, Chuvash and Breton teach the general course
only. Their exam-track cards were deleted — 250 speaking and 250 writing cards per
language, 3,000 in total — so each now holds 700 curated cards: 200 at A1 and 100 at
each of A2–C2, all general. `scripts/test-speaking-coverage.js`,
`scripts/test-writing-coverage.js` and `scripts/audit-daily-library.js` carry the same
`GENERAL_ONLY` set: they require no exam cards in those six languages and target 50
general speaking plus 50 general writing per A2–C2 level. The other eight languages
keep both tracks and the existing 1,200-card target (English 1,201).

Run the checks with:

```bash
node scripts/validate-daily-prompts.js
node scripts/test-speaking-coverage.js
node scripts/test-writing-coverage.js
node scripts/apply-daily-followups.js   # idempotent top-up from the question bank
```

## What was found

| Problem | Scale before | What it does to a solo learner |
|---|---|---|
| Fewer than three follow-up questions | 1,632 curated cards (948 speaking, 684 writing) | The conversation stops after one answer; writing cards had no extension at all |
| Prompts that require an image, photo, chart, passage or lecture | 90+ cards | The learner cannot start: the material is not in the strip and there are no links |
| Prompts that require a partner, examiner or second person | 25+ cards | The learner has nobody to talk to |
| A1 prompts using past simple or conditionals | 16 cards | The grammar is A2, not beginner |
| Checklist reused across genres | Most writing cards | A report is told to "start and finish politely"; a scene is told to state a counterargument |

## What changed

### 1. Three follow-up questions on every curated card

`data/daily/_question-bank.json` holds a small bank per language, skill and CEFR tier.
`scripts/apply-daily-followups.js` appends only the missing questions, so the hand-written
ones stay first. Every curated card now has exactly three:

- Speaking: describe / opinion / interaction, chosen from the card's `activity` or from
  keywords in `prompt`, `task` and `part`.
- Writing: one set per tier, used after the draft.

`scripts/validate-daily-prompts.js` now fails when a curated speaking or writing card has
fewer or more than three. The strip already renders this block for both tabs.

### 2. Self-contained prompts

Every prompt that pointed at material the strip does not provide was rewritten to stand
alone. The pattern, with examples:

- Picture description → describe a real or imagined place: "Describe your bedroom: name
  five things in it and say where each thing is."
- Picture story → "Tell a short story in the present tense: a person opens a door, sees
  something surprising, and decides what to do."
- Photo comparison → "Compare two workplaces: an office and an outdoor job."
- Read/listen integrated task → "Explain two ways remote work can harm productivity and
  two ways it can help."
- IELTS Task 1 chart → the figures are written into the prompt: "Coal fell from 60% to
  20%, gas rose from 20% to 35%, and renewables rose from 5% to 40% between 1990 and 2020."
- "Refer to the given texts" → "Refer to two arguments you have read or heard."
- "Interview your partner" → "Think of a person you know well. Answer five questions about
  their normal day."
- "Ask the examiner" → the learner formulates the questions for an imagined office or
  examiner, or answers the examiner's side alone.

The same repair was applied in all 14 languages. The `x1`, `x2`, `x11`, `c25`, `c31`,
`wx22`, `wx23` and `wgx10` families were the main offenders.

### 3. CEFR corrections

Cards whose grammar is A2 were retagged rather than rewritten where the topic was still
useful: last birthday, yesterday's food, a postcard about yesterday. Where the level tag
was the only problem, the card moved to A2. Where the exam label pinned it to A1 (the
English numbers-and-prices card), the prompt was rewritten in the present.

Two replacement A1 cards were added to keep the coverage floor after the retagging:
`en:writing:wy0` and `de:speaking:y0`.

### 4. Audience tagging

The audience system was removed when the site became adults-only: there is no "For:"
control, no `cosy_audience_preference` key and no audience field on a card. The strip
ranks by level alone, so every card serves the same audience.

A1 and A2 are deliberately concrete: rooms, family, morning routines, food and clothes.
The B1 and B2 cards widen the range without assuming a particular life outside work. Cards
carry no audience tag, because the site is adults-only.

### 5. Per-language totals

| Language | Curated speaking | Curated writing | Speaking cards topped up | Writing cards topped up | `young` speaking | `teen` speaking | `adult` speaking | `senior` speaking |
|---|---|---|---|---|---|---|---|---|
| en | 123 | 66 | 94 | 65 | 63 | 95 | 122 | 122 |
| fr | 160 | 104 | 131 | 104 | 56 | 110 | 159 | 159 |
| it | 105 | 49 | 76 | 49 | 56 | 85 | 104 | 104 |
| ru | 105 | 49 | 76 | 49 | 56 | 84 | 104 | 104 |
| el | 105 | 49 | 76 | 48 | 56 | 85 | 104 | 104 |
| de | 82 | 42 | 52 | 41 | 43 | 65 | 79 | 79 |
| es | 83 | 42 | 54 | 41 | 42 | 65 | 80 | 80 |
| pt | 82 | 42 | 53 | 41 | 42 | 64 | 79 | 79 |
| hy | 80 | 42 | 56 | 41 | 41 | 64 | 77 | 77 |
| ka | 80 | 42 | 56 | 41 | 41 | 64 | 77 | 77 |
| tt | 80 | 42 | 56 | 41 | 41 | 64 | 77 | 77 |
| ba | 80 | 42 | 56 | 41 | 41 | 64 | 77 | 77 |
| cv | 80 | 42 | 56 | 41 | 41 | 64 | 77 | 77 |
| br | 80 | 42 | 56 | 41 | 41 | 64 | 77 | 77 |

### 6. Level ceiling

The roadmap is now encoded in `COSYlanguages/js/data/languages.js`
(`window.COSY_LANGUAGE_LEVELS`): English, French and Russian offer A1-C2,
Italian and Greek offer A1-B2, and the other nine languages offer A1 and A2. The daily strip renders only the available buttons,
clamps a level chosen in a richer language to the nearest available band, and prints a
short note when the ceiling is lower than six levels. A host with more content can
override one mount with `data-levels="a1,a2,b1-b2"`.

The prompt files still contain the higher bands for every language. They are kept for
the day each course opens; the strip simply does not offer them yet. Do not delete
them.

## Six-level CEFR fit (2026-12-10)

The daily strip offers six separate levels. Every curated card now carries one
exact level; there are no `B1-B2` or `C1-C2` tags left in the prompt files. A
count of every curated card after the general-only deletion (13,801 cards, each
filling one level-slot):

| Level | Speaking | Writing | Total |
|---|---:|---:|---:|
| A1 | 1401 | 1400 | 2801 |
| A2 | 1100 | 1100 | 2200 |
| B1 | 1100 | 1100 | 2200 |
| B2 | 1100 | 1100 | 2200 |
| C1 | 1100 | 1100 | 2200 |
| C2 | 1100 | 1100 | 2200 |

The 1,109 paired curated cards were split rather than duplicated; 204 legacy
non-curated range cards were split the same way. Exam cards follow the
exam name: Cambridge B1 Preliminary, Trinity ISE I, DELF B1, Goethe B1, ТРКИ-1
and the equivalent state exams are B1; Cambridge B2 First, Trinity ISE II,
IELTS, TOEFL iBT, DELF B2, Goethe B2 and ТРКИ-2 are B2. The advanced exams follow
the same rule for C1 and C2. General-track cards had no exam label, so they
alternate within each old pair to keep both levels supplied. `levelInBand()` in
COSYlanguages now compares exact values, so a B1 card is never shown at B2 and a
C1 card is never shown at C2. Legacy non-curated cards that still carried a range
were split the same way, so every entry in the files has one exact level.

English is complete at 1,201 cards: A1 201 and A2-C2 200 each. In the eight exam
languages every exact level has 50 exam + 50 general speaking and 50 exam + 50
general writing; A1 is general-only. In the six general-only languages A2-C2 have
50 general speaking + 50 general writing, and A1 has 100 + 100.

### What the levels actually contain

- **A1** is concrete and personal: introductions, home, family, food, routine,
  prices, simple transactions. The few A1 cards that used comparatives, future
  `will` or "why" reasoning were rewritten in the present, and the child-coded
  contexts (classroom, school, toy) were replaced with adult ones (kitchen, work
  or studies, game or hobby).
- **A2** narrates the past, makes plans, compares and handles simple problems.
  The town-ten-years-ago card moved from present perfect to simple past, and
  "work or school" became "work or study".
- **B1** asks for a description, a short opinion with reasons, a familiar
  transaction, a simple report or a short story. The language stays clear and
  concrete, with one main idea per paragraph.
- **B2** asks for an argued position, advantages and disadvantages, a
  counterargument, a formal email or an abstract workplace/civic topic.
- **C1** asks for concession, framing, evaluation and a clear line of argument
  across a longer text.
- **C2** asks for synthesis, critical evaluation of several positions and a
  register chosen for the reader.

### What was repaired

143 prompts and 16 writing scaffolds were changed.

- **Adult-only personal context.** Personal school settings were removed:
  `wgx2` ("meet me after school") in all 14 languages, `y1` ("describe a school
  day") in 10 languages, `x5` ("your class has a free afternoon") in 6, the
  school-website and school-newspaper cards in 12 and 9 languages, and the
  English A1 writing cards that used "your school", "your classroom" and
  "favourite toy". Personal university contexts ("your professor", "your
  university newspaper") became manager and local-paper tasks. Education-policy
  topics (school exams, phone bans, tuition fees) stay: an adult can discuss
  them as a citizen or parent.
- **Self-contained tasks.** A prompt must be answerable with only the strip.
  `wgx14` asked every language to summarise a two-page report that was never
  supplied; it now summarises the arguments for and against remote work.
  `wgx10` asked Chuvash and Armenian learners to read an article that was not
  there; it now matches the other languages. French C1/C2 lost its
  "choose an article", "from the same documents" and "synthesise two documents"
  tasks, and Russian, Italian and Greek lost their "analyse the proposed text"
  and "synthesise two texts" tasks.
- **C1/C2 length.** `wgx14` was a 150-word B2 summary inside C1/C2; it is now
  200-250 words. English `wx35` (a 150-word IELTS Task 1 description) and
  `wx38` (a 150-word post) were raised to 220-260 words with an evaluation or
  counterargument demand.
- **A1/A2 grammar.** The bus-versus-bicycle card used comparatives in A1; it now
  asks which one you use and like. The odd-one-out cards no longer require
  "different, and why". The shopping list no longer asks "and why".
- **Checklists follow the genre.** `wgx14` and the rewritten French, Russian,
  Italian and Greek synthesis cards no longer tell a summary to "state your
  position" or "address a counterargument"; their self-check now matches the
  task.

Run the checks with the usual commands; `node scripts/validate-daily-prompts.js`
passes, and both coverage scripts still pass.

### Library expansion

The per-level targets are tracked by `scripts/audit-daily-library.js`. **A1 is
general-only** (100 general speaking + 100 general writing) in every language. At
A2–C2 the eight exam languages target 50 exam speaking + 50 exam writing + 50 general
speaking + 50 general writing; the six general-only languages target 50 general
speaking + 50 general writing. Six levels are complete: **English A1 (101 general
speaking + 100 general writing = 201 cards)**, **English A2 (50 exam + 50 general
speaking, 50 exam + 50 general writing = 200 cards)**, **French A1 (100 general
speaking + 100 general writing = 200 cards)**, **Russian A1 (100 general speaking +
100 general writing = 200 cards)**, **Italian A1 (100 general speaking + 100 general
writing = 200 cards)** and **Greek A1 (100 general speaking + 100 general writing =
200 cards)**. French A1 keeps the DELF A1 task shapes as unlabelled general practice:
speaking Parts 1–3 and writing Exercise 1 (form) or Exercise 2 (message, 40 words
minimum, 20 minutes).

The current library fills 13,801 level-slots from 13,801 exact-level cards. English
fills 1,201 slots; French, Russian, Italian, Greek, German, Spanish and Portuguese
fill 1,200 each; Armenian, Georgian, Tatar, Bashkir, Chuvash and Breton fill 700 each.
All fourteen languages are complete at their declared scope across A1-C2.

### What is still open

1. **Fill the exact upper levels.** The shared pools are gone, so B1, B2, C1 and
   C2 report their real coverage. The eight exam languages target 50 exam + 50
   general speaking and 50 exam + 50 general writing; the six general-only languages
   target 50 + 50 general. English is complete at 1,201 cards; the other seven exam
   languages at 1,200 each; the six general-only languages at 700 each. The counts
   now mean one level rather than a shared pair.
2. **French speaking timers are exam-length.** 51 French cards ask for 6-15
   minutes of speech (7 B1, 14 B2, 17 C1, 13 C2), with preparation times up to
   60 minutes. The strip shows the speaking timer, so a daily practice can read
   "Speak 9 min". Shorten these to 2-3 minutes or label them as exam simulations.
3. **Some English C2 writing is short.** Six C2 cards exist, but `en:writing:wx40`
   and `en:writing:wgx14` are 200-250 words while the others are 240-280. Raise
   those two so every C2 task asks for C2-length synthesis or evaluation.

## Still open

1. **Exam-card copy.** The generic course pages now state the per-language ceilings,
   but the exam cards still name C2 exams (DALF C2, TORFL C2). That is intentional while
   exam preparation can go beyond the general course ceiling; revisit it if C2 exam prep
   is not offered.
2. **Native-speaker proofread.** The new follow-ups, the rewritten prompts and the 27 new
   cards were written without a native check, especially for Armenian, Georgian, Tatar,
   Bashkir, Chuvash and Breton. This is the same review the existing files already needed.
3. **Genre-specific checklists.** Writing cards share one checklist per tier. A report,
   a review, a message and a scene should not all be told to "start and finish politely"
   or to "state a counterargument". The daily strip does not render the checklist, but the
   COSYpractice Daily Challenge can, so this is a data-quality issue rather than a visible
   one.
4. **Legacy non-curated cards.** The original 10-30 prompts per language still sit in the
   files. They are only used when no curated card matches, which no longer happens, but
   they duplicate a few curated prompts and inflate the files. Removing them is safe once
   nothing else reads them by id.
5. **C1/C2 depth.** The advanced cards ask for concession, framing and evaluation, and
   assume an adult who can argue a position.
