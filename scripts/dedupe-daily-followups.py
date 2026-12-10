#!/usr/bin/env python3
"""Remove duplicate daily follow-up sets.

Two cards may share the same three questions after the generic bank was applied.
This script keeps the first set it sees and rewrites later duplicates from the
language's generic bank. The bank is deliberately used instead of borrowing
questions from another card, because a question about directions does not belong
under a complaint letter.

Run: python3 scripts/dedupe-daily-followups.py
Check only: python3 scripts/dedupe-daily-followups.py --check
"""
import hashlib
import itertools
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DAILY = ROOT / "data" / "daily"
LANGS = sorted(p.name for p in DAILY.iterdir() if (p / "writing.json").exists())
BANK = json.loads((DAILY / "_question-bank.json").read_text(encoding="utf-8"))


def tier_for(level):
    value = str(level or "").lower()
    if value in {"a1", "a2"}:
        return "beginner"
    if value in {"c1", "c2"}:
        return "advanced"
    return "intermediate"


SPEAKING_CATEGORY = {
    "role-play": "interaction", "interview": "interaction", "plan": "interaction",
    "problem-solving": "interaction", "discuss": "opinion", "analyse": "opinion",
    "compare": "opinion", "describe": "describe", "identify": "describe",
    "brainstorm": "describe", "narrate": "describe", "present": "describe",
}


def pool_for(lang, kind, tier, card):
    bank = BANK.get(lang, {})
    if kind == "writing":
        return bank.get("writing", {}).get(tier, [])
    category = SPEAKING_CATEGORY.get(str(card.get("activity") or "").lower())
    if not category:
        return [q for value in bank.get("speaking", {}).values() for q in value.get(tier, [])]
    secondary = "describe" if category == "opinion" else "opinion"
    return [
        q
        for key in (category, secondary)
        for q in bank.get("speaking", {}).get(key, {}).get(tier, [])
    ]


def norm(text):
    return " ".join(str(text).split()).casefold()


def set_key(questions):
    return tuple(sorted(norm(q) for q in questions))


def ordered(pool, seed):
    return sorted(pool, key=lambda q: hashlib.sha1(f"{seed}|{q}".encode("utf-8")).hexdigest())


def replacement(card, pools, seen):
    original = list(card.get("follow_ups") or [])
    if len(original) != 3:
        return None
    have = {norm(q) for q in original}
    pool = []
    for candidate_pool in pools:
        for question in ordered(candidate_pool, card["id"]):
            if norm(question) not in have and question not in pool:
                pool.append(question)
    if not pool:
        return None

    # Keep as much of the hand-written trio as possible: replace one question,
    # then two, and only fall back to a fresh trio when nothing else is unique.
    for count in (1, 2, 3):
        for positions in itertools.combinations(range(3), count):
            candidates = [q for q in pool if q not in original]
            for combo in itertools.permutations(candidates, count):
                next_questions = list(original)
                for position, question in zip(positions, combo):
                    next_questions[position] = question
                if set_key(next_questions) not in seen:
                    return next_questions
    return None


def process(path, lang, kind, write):
    data = json.loads(path.read_text(encoding="utf-8"))
    seen = set()
    changed = 0
    for card in data:
        questions = card.get("follow_ups")
        if not card.get("curated") or not isinstance(questions, list) or not questions:
            continue
        key = set_key(questions)
        if key not in seen:
            seen.add(key)
            continue

        tier = tier_for(card.get("level"))
        pool = pool_for(lang, kind, tier, card)
        next_questions = replacement(card, [pool], seen)
        if not next_questions:
            continue
        card["follow_ups"] = next_questions
        seen.add(set_key(next_questions))
        changed += 1

    if changed and write:
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return changed


def main():
    check = "--check" in sys.argv
    total = 0
    for lang in LANGS:
        for kind in ("speaking", "writing"):
            changed = process(DAILY / lang / f"{kind}.json", lang, kind, write=not check)
            if changed:
                print(f"{lang}/{kind}: {changed} duplicate card(s) rewritten")
                total += changed
    if not total:
        print("No duplicate daily follow-up sets found.")
    elif check:
        print(f"{total} duplicate card(s) need rewriting.")
        raise SystemExit(1)
    else:
        print(f"total cards rewritten: {total}")


if __name__ == "__main__":
    main()
