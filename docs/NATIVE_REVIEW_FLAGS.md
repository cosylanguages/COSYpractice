# Native-speaker review flags — daily speaking and writing prompts

Reviewed: 2026-11-30

Scope: all 14 languages in `data/daily/<lang>/speaking.json` and
`writing.json` (1,000+ curated cards). The review checks structure, level fit,
self-containedness, duplicates and consistency between languages. Audience
tags no longer exist: the site is adults-only, so every card serves the same
audience. It does **not** certify idiom, register, naturalness or cultural
fit — that is what the native-speaker pass is for.

## What is already healthy

- Every curated card has at least three follow-up questions.
- No prompt is written in the wrong script.
- No English prompt text leaks into the non-English files.
- Coverage floors are met in every language and band.
- A1 follow-ups are generally short and concrete.
- English, French, Russian, German, Spanish and Breton already use the
  self-practice version of `gx2` ("Think of a person you know well"), not the
  partner-interview version.

## Status after the first fix pass (2026-11-30)

Fixed in this pass:

- **P1 — writing follow-ups.** 236 cards now use genre-specific questions
  instead of the generic trio: 180 in the nine languages (all 20 cards per
  language are A1/A2), 25 French B1-B2 cards, 30 French C1-C2 cards and
  one English A1 card. No two user-facing cards in the same band share the
  same three questions.
- **P2 — self-practice.** `gx2` is now a solo task in Italian, Greek,
  Portuguese, Armenian, Georgian, Tatar, Bashkir and Chuvash. `x5` is a solo
  choice task in the six thin languages. `gy1`/`gy2` are framed as imagining a
  friend rather than requiring one. German `p2` is now a self-introduction.
- **P3 — missing pictures.** Chuvash `x1`/`x2` no longer reference pictures,
  and the `x1`/`x2` topic labels were corrected in all six languages.
- **P4 — partial.** English `c45`/`c46` follow-ups were fixed; `c63` and
  Spanish `c38` no longer imply a picture. The long A1 prompts in
  `hy:speaking:x2` and `br:speaking:x2`/`gx1` are still long.
- **P5 — duplicates.** The advertising discussion, café role-play,
  self-introduction and documentary-review pairs are differentiated. No two
  curated cards in a user-facing band share the same prompt or the same three
  follow-ups.
- **P6 — audience tags.** The audience field was removed from every card when
  the site became adults-only; cards are written for adults.
- **P7 — Armenian typo.** `hy:writing:wx10` now reads "իրը".
- **Validator.** `scripts/validate-daily-prompts.js` now rejects two cards in
  the same reachable band sharing a follow-up trio, and rejects prompts that
  assume a picture the page would have to supply or a partner who is not there.

Still open:

- **Native-speaker pass.** The new follow-ups are content-specific but were
  written by a non-native reviewer. They need a native check, especially in
  Armenian, Georgian, Tatar, Bashkir, Chuvash and Breton.
- **Hidden bands.** The nine languages still carry the old generic trio on
  B1-B2/C1-C2 cards. Those bands are outside the A1-A2 ceilings today; if a
  ceiling opens, run the same pass for those bands.

## Priority summary

| Priority | Issue | Languages | Cards |
|---|---|---|---|
| P1 | The same three generic writing follow-ups (fixed) | hy, ka, tt, ba, cv, br, de, es, pt | 20 each, all A1-A2 and user-facing |
| P1 | French writing uses one follow-up trio (fixed) | fr | 25 B1-B2 + 30 C1-C2 |
| P2 | `gx2` interviewed a partner (fixed) | it, el, pt, hy, ka, tt, ba, cv | 8 |
| P2 | `x5` was a group decision task (fixed) | hy, ka, tt, ba, cv, br | 6 |
| P2 | `gy1` / `gy2` assumed a friend (fixed) | hy, ka, tt, ba, cv, br | 12 |
| P3 | Chuvash `x1` / `x2` referred to missing pictures (fixed) | cv | 2 |
| P3 | `x1` / `x2` topic labels said "picture" (fixed) | hy, ka, tt, ba, cv, br | 12 |
| P4 | A1 prompts too long or multi-part (partly fixed) | en, hy, br | 5 |
| P4 | Follow-up did not fit the prompt (fixed) | en | 2 |
| P5 | Near-duplicate prompts (fixed) | en, fr, it, el, ru, de, es, pt, ba, cv, hy, ka, tt | see below |
| P6 | B1-B2 cards tagged `young` with adult topics (fixed) | en, fr, it, el, ru | see below |
| P7 | Armenian typo (fixed) | hy | `wx10` |

## P1 — generic writing follow-ups

### Nine languages, 20 cards each

These cards carry the same three meta-questions:

- "What else could you add?"
- "What would you change?"
- "Which sentence is the most important?"

Card IDs: `wx1`–`wx12` and `wgx1`–`wgx8` (20 cards per language). All 20 are
A1 or A2 (10 + 10), so every one is user-facing in these languages.

| Language | "What else could you add?" | "What would you change?" | "Which sentence is most important?" |
|---|---|---|---|
| hy | Էլ ի՞նչ կարող եք ավելացնել։ | Ի՞նչ կփոխեիք։ | Ո՞ր նախադասությունն է ամենակարևորը։ |
| ka | კიდევ რა შეგიძლიათ დაამატოთ? | რას შეცვლიდით? | რომელი წინადადებაა ყველაზე მნიშვნელოვანი? |
| tt | Тагын нәрсә өстәя аласыз? | Нәрсәне үзгәртер идегез? | Кайсы җөмлә иң мөһим? |
| ba | Тағы нимә өҫтәй алаһығыҙ? | Нимәне үҙгәртер инегеҙ? | Ҡайһы һөйләм иң мөһим? |
| cv | Тата мӗн хушма пултаратӑр? | Мӗне улӑштарнӑ пулӑттӑр? | Хӑш предложени чи пӗлтерӗшлӗ? |
| br | Petra all a c'hallit ouzhpennañ? | Petra a cheñchfec'h? | Peseurt frazenn a bouez ar muiañ? |
| de | Was könntest du noch hinzufügen? | Was würdest du ändern? | Welcher Satz ist am wichtigsten? |
| es | ¿Qué más podrías añadir? | ¿Qué cambiarías? | ¿Qué frase es la más importante? |
| pt | O que mais poderia acrescentar? | O que mudaria? | Qual é a frase mais importante? |

Why this matters: these are editing questions, not expansion questions. A
learner writing about "my ideal day" is asked "Which sentence is most
important?" instead of "Who would you spend the day with?" or "Why is that day
ideal for you?". The trio is also identical across levels, so an A1 learner
and a C1-C2 learner get the same prompts.

Recommended shape for each card: two content questions and one structure
question, for example:

- A1 "my ideal day": Who would you spend it with? What would you do first?
  Which sentence tells the reader most about you?
- A2 "a complaint email": What exactly went wrong? What result do you want?
  Which opening sentence makes your complaint clear?

### French writing

Twenty-five B1-B2 cards (`fr:writing:x1`–`x25`) shared the intermediate trio:

- Votre idée principale est-elle claire dès le premier paragraphe ?
- Avez-vous donné assez de détails ou de preuves ?
- Que vous demanderait un lecteur ?

Thirty C1-C2 cards (`fr:writing:x26`–`x55`) shared the advanced trio:

- Qu'avez-vous laissé inexploré ?
- Quelle preuve ou quel exemple la renforcerait ?
- Quelle est l'objection la plus forte à votre idée principale ?

These were level-appropriate for argumentative essays, but identical across
55 different topics. The fix pass replaced them with message/letter/article
questions at B1-B2 and eight argument questions at C1-C2, choosing a different
trio for each card.

## P2 — self-practice blockers

### `gx2` — partner interview

These asked the learner to interview a partner (fixed in the first pass):

- `it:speaking:gx2`
- `el:speaking:gx2`
- `pt:speaking:gx2`
- `hy:speaking:gx2`
- `ka:speaking:gx2`
- `tt:speaking:gx2`
- `ba:speaking:gx2`
- `cv:speaking:gx2`

English, French, Russian, German, Spanish and Breton already use the
self-practice form: "Think of a person you know well. Answer five questions
about their normal day." Copy that pattern into the eight languages above.

### `x5` — group decision

These asked the learner to discuss four activities with classmates and choose
together (fixed in the first pass):

- `hy:speaking:x5`
- `ka:speaking:x5`
- `tt:speaking:x5`
- `ba:speaking:x5`
- `cv:speaking:x5`
- `br:speaking:x5`

Self-practice rewrite: "Your class has a free day. Choose the best of four
activities for the group and explain your choice."

### `gy1` / `gy2` — friend planning

These assumed a friend was present (reframed in the first pass):

- `hy:speaking:gy1`, `hy:speaking:gy2`
- `ka:speaking:gy1`, `ka:speaking:gy2`
- `tt:speaking:gy1`, `tt:speaking:gy2`
- `ba:speaking:gy1`, `ba:speaking:gy2`
- `cv:speaking:gy1`, `cv:speaking:gy2`
- `br:speaking:gy1`, `br:speaking:gy2`

Less severe than `gx2`: the learner can imagine the friend. A clearer
self-practice frame is "Plan a meal / day trip for you and a friend. Say what
you will eat or bring, and when you will meet."

### Other partner or audience assumptions

- `de:speaking:p2` (B1-B2): "Sprechen Sie Ihre Partnerin an…" — hidden by the
  German A1-A2 ceiling, but rewrite if German B1-B2 opens.
- `en:writing:wx28`, `en:writing:wx38`: "responds to a classmate's point" /
  "engages with a classmate's point". A learner can invent the classmate, but
  "a common objection" is cleaner for self-practice.

## P3 — missing picture references

### Chuvash

- `cv:speaking:x1`: "Ӳкерчӗкри виҫӗ япалана калӑр…" = "Name three objects **in
  the picture**…". No picture was shown (fixed in the first pass).
- `cv:speaking:x2`: "Виҫӗ ӳкерчӗкрен калав тӑвӑр…" = "Make a story **from three
  pictures**…". No pictures were shown (fixed in the first pass).

Rewrite `x1` to the room-object task used by Armenian, Georgian, Tatar,
Bashkir and Breton: "Name three objects in your room and say where they are:
on the table, under the table, next to the window."

Rewrite `x2` to the present-tense story used by the same languages: "Tell a
short story in the present tense: someone opens a door, sees something
unexpected and decides what to do."

### Topic labels that still say "picture"

These `topic` values no longer matched the prompt (fixed in the first pass):

- `hy:speaking:x1` — "նկարագրել նկարը" (describe the picture); prompt is room
  objects.
- `hy:speaking:x2` — "պատմություն նկարներով" (story with pictures); prompt is
  a story without pictures.
- `ka:speaking:x1` — "სურათის აღწერა" (picture description).
- `ka:speaking:x2` — "ამბავი სურათებით" (story with pictures).
- `tt:speaking:x1` — "рәсемне тасвирлау" (describe the picture).
- `tt:speaking:x2` — "рәсем буенча хикәя" (story based on a picture).
- `ba:speaking:x1` — "һүрәтте тасуирлау" (describe the picture).
- `ba:speaking:x2` — "рәсем буйынса хикәйә" (story based on a picture).
- `br:speaking:x1` — "deskrivadur ur skeudenn" (description of an image).
- `br:speaking:x2` — "kontadenn gant skeudennoù" (story with images).
- `cv:speaking:x1` — "ӳкерчӗке ҫырса кӑтартасси" (describing the picture).
- `cv:speaking:x2` — "ӳкерчӗк тӑрӑх калав" (story from pictures).

Update the labels to "room objects" and "short story" after the prompt rewrite.

### Prompts that suggest a picture but do not need one

- `en:speaking:c63`: "Imagine a family in a garden. Talk about who you can
  see…" — "who you can see" sounds like a picture. Rephrase to "who is there".
- `es:speaking:c38`: "Imagine una foto de una familia en un parque…" —
  rephrase to "Imagina una familia en un parque…".

## P4 — level fit

### A1 prompts that are long or multi-part

- `en:speaking:c45` — 35 words, table description plus three prepositions.
- `en:speaking:c46` — 35 words, story with three story elements.
- `hy:speaking:x2` — 33 words, present-tense story with three questions.
- `br:speaking:x2` — 35 words, present-tense story with three questions.
- `br:speaking:gx1` — 36 words, comparison plus three questions.

These can stay at A1 if the follow-ups carry the detail, but a native
reviewer should consider splitting them into two shorter prompts or moving
them to A2.

### Follow-ups that do not fit the prompt

- `en:speaking:c45`: "What would you do if it went wrong?" does not fit a
  table description.
- `en:speaking:c46`: "Why is that important to you?" does not fit a fictional
  story.

### C1-C2 one-line prompts

- `hy:speaking:c13`, `ka:speaking:c13`, `tt:speaking:c13`,
  `ba:speaking:c13`, `cv:speaking:c13`, `br:speaking:c13` — "Globalization
  threatens languages more than it unites their speakers. Discuss."

The follow-ups supply structure (languages at risk, role of school,
counterargument), so this is lower priority. The prompt itself could still
state the task: give examples, consider the counterargument, conclude.

## P5 — duplicates and variety (fixed)

The duplicate pass rewrote one card of each pair; the other card keeps its
task. No two curated cards in a user-facing band now share the same prompt or
the same three follow-ups.

### `g11` / `g19` — same C1-C2 advertising prompt

- `en:speaking:g11` / `en:speaking:g19`
- `fr:speaking:g11` / `fr:speaking:g19`
- `it:speaking:g11` / `it:speaking:g19`
- `el:speaking:g11` / `el:speaking:g19`

Russian `g11` / `g19` were already different (advertising vs monuments).
The `g19` card in the four languages is now a tourism-limits discussion.

### Café role-play duplicates at A1

- `it:speaking:c14` / `it:speaking:c55`
- `ru:speaking:c14` / `ru:speaking:c55`
- `el:speaking:c14` / `el:speaking:c55`
- `de:speaking:c6` / `de:speaking:c39`
- `es:speaking:c6` / `es:speaking:c41`
- `pt:speaking:c6` / `pt:speaking:c40`
- `fr:speaking:c14` / `fr:speaking:c55` (café vs bakery)

One café task per language was kept; the other became a pharmacy, ticket
office, post office, clothes shop or station task.

### Self-introduction duplicates at A1

- `el:speaking:c1` / `el:speaking:c9`

`c9` now asks about the learner's home instead of repeating the
self-introduction.

### Documentary review duplicates at C1-C2

- `hy:writing:wx24` / `hy:writing:wgx16`
- `ka:writing:wx24` / `ka:writing:wgx16`
- `tt:writing:wx24` / `tt:writing:wgx16`
- `ba:writing:wx24` / `ba:writing:wgx16`
- `cv:writing:wx24` / `cv:writing:wgx16`
- `ru:writing:wx24` / `ru:writing:wgx16`

The general `wgx16` card in the five languages became a book review; the
Russian `wgx16` became a review of a documentary the learner has seen. For
Armenian, Georgian, Tatar, Bashkir and Chuvash this was hidden by the A1-A2
ceiling; for Russian it was exposed.

## P6 — B1-B2 cards tagged `young` with adult topics

`young` at B1-B2 is not automatically wrong, but these assumed adult life:

- English: `en:speaking:g18` (workplace), `en:writing:wx26` (university),
  `en:writing:wx27` (remote work), `en:writing:wx28` (professor/companies),
  `en:writing:wgx17` (bin collection).
- French: `fr:speaking:g18` (work), `fr:writing:wx16` (remote work),
  `fr:writing:wgx11` (company complaint), `fr:writing:wgx17` (bin collection).
- Italian: `it:speaking:g18` (work), `it:writing:wx16` (remote work),
  `it:writing:wx17` (university), `it:writing:wx18` (master application),
  `it:writing:wgx11` (company complaint), `it:writing:wgx17` (bin collection).
- Greek: `el:writing:wx16` (remote work), `el:writing:wgx11` (company
  complaint).
- Russian: `ru:writing:wx16` (remote work), `ru:writing:wgx17` (bin
  collection).

These 19 cards are ordinary adult prompts: the site has one audience, so no
card carries an age tag.

## P7 — language-specific notes

This section records the original audit. Items listed as fixed in the status
section above are no longer open.

### Armenian

- `hy:writing:wx10`: typo "իրրը" should be "իրը".
- `hy:speaking:gx2`: partner interview.
- `hy:writing`: generic follow-up trio.
- `hy:speaking:x1`, `x2`: topic labels mention pictures.
- `hy:speaking:x5`, `gy1`, `gy2`: group/friend tasks.

### Georgian

- `ka:speaking:gx2`: partner interview.
- `ka:writing`: generic follow-up trio.
- `ka:speaking:x1`, `x2`: topic labels mention pictures.
- `ka:speaking:x5`, `gy1`, `gy2`: group/friend tasks.

### Tatar

- `tt:speaking:gx2`: partner interview.
- `tt:writing`: generic follow-up trio.
- `tt:speaking:x1`, `x2`: topic labels mention pictures.
- `tt:speaking:x5`, `gy1`, `gy2`: group/friend tasks.

### Bashkir

- `ba:speaking:gx2`: partner interview.
- `ba:writing`: generic follow-up trio.
- `ba:speaking:x1`, `x2`: topic labels mention pictures.
- `ba:speaking:x5`, `gy1`, `gy2`: group/friend tasks.

### Chuvash

- `cv:speaking:x1`, `x2`: missing pictures.
- `cv:speaking:gx2`: partner interview.
- `cv:writing`: generic follow-up trio.
- `cv:speaking:x5`, `gy1`, `gy2`: group/friend tasks.

### Breton

- `br:writing`: generic follow-up trio.
- `br:speaking:x1`, `x2`: topic labels mention pictures.
- `br:speaking:x5`, `gy1`, `gy2`: group/friend tasks.
- `br:speaking:x2`, `gx1`: long A1 prompts.
- `br:speaking:gx2` is already self-practice — good.

### German

- `de:writing`: generic follow-up trio (12 user-facing cards at A1-A2).
- `de:speaking:p2`: partner role-play, hidden by the A1-A2 ceiling.
- `de:speaking:c6` / `c39`: café duplicate.

### Spanish

- `es:writing`: generic follow-up trio (12 user-facing cards at A1-A2).
- `es:speaking:c6` / `c41`: café duplicate.
- `es:speaking:c38`: "Imagine una foto…" — clarify that no photo is shown.

### Portuguese

- `pt:writing`: generic follow-up trio (12 user-facing cards at A1-A2).
- `pt:speaking:gx2`: partner interview.
- `pt:speaking:c6` / `c40`: café duplicate.

### Italian

- `it:speaking:gx2`: partner interview.
- `it:speaking:g11` / `g19`: duplicate advertising prompt.
- `it:speaking:c14` / `c55`: café duplicate.
- `it:writing`: some generic follow-ups.
- B1-B2 `young` adult-topic cards listed under P6.

### Greek

- `el:speaking:gx2`: partner interview.
- `el:speaking:g11` / `g19`: duplicate advertising prompt.
- `el:speaking:c14` / `c55`: café duplicate.
- `el:writing`: some generic follow-ups.
- B1-B2 `young` adult-topic cards listed under P6.

### Russian

- `ru:speaking:c14` / `c55`: café duplicate.
- `ru:writing:wx24` / `wgx16`: documentary review duplicate.
- `ru:writing`: some generic follow-ups.
- B1-B2 `young` adult-topic cards listed under P6.
- `ru:speaking:g11` / `g19` are different — good.

### French

- `fr:writing:x26`–`x55`: same three follow-ups on 30 C1-C2 cards.
- `fr:speaking:g11` / `g19`: duplicate advertising prompt.
- B1-B2 `young` adult-topic cards listed under P6.

### English

- `en:speaking:c45`, `c46`: A1 length and follow-up mismatch.
- `en:speaking:g11` / `g19`: duplicate advertising prompt.
- `en:speaking:c63`: clarify imagination, not a picture.
- `en:writing:wx28`, `wx38`: "classmate's point" assumption.
- B1-B2 `young` adult-topic cards listed under P6.

## Suggested order of work

Completed in the first pass:

1. Replaced the generic writing trio in the nine languages (180 user-facing
   cards), French B1-B2 (25), French C1-C2 (30) and English `wy0`.
2. Removed the partner and group assumptions from `gx2`, `x5`, `gy1`, `gy2`
   and German `p2`.
3. Fixed Chuvash `x1` / `x2` and the `x1` / `x2` topic labels.
4. Removed `young` from the 19 adult-topic B1-B2 cards.
5. Differentiated the near-duplicate advertising, café, self-introduction and
   documentary-review pairs.

Still to do:

6. Native-speaker pass on the rewritten cards, starting with Armenian,
   Georgian, Tatar, Bashkir, Chuvash and Breton.
7. Run the same follow-up pass on the hidden B1-B2/C1-C2 cards if a ceiling
   opens. The validator already checks every band a learner can reach.

## Reproducing the fix pass

```bash
python3 scripts/apply-writing-followups.py
python3 scripts/apply-native-review-fixes.py
python3 scripts/apply-duplicate-fixes.py
node scripts/validate-daily-prompts.js
node scripts/test-speaking-coverage.js
node scripts/test-writing-coverage.js
```

## Study modes strings (2026-12-08)

The `study.*` keys in `i18n/fr.json`, `it.json`, `ru.json` and `el.json` were
written by Claude, not by native speakers. They need a native-speaker pass,
especially: the mode names (`study.mode_*`), "Know it / Still learning"
(`study.know_it`, `study.still_learning`), the spaced-repetition grades
(`study.g_*`) and the question labels (`study.q_*`). The English source is
`i18n/en.json`.

Added with the typing upgrades: `study.accents`, `study.acc_*`, `study.hint*`, `study.correct_hint`,
`study.also_accepted`, `study.hint_used`, `study.hint_cost`, `study.hinted_n`, `study.accents_must` (fr, it, ru, el are unreviewed).

Screen-reader strings (unreviewed fr/it/ru/el): `study.sr_*`, `study.match_board`, `study.match_help`, `study.side_*`, `study.progress_bar`.
