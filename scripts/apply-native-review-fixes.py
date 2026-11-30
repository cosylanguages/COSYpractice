#!/usr/bin/env python3
"""Apply the structural fixes from docs/NATIVE_REVIEW_FLAGS.md.

Covers partner/group assumptions, missing picture references, topic labels
that still mention pictures, and a small number of prompt/follow-up fixes.
Run: python3 scripts/apply-native-review-fixes.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DAILY = ROOT / "data" / "daily"

SPEAKING_PROMPT_FIXES = {
    "it:speaking:gx2": "Pensa a una persona che conosci bene. Rispondi a cinque domande sulla sua giornata normale: a che ora si alza, cosa mangia, come si sposta, cosa fa la sera e cosa le piace di più. Quale delle sue risposte ti dice di più su di lei?",
    "el:speaking:gx2": "Σκεφτείτε ένα άτομο που γνωρίζετε καλά. Απαντήστε σε πέντε ερωτήσεις για την καθημερινή του ημέρα: τι ώρα σηκώνεται, τι τρώει, πώς μετακινείται, τι κάνει το βράδυ και τι του αρέσει περισσότερο. Ποια από τις απαντήσεις του σας λέει τα περισσότερα γι' αυτό;",
    "pt:speaking:gx2": "Pense numa pessoa que conhece bem. Responda a cinco perguntas sobre o dia normal dela: a que horas se levanta, o que come, como se desloca, o que faz à noite e do que gosta mais. Qual das respostas dela lhe diz mais sobre ela?",
    "hy:speaking:gx2": "Մտածե՛ք մի մարդու մասին, ում լավ ճանաչում եք։ Պատասխանե՛ք հինգ հարցի նրա սովորական օրվա մասին՝ ե՞րբ է արթնանում, ի՞նչ է ուտում, ինչպե՞ս է տեղաշարժվում, ի՞նչ է անում երեկոյան և ի՞նչն է ամենից շատ դուր գալիս։ Նրա ո՞ր պատասխանն է ամենաշատը պատմում նրա մասին։",
    "ka:speaking:gx2": "იფიქრეთ ადამიანზე, რომელსაც კარგად იცნობთ. უპასუხეთ ხუთ კითხვას მისი ჩვეულებრივი დღის შესახებ: როდის იღვიძებს, რას ჭამს, როგორ გადაადგილდება, რას აკეთებს საღამოს და რა მოსწონს ყველაზე მეტად. მისი რომელი პასუხი გეუბნებათ მასზე ყველაზე მეტს?",
    "tt:speaking:gx2": "Сез яхшы белгән кеше турында уйлагыз. Аның гадәти көне турында биш сорауга җавап бирегез: сәгать ничәдә тора, нәрсә ашый, ничек йөри, кич нәрсә эшли һәм нәрсә күбрәк ошый. Аның кайсы җавабы аның турында иң күпне сөйли?",
    "ba:speaking:gx2": "Һеҙ яҡшы белгән кеше тураһында уйлағыҙ. Уның ғәҙәти көнө тураһында биш һорауға яуап бирегеҙ: сәғәт нисәлә тора, нимә ашай, нисек йөрөй, кис нимә эшләй һәм нимә нығыраҡ оҡшай. Уның ҡайһы яуабы уның тураһында иң күпте һөйләй?",
    "cv:speaking:gx2": "Эсир лайӑх пӗлекен ҫын ҫинчен шутлӑр. Унӑн кунсеренхи кунӗ ҫинчен пилӗк ыйтӑва хуравлӑр: миҫе сехетре тӑрать, мӗн ҫиет, мӗнле ҫӳрет, каҫхине мӗн тӑвать тата мӗн ытларах килӗшет. Унӑн хӑш хуравӗ ун ҫинчен ытларах калать?",
    "de:speaking:p2": "Sie sind neu im Kurs. Stellen Sie sich vor und erzählen Sie von Ihrer Arbeit, Ihrem Wohnort und Ihren Interessen.",
    "hy:speaking:x5": "Ձեր դասարանն ունի մեկ ազատ օր։ Ընտրե՛ք չորս գործունեությունից լավագույնը և բացատրե՛ք ձեր ընտրությունը։",
    "ka:speaking:x5": "თქვენს კლასს ერთი თავისუფალი დღე აქვს. აირჩიეთ საუკეთესო ოთხი აქტივობიდან და ახსენით თქვენი არჩევანი.",
    "tt:speaking:x5": "Сыйныфыгызның бер буш көне бар. Дүрт эш арасыннан иң яхшысын сайлагыз һәм сайлавыгызны аңлатыгыз.",
    "ba:speaking:x5": "Класығыҙҙың бер буш көнө бар. Дүрт эш араһынан иң яҡшыһын һайлағыҙ һәм һайлауығыҙҙы аңлатығыҙ.",
    "cv:speaking:x5": "Класра пӗр ирӗклӗ кун пур. Тӑватӑ ӗҫрен чи лайӑххине суйлӑр тата суйлавӑрӑра ӑнлантарӑр.",
    "br:speaking:x5": "Ho klas en deus un endervezh dieub. Dibabit ar gwellañ eus pevar oberenn ha displegit ho tibab.",
    "hy:speaking:gy1": "Պատկերացրե՛ք, որ ձեր ընկերոջ հետ որոշել եք միասին ճաշ պատրաստել։ Ի՞նչ եք պատրաստելու, ո՞վ ինչ է բերելու և ժամը քանի՞սին եք հանդիպելու։",
    "hy:speaking:gy2": "Պատկերացրե՛ք, որ ձեր ընկերոջ հետ պլանավորում եք մեկօրյա ճամփորդություն՝ ո՞ւր եք գնալու, ինչպե՞ս, ի՞նչ եք վերցնելու և ինչպե՞ս եք անցկացնելու օրը։",
    "ka:speaking:gy1": "წარმოიდგინეთ, რომ მეგობართან ერთად გადაწყვიტეთ სადილი მოამზადოთ. რას მოამზადებთ, ვინ რა მოიტანს და რომელ საათზე შეხვდებით?",
    "ka:speaking:gy2": "წარმოიდგინეთ, რომ მეგობართან ერთად დაგეგმავთ ერთდღიან მოგზაურობას: სად მიდიხართ, როგორ, რა წაიღებთ და როგორ გაატარებთ დღეს?",
    "tt:speaking:gy1": "Күз алдыгызга китерегез: дустыгыз белән икенде ашын бергә әзерләргә килешкәнсез. Нәрсә әзерләячәксез, кем нәрсә алып килә һәм сәгать ничәдә очрашасыз?",
    "tt:speaking:gy2": "Күз алдыгызга китерегез: дустыгыз белән бер көнлек сәяхәт планлаштырасыз. Кая барасыз, ничек барасыз, нәрсә аласыз һәм көнне ничек үткәрәсез?",
    "ba:speaking:gy1": "Күҙ алдығыҙға килтерегеҙ: дуҫығыҙ менән төшкө ашты бергә әҙерләргә килешкәнһегеҙ. Нимә әҙерләйәсәгеҙ, кем нимә алып килә һәм сәғәт нисәлә осрашаһығыҙ?",
    "ba:speaking:gy2": "Күҙ алдығыҙға килтерегеҙ: дуҫығыҙ менән бер көнлөк сәйәхәт планлаштыраһығыҙ. Ҡайҙа бараһығыҙ, нисек бараһығыҙ, нимә алаһығыҙ һәм көндө нисек үткәрәһегеҙ?",
    "cv:speaking:gy1": "Куҫ умне кӑларӑр: тусӑрпа пӗрле кӑнтӑрлахи апата хатӗрлеме килӗшнӗ. Мӗн хатӗрлӗр, кам мӗн илсе килет тата миҫе сехетре тӗл пулӑр?",
    "cv:speaking:gy2": "Куҫ умне кӑларӑр: тусӑрпа пӗр кунлӑх ҫул ҫӳрев планлаштарӑр. Ӑҫта каятӑр, мӗнле каятӑр, мӗн илетӗр тата куна мӗнле ирттеретӗр?",
    "br:speaking:gy1": "Lakaat da soñjal: divizet hoc'h eus gant ur mignon aozañ lein asambles. Petra a aozot, piv a zegaso petra, ha da bet eur e kejoc'h?",
    "br:speaking:gy2": "Lakaat da soñjal: gant ur mignon e steuñvit ur veaj un devezh. Da belec'h ez it, penaos, petra a gasit ganeoc'h ha penaos e tremenit an deiz?",
    "cv:speaking:x1": "Пӳлӗмӗрти виҫӗ япалана калӑр тата вӗсем ӑҫта иккенне калӑр: сӗтел ҫинче, сӗтел айӗнче, чӳрече умӗнче.",
    "cv:speaking:x2": "Хӑҫанхи вӑхӑтра кӗске калав калӑр: кам та пулин алӑк уҫать, кӗтмен япала курать тата мӗн тумаллине йышӑнать. Калавра кам пур, мӗн тӑвать тата калав епле вӗҫленет?",
    "en:speaking:c63": "Imagine a family in a garden. Talk about who is there, what they are doing and what the weather is like.",
    "es:speaking:c38": "Imagina una familia en un parque. Describe qué ves: quiénes son, qué hacen y cómo es el lugar.",
}

SPEAKING_FOLLOWUP_FIXES = {
    "pt:speaking:gx2": [
        "Que resposta a surpreendeu?",
        "Em que o dia dela é diferente do seu?",
        "O que mudaria na rotina dela?",
    ],
    "de:speaking:p2": [
        "Wie sind Sie auf diesen Kurs gekommen?",
        "Was machen Sie in Ihrer Freizeit?",
        "Was möchten Sie im Kurs lernen?",
    ],
    "en:speaking:c45": [
        "How many cups are on the table?",
        "What colour is the bag?",
        "Where is the book?",
    ],
    "en:speaking:c46": [
        "How do the people feel at the end?",
        "What would you change in the story?",
        "What would you say next?",
    ],
    "en:speaking:c63": [
        "Who is in the garden?",
        "What are they doing?",
        "What is the weather like?",
    ],
}

TOPIC_FIXES = {
    "hy:speaking:x1": "սենյակի առարկաները",
    "hy:speaking:x2": "կարճ պատմություն",
    "ka:speaking:x1": "ოთახის საგნები",
    "ka:speaking:x2": "მოკლე ამბავი",
    "tt:speaking:x1": "бүлмәдәге әйберләр",
    "tt:speaking:x2": "кыска хикәя",
    "ba:speaking:x1": "бүлмәләге әйберҙәр",
    "ba:speaking:x2": "ҡыҫҡа хикәйә",
    "cv:speaking:x1": "пӳлӗмри япаласем",
    "cv:speaking:x2": "кӗске калав",
    "br:speaking:x1": "traoù ar gambr",
    "br:speaking:x2": "kontadenn verr",
    "hy:speaking:x5": "ընտրություն",
    "ka:speaking:x5": "არჩევანი",
    "tt:speaking:x5": "сайлау",
    "ba:speaking:x5": "һайлау",
    "cv:speaking:x5": "суйлав",
    "br:speaking:x5": "dibab",
    "hy:speaking:gy1": "Ճաշի պլան",
    "ka:speaking:gy1": "სადილის გეგმა",
    "tt:speaking:gy1": "Аш планы",
    "ba:speaking:gy1": "Аш планы",
    "cv:speaking:gy1": "Апат планӗ",
    "br:speaking:gy1": "Steuñv ur pred",
    "it:speaking:gx2": "La giornata di una persona",
    "el:speaking:gx2": "Η ημέρα ενός ατόμου",
    "pt:speaking:gx2": "O dia de uma pessoa",
    "hy:speaking:gx2": "Մեկի օրը",
    "ka:speaking:gx2": "ერთი ადამიანის დღე",
    "tt:speaking:gx2": "Кешенең көне",
    "ba:speaking:gx2": "Кешенең көнө",
    "cv:speaking:gx2": "Ҫын кунӗ",
}

AUDIENCE_FIXES = {
    "en:speaking:g18": ["teen", "adult", "senior"],
    "en:writing:wx26": ["teen", "adult", "senior"],
    "en:writing:wx27": ["teen", "adult", "senior"],
    "en:writing:wx28": ["teen", "adult", "senior"],
    "en:writing:wgx17": ["teen", "adult", "senior"],
    "fr:speaking:g18": ["teen", "adult", "senior"],
    "fr:writing:wx16": ["teen", "adult", "senior"],
    "fr:writing:wgx11": ["teen", "adult", "senior"],
    "fr:writing:wgx17": ["teen", "adult", "senior"],
    "it:speaking:g18": ["teen", "adult", "senior"],
    "it:writing:wx16": ["teen", "adult", "senior"],
    "it:writing:wx17": ["teen", "adult", "senior"],
    "it:writing:wx18": ["teen", "adult", "senior"],
    "it:writing:wgx11": ["teen", "adult", "senior"],
    "it:writing:wgx17": ["teen", "adult", "senior"],
    "el:writing:wx16": ["teen", "adult", "senior"],
    "el:writing:wgx11": ["teen", "adult", "senior"],
    "ru:writing:wx16": ["teen", "adult", "senior"],
    "ru:writing:wgx17": ["teen", "adult", "senior"],
}

WRITING_PROMPT_FIXES = {
    "hy:writing:wx10": "Դուք կոտրված իր եք գնել։ Գրե՛ք խանութին՝ նկարագրե՛ք իրը, բացատրե՛ք խնդիրը և խնդրե՛ք փոխանակում։",
    "en:writing:wx28": "Your professor asks: \"Should companies allow employees to choose their own working hours?\" Write a post that states your view and responds to a common objection.",
    "en:writing:wx38": "Your professor asks whether governments should fund space exploration instead of ocean research. Write a post that argues a position and engages with the strongest counterargument.",
    "ru:writing:wgx16": "Напишите критическую рецензию на документальный фильм, который вы недавно посмотрели. Оцените его аргументацию, доказательства и предвзятость.",
}

WRITING_FOLLOWUP_FIXES = {
    "en:writing:wx28": [
        "What is the most common objection?",
        "Which jobs could not do this?",
        "What would a reader ask you?",
    ],
    "ru:writing:wgx16": [
        "Какой момент был самым убедительным?",
        "Что осталось за кадром?",
        "Кому вы бы порекомендовали этот фильм?",
    ],
}


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def apply_speaking():
    changed = 0
    languages = ["hy", "ka", "tt", "ba", "cv", "br", "it", "el", "pt", "de", "en", "es", "fr", "ru"]
    for lang in languages:
        path = DAILY / lang / "speaking.json"
        data = load(path)
        file_dirty = False
        for card in data:
            cid = card.get("id")
            card_changed = False
            if cid in SPEAKING_PROMPT_FIXES:
                card["prompt"] = SPEAKING_PROMPT_FIXES[cid]
                card_changed = True
            if cid in SPEAKING_FOLLOWUP_FIXES:
                card["follow_ups"] = SPEAKING_FOLLOWUP_FIXES[cid]
                card_changed = True
            if cid in TOPIC_FIXES:
                card["topic"] = TOPIC_FIXES[cid]
                card_changed = True
            if cid in AUDIENCE_FIXES:
                card["audience"] = AUDIENCE_FIXES[cid]
                card_changed = True
            if card_changed:
                changed += 1
                file_dirty = True
        if file_dirty:
            save(path, data)
    return changed


def apply_writing():
    changed = 0
    for lang in ["hy", "en", "fr", "it", "el", "ru"]:
        path = DAILY / lang / "writing.json"
        data = load(path)
        file_dirty = False
        for card in data:
            cid = card.get("id")
            card_changed = False
            if cid in WRITING_PROMPT_FIXES:
                card["prompt"] = WRITING_PROMPT_FIXES[cid]
                card_changed = True
            if cid in WRITING_FOLLOWUP_FIXES:
                card["follow_ups"] = WRITING_FOLLOWUP_FIXES[cid]
                card_changed = True
            if cid in AUDIENCE_FIXES:
                card["audience"] = AUDIENCE_FIXES[cid]
                card_changed = True
            if card_changed:
                changed += 1
                file_dirty = True
        if file_dirty:
            save(path, data)
    return changed


if __name__ == "__main__":
    print(f"speaking fields changed: {apply_speaking()}")
    print(f"writing fields changed: {apply_writing()}")
