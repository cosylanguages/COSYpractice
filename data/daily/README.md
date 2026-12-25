# Daily speaking and writing prompts

One short prompt per entry, per language: `data/daily/<lang>/speaking.json` and `data/daily/<lang>/writing.json`
(14 languages). Every language carries curated speaking prompts for all six separate CEFR levels, so a learner at any
level gets a task written for that exact level rather than a loosely tagged one.

```json
{ "id": "fr:speaking:1", "prompt": "Quel est votre endroit préféré pour passer les vacances et pourquoi ?",
  "topic": "travel", "level": "A2" }
```

Curated speaking prompts carry the exam-style scaffolding the daily strip renders:

```json
{ "id": "en:speaking:c7", "prompt": "Describe a skill you learned that changed your daily life. Say what it is, how you learned it, and why it mattered.",
  "topic": "a skill", "level": "B1", "curated": true,
  "exam": "IELTS", "part": "Part 2 · Long turn (cue card)", "task": "Cue card talk",
  "prep_seconds": 60, "speak_seconds": 120,
  "follow_ups": ["Was it difficult at the beginning?", "Would you recommend it to someone your age?", "What would you say to someone who is afraid to start?"] }
```

| Field | Meaning |
|---|---|
| `exam` | The exam the task is modelled on, including its level ("IELTS", "DELF B1", "ТРКИ-2 (TORFL-II, B2)", "DAB 2") |
| `part` | The speaking part of that exam ("Part 2 · Long turn (cue card)", "Sprechen Teil 1 · Vortrag", "Tarea 1 · Monólogo") |
| `task` | Short name of the task type ("Cue card talk", "Structured argument") |
| `prep_seconds` | Preparation time before speaking |
| `speak_seconds` | Target speaking time |
| `follow_ups` | Three questions that extend the answer. They are the practice conversation, not a literal examiner script: the first ones may be hand-written for the card, the rest come from `data/daily/_question-bank.json` |
| `track` | `"exam"` (default) or `"general"` — a general-course card has no exam and no part |
| `activity` | For general cards, the speaking activity: `brainstorm`, `analyse`, `describe`, `compare`, `discuss`, `narrate`, `role-play`, `problem-solving`, `interview`, `plan`, `present`, `identify` |
| `theme` | Optional. On French exam cards, the DELF/DALF category id from `data/exam/fr/delf-dalf-themes.json` that the prompt practises (for example `b2-environnement`). The catalogue holds the full theme list and the official task shapes for B1, B2, C1 and C2. |

No two cards in a language share the same three follow-ups. `scripts/dedupe-daily-followups.py` repairs collisions from the bank, and `scripts/validate-daily-prompts.js` fails the build if one returns.

`exam` and `part` are required **on the exam track**: a learner always sees which real exam task they are practising.
They are forbidden on a general card, and A1 cards are always general, so A1 never names an exam. Part names follow each
exam's own structure — IELTS Part 1/2/3; Cambridge A2 Key (2 parts), B1
Preliminary (4), B2 First (4), C1 Advanced (4) and C2 Proficiency (3); Trinity topic and conversation tasks; TOEFL iBT
Speaking Task 1 (Independent) and Tasks 2–4 (Integrated); DELF A2–B2 and DALF C1/C2 part names (*entretien dirigé*,
*monologue suivi*, *exercice en interaction*, *exposé*, *entretien*, *compte rendu*); TCF tâches; Goethe and ÖSD
*Sprechen Teil*; telc *Mündliche Prüfung* parts; DELE and SIELE *Tarea*; CILS *Parte*; CELI *Prova orale*; ТРКИ
задания under ТЭУ/ТБУ/ТРКИ-1–4; and CAPLE *Produção e interação orais* and Celpe-Bras *Interação face a face*.
Armenian, Georgian, Tatar, Bashkir, Chuvash and Breton no longer carry exam cards; their general tasks do not name a
certification scheme.

**A card never names another language's exam.** The validator fails if an English card mentions DELF, DELE, Goethe or
any other language's exam, and likewise for every other language, so the exam chip always matches the language being
practised.

**A prompt must be answerable alone, with nothing supplied.** The daily strip has no images,
audio, charts, reading passages, links, teacher or partner. A card may ask the learner to
describe their own room, phone photo or town, or to imagine a scene, but it must not say
"look at this photograph", "read the passage", "listen to the lecture", "compare these two
pictures", "refer to the given texts" or "talk to your partner". Those cards were rewritten
to describe the material in words or to replace it with a self-contained task; see
`docs/DAILY_PROMPTS_AUDIT.md`. IELTS Task 1 prompts state the figures instead of pointing at
a chart. When adding a card, read it as a solo learner with a blank screen.

### Two tracks: exam and general course

From A2 up, the eight exam languages carry two kinds of speaking card. A1 carries only general practice, and Armenian, Georgian, Tatar, Bashkir, Chuvash and Breton carry general practice only at every level.

- **Exam track** (`track` absent or `"exam"`) — modelled on a real exam task, with `exam`, `part` and `task`. Starts at A2.
- **General-course track** (`"track": "general"`) — no exam at all. The card teaches speaking for its own sake:
  brainstorm a list, analyse a headline, describe a room, compare two options, role-play a shop return, solve a small
  problem, plan something together, present a proposal. A1 cards are always on this track.

From A2 up, the eight exam languages clear the coverage floor: at least **12 exam cards** and **6 general cards**
per CEFR level group. The six general-only languages must keep zero exam cards and carry at least 6 general cards per
level group. The general track uses all twelve activities in all fourteen languages. A1 has no exam floor and targets
100 general speaking + 100 general writing. Whichever level a learner picks, in whichever language, there is real
practice written for it.

```json
{ "id": "en:speaking:g1",
  "prompt": "Name as many things as you can that you find in a kitchen. Try to say ten. Which ones do you use every day? What do you do with them?",
  "topic": "Name as many as you can", "level": "A1", "curated": true,
  "track": "general", "task": "Name as many as you can", "activity": "brainstorm",
  "prep_seconds": 10, "speak_seconds": 45,
  "follow_ups": ["Which one is the most useful?", "Which one is dangerous for children?", "What is in your kitchen that is not in mine?"] }
```

**A general prompt always asks something.** Naming ten objects is only practice if the learner then says what each one
is for, how often they use it, and which one matters most, so the prompt carries its own questions instead of stopping
at an order. The validator rejects a general prompt with no question mark (it accepts the Greek `;`, the Greek
question mark `;`/`;` and the Armenian `՞`). The three follow-ups then push one step further: why, how often, what you
would change, who it helps.

Wording is pitched to the band: A1 stays in the present simple with one clause per question; A2 adds the past and
`will`; B1 uses the perfect, conditionals and connectors; B2 adds argument and counterargument; C1 asks for framing and concession; C2 asks for evaluation and synthesis.

General cards are written for **adults**. Nothing in either track assumes a gender or a relationship status:
prompts say "the people you live with" and "your household" rather than "husband", "wife" or "children". Cards carry
no audience tag, because there is one audience.

### Library target

The content library targets **200 curated cards per exact CEFR level in the eight exam
languages**:

| A2–C2 track | Speaking | Writing | Total |
|---|---:|---:|---:|
| Exam | 50 | 50 | 100 |
| General course | 50 | 50 | 100 |
| **Total** | **100** | **100** | **200** |

**A1 has no exam track.** It is 100 general speaking + 100 general writing = 200 cards. Exams start at A2.

The six general-only languages target 100 cards per level from A2: 50 general
speaking + 50 general writing, plus 200 at A1. Their exam cards were removed on
2026-12-11.

B1 and B2 are separate levels, and so are C1 and C2. A card carries one exact
level and is shown only when the learner selects that level. The current library
holds 13,801 curated cards, each filling one slot. English is complete at 1,201
cards (A1 201; A2-C2 200 each). French, Russian, Italian, Greek, German, Spanish
and Portuguese are complete at 1,200 cards each. Armenian, Georgian, Tatar,
Bashkir, Chuvash and Breton are complete at 700 cards each (200 at A1, 100 at
each of A2-C2). All fourteen languages are complete at their declared scope
across A1-C2.

The `exam` / `general` tracks are separate audiences: exam candidates get real
exam-shaped tasks, while general, spoken, relocation, travelling and professional
courses share the general-course library. The daily strip exposes a small
**Track** switch on the Speaking and Writing tabs; it writes `cosy.dailyTrack`
and filters the card pool. Default is general. The six general-only languages hide
the switch and force the general track.

Check the gap with:

```bash
node scripts/audit-daily-library.js          # summary per language
node scripts/audit-daily-library.js --gaps   # every cell below 50
node scripts/audit-daily-library.js --strict # exit 1 if any cell is below 50
```

The coverage scripts keep the current floor (12 exam + 6 general speaking, 6 exam
+ 4 general writing per level group in the eight exam languages). The six
general-only languages must keep zero exam cards. Raise those floors as each
language/level reaches its target.

### How the strip chooses a card

`COSYlanguages/js/daily-strip.js` ranks cards by exact level: a curated card for the learner's own level comes first,
then the nearest level, then the remaining cards. There is no audience preference to resolve and no audience switcher, so
the same card serves every visitor. The "what this level expects" guide describes the card actually shown, not the
level the learner clicked, so the two never disagree. `data-track="general"` hides exam tasks and `data-track="exam"`
hides course material; unset means both.

- `"curated": true` marks hand-written prompts written for one exact CEFR level
  (`A1`…`C2`). A `B1` card is not shown at B2, and a `C1` card is not shown at C2.
  When any curated prompt matches the learner's level, the strip chooses among
  those only; otherwise it chooses among all matching entries.
  Coverage from A2 up: each of the eight exam languages carries at least 12 curated exam prompts per level group;
  A1 and the six general-only languages carry general practice only. French adds the full DELF/DALF theme bank: all 55
  categories in `data/exam/fr/delf-dalf-themes.json` have at least one speaking card and one writing card at the
  matching exam (DELF B1, DELF B2, DALF C1, DALF C2), and every French exam card names its category in `theme`. The
  general track adds at least 6 cards per level group per language. Writing follows the same shape with a floor of 6
  curated exam cards and 4 general cards per level group from A2.
- Exam models in use from A2: IELTS, TOEFL iBT, Cambridge (Key, Preliminary, First, Advanced,
  Proficiency), Trinity ISE, ECPE, DELF/DALF, TCF, DELE, SIELE, Goethe-Zertifikat, ÖSD, telc, CILS, CELI, CAPLE,
  Celpe-Bras, ТРКИ (ТЭУ/ТБУ/ТРКИ-1–4) and Ελληνομάθεια. Tasks follow what each band is expected to do: naming and
  describing at A1, narrating and transacting at A2, arguing and comparing at B1 and B2, evaluating and synthesising at C1 and C2.
- Check the files with `node scripts/validate-daily-prompts.js` (ids, prompts, level tags, the required exam/part/task
  scaffolding on exam cards, the A1 general-only rule, and the curated-level-group rule: every language needs curated speaking
  prompts for every level group, and the core languages every level group of writing too). Then run `node scripts/test-speaking-coverage.js` and
  `node scripts/test-writing-coverage.js`, which hold the content floors: from A2, at least 12 curated exam cards and 6 general
  cards per level group in the eight exam languages for speaking, 6 and 4 for writing. The six general-only languages must
  keep zero exam cards. All twelve activities must be present in all fourteen languages on the general track. The writing
  check also fails if a curated card is missing its genre, word target, time limit or self-check list.
- Writing cards carry `genre`, `word_min`/`word_max`, `write_minutes` and a 2–3 point `checklist`; the strip renders
  the word target and the time limit, plus the three `follow_ups` under a "Follow-up questions" heading after the
  draft. Genre and checklist stay in the data for other consumers and are not painted, because the prompt carries the
  task. All 14 languages have three follow-ups on every curated writing card. Exam writing tasks follow the
  IELTS Task 1/2, TOEFL integrated and academic-discussion, Cambridge, DELF/DALF, Goethe, DELE and ТРКИ shapes at the
  length each band is expected to produce (A2: 25-90 words, B1/B2: 80-280, C1/C2: 140-300; A1 general writing often
  asks for 40-70 words, and the card's own target wins).
- `level` is one exact CEFR tag (`A1`, `A2`, `B1`, `B2`, `C1` or `C2`). The daily strip on COSYlanguages picks among the prompts that
  match the learner's level, rotating by day of year.
- **Consumers:** the daily strip (`COSYlanguages/js/daily-strip.js`), which reads `https://cosylanguages.github.io/COSYpractice/data/daily/<lang>/<type>.json`.
  Until 2026-11 these files lived in COSYdictionary (`daily/<lang>/`); the strip still falls back to that location.
- **The Daily Challenge on the Practice homepage** (`types/writing/daily_source.js`) also reads these files. Speaking and writing days
  take their prompt from here for the learner's language and level (curated prompts first); the vocabulary day shows the word of the day and
  the grammar day the verb + preposition of the day (else the verb of the day) from the COSYdictionary calendars. The English `DAILY_BANK` in
  `types/writing/daily_data.js` is only the fallback when a language has no data or the network fails. Test with `node scripts/test-daily-source.js`.
  The generic tips and micro-task wording are `daily.*` keys in `i18n/<lang>.json`.
- COSYdictionary holds vocabulary only: idioms, words and other dictionary-backed slots are generated there.
