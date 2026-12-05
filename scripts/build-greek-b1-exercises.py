#!/usr/bin/env python3
"""Build 65 Greek B1 lesson exercise sets from COSYplatform lesson JSON.

Each set has three cloze questions taken from the lesson's reading examples
and one grammar question from a curated B1 bank keyed by the lesson's grammar
topic. The generated file is committed; rerun this script when the lessons
change.
"""
from __future__ import annotations

import argparse
import json
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_PLATFORM = ROOT.parent / "COSYplatform"
OUT = ROOT / "data" / "greek_b1_lesson_exercises.js"

GREEK_WORD = re.compile(r"[^\W\d_]+", re.UNICODE)
STOPWORDS = {
    "και", "να", "το", "η", "ο", "τα", "οι", "του", "της", "των", "σε", "με",
    "για", "από", "που", "είναι", "έχω", "έχει", "έχουν", "θα", "δεν", "μην",
    "μια", "ένα", "ένας", "μία", "ως", "στο", "στη", "στην", "στον", "στους",
    "στις", "ότι", "αν", "όταν", "αλλά", "ή", "πολύ", "πιο", "καλά", "καλό",
    "αυτό", "αυτή", "αυτός", "αυτά", "μου", "σου", "μας", "σας", "τους",
}

GRAMMAR_BANK = {
    "ergasia-kai-viografiko": [
        ("Έχω ___ σε θέση πωλήσεων για τρία χρόνια.", ["εργαστεί", "εργάστηκα", "εργάζομαι"], 0, "Με το «έχω» σχηματίζεται παρακείμενος: έχω εργαστεί."),
        ("Το βιογραφικό μου ___ τις σπουδές και την εμπειρία μου.", ["περιλαμβάνει", "περιλαμβάνουν", "περιλαμβάνω"], 0, "Το υποκείμενο «το βιογραφικό» είναι ενικό."),
    ],
    "gnomi-kai-epicheirimata": [
        ("Κατά τη γνώμη μου, η πρόταση ___ δίκαιη.", ["είναι", "είσαι", "είμαστε"], 0, "Το υποκείμενο «η πρόταση» παίρνει γ' ενικό."),
        ("Συμφωνώ ___ αυτό που λες.", ["με", "σε", "για"], 0, "Το ρήμα «συμφωνώ» συντάσσεται με «με» + αιτιατική."),
    ],
    "plagiakos-logos": [
        ("Μου είπε ότι ___ αύριο.", ["θα έρθει", "θα έρθω", "ήρθε"], 0, "Στον πλάγιο λόγο το πρόσωπο αλλάζει: αυτός θα έρθει."),
        ("Ρώτησε αν ___ χρόνο.", ["είχα", "έχω", "θα έχω"], 0, "Η αναφορά σε παρελθόν ζητά παρελθοντικό χρόνο."),
    ],
    "anaforikes-protaseis": [
        ("Ο άνθρωπος ___ μιλήσαμε είναι δημοσιογράφος.", ["για τον οποίο", "που", "ο οποίος"], 0, "Η αναφορική πρόταση χρειάζεται πρόθεση «για» + αιτιατική."),
        ("Το βιβλίο ___ διάβασα ήταν ενδιαφέρον.", ["που", "ο οποίος", "του οποίου"], 0, "Το «που» λειτουργεί ως αντικείμενο της αναφορικής πρότασης."),
    ],
    "ekpaidefsi-kai-methodoi": [
        ("Η μέθοδος ___ χρησιμοποιεί ο δάσκαλος είναι αποτελεσματική.", ["που", "ο οποίος", "των οποίων"], 0, "Το «που» αναφέρεται στη «μέθοδο»."),
        ("Αν ___ περισσότερο, θα βελτιωθείς.", ["εξασκηθείς", "εξασκείς", "εξασκήσεις"], 0, "Μετά το «αν» για πιθανό μέλλον χρειάζεται υποτακτική."),
    ],
    "dexiotites-kai-parousiasi": [
        ("Η παρουσίαση ___ σε τρία μέρη.", ["χωρίζεται", "χωρίζουν", "χωρίζω"], 0, "Το υποκείμενο «η παρουσίαση» είναι ενικό."),
        ("Θα ήθελα ___ το κύριο σημείο.", ["να τονίσω", "τονίζω", "τόνισα"], 0, "Μετά το «θα ήθελα» ακολουθεί «να» + υποτακτική."),
    ],
    "syztisi-kai-epicheirimata": [
        ("Από τη μια είναι χρήσιμο, ___ την άλλη δαπανηρό.", ["από", "σε", "για"], 0, "Η σταθερή δομή είναι «από τη μια... από την άλλη»."),
        ("Το επιχείρημά μου ___ σε τρία στοιχεία.", ["στηρίζεται", "στηρίζουν", "στηρίζω"], 0, "Το υποκείμενο «το επιχείρημα» είναι ενικό."),
    ],
    "synentefxi-kai-exelixi": [
        ("Στην προηγούμενη θέση μου ___ τις πωλήσεις κατά 20%.", ["αύξησα", "αυξάνω", "έχω αυξήσει"], 0, "Ο αόριστος δηλώνει ολοκληρωμένη πράξη στο παρελθόν."),
        ("Θα ήθελα ___ για τις προοπτικές εξέλιξης.", ["να ρωτήσω", "ρωτάω", "ρώτησα"], 0, "Μετά το «θα ήθελα» ακολουθεί «να» + υποτακτική."),
    ],
    "epanaliptiki-grammatiki": [
        ("Χθες ___ στο γραφείο όλη μέρα.", ["δούλεψα", "δουλεύω", "θα δουλέψω"], 0, "Το «χθες» ζητά αόριστο."),
        ("Έχω ___ τρεις φορές στην Αθήνα.", ["πάει", "πήγα", "πηγαίνω"], 0, "Με το «έχω» σχηματίζεται παρακείμενος: έχω πάει."),
    ],
    "ypothetika-euches": [
        ("Αν είχα χρόνο, ___ μαζί σας.", ["θα ερχόμουν", "θα έρθω", "ερχόμουν"], 0, "Μη πραγματικό παρόν: αν + παρατατικός, θα + παρατατικός."),
        ("Μακάρι ___ καλύτερα αύριο.", ["να είναι", "είναι", "θα είναι"], 0, "Μετά το «μακάρι» ακολουθεί «να» + υποτακτική."),
    ],
    "ypotaktiki-skopos": [
        ("Μελετάω ___ περάσω τις εξετάσεις.", ["για να", "ότι", "επειδή"], 0, "Ο σκοπός δηλώνεται με «για να» + υποτακτική."),
        ("Μίλησα δυνατά ___ με ακούσουν όλοι.", ["ώστε να", "ότι", "αν"], 0, "Ο σκοπός με αποτέλεσμα δηλώνεται με «ώστε να»."),
    ],
    "ypiresies-ygeias": [
        ("Πήρα ___ στο νοσοκομείο.", ["ραντεβού", "ραντεβούς", "ραντεβού με"], 0, "Η σταθερή φράση είναι «παίρνω ραντεβού»."),
        ("Πρέπει ___ το έντυπο.", ["να συμπληρώσω", "συμπληρώνω", "συμπλήρωσα"], 0, "Μετά το «πρέπει» ακολουθεί «να» + υποτακτική."),
    ],
    "paragogi-logou": [
        ("___ να προσθέσω ότι η πρόταση είναι σωστή.", ["Θα ήθελα", "Θέλω να", "Ήθελα"], 0, "Η ευγενική προσθήκη γίνεται με «θα ήθελα να»."),
        ("Συνοψίζοντας, ___ ότι το μέτρο βοηθά.", ["μπορούμε να πούμε", "μπορούμε πούμε", "λέμε ότι"], 0, "Μετά το «μπορούμε» ακολουθεί «να» + υποτακτική."),
    ],
    "koinonia-kai-politismos": [
        ("Η πολιτιστική κληρονομιά ___ προστασία.", ["χρειάζεται", "χρειάζονται", "χρειάζομαι"], 0, "Το υποκείμενο «η κληρονομιά» είναι ενικό."),
        ("Οι κοινωνικές αλλαγές ___ χρόνο.", ["απαιτούν", "απαιτεί", "απαιτώ"], 0, "Το υποκείμενο «οι αλλαγές» είναι πληθυντικός."),
    ],
    "mesa-kai-symmetochi": [
        ("Η είδηση ___ χθες.", ["δημοσιεύτηκε", "δημοσιεύτηκαν", "δημοσιεύω"], 0, "Το υποκείμενο «η είδηση» είναι ενικό."),
        ("Οι πολίτες ___ στη διαβούλευση.", ["συμμετέχουν", "συμμετέχει", "συμμετέχω"], 0, "Το υποκείμενο «οι πολίτες» είναι πληθυντικός."),
    ],
    "rimatika-epitheta": [
        ("Το ___ έγγραφο είναι στο γραφείο.", ["υπογεγραμμένο", "υπογράφοντας", "υπογράφω"], 0, "Το ρηματικό επίθετο συμφωνεί με το «έγγραφο»."),
        ("Η ___ κατάσταση απαιτεί λύση.", ["επιδεινούμενη", "επιδεινώνοντας", "επιδεινώνω"], 0, "Η μετοχή ενεστώτα συμφωνεί με το «κατάσταση»."),
    ],
    "metoches": [
        ("___ το πρόβλημα, αποφάσισα να μιλήσω.", ["Βλέποντας", "Βλέπω", "Είδα"], 0, "Η μετοχή ενεστώτα δηλώνει ταυτόχρονη πράξη."),
        ("___ την εργασία, έφυγε.", ["Έχοντας τελειώσει", "Τελειώνοντας", "Τελείωσε"], 0, "Η μετοχή παρακειμένου δηλώνει προηγούμενη πράξη."),
    ],
    "pathitiki-enestota": [
        ("Η απόφαση ___ κάθε μέρα.", ["λαμβάνεται", "λαμβάνονται", "λαμβάνω"], 0, "Το υποκείμενο «η απόφαση» είναι ενικό."),
        ("Τα έγγραφα ___ από τον διευθυντή.", ["ελέγχονται", "ελέγχεται", "ελέγχω"], 0, "Το υποκείμενο «τα έγγραφα» είναι πληθυντικός."),
    ],
    "pathitiki-aoristos": [
        ("Η συμφωνία ___ χθες.", ["υπεγράφη", "υπογράφω", "υπογράφουν"], 0, "Ο παθητικός αόριστος δηλώνει ολοκληρωμένη πράξη."),
        ("Τα έργα ___ πέρσι.", ["ολοκληρώθηκαν", "ολοκληρώθηκε", "ολοκληρώνω"], 0, "Το υποκείμενο «τα έργα» είναι πληθυντικός."),
    ],
    "perivallon-kai-technologia": [
        ("Η σπατάλη ενέργειας ___ πρόβλημα.", ["αποτελεί", "αποτελούν", "αποτελώ"], 0, "Το υποκείμενο «η σπατάλη» είναι ενικό."),
        ("Αν ___ την ανακύκλωση, θα μειωθούν τα απορρίμματα.", ["αυξήσουμε", "αυξάνουμε", "αυξήσαμε"], 0, "Μετά το «αν» για πιθανό μέλλον χρειάζεται υποτακτική."),
    ],
    "psifiaki-asfaleia": [
        ("Ο κωδικός ___ κάθε μήνα.", ["αλλάζεται", "αλλάζονται", "αλλάζω"], 0, "Το υποκείμενο «ο κωδικός» είναι ενικό."),
        ("Τα δεδομένα ___ από την εταιρεία.", ["προστατεύονται", "προστατεύεται", "προστατεύω"], 0, "Το υποκείμενο «τα δεδομένα» είναι πληθυντικός."),
    ],
    "ygeia-kai-euexia": [
        ("Ο γιατρός μού είπε ___ περισσότερο.", ["να ξεκουράζομαι", "ξεκουράζομαι", "ξεκουράστηκα"], 0, "Μετά το «είπε» ακολουθεί «να» + υποτακτική."),
        ("Η υγιεινή διατροφή ___ στην υγεία.", ["συμβάλλει", "συμβάλλουν", "συμβάλλω"], 0, "Το υποκείμενο «η διατροφή» είναι ενικό."),
    ],
    "syndesmoi-antithesis": [
        ("___ έβρεχε, βγήκαμε έξω.", ["Αν και", "Επειδή", "Ώστε"], 0, "Το «αν και» εισάγει εναντιωματική πρόταση."),
        ("Το σχέδιο είναι καλό, ___ ακριβό.", ["ωστόσο", "επομένως", "επειδή"], 0, "Το «ωστόσο» δηλώνει αντίθεση."),
    ],
    "syndesmoi-aitias": [
        ("Δεν ήρθα ___ ήμουν άρρωστος.", ["επειδή", "αν και", "ώστε"], 0, "Το «επειδή» εισάγει αιτία."),
        ("Άργησα ___ την κίνηση.", ["εξαιτίας", "αν και", "για να"], 0, "Το «εξαιτίας» ακολουθείται από αιτιατική."),
    ],
    "ypotaktiki-rimata": [
        ("Θέλω ___ μάθω ελληνικά.", ["να", "ότι", "αν"], 0, "Μετά το «θέλω» ακολουθεί «να» + υποτακτική."),
        ("Ελπίζω ___ έρθεις.", ["να", "ότι", "για"], 0, "Το «ελπίζω» συντάσσεται με «να» + υποτακτική."),
    ],
    "ypothetikoi-logoi": [
        ("Αν ___ χρόνο, θα ταξίδευα.", ["είχα", "έχω", "θα έχω"], 0, "Μη πραγματικό παρόν: αν + παρατατικός, θα + παρατατικός."),
        ("Αν ___ νωρίτερα, θα είχα προλάβει.", ["είχα φύγει", "έφυγα", "φεύγω"], 0, "Μη πραγματικό παρελθόν: αν + υπερσυντέλικος, θα + παρακείμενος."),
    ],
}


def lesson_questions(lesson: dict, all_words: list[str], rng: random.Random) -> list[dict]:
    vocab = [word for word in lesson.get("links", {}).get("vocabulary", []) if word]
    vocab_set = {word.lower() for word in vocab}
    single_words = [word for word in vocab if " " not in word and len(word) > 1]
    global_single = [word for word in all_words if " " not in word and len(word) > 1]

    examples: list[str] = []
    for slide in lesson.get("slides", []):
        if slide.get("stage") != "reading-listening":
            continue
        for element in slide.get("elements", []):
            if element.get("type") != "blockquote":
                continue
            examples.extend(line.strip() for line in element.get("content", "").split("\n") if line.strip())
    if len(examples) < 3:
        raise SystemExit(f"{lesson['id']}: expected at least three reading examples, got {len(examples)}")

    grammar = (lesson.get("links", {}).get("grammar") or [{}])[0]
    topic = grammar.get("topic_id", "")
    grammar_url = grammar.get("manual_url", "")
    bank = GRAMMAR_BANK.get(topic)
    if not bank:
        raise SystemExit(f"{lesson['id']}: no grammar bank for topic {topic!r}")

    questions = []
    for example in examples[:3]:
        tokens = GREEK_WORD.findall(example)
        candidates = [token for token in tokens if token.lower() in vocab_set]
        if candidates:
            target = max(candidates, key=len)
        else:
            content = [token for token in tokens if token.lower() not in STOPWORDS and len(token) >= 4]
            target = max(content, key=len) if content else max(tokens, key=len)
        blanked = re.sub(
            r"(?<![^\W\d_])" + re.escape(target) + r"(?![^\W\d_])",
            "[ ___ ]",
            example,
            count=1,
        )
        distractors = [word for word in single_words if word.lower() != target.lower()]
        rng.shuffle(distractors)
        options = [target] + distractors[:3]
        while len(options) < 4:
            extra = global_single[rng.randrange(len(global_single))]
            if extra.lower() not in {option.lower() for option in options}:
                options.append(extra)
        rng.shuffle(options)
        questions.append({
            "type": "cloze",
            "q": "Συμπληρώστε τη φράση:",
            "sentence": blanked,
            "opts": options,
            "ans": options.index(target),
            "level": "b1",
            "theme": lesson["id"],
            "ruleHint": "Προσέξτε το νόημα και τη θέση της λέξης στην πρόταση.",
            "practice_links": [grammar_url],
        })

    grammar_question = bank[rng.randrange(len(bank))]
    prompt, options, correct, hint = grammar_question
    options = list(options)
    rng.shuffle(options)
    questions.append({
        "type": "mc",
        "q": prompt,
        "opts": options,
        "ans": options.index(grammar_question[1][correct]),
        "level": "b1",
        "theme": lesson["id"],
        "ruleHint": hint,
        "practice_links": [grammar_url],
    })
    return questions


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--platform", type=Path, default=DEFAULT_PLATFORM)
    args = parser.parse_args()
    lesson_dir = args.platform / "lessons" / "general-greek-b1"
    files = sorted(lesson_dir.glob("*.json"))
    if len(files) != 65:
        raise SystemExit(f"expected 65 Greek B1 lessons, found {len(files)}")

    all_words: list[str] = []
    lessons: list[dict] = []
    for path in files:
        lesson = json.loads(path.read_text(encoding="utf-8"))
        all_words.extend(lesson.get("links", {}).get("vocabulary", []))
        lessons.append(lesson)

    output = []
    for lesson in lessons:
        rng = random.Random(lesson["id"])
        output.append({
            "id": lesson["id"],
            "title": lesson["title"],
            "unit": lesson.get("unit", ""),
            "canDo": lesson.get("canDo", ""),
            "grammar": (lesson.get("links", {}).get("grammar") or [{}])[0].get("topic_id", ""),
            "grammarUrl": (lesson.get("links", {}).get("grammar") or [{}])[0].get("manual_url", ""),
            "questions": lesson_questions(lesson, all_words, rng),
        })

    payload = json.dumps(output, ensure_ascii=False, indent=2)
    OUT.write_text(
        "/* Generated by scripts/build-greek-b1-exercises.py. Do not edit by hand. */\n"
        "(function () {\n"
        "  'use strict';\n"
        f"  window.COSY_GREEK_B1_LESSONS = {payload};\n"
        "  window.COSY_GREEK_B1_LESSON_SETS = Object.fromEntries(\n"
        "    window.COSY_GREEK_B1_LESSONS.map(function (lesson) { return [lesson.id, lesson]; })\n"
        "  );\n"
        "})();\n",
        encoding="utf-8",
    )
    total = sum(len(lesson["questions"]) for lesson in output)
    print(f"wrote {OUT.relative_to(ROOT)}: {len(output)} lessons, {total} questions")


if __name__ == "__main__":
    main()
