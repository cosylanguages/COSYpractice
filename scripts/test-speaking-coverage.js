#!/usr/bin/env node
// Guards the speaking-content contract that the daily strip relies on: every language has
// enough curated cards per CEFR level group, and the general-course track uses every activity.
// Prompt cards are tagged with exact levels; the floor groups adjacent levels because A1/A2
// and B1/B2/C1/C2 are introduced in stages, not because the cards share a level.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'data', 'daily');
const LEVEL_GROUPS = {
  A1: /^A1$/,
  A2: /^A2$/,
  'B1-B2': /^(B1|B2)$/,
  'C1-C2': /^(C1|C2)$/,
};
const ACTIVITIES = ['brainstorm', 'analyse', 'describe', 'compare', 'discuss', 'narrate', 'role-play',
  'problem-solving', 'interview', 'plan', 'present', 'identify'];
const MIN_EXAM = 12;
const MIN_GENERAL = 6;
// These languages teach the general course only; their exam cards were removed.
const GENERAL_ONLY = new Set(['hy', 'ka', 'tt', 'ba', 'cv', 'br']);

const errors = [];
const langs = fs.readdirSync(root).filter((d) => fs.statSync(path.join(root, d)).isDirectory()).sort();

for (const lang of langs) {
  const file = path.join(root, lang, 'speaking.json');
  if (!fs.existsSync(file)) { errors.push(`${lang}: missing speaking.json`); continue; }
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const curated = data.filter((e) => e.curated);
  const exam = curated.filter((e) => (e.track === 'general' ? 'general' : 'exam') === 'exam');
  const general = curated.filter((e) => e.track === 'general');

  const generalOnly = GENERAL_ONLY.has(lang);
  if (generalOnly && exam.length) errors.push(`${lang}: ${exam.length} exam cards; this language is general-only`);

  for (const [band, re] of Object.entries(LEVEL_GROUPS)) {
    const n = exam.filter((e) => re.test(String(e.level).toUpperCase())).length;
    // Exams start at A2. A1 is general practice only; the six general-only languages have no exams.
    if (band !== 'A1' && !generalOnly && n < MIN_EXAM) errors.push(`${lang}: ${n} curated exam cards in ${band}, need ${MIN_EXAM}`);
    if (band === 'A1' && n > 0) errors.push(`${lang}: ${n} A1 exam cards; exams start at A2`);
    const g = general.filter((e) => re.test(String(e.level).toUpperCase())).length;
    if (g < MIN_GENERAL) errors.push(`${lang}: ${g} general cards in ${band}, need ${MIN_GENERAL}`);
  }

  const used = new Set(general.map((e) => e.activity));
  const missing = ACTIVITIES.filter((a) => !used.has(a));
  if (missing.length) errors.push(`${lang}: general track never uses ${missing.join(', ')}`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} problem(s).`);
  process.exit(1);
}
console.log(`speaking coverage OK (${langs.length} languages: A1 general only, exams from A2 where offered, >=${MIN_GENERAL} general cards per level group, all activities used)`);
