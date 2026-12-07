# Daily speaking and writing prompts: audit and repairs

> Superseded in part: the site is adults-only since 2026-12-07. Audience tags
> and the age-coverage work below were removed with the audience system; the
> findings about images, partners, level fit and duplicates still stand.

Audit of `data/daily/<lang>/{speaking,writing}.json` (14 languages) against how the
COSYlanguages daily strip actually works: no images, no audio, no source texts, no
teacher and usually no partner. The learner reads one prompt, speaks or writes alone,
and continues with follow-up questions.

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
The B1-B2 cards widen the range without assuming a particular life outside work. Cards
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
short note when the ceiling is lower than four bands. A host with more content can
override one mount with `data-levels="a1,a2,b1-b2"`.

The prompt files still contain the higher bands for every language. They are kept for
the day each course opens; the strip simply does not offer them yet. Do not delete
them.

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
5. **C1-C2 depth.** The advanced cards ask for concession, framing and evaluation, and
   assume an adult who can argue a position.
