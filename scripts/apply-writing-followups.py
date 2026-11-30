#!/usr/bin/env python3
"""Replace the generic writing follow-up trio with content questions.

The generic trio was added mechanically by `apply-daily-followups.js`. This
script only touches cards whose follow-ups are exactly that trio, so
hand-written follow-ups are preserved. Questions come from
`data/daily/_writing_followups_by_genre.json`, keyed by language and genre.

Run: python3 scripts/apply-writing-followups.py
"""
import hashlib
import itertools
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DAILY = ROOT / "data" / "daily"
BANK = json.loads((DAILY / "_writing_followups_by_genre.json").read_text(encoding="utf-8"))
QUESTION_BANK = json.loads((DAILY / "_question-bank.json").read_text(encoding="utf-8"))

DEFAULT_GENRE = {
    "wx1": "form",
    "wx2": "message",
    "wx3": "postcard",
    "wx4": "intro",
    "wx5": "message",
    "wx6": "description",
    "wx7": "message",
    "wx8": "story",
    "wx9": "letter",
    "wx10": "letter",
    "wx11": "description",
    "wx12": "message",
    "wgx1": "description",
    "wgx2": "message",
    "wgx3": "diary",
    "wgx4": "instructions",
    "wgx5": "story",
    "wgx6": "letter",
    "wgx7": "review",
    "wgx8": "directions",
}

DE_GENRE = {
    **DEFAULT_GENRE,
    "wx6": "message",  # message to the teacher
    "wx8": "message",  # message to the course group
    "wx11": "story",   # weekend story
}

FR_B1_GENRE = {
    "Message": "message",
    "Carte postale": "message",
    "Courriel": "letter",
    "Lettre formelle": "letter",
    "Article": "article",
    "Critique": "article",
    "Courrier des lecteurs": "article",
    "Essai": "article",
    "Tribune": "article",
}

EN_OVERRIDES = {
    "en:writing:wy0": [
        "What did you do this morning?",
        "What did you eat today?",
        "How do you feel now, and why?",
    ]
}


def pick(pool, seed, used, count=3):
    combos = list(itertools.combinations(pool, count))
    start = int(hashlib.sha1(seed.encode("utf-8")).hexdigest(), 16) % len(combos)
    ordered = combos[start:] + combos[:start]
    for combo in ordered:
        if combo not in used:
            used.add(combo)
            return list(combo)
    combo = ordered[0]
    used.add(combo)
    return list(combo)


def apply_language(lang, levels, genre_map, bank_key=None):
    path = DAILY / lang / "writing.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    generic = set(QUESTION_BANK[lang]["writing"]["beginner"])
    bank = BANK[bank_key or lang]
    used = defaultdict(set)
    changed = 0
    for card in data:
        if not card.get("curated") or card.get("level") not in levels:
            continue
        if set(card.get("follow_ups") or []) != generic:
            continue
        suffix = card["id"].split(":")[-1]
        genre = genre_map.get(suffix)
        if not genre or genre not in bank:
            continue
        card["follow_ups"] = pick(bank[genre], card["id"], used[(card["level"], genre)])
        changed += 1
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return changed


def apply_french():
    path = DAILY / "fr" / "writing.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    b1_generic = set(QUESTION_BANK["fr"]["writing"]["intermediate"])
    c1_generic = set(QUESTION_BANK["fr"]["writing"]["advanced"])
    used_b1 = defaultdict(set)
    used_c1 = set()
    changed = {"b1": 0, "c1": 0}
    for card in data:
        if not card.get("curated"):
            continue
        follow = set(card.get("follow_ups") or [])
        if card.get("level") == "B1-B2" and follow == b1_generic:
            genre = FR_B1_GENRE.get(card.get("genre"))
            if genre:
                card["follow_ups"] = pick(
                    BANK["fr_b1"][genre], card["id"], used_b1[(card["level"], genre)]
                )
                changed["b1"] += 1
        elif card.get("level") == "C1-C2" and follow == c1_generic:
            card["follow_ups"] = pick(BANK["fr_argument"], card["id"], used_c1)
            changed["c1"] += 1
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return changed


def apply_english_override():
    path = DAILY / "en" / "writing.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    generic = set(QUESTION_BANK["en"]["writing"]["beginner"])
    changed = 0
    for card in data:
        if card.get("id") in EN_OVERRIDES and set(card.get("follow_ups") or []) == generic:
            card["follow_ups"] = EN_OVERRIDES[card["id"]]
            changed += 1
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return changed


def main():
    total = 0
    for lang in ["hy", "ka", "tt", "ba", "cv", "br", "de", "es", "pt"]:
        genre_map = DE_GENRE if lang == "de" else DEFAULT_GENRE
        n = apply_language(lang, {"A0-A1", "A2"}, genre_map)
        print(f"{lang}: {n} cards")
        total += n
    fr = apply_french()
    print(f"fr B1-B2: {fr['b1']} cards; fr C1-C2: {fr['c1']} cards")
    total += fr["b1"] + fr["c1"]
    en = apply_english_override()
    print(f"en: {en} card")
    total += en
    print(f"total: {total} cards")


if __name__ == "__main__":
    main()
