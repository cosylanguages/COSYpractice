#!/usr/bin/env python3
"""Differentiate near-duplicate daily prompts.

These pairs repeated the same task at the same level: the advertising
discussion, the cafe role-play, the self-introduction and the documentary
review. One card of each pair keeps its task; the other is rewritten to a
different task at the same level, keeping its exam/activity metadata.

Run: python3 scripts/apply-duplicate-fixes.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DAILY = ROOT / "data" / "daily"

SPEAKING_PROMPTS = {
    # Advertising discussion: g11 stays, g19 becomes tourism limits.
    "en:speaking:g19": "Should historic city centres limit the number of tourists? Argue your position, then answer the strongest objection to it.",
    "fr:speaking:g19": "Les centres-villes historiques devraient-ils limiter le nombre de touristes ? Défendez votre position, puis répondez à l'objection la plus forte.",
    "it:speaking:g19": "I centri storici dovrebbero limitare il numero di turisti? Sostieni la tua posizione, poi rispondi all'obiezione più forte.",
    "el:speaking:g19": "Πρέπει τα ιστορικά κέντρα να περιορίζουν τον αριθμό των τουριστών; Υποστηρίξτε τη θέση σας και απαντήστε στην ισχυρότερη αντίρρηση.",
    # Cafe role-plays: c14 keeps the cafe, the other card moves to a new place.
    "es:speaking:c41": "Estás en una tienda de ropa. Pregunta por una camiseta, el color y el precio.",
    "el:speaking:c55": "Είσαι στο ταχυδρομείο. Θέλεις να στείλεις ένα δέμα και ρωτάς πόσο κοστίζει.",
    "it:speaking:c55": "Sei in farmacia. Chiedi qualcosa per il mal di testa e quanto costa.",
    "ru:speaking:c55": "Вы на вокзале. Купите билет до другого города и спросите, когда отправляется поезд.",
    "fr:speaking:c55": "Vous êtes à la gare. Achetez un billet pour Lyon et demandez l'heure du départ.",
    "de:speaking:c39": "Du bist in der Apotheke. Frage nach etwas gegen Kopfschmerzen und nach dem Preis.",
    "pt:speaking:c40": "Estás na estação de comboios. Queres comprar um bilhete para o Porto e perguntas a que horas parte.",
    # Self-introduction: c1 stays, c9 moves to the home.
    "el:speaking:c9": "Μιλήστε για το σπίτι σας: πόσα δωμάτια έχει, πού είναι και τι σας αρέσει σε αυτό.",
}

SPEAKING_FOLLOWUPS = {
    "en:speaking:g19": [
        "What would the limit look like in practice?",
        "Who would be hurt by a limit?",
        "Does your answer change for residents who work in tourism?",
    ],
    "fr:speaking:g19": [
        "À quoi ressemblerait la limite en pratique ?",
        "Qui serait pénalisé par une limite ?",
        "Votre réponse change-t-elle pour les habitants qui travaillent dans le tourisme ?",
    ],
    "it:speaking:g19": [
        "Come funzionerebbe il limite in pratica?",
        "Chi sarebbe penalizzato da un limite?",
        "La risposta cambia per i residenti che lavorano nel turismo?",
    ],
    "el:speaking:g19": [
        "Πώς θα λειτουργούσε το όριο στην πράξη;",
        "Ποιοι θα ζημιώνονταν από ένα όριο;",
        "Αλλάζει η απάντησή σας για τους κατοίκους που εργάζονται στον τουρισμό;",
    ],
    "es:speaking:c41": [
        "¿Qué talla necesitas?",
        "¿Cómo pagas?",
        "¿Qué dices si no te queda bien?",
    ],
    "el:speaking:c55": [
        "Πληρώνεις με μετρητά ή με κάρτα;",
        "Θέλεις να το στείλεις γρήγορα ή κανονικά;",
        "Τι θα κάνεις αν χρειαστείς βοήθεια;",
    ],
    "it:speaking:c55": [
        "Prendi la confezione piccola o quella grande?",
        "Paghi in contanti o con la carta?",
        "Cosa dici se vuoi qualcosa anche per la tosse?",
    ],
    "ru:speaking:c55": [
        "Вы платите наличными или картой?",
        "Вам нужен билет туда и обратно?",
        "Что вы сделаете, если поезд уже ушёл?",
    ],
    "fr:speaking:c55": [
        "Vous payez comment, en espèces ou par carte ?",
        "Vous voulez un aller simple ou un aller-retour ?",
        "Que dites-vous d'abord ?",
    ],
    "de:speaking:c39": [
        "Nimmst du die kleine oder die große Packung?",
        "Zahlst du bar oder mit Karte?",
        "Was sagst du, wenn du auch etwas gegen Husten möchtest?",
    ],
    "pt:speaking:c40": [
        "Pagas em dinheiro ou com cartão?",
        "Queres um bilhete só de ida ou de ida e volta?",
        "O que dizes primeiro?",
    ],
    "el:speaking:c9": [
        "Ποιο δωμάτιο χρησιμοποιείτε περισσότερο;",
        "Τι θα αλλάζατε στο σπίτι σας;",
        "Με ποιον μένετε;",
    ],
}

SPEAKING_TOPICS = {
    "en:speaking:g19": "Tourism limits",
    "fr:speaking:g19": "Les limites au tourisme",
    "it:speaking:g19": "I limiti al turismo",
    "el:speaking:g19": "Τα όρια στον τουρισμό",
    "el:speaking:c9": "σπίτι",
}

SPEAKING_TASKS = {
    "en:speaking:g19": "Tourism limits",
    "fr:speaking:g19": "Les limites au tourisme",
    "it:speaking:g19": "I limiti al turismo",
    "el:speaking:g19": "Τα όρια στον τουρισμό",
    "ru:speaking:c55": "Диалог на вокзале",
    "fr:speaking:c55": "Dialogue à la gare",
    "el:speaking:c9": "Παρουσίαση σπιτιού",
    "de:speaking:c39": "In der Apotheke",
    "pt:speaking:c40": "Diálogo na estação",
}

WRITING_PROMPTS = {
    "hy:writing:wgx16": "Գրե՛ք գրախոսություն ձեր վերջերս կարդացած գրքի մասին՝ համառոտ ներկայացրե՛ք սյուժեն, գնահատե՛ք ոճը և հեղինակի մտքերը։",
    "ka:writing:wgx16": "დაწერეთ რეცენზია წიგნზე, რომელიც ახლახან წაიკითხეთ: მოკლედ მიმოიხილეთ სიუჟეტი, შეაფასეთ სტილი და ავტორის იდეები.",
    "tt:writing:wgx16": "Якында укыган китабыгызга рецензия языгыз: сюжетны кыскача сөйләгез, стилен һәм авторның фикерләрен бәяләгез.",
    "ba:writing:wgx16": "Яҡында уҡыған китабығыҙға рецензия яҙығыҙ: сюжетты ҡыҫҡаса һөйләгеҙ, стилен һәм авторҙың фекерҙәрен баһалағыҙ.",
    "cv:writing:wgx16": "Юлашки вуланӑ кӗнекене рецензи ҫырӑр: сюжета кӗскен калӑр, унӑн стилне тата автор шухӑшӗсене хаклӑр.",
}

WRITING_FOLLOWUPS = {
    "hy:writing:wgx16": [
        "Ո՞րն է գրքի ամենաուժեղ հատվածը։",
        "Ի՞նչ է ուզում ասել հեղինակը։",
        "Ու՞մ կխորհուրդ տաք այս գիրքը։",
    ],
    "ka:writing:wgx16": [
        "რომელია წიგნის ყველაზე ძლიერი ნაწილი?",
        "რისი თქმა სურს ავტორს?",
        "ვის ურჩევდით ამ წიგნს?",
    ],
    "tt:writing:wgx16": [
        "Китапның иң көчле өлеше нинди?",
        "Автор нәрсә әйтергә тели?",
        "Бу китапны кемгә тәкъдим итәр идегез?",
    ],
    "ba:writing:wgx16": [
        "Китаптың иң көслө өлөшө ниндәй?",
        "Автор нимә әйтергә теләй?",
        "Был китапты кемгә тәҡдим итер инегеҙ?",
    ],
    "cv:writing:wgx16": [
        "Кӗнекен чи вӑйлӑ пайӗ мӗнле?",
        "Автор мӗн каласшӑн?",
        "Кам валли ку кӗнекене сӗнӗр?",
    ],
}

WRITING_TASKS = {
    "hy:writing:wgx16": "Գրախոսություն գրքի",
    "ka:writing:wgx16": "წიგნის რეცენზია",
    "tt:writing:wgx16": "Китапка рецензия",
    "ba:writing:wgx16": "Китапҡа рецензия",
    "cv:writing:wgx16": "Кӗнеке рецензийӗ",
}


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def apply(kind, prompts, followups, topics=None, tasks=None):
    topics = topics or {}
    tasks = tasks or {}
    changed = 0
    for path in sorted(DAILY.glob(f"*/{kind}.json")):
        data = load(path)
        file_dirty = False
        for card in data:
            cid = card.get("id")
            card_changed = False
            if cid in prompts:
                card["prompt"] = prompts[cid]
                card_changed = True
            if cid in followups:
                card["follow_ups"] = followups[cid]
                card_changed = True
            if cid in topics:
                card["topic"] = topics[cid]
                card_changed = True
            if cid in tasks:
                card["task"] = tasks[cid]
                card_changed = True
            if card_changed:
                changed += 1
                file_dirty = True
        if file_dirty:
            save(path, data)
    return changed


if __name__ == "__main__":
    print(f"speaking cards changed: {apply('speaking', SPEAKING_PROMPTS, SPEAKING_FOLLOWUPS, SPEAKING_TOPICS, SPEAKING_TASKS)}")
    print(f"writing cards changed: {apply('writing', WRITING_PROMPTS, WRITING_FOLLOWUPS, None, WRITING_TASKS)}")
