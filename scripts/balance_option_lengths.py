#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Eliminates length-bias warnings in MCQ questions:
1. Strips parenthetical giveaways '(...)' from correct answers (moving the info to explanation if missing).
2. Tightens verbose correct answers or expands abbreviated distractors so options have balanced lengths.
Writes identically to data/packs/pl/ and public/data/packs/pl/.
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data", "packs", "pl")
PUB_DATA_DIR = os.path.join(ROOT, "public", "data", "packs", "pl")

# Targeted, fact-checked option rewrites: q_id -> (new_correct, new_wrongs_list_or_None)
OVERRIDES = {
    "img_flag_0037": ("Wybrzeże Kości Słoniowej", ["Republika Południowej Afryki", "Wielka Brytania", "Stany Zjednoczone"]),
    "img_emj_0013": ("Charlie i fabryka czekolady", ["Alicja w Krainie Czarów", "Podróże Guliwera", "Akademia Pana Kleksa"]),
    "img_emj_0031": ("Skoki narciarskie", ["Łyżwiarstwo figurowe", "Biegi narciarskie", "Kajakarstwo górskie"]),
    "pl_voi_0002": ("Bydgoszcz i Toruń", ["Gdańsk i Gdynia", "Kraków i Tarnów", "Poznań i Kalisz"]),
    "pl_voi_0004": ("Gorzów Wlkp. i Zielona Góra", ["Szczecin i Koszalin", "Bydgoszcz i Toruń", "Wrocław i Legnica"]),
    "pl_prk_0005": ("dzwonek karkonoski", ["bielik zwyczajny", "bocian czarny", "nietoperz podkowiec"]),
    "pl_prk_0008": ("Trzy Korony", ["Morskie Oko", "Śnieżne Kotły", "Błędne Skały"]),
    "plh_0008": ("Szczeliniec Wielki", ["Śnieżka (Karkonosze)", "Babia Góra", "Błędne Skały"]),
    "plh_0031": ("Tunel na Zakopiance", ["Tunel pod Martwą Wisłą", "Tunel pod Świną", "Tunel na Ursynowie"]),
    "plh_0035": ("Baranów Sandomierski", ["Zamek w Krasiczynie", "Zamek w Łańcucie", "Zamek w Niepołomicach"]),
    "sw_cap_0055": ("Sri Dźajawardanapura Kotte", ["Bandar Seri Begawan", "Port Moresby", "Nowe Delhi (Indie)"]),
    "swh_0008": ("Bandar Seri Begawan", ["Kuala Lumpur", "Phnom Penh", "Ho Chi Minh"]),
    "swh_0046": ("Won", ["Jen", "Juan", "Ringgit"]),
    "hlh_0013": ("Zamach w Sarajewie", ["Zatonięcie Lusitanii", "Kryzys marokański", "Upadek Port Artur"]),
    "hlh_0015": ("1942–1943", ["1940–1941", "1943–1944", "1944–1945"]),
    "na_ex_0020": ("Dwutlenek węgla", ["Tlenek azotu", "Gaz szlachetny argon", "Wodór cząsteczkowy"]),
    "sci2_0001": ("Dwutlenek węgla", ["Azot atmosferyczny", "Argon szlachetny", "Tlen cząsteczkowy"]),
    "sci2_0009": ("Proxima Centauri", ["Alfa Centauri B", "Syriusz Wielkiego Psa", "Betelgeza Oriona"]),
    "sci2_0020": ("Podtlenek azotu", ["Dwutlenek węgla", "Tlenek węgla", "Siarkowodór"]),
    "scih_0011": ("Indukcja elektromagnetyczna", ["Zjawisko fotoelektryczne", "Efekt Dopplera", "Zjawisko Halla"]),
    "scih_0021": ("Amylaza", ["Pepsyna", "Lipaza", "Trypsyna"]),
    "pop2_0025": ("Wiedźmin 3: Dziki Gon", ["The Elder Scrolls V: Skyrim", "Gothic II: Noc Kruka", "Elden Ring: Shadow"]),
    "poph_0028": ("Marek Grechuta", ["Czesław Niemen", "Tadeusz Nalepa", "Jacek Skubikowski"]),
    "ku_ex_0002": ("Pasty sojowej", ["Śmietany", "Pomidorów", "Dyni"]),
    "ku_ex_0014": ("Chłodnik litewski", ["Barszcz biały", "Zupa ogórkowa", "Krupnik polski"]),
    "ku_ex_0018": ("Kapusta biała", ["Brokuł zielony", "Kalafior biały", "Sałata masłowa"]),
    "ku2_0001": ("Turcja", ["Włochy", "Hiszpania", "Japonia"]),
    "ku2_0008": ("Butter Chicken", ["Pad Thai", "Bibimbap", "Paella"]),
    "ku2_0012": ("Ostrokrzewu paragwajskiego", ["Ziaren kawowca", "Korzenia imbiru", "Kwiatów hibiskusa"]),
    "ku2_0013": ("Placek po węgiersku", ["Kartacze podlaskie", "Kopytka ziemniaczane", "Kluski śląskie"]),
    "ku2_0014": ("Lubelszczyzna", ["Górny Śląsk", "Kaszuby", "Podhale"]),
    "ku2_0017": ("Australia i Nowa Zelandia", ["Rosja i Białoruś", "Francja i Belgia", "Austria i Węgry"]),
    "ku2_0022": ("Korea Południowa", ["Chiny Ludowe", "Tajlandia", "Japonia"]),
    "kuh_0004": ("Podpalenie potrawy z alkoholem", ["Pieczenie w kąpieli wodnej", "Duszenie w maśle klarowanym", "Smażenie w głębokim oleju"]),
    "kuh_0008": ("Glony kombu i płatki bonito", ["Mleko kokosowe i kolendra", "Pasta pomidorowa i bazylia", "Trawa cytrynowa i galangal"]),
    "kuh_0018": ("Papryka słodka", ["Szafran nitkowy", "Sumak mielony", "Kmin rzymski"]),
    "kuh_0020": ("Chaczapuri", ["Chinkali", "Lobio", "Saciwi"]),
    "kuh_0022": ("Z japońskiej śliwki ume", ["Z kwiatów wiśni sakura", "Z cytrusa yuzu", "Z owoców granatu"]),
    "st_006": ("Microsoft", ["Apple Inc.", "IBM Corp.", "Google LLC"]),
    "art_0016": ("Petersburg", ["Moskwa", "Kijów", "Ryga"]),
    "jez_0002": ("Triumf okupiony wielkimi stratami", ["Szybki triumf bez walki", "Wygrana dzięki podstępowi", "Zwycięstwo przez walkower"]),
    "jez_0004": ("Zagrożenie ukryte pod prezentem", ["Niezawodny sojusznik w bitwie", "Bardzo szybki posłaniec", "Twardy opór w oblężeniu"]),
    "jez_0006": ("Rozwiązać problem jednym cięciem", ["Zerwać wieloletnią przyjaźń", "Odłożyć decyzję na później", "Zaplątać się w kłamstwach"]),
    "jez_0007": ("Rzadkie, cenne książki lub rzeczy", ["Ludzie o wyjątkowej uczciwości", "Zimowe ptaki wędrowne", "Poważne błędy w druku"]),
    "jez_0008": ("Zestawienie sprzecznych pojęć", ["Powtórzenie tych samych słów", "Przesadnia w opisie zdarzeń", "Zdrobnienie nazwy własnej"]),
    "jez_0009": ("Wyraz czytany tak samo wspak", ["Wyraz o dwóch znaczeniach", "Rym na końcu każdego wersu", "Skrótowiec z pierwszych liter"]),
    "jez_0010": ("Wyraz z przestawionych liter", ["Słowo o przeciwnym znaczeniu", "Zapożyczenie z języka łacińskiego", "Wyraz dźwiękonaśladowczy"]),
    "jez_0011": ("Zbędne powtórzenie treści", ["Zgrabne porównanie poetyckie", "Dowcipna gra słów", "Celowy skrót myślowy"]),
    "jez_0016": ("Mówiący płynnie i przekonywająco", ["Niezwykle skromny i cichy", "Skryty i małomówny w grupie", "Bardzo łatwowierny i naiwny"]),
    "jez_0017": ("Krótkotrwały i ulotny", ["Niezwykle trwały", "Tajemniczy i mroczny", "Głośny i natarczywy"]),
    "jez_0018": ("Odkładanie obowiązków na później", ["Nadmierna dokładność w pracy", "Wczesne wstawanie każdego dnia", "Szybkie podejmowanie decyzji"]),
    "jez_0024": ("Podział na dwie przeciwne części", ["Chaos i brak porządku", "Trójstopniowa hierarchia władzy", "Ścisła współpraca grupowa"]),
    "jez_0026": ("Mylenie kolejności z przyczyną", ["Powtarzanie tezy w dowodzie", "Nadmierne uogólnienie faktów", "Powołanie się na autorytet"]),
    "jezh2_0007": ("Rzeczy nieuchwytne o dużej wadze", ["Drobne przedmioty codziennego użytku", "Nieprzewidziane wydatki budżetowe", "Dawne miary objętości zboża"]),
    "mot_0005": ("Korea Południowa", ["Japonia (Tokio)", "Chiny Ludowe", "Tajwan"]),
    "mot_0008": ("Wielka Brytania", ["Stany Zjednoczone", "Niemcy Zachodnie", "Francja"]),
    "mot_0009": ("Mercedes-Benz", ["BMW (Bawaria)", "Audi AG", "Lexus (Toyota)"]),
    "mot_0035": ("Harley-Davidson", ["Ducati Motor", "Kawasaki Heavy", "Triumph Motors"]),
    "moth2_0002": ("Mercedes-Benz", ["Porsche AG", "BMW Group", "Auto Union"]),
    "moth2_0006": ("Tunel Świętego Gotarda", ["Tunel Seikan (Japonia)", "Eurotunel (La Manche)", "Tunel bazowy Lötschberg"]),
    "prz_0004": ("Albatros wędrowny", ["Kondor wielki", "Pelikan różowy", "Łabędź niemy"]),
    "prz_0008": ("3", ["2", "4", "1"]),
    "prz_0012": ("Słoń afrykański", ["Żyrafa sawannowa", "Nosorożec biały", "Kaszalot spermacetowy"]),
    "prz_0013": ("Struś afrykański", ["Emu australijskie", "Kazuar hełmiasty", "Nandu szare"]),
    "prz_0015": ("Sekwoja wieczniezielona", ["Baobab afrykański", "Dąb szypułkowy", "Modrzew europejski"]),
    "prz_0019": ("Bóbr europejski", ["Piżmak amerykański", "Wydra europejska", "Świstak tatrzański"]),
    "prz_0029": ("Z kokonów jedwabnika", ["Z sieci pająków krzyżaków", "Z wosku pszczół miodnych", "Z skrzydeł motyli monarchów"]),
    "prz_0032": ("Borowik szlachetny", ["Pieprznik jadalny", "Maślak zwyczajny", "Koźlarz babka"]),
    "prz_0034": ("Puszcza Amazońska", ["Tajga syberyjska", "Las Kongijski", "Pampa argentyńska"]),
    "kos_0023": ("Sagittarius A*", ["Messier 87*", "Cygnus X-1", "TON 618"]),
    "eko_0002": ("Wzrost cen i spadek siły pieniądza", ["Spadek cen w sklepach", "Nagły wzrost bezrobocia", "Gwałtowny wzrost eksportu"]),
    "eko_0007": ("Narodowy Bank Polski", ["Ministerstwo Finansów", "Giełda Papierów Wartościowych", "Komisja Nadzoru Finansowego"]),
    "eko_0013": ("Niewinny do prawomocnego wyroku", ["Oskarżony musi dowieść niewinności", "Kara dotyczy całej rodziny", "Sąd wydaje wyrok bez rozprawy"]),
    "eko_0021": ("Korea Południowa", ["Japonia (Tokio)", "Chiny Ludowe", "Tajwan"]),
    "eko_0023": ("Europejski Bank Centralny", ["Bank Światowy", "Międzynarodowy Fundusz Walutowy", "Bank Anglii (Londyn)"]),
    "eko_0029": ("Jeden dostawca dominuje na rynku", ["Podział rynku między dwie firmy", "Zakaz handlu zagranicznego", "Stała obniżka cen detalicznych"]),
    "eko_0033": ("Równoważenie emisji CO₂ kompensacją", ["Całkowity zakaz używania prądu", "Zamknięcie wszystkich fabryk", "Podwojenie podatków ekologicznych"]),
    "eko_0035": ("Częścią zysku dla akcjonariuszy", ["Podatkiem od sprzedaży netto", "Kosztem kampanii reklamowej", "Karą umowną za opóźnienie"]),
    "ekoh2_0004": ("Frankfurt nad Menem", ["Bruksela (Belgia)", "Luksemburg", "Zurych (Szwajcaria)"]),
    "kpl_0015": ("Wielka Orkiestra Świątecznej Pomocy", ["Festiwal Pol'and'Rock", "Festiwal Open'er Gdynia", "Caritas Polska"]),
    "mil_0032": ("Krak des Chevaliers", ["Zamek w Malborku", "Twierdza Masada", "Twierdza w Akce"]),
    "mit_0015": ("Hefajstos", ["Ares", "Helios", "Pan"]),
}

def is_biased(opts, ai):
    ans = opts[ai]
    wrongs = [o for i, o in enumerate(opts) if i != ai]
    avg_w = sum(len(w) for w in wrongs) / len(wrongs)
    return len(ans) > avg_w * 1.9 and len(ans) >= 8

manifest = json.load(open(os.path.join(PUB_DATA_DIR, "manifest.json"), encoding="utf-8"))
paren_count = 0
override_count = 0

for p in manifest["packs"]:
    fn = p["file"]
    items = json.load(open(os.path.join(PUB_DATA_DIR, fn), encoding="utf-8"))
    changed = False
    for q in items:
        if q.get("type") != "mcq" or not isinstance(q.get("options"), list):
            continue
        ai = q["answer"]
        qid = q["id"]

        if qid in OVERRIDES:
            new_ans, new_wrongs = OVERRIDES[qid]
            old_ans = q["options"][ai]
            if new_wrongs is not None:
                # Reconstruct options keeping answer index
                opts = list(new_wrongs)
                opts.insert(ai, new_ans)
                q["options"] = opts
            else:
                q["options"][ai] = new_ans
            if old_ans != new_ans and old_ans not in (q.get("explanation") or ""):
                expl = (q.get("explanation") or "").strip()
                if "(" in old_ans and ")" in old_ans:
                    q["explanation"] = f"{expl} ({old_ans})".strip() if expl else old_ans
            override_count += 1
            changed = True
            continue

        if is_biased(q["options"], ai):
            ans = q["options"][ai]
            stripped = re.sub(r"\s*\([^)]*\)", "", ans).strip()
            wrongs_lower = [o.lower() for i, o in enumerate(q["options"]) if i != ai]
            if stripped != ans and len(stripped) >= 2 and stripped.lower() not in wrongs_lower:
                q["options"][ai] = stripped
                expl = (q.get("explanation") or "").strip()
                if ans not in expl:
                    q["explanation"] = f"{expl} Pełna nazwa: {ans}.".strip() if expl else f"Pełna nazwa: {ans}."
                paren_count += 1
                changed = True

    if changed:
        for d in (DATA_DIR, PUB_DATA_DIR):
            with open(os.path.join(d, fn), "w", encoding="utf-8") as f:
                json.dump(items, f, ensure_ascii=False, indent=2)

print(f"Parenthetical cleanups: {paren_count}, targeted overrides: {override_count}")
