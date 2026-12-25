/**
 * practice/hub.js
 * Main UI manager for the practice hub.
 * Handles setup, category/language selection and launching sessions.
 */

(function() {
    'use strict';

    let selectedLang = 'en';
    let selectedCat = 'vocab';

    function formatCategoryLabel(value) {
        return String(value || '').replace(/[_-]+/g, ' ').trim().replace(/\b\w/g, c => c.toUpperCase());
    }

    function themeLabel(value) {
        const raw = String(value || '');
        return (window.t && window.t('theme_' + raw)) || formatCategoryLabel(raw);
    }

    function subthemeLabel(value) {
        const raw = String(value || '');
        return (window.t && window.t('subtheme_' + raw)) || formatCategoryLabel(raw);
    }

    function allLabel(label) {
        const short = window.t && window.t('theme_all_short');
        return short ? `${short} ${label}` : `All ${label}`;
    }

    function updateThemeLabel() {
        const label = document.getElementById('theme-filter-label');
        if (!label) return;
        const isVocab = selectedCat === 'vocab' || selectedCat === 'vocabulary';
        const key = isVocab ? 'select_vocabulary_category' : 'select_theme';
        label.setAttribute('data-translate-key', key);
        label.textContent = (window.t && window.t(key)) || (isVocab ? 'Vocabulary category' : 'Theme');
    }

    const COSYDICTIONARY_BASE = 'https://cosylanguages.github.io/COSYdictionary/';
    const categoryCountsCache = new Map();
    let lastCategoryCounts = null;
    let categoryCountsToken = 0;

    async function fetchJson(url, ms) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), ms);
        try {
            const res = await fetch(url, { signal: controller.signal });
            return res.ok ? await res.json() : null;
        } catch (e) {
            return null;
        } finally {
            clearTimeout(timer);
        }
    }

    async function fetchCategoryCounts(lang, level) {
        if (!window.COSY_THEME_HELPERS || !window.COSY_THEME_HELPERS.computeCounts) return null;
        const [indexData, themesIndex] = await Promise.all([
            fetchJson(`${COSYDICTIONARY_BASE}vocabulary/${lang}/index.json`, 12000),
            fetchJson(`${COSYDICTIONARY_BASE}vocabulary/${lang}/themes-index.json`, 12000)
        ]);
        if (!indexData) return null;
        return window.COSY_THEME_HELPERS.computeCounts(indexData, themesIndex || {}, level);
    }

    function setOptionCount(option, base, count) {
        if (!option) return;
        option.dataset.baseLabel = base;
        if (count == null) {
            option.textContent = base;
            option.disabled = false;
            return;
        }
        option.textContent = `${base} (${count.toLocaleString()})`;
        option.disabled = count === 0;
    }

    function updateCategoryHint(counts) {
        const hint = document.getElementById('theme-filter-hint');
        if (!hint) return;
        if (!counts) {
            hint.style.display = 'none';
            return;
        }

        const select = document.getElementById('theme-filter');
        const value = select ? select.value : 'all';
        if (String(value).startsWith('pair:')) {
            hint.style.display = 'none';
            return;
        }
        let count = 0;
        if (value === 'all') {
            count = counts.total;
        } else if (value === 'uncategorized') {
            count = counts.uncategorized;
        } else if (value.includes('/')) {
            count = counts.subThemes[window.COSY_THEME_HELPERS.slug(value)] || 0;
        } else {
            count = counts.themes[value] || 0;
        }

        if (count === 0) {
            hint.textContent = (window.t && window.t('category_empty_hint')) || 'No words in this category for the selected language and level.';
            hint.dataset.state = 'empty';
        } else {
            const words = (window.t && window.t('category_words')) || 'words';
            hint.textContent = `${count.toLocaleString()} ${words}`;
            hint.dataset.state = 'ok';
        }
        hint.style.display = '';
    }

    function applyCategoryCounts(counts) {
        if (!(selectedCat === 'vocab' || selectedCat === 'vocabulary')) return;
        const themeSelect = document.getElementById('theme-filter');
        if (!themeSelect) return;

        Array.from(themeSelect.options).forEach(option => {
            const base = option.dataset.baseLabel || option.textContent.replace(/\s*\(\d[\d,]*\)$/, '');
            if (option.value.startsWith('pair:')) {
                setOptionCount(option, base, null);
                return;
            }
            let count = null;
            if (counts) {
                if (option.value === 'all') count = counts.total;
                else if (option.value === 'uncategorized') count = counts.uncategorized;
                else if (option.value.includes('/')) count = counts.subThemes[window.COSY_THEME_HELPERS.slug(option.value)] || 0;
                else count = counts.themes[option.value] || 0;
            }
            setOptionCount(option, base, count);
        });

        Array.from(themeSelect.querySelectorAll('optgroup')).forEach(group => {
            const base = group.dataset.baseLabel || group.label.replace(/\s*\(\d[\d,]*\)$/, '');
            group.dataset.baseLabel = base;
            const firstOption = group.querySelector('option');
            if (firstOption && firstOption.value.startsWith('pair:')) {
                group.label = base;
                group.disabled = false;
                return;
            }
            const themeOption = Array.from(group.querySelectorAll('option')).find(option => !option.value.includes('/'));
            const count = counts && themeOption ? (counts.themes[themeOption.value] || 0) : null;
            group.label = count == null ? base : `${base} (${count.toLocaleString()})`;
            group.disabled = count === 0;
        });

        updateCategoryHint(counts);
    }

    async function refreshCategoryCounts() {
        if (!(selectedCat === 'vocab' || selectedCat === 'vocabulary')) {
            categoryCountsToken += 1;
            lastCategoryCounts = null;
            applyCategoryCounts(null);
            return;
        }

        const levelSelect = document.getElementById('level-filter');
        const level = levelSelect ? levelSelect.value : 'all';
        const lang = selectedLang || 'en';
        const key = `${lang}|${level}`;
        const token = ++categoryCountsToken;

        let promise = categoryCountsCache.get(key);
        if (!promise) {
            lastCategoryCounts = null;
            updateCategoryHint(null);
            promise = fetchCategoryCounts(lang, level)
                .then(counts => {
                    if (!counts) categoryCountsCache.delete(key);
                    return counts;
                })
                .catch(err => {
                    console.warn('[Practice Hub] Failed to load category counts:', err);
                    categoryCountsCache.delete(key);
                    return null;
                });
            categoryCountsCache.set(key, promise);
        }

        const counts = await promise;
        if (token !== categoryCountsToken) return;
        lastCategoryCounts = counts;
        applyCategoryCounts(counts);
    }

    /* ══════════════════════════════════════
       SETUP UI STATE
    ══════════════════════════════════════ */
    function selectLang(val, el) {
        const pills = document.querySelectorAll('.lang-pill, .lang-selection-card');
        pills.forEach(p => p.classList.remove('active'));

        const moreWrap = document.querySelector('.lang-more-wrap');
        const moreSelect = document.getElementById('more-lang-select');

        let targetLang = 'en';

        if (val instanceof HTMLElement) {
            val.classList.add('active');
            targetLang = val.dataset.value || 'en';
            if (moreWrap) moreWrap.classList.remove('active');
            if (moreSelect) moreSelect.value = '';
        } else if (typeof val === 'string') {
            targetLang = val.toLowerCase();
            const matchingPill = Array.from(pills).find(p => p.dataset.value === targetLang);
            if (matchingPill) {
                matchingPill.classList.add('active');
                if (moreWrap) moreWrap.classList.remove('active');
                if (moreSelect) moreSelect.value = '';
            } else {
                if (moreWrap) moreWrap.classList.add('active');
                if (moreSelect) moreSelect.value = targetLang;
            }
        } else if (el) {
            el.classList.add('active');
            targetLang = el.dataset.value || 'en';
            if (moreWrap) moreWrap.classList.remove('active');
            if (moreSelect) moreSelect.value = '';
        }

        selectedLang = targetLang;
        localStorage.setItem('cosy_practice_last_lang', selectedLang);
        updateThemes();
        updateHandoffLinks();
    }

    function updateHandoffLinks() {
        const levelSelect = document.getElementById('level-filter');
        const themeSelect = document.getElementById('theme-filter');

        const currentLang = selectedLang || 'en';
        const currentLevel = (levelSelect && levelSelect.value) ? levelSelect.value : 'all';
        const currentTheme = (themeSelect && themeSelect.value) ? themeSelect.value : 'all';

        const links = document.querySelectorAll('a[href*="COSYtools"], a[href*="COSYgames"], .cosy-tools-link, .cosy-games-link');
        links.forEach(a => {
            let baseUrl = a.getAttribute('data-base-href');
            if (!baseUrl) {
                baseUrl = a.getAttribute('href');
                a.setAttribute('data-base-href', baseUrl);
            }
            baseUrl = baseUrl.split('?')[0];

            const queryParams = new URLSearchParams();
            queryParams.set('lang', currentLang);
            if (currentLevel && currentLevel !== 'all') {
                queryParams.set('level', currentLevel);
            }
            if (currentTheme && currentTheme !== 'all') {
                queryParams.set('topic', currentTheme);
            }

            const queryString = queryParams.toString();
            a.href = queryString ? `${baseUrl}?${queryString}` : baseUrl;
        });
    }

    function selectCat(el) {
        document.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('active'));
        if (el && el.classList) el.classList.add('active');

        let val = el ? el.dataset.value : 'vocab';
        if (!val) {
            // Fallback if dataset.value is missing but it's a pill
            const text = el ? el.textContent.toLowerCase() : '';
            if (text.includes('vocab')) val = 'vocab';
            else if (text.includes('gramm')) val = 'grammar';
            else if (text.includes('speak')) val = 'speaking';
            else if (text.includes('pronun')) val = 'pronunciation';
            else if (text.includes('concept') || text.includes('ccq')) val = 'concept-check';
            else val = 'vocab';
        }
        selectedCat = val.toLowerCase();
        updateThemes();
    }

    function updateThemes() {
        const themeSelect = document.getElementById('theme-filter');
        if (!themeSelect) return;

        // Concept Check lessons only exist for English in COSYplatform.
        const conceptPill = document.querySelector('.cat-pill[data-value="Concept-Check"]');
        if (conceptPill) conceptPill.hidden = selectedLang !== 'en';
        if (selectedLang !== 'en' && (selectedCat === 'concept-check' || selectedCat === 'concept_check')) {
            selectedCat = 'vocab';
            document.querySelectorAll('.cat-pill').forEach(p => {
                p.classList.toggle('active', String(p.dataset.value || '').toLowerCase() === 'vocabulary');
            });
        }

        updateThemeLabel();

        if (selectedCat === 'concept-check' || selectedCat === 'concept_check') {
            themeSelect.innerHTML = `
                <option value="to-be">Verb To Be</option>
                <option value="present-simple">Present Simple</option>
                <option value="present-continuous">Present Continuous</option>
                <option value="past-simple-regular">Past Simple Regular</option>
                <option value="past-simple-be">Past Simple Be</option>
                <option value="going-to">Going To Future</option>
                <option value="can-cant">Can / Can't</option>
                <option value="comparative-adjectives">Comparative Adjectives</option>
                <option value="prepositions-place">Prepositions of Place</option>
                <option value="prepositions-time">Prepositions of Time</option>
                <option value="word-order">Word Order</option>
                <option value="question-words">Question Words</option>
            `;
            updateSubThemes();
            updateHandoffLinks();
            renderThemeProgressTrackers();
            return;
        }

        if (selectedCat === 'grammar') {
            const levelSelect = document.getElementById('level-filter');
            const lvlVal = levelSelect ? levelSelect.value : 'all';
            const normLvl = (lvlVal === 'starter' || lvlVal === 'a1') ? 'a1' :
                            (lvlVal === 'elementary' || lvlVal === 'a2') ? 'a2' :
                            (lvlVal === 'intermediate' || lvlVal === 'b1') ? 'b1' :
                            (lvlVal === 'upper_intermediate' || lvlVal === 'b2') ? 'b2' :
                            (lvlVal === 'advanced' || lvlVal === 'c1') ? 'c1' :
                            (lvlVal === 'proficiency' || lvlVal === 'c2') ? 'c2' : 'all';

            if (selectedLang === 'el' && normLvl === 'b1' && window.COSY_GREEK_B1_LESSONS) {
                themeSelect.innerHTML = '<option value="all">Όλα τα μαθήματα B1</option>';
                const units = {};
                window.COSY_GREEK_B1_LESSONS.forEach(lesson => {
                    (units[lesson.unit] = units[lesson.unit] || []).push(lesson);
                });
                Object.keys(units).forEach(unit => {
                    const group = document.createElement('optgroup');
                    group.label = unit;
                    units[unit].forEach(lesson => {
                        const opt = document.createElement('option');
                        opt.value = lesson.id;
                        opt.textContent = lesson.title;
                        group.appendChild(opt);
                    });
                    themeSelect.appendChild(group);
                });
                updateSubThemes();
                updateHandoffLinks();
                return;
            }

            themeSelect.innerHTML = '<option value="all">' + ((window.t && window.t('grammar_all_categories')) || 'All Grammar Categories') + '</option>';

            const pairsData = selectedLang === 'fr' ? (window.COSY_FRENCH_GRAMMAR_CONFUSION_PAIRS || {})
                : selectedLang === 'en' ? (window.COSY_GRAMMAR_CONFUSION_PAIRS || {})
                : null;
            let availablePairs = [];

            if (pairsData) {
                if (normLvl !== 'all' && pairsData[normLvl]) {
                    availablePairs = pairsData[normLvl];
                } else {
                    Object.values(pairsData).forEach(arr => {
                        availablePairs.push(...arr);
                    });
                }
            }

            if (availablePairs.length > 0) {
                const seen = new Set();
                availablePairs.forEach(p => {
                    if (!seen.has(p.id)) {
                        seen.add(p.id);
                        const opt = document.createElement('option');
                        opt.value = p.id;
                        opt.textContent = `${p.group}: ${p.label}`;
                        themeSelect.appendChild(opt);
                    }
                });
            } else {
                const themes = window.cosyGetGrammarThemes ? window.cosyGetGrammarThemes(selectedLang) : [];
                themes.forEach(t => {
                    const opt = document.createElement('option');
                    opt.value = t;
                    opt.textContent = themeLabel(t);
                    themeSelect.appendChild(opt);
                });
            }

            updateSubThemes();
            updateHandoffLinks();
            return;
        }

        if (selectedCat === 'vocab' || selectedCat === 'vocabulary') {
            const currentVal = themeSelect.value;
            const allCategoriesLabel = (window.t && (window.t('category_all') || window.t('theme_all'))) || 'All categories';
            themeSelect.innerHTML = '<option value="all">' + allCategoriesLabel + '</option>';
            themeSelect.options[0].dataset.baseLabel = allCategoriesLabel;

            if (window.COSY_THEMES_SCHEMA && window.COSY_THEMES_SCHEMA.themes) {
                Object.keys(window.COSY_THEMES_SCHEMA.themes).sort().forEach(t => {
                    const group = document.createElement('optgroup');
                    group.label = themeLabel(t);
                    group.dataset.baseLabel = group.label;

                    const allInTheme = document.createElement('option');
                    allInTheme.value = t;
                    allInTheme.textContent = allLabel(themeLabel(t));
                    allInTheme.dataset.baseLabel = allInTheme.textContent;
                    group.appendChild(allInTheme);

                    (window.COSY_THEMES_SCHEMA.themes[t] || []).slice().sort().forEach(st => {
                        const opt = document.createElement('option');
                        opt.value = `${t}/${st}`;
                        opt.textContent = subthemeLabel(st);
                        opt.dataset.baseLabel = opt.textContent;
                        group.appendChild(opt);
                    });

                    themeSelect.appendChild(group);
                });
            } else if (window.COSY_THEME_TREE) {
                Object.keys(window.COSY_THEME_TREE).forEach(t => {
                    const opt = document.createElement('option');
                    opt.value = t;
                    opt.textContent = themeLabel(t);
                    opt.dataset.baseLabel = opt.textContent;
                    themeSelect.appendChild(opt);
                });
            }

            // Only pairs whose two terms exist in COSYdictionary can produce a session.
            const allPairs = selectedLang === 'en'
                ? Object.values(window.COSY_VOCAB_CONFUSION_PAIRS || {}).flat().filter(p => p.covered !== false)
                : [];
            if (allPairs.length) {
                const pairGroup = document.createElement('optgroup');
                pairGroup.label = (window.t && window.t('confusion_pairs')) || 'Confusion pairs';
                pairGroup.dataset.baseLabel = pairGroup.label;
                allPairs.slice().sort((a, b) => a.label.localeCompare(b.label)).forEach(pair => {
                    const opt = document.createElement('option');
                    opt.value = `pair:${pair.id}`;
                    opt.textContent = pair.group ? `${pair.group}: ${pair.label}` : pair.label;
                    opt.dataset.baseLabel = opt.textContent;
                    pairGroup.appendChild(opt);
                });
                themeSelect.appendChild(pairGroup);
            }

            const uncategorized = document.createElement('option');
            uncategorized.value = 'uncategorized';
            uncategorized.textContent = (window.t && window.t('category_uncategorized')) || 'Uncategorised';
            uncategorized.dataset.baseLabel = uncategorized.textContent;
            themeSelect.appendChild(uncategorized);

            if (Array.from(themeSelect.options).some(opt => opt.value === currentVal)) themeSelect.value = currentVal;
            updateSubThemes();
            updateHandoffLinks();
            refreshCategoryCounts();
            renderThemeProgressTrackers();
            return;
        }

        themeSelect.innerHTML = '<option value="all">' + ((window.t && window.t('theme_all')) || 'All Themes') + '</option>';
        themeSelect.options[0].dataset.baseLabel = themeSelect.options[0].textContent;
        categoryCountsToken += 1;
        lastCategoryCounts = null;
        updateCategoryHint(null);
        if (window.COSY_THEME_TREE) {
            Object.keys(window.COSY_THEME_TREE).forEach(t => {
                const opt = document.createElement('option');
                opt.value = t;
                // Try translation first, then fallback to label/id
                opt.textContent = (window.t && window.t('theme_' + t)) || t.replace(/_/g, ' ');
                themeSelect.appendChild(opt);
            });
        }
        updateSubThemes();
        updateHandoffLinks();
    }

    function updateSubThemes() {
        const themeSelect = document.getElementById('theme-filter');
        const subWrap = document.getElementById('subtheme-filter-wrap');
        const subSelect = document.getElementById('subtheme-filter');
        if (!themeSelect || !subWrap || !subSelect) return;

        const pair = window.gameUtils && window.gameUtils.pairForTheme
            ? window.gameUtils.pairForTheme(themeSelect.value)
            : null;
        if (pair) {
            const levelSelect = document.getElementById('level-filter');
            if (levelSelect && pair.level) {
                const levelId = window.levelShortToId ? window.levelShortToId(pair.level) : pair.level;
                if (Array.from(levelSelect.options).some(opt => opt.value === levelId)) {
                    levelSelect.value = levelId;
                }
            }
            subWrap.style.display = 'none';
            subSelect.value = '';
            return;
        }

        if (selectedCat === 'vocab' || selectedCat === 'vocabulary') {
            subWrap.style.display = 'none';
            subSelect.value = '';
            updateRoomsFilter();
            updateCategoryHint(lastCategoryCounts);
            return;
        }

        const theme = themeSelect.value;
        let subThemes = null;

        if (window.COSY_THEMES_SCHEMA && window.COSY_THEMES_SCHEMA.themes && window.COSY_THEMES_SCHEMA.themes[theme]) {
            subThemes = window.COSY_THEMES_SCHEMA.themes[theme];
        } else if (window.COSY_THEME_TREE && window.COSY_THEME_TREE[theme]) {
            subThemes = window.COSY_THEME_TREE[theme];
        }

        if (theme === 'all' || !subThemes) {
            subWrap.style.display = 'none';
            subSelect.value = '';
            updateRoomsFilter();
            return;
        }

        subSelect.innerHTML = `<option value="">${allLabel(themeLabel(theme))}</option>`;
        subThemes.forEach(st => {
            const opt = document.createElement('option');
            opt.value = st;
            opt.textContent = subthemeLabel(st);
            subSelect.appendChild(opt);
        });

        subWrap.style.display = 'block';
        updateRoomsFilter();
    }

    function updateRoomsFilter() {
        const roomWrap = document.getElementById('room-filter-wrap');
        const roomSelect = document.getElementById('room-filter');
        if (!roomWrap || !roomSelect) return;

        const vocab = (window.vocabularyData && window.vocabularyData[selectedLang]) || [];
        const rooms = new Set();

        vocab.forEach(item => {
            if (item.rooms && Array.isArray(item.rooms)) {
                item.rooms.forEach(r => rooms.add(r));
            } else if (item.room) {
                rooms.add(item.room);
            }
        });

        if (rooms.size === 0) {
            roomWrap.style.display = 'none';
            roomSelect.value = 'all';
            return;
        }

        const currentVal = roomSelect.value;
        const allRooms = (window.t && window.t('ui.all_rooms_33cb')) || 'All Rooms';
        roomSelect.innerHTML = '<option value="all">' + allRooms + '</option>';
        Array.from(rooms).sort().forEach(r => {
            const opt = document.createElement('option');
            opt.value = r;
            opt.textContent = r.replace(/_/g, ' ').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
            roomSelect.appendChild(opt);
        });

        if (Array.from(roomSelect.options).some(o => o.value === currentVal)) {
            roomSelect.value = currentVal;
        }
        roomWrap.style.display = 'block';
    }

    /* ══════════════════════════════════════
       PUBLIC HUB API
    ══════════════════════════════════════ */
    window.cosyPractice = {
        get selectedLang() { return selectedLang; },
        get selectedCat() { return selectedCat; },

        selectLang,
        selectPracticeLang: selectLang,
        selectCat,
        updateThemes,
        updateSubThemes,

        async startPractice() {
            const level = document.getElementById('level-filter')?.value || 'all';
            const theme = document.getElementById('theme-filter')?.value || 'all';
            const subTheme = document.getElementById('subtheme-filter')?.value || '';
            const errorMsg = document.getElementById('setup-error-msg');
            const startBtn = (window.event && window.event.target) || document.querySelector('button[onclick*="startPractice"]');

            if (errorMsg) {
                errorMsg.style.display = 'none';
                errorMsg.setAttribute('hidden', '');
                errorMsg.classList.add('error-banner-hidden');
            }

            if (selectedCat === 'concept-check' || selectedCat === 'concept_check') {
                const themeVal = theme !== 'all' ? theme : 'to-be';
                window.location.href = `types/concept-check/index.html?lang=${selectedLang}&unit=${themeVal}`;
                return;
            }

            if (startBtn) {
                startBtn.disabled = true;
                startBtn.textContent = (window.t && window.t('ui.loading')) || 'Loading... ⏳';
            }

            try {
                if (window.ensureDataLoaded) {
                    await window.ensureDataLoaded(selectedLang, level, selectedCat, theme, subTheme);
                }
            } catch (err) {
                console.warn('[Practice Hub] Error preloading data:', err);
            } finally {
                if (startBtn) {
                    startBtn.disabled = false;
                    startBtn.textContent = (window.t && window.t('ui.start_practice')) || 'Start Practice 🚀';
                }
            }

            if (window.beginSession) {
                window.beginSession(selectedLang, selectedCat, level, theme, false, null, subTheme);
            }
        },

        /**
         * Direct URL Query Parameter Launcher & Quick Start.
         *
         * Supported URL query parameters:
         *   - lang: Language code (e.g. 'en', 'fr', 'it', 'ru', 'el', 'es', 'de', 'pt', 'hy', 'ka', 'tt', 'ba', 'br')
         *   - cat: Category ('Vocabulary', 'Grammar', 'Speaking', 'Pronunciation' or 'vocab', 'grammar', etc.)
         *   - level: Level ID ('starter', 'elementary', 'intermediate', 'upper_intermediate', 'advanced', 'proficiency', 'all') or short code ('A1'-'C2')
         *   - theme: Theme or COSYdictionary vocabulary category (e.g. 'all', 'work', 'work/professions_jobs',
         *     'actions', 'to_be', 'prepositions_place')
         *   - subtheme (optional): Sub-theme identifier (e.g. 'professions_jobs', 'pets')
         *
         * Example URL:
         *   practice/index.html?lang=en&cat=Grammar&level=starter&theme=to_be
         *
         * @param {string} lang - Language code
         * @param {string} cat - Category name
         * @param {string} level - Level code or ID
         * @param {string} theme - Theme name
         * @param {string} [subTheme] - Optional sub-theme name
         */
        quickStart: async (lang, cat, level, theme, subTheme) => {
            if (window.cosyLoadVocabConfusionPairs) await window.cosyLoadVocabConfusionPairs();
            const l = (lang || 'en').toLowerCase();
            const lp = document.querySelector(`.lang-pill[data-value="${l}"]`);
            if (lp) selectLang(lp);
            else selectLang(l);

            if (cat && (cat.toLowerCase().includes('concept') || cat.toLowerCase().includes('ccq'))) {
                if (l !== 'en') {
                    const msg = (window.t && window.t('ui.concept_check_english_only'))
                        || 'Concept Check is available in English only.';
                    if (window.COSY && window.COSY.showToast) window.COSY.showToast(msg, true);
                    else alert(msg);
                    return;
                }
                const unit = theme && theme !== 'all' ? theme : 'to-be';
                window.location.href = `types/concept-check/index.html?lang=${l}&unit=${encodeURIComponent(unit)}`;
                return;
            }

            if (cat) {
                const cp = Array.from(document.querySelectorAll('.cat-pill')).find(p =>
                    p.dataset.value?.toLowerCase() === cat.toLowerCase() ||
                    p.textContent.toLowerCase().includes(cat.toLowerCase())
                );
                if (cp) selectCat(cp);
            }

            const levelSelect = document.getElementById('level-filter');
            if (levelSelect && level) {
                const normLvl = window.getLevelCode ? window.getLevelCode(level, 'id') : level;
                levelSelect.value = normLvl;
                updateThemes();
            }

            const themeSelect = document.getElementById('theme-filter');
            if (themeSelect && theme) {
                const combined = (subTheme && theme !== 'all' && !String(theme).includes('/'))
                    ? `${theme}/${subTheme}`
                    : theme;
                themeSelect.value = Array.from(themeSelect.options).some(opt => opt.value === combined) ? combined : theme;
                updateSubThemes();
            }

            const subSelect = document.getElementById('subtheme-filter');
            if (subSelect && subTheme) {
                subSelect.value = subTheme;
            }

            const targetLevel = level || 'all';
            const targetTheme = theme || 'all';
            const targetSubTheme = subTheme || '';

            if (window.ensureDataLoaded) await window.ensureDataLoaded(lang, targetLevel, cat, targetTheme, targetSubTheme);
            if (window.beginSession) window.beginSession(lang, selectedCat, targetLevel, targetTheme, false, null, targetSubTheme);
        },

        startMistakeReview() {
            const engine = window.cosyPracticeEngine;
            if (!engine || !engine.state.mistakes || engine.state.mistakes.length === 0) {
                const msg = (window.t && window.t('ui.no_mistakes_review'))
                    || "No mistakes saved yet: well done! Practice new themes to test your skills. 🌟";
                if (window.COSY && window.COSY.showToast) window.COSY.showToast(msg, false);
                else alert(msg);
                return;
            }
            const qs = engine.state.mistakes.map(m => ({
                type: 'type',
                q: `Review: "${m.definitions?.[0]?.text || m.definition || m.subtext || m.word}"`,
                item: m,
                ans: m.word,
                ruleHint: m.usage_hint || m.collocation || (m.preposition ? `Preposition: ${m.word} ${m.preposition}` : null)
            }));

            window.beginSession('multi', 'Remediation', 'mixed', 'all', false, qs.slice(0, 10));
        },

        // Session Navigation delegate to core engine
        nextQ: () => {
            if (window.nextQuestion) window.nextQuestion();
        },

        showSummary: () => {
            if (window.showSummary) window.showSummary();
        },

        endSession: () => {
            if (window.exitPractice) window.exitPractice();
        },

        checkMC: (i) => window.checkMC && window.checkMC(i),
        checkTF: (val) => window.checkTF && window.checkTF(val),
        checkType: () => window.checkType && window.checkType(),
        assembleWord: (btn) => window.assembleWord && window.assembleWord(btn),
        clearScramble: () => window.clearScramble && window.clearScramble(),
        checkScramble: () => window.checkScramble && window.checkScramble(),
        showHint: () => window.showHint && window.showHint()
    };

    function setStartAvailability(available) {
        document.querySelectorAll('.btn-start').forEach(function(button) {
            button.disabled = !available;
            button.setAttribute('aria-disabled', String(!available));
        });
    }

    function renderThemeProgressTrackers() {
        const listEl = document.getElementById('progress-trackers-list');
        if (!listEl) return;
        setStartAvailability(true);

        // Pull stored mastery map or initialize empty
        let mastery = {};
        try {
            mastery = JSON.parse(localStorage.getItem('cosy_theme_mastery') || '{}');
        } catch (e) {
            mastery = {};
        }

        const levelSelect = document.getElementById('level-filter');
        const lvlVal = (levelSelect ? levelSelect.value : 'all').toLowerCase().trim();
        const normLvl = (lvlVal === 'starter' || lvlVal.includes('a1')) ? 'a1' :
                        (lvlVal === 'elementary' || lvlVal.includes('a2')) ? 'a2' :
                        (lvlVal === 'intermediate' || lvlVal.includes('b1')) ? 'b1' :
                        (lvlVal === 'upper_intermediate' || lvlVal.includes('b2')) ? 'b2' :
                        (lvlVal === 'advanced' || lvlVal.includes('c1')) ? 'c1' :
                        (lvlVal === 'proficiency' || lvlVal.includes('c2')) ? 'c2' : 'all';

        let categoryItems = [];

        if (selectedCat === 'grammar') {
            const grammarPairs = selectedLang === 'fr' ? (window.COSY_FRENCH_GRAMMAR_CONFUSION_PAIRS || {})
                : selectedLang === 'en' ? (window.COSY_GRAMMAR_CONFUSION_PAIRS || {})
                : null;
            if (grammarPairs) {
                if (normLvl !== 'all' && grammarPairs[normLvl]) {
                    categoryItems = grammarPairs[normLvl];
                } else {
                    Object.values(grammarPairs).forEach(arr => categoryItems.push(...arr));
                }
            } else {
                const themes = window.cosyGetGrammarThemes ? window.cosyGetGrammarThemes(selectedLang) : [];
                if (!themes.length) {
                    const message = (window.t && window.t('grammar_unavailable'))
                        || 'Grammar practice is not available for this language yet. Try Vocabulary, Speaking or today’s challenge.';
                    listEl.innerHTML = `<p class="empty-state" role="status">${message}</p>`;
                    setStartAvailability(false);
                    return;
                }
                listEl.innerHTML = themes.map(theme => {
                    const progress = mastery[theme] || 0;
                    const progressColor = progress < 30 ? 'var(--coral)' : progress < 70 ? 'var(--gold)' : 'var(--teal)';
                    return `
                        <div class="progress-tracker-row" style="cursor: pointer;" onclick="window.cosyPractice.quickStart('${selectedLang}', '${selectedCat}', '${normLvl}', '${theme}')">
                            <div class="progress-tracker-info">
                                <span class="tracker-theme-name">${themeLabel(theme)}</span>
                                <span class="tracker-theme-val" style="color: ${progressColor}">${progress}%</span>
                            </div>
                            <div class="tracker-progress-bg">
                                <div class="tracker-progress-bar" style="width: ${progress}%; background: ${progressColor};"></div>
                            </div>
                        </div>
                    `;
                }).join('');
                return;
            }
        }

        if (categoryItems.length > 0) {
            const groupsMap = {};
            categoryItems.forEach(item => {
                const grp = item.group || item.label || 'General';
                if (!groupsMap[grp]) groupsMap[grp] = [];
                groupsMap[grp].push(item);
            });

            listEl.innerHTML = Object.keys(groupsMap).map(groupName => {
                const pairsInGroup = groupsMap[groupName];
                const firstPair = pairsInGroup[0];
                const progress = mastery[firstPair.id] || 0;

                let progressColor = 'var(--teal)';
                if (progress < 30) progressColor = 'var(--coral)';
                else if (progress < 70) progressColor = 'var(--gold)';

                return `
                    <div class="progress-tracker-row" style="cursor: pointer;" onclick="window.cosyPractice.quickStart('${selectedLang}', '${selectedCat}', '${normLvl}', '${firstPair.id}')">
                        <div class="progress-tracker-info">
                            <span class="tracker-theme-name"><strong>${groupName}</strong>: ${pairsInGroup.map(p => p.label).slice(0, 3).join(', ')}${pairsInGroup.length > 3 ? '...' : ''}</span>
                            <span class="tracker-theme-val" style="color: ${progressColor}">${progress}%</span>
                        </div>
                        <div class="tracker-progress-bg">
                            <div class="tracker-progress-bar" style="width: ${progress}%; background: ${progressColor};"></div>
                        </div>
                    </div>
                `;
            }).join('');
            return;
        }

        const themeSource = (window.COSY_THEMES_SCHEMA && window.COSY_THEMES_SCHEMA.themes)
            || window.COSY_THEME_TREE || {};
        const themes = Object.keys(themeSource).length ? Object.keys(themeSource) : [
            'Psychology_&_Mind', 'Society_&_Politics', 'Influences_&_Biases',
            'Habits_&_Addiction', 'Food,_Drink_&_Health', 'Science_&_Technology',
            'Philosophy_&_Ethics', 'Art,_Culture_&_Entertainment',
            'Work,_Career_&_Education', 'Travel_&_Nature'
        ];

        listEl.innerHTML = themes.map(theme => {
            const progress = mastery[theme] || 0;
            const displayName = (window.t && window.t('theme_' + theme)) || theme.replace(/_/g, ' ');

            let progressColor = 'var(--teal)';
            if (progress < 30) progressColor = 'var(--coral)';
            else if (progress < 70) progressColor = 'var(--gold)';

            return `
                <div class="progress-tracker-row">
                    <div class="progress-tracker-info">
                        <span class="tracker-theme-name">${displayName}</span>
                        <span class="tracker-theme-val" style="color: ${progressColor}">${progress}%</span>
                    </div>
                    <div class="tracker-progress-bg">
                        <div class="tracker-progress-bar" style="width: ${progress}%; background: ${progressColor};"></div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function refreshMoreLangAria() {
        const select = document.getElementById('more-lang-select');
        if (select) select.setAttribute('aria-label', (window.t && window.t('ui.more_languages_aria')) || 'More languages (coming soon)');
    }

    function initSetupUI() {
        ['cosyI18nReady', 'cosyLanguageChanged'].forEach(ev => document.addEventListener(ev, () => {
            try { updateThemes(); } catch (e) { /* setup not ready */ }
            try { renderThemeProgressTrackers(); } catch (e) { /* setup not ready */ }
            refreshMoreLangAria();
        }));
        // Render progress trackers
        renderThemeProgressTrackers();

        // Populate Languages with persistence (main languages visible, others in menu)
        const urlParams = new URLSearchParams(location.search);
        const requestedLang = (urlParams.get('lang') || '').toLowerCase();
        const requestedCat = (urlParams.get('cat') || '').toLowerCase();
        const allLanguages = (window.COSY_LANGUAGES || []).concat(window.COSY_UPCOMING_LANGUAGES || []);
        let storedLang = requestedLang || localStorage.getItem('cosy_practice_last_lang') || 'en';
        if (!allLanguages.some(l => l.code === storedLang)) storedLang = 'en';
        selectedLang = storedLang;
        if (['vocabulary', 'grammar', 'speaking'].includes(requestedCat)) selectedCat = requestedCat;

        const langContainer = document.getElementById('lang-pills');
        if (langContainer && window.COSY_LANGUAGES) {
            const activeLangs = window.COSY_ACTIVE_LANGUAGES || window.COSY_LANGUAGES.filter(l => l.status === 'active');
            const comingSoonLangs = window.COSY_COMING_SOON_LANGUAGES || window.COSY_LANGUAGES.filter(l => l.status !== 'active');

            const isSelectedInMore = comingSoonLangs.some(l => l.code === selectedLang);

            let html = activeLangs.map(l =>
                `<div class="lang-pill ${l.code === selectedLang ? 'active' : ''}" data-value="${l.code}">${l.badge || l.icon || l.flag || ''} ${l.native}</div>`
            ).join('');

            if (comingSoonLangs.length) {
            html += `
                <div class="lang-more-wrap ${isSelectedInMore ? 'active' : ''}">
                    <select id="more-lang-select" class="lang-more-select" aria-label="${(window.t && window.t('ui.more_languages_aria')) || 'More languages (coming soon)'}">
                        <option value="" disabled ${!isSelectedInMore ? 'selected' : ''}>🌐 Other Languages...</option>
                        ${comingSoonLangs.map(l => {
                            const flagText = l.badge || l.icon || (l.flag && !l.flag.startsWith('<') ? l.flag : l.code.toUpperCase());
                            return `<option value="${l.code}" ${l.code === selectedLang ? 'selected' : ''}>${flagText} ${l.native}</option>`;
                        }).join('')}
                    </select>
                </div>
            `;
            }

            langContainer.innerHTML = html;

            langContainer.querySelectorAll('.lang-pill').forEach(p => {
                p.onclick = () => selectLang(p);
            });

            const moreSelect = document.getElementById('more-lang-select');
            refreshMoreLangAria();
            if (moreSelect) {
                moreSelect.onchange = (e) => {
                    const val = e.target.value;
                    if (val) {
                        selectLang(val);
                    }
                };
            }
        }

        // Populate Levels with persistence
        const storedLevel = localStorage.getItem('cosy_practice_last_level') || 'all';
        const levelSelect = document.getElementById('level-filter');
        if (levelSelect && window.COSY_LEVELS) {
            window.COSY_LEVELS.forEach(l => {
                const opt = document.createElement('option');
                opt.value = l.id;
                opt.textContent = l.name;
                opt.setAttribute('data-translate-key', l.id);
                if (l.id === storedLevel) {
                    opt.selected = true;
                }
                levelSelect.appendChild(opt);
            });

            levelSelect.addEventListener('change', (e) => {
                localStorage.setItem('cosy_practice_last_level', e.target.value);
                updateHandoffLinks();
            });
        }

        document.querySelectorAll('.cat-pill').forEach(p => p.addEventListener('click', () => selectCat(p)));
        updateThemes();
        updateHandoffLinks();
        if (requestedCat) {
            const catPill = Array.from(document.querySelectorAll('.cat-pill')).find(
                p => String(p.dataset.value || '').toLowerCase() === requestedCat
            );
            if (catPill) selectCat(catPill);
        }
    }

    // Expose progress rendering globally
    window.cosyRenderThemeProgressTrackers = renderThemeProgressTrackers;

    function isValidTheme(t) {
        if (!t || t === 'all') return true;
        const lower = t.toLowerCase().trim();
        if (String(t).startsWith('pair:')) {
            const id = String(t).slice(5);
            const pairs = Object.values(window.COSY_VOCAB_CONFUSION_PAIRS || {}).flat();
            if (pairs.some(p => p.id === id && p.covered !== false)) return true;
        }
        const normHyphen = lower.replace(/_/g, '-');
        const normUnderscore = lower.replace(/-/g, '_');
        if (lower === 'uncategorized' || lower === 'uncategorised') return true;
        if (lower === 'to_be' || lower === 'to-be') return true;
        if (window.COSY_GREEK_B1_LESSON_SETS && window.COSY_GREEK_B1_LESSON_SETS[t]) return true;

        if (window.COSY_GRAMMAR_CONFUSION_PAIRS) {
            const allPairs = Object.values(window.COSY_GRAMMAR_CONFUSION_PAIRS).flat().map(p => p.id.toLowerCase());
            if (allPairs.includes(lower) || allPairs.includes(normHyphen) || allPairs.includes(normUnderscore)) return true;
        }

        if (window.COSY_FRENCH_GRAMMAR_CONFUSION_PAIRS) {
            const allPairs = Object.values(window.COSY_FRENCH_GRAMMAR_CONFUSION_PAIRS).flat().map(p => p.id.toLowerCase());
            if (allPairs.includes(lower) || allPairs.includes(normHyphen) || allPairs.includes(normUnderscore)) return true;
        }

        if (window.cosyGetGrammarThemes) {
            const langThemes = window.cosyGetGrammarThemes(selectedLang).map(t => t.toLowerCase());
            if (langThemes.includes(lower) || langThemes.includes(normHyphen) || langThemes.includes(normUnderscore)) return true;
        }

        if (window.COSY_GRAMMAR_TOPICS) {
            const allGrammarSlugs = Object.values(window.COSY_GRAMMAR_TOPICS).flat().map(s => s.toLowerCase());
            if (allGrammarSlugs.includes(lower) || allGrammarSlugs.includes(normHyphen) || allGrammarSlugs.includes(normUnderscore)) return true;
        }

        if (window.COSY_THEMES_SCHEMA && window.COSY_THEMES_SCHEMA.themes) {
            const schemaThemes = window.COSY_THEMES_SCHEMA.themes;
            const [parent, child] = lower.split('/');
            if (child) {
                const match = Object.keys(schemaThemes).find(k => k.toLowerCase() === parent || k.toLowerCase() === parent.replace(/-/g, '_'));
                if (match && (schemaThemes[match] || []).some(st => st.toLowerCase() === child || st.toLowerCase() === child.replace(/-/g, '_'))) return true;
            }
            if (schemaThemes[lower] || schemaThemes[normUnderscore]) return true;
            if (Object.keys(schemaThemes).some(k => k.toLowerCase() === lower || k.toLowerCase() === normUnderscore)) return true;
            const allSubthemes = Object.values(schemaThemes).flat().map(s => s.toLowerCase());
            if (allSubthemes.includes(lower) || allSubthemes.includes(normUnderscore)) return true;
        }

        if (window.COSY_THEME_TREE) {
            if (window.COSY_THEME_TREE[lower] || window.COSY_THEME_TREE[normUnderscore]) return true;
            if (Object.keys(window.COSY_THEME_TREE).some(k => k.toLowerCase() === lower || k.toLowerCase() === normUnderscore)) return true;
            const allSubthemes = Object.values(window.COSY_THEME_TREE).flat().map(s => s.toLowerCase());
            if (allSubthemes.includes(lower) || allSubthemes.includes(normUnderscore)) return true;
        }

        const themeSelect = document.getElementById('theme-filter');
        if (themeSelect && Array.from(themeSelect.options).some(opt => opt.value.toLowerCase() === lower || opt.value.toLowerCase() === normHyphen || opt.value.toLowerCase() === normUnderscore)) return true;

        const subSelect = document.getElementById('subtheme-filter');
        if (subSelect && Array.from(subSelect.options).some(opt => opt.value.toLowerCase() === lower || opt.value.toLowerCase() === normHyphen || opt.value.toLowerCase() === normUnderscore)) return true;

        const knownThemes = [
            'food', 'greetings', 'numbers', 'home', 'family', 'daily_life', 'phrases_idioms',
            'arts & culture', 'arts_culture', 'speaking', 'pronunciation', 'general',
            'prepositions_place', 'prepositions_time', 'prepositions_direction', 'dependent_prepositions',
            'contrast_pairs', 'ed_vs_ing_adjectives', 'comparative_vs_superlative',
            'tenses_aspect', 'conditionals_moods', 'cases_declensions', 'articles_gender', 'syntax_word_order'
        ];
        if (knownThemes.includes(lower) || knownThemes.includes(normUnderscore)) return true;

        return false;
    }

    function splitCategoryParam(value) {
        const raw = String(value || '').trim();
        if (!raw || raw === 'all') return { theme: 'all', subtheme: '' };

        const schema = window.COSY_THEMES_SCHEMA && window.COSY_THEMES_SCHEMA.themes;
        const norm = raw.replace(/-/g, '_');
        const parts = norm.split('/');

        if (norm === 'uncategorized' || norm === 'uncategorised') {
            return { theme: 'uncategorized', subtheme: '' };
        }

        if (schema) {
            const findKey = (value) => Object.keys(schema).find(k => k.toLowerCase() === value.toLowerCase());
            const findSub = (parent, value) => (schema[parent] || []).find(s => s.toLowerCase() === value.toLowerCase());

            if (parts.length > 1) {
                const parent = findKey(parts[0]);
                const sub = parent && findSub(parent, parts[1]);
                if (parent && sub) return { theme: parent, subtheme: sub };
            } else {
                const parent = findKey(norm);
                if (parent) return { theme: parent, subtheme: '' };
                for (const key of Object.keys(schema)) {
                    const sub = findSub(key, norm);
                    if (sub) return { theme: key, subtheme: sub };
                }
            }
        }

        return { theme: parts[0] || 'all', subtheme: parts[1] || '' };
    }

    function handleUrlParams() {
        const params = new URLSearchParams(window.location.search);
        const langParam = params.get('lang');
        const catParam = params.get('cat');
        const levelParam = params.get('level');
        const themeParam = params.get('theme');
        const subthemeParam = params.get('subtheme') || params.get('subTheme') || params.get('sub_theme');

        // Preserve current default behavior when no query params are present
        if (!langParam && !catParam && !levelParam && !themeParam && !subthemeParam) {
            const levelSel = document.getElementById('level-filter');
            if (levelSel) {
                const storedLevel = localStorage.getItem('cosy_practice_last_level') || 'all';
                levelSel.value = storedLevel;
                updateThemes();
            }
            return;
        }

        let isValid = true;

        if (langParam) {
            const normLang = langParam.toLowerCase().trim();
            const validLang = window.COSY_LANGUAGES && window.COSY_LANGUAGES.some(l =>
                l.code === normLang || l.name.toLowerCase() === normLang || l.native.toLowerCase() === normLang
            );
            if (!validLang) {
                console.warn('[Practice Hub] Unknown lang URL parameter:', langParam);
                isValid = false;
            }
        }

        if (catParam) {
            const normCat = catParam.toLowerCase().trim();
            const validCats = ['vocab', 'vocabulary', 'grammar', 'speaking', 'pronunciation', 'concept-check', 'concept_check', 'ccq'];
            if (!validCats.includes(normCat)) {
                console.warn('[Practice Hub] Unknown cat URL parameter:', catParam);
                isValid = false;
            }
        }

        if (levelParam) {
            const normLvl = levelParam.toLowerCase().trim();
            const validLevels = ['all', 'starter', 'elementary', 'intermediate', 'upper_intermediate', 'advanced', 'proficiency', 'a1', 'a2', 'b1', 'b2', 'c1', 'c2'];
            if (!validLevels.includes(normLvl) && (!window.COSY_LEVELS || !window.COSY_LEVELS.some(l => l.id === normLvl || l.short.toLowerCase() === normLvl))) {
                console.warn('[Practice Hub] Unknown level URL parameter:', levelParam);
                isValid = false;
            }
        }

        if (themeParam) {
            if (!isValidTheme(themeParam)) {
                console.warn('[Practice Hub] Unknown theme URL parameter:', themeParam);
                isValid = false;
            }
        }

        if (subthemeParam) {
            if (!isValidTheme(subthemeParam)) {
                console.warn('[Practice Hub] Unknown subtheme URL parameter:', subthemeParam);
                isValid = false;
            }
        }

        if (!isValid) {
            // Fall back gracefully to normal Practice Hub landing screen
            const levelSel = document.getElementById('level-filter');
            if (levelSel) {
                const storedLevel = localStorage.getItem('cosy_practice_last_level') || 'all';
                levelSel.value = storedLevel;
                updateThemes();
            }
            return;
        }

        // Direct auto-launch direct practice session if params present and valid
        const lang = langParam ? (window.getLangCode ? window.getLangCode(langParam) : langParam) : selectedLang;
        const cat = catParam || selectedCat;
        const level = levelParam ? (window.getLevelCode ? window.getLevelCode(levelParam, 'id') : levelParam) : 'all';

        const isVocabCat = /^(vocab|vocabulary)$/i.test(cat || '');
        const isGrammarCat = /^grammar$/i.test(cat || '');
        let theme = themeParam || 'all';
        let subtheme = subthemeParam || '';

        if (isVocabCat) {
            const resolvedTheme = splitCategoryParam(theme);
            theme = resolvedTheme.theme;
            subtheme = resolvedTheme.subtheme;
            if (subthemeParam) {
                const resolvedSub = splitCategoryParam(subthemeParam);
                if (resolvedSub.subtheme) {
                    theme = resolvedSub.theme;
                    subtheme = resolvedSub.subtheme;
                } else if (resolvedSub.theme !== 'all') {
                    subtheme = resolvedSub.theme;
                }
            }
        } else if (isGrammarCat && theme !== 'all') {
            let match = null;
            if (lang === 'el' && window.COSY_GREEK_B1_LESSON_SETS && window.COSY_GREEK_B1_LESSON_SETS[theme]) {
                match = { id: theme };
            } else {
                const bank = (lang === 'fr') ? window.COSY_FRENCH_GRAMMAR_CONFUSION_PAIRS
                    : (lang === 'en') ? window.COSY_GRAMMAR_CONFUSION_PAIRS
                    : null;
                const norm = v => String(v || '').toLowerCase().replace(/-/g, '_');
                const wanted = norm(theme);
                match = Object.values(bank || {}).flat().find(p => norm(p.id) === wanted || norm(p.label) === wanted);
            }
            // Keep a static theme from this language; otherwise a theme from another bank would empty the session.
            const staticThemes = window.cosyGetGrammarThemes ? window.cosyGetGrammarThemes(lang) : [];
            theme = match ? match.id : (staticThemes.indexOf(theme) >= 0 ? theme : 'all');
            subtheme = '';
        }

        window.cosyPractice.quickStart(lang, cat, level, theme, subtheme);
    }

    async function loadCosydictionaryThemes() {
        const sources = [
            'data/schemas/themes.json',
            'https://raw.githubusercontent.com/cosylanguages/COSYdictionary/d7f14f823cc664cdf9986fa85c15e1c07d9c99ac/schemas/themes.json'
        ];
        for (const source of sources) {
            try {
                const res = await fetch(source);
                if (!res.ok) continue;
                window.COSY_THEMES_SCHEMA = await res.json();
                categoryCountsCache.clear();
                lastCategoryCounts = null;
                updateThemes();
                return;
            } catch (e) {
                console.warn(`[Practice Hub] Failed to load themes from ${source}:`, e);
            }
        }
    }

    document.addEventListener('DOMContentLoaded', async () => {
        initSetupUI();
        await Promise.all([
            loadCosydictionaryThemes(),
            window.cosyLoadVocabConfusionPairs ? window.cosyLoadVocabConfusionPairs() : Promise.resolve(null)
        ]);
        updateThemes();
        handleUrlParams();
    });
})();
