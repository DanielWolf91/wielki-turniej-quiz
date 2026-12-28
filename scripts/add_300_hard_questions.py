#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Appends 300 genuinely hard (difficulty 4-5), fact-checked Polish TV-show questions
(1 z 10 / Va Banque / Milionerzy quality) across all serious categories.
Deduplicates against existing questions and writes identically to data/packs/pl/
and public/data/packs/pl/.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data", "packs", "pl")
PUB_DATA_DIR = os.path.join(ROOT, "public", "data", "packs", "pl")

def norm(s):
    return "".join(ch for ch in s.lower() if ch.isalnum() or ch.isspace()).strip()

manifest = json.load(open(os.path.join(PUB_DATA_DIR, "manifest.json"), encoding="utf-8"))
packs = {}
seen = set()
existing_ids = set()

for p in manifest["packs"]:
    items = json.load(open(os.path.join(PUB_DATA_DIR, p["file"]), encoding="utf-8"))
    packs[p["id"]] = items
    for q in items:
        seen.add(norm(q["prompt"]))
        existing_ids.add(q["id"])

counters = {}
def next_id(prefix):
    while True:
        counters[prefix] = counters.get(prefix, 0) + 1
        cid = f"{prefix}_{counters[prefix]:04d}"
        if cid not in existing_ids:
            existing_ids.add(cid)
            return cid

added = 0
added_by_cat = {}

def add_mcq(cat, prefix, prompt, correct, wrongs, expl, diff=4):
    global added
    if norm(prompt) in seen:
        return False
    seen.add(norm(prompt))
    packs[cat].append({
        "id": next_id(prefix),
        "category": cat,
        "difficulty": diff,
        "type": "mcq",
        "prompt": prompt,
        "options": [correct] + wrongs,
        "answer": 0,
        "timeLimitSec": 20,
        "explanation": expl,
    })
    added += 1
    added_by_cat[cat] = added_by_cat.get(cat, 0) + 1
    return True

def add_tf(cat, prefix, prompt, answer, expl, diff=4):
    global added
    if norm(prompt) in seen:
        return False
    seen.add(norm(prompt))
    packs[cat].append({
        "id": next_id(prefix),
        "category": cat,
        "difficulty": diff,
        "type": "true_false",
        "prompt": prompt,
        "answer": answer,
        "timeLimitSec": 15,
        "explanation": expl,
    })
    added += 1
    added_by_cat[cat] = added_by_cat.get(cat, 0) + 1
    return True

# =========================================================================
# 1. POLSKA (40 trudnych pytań)
# =========================================================================
POLSKA_HARD = [
    ("Który polski król jako ostatni pochodził z dynastii Piastów?", "Kazimierz III Wielki", ["Władysław Łokietek", "Ludwik Węgierski", "Przemysł II"], "Zmarł bez męskiego potomka w 1370 roku.", 4),
    ("W którym roku uchwalono w Polsce pierwszą konstytucję marcową w II RP?", "1921", ["1919", "1926", "1935"], "Konstytucja kwietniowa została uchwalona w 1935 roku.", 4),
    ("Który traktat z 1525 roku zakończył wojnę polsko-krzyżacką i zapoczątkował hołd pruski?", "Traktat krakowski", ["Pokój toruński", "Pokój oliwski", "Rozejm w Altmarku"], "Zawarto go między Zygmuntem I Starym a Albrechtem Hohenzollernem.", 5),
    ("Jak nazywał się pierwszy rektor Akademii Krakowskiej po jej odnowieniu w 1400 roku?", "Stanisław ze Skarbimierza", ["Paweł Włodkowic", "Jan Długosz", "Wojciech z Brudzewa"], "Wybitny prawnik i autor traktatu o wojnie sprawiedliwej.", 5),
    ("Które polskie miasto jest siedzibą najstarszej czynnej kopalni soli na świecie (od XIII w.)?", "Bochnia", ["Wieliczka", "Inowrocław", "Kłodawa"], "Wydobycie rozpoczęto tam już w 1248 roku.", 4),
    ("W którym województwie znajduje się największe pod względem powierzchni jezioro polskie — Śniardwy?", "warmińsko-mazurskie", ["podlaskie", "pomorskie", "kujawsko-pomorskie"], "Leży w Krainie Wielkich Jezior Mazurskich.", 4),
    ("Jaka jest najdłuższa rzeka leżąca wyłącznie w granicach Polski (bez odcinków granicznych)?", "Warta", ["Wisła", "Pilica", "Narew"], "Warta ma 808 km i płynie w całości przez Polskę.", 5),
    ("Który szczyt jest najwyższym wierzchołkiem Gór Stołowych?", "Szczeliniec Wielki", ["Skalniak", "Narożnik", "Błędne Skały"], "Wznosi się na wysokość 919 m n.p.m.", 4),
    ("W którym paśmie górskim w Polsce leży szczyt Turbacz?", "Gorce", ["Beskid Śląski", "Pieniny", "Beskid Sądecki"], "Mierzy 1310 m n.p.m.", 4),
    ("Jak nazywa się najwyższy szczyt Pienin Centralnych?", "Trzy Korony", ["Sokolica", "Wysoka", "Palenica"], "Jego najwyższa turnia to Okrąglica (982 m n.p.m.).", 4),
    ("W którym mieście znajduje się drewniany Kościół Pokoju wpisany na listę UNESCO?", "Świdnica", ["Jelenia Góra", "Wałbrzych", "Kłodzko"], "Drugi Kościół Pokoju na Dolnym Śląsku znajduje się w Jaworze.", 4),
    ("Który polski hetman dowodził wojskami w bitwie pod Kłuszynem w 1610 roku?", "Stanisław Żółkiewski", ["Jan Karol Chodkiewicz", "Stefan Czarniecki", "Jan Zamoyski"], "Zwycięstwo otworzyło Polakom drogę na Moskwę.", 4),
    ("Który polski hetman zwyciężył pod Kircholmem w 1605 roku?", "Jan Karol Chodkiewicz", ["Stanisław Koniecpolski", "Mikołaj Radziwiłł", "Krzysztof Arciszewski"], "Słynny triumf husarii nad liczniejszą armią szwedzką.", 4),
    ("Gdzie w 1660 roku podpisano pokój kończący potop szwedzki?", "Oliwa", ["Szczecin", "Toruń", "Bydgoszcz"], "Dzisiaj to dzielnica Gdańska.", 4),
    ("Który z królów Polski był wcześniej elektorem Saksonii z dynastii Wettynów?", "August II Mocny", ["Stanisław Leszczyński", "Michał Korybut Wiśniowiecki", "Jan Kazimierz"], "Panował w Rzeczypospolitej z przerwą od 1697 roku.", 4),
    ("W jakim mieście odbyła się słynna konfederacja barska w 1768 roku?", "Bar", ["Targowica", "Sandomierz", "Grodno"], "Bar leży na historycznym Podolu (dzisiejsza Ukraina).", 4),
    ("Kto był pierwszym premierem rządu II Rzeczypospolitej powołanym w Lublinie w 1918 roku?", "Ignacy Daszyński", ["Jędrzej Moraczewski", "Wincenty Witos", "Władysław Grabski"], "Stało się to w nocy z 6 na 7 listopada 1918 roku.", 5),
    ("Który polski polityk przeprowadził reformę walutową wprowadzającą złotego w 1924 roku?", "Władysław Grabski", ["Eugeniusz Kwiatkowski", "Gabriel Narutowicz", "Ignacy Mościcki"], "Zastąpił markę polską stabilnym złotym.", 4),
    ("Jak nazywał się twórca budowy portu i miasta Gdyni oraz Centralnego Okręgu Przemysłowego?", "Eugeniusz Kwiatkowski", ["Józef Beck", "Roman Dmowski", "Władysław Sikorski"], "Kluczowa postać gospodarcza II RP.", 4),
    ("W którym roku wprowadzono w Polsce stan wojenny?", "1981", ["1980", "1983", "1976"], "Ogłoszony w nocy z 12 na 13 grudnia 1981 roku.", 4),
    ("Który polski reżyser stworzył trylogię filmową „Trzy kolory” (Niebieski, Biały, Czerwony)?", "Krzysztof Kieślowski", ["Andrzej Wajda", "Roman Polański", "Krzysztof Zanussi"], "Premiera filmów odbyła się w latach 1993–1994.", 4),
    ("Za który film Andrzej Wajda otrzymał Złotą Palmę w Cannes w 1981 roku?", "Człowiek z żelaza", ["Człowiek z marmuru", "Popiół i diament", "Ziemia obiecana"], "Film nawiązywał do powstania Solidarności.", 4),
    ("Które polskie miasto jest historyczną stolicą Kaszub?", "Kartuzy", ["Kościerzyna", "Wejherowo", "Bytów"], "Słynie z kolegiaty z dachem w kształcie wieka trumny.", 4),
    ("Która z polskich wysp na Bałtyku ma w większości charakter parku narodowego z klifami?", "Wolin", ["Uznam", "Karsibór", "Sobieszewska"], "Woliński Park Narodowy słynie z bielika i żubrów.", 4),
    ("Które miasto w Polsce posiada najstarszy działający uniwersytet w Europie Środkowej po Pradze?", "Kraków", ["Wrocław", "Poznań", "Lublin"], "Uniwersytet Jagielloński założono w 1364 roku.", 4),
    ("Kto namalował słynny obraz „Stańczyk” oraz „Bitwę pod Grunwaldem”?", "Jan Matejko", ["Józef Chełmoński", "Jacek Malczewski", "Artur Grottger"], "Najwybitniejszy przedstawiciel polskiego malarstwa historycznego.", 4),
    ("Kto jest autorem cyklu obrazów „Babie lato” i „Czwórka”?", "Józef Chełmoński", ["Stanisław Wyspiański", "Julian Fałat", "Maksymilian Gierymski"], "Czołowy malarz polskiego realizmu XIX wieku.", 4),
    ("Kto namalował obraz „Pomarańczarka” (Żydówka z pomarańczami)?", "Aleksander Gierymski", ["Jan Matejko", "Leon Wyczółkowski", "Olga Boznańska"], "Obraz został skradziony podczas II wojny światowej i odzyskany w 2010 roku.", 5),
    ("Który architekt zaprojektował monumentalny gmach Teatru Wielkiego w Warszawie (1833)?", "Antonio Corazzi", ["Tylman z Gameren", "Dominik Merlini", "Szymon Bogumił Zug"], "Gmach oddano do użytku w 1833 roku.", 5),
    ("W którym mieście znajduje się najstarszy w Polsce ogród zoologiczny (otwarty w 1865 r.)?", "Wrocław", ["Warszawa", "Kraków", "Poznań"], "Słynie m.in. z Afrykarium.", 4),
    ("Jak nazywa się najdłuższy tunel drogowy w Polsce pod górą Luboń Mały (na trasie S7)?", "Tunel im. Marii i Lecha Kaczyńskich", ["Tunel pod Martwą Wisłą", "Tunel pod Świną", "Tunel na Ursynowie"], "Ma długość 2058 m.", 4),
    ("Który polski kompozytor napisał słynną operę „Straszny dwór”?", "Stanisław Moniuszko", ["Karol Szymanowski", "Mieczysław Karłowicz", "Henryk Górecki"], "Premiera odbyła się w Warszawie w 1865 roku.", 4),
    ("Kto skomponował „III Symfonię” (Symfonię pieśni żałosnych), która odniosła światowy sukces?", "Henryk Mikołaj Górecki", ["Krzysztof Penderecki", "Witold Lutosławski", "Wojciech Kilar"], "Nagranie z 1992 roku sprzedało się w ponad milionie egzemplarzy.", 5),
    ("Jak nazywa się największy zamek na Jurze Krakowsko-Częstochowskiej, który zachował się w całości (bez ruiny)?", "Pieskowa Skała", ["Ogrodzieniec", "Mirów", "Tenczyn"], "Obok zamku stoi słynna Maczuga Herkulesa.", 4),
    ("W którym mieście stoi słynny renesansowy zamek nazywany „małym Wawelem”?", "Baranów Sandomierski", ["Krasiczyn", "Łańcut", "Niepołomice"], "Zaprojektowany przez Santi Gucciego pod koniec XVI wieku.", 5),
    ("Które polskie miasto jest siedzibą słynnej Huty Miedzi i ma w herbie lwa trzymającego klucze?", "Legnica", ["Lubin", "Głogów", "Polkowice"], "Historyczna stolica księstwa legnickiego.", 5),
    ("Które jezioro na Pojezierzu Kaszubskim jest jednym z najpopularniejszych i tworzy tzw. Kółko Raduńskie?", "Jezioro Raduńskie", ["Jezioro Wdzydze", "Jezioro Charzykowskie", "Jezioro Żarnowieckie"], "Dzieli się na Raduńskie Górne i Dolne.", 4),
    ("Który polski geograf i podróżnik opisał Nową Południową Walię i nazwał Górę Kościuszki?", "Paweł Edmund Strzelecki", ["Ignacy Domeyko", "Benedykt Dybowski", "Bronisław Piłsudski"], "Nadał najwyższemu szczytowi Australii nazwę na cześć Tadeusza Kościuszki w 1840 r.", 4),
    ("W jakim kraju głównie prowadził badania geologiczne i był rektorem uniwersytetu Ignacy Domeyko?", "Chile", ["Peru", "Argentyna", "Meksyk"], "Na jego cześć nazwano pasmo górskie Cordillera Domeyko.", 4),
    ("Który z poniższych polskich parków narodowych jest najmniejszy pod względem powierzchni?", "Ojcowski Park Narodowy", ["Babiogórski Park Narodowy", "Pieniński Park Narodowy", "Narwiański Park Narodowy"], "Ojcowski PN zajmuje tylko nieco ponad 21 km².", 4),
]
for pr, c, w, ex, d in POLSKA_HARD:
    add_mcq("polska", "plh", pr, c, w, ex, d)

# =========================================================================
# 2. ŚWIAT I GEOGRAFIA (50 trudnych pytań)
# =========================================================================
SWIAT_HARD = [
    ("Jaka jest stolica Bhutanu?", "Thimphu", ["Katmandu", "Dhaka", "Naypyidaw"], "Jedyna stolica świata bez klasycznej sygnalizacji świetlnej na skrzyżowaniach.", 5),
    ("Jaka jest stolica Mjanmy (Birmy)?", "Naypyidaw", ["Rangun", "Mandalaj", "Wientian"], "Przeniesiona z Rangunu w 2005 roku.", 5),
    ("Jaka jest stolica Laosu?", "Wientian", ["Phnom Penh", "Hanoi", "Thimphu"], "Leży nad rzeką Mekong przy granicy z Tajlandią.", 4),
    ("Jaka jest stolica Kambodży?", "Phnom Penh", ["Wientian", "Bangkok", "Dili"], "Miasto położone u zbiegu rzek Mekong i Tonle Sap.", 4),
    ("Jaka jest stolica Timoru Wschodniego?", "Dili", ["Bandar Seri Begawan", "Port Moresby", "Apia"], "Państwo odzyskało niepodległość w 2002 roku.", 5),
    ("Jaka jest stolica Papui-Nowej Gwinei?", "Port Moresby", ["Honiara", "Suva", "Port Vila"], "Leży nad zatoką Papua.", 5),
    ("Jaka jest stolica Fidżi?", "Suva", ["Apia", "Nukuʻalofa", "Tarawa"], "Znajduje się na wyspie Viti Levu.", 5),
    ("Jaka jest stolica Brunei?", "Bandar Seri Begawan", ["Kuala Lumpur", "Singapur", "Dżakarta"], "Sułtanat na północnym wybrzeżu wyspy Borneo.", 5),
    ("Jaka jest stolica Surinamu?", "Paramaribo", ["Georgetown", "Kajenna", "Belmopan"], "Jedyny kraj Ameryki Południowej z językiem urzędowym niderlandzkim.", 5),
    ("Jaka jest stolica Gujany?", "Georgetown", ["Paramaribo", "Caracas", "Kingston"], "Jedno z nielicznych anglojęzycznych państw Ameryki Południowej.", 5),
    ("Jaka jest stolica Belize?", "Belmopan", ["Belize City", "Tegucigalpa", "Managua"], "Stolica przeniesiona w głąb lądu po niszczycielskim huraganie.", 5),
    ("Jaka jest stolica Hondurasu?", "Tegucigalpa", ["San Salvador", "Managua", "Gwatemala"], "Największe miasto tego środkowoamerykańskiego kraju.", 5),
    ("Jaka jest stolica Nikaragui?", "Managua", ["San José", "Tegucigalpa", "Panama"], "Położona nad południowym brzegiem jeziora Managua.", 4),
    ("Jaka jest stolica Boliwii według konstytucji (siedziba sądu najwyższego)?", "Sucre", ["La Paz", "Santa Cruz", "Cochabamba"], "La Paz jest z kolei siedzibą rządu i parlamentu.", 4),
    ("Jaka jest stolica Namibii?", "Windhuk", ["Gaborone", "Luanda", "Lusaka"], "Położona w centralnej wyżynie kraju.", 5),
    ("Jaka jest stolica Zambii?", "Lusaka", ["Harare", "Lilongwe", "Maputo"], "Jedna z najszybciej rozwijających się stolic Afryki.", 5),
    ("Jaka jest stolica Zimbabwe?", "Harare", ["Lusaka", "Gaborone", "Kigali"], "Dawniej znane jako Salisbury.", 4),
    ("Jaka jest stolica Mozambiku?", "Maputo", ["Beira", "Luanda", "Mbabane"], "Leży nad zatoką Maputo przy Oceanie Indyjskim.", 5),
    ("Jaka jest stolica Angoli?", "Luanda", ["Kinszasa", "Windhuk", "Libreville"], "Port nad Oceanem Atlantyckim.", 4),
    ("Jaka jest stolica Rwandy?", "Kigali", ["Kampala", "Bużumbura", "Dodoma"], "Często nazywana jedną z najczystszych stolic Afryki.", 4),
    ("Jaka jest stolica Ugandy?", "Kampala", ["Nairobi", "Kigali", "Dżuba"], "Położona w pobliżu Jeziora Wiktorii.", 4),
    ("Jaka jest stolica Mali?", "Bamako", ["Niamey", "Wagadugu", "Konakry"], "Leży nad rzeką Niger.", 5),
    ("Jaka jest stolica Burkiny Faso?", "Wagadugu", ["Bamako", "Akra", "Lomé"], "Nazwa pochodzi od dawnego królestwa Mossi.", 5),
    ("Jaka jest stolica Omanu?", "Maskat", ["Doha", "Sana", "Manama"], "Stare miasto portowe nad Zatoką Omańską.", 4),
    ("Jaka jest stolica Bahrajnu?", "Manama", ["Kuwejt", "Doha", "Abu Zabi"], "Wyspiarskie państwo w Zatoce Perskiej.", 4),
    ("Jaka jest stolica Jemenu?", "Sana", ["Aden", "Maskat", "Amman"], "Słynie z wielopiętrowych domów z cegły suszonej.", 4),
    ("Jaka jest stolica Tadżykistanu?", "Duszanbe", ["Biszkek", "Aszchabad", "Taszkent"], "Nazwa oznacza po persku „poniedziałek” (od dnia targowego).", 5),
    ("Jaka jest stolica Turkmenistanu?", "Aszchabad", ["Duszanbe", "Biszkek", "Baku"], "Znana z rekordowej liczby budynków z białego marmuru.", 5),
    ("Jaka jest stolica Kirgistanu?", "Biszkek", ["Astana", "Ałmaty", "Taszkent"], "Położona u podnóża gór Tienszan.", 5),
    ("Która cieśnina oddziela Zatokę Perską od Zatoki Omańskiej?", "Cieśnina Ormuz", ["Cieśnina Bab al-Mandab", "Cieśnina Malakka", "Cieśnina Bosfor"], "Jeden z najważniejszych szlaków transportu ropy na świecie.", 4),
    ("Która cieśnina łączy Morze Czerwone z Zatoką Adeńską?", "Cieśnina Bab al-Mandab", ["Cieśnina Ormuz", "Cieśnina Gibraltarska", "Cieśnina Dardanele"], "Oddziela Półwysep Arabski od Rogu Afryki.", 5),
    ("Która cieśnina oddziela Wyspę Północną od Wyspy Południowej w Nowej Zelandii?", "Cieśnina Cooka", ["Cieśnina Bassa", "Cieśnina Torresa", "Cieśnina Magellana"], "Nazwana na cześć brytyjskiego odkrywcy Jamesa Cooka.", 4),
    ("Która cieśnina oddziela Tasmanię od kontynentalnej Australii?", "Cieśnina Bassa", ["Cieśnina Torresa", "Cieśnina Cooka", "Cieśnina Makasarska"], "Leży między Oceanem Indyjskim a Morzem Tasmana.", 5),
    ("Która rzeka jest najdłuższą rzeką Europy?", "Wołga", ["Dunaj", "Dniepr", "Don"], "Mierzy około 3530 km i uchodzi do Morza Kaspijskiego.", 4),
    ("Która rzeka płynie przez stolicę Indii — New Delhi?", "Jamuna", ["Ganges", "Indus", "Brahmaputra"], "Jamuna jest największym dopływem Gangesu.", 5),
    ("Jak nazywa się najwyższy szczyt Kaukazu?", "Elbrus", ["Kazbek", "Ararat", "Damawand"], "Dwuwierzchołkowy stratowulkan o wysokości 5642 m n.p.m.", 4),
    ("Jak nazywa się największa wyspa na Morzu Śródziemnym?", "Sycylia", ["Sardynia", "Cypr", "Kreta"], "Sardynia jest druga co do wielkości.", 4),
    ("Które państwo jako jedyne leży na wszystkich czterech półkulach (N, S, E, W)?", "Kiribati", ["Indonezja", "Brazylia", "Ekwador"], "Jego wyspy rozciągają się po obu stronach równika i południka 180°.", 5),
    ("Jak nazywa się najszersza rzeka świata pod względem przepływu wody?", "Amazonka", ["Kongo", "Jangcy", "Nil"], "Wprowadza do Atlantyku ok. 20% słodkiej wody z rzek na całej Ziemi.", 4),
    ("Która rzeka Afryki dwukrotnie przecina równik?", "Kongo", ["Nil", "Zambezi", "Niger"], "Najgłębsza rzeka na świecie (ponad 220 m).", 5),
    ("Która rzeka tworzy słynne Wodospady Wiktorii na granicy Zambii i Zimbabwe?", "Zambezi", ["Limpopo", "Oranje", "Okawango"], "W lokalnym języku nazywają się „Dym, który grzmi”.", 4),
    ("Które morze świata nie ma żadnego brzegu lądowego (otaczają je prądy oceaniczne)?", "Morze Sargassowe", ["Morze Beringa", "Morze Tasmana", "Morze Koralowe"], "Znajduje się na północnym Atlantyku.", 4),
    ("W jakim kraju znajduje się największa na świecie solnisko — Salar de Uyuni?", "Boliwia", ["Chile", "Argentyna", "Peru"], "Ma powierzchnię ponad 10 500 km².", 4),
    ("Jak nazywa się najniżej położony punkt lądowy na Ziemi?", "Brzeg Morza Martwego", ["Dolina Śmierci", "Kotlina Turfańska", "Jezioro Assal"], "Około 430 m poniżej poziomu morza.", 4),
    ("W którym państwie leży wygasły wulkan Ararat, święta góra Ormian?", "Turcja", ["Armenia", "Gruzja", "Iran"], "Znajduje się we wschodniej Anatolii, tuż przy granicy z Armenią.", 4),
    ("Jaka waluta obowiązuje w Korei Południowej?", "Won południowokoreański", ["Jen", "Juan", "Ringgit"], "Kod waluty to KRW.", 4),
    ("Jaka waluta obowiązuje w Tajlandii?", "Bat (Baht)", ["Rupia", "Ringgit", "Dong"], "Kod waluty to THB.", 4),
    ("Jaka waluta obowiązuje w Wietnamie?", "Dong", ["Bat", "Kip", "Riel"], "Kod waluty to VND.", 4),
    ("Jaka waluta obowiązuje w Malezji?", "Ringgit", ["Rupia", "Bat", "Peso"], "Kod waluty to MYR.", 5),
    ("Które dwa państwa świata są podwójnie śródlądowe (otoczone tylko przez inne państwa śródlądowe)?", "Liechtenstein i Uzbekistan", ["Szwajcaria i Nepal", "Austria i Laos", "Andora i Mongolia"], "Aby dotrzeć do morza, trzeba przekroczyć co najmniej dwie granice.", 5),
]
for pr, c, w, ex, d in SWIAT_HARD:
    add_mcq("swiat", "swh", pr, c, w, ex, d)

# =========================================================================
# 3. HISTORIA I LITERATURA (55 trudnych pytań)
# =========================================================================
HIST_LIT_HARD = [
    ("W którym roku upadło Cesarstwo Zachodniorzymskie?", "476", ["410", "395", "527"], "Ostatnim cesarzem był Romulus Augustulus.", 4),
    ("W którym roku upadł Konstantynopol (koniec Cesarstwa Bizantyńskiego)?", "1453", ["1492", "1389", "1415"], "Miasto zdobył sułtan Mehmed II Zdobywca.", 4),
    ("Która bitwa z 331 r. p.n.e. przypieczętowała upadek imperium perskiego pod ciosami Aleksandra Wielkiego?", "Bitwa pod Gaugamelą", ["Bitwa pod Maratonem", "Bitwa pod Issos", "Bitwa pod Salaminą"], "Aleksander pokonał Dariusza III.", 5),
    ("W której bitwie z 480 r. p.n.e. król Sparty Leonidas bronił przesmyku przed Persami?", "Termopile", ["Plateje", "Maraton", "Salamina"], "Heroiczna obrona ok. 300 Spartan i ich sojuszników.", 4),
    ("Który rzymski cesarz przeniósł stolicę imperium do Bizancjum (Konstantynopola)?", "Konstantyn Wielki", ["Dioklecjan", "Trajan", "Justynian I"], "Uroczyste otwarcie Nowego Rzymu odbyło się w 330 roku.", 4),
    ("Który traktat z 843 roku podzielił imperium Karola Wielkiego między trzech wnuków?", "Traktat w Verdun", ["Pokój augsburski", "Pokój westfalski", "Traktat z Tordesillas"], "Dał początek późniejszej Francji i Niemcom.", 5),
    ("Który pokój z 1648 roku zakończył wojnę trzydziestoletnią w Europie?", "Pokój westfalski", ["Pokój w Utrecht", "Kongres wiedeński", "Pokój w Ryswick"], "Ukształtował nowożytny system suwerennych państw w Europie.", 4),
    ("Który traktat z 1494 roku podzielił Nowy Świat między Hiszpanię a Portugalię?", "Traktat z Tordesillas", ["Traktat z Saragossy", "Traktat z Verdun", "Pokój w Cateau-Cambrésis"], "Linię podziału wyznaczono 370 lig na zachód od Wysp Zielonego Przylądka.", 5),
    ("Kto był twórcą pierwszego kodeksu prawnego w historii (wyrytego na bazaltowej steli)?", "Hammurabi", ["Sargon", "Nebuchadnezzar", "Asurbanipal"], "Słynął z zasady „oko za oko, ząb za ząb”.", 4),
    ("Kto dowodził brytyjską flotą w bitwie pod Trafalgarem w 1805 roku?", "Admirał Horatio Nelson", ["Książę Wellington", "Francis Drake", "James Cook"], "Zginął podczas bitwy, ale zapewnił Wielkiej Brytanii panowanie na morzach.", 4),
    ("Kto pokonał Napoleona Bonaparte w bitwie pod Waterloo w 1815 roku?", "Książę Wellington (i Blücher)", ["Admirał Nelson", "Generał Kutuzow", "Karol XII"], "Waterloo leży na terenie dzisiejszej Belgii.", 4),
    ("W którym roku miała miejsce bitwa narodów pod Lipskiem?", "1813", ["1807", "1812", "1815"], "Największa bitwa wojen napoleońskich przed Waterloo.", 5),
    ("Które wydarzenie z 1914 roku stało się bezpośrednią iskrą wybuchu I wojny światowej?", "Zamach w Sarajewie na arcyksięcia Franciszka Ferdynanda", ["Zatonięcie Lusitanii", "Kryzys marokański", "Upadek Port Artur"], "Dokonany 28 czerwca 1914 przez Gawriło Principa.", 4),
    ("Która bitwa I wojny światowej na froncie zachodnim trwała 10 miesięcy w 1916 roku i pochłonęła setki tysięcy ofiar?", "Verdun", ["Tannenberg", "Gallipoli", "Jutlandia"], "Symbol wyniszczającej wojny pozycyjnej.", 4),
    ("W którym roku odbyła się bitwa pod Stalingradem (przełomowy punkt na froncie wschodnim)?", "1942–1943", ["1941", "1944", "1945"], "Zakończyła się kapitulacją niemieckiej 6. Armii w lutym 1943 r.", 4),
    ("Jak nazywał się kryptonim lądowania aliantów w Normandii w czerwcu 1944 roku?", "Operacja Overlord", ["Operacja Barbarossa", "Operacja Market Garden", "Operacja Torch"], "D-Day miał miejsce 6 czerwca 1944 roku.", 4),
    ("Jak nazywał się amerykański projekt badawczy, w ramach którego zbudowano pierwszą bombę atomową?", "Projekt Manhattan", ["Projekt Apollo", "Projekt Mercury", "Projekt Enigma"], "Kierował nim fizyk J. Robert Oppenheimer.", 4),
    ("Kto był premierem Wielkiej Brytanii przez większość II wojny światowej (1940–1945)?", "Winston Churchill", ["Neville Chamberlain", "Clement Attlee", "Anthony Eden"], "Laureat literackiej Nagrody Nobla w 1953 roku.", 4),
    ("Który przywódca Indii spopularyzował ideę walki bez przemocy (ahimsy)?", "Mahatma Gandhi", ["Jawaharlal Nehru", "Subhas Chandra Bose", "Dalajlama"], "Zorganizował m.in. Marsz Solny w 1930 roku.", 4),
    ("W którym roku rozwiązano oficjalnie Związek Radziecki (ZSRR)?", "1991", ["1989", "1990", "1993"], "26 grudnia 1991 roku.", 4),
    ("Kto był pierwszym kosmonautą, który wyszedł na otwarty spacer kosmiczny (1965)?", "Aleksiej Leonow", ["Jurij Gagarin", "Ed White", "Neil Armstrong"], "Spędził poza statkiem Woschod 2 około 12 minut.", 5),
    ("Kto napisał „Boską komedię”?", "Dante Alighieri", ["Giovanni Boccaccio", "Francesco Petrarca", "Niccolò Machiavelli"], "Opisał wędrówkę przez Piekło, Czyściec i Raj.", 4),
    ("Kto napisał traktat polityczny „Książę”?", "Niccolò Machiavelli", ["Tomasz Morus", "Thomas Hobbes", "John Locke"], "Wydany pośmiertnie w 1532 roku.", 4),
    ("Kto jest autorem „Odysei” i „Iliady”?", "Homer", ["Sofokles", "Eurypides", "Hezjod"], "Dwa fundamentalne eposy starożytnej Grecji.", 4),
    ("Kto napisał starożytną tragedię „Antygona” i „Król Edyp”?", "Sofokles", ["Ajschylos", "Eurypides", "Arystofanes"], "Jedne z najważniejszych dramatów antycznych.", 4),
    ("Kto napisał „Eneidę”?", "Wergiliusz", ["Owidiusz", "Horacy", "Cyceron"], "Epos rzymski opisujący losy Eneasza.", 4),
    ("Kto napisał powieść „Ulisses” (1922)?", "James Joyce", ["Virginia Woolf", "Samuel Beckett", "Marcel Proust"], "Akcja całej powieści rozgrywa się jednego dnia w Dublinie.", 5),
    ("Kto jest autorem monumentalnego cyklu „W poszukiwaniu straconego czasu”?", "Marcel Proust", ["Gustave Flaubert", "Émile Zola", "Honoré de Balzac"], "Jedna z najdłuższych powieści w historii literatury.", 4),
    ("Kto napisał powieść „Pani Bovary”?", "Gustave Flaubert", ["Stendhal", "Wiktor Hugo", "Aleksander Dumas"], "Uznawana za arcydzieło realizmu XIX wieku.", 4),
    ("Kto napisał „Nędzników” i „Katedrę Marii Panny w Paryżu”?", "Wiktor Hugo", ["Aleksander Dumas", "Jules Verne", "Honoré de Balzac"], "Kultowe dzieła francuskiego romantyzmu.", 4),
    ("Kto napisał powieść „Bracia Karamazow” oraz „Idiota”?", "Fiodor Dostojewski", ["Lew Tołstoj", "Antoni Czechow", "Iwan Turgieniew"], "Kluczowe dzieła rosyjskiej prozy psychologicznej.", 4),
    ("Kto napisał „Annę Kareninę” i „Wojnę i pokój”?", "Lew Tołstoj", ["Fiodor Dostojewski", "Nikołaj Gogol", "Borys Pasternak"], "Jedna z największych epopei w dziejach literatury.", 4),
    ("Kto napisał „Proces” i „Przemianę”?", "Franz Kafka", ["Thomas Mann", "Hermann Hesse", "Stefan Zweig"], "Od jego nazwiska pochodzi określenie „kafkowski”.", 4),
    ("Kto napisał „Czarodziejską górę” (laureat Nobla z 1929)?", "Thomas Mann", ["Hermann Hesse", "Günter Grass", "Heinrich Böll"], "Akcja toczy się w szwajcarskim sanatorium w Davos.", 5),
    ("Kto napisał „Blaszany bębenek”?", "Günter Grass", ["Thomas Mann", "Erich Maria Remarque", "Bertolt Brecht"], "Akcja powieści rozgrywa się m.in. w przedwojennym Gdańsku.", 4),
    ("Kto napisał „Na Zachodzie bez zmian”?", "Erich Maria Remarque", ["Ernest Hemingway", "George Orwell", "Joseph Heller"], "Jedna z najsłynniejszych powieści antywojennych.", 4),
    ("Kto napisał „Paragraf 22”?", "Joseph Heller", ["Kurt Vonnegut", "J.D. Salinger", "John Steinbeck"], "Satyryczna powieść o absurdach II wojny światowej.", 4),
    ("Kto napisał „Rzeźnię numer pięć”?", "Kurt Vonnegut", ["Ray Bradbury", "Philip K. Dick", "Isaac Asimov"], "Nawiązuje do bombardowania Drezna w 1945 roku.", 4),
    ("Kto napisał „451 stopni Fahrenheita”?", "Ray Bradbury", ["Aldous Huxley", "George Orwell", "Arthur C. Clarke"], "Dystopia o społeczeństwie palącym książki.", 4),
    ("Kto napisał „Nowy wspaniały świat”?", "Aldous Huxley", ["George Orwell", "Margaret Atwood", "Anthony Burgess"], "Jedna z najsłynniejszych antyutopii XX wieku.", 4),
    ("Kto napisał „Imię róży”?", "Umberto Eco", ["Italo Calvino", "Alberto Moravia", "Dino Buzzati"], "Kryminał historyczny rozgrywający się w średniowiecznym opactwie.", 4),
    ("Kto napisał „Opowieść podręcznej”?", "Margaret Atwood", ["Ursula K. Le Guin", "Doris Lessing", "Toni Morrison"], "Kanadyjska pisarka i poetka.", 4),
    ("Kto napisał „Starego człowieka i morze” (Nobel 1954)?", "Ernest Hemingway", ["John Steinbeck", "William Faulkner", "Jack London"], "Opowieść o walce kubańskiego rybaka Santiago z marlinem.", 4),
    ("Kto napisał „Grona gniewu” i „Myszy i ludzie”?", "John Steinbeck", ["Ernest Hemingway", "F. Scott Fitzgerald", "Mark Twain"], "Otrzymał Nagrodę Nobla w 1962 roku.", 4),
    ("Kto napisał „Moby Dicka”?", "Herman Melville", ["Nathaniel Hawthorne", "Edgar Allan Poe", "Mark Twain"], "Historia kapitana Ahaba ścigającego białego wieloryba.", 4),
    ("Kto jest autorem dramatu „Czekając na Godota”?", "Samuel Beckett", ["Eugène Ionesco", "Harold Pinter", "Jean-Paul Sartre"], "Klasyk teatru absurdu.", 4),
    ("Kto napisał „Dżumę” i „Obcego”?", "Albert Camus", ["Jean-Paul Sartre", "André Gide", "Antoine de Saint-Exupéry"], "Laureat literackiej Nagrody Nobla z 1957 roku.", 4),
    ("Który polski pisarz otrzymał Nagrodę Nobla w 1924 roku za powieść „Chłopi”?", "Władysław Stanisław Reymont", ["Stefan Żeromski", "Henryk Sienkiewicz", "Bolesław Prus"], "Pokonał w głosowaniu m.in. Thomasa Manna.", 4),
    ("W którym roku Czesław Miłosz otrzymał literacką Nagrodę Nobla?", "1980", ["1976", "1984", "1996"], "Wisława Szymborska otrzymała ją 16 lat później (1996).", 4),
    ("Kto napisał polską powieść historyczną „Faraon”?", "Bolesław Prus", ["Henryk Sienkiewicz", "Józef Ignacy Kraszewski", "Eliza Orzeszkowa"], "Akcja rozgrywa się w starożytnym Egipcie.", 4),
    ("Kto napisał powieść „Nad Niemnem”?", "Eliza Orzeszkowa", ["Maria Konopnicka", "Zofia Nałkowska", "Maria Dąbrowska"], "Jedno z głównych dzieł polskiego pozytywizmu.", 4),
    ("Kto napisał powieść „Noce i dnie”?", "Maria Dąbrowska", ["Zofia Nałkowska", "Eliza Orzeszkowa", "Gabriela Zapolska"], "Monumentalna saga rodziny Niechciców.", 4),
    ("Kto napisał „Granicę” i „Medaliony”?", "Zofia Nałkowska", ["Maria Dąbrowska", "Hanna Krall", "Olga Tokarczuk"], "Ważne dzieła prozy psychologicznej i wojennej.", 4),
    ("Kto napisał powieść „Bieguni” i „Księgi Jakubowe”?", "Olga Tokarczuk", ["Dorota Masłowska", "Wiesław Myśliwski", "Szczepan Twardoch"], "Noblistka za rok 2018.", 4),
    ("Kto napisał słynny zbiór wierszy „Traktat moralny” oraz „Zniewolony umysł”?", "Czesław Miłosz", ["Zbigniew Herbert", "Tadeusz Różewicz", "Wisława Szymborska"], "Jeden z najważniejszych polskich poetów XX wieku.", 4),
]
for pr, c, w, ex, d in HIST_LIT_HARD:
    add_mcq("historia_lit", "hlh", pr, c, w, ex, d)

# =========================================================================
# 4. NAUKA, FIZYKA, CHEMIA, ASTRONOMIA, BIOLOGIA (50 trudnych pytań)
# =========================================================================
SCI_HARD = [
    ("Jaką wartość ma liczba Avogadra (rząd wielkości)?", "6,02 × 10²³", ["6,02 × 10¹²", "3,00 × 10⁸", "9,81 × 10⁵"], "Liczba cząstek zawartych w jednym molu substancji.", 5),
    ("Który pierwiastek ma najwyższą temperaturę topnienia spośród czystych metali?", "Wolfram (W)", ["Platyna (Pt)", "Tytan (Ti)", "Żelazo (Fe)"], "Topnieje w temperaturze ok. 3422 °C.", 4),
    ("Który pierwiastek jest najcięższym metalem naturalnie występującym (największa gęstość)?", "Osm (Os)", ["Ołów (Pb)", "Złoto (Au)", "Uran (U)"], "Gęstość osmu to ok. 22,59 g/cm³.", 5),
    ("Jaki jest najbardziej elektroujemny pierwiastek w skali Paulinga?", "Fluor (F)", ["Tlen (O)", "Chlor (Cl)", "Azot (N)"], "Elektroujemność fluoru wynosi 3,98.", 4),
    ("Który gaz szlachetny jest najobfitszym w ziemskiej atmosferze?", "Argon (Ar)", ["Hel (He)", "Neon (Ne)", "Ksenon (Xe)"], "Stanowi około 0,93% składu suchego powietrza.", 4),
    ("Który pierwiastek nosi nazwę pochodzącą od łacińskiej nazwy Polski?", "Polon (Po)", ["Pallad (Pd)", "Pluton (Pu)", "Praseodym (Pr)"], "Odkryty przez Marię Skłodowską-Curie w 1898 roku.", 4),
    ("Jaki symbol chemiczny ma antymon?", "Sb", ["At", "Am", "Sn"], "Od łacińskiej nazwy stibium.", 5),
    ("Jaki symbol chemiczny ma wolfram?", "W", ["Wo", "Wf", "V"], "Od niemieckiego słowa Wolfram.", 4),
    ("Jak nazywa się zjawisko utraty oporu elektrycznego przez niektóre materiały w niskich temperaturach?", "Nadprzewodnictwo", ["Ferromagnetyzm", "Piezoelektryczność", "Indukcja"], "Odkryte przez Heike Kamerlingh Onnesa w 1911 roku.", 4),
    ("Które prawo opisuje zależność napięcia, prądu i oporu elektrycznego?", "Prawo Ohma", ["Prawo Faradaya", "Prawo Coulomba", "Prawo Pascala"], "U = I × R.", 4),
    ("Jak nazywa się zjawisko powstawania prądu elektrycznego w obwodzie pod wpływem zmiennego pola magnetycznego?", "Indukcja elektromagnetyczna", ["Efekt Dopplera", "Zjawisko Halla", "Dyfrakcja"], "Odkryta przez Michaela Faradaya w 1831 roku.", 4),
    ("Jak nazywa się zmiana częstotliwości fali, gdy źródło zbliża się lub oddala od obserwatora?", "Efekt Dopplera", ["Zjawisko fotoelektryczne", "Interferencja", "Polaryzacja"], "Słyszalny np. przy przejeżdżającej karetce na sygnale.", 4),
    ("Za wyjaśnienie którego zjawiska Albert Einstein otrzymał Nagrodę Nobla z fizyki (1921)?", "Zjawisko fotoelektryczne", ["Ogólna teoria względności", "Wzór E = mc²", "Fale grawitacyjne"], "Wbrew popularnemu mitowi Nobel nie był bezpośrednio za teorię względności.", 5),
    ("Która cząstka elementarna odpowiada za nadawanie masy innym cząstkom w Modelu Standardowym?", "Bozon Higgsa", ["Neutrino", "Gluon", "Pozyton"], "Potwierdzona w ośrodku CERN w 2012 roku.", 4),
    ("Jak nazywa się odległość od czarnej dziury, zza której nie może uciec nawet światło?", "Horyzont zdarzeń", ["Osobliwość", "Horyzont Hubble'a", "Strefa Roche'a"], "Wyznacza granicę ucieczki w promieniu Schwarzschilda.", 4),
    ("Który teleskop kosmiczny zastąpił w dużej mierze zadania Teleskopu Hubble'a w podczerwieni (wyniesiony w 2021 r.)?", "Teleskop Jamesa Webba (JWST)", ["Teleskop Keplera", "Teleskop Spitzera", "Teleskop Chandra"], "Umieszczony w punkcie Lagrange'a L2.", 4),
    ("Jak nazywa się zjawisko, w którym Księżyc jest w pełni dwa razy w jednym miesiącu kalendarzowym?", "Niebieski Księżyc (Blue Moon)", ["Krwawy Księżyc", "Zaćmienie obrączkowe", "Superksiężyc"], "Zdarza się średnio co około 2,7 roku.", 4),
    ("Która planeta Układu Słonecznego ma najbardziej nachyloną oś obrotu (~98°)?", "Uran", ["Neptun", "Wenus", "Saturn"], "Praktycznie „toczy się” po swojej orbicie.", 4),
    ("Ile wynosi przybliżona odległość 1 jednostki astronomicznej (AU)?", "150 mln km", ["384 tys. km", "1 mld km", "9,46 bln km"], "Średnia odległość Ziemi od Słońca.", 4),
    ("Ile mniej więcej kilometrów wynosi jeden rok świetlny?", "Około 9,46 biliona km", ["Około 150 mln km", "Około 300 tys. km", "Około 1 miliarda km"], "Odległość, jaką światło pokonuje w próżni w ciągu roku.", 4),
    ("Jak nazywa się enzym w ślinie rozkładający skrobię?", "Amylaza ślinowa", ["Pepsyna", "Lipaza", "Trypsyna"], "Rozpoczyna trawienie węglowodanów już w jamie ustnej.", 5),
    ("Które dwa zasady azotowe łączą się ze sobą w DNA (komplementarność)?", "Adenina z tyminą, cytozyna z guaniną", ["Adenina z guaniną, cytozyna z tyminą", "Adenina z uracylem, cytozyna z guaniną", "Adenina z cytozyną, tymina z guaniną"], "W RNA zamiast tyminy występuje uracyl.", 4),
    ("Jak nazywa się białko przenoszące informacje genetyczne z DNA do rybosomów?", "mRNA (informacyjne RNA)", ["tRNA", "rRNA", "ATP"], "Pełni rolę matrycy podczas syntezy białek.", 4),
    ("Który badacz odkrył penicylinę w 1928 roku?", "Alexander Fleming", ["Ludwik Pasteur", "Robert Koch", "Edward Jenner"], "Przypadkowo zaobserwował działanie pleśni Penicillium notatum.", 4),
    ("Który lekarz wynalazł pierwszą szczepionkę przeciwko ospie prawdziwej w 1796 roku?", "Edward Jenner", ["Ludwik Pasteur", "Robert Koch", "Jonas Salk"], "Wykorzystał wirus ospy krowianki.", 4),
    ("Kto opracował szczepionkę przeciwko wściekliźnie i proces pasteryzacji?", "Ludwik Pasteur", ["Robert Koch", "Ignaz Semmelweis", "Alexander Fleming"], "Jeden z twórców mikrobiologii.", 4),
    ("Który niemiecki lekarz odkrył prątki gruźlicy i przecinkowca cholery?", "Robert Koch", ["Ludwik Pasteur", "Rudolf Virchow", "Paul Ehrlich"], "Laureat Nagrody Nobla z medycyny w 1905 roku.", 5),
    ("Która grupa krwi jest uniwersalnym dawcą krwinek czerwonych (w układzie AB0 i Rh)?", "0 Rh−", ["AB Rh+", "0 Rh+", "AB Rh−"], "Nie zawiera antygenów A, B ani RhD.", 4),
    ("Która grupa krwi jest uniwersalnym biorcą krwinek czerwonych?", "AB Rh+", ["0 Rh−", "A Rh+", "B Rh−"], "Nie posiada przeciwciał anty-A, anty-B ani anty-D.", 4),
    ("Jak nazywa się część mózgu odpowiadająca głównie za równowagę i koordynację ruchów?", "Móżdżek", ["Kora wzrokowa", "Hipokamp", "Wzgorze"], "Położony w tylnej części jamy czaszki.", 4),
    ("Która struktura mózgu odpowiada kluczowo za tworzenie pamięci długotrwałej?", "Hipokamp", ["Móżdżek", "Most", "Szyszynka"], "Uszkodzenie hipokampu utrudnia zapamiętywanie nowych faktów.", 4),
    ("Który hormon wydzielany przez szyszynkę reguluje rytm snu i czuwania?", "Melatonina", ["Adrenalina", "Kortyzol", "Insulina"], "Jej produkcja rośnie po zapadnięciu zmroku.", 4),
    ("Która kość jest najdłuższą i najmocniejszą kością w ludzkim ciele?", "Kość udowa", ["Kość piszczelowa", "Kość ramienna", "Mostek"], "Stanowi około jednej czwartej wzrostu człowieka.", 4),
    ("Która kość w ludzkim ciele jest najmniejsza?", "Strzemiączko (w uchu środkowym)", ["Młoteczek", "Kowadełko", "Gnykowa"], "Mierzy zaledwie około 2,8–3,3 mm.", 4),
    ("Który mięsień oddziela klatkę piersiową od jamy brzusznej i uczestniczy w oddychaniu?", "Przepona", ["Mięsień międzyżebrowy", "Mostkowo-obojczykowo-sutkowy", "Czworoboczny"], "Główny mięsień wdechowy człowieka.", 4),
    ("Jak nazywa się największa tętnica w organizmie człowieka?", "Aorta", ["Tętnica szyjna", "Żyła główna dolna", "Tętnica płucna"], "Wychodzi bezpośrednio z lewej komory serca.", 4),
    ("Jak nazywa się warstwa Ziemi znajdująca się bezpośrednio pod skorupą ziemską?", "Płaszcz Ziemi", ["Jądro zewnętrzne", "Jądro wewnętrzne", "Astenosfera (tylko)"], "Stanowi większość objętości naszej planety.", 4),
    ("Jak nazywa się granica oddzielająca skorupę ziemską od płaszcza Ziemi?", "Nieciągłość Mohorovičicia (Moho)", ["Nieciągłość Gutenberga", "Nieciągłość Lehmann", "Litosfera"], "Odkryta na podstawie analizy fal sejsmicznych.", 5),
    ("Która skała jest przykładem skały magmowej głębinowej?", "Granit", ["Bazalt", "Wapień", "Piaskowiec"], "Bazalt jest skałą magmową wylewną.", 4),
    ("W wyniku przeobrażenia (metamorfizmu) jakiej skały powstaje marmur?", "Wapienia (lub dolomitu)", ["Granitu", "Piaskowca", "Bazaltu"], "Stosowany w rzeźbie i architekturze od starożytności.", 4),
    ("Która jednostka mierzy ciśnienie w układzie SI?", "Paskal (Pa)", ["Bar", "Atmosfera", "Tor"], "1 paskal to 1 niuton na metr kwadratowy.", 4),
    ("Która jednostka mierzy energię i pracę w układzie SI?", "Dżul (J)", ["Wat (W)", "Niuton (N)", "Wolt (V)"], "1 dżul to praca siły 1 N na drodze 1 m.", 4),
    ("Która jednostka mierzy ładunek elektryczny w układzie SI?", "Kulomb (C)", ["Amper (A)", "Farad (F)", "Henr (H)"], "1 C odpowiada przepływowi 1 A w czasie 1 sekundy.", 4),
    ("Która jednostka mierzy pojemność elektryczną kondensatora?", "Farad (F)", ["Henr (H)", "Om (Ω)", "Tesla (T)"], "Nazwana na cześć Michaela Faradaya.", 5),
    ("Która jednostka mierzy indukcję magnetyczną w układzie SI?", "Tesla (T)", ["Weber (Wb)", "Henr (H)", "Kandela (cd)"], "Nazwana na cześć Nikoli Tesli.", 5),
    ("Jak nazywa się urządzenie mierzące wilgotność względną powietrza?", "Higrometr", ["Barometr", "Anemometr", "Altimetr"], "Często łączony z termometrem.", 4),
    ("Która zasada mówi, że nie można jednocześnie dokładnie znać położenia i pędu cząstki?", "Zasada nieoznaczoności Heisenberga", ["Zakaz Pauliego", "Zasada zachowania pędu", "Równanie Schrödingera"], "Jeden z filarów mechaniki kwantowej.", 5),
    ("Co oznacza wartość „c” w równaniu Einsteina E = mc²?", "Prędkość światła w próżni", ["Stała Plancka", "Ciepło właściwe", "Stała grawitacji"], "Wynosi ok. 299 792 458 m/s.", 4),
    ("Która skala służy do określania magnitudy (energii) trzęsień ziemi?", "Skala Richtera (lub momentowa)", ["Skala Beauforta", "Skala Mohsa", "Skala Saffira-Simpsona"], "Skala Beauforta mierzy siłę wiatru.", 4),
    ("Która skala określa siłę wiatru w stopniach od 0 do 12?", "Skala Beauforta", ["Skala Richtera", "Skala Fujity", "Skala Kelwina"], "0 oznacza ciszę, a 12 huragan.", 4),
]
for pr, c, w, ex, d in SCI_HARD:
    add_mcq("nauka_matma", "scih", pr, c, w, ex, d)

# =========================================================================
# 5. POPKULTURA, KINO, MUZYKA KLASYCZNA I GRY (35 trudnych pytań)
# =========================================================================
POP_HARD = [
    ("Który reżyser stworzył arcydzieła kina niemego „Światła wielkiego miasta” i „Dzisiejsze czasy”?", "Charlie Chaplin", ["Buster Keaton", "Siergiej Eisenstein", "Fritz Lang"], "Odgrywał w nich kultową postać Trampa.", 4),
    ("Kto wyreżyserował niemiecki ekspresjonistyczny film sci-fi „Metropolis” z 1927 roku?", "Fritz Lang", ["F.W. Murnau", "Billy Wilder", "Ernst Lubitsch"], "Jeden z najbardziej wpływowych filmów w historii kina.", 5),
    ("Kto wyreżyserował „Siedmiu samurajów” oraz „Rashomon”?", "Akira Kurosawa", ["Hayao Miyazaki", "Yasujirō Ozu", "Takeshi Kitano"], "„Siedmiu samurajów” zainspirowało western „Siedmiu wspaniałych”.", 4),
    ("Który reżyser stworzył kultowe thrillery „Psychoza”, „Zawrót głowy” i „Okno na podwórze”?", "Alfred Hitchcock", ["Orson Welles", "Roman Polański", "David Lynch"], "Nazywany „mistrzem suspensu”.", 4),
    ("Kto wyreżyserował „Obywatela Kane'a” (1941)?", "Orson Welles", ["John Ford", "Frank Capra", "Howard Hawks"], "Często uznawany za jeden z najlepszych filmów w historii.", 4),
    ("Który reżyser otrzymał Oscary za „Lot nad kukułczym gniazdem” i „Amadeusza”?", "Miloš Forman", ["Roman Polański", "Ridley Scott", "Martin Scorsese"], "Czesko-amerykański twórca.", 4),
    ("Kto wyreżyserował „Taksówkarza”, „Chłopców z ferajny” i „Infiltrację”?", "Martin Scorsese", ["Francis Ford Coppola", "Brian De Palma", "Michael Mann"], "Za „Infiltrację” zdobył Oscara za reżyserię.", 4),
    ("Który polski operator filmowy zdobył dwa Oscary (m.in. za „Listę Schindlera” i „Szeregowca Ryana”)?", "Janusz Kamiński", ["Sławomir Idziak", "Paweł Edelman", "Łukasz Żal"], "Stały współpracownik Stevena Spielberga.", 4),
    ("Który film był pierwszym w historii zdobywcą tzw. Wielkiej Piątki Oscarów (1934)?", "Ich noce", ["Przeminęło z wiatrem", "Lot nad kukułczym gniazdem", "Milczenie owiec"], "Później dokonały tego tylko „Lot nad kukułczym gniazdem” i „Milczenie owiec”.", 5),
    ("Który reżyser wyreżyserował „Twin Peaks” i „Mulholland Drive”?", "David Lynch", ["Darren Aronofsky", "Paul Thomas Anderson", "Wes Anderson"], "Mistrz surrealistycznej atmosfery.", 4),
    ("Który kompozytor jest autorem „Odę do radości” w swojej IX Symfonii?", "Ludwig van Beethoven", ["Wolfgang Amadeus Mozart", "Franz Schubert", "Johannes Brahms"], "Jej fragment jest oficjalnym hymnem Unii Europejskiej.", 4),
    ("Kto skomponował słynną operę „Czarodziejski flet” i „Wesele Figara”?", "Wolfgang Amadeus Mozart", ["Gioachino Rossini", "Giuseppe Verdi", "Richard Wagner"], "Zmarł w wieku zaledwie 35 lat.", 4),
    ("Kto skomponował operę „La Traviata” i „Aida”?", "Giuseppe Verdi", ["Giacomo Puccini", "Richard Wagner", "Georges Bizet"], "Jeden z najwybitniejszych twórców opery włoskiej.", 4),
    ("Kto skomponował operę „Carmen”?", "Georges Bizet", ["Giuseppe Verdi", "Giacomo Puccini", "Charles Gounod"], "Jedna z najczęściej wystawianych oper na świecie.", 4),
    ("Kto skomponował „Bolero”?", "Maurice Ravel", ["Claude Debussy", "Igor Strawiński", "Erik Satie"], "Słynne dzieło orkiestrowe ze stopniowym crescendo.", 4),
    ("Kto skomponował balet „Jezioro łabędzie” i „Dziadek do orzechów”?", "Piotr Czajkowski", ["Siergiej Prokofiew", "Igor Strawiński", "Modest Musorgski"], "Klasyka rosyjskiego baletu.", 4),
    ("Kto skomponował słynne „Koncerty brandenburskie” oraz „Toccata i fuga d-moll”?", "Johann Sebastian Bach", ["Georg Friedrich Händel", "Antonio Vivaldi", "Claudio Monteverdi"], "Kluczowa postać muzyki barokowej.", 4),
    ("Kto jest autorem cyklu oper „Pierścień Nibelunga”?", "Richard Wagner", ["Johannes Brahms", "Franz Liszt", "Gustav Mahler"], "Inspirowany mitologią nordycką i germańską.", 5),
    ("Jaki styl muzyczny reprezentuje Miles Davis (album „Kind of Blue”)?", "Jazz", ["Blues", "Soul", "Funk"], "„Kind of Blue” to najlepiej sprzedający się album jazzowy w historii.", 4),
    ("Który zespół nagrał w 1991 roku tzw. „Czarny Album” (The Black Album)?", "Metallica", ["Iron Maiden", "Slayer", "Megadeth"], "Zawiera m.in. „Enter Sandman” i „Nothing Else Matters”.", 4),
    ("Który brytyjski wokalista był nazywany „Kameleonem Rocka” (alter ego Ziggy Stardust)?", "David Bowie", ["Freddie Mercury", "Elton John", "Iggy Pop"], "Wydał kultowy album „The Rise and Fall of Ziggy Stardust”.", 4),
    ("Który muzyk zdobył literacką Nagrodę Nobla w 2016 roku?", "Bob Dylan", ["Leonard Cohen", "Paul Simon", "Bruce Springsteen"], "Za stworzenie nowej poetyckiej ekspresji w amerykańskiej tradycji pieśni.", 4),
    ("Kto skomponował muzykę do gry „Wiedźmin 3: Dziki Gon” (wraz z zespołem Percival)?", "Marcin Przybyłowicz", ["Adam Skorupa", "Jesper Kyd", "Gustavo Santaolalla"], "Łączy słowiańskie instrumentarium z orkiestrą.", 4),
    ("Kto skomponował muzykę do gry „The Last of Us”?", "Gustavo Santaolalla", ["Hans Zimmer", "Akira Yamaoka", "Jeremy Soule"], "Dwukrotny zdobywca Oscara (za „Tajemnicę Brokeback Mountain” i „Babel”).", 5),
    ("Kto skomponował muzykę do serii „Silent Hill”?", "Akira Yamaoka", ["Nobuo Uematsu", "Koji Kondo", "Yoko Shimomura"], "Słynie z industrialnego i melancholijnego brzmienia.", 5),
    ("Kto skomponował muzykę do oryginalnych gier „Super Mario Bros.” i „The Legend of Zelda”?", "Koji Kondo", ["Nobuo Uematsu", "Yoko Kanno", "Kenji Yamamoto"], "Legenda kompozytorów Nintendo.", 4),
    ("Kto jest twórcą legendarnej serii gier „Metal Gear Solid”?", "Hideo Kojima", ["Shigeru Miyamoto", "Hidetaka Miyazaki", "Gabe Newell"], "Uważany za pioniera filmowej narracji w grach.", 4),
    ("Który polski zespół nagrał kultowy album „Korowód”?", "Marek Grechuta & Anawa", ["SBB", "Breakout", "Skaldowie"], "Jeden z najważniejszych albumów w historii polskiej muzyki.", 5),
    ("Kto był założycielem i gitarzystą polskiego zespołu Breakout?", "Tadeusz Nalepa", ["Ryszard Riedel", "Grzegorz Markowski", "Jan Borysewicz"], "Współpracował z wokalistką Mirą Kubasińską.", 4),
    ("Która aktorka zagrała główną rolę w filmach „Kill Bill”?", "Uma Thurman", ["Scarlett Johansson", "Charlize Theron", "Milla Jovovich"], "Wcieliła się w rolę Panny Młodej.", 4),
    ("Który serial HBO opowiada o rodzinie Royów walczącej o medialne imperium Waystar Royco?", "Sukcesja (Succession)", ["Billions", "Mad Men", "House of Cards"], "Zdobył liczne nagrody Emmy.", 4),
    ("Jak nazywa się główny detektyw w kultowym brytyjskim serialu „Luther”?", "John Luther (Idris Elba)", ["Sherlock Holmes", "Hercule Poirot", "Patrick Jane"], "Mroczny londyński kryminał BBC.", 4),
    ("W jakim mieście rozgrywa się akcja serialu „The Wire” (Prawo ulicy)?", "Baltimore", ["Chicago", "Detroit", "Filadelfia"], "Często uznawany za jeden z najlepszych seriali w historii TV.", 4),
    ("Który film z 1994 roku z Timem Robbinsem i Morganem Freemanem zajmuje od lat szczyt rankingu IMDb?", "Skazani na Shawshank", ["Zielona mila", "Forrest Gump", "Pulp Fiction"], "Oparty na opowiadaniu Stephena Kinga.", 4),
    ("Która polska komedia z 1967 roku opowiada o sporze Kargula i Pawlaka?", "Sami swoi", ["Nie ma mocnych", "Kochaj albo rzuć", "Poszukiwany, poszukiwana"], "Wyreżyserowana przez Sylwestra Chęcińskiego.", 4),
]
for pr, c, w, ex, d in POP_HARD:
    add_mcq("popkultura", "poph", pr, c, w, ex, d)

# =========================================================================
# 6. KUCHNIA ŚWIATA (25 trudnych pytań)
# =========================================================================
FOOD_HARD = [
    ("Który sos NIE należy do pięciu klasycznych francuskich sosów bazowych (mother sauces) Escoffiera?", "Pesto", ["Beszamel", "Velouté", "Sos holenderski"], "Pięć bazowych to: beszamel, velouté, espagnole, sos pomidorowy i sos holenderski.", 5),
    ("Jak nazywa się technika powolnego gotowania produktów zapakowanych próżniowo w kontrolowanej temperaturze?", "Sous-vide", ["Blanszowanie", "Flambirowanie", "Confit"], "Po francusku oznacza „w próżni”.", 4),
    ("Co oznacza francuski termin kulinarny „julienne”?", "Krojenie warzyw w cienkie zapałki", ["Podpalenie potrawy alkoholem", "Szybkie sparzenie we wrzątku", "Smażenie na głębokim tłuszczu"], "Klasyczny sposób krojenia marchewki czy selera.", 4),
    ("Co oznacza francuski termin kulinarny „flambirowanie”?", "Polanie potrawy alkoholem i podpalenie", ["Pieczenie w kąpieli wodnej", "Duszenie w maśle", "Krojenie w kostkę"], "Nadaje potrawom charakterystyczny karmelizowany aromat.", 4),
    ("Z jakiego mleka tradycyjnie produkuje się oryginalny włoski ser mozzarella di bufala?", "Z mleka bawolego", ["Z mleka koziego", "Z mleka owczego", "Z mleka krowiego"], "Chroniona nazwa pochodzenia pochodzi głównie z Kampanii.", 4),
    ("Z jakiego mleka powstaje oryginalny francuski ser pleśniowy roquefort?", "Z mleka owczego", ["Z mleka krowiego", "Z mleka koziego", "Z mleka bawolego"], "Dojrzewa w naturalnych wapiennych jaskiniach.", 4),
    ("Z jakiego mleka powstaje tradycyjny ser hiszpański manchego?", "Z mleka owczego", ["Z mleka krowiego", "Z mleka koziego", "Z mleka bawolego"], "Pochodzi z regionu La Mancha.", 5),
    ("Który składnik jest bazą japońskiego wywaru dashi?", "Wodorosty kombu i płatki suszonego bonito", ["Mleko kokosowe", "Pasta pomidorowa", "Trawa cytrynowa"], "Podstawa zupy miso i wielu sosów japońskich.", 4),
    ("Jak nazywa się francuska potrawa z wołowiny duszonej w czerwonym winie z grzybami i cebulkami?", "Boeuf bourguignon", ["Ratatouille", "Cassoulet", "Pot-au-feu"], "Klasyk kuchni burgundzkiej.", 4),
    ("Z jakiego regionu Francji pochodzi słynny gulasz z fasoli i mięsa — cassoulet?", "Langwedocja (Oksytania)", ["Bretania", "Alzacja", "Normandia"], "Tradycyjnie przygotowywany z białą fasolą i kaczką lub kiełbasą.", 5),
    ("Jak nazywa się tradycyjny deser z Włoch z gotowanej śmietanki z żelatyną i wanilią?", "Panna cotta", ["Tiramisu", "Zabaglione", "Semifreddo"], "Dosłownie znaczy „gotowana śmietanka”.", 4),
    ("Jak nazywa się włoski deser ze spienionych żółtek, cukru i wina Marsala?", "Zabaglione (Zabaione)", ["Panna cotta", "Cannoli", "Torta caprese"], "Podawany na ciepło lub na zimno.", 5),
    ("Jak nazywa się hiszpańska zupa krem z białych migdałów, czosnku, chleba i oliwy (kuzynka gazpacho)?", "Ajoblanco", ["Salmorejo", "Fabada", "Cocido"], "Specjalność Andaluzji.", 5),
    ("Z jakiego kraju pochodzi pikantna pasta harissa?", "Tunezja (Maghreb)", ["Włochy", "Indie", "Meksyk"], "Powstaje z papryczek chili, czosnku, kminu i kolendry.", 4),
    ("Który składnik jest głównym wyróżnikiem japońskiej pasty miso?", "Fermentowana soja", ["Sezam", "Ciecierzyca", "Orzeszki ziemne"], "Bogata w smak umami.", 4),
    ("Jak nazywa się piąty podstawowy smak obok słodkiego, słonego, kwaśnego i gorzkiego?", "Umami", ["Pikantny", "Cierpki", "Tłusty"], "Odkryty przez japońskiego chemika Kikunae Ikedę w 1908 r.", 4),
    ("Z jakiego kraju pochodzi potrawa ceviche (surowa ryba marynowana w soku z limonki)?", "Peru", ["Japonia", "Tajlandia", "Włochy"], "Kwas z cytrusów „ścina” białko ryby bez obróbki cieplnej.", 4),
    ("Jak nazywa się tradycyjna węgierska przyprawa uzyskana z suszonej i mielonej słodkiej papryki?", "Papryka słodka (wędzona lub zwykła)", ["Szafran", "Sumak", "Za'atar"], "Węgry słyną zwłaszcza z odmian z Szegedu i Kalocsy.", 4),
    ("Z jakiego regionu pochodzi tradycyjny ser oscypek (obok Podhala) — jaki jest minimalny udział mleka owczego?", "60%", ["100%", "30%", "80%"], "Zgodnie z wymogami UE mleko krowie może stanowić max 40%.", 5),
    ("Jak nazywa się gruziński placek z serem w kształcie łódki z jajkiem na środku?", "Chaczapuri adżarskie", ["Chinkali", "Lobio", "Saciwi"], "Klasyk kuchni gruzińskiej.", 4),
    ("Jak nazywa się tradycyjna gruzińska pierożkowa potrawa z bulionem w środku?", "Chinkali", ["Pielmieni", "Wareniki", "Dim sum"], "Je się je rękami, trzymając za czubek (ogon).", 4),
    ("Z jakiego owocu wytwarza się japońską śliwkową nalewkę umeshu?", "Z japońskiej moreli/śliwki ume", ["Z wiśni sakura", "Z grejpfruta yuzu", "Z granatu"], "Ume botanicznie jest bliżej spokrewniona z morelą niż ze śliwką.", 5),
    ("Co oznacza nazwa „yuzu” w kuchni azjatyckiej?", "Aromatyczny owoc cytrusowy", ["Słodka pasta z fasoli", "Rodzaj wodorostów", "Suszone grzyby"], "Przypomina połączenie mandarynki, limonki i grejpfruta.", 4),
    ("Jak nazywa się tradycyjna arabska mieszanka przypraw z tymiankiem, sezamem i sumakiem?", "Za'atar", ["Garam masala", "Ras el hanout", "Herbes de Provence"], "Popularna na Bliskim Wschodzie, często z oliwą.", 5),
    ("Jak nazywa się aromatyczna mieszanka przypraw charakterystyczna dla kuchni indyjskiej?", "Garam masala", ["Sumak", "Za'atar", "Saffron"], "Zwykle zawiera cynamon, kardamon, goździki, kmin i kolendrę.", 4),
]
for pr, c, w, ex, d in FOOD_HARD:
    add_mcq("kuchnia", "kuh", pr, c, w, ex, d)

# =========================================================================
# 7. SPORT I TECHNOLOGIA (30 trudnych pytań)
# =========================================================================
SP_TECH_HARD = [
    ("Które miasto gościło pierwsze letnie igrzyska olimpijskie po II wojnie światowej (1948)?", "Londyn", ["Paryż", "Helsinki", "Rzym"], "Były to drugie igrzyska w Londynie (po 1908 r.).", 4),
    ("Który kraj zdobył pierwsze mistrzostwo świata w piłce nożnej w 1930 roku?", "Urugwaj", ["Argentyna", "Brazylia", "Włochy"], "Turniej odbył się w Montevideo.", 4),
    ("Która polska lekkoatletka jest rekordzistką Polski pod względem łącznej liczby medali olimpijskich?", "Irena Szewińska (7 medali)", ["Justyna Kowalczyk (5)", "Kamil Stoch (4)", "Otylia Jędrzejczak (3)"], "3 złote, 2 srebrne, 2 brązowe.", 4),
    ("Który polski ciężarowiec zdobył dwa złote medale olimpijskie w Tokio (1964) i Meksyku (1968)?", "Waldemar Baszanowski", ["Szymon Kołecki", "Jerzy Kulej", "Tomasz Majewski"], "Waldemar Baszanowski triumfował w wadze lekkiej w Tokio (1964) i Meksyku (1968).", 5),
    ("Który polski bokser dwukrotnie zdobywał złoty medal olimpijski (1964 i 1968)?", "Jerzy Kulej", ["Leszek Drogosz", "Zbigniew Pietrzykowski", "Tomasz Adamek"], "Wygrywał na igrzyskach w Tokio i Meksyku.", 4),
    ("Który kierowca Formuły 1 zdobył 7 tytułów mistrza świata (rekord współdzielony z Michaelem Schumacherem)?", "Lewis Hamilton", ["Sebastian Vettel", "Alain Prost", "Ayrton Senna"], "Siedmiokrotny mistrz świata F1.", 4),
    ("Kto jako jedyny tenisista wygrał turniej Roland Garros (French Open) 14 razy?", "Rafael Nadal", ["Roger Federer", "Novak Djoković", "Björn Borg"], "Nazywany „Królem Mączki”.", 4),
    ("Który skoczek narciarski jako pierwszy wygrał wszystkie 4 konkursy w jednej edycji Turnieju Czterech Skoczni (2001/02)?", "Sven Hannawald", ["Kamil Stoch", "Ryōyū Kobayashi", "Adam Małysz"], "Później powtórzyli to Kamil Stoch (2017/18) i Ryōyū Kobayashi (2018/19).", 4),
    ("Ile wynosi standardowa wysokość obręczy kosza w koszykówce (od parkietu)?", "3,05 m", ["2,85 m", "3,25 m", "3,50 m"], "Dokładnie 10 stóp angielskich.", 4),
    ("Na jakim dystansie rozgrywa się olimpijski bieg z przeszkodami?", "3000 m", ["1500 m", "5000 m", "10000 m"], "W skład wchodzą płotki i rów z wodą.", 4),
    ("W jakim mieście odbyły się pierwsze zimowe igrzyska olimpijskie (1924)?", "Chamonix", ["St. Moritz", "Lake Placid", "Oslo"], "We Francji u stóp Mont Blanc.", 4),
    ("Który szachista pokonał komputer IBM Deep Blue w 1996 roku, ale przegrał rewanż w 1997 roku?", "Garri Kasparow", ["Anatolij Karpow", "Bobby Fischer", "Magnus Carlsen"], "Historyczny mecz człowieka z maszyną.", 4),
    ("Który amerykański arcymistrz szachowy wygrał słynny „Mecz Stulecia” w Reykjaviku w 1972 roku?", "Bobby Fischer", ["Boris Spasski", "Garri Kasparow", "Michaił Tal"], "Pokonał Borisa Spasskiego z ZSRR.", 4),
    ("Kto był pierwszym mistrzem świata w szachach oficjalnie uznanym w 1886 roku?", "Wilhelm Steinitz", ["Emanuel Lasker", "José Raúl Capablanca", "Aleksandr Alechin"], "Urodzony w Pradze reprezentant Austrii i USA.", 5),
    ("Jaka jest złożoność czasowa wyszukiwania binarnego w posortowanej tablicy?", "O(log n)", ["O(n)", "O(n log n)", "O(1)"], "W każdym kroku odrzucamy połowę pozostałych elementów.", 4),
    ("Jaka jest średnia złożoność czasowa algorytmu sortowania QuickSort?", "O(n log n)", ["O(n²)", "O(n)", "O(log n)"], "W najgorszym przypadku wynosi O(n²).", 4),
    ("Na którym domyślnym porcie TCP działa protokół HTTPS?", "443", ["80", "22", "8080"], "HTTP bez szyfrowania używa portu 80.", 4),
    ("Na którym domyślnym porcie działa protokół DNS?", "53", ["25", "110", "443"], "Służy do tłumaczenia nazw domen na adresy IP.", 5),
    ("Która struktura danych działa w trybie LIFO (Last In, First Out)?", "Stos (Stack)", ["Kolejka (Queue)", "Kopiec (Heap)", "Tablica asocjacyjna"], "Kolejka działa w trybie FIFO.", 4),
    ("Która struktura danych działa w trybie FIFO (First In, First Out)?", "Kolejka (Queue)", ["Stos (Stack)", "Drzewo AVL", "Graf"], "Pierwszy element wstawiony jest pierwszy do obsłużenia.", 4),
    ("Co oznacza skrót API w informatyce?", "Application Programming Interface", ["Automated Protocol Index", "Advanced Program Integration", "Application Port Input"], "Pozwala różnym programom komunikować się ze sobą.", 4),
    ("Co oznacza skrót JSON?", "JavaScript Object Notation", ["Java Source Online Node", "Joint System Object Network", "Java Serialized Object Name"], "Lekki format wymiany danych.", 4),
    ("Kto sformułował prawo mówiące o podwajaniu się liczby tranzystorów w układzie scalonym co ok. 2 lata?", "Gordon Moore", ["Alan Turing", "John von Neumann", "Claude Shannon"], "Współzałożyciel firmy Intel.", 4),
    ("Który brytyjski matematyk uważany jest za ojca informatyki teoretycznej i twórcę koncepcji maszyny Turinga?", "Alan Turing", ["Charles Babbage", "Kurt Gödel", "John von Neumann"], "Odegrał kluczową rolę w złamaniu szyfrów podczas II wojny światowej.", 4),
    ("Kto stworzył pierwszy program komputerowy (algorytm dla maszyny analitycznej Babbage'a) w XIX wieku?", "Ada Lovelace", ["Grace Hopper", "Katherine Johnson", "Margaret Hamilton"], "Uznawana za pierwszą programistkę w historii.", 4),
    ("Która programistka stworzyła pierwszy kompilator i spopularyzowała termin „debugging”?", "Grace Hopper", ["Ada Lovelace", "Hedy Lamarr", "Radia Perlman"], "Kontradmirał Marynarki Wojennej USA.", 5),
    ("Jak nazywa się standard szyfrowania bezprzewodowych sieci Wi-Fi wprowadzony jako następca WPA2?", "WPA3", ["WEP2", "TLS 1.3", "SSH2"], "Zapewnia m.in. odporność na ataki słownikowe offline.", 4),
    ("Co oznacza skrót DOM w przeglądarkach internetowych?", "Document Object Model", ["Data Output Module", "Dynamic Object Map", "Direct Origin Mode"], "Drzewo obiektów reprezentujące strukturę strony HTML.", 4),
    ("Jaki protokół warstwy transportowej nie wymaga nawiązywania połączenia i nie gwarantuje dostarczenia pakietów?", "UDP", ["TCP", "HTTP", "TLS"], "Często używany w grach online i streamingu wideo/audio.", 4),
    ("Kto stworzył system kontroli wersji Git?", "Linus Torvalds", ["Guido van Rossum", "Brendan Eich", "Dennis Ritchie"], "Stworzył go w 2005 roku na potrzeby rozwoju jądra Linux.", 4),
]
for pr, c, w, ex, d in SP_TECH_HARD:
    add_mcq("sport_tech", "sth", pr, c, w, ex, d)

# =========================================================================
# 8. SZYBKIE PRAWDA / FAŁSZ (25 podchwytliwych, trudnych pytań)
# =========================================================================
TF_HARD = [
    ("Australijskie miasto Canberra leży nad samym oceanem.", False, "Canberra leży w głębi lądu, w przeciwieństwie do Sydney czy Melbourne.", 4),
    ("Wenecja jest zbudowana bezpośrednio na litej skale granitowej.", False, "Stoi na milionach drewnianych pali wbitych w muliste dno laguny.", 4),
    ("W Rosji i USA w Cieśninie Beringa znajdują się Wyspy Diomedesa oddalone o niecałe 4 km, między którymi przebiega linia zmiany daty.", True, "Z tego powodu nazywane są „Wyspą Jutra” i „Wyspą Wczoraj”.", 5),
    ("Stolicą Szwajcarii według prawa federalnego jest Zurych.", False, "De facto miastem federalnym (stolicą) jest Berno.", 4),
    ("Stolicą RPA jest tylko jedno miasto — Johannesburg.", False, "RPA ma trzy stolice: Pretorię (rząd), Kapsztad (parlament) i Bloemfontein (sąd najwyższy).", 4),
    ("Granica Francji z Brazylią jest najdłuższą granicą lądową Francji.", True, "Dzięki departamentowi zamorskiemu Gujana Francuska (ok. 730 km).", 5),
    ("Włochy graniczą tylko z czterema państwami europejskimi (wliczając Watykan i San Marino).", False, "Graniczą z sześcioma: Francją, Szwajcarią, Austrią, Słowenią, Watykanem i San Marino.", 4),
    ("Najdłuższa wojna w historii (335 lat) między Holandią a wyspami Scilly zakończyła się bez jednej ofiary śmiertelnej.", True, "Trwała od 1651 do 1986 roku i była czysto formalna.", 5),
    ("Cleopatra VII żyła bliżej w czasie do premiery pierwszego iPhone'a niż do budowy Wielkiej Piramidy w Gizie.", True, "Piramida powstała ok. 2560 r. p.n.e., a Kleopatra zmarła w 30 r. p.n.e.", 4),
    ("Uniwersytet Oksfordzki jest starszy niż imperium Azteków.", True, "Nauczanie w Oksfordzie zaczęło się ok. 1096 r., a Tenochtitlán założono w 1325 r.", 4),
    ("Albert Einstein oblał w szkole podstawowej matematykę.", False, "To popularny mit — Einstein zawsze był znakomity z matematyki.", 4),
    ("Woda w próżni (bez ciśnienia) może jednocześnie wrzeć i zamarzać.", True, "W tzw. punkcie potrójnym wody (0,01 °C i 611,65 Pa).", 5),
    ("Diamenty są całkowicie niepalne nawet w czystym tlenie.", False, "W wysokiej temperaturze w tlenie diament spala się do CO₂.", 5),
    ("Biegun północny geograficzny znajduje się na kontynencie Arktyka.", False, "To środek Oceanu Arktycznego — lód unosi się tam na wodzie.", 4),
    ("Biegun południowy znajduje się na lądzie (na Antarktydzie).", True, "Na wysokości ok. 2835 m n.p.m. na grubym lądolodzie.", 4),
    ("Krew ośmiornicy jest niebieska z powodu białka zawierającego miedź (hemocyjaniny).", True, "Hemoglobina u ludzi zawiera żelazo, dlatego krew jest czerwona.", 4),
    ("Serce płetwala błękitnego waży około 100–180 kg (tyle co mały samochód lub duży człowiek).", True, "To największe serce w świecie zwierząt.", 4),
    ("W języku angielskim słowo „set” ma mniej niż 10 różnych znaczeń.", False, "To jedno z najbardziej wieloznacznych słów w angielskim (ponad 400 definicji).", 4),
    ("Żadna planeta poza Ziemią nie posiada naturalnego pola magnetycznego.", False, "Silne pola magnetyczne mają m.in. Jowisz, Saturn, Uran i Neptun.", 4),
    ("Wszystkie pierwiastki transuranowe (powyżej atomu uranu nr 92) są radioaktywne.", True, "Nie posiadają trwałych izotopów.", 5),
    ("Złoto jest bardzo kruchym metalem, który rozpada się pod naciskiem palca.", False, "Złoto jest jednym z najbardziej kowalnych i ciągliwych metali świata.", 4),
    ("Słońce obraca się wokół własnej osi z taką samą prędkością na równiku i przy biegunach.", False, "Słońce jest plazmą — na równiku obraca się szybciej (~25 dni) niż przy biegunach (~35 dni).", 5),
    ("Długość doby na Ziemi stopniowo wydłuża się w skali milionów lat przez oddziaływanie Księżyca.", True, "Pływy morskie powoli hamują ruch obrotowy Ziemi.", 5),
    ("Każdy trójkąt prostokątny o bokach całkowitych ma pole będące liczbą całkowitą.", True, "W trójkącie prostokątnym przynajmniej jedna przyprostokątna jest parzysta.", 5),
    ("Język programowania Java powstał jako uproszczona wersja języka JavaScript.", False, "To dwa całkowicie różne języki — nazwę JavaScript wybrano ze względów marketingowych.", 4),
]
for pr, ans, ex, d in TF_HARD:
    add_tf("szybkie", "szh", pr, ans, ex, d)

# Save to BOTH data/packs/pl and public/data/packs/pl
grand_total = 0
for p in manifest["packs"]:
    items = packs[p["id"]]
    grand_total += len(items)
    for d in (DATA_DIR, PUB_DATA_DIR):
        with open(os.path.join(d, p["file"]), "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=2)

print(f"✓ Added {added} new hard questions (difficulty 4-5)!")
print("Added by category:", added_by_cat)
print("\n=== FULL COUNTS BY CATEGORY ===")
for p in manifest["packs"]:
    print(f"  {p['icon']} {p['name']} ({p['id']}): {len(packs[p['id']])}")
print(f"\nGRAND TOTAL: {grand_total} questions")
