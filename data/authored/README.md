# Authored daily follow-ups

Each file maps a card id to exactly three questions:

```json
{
  "en:speaking:c21": [
    "Which place near your home do you visit most often, and what makes it useful?",
    "What would you change about your neighbourhood if you could?",
    "How does your neighbourhood compare with the area where you grew up?"
  ]
}
```

The questions are written for the card, not selected from `_question-bank.json`.
Exam cards follow the demands of their exam part; general cards follow the
demands of their activity or genre.

Apply a map with:

```bash
python3 scripts/apply-authored-followups.py data/authored/en-pilot.json
```

Use `--check` to verify that every question is unique across the language
before writing. The script refuses to apply a map that copies a question-bank
template or repeats a question already used by another card.

Measure the remaining gap with `node scripts/audit-followup-quality.js`. Add
`--strict` when the language is fully authored and the check should fail CI.
