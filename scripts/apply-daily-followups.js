#!/usr/bin/env node
/**
 * Tops up data/daily/<lang>/{speaking,writing}.json so every curated card carries at
 * least three follow-up questions. Existing hand-written follow-ups are kept; only the
 * missing ones are appended from data/daily/_question-bank.json, chosen by task type and
 * CEFR tier. Run: node scripts/apply-daily-followups.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', 'data', 'daily');
const BANK = JSON.parse(fs.readFileSync(path.join(ROOT, '_question-bank.json'), 'utf8'));
const LANGS = fs.readdirSync(ROOT).filter((d) => fs.statSync(path.join(ROOT, d)).isDirectory()).sort();

const KW = {
  en: { opinion: ['agree', 'disagree', 'should', 'opinion', 'think', 'believe', 'better', 'why', 'discuss', 'argue', 'important', 'problem', 'effect', 'role', 'advantage'], interaction: ['role-play', 'order', 'ask', 'plan', 'arrange', 'problem', 'lost', 'return', 'book', 'complain', 'invite', 'choose', 'partner', 'together', 'collaborative'] },
  fr: { opinion: ['pensez', 'avis', 'accord', 'devriez', 'faut-il', 'meilleur', 'pourquoi', 'discutez', 'défendez', 'argument', 'important', 'problème', 'effet', 'rôle', 'avantage'], interaction: ['vous êtes', 'jeu de rôle', 'commandez', 'demandez', 'planifiez', 'organisez', 'problème', 'perdu', 'rendre', 'réserver', 'plaindre', 'invitez', 'choisissez'] },
  it: { opinion: ['pensi', 'opinione', 'accordo', 'dovrebbe', 'meglio', 'perché', 'discuti', 'difendi', 'argomento', 'importante', 'problema', 'effetto', 'ruolo', 'vantaggio'], interaction: ['sei', 'gioco di ruolo', 'ordina', 'chiedi', 'pianifica', 'organizza', 'problema', 'perso', 'restituisci', 'prenota', 'reclama', 'invita', 'scegli'] },
  es: { opinion: ['piensas', 'opinión', 'acuerdo', 'debería', 'mejor', 'por qué', 'discute', 'defiende', 'argumento', 'importante', 'problema', 'efecto', 'papel', 'ventaja'], interaction: ['estás', 'juego de rol', 'pide', 'pregunta', 'planifica', 'organiza', 'problema', 'perdido', 'devolver', 'reserva', 'reclama', 'invita', 'elige'] },
  pt: { opinion: ['pensa', 'opinião', 'acordo', 'deveria', 'melhor', 'porque', 'discuta', 'defenda', 'argumento', 'importante', 'problema', 'efeito', 'papel', 'vantagem'], interaction: ['está', 'jogo de papel', 'peça', 'pergunta', 'planeie', 'organize', 'problema', 'perdido', 'devolver', 'reserve', 'reclame', 'convide', 'escolha'] },
  de: { opinion: ['denkst', 'meinung', 'einverstanden', 'sollte', 'besser', 'warum', 'diskutiere', 'argument', 'wichtig', 'problem', 'wirkung', 'rolle', 'vorteil'], interaction: ['rollenspiel', 'bestellen', 'fragen', 'planen', 'organisieren', 'problem', 'verloren', 'zurückgeben', 'buchen', 'beschweren', 'einladen', 'wählen', 'partner', 'zusammen'] },
  ru: { opinion: ['думаете', 'мнение', 'согласны', 'следует', 'лучше', 'почему', 'обсудите', 'аргумент', 'важно', 'проблема', 'влияние', 'роль', 'преимущество'], interaction: ['ролевая', 'закажите', 'спросите', 'планируйте', 'организуйте', 'проблема', 'потеряли', 'вернуть', 'забронировать', 'жаловаться', 'пригласите', 'выберите', 'партнёр', 'вместе'] },
  el: { opinion: ['πιστεύετε', 'γνώμη', 'συμφωνείτε', 'πρέπει', 'καλύτερο', 'γιατί', 'συζητήστε', 'επιχείρημα', 'σημαντικό', 'πρόβλημα', 'επίδραση', 'ρόλο', 'πλεονέκτημα'], interaction: ['παιχνίδι ρόλων', 'παραγγείλτε', 'ρωτήστε', 'σχεδιάστε', 'οργανώστε', 'πρόβλημα', 'χάσατε', 'επιστρέψτε', 'κλείστε', 'παραπονεθείτε', 'προσκαλέστε', 'επιλέξτε', 'συνεργάτη', 'μαζί'] },
  hy: { opinion: ['կարծում', 'կարծիք', 'համաձայն', 'պետք', 'լավ', 'ինչու', 'քննարկ', 'փաստարկ', 'կարևոր', 'խնդիր', 'ազդեցություն', 'դեր', 'առավելություն'], interaction: ['դերախաղ', 'պատվիրեք', 'հարցրեք', 'պլանավորեք', 'կազմակերպեք', 'խնդիր', 'կորցրել', 'վերադարձրեք', 'ամրագրեք', 'բողոքեք', 'հրավիրեք', 'ընտրեք', 'զուգընկեր', 'միասին'] },
  ka: { opinion: ['ფიქრობ', 'აზრ', 'თანახმა', 'უნდა', 'უკეთეს', 'რატომ', 'განიხილ', 'არგუმენტ', 'მნიშვნელოვან', 'პრობლემ', 'გავლენ', 'როლ', 'უპირატეს'], interaction: ['როლური', 'შეუკვეთეთ', 'იკითხეთ', 'დაგეგმეთ', 'მოაწყვეთ', 'პრობლემ', 'დაკარგეთ', 'დააბრუნეთ', 'დაჯავშნეთ', 'უჩივდეთ', 'მოიწვიეთ', 'აირჩიეთ', 'პარტნიორ', 'ერთად'] },
  tt: { opinion: ['уйлый', 'фикер', 'риза', 'тиеш', 'яхшы', 'ни өчен', 'фикерләш', 'дәлил', 'мөһим', 'проблема', 'тәэсир', 'роль', 'өстенлек'], interaction: ['рольле', 'заказ', 'сорагыз', 'планлаштыр', 'ойоштор', 'проблема', 'югалт', 'кире кайтар', 'брон', 'зарлан', 'чакыр', 'сайла', 'партнер', 'бергә'] },
  ba: { opinion: ['уйлай', 'фекер', 'риза', 'тейеш', 'яҡшы', 'ни өсөн', 'фекерләш', 'дәлил', 'мөһим', 'проблема', 'тәьҫир', 'роль', 'өҫтөнлөк'], interaction: ['ролле', 'заказ', 'һорағыҙ', 'планлаштыр', 'ойоштор', 'проблема', 'юғалт', 'кире ҡайтар', 'брон', 'зарлан', 'саҡыр', 'һайла', 'партнер', 'бергә'] },
  cv: { opinion: ['шутла', 'шухӑш', 'килӗш', 'пулмалла', 'яхӑн', 'мӗншӗн', 'сӳтсе яв', 'аргумент', 'пӗлтерӗшлӗ', 'йывӑрлӑх', 'витӗм', 'роль', 'усӑ'], interaction: ['роль', 'заказ', 'ыйтӑр', 'планлаштар', 'йӗркеле', 'йывӑрлӑх', 'ҫухат', 'тавӑр', 'брон', 'татӑклан', 'чӗн', 'суйла', 'партнер', 'пӗрле'] },
  br: { opinion: ['soñj', 'menoz', 'a-du', 'rankfe', 'gwell', 'perak', 'diviz', 'arguzenn', 'pouezus', 'kudenn', 'levezon', 'roll', 'sple'], interaction: ['c\'hoari roll', 'urzhiañ', 'goulenn', 'steuñviñ', 'aozañ', 'kudenn', 'kollet', 'distreiñ', 'klemm', 'pediñ', 'dibab', 'kenlabour', 'asambles'] }
};

const BAND = (level) => {
  const l = String(level || '').toLowerCase();
  if (l.includes('a0') || l.includes('a1') || (l.includes('a2') && !l.includes('b2'))) return 'beginner';
  if (l.includes('c1') || l.includes('c2')) return 'advanced';
  return 'intermediate';
};

function bankQuestions(lang, type) {
  const set = new Set();
  const add = (q) => set.add(q.trim().toLowerCase());
  if (type === 'writing') {
    Object.values(BANK[lang].writing).forEach((list) => list.forEach(add));
  } else {
    Object.values(BANK[lang].speaking).forEach((cat) => Object.values(cat).forEach((list) => list.forEach(add)));
  }
  return set;
}

function count(text, words) {
  const t = String(text || '').toLowerCase();
  return words.reduce((n, w) => n + (t.includes(w.toLowerCase()) ? 1 : 0), 0);
}

function speakingCategory(card, lang) {
  const activity = String(card.activity || '').toLowerCase();
  if (['role-play', 'interview', 'plan', 'problem-solving'].includes(activity)) return 'interaction';
  if (['discuss', 'analyse', 'compare'].includes(activity)) return 'opinion';
  if (['describe', 'identify', 'brainstorm', 'narrate', 'present'].includes(activity)) return 'describe';
  const kw = KW[lang] || KW.en;
  const text = [card.prompt, card.task].join(' ');
  const op = count(text, kw.opinion);
  const it = count(text, kw.interaction);
  if (op > it) return 'opinion';
  if (it > op) return 'interaction';
  return 'describe';
}

function pick(candidates, existing, seed) {
  const have = new Set(existing.map((q) => q.trim().toLowerCase()));
  const pool = candidates.filter((q) => !have.has(q.trim().toLowerCase()));
  if (!pool.length) return [];
  let h = 0;
  for (const ch of String(seed || '')) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const start = Math.abs(h) % pool.length;
  return [...pool.slice(start), ...pool.slice(0, start)];
}

let total = 0;
for (const lang of LANGS) {
  if (!BANK[lang]) { console.warn(`no bank for ${lang}`); continue; }
  for (const type of ['speaking', 'writing']) {
    const file = path.join(ROOT, lang, `${type}.json`);
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const bank = bankQuestions(lang, type);
    let changed = 0;
    for (const card of data) {
      if (!card.curated) continue;
      const tier = BAND(card.level);
      const candidates = type === 'writing'
        ? BANK[lang].writing[tier]
        : BANK[lang].speaking[speakingCategory(card, lang)][tier];
      // Drop questions this script added on an earlier run, so a classifier fix can move
      // them to the right category without duplicating the hand-written ones.
      const existing = Array.isArray(card.follow_ups)
        ? card.follow_ups.filter((q) => typeof q === 'string' && q.trim() && !bank.has(q.trim().toLowerCase()))
        : [];
      if (existing.length >= 3) continue;
      const additions = pick(candidates, existing, card.id).slice(0, 3 - existing.length);
      if (!additions.length) continue;
      card.follow_ups = [...existing, ...additions];
      changed++;
      total++;
    }
    fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log(`${lang}/${type}: topped up ${changed}`);
  }
}
console.log(`total cards updated: ${total}`);
