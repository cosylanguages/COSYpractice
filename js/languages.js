/**
 * Vendored copy of COSYlanguages/js/data/languages.js.
 * Kept local so the practice hub works offline; scripts/check-shared-languages.js
 * fails CI when the two registries drift.
 */

// Practice UI languages. The exercise data itself covers 14 languages in COSYdata;
// the wheel and quickStart can reach those codes even though only five have UI strings.
window.COSY_LANGUAGES = [
  { code: 'en', name: 'English',    native: 'English',     status: 'active',      icon: '🇬🇧', flag: '🇬🇧', groupLessons: true,  hasFreeVocabulary: true, family: 'germanic', img: 'cosyenglish.png',   has_cases: false, has_data: true },
  { code: 'fr', name: 'French',     native: 'Français',    status: 'active',      icon: '🇫🇷', flag: '🇫🇷', groupLessons: true,  hasFreeVocabulary: true, family: 'romance',  img: 'cosyfrench.png',    has_cases: false, has_data: true },
  { code: 'it', name: 'Italian',    native: 'Italiano',    status: 'active',      icon: '🇮🇹', flag: '🇮🇹', groupLessons: true,  hasFreeVocabulary: true, family: 'romance',  img: 'cosyitalian.png',   has_cases: false, has_data: true },
  { code: 'ru', name: 'Russian',    native: 'Русский',     status: 'active',      icon: '🇷🇺', flag: '🇷🇺', groupLessons: true,  hasFreeVocabulary: true, family: 'slavic',   img: 'cosyrussian.png',   has_cases: true,  has_data: true },
  { code: 'el', name: 'Greek',      native: 'Ελληνικά',    status: 'active',      icon: '🇬🇷', flag: '🇬🇷', groupLessons: false, hasFreeVocabulary: true, family: 'hellenic', img: 'cosygreek.png',     has_cases: true,  has_data: true },
];

window.COSY_LEVELS = [
    { id: 'starter',           name: 'Starter (A1)',           short: 'A1' },
    { id: 'elementary',        name: 'Elementary (A2)',        short: 'A2' },
    { id: 'intermediate',      name: 'Intermediate (B1)',      short: 'B1' },
    { id: 'upper_intermediate', name: 'Upper-Intermediate (B2)', short: 'B2' },
    { id: 'advanced',          name: 'Advanced (C1)',          short: 'C1' },
    { id: 'proficiency',       name: 'Proficiency (C2)',       short: 'C2' }
];

// Planned teaching levels per language, in the daily strip's band order.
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
        return window.COSY_LANGUAGES.filter(l => l.status === 'coming-soon' || l.status === 'coming_soon');
    },
    configurable: true,
    enumerable: true
});

window.COSY_LANGUAGES_WITH_DATA = window.COSY_LANGUAGES.filter(l => l.hasFreeVocabulary || l.has_data);
