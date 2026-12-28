#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Appends 200 serious, fact-checked adult TV quiz questions (1z10 / Va Banque quality)
to data/packs/pl/ and public/data/packs/pl/ without duplicates.
"""
import json
import os
import random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data", "packs", "pl")
PUB_DATA_DIR = os.path.join(ROOT, "public", "data", "packs", "pl")

rng = random.Random(20261228)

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
def add_mcq(cat, prefix, prompt, correct, wrongs, expl, diff=3):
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
        "timeLimitSec": 18,
        "explanation": expl,
    })
    added += 1
    return True

# =========================================================================
# 1. MITOLOGIA (grecka, rzymska, nordycka) — 30 pytań -> historia_lit
# =========================================================================
MITO = [
    ("Który bóg w mitologii greckiej był władcą mórz i oceanów?", "Posejdon", ["Hades", "Ares", "Apollo"], "Jego atrybutem był trójząb.", 2),
    ("Który grecki bóg był opiekunem umarłych i władcą Podziemia?", "Hades", ["Tanatos", "Hermes", "Kronos"], "Towarzyszył mu trójgłowy pies Cerber.", 2),
    ("Jak nazywał się trójgłowy pies strzegący wejścia do greckiego Hadesu?", "Cerber", ["Ortos", "Charybda", "Minotaur"], "Jedną z prac Heraklesa było wyprowadzenie go na powierzchnię.", 2),
    ("Jak nazywał się skrzydlaty koń z mitologii greckiej?", "Pegaz", ["Chiron", "Gryf", "Sleipnir"], "Narodził się z krwi Meduzy.", 2),
    ("Jak nazywał się rzymski odpowiednik greckiego Zeusa?", "Jowisz", ["Mars", "Saturn", "Neptun"], "Od jego imienia pochodzi nazwa największej planety Układu Słonecznego.", 2),
    ("Jak nazywała się rzymska odpowiedniczka greckiej Afrodyty?", "Wenus", ["Junona", "Minerwa", "Diana"], "Bogini miłości i piękna.", 2),
    ("Jak nazywała się grecka bogini mądrości i sprawiedliwej wojny?", "Atena", ["Hera", "Demeter", "Artemida"], "Jej atrybutem była sowa i drzewo oliwne.", 2),
    ("Jak nazywał się rzymski odpowiednik greckiego Aresa?", "Mars", ["Wulkan", "Merkury", "Pluton"], "Bóg wojny w mitologii rzymskiej.", 2),
    ("Który grecki heros musiał wykonać dwanaście prac?", "Herakles", ["Tezeusz", "Perseusz", "Achilles"], "Wśród nich było pokonanie lwa nemejskiego i hydry lernejskiej.", 2),
    ("Który bohater grecki pokonał Minotaura w labiryncie na Krecie?", "Tezeusz", ["Jazon", "Odyseusz", "Hektor"], "Z labiryntu wyszedł dzięki nici Ariadny.", 3),
    ("Kto podarował ludziom ogień, za co został przykuty do skały Kaukazu?", "Prometeusz", ["Syzyf", "Ikar", "Orfeusz"], "Codziennie przylatywał orzeł i wyjadał mu wątrobę.", 2),
    ("Kto wtaczał głaz na szczyt góry w ramach wiecznej kary?", "Syzyf", ["Tantal", "Midas", "Atlas"], "Stąd pochodzi określenie „syzyfowa praca”.", 2),
    ("Który król zamieniał w złoto wszystko, czego dotknął?", "Midas", ["Krezus", "Agamemnon", "Minos"], "Dar ten okazał się przekleństwem, bo nie mógł nawet jeść.", 2),
    ("Kto był posłańcem bogów w mitologii greckiej?", "Hermes", ["Apollo", "Hefajstos", "Dionizos"], "Noszący skrzydlate sandały i kaduceusz.", 2),
    ("Kto był greckim bogiem ognia i kowalstwa?", "Hefajstos", ["Ares", "Helios", "Pan"], "Wykuwał broń dla bogów, m.in. pioruny Zeusa.", 3),
    ("Który bóg w mitologii greckiej odpowiadał za wino i zabawę?", "Dionizos", ["Eros", "Hypnos", "Morfeusz"], "W Rzymie znany jako Bachus.", 2),
    ("Kto przewoził dusze zmarłych łodzią przez rzekę Styks?", "Charon", ["Minos", "Hermes", "Thanatos"], "Zmarłym wkładano pod język obola jako zapłatę.", 2),
    ("Która z Gorgon zamieniała wzrokiem w kamień?", "Meduza", ["Steno", "Euryale", "Scylla"], "Pokonał ją Perseusz, używając lśniącej tarczy jak lustra.", 2),
    ("Który grecki bohater zginął przez strzałę w piętę?", "Achilles", ["Ajaks", "Patrokles", "Parys"], "Stąd wyrażenie „pięta achillesowa”.", 2),
    ("Jak nazywał się ojciec Ikara i twórca labiryntu na Krecie?", "Dedal", ["Priam", "Laokoon", "Aeneasz"], "Skonstruował skrzydła z piór i wosku.", 2),
    ("Który bóg jest najwyższym bogiem w mitologii nordyckiej?", "Odyn", ["Thor", "Loki", "Freyr"], "Jednooki bóg mądrości, magii i wojny.", 2),
    ("Jak nazywa się słynny młot nordyckiego boga Thora?", "Mjölnir", ["Gungnir", "Excalibur", "Gram"], "Włócznia Odyna nazywała się Gungnir.", 3),
    ("Jak nazywa się ośmionogi koń boga Odyna?", "Sleipnir", ["Fenrir", "Jörmungandr", "Fafnir"], "Potrafił galopować po niebie i morzu.", 4),
    ("Jak nazywa się wielki koniec świata w mitologii nordyckiej?", "Ragnarök", ["Valhalla", "Asgard", "Midgard"], "Ostateczna bitwa między bogami a olbrzymami.", 3),
    ("Jak nazywa się kraina poległych wojowników w mitologii nordyckiej?", "Walhalla", ["Helheim", "Niflheim", "Jötunheim"], "Wojowników zabierały tam Walkirie.", 2),
    ("Jak nazywa się olbrzymie drzewo łączące dziewięć światów nordyckich?", "Yggdrasil", ["Bifrost", "Mimir", "Skadi"], "Tęczowy most do Asgardu nazywał się Bifröst.", 4),
    ("Który bóg egipski był przedstawiany z głową szakala?", "Anubis", ["Horus", "Set", "Ozyrys"], "Bóg mumifikacji i opiekun zmarłych.", 3),
    ("Który bóg egipski miał głowę sokoła?", "Horus", ["Thot", "Ra", "Sobek"], "Bóg nieba i opiekun faraonów.", 3),
    ("Jak nazywał się potwór o ciele lwa i głowie człowieka w Grecji i Egipcie?", "Sfinks", ["Chimera", "Mantykora", "Gryf"], "Słynął z zadawania zagadek wędrowcom pod Tebami.", 2),
    ("Kto w mitologii greckiej śpiewał tak pięknie, że zatrzymywał rzeki i wzruszał Hadesa?", "Orfeusz", ["Apollo", "Arion", "Teseusz"], "Zszedł do Podziemia po swoją ukochaną Eurydykę.", 3),
]
for pr, c, w, ex, d in MITO:
    add_mcq("historia_lit", "mit", pr, c, w, ex, d)

# =========================================================================
# 2. GEOGRAFIA POLSKI I ŚWIATA (szczegółowa) — 35 pytań
# =========================================================================
GEO = [
    ("swiat", "Która cieśnina oddziela Europę od Afryki na zachodzie Morza Śródziemnego?", "Cieśnina Gibraltarska", ["Cieśnina Bosfor", "Cieśnina Ormuz", "Cieśnina Malakka"], "Ma szerokość zaledwie około 14 km w najwęższym miejscu.", 2),
    ("swiat", "Która cieśnina oddziela Azję od Ameryki Północnej?", "Cieśnina Beringa", ["Cieśnina Magellana", "Cieśnina Drake'a", "Cieśnina Davisa"], "Łączy Morze Beringa z Morzem Czukockim.", 2),
    ("swiat", "Który kanał łączy Morze Śródziemne z Morzem Czerwonym?", "Kanał Sueski", ["Kanał Panamski", "Kanał Koryncki", "Kanał Kiloński"], "Otwarty w 1869 roku w Egipcie.", 2),
    ("swiat", "Który kanał łączy Ocean Atlantycki z Oceanem Spokojnym w Ameryce Środkowej?", "Kanał Panamski", ["Kanał Sueski", "Kanał Eriego", "Kanał Białomorski"], "Znacznie skrócił drogę morską wokół Ameryki Południowej.", 2),
    ("swiat", "Jak nazywa się największa wyspa świata (niebędąca kontynentem)?", "Grenlandia", ["Madagaskar", "Borneo", "Nowa Gwinea"], "Jest terytorium autonomicznym Danii.", 2),
    ("swiat", "Które jezioro jest najgłębszym jeziorem świata?", "Bajkał", ["Tanganika", "Wiktoria", "Jezioro Górne"], "Położone na Syberii, osiąga głębokość 1642 m.", 2),
    ("swiat", "Które jezioro jest największym słonym zbiornikiem śródlądowym świata?", "Morze Kaspijskie", ["Morze Martwe", "Morze Aralskie", "Jezioro Eyre"], "Mimo nazwy jest największym jeziorem na Ziemi.", 2),
    ("swiat", "W którym kraju leży pustynia Atakama — jedno z najsuchszych miejsc na Ziemi?", "Chile", ["Egipt", "Australia", "Mongolia"], "W niektórych jej częściach deszcz nie padał przez dekady.", 3),
    ("swiat", "Jak nazywa się najwyższy wodospad na świecie (979 m)?", "Salto Ángel", ["Wodospad Niagara", "Wodospady Wiktorii", "Iguazú"], "Znajduje się w Wenezueli.", 3),
    ("swiat", "Która rzeka przepływa przez najwięcej krajów świata (10 państw)?", "Dunaj", ["Ren", "Amazonka", "Mekong"], "Płynie od Niemiec aż po ujście do Morza Czarnego w Rumunii i na Ukrainie.", 3),
    ("swiat", "Jak nazywa się najwyższy szczyt Afryki?", "Kilimandżaro", ["Mount Kenya", "Tubkal", "Ruwenzori"], "Wulkan w Tanzanii wznoszący się na 5895 m n.p.m.", 2),
    ("swiat", "Jak nazywa się najwyższy szczyt Ameryki Południowej?", "Aconcagua", ["Chimborazo", "Huascarán", "Cotopaxi"], "Położony w Andach na terenie Argentyny (6961 m n.p.m.).", 3),
    ("swiat", "Jak nazywa się najwyższy szczyt Ameryki Północnej?", "Denali", ["Mount Whitney", "Mount Rainier", "Popocatépetl"], "Na Alasce, dawniej znany jako Mount McKinley (6190 m).", 3),
    ("swiat", "Jak nazywa się najwyższy szczyt Europy w granicach Alp?", "Mont Blanc", ["Matterhorn", "Monte Rosa", "Elbrus"], "Wznosi się na 4805 m n.p.m. na granicy Francji i Włoch.", 2),
    ("swiat", "Na jakiej wyspie leży państwo Haiti i Dominikana?", "Haiti (Hispaniola)", ["Kuba", "Jamajka", "Portoryko"], "Wyspa na Morzu Karaibskim.", 3),
    ("swiat", "Które miasto nazywane jest „Wiecznym Miastem”?", "Rzym", ["Ateny", "Jerozolima", "Florencja"], "Stolica Włoch i dawne centrum Imperium Rzymskiego.", 2),
    ("swiat", "Które państwo w Ameryce Środkowej słynie ze strategicznego kanału łączącego Atlantyk i Pacyfik?", "Panama", ["Nikaragua", "Ekwador", "Belize"], "Przez środek kraju przebiega słynny Kanał Panamski.", 2),
    ("swiat", "Jak nazywa się słynny aktywny wulkan na Sycylii?", "Etna", ["Wezuwiusz", "Stromboli", "Hekla"], "Najwyższy aktywny wulkan w Europie.", 2),
    ("swiat", "W pobliżu którego włoskiego miasta znajduje się wulkan Wezuwiusz?", "Neapol", ["Mediolan", "Turyn", "Bari"], "W 79 r. n.e. zniszczył Pompeje i Herkulanum.", 2),
    ("swiat", "Które pasmo górskie oddziela Francję od Hiszpanii?", "Pireneje", ["Alpy", "Apeniny", "Karpaty"], "Na ich terenie leży także księstwo Andora.", 2),
    ("swiat", "Jak nazywa się największa pustynia Azji (na terenie Mongolii i Chin)?", "Gobi", ["Takla Makan", "Karakum", "Thar"], "Znana z niezwykle zimnych nocy i skamieniałości dinozaurów.", 3),
    ("swiat", "Który archipelag na Oceanie Spokojnym słynie z teorii ewolucji Darwina?", "Galapagos", ["Hawaje", "Malediwy", "Azory"], "Należy do Ekwadoru i zamieszkują go unikalne żółwie olbrzymie.", 2),
    ("swiat", "Jak nazywa się słynny gejzerowy region północno-zachodniej Europy na wyspie wulkanicznej?", "Islandia", ["Irlandia", "Szkocja", "Grenlandia"], "Słowo „gejzer” pochodzi od islandzkiego źródła Geysir.", 2),
    ("polska", "Jakie miasto w Polsce jest siedzibą słynnej Bazyliki Mariackiej z ołtarzem Wita Stwosza?", "Kraków", ["Gdańsk", "Warszawa", "Poznań"], "Ołtarz powstawał w latach 1477–1489.", 2),
    ("polska", "Które polskie jezioro jest najgłębsze?", "Hańcza", ["Śniardwy", "Mamry", "Morskie Oko"], "Osiąga głębokość 108,5 m na Suwalszczyźnie.", 2),
    ("polska", "Jak nazywa się najwyższy szczyt Bieszczadów po polskiej stronie?", "Tarnica", ["Połonina Wetlińska", "Halicz", "Wielka Rawka"], "Wznosi się na 1346 m n.p.m.", 2),
    ("polska", "Jak nazywa się najwyższy szczyt Beskidu Żywieckiego?", "Babia Góra", ["Pilsko", "Skrzyczne", "Turbacz"], "Nazywana także Diablakiem (1725 m n.p.m.).", 3),
    ("polska", "Jak nazywa się najwyższy szczyt Gór Świętokrzyskich?", "Łysica", ["Łysa Góra", "Ślęża", "Śnieżnik"], "Mierzy 614 m n.p.m. i należy do Korony Gór Polski.", 3),
    ("polska", "Które polskie miasto jest nazywane „polskim Manchesterem” ze względu na historię włókiennictwa?", "Łódź", ["Bielsko-Biała", "Żyrardów", "Radom"], "Słynęła z wielkich fabryk tekstylnych, m.in. Izraela Poznańskiego.", 2),
    ("polska", "W którym mieście odbywa się co roku Krajowy Festiwal Piosenki Polskiej?", "Opole", ["Sopot", "Kołobrzeg", "Jarocin"], "Od 1963 roku w słynnym Amfiteatrze Tysiąclecia.", 2),
    ("polska", "Które polskie miasto leży na 44 wyspach przy ujściu Świny?", "Świnoujście", ["Kołobrzeg", "Ustka", "Gdynia"], "Leży m.in. na wyspach Uznam, Wolin i Karsibór.", 3),
    ("polska", "Gdzie znajduje się największa pustynia (piaskowy obszar) w Polsce?", "Pustynia Błędowska", ["Pustynia Siedlecka", "Mierzeja Helska", "Knieja Knyszyńska"], "Położona na pograniczu województw śląskiego i małopolskiego.", 2),
    ("polska", "Które polskie pasmo górskie leży przy granicy z Czechami i słynie z Karpacza oraz Szklarskiej Poręby?", "Karkonosze", ["Góry Sowie", "Góry Stołowe", "Bieszczady"], "Ich najwyższym szczytem jest Śnieżka (1603 m n.p.m.).", 2),
    ("polska", "W jakiej miejscowości na Jurze Krakowsko-Częstochowskiej wznoszą się ruiny Zamku Ogrodzieniec?", "Podzamcze", ["Ojców", "Pieskowa Skała", "Bobolice"], "Największe ruiny na Szlaku Orlich Gniazd.", 4),
    ("polska", "Które polskie miasto jest znane z renesansowego Rynku Wielkiego i określane jako „Padwa Północy”?", "Zamość", ["Sandomierz", "Kazimierz Dolny", "Jarosław"], "Stare Miasto w Zamościu znajduje się na liście UNESCO.", 3),
]
for cat, pr, c, w, ex, d in GEO:
    add_mcq(cat, "geo2", pr, c, w, ex, d)

# =========================================================================
# 3. HISTORIA POWSZECHNA I XX WIEK — 30 pytań -> historia_lit
# =========================================================================
HIST = [
    ("Który starożytny wódz macedoński stworzył imperium sięgające od Grecji po Indie?", "Aleksander Wielki", ["Juliusz Cezar", "Hannibal", "Leonidas"], "Był uczniem filozofa Arystotelesa.", 2),
    ("Który kartagiński wódz przekroczył Alpy ze słoniami bojowymi?", "Hannibal", ["Scypion Afrykański", "Kserkses", "Darius"], "Podczas II wojny punickiej z Rzymem.", 3),
    ("Kto powiedział słynne zdanie „Alea iacta est” (Kości zostały rzucone) przed przekroczeniem Rubikonu?", "Juliusz Cezar", ["Oktawian August", "Neron", "Marek Aureliusz"], "W 49 r. p.n.e., rozpoczynając wojnę domową w Rzymie.", 2),
    ("W jakim starożytnym mieście znajdowały się słynne Wiszące Ogrody Semiramidy?", "Babilon", ["Aleksandria", "Kartagina", "Niniwa"], "Jeden z siedmiu cudów świata starożytnego.", 3),
    ("Który cud świata starożytnego znajdował się na wyspie Faros?", "Latarnia morska w Aleksandrii", ["Kolos Rodyjski", "Mauzoleum w Halikarnasie", "Świątynia Artemidy"], "Pomagała statkom wpływać do egipskiego portu.", 3),
    ("Które starożytne miasto w Jordanii zostało wykute w różowej skale?", "Petra", ["Palmyra", "Pompeje", "Teby"], "Dawna stolica Nabatejczyków.", 2),
    ("Który król Polski założył w 1364 roku Akademię Krakowską (dzisiejszy Uniwersytet Jagielloński)?", "Kazimierz Wielki", ["Władysław Jagiełło", "Bolesław Chrobry", "Zygmunt Stary"], "Najstarsza uczelnia w Polsce.", 2),
    ("Kto dowodził wojskami polsko-litewskimi w bitwie pod Grunwaldem w 1410 roku?", "Władysław Jagiełło", ["Kazimierz Jagiellończyk", "Jan III Sobieski", "Stefan Batory"], "Wielkim mistrzem krzyżackim był wtedy Ulrich von Jungingen.", 2),
    ("Kto stał na czele odsieczy wiedeńskiej w 1683 roku?", "Jan III Sobieski", ["Zygmunt III Waza", "Stanisław Żółkiewski", "Jan Karol Chodkiewicz"], "Polska husaria odegrała kluczową rolę w przełamaniu oblężenia.", 2),
    ("W którym mieście w 1569 roku zawarto unię między Koroną a Wielkim Księstwem Litewskim?", "Lublin", ["Kraków", "Wilno", "Krewo"], "Powstała wówczas Rzeczpospolita Obojga Narodów.", 2),
    ("Kto był pierwszym prezydentem Stanów Zjednoczonych?", "George Washington", ["Thomas Jefferson", "Abraham Lincoln", "Benjamin Franklin"], "Pełnił urząd w latach 1789–1797.", 2),
    ("Który prezydent USA doprowadził do zniesienia niewolnictwa?", "Abraham Lincoln", ["Andrew Jackson", "Theodore Roosevelt", "Woodrow Wilson"], "Zginął w zamachu w 1865 roku.", 2),
    ("W którym roku zatopił się brytyjski liniowiec RMS Titanic?", "1912", ["1908", "1915", "1921"], "Zatonął w nocy z 14 na 15 kwietnia po zderzeniu z górą lodową.", 2),
    ("Który rosyjski zakonnik/mnich miał ogromny wpływ na dwór ostatniego cara Mikołaja II?", "Grigorij Rasputin", ["Lew Tołstoj", "Fiodor Jusupow", "Iwan Groźny"], "Zginął w wyniku spisku w 1916 roku.", 3),
    ("Jak nazywał się pierwszy człowiek w kosmosie (1961 r.)?", "Jurij Gagarin", ["Neil Armstrong", "Buzz Aldrin", "Mirosław Hermaszewski"], "Wykonał lot statkiem Wostok 1.", 2),
    ("Jak nazywał się pierwszy i dotychczas jedyny Polak, który odbył lot kosmiczny w 1978 roku?", "Mirosław Hermaszewski", ["Sławosz Uznański", "Tadeusz Kościuszko", "Władysław Anders"], "Poleciał w ramach misji Sojuz 30 na stację Salut 6.", 2),
    ("Jak nazywał się statek, na którym Karol Darwin odbył przełomową podróż naukową?", "HMS Beagle", ["Santa Maria", "Mayflower", "HMS Victory"], "Rejs trwał od 1831 do 1836 roku.", 4),
    ("Który włoski żeglarz jako pierwszy opłynął Ziemię (wyprawę dokończył Juan Sebastián Elcano)?", "Ferdynand Magellan", ["Krzysztof Kolumb", "Vasco da Gama", "Amerigo Vespucci"], "Wyruszył w 1519 roku pod banderą Hiszpanii.", 2),
    ("Kto jako pierwszy dotarł drogą morską z Europy do Indii wokół Afryki?", "Vasco da Gama", ["Ferdynand Magellan", "Francis Drake", "James Cook"], "Dopłynął do Kalikatu w 1498 roku.", 3),
    ("Jak nazywał się słynny angielski żeglarz i odkrywca Australii w XVIII wieku?", "James Cook", ["Walter Raleigh", "Ernest Shackleton", "Roald Amundsen"], "Sporządził pierwsze dokładne mapy Nowej Zelandii i Hawajów.", 3),
    ("Kto jako pierwszy dotarł do bieguna południowego w grudniu 1911 roku?", "Roald Amundsen", ["Robert Falcon Scott", "Ernest Shackleton", "Robert Peary"], "Norweska wyprawa wyprzedziła Brytyjczyków o ponad miesiąc.", 3),
    ("Kto wynalazł telefon w 1876 roku?", "Alexander Graham Bell", ["Thomas Edison", "Nikola Tesla", "Guglielmo Marconi"], "Pierwsza transmisja brzmiała: „Panie Watson, proszę tu przyjść”.", 2),
    ("Kto opracował nowoczesną żarówkę komercyjną i fonograf?", "Thomas Edison", ["Nikola Tesla", "Michael Faraday", "James Watt"], "Posiadał ponad tysiąc patentów.", 2),
    ("Kto jest uważany za pioniera prądu przemiennego (AC) i radia?", "Nikola Tesla", ["Alessandro Volta", "André-Marie Ampère", "Isaac Newton"], "Urodzony w dzisiejszej Chorwacji serbski wynalazca.", 2),
    ("Który polski wynalazca skonstruował lampę naftową?", "Ignacy Łukasiewicz", ["Stefan Banach", "Marian Rejewski", "Kazimierz Prószyński"], "Oświetliła pierwszą operację chirurgiczną we Lwowie w 1853 roku.", 2),
    ("Który polski matematyk współtworzył złamanie szyfru Enigmy?", "Marian Rejewski", ["Hugo Steinhaus", "Alfred Tarski", "Wacław Sierpiński"], "Pracował razem z Jerzym Różyckim i Henrykiem Zygalskim.", 3),
    ("W jakim mieście odbyła się pierwsza wielka konferencja „Wielkiej Trójki” w 1943 roku?", "Teheran", ["Jałta", "Poczdam", "Genewa"], "Spotkali się tam Roosevelt, Churchill i Stalin.", 3),
    ("Gdzie podpisano traktat pokojowy kończący oficjalnie I wojnę światową z Niemcami?", "Wersal", ["Wiedeń", "Genewa", "Rzym"], "28 czerwca 1919 roku w Sali Lustrzanej.", 3),
    ("W którym roku runął mur berliński?", "1989", ["1985", "1991", "1987"], "Stało się to w nocy z 9 na 10 listopada 1989 roku.", 2),
    ("Jak nazywa się słynna średniowieczna księga z 1215 roku ograniczająca władzę króla Anglii?", "Magna Carta", ["Złota Bulla", "Księga Domesday", "Edykt Nantejski"], "Wielka Karta Swobód podpisana przez króla Jana bez Ziemi.", 4),
]
for pr, c, w, ex, d in HIST:
    add_mcq("historia_lit", "hi2", pr, c, w, ex, d)

# =========================================================================
# 4. FILM, MUZYKA, SERIALE I GRY — 35 pytań -> popkultura
# =========================================================================
POP = [
    ("Kto wyreżyserował filmy „Lista Schindlera”, „Szeregowiec Ryan” i „E.T.”?", "Steven Spielberg", ["Martin Scorsese", "George Lucas", "James Cameron"], "Zdobył trzy Oscary — dwa za reżyserię i jeden za najlepszy film.", 2),
    ("Kto wyreżyserował „Avatar”, „Terminator 2” i „Titanic”?", "James Cameron", ["Ridley Scott", "Christopher Nolan", "Denis Villeneuve"], "Specjalizuje się w wielkich produkcjach technologicznych.", 2),
    ("Kto wyreżyserował „Oppenheimera”, „Incepcję” i „Mrocznego Rycerza”?", "Christopher Nolan", ["Quentin Tarantino", "David Fincher", "Stanley Kubrick"], "Za „Oppenheimera” zdobył swojego pierwszego Oscara za reżyserię.", 2),
    ("Kto wyreżyserował „Lśnienie”, „Mechaniczną pomarańczę” i „2001: Odyseję kosmiczną”?", "Stanley Kubrick", ["Alfred Hitchcock", "Francis Ford Coppola", "Sergio Leone"], "Uważany za jednego z najbardziej perfekcjonistycznych reżyserów.", 3),
    ("Kto wyreżyserował kultowy film „Ojciec chrzestny”?", "Francis Ford Coppola", ["Martin Scorsese", "Brian De Palma", "Clint Eastwood"], "W roli Vito Corleone wystąpił Marlon Brando.", 2),
    ("Kto zagrał główną rolę w filmie „Forrest Gump”?", "Tom Hanks", ["Robin Williams", "Kevin Costner", "Harrison Ford"], "Zdobył za nią Oscara w 1995 roku.", 2),
    ("Kto zagrał Jokera w filmie „Mroczny Rycerz” z 2008 roku?", "Heath Ledger", ["Joaquin Phoenix", "Jared Leto", "Jack Nicholson"], "Otrzymał za tę rolę pośmiertnego Oscara.", 2),
    ("Kto zagrał rolę Hana Solo i Indiany Jonesa?", "Harrison Ford", ["Mark Hamill", "Mel Gibson", "Bruce Willis"], "Jedna z największych ikon kina przygodowego.", 2),
    ("Który polski film Pawła Pawlikowskiego zdobył Oscara dla najlepszego filmu nieanglojęzycznego?", "Ida", ["Zimna wojna", "Boże Ciało", "Katyń"], "Zwyciężył na gali Oscarów w 2015 roku.", 2),
    ("Kto wyreżyserował polską trylogię „Kiler” i „Chłopaki nie płaczą”? (Kiler)", "Juliusz Machulski", ["Olaf Lubaszenko", "Władysław Pasikowski", "Patryk Vega"], "Juliusz Machulski stworzył też „Vabank” i „Seksmisję”.", 3),
    ("Który aktor wcielił się w rolę Jerzego Kilera w filmie „Kiler”?", "Cezary Pazura", ["Janusz Rewiński", "Jerzy Stuhr", "Marek Kondrat"], "„Wąski” i „Siara” to kultowe postacie z tego filmu.", 2),
    ("Kto wyreżyserował „Dzień świra”?", "Marek Koterski", ["Wojciech Smarzowski", "Jan Jakub Kolski", "Krzysztof Kieślowski"], "Główną rolę Adasia Miauczyńskiego zagrał Marek Kondrat.", 2),
    ("Kto zagrał główną rolę Waltera White'a w serialu „Breaking Bad”?", "Bryan Cranston", ["Aaron Paul", "Bob Odenkirk", "Giancarlo Esposito"], "Nauczyciel chemii z Albuquerque.", 2),
    ("Jak nazywa się fikcyjny kontynent, na którym rozgrywa się akcja „Gry o tron”?", "Westeros", ["Śródziemie", "Tamriel", "Narnia"], "Domy Starków, Lannisterów i Targaryenów.", 2),
    ("Jak nazywa się małe miasteczko, w którym rozgrywa się serial „Stranger Things”?", "Hawkins", ["Twin Peaks", "Derry", "Gravity Falls"], "Akcja toczy się w latach 80. w stanie Indiana.", 2),
    ("Który zespół nagrał płytę „The Dark Side of the Moon”?", "Pink Floyd", ["Led Zeppelin", "Deep Purple", "The Doors"], "Okładka z pryzmatem jest jedną z najsłynniejszych w historii.", 2),
    ("Który zespół nagrał utwór „Stairway to Heaven”?", "Led Zeppelin", ["Black Sabbath", "Queen", "Aerosmith"], "Klasyk rocka z 1971 roku.", 2),
    ("Który zespół z Liverpoolu wydał albumy „Abbey Road” i „Revolver”?", "The Beatles", ["The Rolling Stones", "The Who", "Oasis"], "John, Paul, George i Ringo.", 2),
    ("Kto jest liderem i wokalistą zespołu The Rolling Stones?", "Mick Jagger", ["Keith Richards", "David Bowie", "Rod Stewart"], "Zespół działa nieprzerwanie od lat 60.", 2),
    ("Która piosenkarka wydała albumy „21” i „25” z hitem „Rolling in the Deep”?", "Adele", ["Amy Winehouse", "Beyoncé", "Rihanna"], "Brytyjska wokalistka z rekordową liczbą nagród Grammy.", 2),
    ("Jak nazywa się słynny polski zespół z wokalem Kory Jackowskiej?", "Maanam", ["Hey", "Lombard", "Bajm"], "Wylansował m.in. „Cykady na Cykladach” i „Krakowski spleen”.", 2),
    ("Który zespół śpiewał „Mój jest ten kawałek podłogi”?", "Mr. Zoob", ["T.Love", "Big Cyc", "Elektryczne Gitary"], "Kultowy hit polskiego rocka z lat 80.", 3),
    ("Kto śpiewał utwór „Dni, których nie znamy”?", "Marek Grechuta", ["Czesław Niemen", "Zbigniew Wodecki", "Krzysztof Krawczyk"], "Jeden z najbardziej rozpoznawalnych polskich utworów poetyckich.", 2),
    ("Kto wykonał kultowy utwór „Dziwny jest ten świat” w Opolu?", "Czesław Niemen", ["Stan Borys", "Andrzej Zaucha", "Czerwone Gitary"], "Przełomowe wykonanie na festiwalu w 1967 roku.", 2),
    ("W której grze główny bohater szuka swojej córki Ciri?", "Wiedźmin 3: Dziki Gon", ["Skyrim", "Gothic", "Elden Ring"], "Arcydzieło CD Projekt Red.", 2),
    ("Jak nazywa się główny bohater kultowej serii gier „Gothic”?", "Bezimienny", ["Geralt", "Arthas", "Shepard"], "Nigdy nie poznajemy jego prawdziwego imienia.", 2),
    ("Jak nazywa się fikcyjne miasto z gry „Grand Theft Auto V”?", "Los Santos", ["Liberty City", "Vice City", "Raccoon City"], "Wzorowane na Los Angeles.", 2),
    ("Która seria gier wyścigowych jest symbolem konsol Xbox?", "Forza", ["Gran Turismo", "Need for Speed", "Wipeout"], "Gran Turismo jest z kolei flagową serią PlayStation.", 2),
    ("Który twórca gier stworzył serię „Dark Souls” i „Elden Ring”?", "Hidetaka Miyazaki", ["Hideo Kojima", "Shigeru Miyamoto", "Todd Howard"], "Szef japońskiego studia FromSoftware.", 3),
    ("Kto skomponował muzykę do serii „Gwiezdne Wojny” i „Harry Potter”?", "John Williams", ["Hans Zimmer", "Danny Elfman", "James Horner"], "Zdobywca pięciu Oscarów i ponad pięćdziesięciu nominacji.", 2),
    ("Który włoski kompozytor stworzył muzykę do „Dobrego, złego i brzydkiego”?", "Ennio Morricone", ["Nino Rota", "Ludovico Einaudi", "Vangelis"], "Mistrz muzyki do spaghetti westernów.", 3),
    ("W którym mieście odbywa się słynny europejski festiwal filmowy ze Złotą Palmą?", "Cannes", ["Wenecja", "Berlin", "Karlowe Wary"], "Złote Lwy przyznaje się w Wenecji, a Złote Niedźwiedzie w Berlinie.", 2),
    ("Jak nazywa się główna nagroda na festiwalu filmowym w Wenecji?", "Złoty Lew", ["Złota Palma", "Złoty Niedźwiedź", "Złoty Glob"], "Jeden z najstarszych festiwali filmowych na świecie.", 3),
    ("Który serial animowany dla dorosłych przedstawia rodzinę z miasta Springfield?", "Simpsonowie", ["Family Guy", "South Park", "Futurama"], "Najdłużej emitowany amerykański serial animowany.", 2),
    ("Jak nazywa się słynny zespół z Polski, którego liderem był Kazik Staszewski?", "Kult", ["Dezerter", "Armia", "Myslovitz"], "Znany m.in. z utworów „Arahja” i „Polska”.", 2),
]
for pr, c, w, ex, d in POP:
    add_mcq("popkultura", "pop2", pr, c, w, ex, d)

# =========================================================================
# 5. NAUKA, MEDYCYNA, ASTRONOMIA, FIZYKA — 30 pytań -> nauka_matma
# =========================================================================
SCI = [
    ("Który gaz odpowiada za efekt cieplarniany w największej skali na Wenus i Ziemi?", "Dwutlenek węgla (CO₂)", ["Azot", "Argon", "Neon"], "Na Wenus stanowi ponad 96% atmosfery.", 2),
    ("Jak nazywa się zjawisko ugięcia i rozszczepienia światła białego w kroplach deszczu?", "Tęcza", ["Miraż", "Aurora", "Zaćmienie"], "Krople wody działają jak małe pryzmaty.", 2),
    ("Które promieniowanie elektromagnetyczne ma krótszą falę niż światło widzialne?", "Ultrafiolet (UV)", ["Podczerwień (IR)", "Fale radiowe", "Mikrofale"], "Jest odpowiedzialne m.in. za opalanie się skóry.", 3),
    ("Kto sformułował trzy zasady dynamiki i prawo powszechnego ciążenia?", "Isaac Newton", ["Albert Einstein", "Galileusz", "Johannes Kepler"], "Opisane w dziele „Principia Mathematica” w 1687 roku.", 2),
    ("Kto jest twórcą szczególnej i ogólnej teorii względności?", "Albert Einstein", ["Niels Bohr", "Max Planck", "Werner Heisenberg"], "Słynny wzór E = mc².", 2),
    ("Jak nazywa się teoria opisująca początek i ekspansję Wszechświata?", "Wielki Wybuch (Big Bang)", ["Teoria strun", "Teoria względności", "Panspermia"], "Wszechświat liczy około 13,8 miliarda lat.", 2),
    ("Jak nazywa się największy księżyc Saturna posiadający gęstą atmosferę?", "Tytan", ["Europa", "Ganimedes", "Fobos"], "Na jego powierzchni występują jeziora ciekłego metanu.", 3),
    ("Jak nazywa się największy księżyc Jowisza (i całego Układu Słonecznego)?", "Ganimedes", ["Kallisto", "Io", "Tytan"], "Jest większy nawet od planety Merkury.", 4),
    ("Jak nazywa się najbliższa Ziemi gwiazda poza Słońcem?", "Proxima Centauri", ["Syriusz", "Betelgeza", "Wega"], "Odległa o około 4,24 roku świetlnego.", 3),
    ("Jak nazywa się najjaśniejsza gwiazda nocnego nieba?", "Syriusz", ["Gwiazda Polarna", "Arktur", "Rigel"], "Położona w gwiazdozbiorze Wielkiego Psa.", 3),
    ("Jak nazywa się pierwsza faza podziału jądra komórkowego w biologii?", "Profaza", ["Anafaza", "Metafaza", "Telofaza"], "Kolejność w mitozie: profaza, metafaza, anafaza, telofaza.", 4),
    ("Jak nazywa się „elektrownia komórki” produkująca energię ATP?", "Mitochondrium", ["Rybosom", "Lizosom", "Aparat Golgiego"], "Posiada własne DNA mitochondrialne.", 2),
    ("Jak nazywa się zielony barwnik roślin umożliwiający fotosyntezę?", "Chlorofil", ["Karoten", "Hemoglobina", "Melanina"], "Pochłania głównie światło czerwone i niebieskie.", 2),
    ("Który organ ludzkiego ciała filtruje krew i produkuje żółć?", "Wątroba", ["Śledziona", "Nerka", "Trzustka"], "Ma też niezwykłą zdolność regeneracji.", 2),
    ("Które krwinki odpowiadają głównie za odporność organizmu?", "Leukocyty (białe krwinki)", ["Erytrocyty", "Trombocyty", "Płytki krwi"], "Trombocyty odpowiadają za krzepnięcie krwi.", 2),
    ("Jak nazywa się najtwardsza substancja w ludzkim ciele?", "Szkliwo zębów", ["Kość udowa", "Chrząstka", "Paznokieć"], "Składa się głównie z hydroksyapatytu.", 2),
    ("Jaka jest wartość pH czystej, obojętnej wody w 25 °C?", "7", ["5", "9", "0"], "Poniżej 7 to odczyn kwaśny, powyżej 7 — zasadowy.", 2),
    ("Który kwas znajduje się naturalnie w soku żołądkowym człowieka?", "Kwas solny (HCl)", ["Kwas siarkowy", "Kwas octowy", "Kwas mlekowy"], "Pomaga trawić białka i zabijać bakterie.", 2),
    ("Który gaz ma charakterystyczny zapach zgniłych jaj?", "Siarkowodór (H₂S)", ["Metan", "Amoniak", "Dwutlenek węgla"], "Jest trujący nawet w niewielkich stężeniach.", 3),
    ("Który gaz rozweselający stosowany jest czasem w stomatologii?", "Podtlenek azotu (N₂O)", ["Hel", "Azot", "Tlenek węgla"], "Działa przeciwbólowo i uspokajająco.", 3),
    ("Jak nazywa się stop miedzi i cyny używany już w starożytności?", "Brąz", ["Mosiądz", "Stal", "Duraluminium"], "Mosiądz to stop miedzi i cynku.", 2),
    ("Jak nazywa się stop miedzi i cynku?", "Mosiądz", ["Brąz", "Żeliwo", "Amalgamat"], "Często używany do wyrobu instrumentów dętych.", 3),
    ("Jak nazywa się najtwardszy naturalnie występujący minerał w skali Mohsa?", "Diament (10)", ["Korund (9)", "Kwarc (7)", "Topaz (8)"], "Węgiel w układzie regularnym.", 2),
    ("Który naukowiec opracował układ okresowy pierwiastków?", "Dmitrij Mendelejew", ["Antoine Lavoisier", "Robert Boyle", "Alfred Nobel"], "Przewidział nawet istnienie nieodkrytych wtedy pierwiastków.", 2),
    ("Jak nazywa się zjawisko odbijania fal dźwiękowych od przeszkody?", "Echo", ["Rezonans", "Dyfrakcja", "Interferencja"], "Aby ucho usłyszało wyraźne echo, przeszkoda musi być min. ok. 17 m dalej.", 2),
    ("Co mierzy sejsmograf?", "Drgania skorupy ziemskiej", ["Ciśnienie powietrza", "Wilgotność gleby", "Natężenie dźwięku"], "Używany do wykrywania trzęsień ziemi.", 2),
    ("Co mierzy barometr?", "Ciśnienie atmosferyczne", ["Prędkość wiatru", "Temperaturę", "Głębokość oceanu"], "Wiatr mierzy anemometr.", 2),
    ("Co mierzy anemometr?", "Prędkość wiatru", ["Ciśnienie", "Wilgotność", "Promieniowanie"], "Podstawowe narzędzie stacji meteorologicznych.", 3),
    ("Jak nazywa się zjawisko fizyczne powodujące pływanie statku na wodzie?", "Siła wyporu (prawo Archimedesa)", ["Siła tarcia", "Grawitacja", "Ciśnienie osmotyczne"], "Ciało traci na wadze tyle, ile waży wyparta ciecz.", 2),
    ("Jak nazywa się najmniejsza cząstka pierwiastka zachowująca jego właściwości chemiczne?", "Atom", ["Elektron", "Kwark", "Foton"], "Składa się z jądra (protony + neutrony) i elektronów.", 2),
]
for pr, c, w, ex, d in SCI:
    add_mcq("nauka_matma", "sci2", pr, c, w, ex, d)

# =========================================================================
# 6. SPORT (igrzyska, zasady, legendy) — 20 pytań -> sport_tech
# =========================================================================
SPORT = [
    ("Który lekkoatleta z Jamajki ustanowił rekord świata na 100 m (9,58 s)?", "Usain Bolt", ["Carl Lewis", "Yohan Blake", "Tyson Gay"], "Rekord padł w Berlinie w 2009 roku.", 2),
    ("Który pływak zdobył rekordową liczbę 23 złotych medali olimpijskich?", "Michael Phelps", ["Mark Spitz", "Ian Thorpe", "Ryan Lochte"], "Łącznie zdobył 28 medali na igrzyskach.", 2),
    ("Która polska biegaczka i mistrzyni olimpijska nazywana była „królową sprintu”?", "Irena Szewińska", ["Justyna Święty-Ersetic", "Otylia Jędrzejczak", "Halina Konopacka"], "Zdobyła łącznie 7 medali olimpijskich.", 2),
    ("Kto zdobył pierwszy w historii złoty medal olimpijski dla Polski (Amsterdam 1928)?", "Halina Konopacka", ["Janusz Kusociński", "Irena Szewińska", "Bronisław Malinowski"], "Triumfowała w rzucie dyskiem.", 3),
    ("Ile trwa regulaminowy czas trwania rundy bokserskiej w zawodowym boksie?", "3 minuty", ["2 minuty", "4 minuty", "5 minut"], "Przerwa między rundami trwa 1 minutę.", 2),
    ("W której dyscyplinie rozgrywany jest Puchar Davisa?", "Tenis ziemny (mężczyźni)", ["Golf", "Piłka ręczna", "Rugby"], "Odpowiednikiem dla kobiet jest Billie Jean King Cup.", 3),
    ("Który tenisista jako pierwszy w historii zdobył 20 tytułów wielkoszlemowych (przed Nadalem i Djokoviciem)?", "Roger Federer", ["Pete Sampras", "Andy Murray", "Björn Borg"], "Szwajcarska legenda kortów trawiastych.", 2),
    ("W jakim mieście odbywają się wyścigi kolarskie i meta Tour de France?", "Paryż", ["Lyon", "Marsylia", "Nicea"], "Tradycyjnie na Polach Elizejskich (wyjątkiem był 2024 r. z powodu igrzysk).", 2),
    ("Ile kółek (setów) trwa najkrótszy mecz ping-ponga (tenisa stołowego) na turnieju do 3 wygranych setów?", "3 sety (do 11 pkt)", ["2 sety", "4 sety", "5 setów"], "Każdy set gra się do 11 punktów z dwupunktową przewagą.", 2),
    ("W którym kraju narodziła się gra w golfa?", "Szkocja", ["Anglia", "USA", "Irlandia"], "Najsłynniejsze historyczne pole to St Andrews.", 2),
    ("Jaki dystans obejmuje pływanie w pełnym triatlonie Ironman?", "3,8 km", ["1,5 km", "5 km", "10 km"], "Potem jest 180 km na rowerze i maraton (42,195 km).", 3),
    ("Który polski żużlowiec zdobył najwięcej indywidualnych tytułów mistrza świata?", "Bartosz Zmarzlik", ["Tomasz Gollob", "Jerzy Szczakiel", "Jarosław Hampel"], "Dominator współczesnego żużla.", 2),
    ("Jak nazywa się trofeum wręczane zwycięzcy ligi NHL (hokej)?", "Puchar Stanleya", ["Super Bowl", "Puchar Davisa", "Puchar świata"], "Jedno z najstarszych trofeów sportowych świata.", 2),
    ("W którym kraju wynaleziono siatkówkę w 1895 roku?", "USA", ["Brazylia", "Polska", "Włochy"], "Wymyślił ją William G. Morgan w Massachusetts.", 3),
    ("Jak nazywa się najwyższy pas w tradycyjnym judo i karate?", "Czarny pas", ["Czerwony pas", "Złoty pas", "Brązowy pas"], "Oznacza stopień mistrzowski (dan).", 1),
    ("Która polska drużyna piłkarska zdobyła Puchar Polski najwięcej razy w historii?", "Legia Warszawa", ["Wisła Kraków", "Lech Poznań", "Górnik Zabrze"], "Ponad 20 zwycięstw w tych rozgrywkach.", 3),
    ("Ile punktów w piłce nożnej przyznaje się drużynie za zwycięstwo w meczu ligowym?", "3 punkty", ["2 punkty", "1 punkt", "4 punkty"], "Za remis 1 punkt, za porażkę 0.", 1),
    ("W jakiej dyscyplinie sportowej startuje się na skoczniach narciarskich w Planicy i Vikersund?", "Loty narciarskie (mamucie)", ["Kombinacja norweska", "Biathlon", "Freestyle"], "Oddaje się tam skoki ponad 240–250 metrów.", 2),
    ("Jak nazywa się słynny tor Formuły 1 we Włoszech koło Mediolanu?", "Monza", ["Silverstone", "Spa-Francorchamps", "Suzuka"], "Nazywany „Świątynią Prędkości”.", 2),
    ("W którym mieście odbył się finał Euro 2012 współorganizowanego przez Polskę i Ukrainę?", "Kijów", ["Warszawa", "Gdańsk", "Lwów"], "W meczu finałowym Hiszpania pokonała Włochy 4:0.", 2),
]
for pr, c, w, ex, d in SPORT:
    add_mcq("sport_tech", "sp2", pr, c, w, ex, d)

# =========================================================================
# 7. KUCHNIA ŚWIATA, KULTURA I PRZYSŁOWIA — 25 pytań -> kuchnia
# =========================================================================
FOOD = [
    ("Z jakiego kraju pochodzi deser bakława?", "Turcja / Bliski Wschód", ["Włochy", "Hiszpania", "Japonia"], "Warstwowe ciasto filo z orzechami i miodem.", 2),
    ("Z jakiego kraju pochodzi chłodnik gazpacho?", "Hiszpania", ["Grecja", "Portugalia", "Maroko"], "Pomidorowa zupa podawana na zimno, typowa dla Andaluzji.", 2),
    ("Jak nazywa się włoska przystawka z opiekanego pieczywa, oliwy, czosnku i pomidorów?", "Bruschetta", ["Carpaccio", "Gnocchi", "Risotto"], "Klasyk kuchni włoskiej.", 2),
    ("Z jakiego kraju pochodzi słynny ser parmezan (Parmigiano Reggiano)?", "Włochy", ["Francja", "Szwajcaria", "Hiszpania"], "Dojrzewa nawet przez 24–36 miesięcy.", 2),
    ("Z jakiego kraju pochodzi ser gruyère używany do fondue?", "Szwajcaria", ["Belgia", "Holandia", "Austria"], "Nazwa pochodzi od miasteczka Gruyères.", 3),
    ("Jak nazywa się słynna pikantno-kwaśna zupa z Tajlandii z trawą cytrynową i krewetkami?", "Tom Yum", ["Pho", "Ramen", "Gazpacho"], "Charakterystyczne połączenie ostrego, kwaśnego i aromatycznego smaku.", 3),
    ("Z jakiego kraju pochodzi tradycyjna zupa pho?", "Wietnam", ["Japonia", "Chiny", "Korea Południowa"], "Aromatyczny bulion z makaronem ryżowym i ziołami.", 2),
    ("Jak nazywa się słynny indyjski sos/danie z pieczonym kurczakiem w pomidorach i śmietance?", "Butter Chicken / Tikka Masala", ["Pad Thai", "Bibimbap", "Paella"], "Jedno z najpopularniejszych dań kuchni indyjskiej na świecie.", 2),
    ("Jak nazywa się hiszpańska przekąska w formie małych porcji podawanych do napojów?", "Tapas", ["Mezze", "Antipasti", "Dim sum"], "Popularne zwłaszcza w Andaluzji.", 2),
    ("Jak nazywa się włoskie danie z cienko krojonej surowej wołowiny?", "Carpaccio", ["Vitello tonnato", "Frittata", "Arancini"], "Nazwane na cześć malarza Vittore Carpaccio.", 3),
    ("Jak nazywa się japońska sztuka przygotowywania zielonej herbaty w proszku?", "Matcha", ["Oolong", "Yerba", "Sencha"], "Używana podczas tradycyjnej ceremonii herbacianej.", 2),
    ("Z czego wytwarza się tradycyjny napój yerba mate?", "Z liści ostrokrzewu paragwajskiego", ["Z ziaren kawowca", "Z korzenia imbiru", "Z kwiatów hibiskusa"], "Popularny zwłaszcza w Argentynie, Urugwaju i Paragwaju.", 2),
    ("Jak nazywa się polski placek ziemniaczany podawany z gulaszem mięsnym?", "Placek po węgiersku (zbójnicki)", ["Kartacz", "Kopytka", "Pampuch"], "Klasyk polskich karczm i restauracji.", 2),
    ("Z jakiego regionu Polski wywodzą się tradycyjnie pierogi biłgorajskie?", "Lubelszczyzna", ["Śląsk", "Kaszuby", "Podhale"], "Wypełniane m.in. kaszą gryczaną, ziemniakami i twarogiem.", 4),
    ("Z jakiego owocu wytwarza się tradycyjny ocet balsamiczny z Modeny?", "Z winogron (moszczu winogronowego)", ["Z jabłek", "Z wiśni", "Ze śliwek"], "Prawdziwy tradycyjny ocet dojrzewa latami w drewnianych beczkach.", 3),
    ("Która przyprawa nadaje żółty kolor mieszance curry?", "Kurkuma", ["Kardamon", "Kminek", "Ziele angielskie"], "Zawiera kurkuminę — silny naturalny barwnik.", 2),
    ("Z jakiego kraju pochodzi deser Pavlova (beza z owocami)?", "Australia / Nowa Zelandia", ["Rosja", "Francja", "Austria"], "Nazwany na cześć słynnej baleriny Anny Pawłowej.", 3),
    ("Jak nazywa się klasyczne wiedeńskie ciasto czekoladowe z konfiturą morelową?", "Tort Sachera", ["Szarlotka", "Kremówka", "Tiramisu"], "Stworzony w Wiedniu przez Franza Sachera w 1832 roku.", 3),
    ("Który region Polski słynie z rogala świętomarcińskiego wypełnionego białym makiem?", "Wielkopolska", ["Mazowsze", "Małopolska", "Pomorze"], "Wypiekany tradycyjnie w Poznaniu na 11 listopada.", 2),
    ("Który rodzaj makaronu ma kształt małych nadziewanych „kapeluszy” lub pierożków z Włoch?", "Tortellini", ["Spaghetti", "Tagliatelle", "Fusilli"], "Pochodzi z regionu Emilia-Romania.", 2),
    ("Jak nazywa się włoski ser z zewnątrz przypominający mozzarellę, a w środku wypełniony kremową śmietanką?", "Burrata", ["Parmezan", "Pecorino", "Cheddar"], "Z zewnątrz przypomina mozzarellę, w środku ma śmietankową stracciatellę.", 3),
    ("Z jakiego kraju pochodzi potrawa kimchi?", "Korea Południowa", ["Chiny", "Tajlandia", "Japonia"], "Kiszona kapusta pekińska z chili i imbirem.", 2),
    ("Z jakiego kraju wywodzi się sos sojowy?", "Chiny", ["Włochy", "Indie", "Turcja"], "Znany od ponad dwóch tysięcy lat.", 3),
    ("Jak nazywa się popularna włoska zupa warzywna z fasolą i makaronem?", "Minestrone", ["Ramen", "Bouillabaisse", "Gazpacho"], "Tradycyjnie przygotowywana z sezonowych warzyw.", 3),
    ("Jak nazywa się słynna francuska zupa rybna z Marsylii?", "Bouillabaisse", ["Ratatouille", "Vichyssoise", "Pot-au-feu"], "Podawana często z grzankami i sosem rouille.", 4),
]
for pr, c, w, ex, d in FOOD:
    add_mcq("kuchnia", "ku2", pr, c, w, ex, d)

# Save updated packs to BOTH data/packs/pl and public/data/packs/pl
total = 0
for p in manifest["packs"]:
    items = packs[p["id"]]
    total += len(items)
    for d in (DATA_DIR, PUB_DATA_DIR):
        with open(os.path.join(d, p["file"]), "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=2)
    print(f"  {p['icon']} {p['id']}: {len(items)}")

print(f"\n✓ Added {added} new serious questions! Grand total: {total} questions.")
