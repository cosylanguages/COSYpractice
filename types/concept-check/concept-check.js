/**
 * practice/types/concept-check/concept-check.js
 *
 * Interactive Concept Checking Questions (CCQs).
 * Loads a lesson-stage unit (https://raw.githubusercontent.com/cosylanguages/COSYplatform/72e2ca02a0753527a95fe26014e68b9bd80555d7/reference/grammar/{lang}/lessons/{unit}.json,
 * schema/lesson-stage.schema.json) and renders its `meaningCheck` CCQs as
 * yes/no or short-factual checks with immediate feedback.
 *
 * URL params:
 *   ?lang=en&unit=to-be   -> https://raw.githubusercontent.com/cosylanguages/COSYplatform/72e2ca02a0753527a95fe26014e68b9bd80555d7/reference/grammar/en/lessons/to-be.json
 *
 * A meaningCheck item may be:
 *   - an inline CCQ object {targetItem, language, ccq, answer, distractor?}
 *   - a string referencing a standalone CCQ file -> COSYmanuals data/grammar/reference/{lang}/ccq/{ref}.json,
 *     exported from the private COSYmanuals repo by scripts/export_practice_data.py)
 */
(function () {
    'use strict';

    var REFERENCE_BASE = 'https://cosylanguages.github.io/COSYmanuals/data/grammar/reference/';
    var params = new URLSearchParams(window.location.search);
    var lang = params.get('lang') || 'en';
    var unit = params.get('unit') || 'to-be';
    if (unit === 'all') unit = 'to-be';

    var deck = document.getElementById('ccq-deck');
    var leadIn = document.getElementById('ccq-lead-in');
    var leadInText = document.getElementById('ccq-lead-in-text');
    var unitLabel = document.getElementById('ccq-unit-label');
    var scoreEl = document.getElementById('ccq-score');
    var errorEl = document.getElementById('ccq-error');
    var restartBtn = document.getElementById('ccq-restart');

    var score = 0;
    var total = 0;
    var lastUnitData = null;

    function tr(key, fallback) {
        return (window.t && window.t(key)) || fallback;
    }

    function fmt(key, fallback, vars) {
        var out = tr(key, fallback);
        Object.keys(vars || {}).forEach(function (name) {
            out = out.replace(new RegExp('\\{' + name + '\\}', 'g'), vars[name]);
        });
        return out;
    }

    function fail(msg) {
        if (msg) console.error('[CCQ]', msg);
        var display = tr('ccq_error_connection', 'Could not load lesson data. Please check your connection and try again.');
        if (errorEl) {
            errorEl.textContent = display;
            errorEl.hidden = false;
        }
        if (unitLabel) unitLabel.textContent = tr('ccq_error_lesson', 'Could not load lesson');
        if (deck) {
            deck.innerHTML = '<div class="ccq-error-card" style="padding:1.5rem; text-align:center; background:rgba(196,82,42,0.08); border:1px solid rgba(196,82,42,0.3); border-radius:12px; margin-top:1rem;">' +
                '<p style="margin:0 0 1rem 0; color:var(--ccq-bad-line,#c4522a); font-weight:600;">' + tr('ccq_error_unavailable', '⚠️ Concept Check Unavailable') + '</p>' +
                '<p style="font-size:0.9rem; margin-bottom:1rem;">' + tr('ccq_error_retrieve', 'Unable to retrieve lesson questions.') + '</p>' +
                '<button type="button" onclick="location.reload()" class="ccq-btn" style="cursor:pointer; padding:8px 16px;">' + tr('ccq_error_retry', 'Retry Loading') + ' 🔄</button>' +
                '</div>';
        }
    }

    function isYesNo(answer) {
        var a = String(answer).trim().toLowerCase();
        return a === 'yes' || a === 'no';
    }

    function norm(s) {
        return String(s == null ? '' : s).trim().toLowerCase();
    }

    // Resolve a meaningCheck entry to a CCQ object (fetch standalone files).
    function resolveCcqs(meaningCheck) {
        if (!Array.isArray(meaningCheck)) return [];
        return Promise.all(meaningCheck.map(function (mc) {
            if (typeof mc === 'string') {
                // standalone reference: COSYmanuals data/grammar/reference/{lang}/ccq/{ref}.json
                var url = REFERENCE_BASE + lang + '/ccq/' + mc + '.json';
                return fetch(url).then(function (r) {
                    if (!r.ok) throw new Error('CCQ not found: ' + url);
                    return r.json();
                }).catch(function () {
                    return { targetItem: mc, language: lang, ccq: '(missing CCQ: ' + mc + ')', answer: '' };
                });
            }
            return Promise.resolve(mc);
        }));
    }

    function renderCard(ccq, index) {
        var card = document.createElement('div');
        card.className = 'ccq-card';
        card.setAttribute('data-index', index);

        var targetText = ccq.targetItem || ccq.targetStructure || '—';
        var questionText = ccq.ccq || ccq.question || ccq.targetItem || '';
        var answerText = ccq.answer || (Array.isArray(ccq.options) && ccq.correctOptionIndex != null ? ccq.options[ccq.correctOptionIndex] : '');

        var target = document.createElement('div');
        target.className = 'ccq-target';
        target.textContent = fmt('ccq_target', 'Target: {target}', { target: targetText });
        card.appendChild(target);

        var q = document.createElement('p');
        q.className = 'ccq-question';
        q.textContent = (index + 1) + '. ' + questionText;
        card.appendChild(q);

        var actions = document.createElement('div');
        actions.className = 'ccq-actions';

        var feedback = document.createElement('div');
        feedback.className = 'ccq-feedback';
        feedback.hidden = true;

        var answered = false;
        var answer = answerText;

        function markCorrect() {
            card.classList.add('is-correct');
            feedback.classList.add('ok');
            feedback.innerHTML = fmt('ccq_correct', '✓ Correct. <b>{answer}</b>', { answer: answer });
            score++;
            updateScore();
        }
        function markWrong(chosen) {
            card.classList.add('is-wrong');
            feedback.classList.add('no');
            feedback.innerHTML = fmt('ccq_not_quite', '✗ Not quite. Expected: <b>{answer}</b>', { answer: answer });
            updateScore();
        }

        if (isYesNo(answer)) {
            ['yes', 'no'].forEach(function (pick) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'ccq-btn';
                btn.setAttribute('data-pick', pick);
                btn.textContent = pick === 'yes' ? tr('ccq_yes', '✓ Yes') : tr('ccq_no', '✗ No');
                btn.addEventListener('click', function () {
                    if (answered) return;
                    answered = true;
                    btn.classList.add('is-chosen');
                    actions.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
                    if (norm(pick) === norm(answer)) {
                        markCorrect();
                    } else {
                        markWrong(pick);
                    }
                    feedback.hidden = false;
                });
                actions.appendChild(btn);
            });
        } else {
            // short factual answer -> text input
            var input = document.createElement('input');
            input.type = 'text';
            input.className = 'ccq-btn';
            input.setAttribute('placeholder', tr('ccq_placeholder', 'Type your answer…'));
            input.style.flex = '1';
            input.style.minWidth = '160px';
            var submit = document.createElement('button');
            submit.type = 'button';
            submit.className = 'ccq-btn';
            submit.textContent = tr('ccq_check', 'Check');
            submit.addEventListener('click', function () {
                if (answered) return;
                answered = true;
                input.disabled = true;
                submit.disabled = true;
                if (norm(input.value) === norm(answer)) {
                    markCorrect();
                } else {
                    markWrong(input.value);
                }
                feedback.hidden = false;
            });
            input.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') { e.preventDefault(); submit.click(); }
            });
            actions.appendChild(input);
            actions.appendChild(submit);
        }

        card.appendChild(actions);
        card.appendChild(feedback);
        return card;
    }

    function updateScore() {
        scoreEl.textContent = fmt('ccq_score', 'Score: {score} / {total}', { score: score, total: total });
    }

    function renderUnit(data) {
        lastUnitData = data;
        if (!data) {
            fail(tr('ccq_error_invalid', 'Invalid unit lesson data received.'));
            return;
        }
        unitLabel.textContent = fmt('ccq_unit', '{unit} — Concept Check', { unit: data.unitId || unit });
        if (data.leadIn) {
            if (typeof data.leadIn === 'object') {
                leadInText.textContent = data.leadIn.content || data.leadIn.title || '';
            } else {
                leadInText.textContent = data.leadIn;
            }
            leadIn.hidden = !leadInText.textContent;
        }
        resolveCcqs(data.meaningCheck).then(function (ccqs) {
            ccqs = ccqs.filter(Boolean);
            total = ccqs.length;
            updateScore();
            if (!ccqs.length) {
                deck.innerHTML = '<p class="ccq-error">' + tr('ccq_no_ccqs', 'No CCQs in this lesson yet.') + '</p>';
                return;
            }
            ccqs.forEach(function (ccq, i) {
                try {
                    deck.appendChild(renderCard(ccq, i));
                } catch (cardErr) {
                    console.error('[CCQ] Error rendering card:', cardErr, ccq);
                }
            });
        }).catch(function (e) {
            fail('Error rendering CCQs: ' + e.message);
        });
    }

    function load() {
        var url = 'https://raw.githubusercontent.com/cosylanguages/COSYplatform/72e2ca02a0753527a95fe26014e68b9bd80555d7/reference/grammar/' + lang + '/lessons/' + unit + '.json';
        fetch(url).then(function (r) {
            if (!r.ok) throw new Error('Lesson not found: ' + url);
            return r.json();
        }).then(renderUnit).catch(function (e) {
            fail(e.message);
        });
    }

    ['cosyI18nReady', 'cosyLanguageChanged'].forEach(function (ev) {
        document.addEventListener(ev, function () {
            if (!lastUnitData) return;
            deck.innerHTML = '';
            score = 0;
            total = 0;
            leadIn.hidden = true;
            renderUnit(lastUnitData);
        });
    });

    restartBtn.addEventListener('click', function (e) {
        e.preventDefault();
        deck.innerHTML = '';
        score = 0;
        total = 0;
        leadIn.hidden = true;
        load();
    });

    load();
})();
