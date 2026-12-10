#!/usr/bin/env python3
"""Apply an authored follow-up map to the daily card files.

The map is JSON: card id -> exactly three questions. It is applied in place,
and the script refuses to write when a question already exists anywhere else
in the same language, including the shared question bank.

Run:
  python3 scripts/apply-authored-followups.py data/authored/en-pilot.json
  python3 scripts/apply-authored-followups.py --check data/authored/en-pilot.json
"""
import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DAILY = ROOT / "data" / "daily"


def norm(text):
    return " ".join(str(text).split()).casefold()


def load_map(path):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise SystemExit("authored map must be a JSON object")
    return data


def cards_by_language(languages):
    cards = {}
    for lang in languages:
        for kind in ("speaking", "writing"):
            path = DAILY / lang / f"{kind}.json"
            for card in json.loads(path.read_text(encoding="utf-8")):
                cards[card["id"]] = (path, kind, card)
    return cards


def bank_questions():
    path = DAILY / "_question-bank.json"
    if not path.exists():
        return set()
    bank = json.loads(path.read_text(encoding="utf-8"))
    questions = set()
    for language in bank.values():
        for category in language.get("speaking", {}).values():
            for tier in category.values():
                questions.update(norm(q) for q in tier)
        for tier in language.get("writing", {}).values():
            questions.update(norm(q) for q in tier)
    return questions


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("map_file")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()

    authored = load_map(args.map_file)
    languages = sorted({card_id.split(":", 1)[0] for card_id in authored})
    cards = cards_by_language(languages)
    bank = bank_questions()
    errors = []

    targets = {}
    for card_id, questions in authored.items():
        if card_id not in cards:
            errors.append(f"{card_id}: card not found")
            continue
        if not isinstance(questions, list) or len(questions) != 3:
            errors.append(f"{card_id}: expected exactly three questions")
            continue
        cleaned = [" ".join(str(q).split()) for q in questions]
        if any(not q for q in cleaned):
            errors.append(f"{card_id}: empty question")
            continue
        if len({norm(q) for q in cleaned}) != 3:
            errors.append(f"{card_id}: repeated question inside the trio")
            continue
        for q in cleaned:
            if norm(q) in bank:
                errors.append(f"{card_id}: copies a question-bank template: {q}")
        targets[card_id] = cleaned

    seen = defaultdict(list)
    for card_id, (_path, _kind, card) in cards.items():
        if card_id in targets:
            continue
        for q in card.get("follow_ups") or []:
            seen[norm(q)].append(card_id)

    for card_id, questions in targets.items():
        for q in questions:
            if norm(q) in seen:
                errors.append(
                    f"{card_id}: question already used by {seen[norm(q)][0]}: {q}"
                )
            seen[norm(q)].append(card_id)

    if errors:
        for error in errors:
            print(f"ERROR {error}", file=sys.stderr)
        raise SystemExit(f"{len(errors)} error(s); nothing written")

    if args.check:
        print(f"{len(targets)} card(s) checked; no duplicates in {', '.join(languages)}")
        return

    changed = 0
    touched = defaultdict(list)
    for card_id, questions in targets.items():
        path, _kind, card = cards[card_id]
        card["follow_ups"] = questions
        touched[path].append(card_id)
        changed += 1

    for path, ids in touched.items():
        all_cards = json.loads(path.read_text(encoding="utf-8"))
        by_id = {card["id"]: card for card in all_cards}
        for card_id in ids:
            by_id[card_id]["follow_ups"] = targets[card_id]
        path.write_text(
            json.dumps(all_cards, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    print(f"{changed} card(s) updated in {len(touched)} file(s)")


if __name__ == "__main__":
    main()
