/**
 * Vendored copy of COSYlanguages/js/data/languages.js.
 * Kept local so the practice hub works offline; scripts/check-shared-languages.js
 * fails CI when the two registries drift.
 */

// Master language registry (5 official languages).
// status: 'active' (lessons offered)
// groupLessons: true (group lessons offered in en, fr, it, ru)
// hasFreeVocabulary: true

window.COSY_LANGUAGES = [
  { code: 'en', name: 'English', native: 'English',  status: 'active', badge: 'EN', letter: 'A', groupLessons: true,  hasFreeVocabulary: true, family: 'germanic', img: 'cosyenglish.png', has_cases: false, has_data: true },
  { code: 'fr', name: 'French',  native: 'Français', status: 'active', badge: 'FR', letter: 'É', groupLessons: true,  hasFreeVocabulary: true, family: 'romance',  img: 'cosyfrench.png',  has_cases: false, has_data: true },
  { code: 'it', name: 'Italian', native: 'Italiano', status: 'active', badge: 'IT', letter: 'À', groupLessons: true,  hasFreeVocabulary: true, family: 'romance',  img: 'cosyitalian.png', has_cases: false, has_data: true },
  { code: 'ru', name: 'Russian', native: 'Русский',  status: 'active', badge: 'РУ', letter: 'Я', groupLessons: true,  hasFreeVocabulary: true, family: 'slavic',   img: 'cosyrussian.png', has_cases: true,  has_data: true },
  { code: 'el', name: 'Greek',   native: 'Ελληνικά', status: 'active', badge: 'ΕΛ', letter: 'Ω', groupLessons: false, hasFreeVocabulary: true, family: 'hellenic', img: 'cosygreek.png',   has_cases: true,  has_data: true }
];

// Languages with data and daily content in the ecosystem but no lessons yet.
// Kept out of COSY_LANGUAGES on purpose: the nav, the language panel and
// getAvailableLanguages() must keep listing only the languages we teach.
window.COSY_UPCOMING_LANGUAGES = [
  { code: 'de', name: 'German',     native: 'Deutsch',    status: 'coming_soon', badge: 'DE', family: 'germanic', hasFreeVocabulary: true },
  { code: 'es', name: 'Spanish',    native: 'Español',    status: 'coming_soon', badge: 'ES', family: 'romance',  hasFreeVocabulary: true },
  { code: 'pt', name: 'Portuguese', native: 'Português',  status: 'coming_soon', badge: 'PT', family: 'romance',  hasFreeVocabulary: true },
  { code: 'hy', name: 'Armenian',   native: 'Հայերեն',    status: 'coming_soon', badge: 'ՀՅ', family: 'armenian', hasFreeVocabulary: true },
  { code: 'ka', name: 'Georgian',   native: 'ქართული',    status: 'coming_soon', badge: 'ქარ', family: 'kartvelian', hasFreeVocabulary: true },
  { code: 'tt', name: 'Tatar',      native: 'Татарча',    status: 'coming_soon', badge: 'ТТ', family: 'turkic',   hasFreeVocabulary: true },
  { code: 'ba', name: 'Bashkir',    native: 'Башҡортса',  status: 'coming_soon', badge: 'БА', family: 'turkic',   hasFreeVocabulary: true },
  { code: 'cv', name: 'Chuvash',    native: 'Чӑвашла',    status: 'coming_soon', badge: 'ЧӐ', family: 'turkic',   hasFreeVocabulary: true },
  { code: 'br', name: 'Breton',     native: 'Brezhoneg',  status: 'coming_soon', badge: 'BR', family: 'celtic',   hasFreeVocabulary: true }
];

// A first taste for each language that does not have lessons yet. The page builds
// the manual, magazine, practice and world links from the code; only the language
// itself lives here, so a taster can be edited without touching markup.
window.COSY_LANGUAGE_TASTERS = {
  de: {
    greeting: 'Hallo!', greetingGloss: 'Hello!',
    script: 'Latin alphabet', scriptNote: 'Nouns take a capital letter.',
    note: 'Spoken in Germany, Austria, Switzerland, Luxembourg and beyond.',
    phrases: [
      { text: 'Guten Tag!', gloss: 'Good day!' },
      { text: 'Danke schön.', gloss: 'Thank you very much.' },
      { text: 'Wie heißt du?', gloss: 'What is your name?' }
    ]
  },
  es: {
    greeting: '¡Hola!', greetingGloss: 'Hello!',
    script: 'Latin alphabet', scriptNote: 'Questions open with ¿ and exclamations with ¡.',
    note: 'Spoken in Spain and most of Latin America, with many regional voices.',
    phrases: [
      { text: 'Buenos días.', gloss: 'Good morning.' },
      { text: 'Gracias.', gloss: 'Thank you.' },
      { text: '¿Cómo te llamas?', gloss: 'What is your name?' }
    ]
  },
  pt: {
    greeting: 'Olá!', greetingGloss: 'Hello!',
    script: 'Latin alphabet', scriptNote: 'Nasal vowels are written with ã and õ.',
    note: 'Spoken in Portugal, Brazil, Angola, Mozambique and beyond.',
    phrases: [
      { text: 'Bom dia.', gloss: 'Good morning.' },
      { text: 'Obrigado / Obrigada.', gloss: 'Thank you (said by a man / a woman).' },
      { text: 'Como te chamas?', gloss: 'What is your name?' }
    ]
  },
  hy: {
    greeting: 'Բարև', greetingGloss: 'Hello!',
    script: 'Armenian alphabet', scriptNote: '39 letters, created in 405 CE.',
    note: 'An independent branch of Indo-European, with its own alphabet.',
    phrases: [
      { text: 'Շնորհակալություն', gloss: 'Thank you.' },
      { text: 'Խնդրում եմ', gloss: 'Please.' },
      { text: 'Ինչպե՞ս ես', gloss: 'How are you?' }
    ]
  },
  ka: {
    greeting: 'გამარჯობა', greetingGloss: 'Hello!',
    script: 'Mkhedruli script', scriptNote: 'It has no capital letters.',
    note: 'A Kartvelian language with its own ancient script.',
    phrases: [
      { text: 'მადლობა', gloss: 'Thank you.' },
      { text: 'გთხოვ', gloss: 'Please.' },
      { text: 'როგორ ხარ?', gloss: 'How are you?' }
    ]
  },
  tt: {
    greeting: 'Сәлам!', greetingGloss: 'Hello!',
    script: 'Cyrillic', scriptNote: 'Six extra letters: ә, ө, ү, җ, ң, һ.',
    note: 'A Turkic language of Tatarstan and the Volga region.',
    phrases: [
      { text: 'Рәхмәт', gloss: 'Thank you.' },
      { text: 'Зинһар', gloss: 'Please.' },
      { text: 'Хәлләр ничек?', gloss: 'How are you?' }
    ]
  },
  ba: {
    greeting: 'Сәләм!', greetingGloss: 'Hello!',
    script: 'Cyrillic', scriptNote: 'Bashkir letters include ә, ө, ү, ҫ, ҙ, ҡ, ғ, ң, һ.',
    note: 'A Turkic language of Bashkortostan, close to Tatar.',
    phrases: [
      { text: 'Рәхмәт', gloss: 'Thank you.' },
      { text: 'Зинһар', gloss: 'Please.' },
      { text: 'Хәлдәр нисек?', gloss: 'How are you?' }
    ]
  },
  cv: {
    greeting: 'Салам!', greetingGloss: 'Hello!',
    script: 'Cyrillic', scriptNote: 'Chuvash letters include ӑ, ӗ, ҫ and ӳ.',
    note: 'A Turkic language of Chuvashia with a distinctive sound system.',
    phrases: [
      { text: 'Тавтапуҫ', gloss: 'Thank you.' },
      { text: 'Тархасшӑн', gloss: 'Please.' },
      { text: 'Мӗнле пурӑнатӑн?', gloss: 'How are you?' }
    ]
  },
  br: {
    greeting: 'Demat!', greetingGloss: 'Hello!',
    script: 'Latin alphabet', scriptNote: 'The digraph c’h is a single sound.',
    note: 'A Celtic language of Brittany, with a growing school and music scene.',
    phrases: [
      { text: 'Trugarez', gloss: 'Thank you.' },
      { text: 'Mar plij', gloss: 'Please.' },
      { text: 'Penaos emaout?', gloss: 'How are you?' }
    ]
  }
};

window.COSY_LEVELS = [
    { id: 'starter',           name: 'Starter (A1)',           short: 'A1' },
    { id: 'elementary',        name: 'Elementary (A2)',        short: 'A2' },
    { id: 'intermediate',      name: 'Intermediate (B1)',      short: 'B1' },
    { id: 'upper_intermediate', name: 'Upper-Intermediate (B2)', short: 'B2' },
    { id: 'advanced',          name: 'Advanced (C1)',          short: 'C1' },
    { id: 'proficiency',       name: 'Proficiency (C2)',       short: 'C2' }
];

// Planned teaching levels per language, in the daily strip's band order. The strip reads
// the same map from window.COSY_LANGUAGE_LEVELS when it is present, so a sibling repo that
// loads only js/daily-strip.js still gets the fallback copy inside that file.
//   en/fr/ru: A0-C2
//   it/el:    A0-B2
//   others:   A0-A1 and A2 until lessons start
window.COSY_LANGUAGE_LEVELS = {
    en: ['a0-a1', 'a2', 'b1-b2', 'c1-c2'],
    fr: ['a0-a1', 'a2', 'b1-b2', 'c1-c2'],
    ru: ['a0-a1', 'a2', 'b1-b2', 'c1-c2'],
    it: ['a0-a1', 'a2', 'b1-b2'],
    el: ['a0-a1', 'a2', 'b1-b2'],
    de: ['a0-a1', 'a2'],
    es: ['a0-a1', 'a2'],
    pt: ['a0-a1', 'a2'],
    hy: ['a0-a1', 'a2'],
    ka: ['a0-a1', 'a2'],
    tt: ['a0-a1', 'a2'],
    ba: ['a0-a1', 'a2'],
    cv: ['a0-a1', 'a2'],
    br: ['a0-a1', 'a2']
};

window.getLanguageLevels = function(code) {
    return (window.COSY_LANGUAGE_LEVELS || {})[String(code || '').toLowerCase()] || [];
};

window.COSY_LANGUAGES.forEach(function(l) { l.levels = window.getLanguageLevels(l.code); });
window.COSY_UPCOMING_LANGUAGES.forEach(function(l) { l.levels = window.getLanguageLevels(l.code); });

window.FAMILY_MAP = window.COSY_LANGUAGES.reduce((acc, l) => {
    acc[l.code] = l.family;
    return acc;
}, {});

/**
 * Normalises a language string/code to a standard ISO code.
 */
window.getLangCode = function(val) {
    if (!val) return localStorage.getItem('language') || 'en';
    const v = val.toLowerCase().trim();

    // 1. Exact matches for code or name
    const match = window.COSY_LANGUAGES.find(l =>
        l.code === v ||
        l.name.toLowerCase() === v ||
        l.native.toLowerCase() === v
    );
    if (match) return match.code;

    // 2. Partial matches (more permissive, but prioritized after exact)
    const partialMatch = window.COSY_LANGUAGES.find(l =>
        v.startsWith(l.code) ||
        v.includes(l.name.toLowerCase()) ||
        v.includes(l.native.toLowerCase())
    );

    return partialMatch ? partialMatch.code : 'en';
};

/**
 * Converts a level ID or short code to short code ('A1').
 */
window.levelIdToShort = function(val) {
    if (!val) return 'A1';
    const v = val.toLowerCase().trim();
    if (v === 'all') return 'all';
    const match = window.COSY_LEVELS.find(l =>
        l.id === v ||
        l.id === v.replace('-', '_') ||
        l.short.toLowerCase() === v ||
        l.name.toLowerCase().includes(v)
    );
    return match ? match.short : 'A1';
};

/**
 * Converts a short code ('A1') or level ID to full ID ('starter').
 */
window.levelShortToId = function(val) {
    if (!val) return 'starter';
    const v = val.toLowerCase().trim();
    if (v === 'all') return 'all';
    const match = window.COSY_LEVELS.find(l =>
        l.id === v ||
        l.id === v.replace('-', '_') ||
        l.short.toLowerCase() === v ||
        l.name.toLowerCase().includes(v)
    );
    return match ? match.id : 'starter';
};

window.getLevelCode = function(val, targetType = 'id') {
    if (targetType === 'short') return window.levelIdToShort(val);
    return window.levelShortToId(val);
};

window.normalizeLevel = function(val) {
    return window.levelIdToShort(val);
};

window.getLevelDir = function(levelId) {
    const match = (window.COSY_LEVELS || []).find(l => l.id === levelId);
    return match ? match.short : levelId.toUpperCase();
};

// Helper getters supporting both status conventions ('coming-soon' and 'coming_soon')
Object.defineProperty(window, 'COSY_ACTIVE_LANGUAGES', {
    get: function() {
        return window.COSY_LANGUAGES.filter(l => l.status === 'active');
    },
    configurable: true,
    enumerable: true
});

Object.defineProperty(window, 'COSY_COMING_SOON_LANGUAGES', {
    get: function() {
        const marked = window.COSY_LANGUAGES.filter(l => l.status === 'coming-soon' || l.status === 'coming_soon');
        const upcoming = window.COSY_UPCOMING_LANGUAGES || [];
        return marked.concat(upcoming.filter(u => !marked.some(m => m.code === u.code)));
    },
    configurable: true,
    enumerable: true
});
