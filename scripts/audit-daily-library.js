#!/usr/bin/env node
// Reports the daily card library against the 200-per-level target:
// A1 is general practice only (100 general speaking + 100 general writing);
// A2-C2 are 50 exam speaking + 50 exam writing + 50 general speaking + 50 general writing.
// A card carries one exact level; B1 and B2 are separate, as are C1 and C2.
// Report-only by default;
// pass --strict to fail when any cell is below the floor.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'data', 'daily');
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const SKILLS = ['speaking', 'writing'];
const TRACKS = ['exam', 'general'];
const TARGET = 50;
const TARGET_GENERAL_A1 = 100;
const strict = process.argv.includes('--strict');
const verbose = process.argv.includes('--verbose');
const showGaps = process.argv.includes('--gaps') || verbose;

function levelsOf(value) {
  const tag = String(value || '').toUpperCase();
  return LEVELS.includes(tag) ? [tag] : [];
}

function targetFor(level, track) {
  if (level === 'A1') return track === 'exam' ? 0 : TARGET_GENERAL_A1;
  return TARGET;
}

const langs = fs.readdirSync(root)
  .filter((dir) => fs.statSync(path.join(root, dir)).isDirectory())
  .sort();

let totalCurrent = 0;
let totalTarget = 0;
let totalDeficit = 0;

for (const lang of langs) {
  const counts = {};
  for (const skill of SKILLS) {
    counts[skill] = {};
    for (const level of LEVELS) {
      counts[skill][level] = { exam: 0, general: 0 };
    }
    const file = path.join(root, lang, `${skill}.json`);
    if (!fs.existsSync(file)) continue;
    for (const card of JSON.parse(fs.readFileSync(file, 'utf8'))) {
      if (!card.curated) continue;
      const track = card.track === 'general' ? 'general' : 'exam';
      for (const level of levelsOf(card.level)) counts[skill][level][track] += 1;
    }
  }

  let langCurrent = 0;
  let langDeficit = 0;
  const gaps = [];
  const invalid = [];
  for (const skill of SKILLS) {
    for (const level of LEVELS) {
      for (const track of TRACKS) {
        const current = counts[skill][level][track];
        const target = targetFor(level, track);
        if (target === 0 && current > 0) {
          invalid.push(`${level} ${track} ${skill}: ${current} card(s), but exams start at A2`);
        }
        const deficit = Math.max(0, target - current);
        langCurrent += current;
        langDeficit += deficit;
        if (deficit) gaps.push(`${level} ${track} ${skill}: ${current}/${target} (+${deficit})`);
        if (verbose) console.log(`${lang} ${level} ${track} ${skill}: ${current}/${target}`);
      }
    }
  }
  totalCurrent += langCurrent;
  totalTarget += LEVELS.reduce((sum, level) => sum + SKILLS.length * TRACKS.reduce((cellSum, track) => cellSum + targetFor(level, track), 0), 0);
  totalDeficit += langDeficit;
  const langTarget = LEVELS.reduce((sum, level) => sum + SKILLS.length * TRACKS.reduce((cellSum, track) => cellSum + targetFor(level, track), 0), 0);
  console.log(`${lang}: ${langCurrent}/${langTarget} level-slots, need +${langDeficit}`);
  if (showGaps && gaps.length) console.log(`  ${gaps.join('\n  ')}`);
  if (invalid.length) {
    console.log(`  ${invalid.join('\n  ')}`);
    if (strict) process.exitCode = 1;
  }
}

console.log(`\nTotal: ${totalCurrent}/${totalTarget} level-slots, need +${totalDeficit}`);
if (strict && (totalDeficit || process.exitCode)) {
  console.error('Daily library is below target, or an A1 exam card remains. Exams start at A2.');
  process.exit(1);
}
