#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Adds 8 brand-new serious TV-show categories (~40 questions each) AND splits
`mitologia` (Mitologia i Wierzenia) out of `historia_lit.json` (+ extra Slavic/world myths).
Outputs identical packs and updated manifest.json to data/packs/pl/ and public/data/packs/pl/.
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

NEW_PACK_DEFS = [
    {"id": "sztuka", "name": "Sztuka i Architektura", "icon": "🎨", "file": "sztuka.json", "color": "#E879F9"},
    {"id": "jezyk", "name": "Język, Przysłowia i Logika", "icon": "🗣️", "file": "jezyk.json", "color": "#38BDF8"},
    {"id": "motoryzacja", "name": "Motoryzacja i Transport", "icon": "🚗", "file": "motoryzacja.json", "color": "#FB923C"},
    {"id": "przyroda", "name": "Przyroda i Zwierzęta", "icon": "🐾", "file": "przyroda.json", "color": "#4ADE80"},
    {"id": "kosmos", "name": "Kosmos i Astronautyka", "icon": "🚀", "file": "kosmos.json", "color": "#818CF8"},
    {"id": "ekonomia", "name": "Ekonomia, Prawo i Marki", "icon": "💰", "file": "ekonomia.json", "color": "#FACC15"},
    {"id": "kultura_pl", "name": "Teatr, Kabaret i Kultura PL", "icon": "🎭", "file": "kultura_pl.json", "color": "#F43F5E"},
    {"id": "militaria", "name": "Militaria i Tajemnice", "icon": "⚔️", "file": "militaria.json", "color": "#94A3B8"},
    {"id": "mitologia", "name": "Mitologia i Wierzenia", "icon": "🏛️", "file": "mitologia.json", "color": "#C084FC"},
]

existing_pack_ids = {p["id"] for p in manifest["packs"]}
for npd in NEW_PACK_DEFS:
    if npd["id"] not in existing_pack_ids:
        manifest["packs"].append(npd)
    packs.setdefault(npd["id"], [])

# Move existing mit_* questions from historia_lit to mitologia
moved_mit = 0
kept_hl = []
for q in packs["historia_lit"]:
    if q["id"].startswith("mit_"):
        q["category"] = "mitologia"
        packs["mitologia"].append(q)
        moved_mit += 1
    else:
        kept_hl.append(q)
packs["historia_lit"] = kept_hl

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
    added_by_cat[cat] = added_by_cat.get(cat, 0) + 1
    return True

# 1. SZTUKA I ARCHITEKTURA (~36)
SZTUKA = [
    ("Kto namalował obraz „Mona Lisa” oraz „Ostatnia Wieczerza”?", "Leonardo da Vinci", ["Michał Anioł", "Rafael Santi", "Botticelli"], "Mona Lisa znajduje się w paryskim Luwrze.", 2),
    ("Kto namalował freski na sklepieniu Kaplicy Sykstyńskiej w Watykanie?", "Michał Anioł", ["Rafael Santi", "Leonardo da Vinci", "Caravaggio"], "Prace trwały w latach 1508–1512.", 2),
    ("Kto wyrzeźbił słynną marmurową „Pietę” oraz „Dawida”?", "Michał Anioł", ["Donatello", "Gian Lorenzo Bernini", "Antonio Canova"], "Marmurowy Dawid stoi we Florencji.", 2),
    ("Kto namalował „Gwiaździstą noc” i „Słoneczniki”?", "Vincent van Gogh", ["Claude Monet", "Paul Gauguin", "Paul Cézanne"], "Ikona postimpresjonizmu.", 2),
    ("Kto namalował „Krzyk” (1893)?", "Edvard Munch", ["Gustav Klimt", "Egon Schiele", "Wassily Kandinsky"], "Norweski malarz ekspresjonista.", 2),
    ("Kto jest autorem obrazu „Pocałunek” (1908) z wykorzystaniem płatków złota?", "Gustav Klimt", ["Alfons Mucha", "Henri Matisse", "Pablo Picasso"], "Czołowe dzieło wiedeńskiej secesji.", 3),
    ("Kto namalował „Trwałość pamięci” z miękkimi, rozpływającymi się zegarami?", "Salvador Dalí", ["René Magritte", "Joan Miró", "Max Ernst"], "Słynne dzieło surrealizmu.", 2),
    ("Kto namalował „Guernicę” — protest przeciwko wojnie domowej w Hiszpanii?", "Pablo Picasso", ["Francisco Goya", "Diego Velázquez", "El Greco"], "Powstała w 1937 roku.", 3),
    ("Kto namalował „Dziewczynę z perłą”?", "Johannes Vermeer", ["Rembrandt", "Frans Hals", "Jan Steen"], "Obraz znajduje się w muzeum Mauritshuis w Hadze.", 3),
    ("Kto jest autorem obrazu „Straż nocna”?", "Rembrandt van Rijn", ["Peter Paul Rubens", "Johannes Vermeer", "Hieronim Bosch"], "Jedno z najsłynniejszych dzieł holenderskiego Złotego Wieku.", 3),
    ("Kto namalował „Ogród rozkoszy ziemskich”?", "Hieronim Bosch", ["Pieter Bruegel", "Albrecht Dürer", "Lucas Cranach"], "Niezwykły tryptyk pełen fantastycznych symboli.", 4),
    ("Kto namalował „Narodziny Wenus”?", "Sandro Botticelli", ["Tycjan", "Andrea Mantegna", "Fra Angelico"], "Obraz znajduje się w Galerii Uffizi we Florencji.", 3),
    ("Kto namalował „Impresja, wschód słońca”, od którego wzięła nazwę cała epoka?", "Claude Monet", ["Pierre-Auguste Renoir", "Edgar Degas", "Édouard Manet"], "Namalowany w 1872 roku w Hawrze.", 3),
    ("Kto namalował „Dama z gronostajem” (znajdujący się w Krakowie)?", "Leonardo da Vinci", ["Rafael Santi", "Tycjan", "Caravaggio"], "Najcenniejszy obraz w polskich zbiorach (Muzeum Czartoryskich).", 2),
    ("W jakim mieście znajduje się muzeum Prado?", "Madryt", ["Barcelona", "Sewilla", "Lizbona"], "Jedno z najważniejszych muzeów malarstwa na świecie.", 3),
    ("W jakim mieście znajduje się muzeum Ermitaż?", "Petersburg", ["Moskwa", "Kijów", "Ryga"], "Mieszczący się m.in. w dawnym Pałacu Zimowym.", 3),
    ("W jakim mieście znajduje się muzeum Uffizi?", "Florencja", ["Rzym", "Wenecja", "Mediolan"], "Słynie z arcydzieł włoskiego renesansu.", 3),
    ("Który architekt zaprojektował niedokończoną bazylikę Sagrada Família w Barcelonie?", "Antoni Gaudí", ["Santiago Calatrava", "Renzo Piano", "Frank Gehry"], "Budowa trwa od 1882 roku.", 2),
    ("Kto zaprojektował futurystyczne Muzeum Guggenheima w Bilbao?", "Frank Gehry", ["Zaha Hadid", "Norman Foster", "Le Corbusier"], "Okryte falującymi płytami z tytanu.", 4),
    ("Jak nazywa się styl architektoniczny z wysokimi ostrołukami, witrażami i przyporami?", "Gotyk", ["Romanizm", "Barok", "Klasycyzm"], "Przykładem jest katedra Notre-Dame w Paryżu.", 2),
    ("Który styl architektoniczny charakteryzują bogate złocenia, dynamika i liczne rzeźby?", "Barok", ["Renesans", "Minimalizm", "Bauhaus"], "Dominował w Europie od końca XVI do XVIII wieku.", 2),
    ("Jak nazywa się rzymska świątynia wszystkich bogów ze słynną betonową kopułą z okulusem?", "Panteon", ["Koloseum", "Partenon", "Forum Romanum"], "Partenon znajduje się w Atenach.", 3),
    ("Jak nazywa się świątynia Ateny na ateńskim Akropolu?", "Partenon", ["Panteon", "Erechtejon", "Propyleje"], "Zbudowany w V wieku p.n.e.", 3),
    ("W jakim mieście znajduje się Tadź Mahal?", "Agra (Indie)", ["New Delhi", "Jaipur", "Mumbaj"], "Mauzoleum z białego marmuru zbudowane przez Szahdżahana.", 2),
    ("Który nurt artystyczny początku XX wieku reprezentują obrazy z rozbitymi na sześciany formami (Picasso, Braque)?", "Kubizm", ["Fowizm", "Surrealizm", "Pop-art"], "Zrewolucjonizował spojrzenie na perspektywę.", 3),
    ("Kto jest czołowym przedstawicielem pop-artu (puszki zupy Campbell, portrety Marilyn Monroe)?", "Andy Warhol", ["Roy Lichtenstein", "Jackson Pollock", "Banksy"], "Tworzył metodą serigrafii.", 2),
    ("Który amerykański malarz zasłynął techniką rozchlapywania farby (action painting)?", "Jackson Pollock", ["Mark Rothko", "Edward Hopper", "Jasper Johns"], "Klasyk ekspresjonizmu abstrakcyjnego.", 4),
    ("Kto namalował „Nocne marki” (Nighthawks) — scenę w nocnej amerykańskiej restauracji?", "Edward Hopper", ["Norman Rockwell", "Grant Wood", "Andrew Wyeth"], "Ikona amerykańskiego realizmu z 1942 roku.", 4),
    ("Który malarz stworzył słynną serię drzeworytów z „Wielką falą w Kanagawie”?", "Katsushika Hokusai", ["Utagawa Hiroshige", "Kitagawa Utamaro", "Takashi Murakami"], "Arcydzieło japońskiej sztuki ukiyo-e.", 3),
    ("Jak nazywa się niemiecka szkoła projektowania założona przez Waltera Gropiusa w 1919 roku?", "Bauhaus", ["De Stijl", "Secesja", "Art Déco"], "Fundamentalny wpływ na współczesną architekturę i design.", 4),
    ("Jak nazywa się słynny polski rzeźbiarz tworzący monumentalne brązowe głowy i torsy na całym świecie?", "Igor Mitoraj", ["Katarzyna Kobro", "Magdalena Abakanowicz", "Xawery Dunikowski"], "Jego monumentalne brązy zdobią m.in. Kraków i Paryż.", 4),
    ("Która polska rzeźbiarka zasłynęła z wielkoformatowych kompozycji z tkaniny zwanych abakanami?", "Magdalena Abakanowicz", ["Alina Szapocznikow", "Tamara Łempicka", "Olga Boznańska"], "Współtworzyła światową awangardę sztuki współczesnej.", 4),
    ("Która polska malarka była ikoną stylu art déco i malowała zgeometryzowane portrety arystokracji?", "Tamara Łempicka", ["Zofia Stryjeńska", "Olga Boznańska", "Anna Bilińska"], "Jej obrazy osiągają na aukcjach ceny milionów dolarów.", 3),
    ("Kto namalował słynne „Rozstrzelanie powstańców madryckich 3 maja 1808 roku”?", "Francisco Goya", ["Diego Velázquez", "El Greco", "Bartolomé Esteban Murillo"], "Jedno z najsilniejszych antywojennych dzieł malarstwa.", 4),
    ("Kto namalował „Syn człowieczy” — mężczyznę w meloniku z zielonym jabłkiem przed twarzą?", "René Magritte", ["Salvador Dalí", "Giorgio de Chirico", "Marcel Duchamp"], "Belgijski malarz surrealista.", 3),
    ("W jakim mieście stoi rzeźba „Myśliciel” Auguste'a Rodina (główne muzeum artysty)?", "Paryż", ["Lyon", "Bruksela", "Genewa"], "Pierwotnie była częścią projektu „Bram Piekieł”.", 3),
]
for pr, c, w, ex, d in SZTUKA:
    add_mcq("sztuka", "art", pr, c, w, ex, d)

# 2. JĘZYK POLSKI, PRZYSŁOWIA I LOGIKA (~36)
JEZYK = [
    ("Co oznacza związek frazeologiczny „syzyfowa praca”?", "Ciężki, niekończący się i bezskuteczny trud", ["Praca wykonana w pośpiechu", "Łatwe i szybkie zadanie", "Działanie nielegalne"], "Nawiązuje do mitu o królu Syzyfie.", 2),
    ("Co oznacza określenie „pyrrusowe zwycięstwo”?", "Zwycięstwo okupione ogromnymi, nieopłacalnymi stratami", ["Szybki triumf bez walki", "Wygrana dzięki podstępowi", "Zwycięstwo przez walkower"], "Od króla Epiru Pyrrusa walczącego z Rzymem.", 3),
    ("Co oznacza powiedzenie „przekroczyć Rubikon”?", "Podjąć nieodwołalną, ryzykowną decyzję", ["Zmienić zdanie w ostatniej chwili", "Podróżować bez celu", "Popełnić błąd ortograficzny"], "Nawiązuje do decyzji Juliusza Cezara z 49 r. p.n.e.", 2),
    ("Co oznacza zwrot „koń trojański”?", "Podstępne zagrożenie ukryte pod pozorem prezentu", ["Niezawodny sojusznik", "Bardzo szybki posłaniec", "Twardy opór"], "Nawiązuje do legendy o zdobyciu Troi.", 2),
    ("Co oznacza określenie „szara eminencja”?", "Osoba mająca realną władzę zza kulis", ["Starszy, doświadczony lekarz", "Nauczyciel akademicki", "Osoba unikająca odpowiedzialności"], "Pierwotnie przydomek doradcy kardynała Richelieu.", 3),
    ("Co oznacza powiedzenie „przeciąć węzeł gordyjski”?", "Rozwiązać skomplikowany problem w prosty, zdecydowany sposób", ["Zerwać przyjaźń", "Odłożyć decyzję na później", "Zaplątać się w kłamstwach"], "Przypisywane Aleksandrowi Wielkiemu.", 3),
    ("Co oznacza określenie „białe kruki”?", "Bardzo rzadkie, cenne książki lub przedmioty", ["Ludzie o wyjątkowej uczciwości", "Zimowe ptaki wędrowne", "Błędy w druku"], "Używane zwłaszcza w antykwariatach.", 2),
    ("Co oznacza wyraz obcy „oksymoron”?", "Zestawienie dwóch sprzecznych ze sobą pojęć (np. żywy trup)", ["Powtórzenie tych samych słów", "Przesadnia w opisie", "Zdrobnienie nazwy"], "Częsty środek stylistyczny w poezji.", 3),
    ("Co oznacza wyraz „palindrom”?", "Wyraz lub zdanie brzmiące tak samo od przodu i od tyłu", ["Wyraz o dwóch znaczeniach", "Rym na końcu wersu", "Skrótowiec z pierwszych liter"], "Przykładem jest „kajak” lub „radar”.", 2),
    ("Co oznacza wyraz „anagram”?", "Słowo powstałe przez przestawienie liter innego słowa", ["Słowo o przeciwnym znaczeniu", "Zapożyczenie z łaciny", "Słowo dźwiękonaśladowcze"], "Np. „kasa” → „saka” lub „trama” → „marta”.", 3),
    ("Co oznacza słowo „pleonazm”?", "Zbędne powtórzenie tej samej treści (np. masło maślane)", ["Zgrabne porównanie", "Gra słów", "Skrót myślowy"], "W mowie potocznej często mówi się np. „cofać się do tyłu”.", 3),
    ("Co oznacza łacińska sentencja „Carpe diem”?", "Chwytaj dzień (korzystaj z chwili obecnej)", ["Pamiętaj o śmierci", "Kości zostały rzucone", "W zdrowym ciele zdrowy duch"], "Pochodzi z pieśni rzymskiego poety Horacego.", 2),
    ("Co oznacza łacińska sentencja „Memento mori”?", "Pamiętaj o śmierci", ["Wiem, że nic nie wiem", "Chwytaj dzień", "Czas leczy rany"], "Popularne motto w sztuce średniowiecza i baroku.", 2),
    ("Co oznacza łacińskie wyrażenie „tabula rasa”?", "Czysta tablica (niezapisany umysł)", ["Błąd w sztuce", "Twarde prawo", "Na własne ryzyko"], "Używane w filozofii Johna Locke'a.", 3),
    ("Co oznacza łacińskie wyrażenie „persona non grata”?", "Osoba niepożądana", ["Osoba godna zaufania", "Główny świadek", "Nieznany autor"], "Częsty termin w dyplomacji.", 3),
    ("Co oznacza słowo „elokwentny”?", "Mówiący płynnie, pięknie i przekonywająco", ["Bardzo skromny", "Skryty i małomówny", "Łatwowierny"], "Od łacińskiego słowa oznaczającego wymowę.", 2),
    ("Co oznacza słowo „efemeryczny”?", "Krótkotrwały, ulotny, przemijający", ["Niezwykle trwały", "Tajemniczy i mroczny", "Głośny"], "Np. efemeryczna sława.", 4),
    ("Co oznacza słowo „prokrastynacja”?", "Chroniczne odkładanie obowiązków na później", ["Nadmierna dokładność", "Wczesne wstawanie", "Szybkie podejmowanie decyzji"], "Częste zjawisko w psychologii pracy i nauki.", 2),
    ("Która forma jest poprawna w języku polskim?", "Wziąć", ["Wziąść", "Wziónć", "Wzięć"], "Czasownik „wziąć” nigdy nie ma „ś” w bezokoliczniku.", 1),
    ("Która forma jest poprawna?", "W każdym razie", ["W każdym bądź razie", "W każdym bądz razie", "W każdym raz"], "„W każdym bądź razie” jest niepoprawnym połączeniem dwóch zwrotów.", 2),
    ("Które zdanie jest poprawne?", "Wyszłam po bułki", ["Wyszłam za bułkami", "Wyszłam na bułki", "Wyszłam do bułek"], "Idziemy „po” coś (w celu kupienia/przyniesienia).", 2),
    ("Jak brzmi poprawna forma dopełniacza liczby mnogiej słowa „pomarańcza”?", "Pomarańczy", ["Pomarańczów", "Pomarańcz", "Pomarańczi"], "Zgodnie z regułą dla rzeczowników rodzaju żeńskiego zakończonych na miękką spółgłoskę.", 4),
    ("Który znak interpunkcyjny służy do wprowadzania wyliczenia lub cytatu?", "Dwukropek", ["Średnik", "Myślnik", "Nawias"], "Np. Kupiłem: chleb, masło i ser.", 2),
    ("Co oznacza słowo „dychotomia”?", "Podział na dwie wzajemnie wykluczające się części", ["Chaos i nieporządek", "Trójstopniowa hierarchia", "Współpraca grupowa"], "Często używane w filozofii i logice.", 4),
    ("Jak w logice nazywa się błąd polegający na atakowaniu osoby zamiast jej argumentów?", "Argumentum ad hominem", ["Argumentum ad populum", "Fałszywa dylemat", "Równia pochyła"], "Jedna z najczęstszych sztuczek erystycznych.", 3),
    ("Na czym polega błąd logiczny „fałszywa przyczynowość” (post hoc)?", "Uznanie, że jeśli A wydarzyło się przed B, to A wywołało B", ["Powtarzanie tezy w dowodzie", "Nadmierne uogólnienie", "Powołanie się na autorytet"], "Korelacja nie oznacza jeszcze przyczynowości.", 4),
    ("W pokoju są 3 lampy, a na zewnątrz 3 włączniki. Możesz wejść do pokoju tylko raz. Jak sprawdzić, który włącznik pasuje do której lampy?", "Włączyć 1., po chwili wyłączyć i włączyć 2. (ciepło żarówki)", ["Nie da się tego zrobić", "Włączyć wszystkie trzy naraz", "Włączyć tylko 1. i 3."], "Klasyczna zagadka logiczna wykorzystująca temperaturę żarówki.", 3),
    ("Wyprzedzasz biegacza, który zajmuje 2. miejsce w wyścigu. Na którym miejscu jesteś?", "Na 2. miejscu", ["Na 1. miejscu", "Na 3. miejscu", "Na ostatnim"], "Nie wyprzedziłeś lidera, tylko drugiego zawodnika!", 2),
    ("Ile razy można odjąć liczbę 5 od liczby 25?", "Tylko 1 raz (potem odejmujesz od 20)", ["5 razy", "4 razy", "6 razy"], "Klasyczna pułapka językowa.", 2),
    ("Ojciec Kasi ma 5 córek: Nana, Nene, Nini, Nono. Jak ma na imię piąta córka?", "Kasia", ["Nunu", "Nana", "Nie wiadomo"], "Odpowiedź ukryta jest w pierwszym zdaniu pytania.", 2),
    ("Co oznacza idiom „kura znosząca złote jaja”?", "Źródło stałych i dużych korzyści", ["Bardzo chciwa osoba", "Rzadki gatunek ptaka", "Nieudana inwestycja"], "Od bajki Ezopa.", 2),
    ("Co oznacza określenie „pięta achillesowa”?", "Najsłabszy, wrażliwy punkt", ["Niezwykła odwaga", "Przewaga taktyczna", "Wielka duma"], "Nawiązuje do mitu o Achillesie.", 2),
    ("Który język należy do rodziny ugrofińskiej (nie indoeuropejskiej) w Europie?", "Węgierski", ["Rumuński", "Czeski", "Grecki"], "Do tej rodziny należą także fiński i estoński.", 3),
    ("Który język w Europie nie ma znanych żyjących krewnych (jest językiem izolowanym)?", "Baskijski", ["Kataloński", "Islandzki", "Słoweński"], "Używany w Kraju Basków w Hiszpanii i Francji.", 4),
    ("Co oznacza skrót „ibid.” w przypisach naukowych?", "W tym samym miejscu (cytowanym poprzednio)", ["Porównaj z innym źródłem", "I inni autorzy", "Bez roku wydania"], "Od łacińskiego ibidem.", 4),
    ("Co oznacza skrót „et al.” w bibliografii?", "I inni (pozostali autorzy)", ["W tym samym dziele", "Zob. wyżej", "Rok nieznany"], "Od łacińskiego et alii.", 3),
]
for pr, c, w, ex, d in JEZYK:
    add_mcq("jezyk", "jez", pr, c, w, ex, d)

# 3. MOTORYZACJA I TRANSPORT (~35)
MOTO = [
    ("Z którego kraju pochodzi marka samochodów Ferrari?", "Włochy", ["Niemcy", "Francja", "Hiszpania"], "Siedziba firmy mieści się w Maranello.", 1),
    ("Z którego kraju pochodzi marka Volvo?", "Szwecja", ["Norwegia", "Dania", "Finlandia"], "Słynie z innowacji w dziedzinie bezpieczeństwa, m.in. pasów trzypunktowych.", 2),
    ("Z którego kraju pochodzi marka Škoda?", "Czechy", ["Słowacja", "Polska", "Niemcy"], "Jedna z najstarszych marek motoryzacyjnych na świecie (od 1895 r.).", 1),
    ("Z którego kraju pochodzi marka Subaru?", "Japonia", ["Korea Południowa", "Chiny", "USA"], "Słynie z silników typu bokser i napędu AWD.", 2),
    ("Z którego kraju pochodzi marka Kia oraz Hyundai?", "Korea Południowa", ["Japonia", "Chiny", "Tajwan"], "Obie należą do tej samej grupy motoryzacyjnej.", 2),
    ("Z którego kraju pochodzi marka Porsche?", "Niemcy", ["Austria", "Szwajcaria", "Włochy"], "Główna siedziba znajduje się w Stuttgarcie.", 2),
    ("Z którego kraju pochodzi marka Lamborghini?", "Włochy", ["Hiszpania", "Francja", "Szwajcaria"], "Początkowo firma produkowała traktory.", 2),
    ("Z którego kraju pochodzi marka Rolls-Royce?", "Wielka Brytania", ["USA", "Niemcy", "Francja"], "Ikona brytyjskiej motoryzacji luksusowej (obecnie własność BMW).", 2),
    ("Która marka ma w logo trójramienną gwiazdę symbolizującą ląd, wodę i powietrze?", "Mercedes-Benz", ["BMW", "Audi", "Lexus"], "Tradycyjnie jedna z najstarszych marek świata.", 2),
    ("Co oznaczają cztery splecione pierścienie w logo Audi?", "Połączenie czterech firm w Auto Union (1932)", ["Cztery cylindry silnika", "Cztery koła napędowe", "Cztery etapy produkcji"], "Audi, DKW, Horch i Wanderer.", 3),
    ("Jaką nazwę nosi pierwszy samochód elektryczny produkowany masowo przez markę Tesla (sedan z 2012 r.)?", "Model S", ["Model 3", "Model X", "Cybertruck"], "Zdefiniował nowoczesny rynek aut elektrycznych.", 2),
    ("Jaki był pierwszy polski popularny samochód osobowy produkowany masowo na licencji Fiata w latach 70.?", "Fiat 126p (Maluch)", ["Polonez", "Syrena", "Warszawa"], "Zmotoryzował Polskę — wyprodukowano ponad 3,3 mln sztuk.", 1),
    ("W jakim polskim mieście produkowano samochody Polonez i FSO 125p?", "Warszawa (Żerań)", ["Bielsko-Biała", "Tychy", "Poznań"], "Fabryka Samochodów Osobowych działała od 1951 roku.", 2),
    ("Jak nazywa się najsłynniejszy 24-godzinny wyścig wytrzymałościowy we Francji?", "24h Le Mans", ["Grand Prix Monako", "Rajd Dakar", "Indy 500"], "Rozgrywany na torze Circuit de la Sarthe.", 2),
    ("Jak nazywa się najsłynniejszy rajd terenowy na świecie (dawniej Paryż–Dakar)?", "Rajd Dakar", ["Rajd Monte Carlo", "Rajd Polski", "WRC Safari"], "Obecnie odbywa się w Arabii Saudyjskiej.", 2),
    ("Jak nazywa się jednostka mocy silnika często używana obok kilowatów (kW)?", "Koń mechaniczny (KM)", ["Niutonometr (Nm)", "Decybel (dB)", "Wolt (V)"], "1 kW to około 1,36 KM.", 2),
    ("Jak nazywa się miara siły obrotowej silnika?", "Moment obrotowy (Nm)", ["Pojemność skokowa", "Stopień sprężania", "Ciśnienie oleju"], "Wyrażany w niutonometrach.", 3),
    ("Który silnik spalinowy nie posiada świec zapłonowych (zapłon samoczynny)?", "Silnik Diesla", ["Silnik benzynowy", "Silnik Wankla", "Silnik dwusuwowy benzynowy"], "Zapłon następuje wskutek wysokiego ciśnienia i temperatury sprężonego powietrza.", 2),
    ("Jak nazywa się silnik z obrotowym tłokiem zamiast klasycznych cylindrów?", "Silnik Wankla", ["Silnik bokser", "Silnik rzędowy", "Silnik widlasty"], "Stosowany m.in. w sportowych modelach Mazdy (RX-7, RX-8).", 4),
    ("Co oznacza skrót ABS w samochodach?", "Anti-lock Braking System", ["Automatic Brake Sensor", "Air Bag System", "Active Balance Steering"], "Zapobiega blokowaniu kół podczas gwałtownego hamowania.", 2),
    ("Co oznacza skrót ESP w systemach bezpieczeństwa auta?", "Electronic Stability Program", ["Engine Speed Protection", "Emergency Stop Power", "External Sensor Pack"], "Pomaga utrzymać tor jazdy podczas poślizgu.", 3),
    ("Który system służy do ochrony przed obrażeniami przez wypełnienie poduszki gazem podczas zderzenia?", "Airbag (poduszka powietrzna)", ["ABS", "ISOFIX", "TPMS"], "Aktywuje się w ułamku sekundy.", 1),
    ("Jaki jest najszybszy rodzaj pociągu na świecie (unoszony magnetycznie)?", "Maglev", ["TGV", "Shinkansen", "ICE"], "Japoński SCMaglev przekroczył na testach 600 km/h.", 3),
    ("W którym kraju kursują słynne szybkie pociągi Shinkansen?", "Japonia", ["Francja", "Niemcy", "Chiny"], "Uruchomione w 1964 roku na igrzyska w Tokio.", 2),
    ("Który europejski pociąg dużych prędkości łączy m.in. Paryż i Lyon?", "TGV", ["Pendolino", "Eurostar", "AVE"], "Train à Grande Vitesse.", 2),
    ("Jak nazywa się tunel kolejowy pod kanałem La Manche łączący Francję i Wielką Brytanię?", "Eurotunel", ["Tunel Świętego Gotarda", "Tunel Seikan", "Tunel Brenner"], "Otwarty w 1994 roku.", 2),
    ("Jak nazywał się jedyny szeroko używany naddźwiękowy samolot pasażerski Europy?", "Concorde", ["Boeing 747", "Airbus A380", "Dreamliner"], "Pokonywał trasę Paryż–Nowy Jork w ok. 3,5 godziny.", 2),
    ("Który samolot pasażerski jest największym na świecie pod względem liczby miejsc (dwupokładowy)?", "Airbus A380", ["Boeing 737", "Boeing 787", "Embraer 195"], "Ma cztery silniki i mieści nawet ponad 800 pasażerów.", 3),
    ("Które dwie firmy dominują na światowym rynku dużych samolotów pasażerskich?", "Boeing i Airbus", ["Lockheed i Cessna", "Embraer i Bombardier", "Rolls-Royce i Saab"], "Airbus to europejskie konsorcjum, Boeing to firma z USA.", 2),
    ("Jak nazywa się słynny port lotniczy w Londynie (największy w Europie pod względem ruchu)?", "Heathrow", ["Gatwick", "Stansted", "Luton"], "Kod IATA lotniska to LHR.", 2),
    ("Jaki jest 3-literowy kod IATA Lotniska Chopina w Warszawie?", "WAW", ["KRK", "GDN", "WMI"], "WMI to lotnisko Warszawa-Modlin.", 2),
    ("Które państwo ma największą na świecie sieć kolei dużych prędkości?", "Chiny", ["Japonia", "Francja", "Hiszpania"], "Ponad 40 tysięcy kilometrów linii.", 3),
    ("Z którego kraju pochodzi firma samochodowa Bugatti (obecna siedziba)?", "Francja", ["Włochy", "Niemcy", "Szwajcaria"], "Założona w Molsheim w Alzacji.", 3),
    ("Który kierowca wygrał słynne Grand Prix Kanady F1 w 2008 roku jako jedyny dotychczas Polak w F1?", "Robert Kubica", ["Miko Marczyk", "Krzysztof Hołowczyc", "Rafał Sonik"], "Triumfował za kierownicą BMW Sauber.", 2),
    ("Jak nazywa się największy producent motocykli z USA znany z ciężkich chopperów?", "Harley-Davidson", ["Ducati", "Kawasaki", "Triumph"], "Założony w Milwaukee w 1903 roku.", 2),
]
for pr, c, w, ex, d in MOTO:
    add_mcq("motoryzacja", "mot", pr, c, w, ex, d)

# 4. PRZYRODA I ZWIERZĘTA (~35)
PRZYRODA = [
    ("Które zwierzę lądowe jest najszybsze na świecie?", "Gepard", ["Lew", "Antylopa widłoroga", "Struś"], "Osiąga chwilowo ponad 100 km/h.", 1),
    ("Który ptak potrafi latać do tyłu?", "Koliber", ["Jerzyk", "Sokół wędrowny", "Jaskółka"], "Uderza skrzydłami nawet kilkadziesiąt razy na sekundę.", 2),
    ("Który ptak jest najszybszy w locie nurkowym (ponad 300 km/h)?", "Sokół wędrowny", ["Orzeł przedni", "Albatros", "Bocian"], "Podczas ataku pikuje z zawrotną prędkością.", 2),
    ("Który ptak ma największą rozpiętość skrzydeł wśród żyjących gatunków?", "Albatros wędrowny", ["Kondor wielki", "Pelikan", "Łabędź"], "Może osiągać do 3,5 metra rozpiętości.", 3),
    ("Jak nazywa się największy obecnie żyjący gad na Ziemi?", "Krokodyl różańcowy", ["Waran z Komodo", "Anakonda zielona", "Pyton siatkowy"], "Osiąga nawet ponad 6 metrów długości.", 3),
    ("Która jaszczurka jest największą i najcięższą jaszczurką świata?", "Waran z Komodo", ["Legwan zielony", "Gekon", "Kameleon"], "Żyje na kilku wyspach w Indonezji.", 2),
    ("Który ssak składa jaja zamiast rodzić żywe młode (stekowiec)?", "Dziobak (i kolczatka)", ["Koala", "Kangur", "Wombat"], "Występuje w Australii i na Tasmanii.", 2),
    ("Ile komór serca ma żaba (płaz)?", "3 (dwa przedsionki i jedna komora)", ["2", "4", "1"], "Ssaki i ptaki mają serce czterojamowe.", 4),
    ("Ile par odnóży mają owady?", "3 pary (6 nóg)", ["4 pary (8 nóg)", "2 pary (4 nogi)", "5 par"], "Pajęczaki mają 4 pary odnóży.", 2),
    ("Który gatunek zwierząt żyje najdłużej wśród kręgowców (nawet ponad 250–400 lat)?", "Rekin polarny", ["Żółw olbrzymi", "Słoń indyjski", "Wroniec"], "Żyje w zimnych wodach północnego Atlantyku i Arktyki.", 4),
    ("Jak nazywa się największe drapieżne zwierzę lądowe świata?", "Niedźwiedź polarny", ["Tygrys syberyjski", "Lew afrykański", "Hiena"], "Samce mogą ważyć ponad 600–700 kg.", 2),
    ("Które zwierzę ma najdłuższą ciążę wśród ssaków (ok. 22 miesiące)?", "Słoń afrykański", ["Żyrafa", "Nosorożec", "Kaszałot"], "Prawie dwa lata!", 2),
    ("Jak nazywa się największy ptak żyjący na Ziemi (nielot)?", "Struś afrykański", ["Emu", "Kazuar", "Nandu"], "Ma też największe oczy wśród kręgowców lądowych.", 1),
    ("Który owad potrafi podnieść ciężar wielokrotnie większy od własnego ciała i tworzy złożone kolonie?", "Mrówka", ["Komar", "Mucha", "Ważka"], "Żyją w społecznościach z podziałem na kasty.", 1),
    ("Które drzewo jest najwyższym gatunkiem drzewa na Ziemi?", "Sekwoja wieczniezielona", ["Baobab", "Dąb szypułkowy", "Modrzew"], "Najwyższy okaz (Hyperion) mierzy ponad 115 m.", 3),
    ("Które drzewo w Polsce słynie z potężnego pnia i długowieczności (np. Bartek)?", "Dąb szypułkowy", ["Brzoza brodawkowata", "Sosna zwyczajna", "Wierzba"], "Dąb Bartek rośnie w województwie świętokrzyskim.", 2),
    ("Jak nazywa się symboliczne zwierzę Puszczy Białowieskiej (największy ssak Europy)?", "Żubr", ["Łoś", "Jeleń", "Bóbr"], "W XX wieku został uratowany przed całkowitym wyginięciem.", 1),
    ("Który drapieżny kot żyje naturalnie na wolności w Polsce (m.in. w Bieszczadach i Puszczy)?", "Ryś euroazjatycki", ["Żbik (to nie ryś)", "Puma", "Tygrys"], "W Polsce żyje również mały drapieżnik żbik, ale ryś jest największym kotowatym.", 2),
    ("Jak nazywa się największy gryzoń Polski (i Europy), który buduje tamy i żeremia?", "Bóbr europejski", ["Piżmak", "Wydra", "Świstak"], "Wydra jest łasicowatym, nie gryzoniem.", 2),
    ("Jak nazywa się największy gryzoń świata pochodzący z Ameryki Południowej?", "Kapibara", ["Bóbr", "Szynszyla", "Świnka morska"], "Świetnie pływa i żyje w stadach.", 2),
    ("Które zwierzę afrykańskie jest najsilniej związane z rzekami i statystycznie najgroźniejsze dla ludzi wśród dużych ssaków?", "Hipopotam", ["Żyrafa", "Zebra", "Gepard"], "Jest bardzo terytorialny i biega szybciej od człowieka.", 3),
    ("Jak nazywa się jedyny ssak okryty rogowymi łuskami (często przemycany)?", "Łuskowiec (pangolin)", ["Pancernik", "Mrówkojad", "Tarsjusz"], "Łuski zbudowane są z keratyny.", 4),
    ("Jak nazywa się zjawisko zimowego snu niedźwiedzi lub jeży?", "Hibernacja (lub sen zimowy)", ["Estywacja", "Migracja", "Mimikra"], "Estywacja to z kolei sen letni w czasie upałów i suszy.", 2),
    ("Jak nazywa się zdolność bezbronnych zwierząt do upodabniania się do groźnych gatunków lub otoczenia?", "Mimikra", ["Echolokacja", "Symbioza", "Metamorfoza"], "Np. motyle przypominające liście.", 3),
    ("Jak nazywa się wzajemnie korzystne współżycie dwóch różnych gatunków (np. błazenka i ukwiała)?", "Symbioza (mutualizm)", ["Pasożytnictwo", "Konkurencja", "Drapieżnictwo"], "Oba organizmy odnoszą korzyść.", 3),
    ("Które z poniższych zwierząt potrafi używać echolokacji w ciemności?", "Delfin i nietoperz", ["Orzeł i sowa", "Kameleon i żaba", "Wilk i lis"], "Wysyłają ultradźwięki i odbierają echo od przeszkód.", 2),
    ("Jak nazywa się największa rafa koralowa na świecie?", "Wielka Rafa Koralowa (Australia)", ["Rafa Morza Czerwonego", "Rafa Belize", "Rafa Malediwska"], "Widoczna nawet z orbity okołoziemskiej.", 2),
    ("Które zwierzę ma najdłuższy język proporcjonalnie do ciała do łapania owadów?", "Kameleon", ["Żaba", "Dzięcioł", "Mrówkojad"], "Wystrzeliwuje go z ogromnym przyspieszeniem.", 2),
    ("Z jakiego zwierzęcia pozyskuje się tradycyjnie naturalny jedwab?", "Z kokonów jedwabnika morwowego", ["Z pająków krzyżaków", "Z pszczół", "Z motyli monarchów"], "Hodowlę rozpoczęto w starożytnych Chinach.", 3),
    ("Ile kończyn ma ośmiornica?", "8 ramion", ["10 ramion", "6 ramion", "12 ramion"], "Kałamarnice mają z kolei 8 ramion i 2 dłuższe macki (razem 10).", 1),
    ("Który największy polski ptak drapieżny jest pierwowzorem białego orła na godle Polski?", "Bielik", ["Sokół wędrowny", "Jastrząb", "Pustułka"], "Bielik nie jest orłem właściwym, lecz orłanem.", 3),
    ("Jak nazywa się gatunek grzyba jadalnego z białym trzonem i brązowym kapeluszem uważany za „króla lasu”?", "Borowik szlachetny (prawdziwek)", ["Kurka", "Maślak", "Koźlarz"], "Jeden z najbardziej cenionych grzybów w Polsce.", 2),
    ("Która roślina owadożerna występuje naturalnie na torfowiskach w Polsce?", "Rosiczka", ["Muchołówka amerykańska", "Dzbanecznik", "Raflezja"], "Łapie drobne owady lepkimi kropelkami na liściach.", 3),
    ("Który las tropikalny wytwarza ogromną część wilgoci i tlenu na Ziemi i leży głównie w Brazylii?", "Puszcza Amazońska", ["Tajga", "Las Kongijski", "Pampa"], "Największy las równikowy świata.", 2),
    ("Ile żołądków (przedżołądków/komór) ma krowa jako przeżuwacz?", "4", ["2", "3", "6"], "Żwacz, czepiec, księgi i trawieniec.", 3),
]
for pr, c, w, ex, d in PRZYRODA:
    add_mcq("przyroda", "prz", pr, c, w, ex, d)

# 5. KOSMOS I ASTRONAUTYKA (~35)
KOSMOS = [
    ("Która misja kosmiczna jako pierwsza wylądowała z ludźmi na Księżycu w 1969 roku?", "Apollo 11", ["Apollo 13", "Gemini 4", "Mercury 7"], "Neil Armstrong i Buzz Aldrin spacerowali po Morzu Spokoju.", 1),
    ("Który astronauta jako drugi postawił stopę na Księżycu?", "Buzz Aldrin", ["Michael Collins", "Alan Shepard", "Pete Conrad"], "Michael Collins pozostawał wtedy w module dowodzenia na orbicie.", 2),
    ("Która sonda NASA wystrzelona w 1977 roku stała się najdalszym obiektem stworzonym przez człowieka?", "Voyager 1", ["Pioneer 10", "New Horizons", "Cassini"], "Weszła już w przestrzeń międzygwiazdową.", 2),
    ("Która sonda NASA dostarczyła w 2015 roku pierwsze dokładne zdjęcia Plutona?", "New Horizons", ["Voyager 2", "Juno", "Galileo"], "Przeleciała także obok obiektu Arrokoth w Pasie Kuipera.", 3),
    ("Jak nazywa się najsłynniejszy łazik NASA na Marsie pracujący od 2012 roku (zasilany plutonem)?", "Curiosity", ["Spirit", "Opportunity", "Sojourner"], "Od 2021 roku towarzystwo dotrzymuje mu łazik Perseverance.", 2),
    ("Jak nazywał się mały śmigłowiec, który wykonał pierwsze kontrolowane loty na Marsie?", "Ingenuity", ["Perseverance", "Dragonfly", "Pathfinder"], "Wykonał aż 72 loty zamiast planowanych pięciu.", 3),
    ("Jak nazywa się międzynarodowy program powrotu człowieka na Księżyc prowadzony przez NASA?", "Artemis", ["Orion", "Gateway", "Gemini"], "Nazwany na cześć bogini Artemidy — siostry Apolla.", 2),
    ("Jak nazywa się wspólna stacja orbitalna krążąca nad Ziemią od 1998 roku?", "ISS (Międzynarodowa Stacja Kosmiczna)", ["Mir", "Skylab", "Tiangong"], "Okrąża Ziemię co około 90 minut.", 2),
    ("Jak nazywa się najpotężniejsza rakieta nośna w pełni wielokrotnego użytku rozwijana przez SpaceX?", "Starship", ["Falcon 9", "Saturn V", "Ariane 6"], "Składa się z boostera Super Heavy i statku Starship.", 2),
    ("Jak nazywa się największa rakieta użyta w programie Apollo?", "Saturn V", ["Delta IV", "Atlas V", "Wostok"], "Mierzyła 110 metrów wysokości.", 3),
    ("Która agencja kosmiczna zrzesza kraje europejskie (w tym Polskę)?", "ESA", ["NASA", "JAXA", "Roskosmos"], "Polska jest członkiem ESA od 2012 roku.", 2),
    ("Jak nazywa się polski naukowiec z NASA/ESA i astronauta wybrany do misji na ISS (Axiom-4)?", "Sławosz Uznański-Wiśniewski", ["Mirosław Hermaszewski", "Aleksander Wolszczan", "Bohdan Paczyński"], "Drugi Polak w historii wyznaczony do lotu w kosmos.", 3),
    ("Który polski astronom odkrył w 1992 roku pierwsze potwierdzone planety poza Układem Słonecznym (wokół pulsara)?", "Aleksander Wolszczan", ["Mikołaj Kopernik", "Jan Heweliusz", "Tadeusz Banachiewicz"], "Przełomowe odkrycie współczesnej astronomii.", 4),
    ("Który gdański astronom z XVII wieku tworzył słynne mapy Księżyca i obserwatorium Stellaeburgum?", "Jan Heweliusz", ["Mikołaj Kopernik", "Johannes Kepler", "Tycho Brahe"], "Był też burmistrzem i browarnikiem w Gdańsku.", 4),
    ("Który astronom sformułował trzy prawa ruchu planet po eliptycznych orbitach?", "Johannes Kepler", ["Galileusz", "Izaak Newton", "Edwin Hubble"], "Opisał ruch planet na podstawie obserwacji Tycho Brahego.", 3),
    ("Który astronom udowodnił, że inne galaktyki oddalają się od siebie (rozszerzanie Wszechświata)?", "Edwin Hubble", ["Carl Sagan", "Stephen Hawking", "Georges Lemaître"], "Od jego nazwiska pochodzi Kosmiczny Teleskop Hubble'a.", 3),
    ("Jak nazywa się najwyższy wulkan w całym Układzie Słonecznym (na Marsie)?", "Olympus Mons", ["Mauna Kea", "Maxwell Montes", "Tharsis"], "Wznosi się na ponad 21 km wysokości.", 3),
    ("Jak nazywa się gigantyczny antycyklon na Jowiszu widoczny od setek lat?", "Wielka Czerwona Plama", ["Ciemna Plama Neptuna", "Pierścień F", "Morze Deszczów"], "Jest większa niż cała planeta Ziemia.", 2),
    ("Która planeta ma największą liczbę znanych księżyców (ponad 140)?", "Saturn", ["Jowisz", "Uran", "Neptun"], "Saturn wyprzedził Jowisza dzięki nowym odkryciom małych satelitów.", 4),
    ("Jak nazywa się pas małych ciał skalistych krążących między Marsem a Jowiszem?", "Pas planetoid (asteroid)", ["Pas Kuipera", "Obłok Oorta", "Pierścień Saturna"], "Znajduje się tam m.in. planeta karłowata Ceres.", 2),
    ("Jak nazywa się strefa lodowych obiektów położona za orbitą Neptuna?", "Pas Kuipera", ["Pas planetoid", "Pas Van Allena", "Heliopauza"], "Należy do niej m.in. Pluton i Eris.", 3),
    ("Jak nazywa się najdalszy, sferyczny rezerwuar komet otaczający Układ Słoneczny?", "Obłok Oorta", ["Pas Kuipera", "Dysk rozproszony", "Galaktyka lokalna"], "Sięga nawet kilkudziesięciu tysięcy AU od Słońca.", 4),
    ("Jak nazywa się supermasywna czarna dziura w centrum naszej galaktyki?", "Sagittarius A*", ["M87*", "Cygnus X-1", "TON 618"], "Sfocona przez Teleskop Horyzontu Zdarzeń w 2022 roku.", 4),
    ("Jak nazywa się gwiazdozbiór z trzema charakterystycznymi gwiazdami w jednej linii (pas)?", "Orion", ["Wielka Niedźwiedzica", "Kasjopeja", "Łabędź"], "Jedna z najbardziej rozpoznawalnych konstelacji zimowego nieba.", 2),
    ("W jakim gwiazdozbiorze znajduje się Gwiazda Polarna?", "Mała Niedźwiedzica (Mały Wóz)", ["Wielka Niedźwiedzica", "Smok", "Kasjopeja"], "Wyznacza kierunek północy na niebie północnym.", 2),
    ("Jak nazywa się słynna mgławica — pozostałość po wybuchu supernowej z 1054 roku?", "Mgławica Kraba", ["Mgławica Oriona", "Mgławica Koński Łeb", "Filary Stworzenia"], "W jej centrum znajduje się szybko wirujący pulsar.", 4),
    ("Który teleskop odkrył tysiące egzoplanet metodą tranzytu (spadek jasności gwiazdy)?", "Teleskop Keplera", ["Teleskop Webba", "Teleskop Spitzer", "Teleskop Galileo"], "Działał w latach 2009–2018.", 4),
    ("Jak nazywa się granica atmosfery Ziemi i kosmosu (umowna wysokość 100 km)?", "Linia Kármána", ["Linia Roche'a", "Strefa Goldilocksa", "Tropopauza"], "Nazwana na cześć fizyka Theodore'a von Kármána.", 3),
    ("Jak nazywa się teoria, że Ziemia może kiedyś krążyć w strefie wokół gwiazdy umożliwiającej istnienie ciekłej wody?", "Ekosfera (strefa Złotowłosej)", ["Magnetosfera", "Heliosfera", "Joznosfera"], "Kluczowy parametr w poszukiwaniu życia pozaziemskiego.", 3),
    ("Ile wynosi przybliżona prędkość ucieczki z powierzchni Ziemi?", "11,2 km/s", ["7,9 km/s", "16,7 km/s", "3,0 km/s"], "Pierwsza prędkość kosmiczna to ok. 7,9 km/s.", 4),
    ("Jak nazywa się pierwszy sztuczny satelita Ziemi wystrzelony w 1957 roku?", "Sputnik 1", ["Explorer 1", "Wostok 1", "Apollo 1"], "Rozpoczął erę wyścigu kosmicznego.", 2),
    ("Jak nazywał się pierwszy pies wysłany na orbitę okołoziemską (1957)?", "Łajka", ["Biełka", "Striełka", "Toby"], "Poleciała na pokładzie statku Sputnik 2.", 2),
    ("Jak nazywa się misja ESA badająca lodowe księżyce Jowisza (Europa, Ganimedes, Kallisto)?", "JUICE", ["Rosetta", "Gaia", "Euclid"], "Wystrzelona w 2023 roku.", 4),
    ("Która sonda ESA wylądowała (lądownikiem Philae) na komecie 67P w 2014 roku?", "Rosetta", ["BepiColombo", "Cassini", "Juno"], "Historyczne pierwsze lądowanie na jądrze komety.", 4),
    ("Jak nazywa się polski duet pierwszych satelitów naukowych (część konstelacji BRITE)?", "Lem i Heweliusz", ["Kopernik i Curie", "Orzeł i Sokół", "Wars i Sawa"], "Badają jasność masywnych gwiazd.", 4),
]
for pr, c, w, ex, d in KOSMOS:
    add_mcq("kosmos", "kos", pr, c, w, ex, d)

# 6. EKONOMIA, PRAWO I WIELKIE MARKI (~35)
EKO = [
    ("Co oznacza skrót PKB w ekonomii?", "Produkt Krajowy Brutto", ["Państwowy Koszt Budżetowy", "Plan Krajowy Banków", "Podatek Kapitałowy Brutto"], "Mierzy wartość dóbr i usług wytworzonych na terenie kraju.", 2),
    ("Co oznacza zjawisko inflacji?", "Wzrost ogólnego poziomu cen i spadek siły nabywczej pieniądza", ["Spadek cen w sklepach", "Wzrost bezrobocia", "Wzrost eksportu"], "Przeciwieństwem inflacji jest deflacja.", 2),
    ("Jak nazywa się ogólny spadek poziomu cen w gospodarce?", "Deflacja", ["Stagflacja", "Hiperinflacja", "Recesja"], "Bywa groźna, bo skłania konsumentów do odkładania zakupów.", 3),
    ("Jak nazywa się sytuacja łącząca wysoką inflację ze stagnacją gospodarczą i bezrobociem?", "Stagflacja", ["Deflacja", "Boom gospodarczy", "Liberalizacja"], "Wystąpiła np. w USA w latach 70.", 4),
    ("Kto jest autorem klasycznego dzieła ekonomii „Bogactwo narodów” (1776)?", "Adam Smith", ["John Maynard Keynes", "Karol Marks", "Milton Friedman"], "Uważany za ojca nowoczesnej ekonomii.", 3),
    ("Co oznacza skrót VAT w systemie podatkowym?", "Value Added Tax (podatek od towarów i usług)", ["Verified Annual Tax", "Value Asset Transfer", "Vehicle Area Tax"], "Podatek pośredni płacony na każdym etapie obrotu.", 2),
    ("Która instytucja w Polsce odpowiada za politykę pieniężną i emisję złotego?", "Narodowy Bank Polski (NBP)", ["Ministerstwo Finansów", "GPW", "KNF"], "Na czele NBP stoi prezes i Rada Polityki Pieniężnej.", 2),
    ("Co oznacza skrót GPW w Polsce?", "Giełda Papierów Wartościowych w Warszawie", ["Główny Podatek Własności", "Grupa Polskich Wydawców", "Gwarancja Płynności Walut"], "Siedziba znajduje się w Warszawie przy ul. Książęcej.", 2),
    ("Jak nazywa się najstarsza i największa giełda papierów wartościowych w Nowym Jorku?", "NYSE (New York Stock Exchange)", ["NASDAQ", "LSE", "Euronext"], "Mieszcząca się na Wall Street.", 2),
    ("Jak nazywa się sytuacja na giełdzie charakteryzująca się długotrwałymi wzrostami cen akcji?", "Hossa (rynek byka)", ["Bessa (rynek niedźwiedzia)", "Korekta", "Arbitraż"], "Niedźwiedź symbolizuje spadki — bessę.", 2),
    ("Jak nazywa się firma działająca na giełdzie i sprzedająca swoje akcje po raz pierwszy (debiut giełdowy)?", "IPO (Initial Public Offering)", ["B2B", "ROI", "CEO"], "Pierwsza oferta publiczna.", 3),
    ("Co oznacza skrót ROI w biznesie?", "Return on Investment (zwrot z inwestycji)", ["Rate of Inflation", "Risk of Income", "Retail Order Index"], "Mierzy opłacalność wydanych środków.", 3),
    ("Co oznacza zasada „domniemania niewinności” w prawie karnym?", "Każdego uważa się za niewinnego, dopóki wina nie zostanie udowodniona prawomocnym wyrokiem", ["Oskarżony musi udowodnić niewinność", "Kara dotyczy całej rodziny", "Sąd wydaje wyrok bez rozprawy"], "Jeden z fundamentów nowoczesnego prawa.", 2),
    ("Ile trwa w Polsce kadencja Sejmu i Senatu?", "4 lata", ["5 lat", "3 lata", "6 lat"], "Kadencja Prezydenta RP trwa 5 lat.", 2),
    ("Ile trwa kadencja Prezydenta Rzeczypospolitej Polskiej?", "5 lat", ["4 lata", "6 lat", "7 lat"], "Ta sama osoba może pełnić urząd najwyżej przez dwie kadencje.", 2),
    ("Jak nazywa się najwyższy akt prawny w Polsce?", "Konstytucja RP", ["Ustawa budżetowa", "Rozporządzenie", "Kodeks cywilny"], "Obecna obowiązuje od 1997 roku.", 1),
    ("Z jakiego kraju pochodzi sieć sklepów meblowych IKEA?", "Szwecja", ["Dania", "Norwegia", "Holandia"], "Założona w 1943 roku przez Ingvara Kamprada.", 1),
    ("Z jakiego kraju pochodzi marka sportowa Adidas oraz Puma?", "Niemcy", ["USA", "Francja", "Włochy"], "Założone przez dwóch braci — Adolfa i Rudolfa Dasslerów.", 2),
    ("Z jakiego kraju pochodzi firma produkująca klocki LEGO?", "Dania", ["Szwecja", "Niemcy", "Finlandia"], "Nazwa pochodzi od słów „leg godt” (baw się dobrze).", 1),
    ("Z jakiego kraju pochodzi sieć kawiarni Starbucks?", "USA (Seattle)", ["Włochy", "Kanada", "Wielka Brytania"], "Pierwszy lokal otwarto w 1971 roku.", 2),
    ("Z jakiego kraju pochodzi marka elektroniczna Samsung?", "Korea Południowa", ["Japonia", "Chiny", "Tajwan"], "Zaczynała w 1938 roku jako firma handlowa m.in. z makaronem i suszonymi rybami.", 2),
    ("Z jakiego kraju pochodzi marka odzieżowa Zara?", "Hiszpania", ["Włochy", "Francja", "Portugalia"], "Należy do hiszpańskiej grupy Inditex.", 2),
    ("Który bank centralny emituje wspólną walutę euro?", "Europejski Bank Centralny (EBC)", ["Bank Światowy", "MFW", "Bank Anglii"], "Siedziba EBC mieści się we Frankfurcie nad Menem.", 2),
    ("Jak nazywa się międzynarodowy kod waluty polskiego złotego?", "PLN", ["PLZ", "ZLT", "POL"], "PLZ obowiązywał przed denominacją w 1995 roku.", 2),
    ("W którym roku przeprowadzono ostatnią denominację złotego (obcięcie czterech zer)?", "1995", ["1990", "1999", "2001"], "10 000 starych złotych zamieniono na 1 nowego złotego.", 3),
    ("Jak nazywa się model biznesowy, w którym firma sprzedaje usługi innym firmom?", "B2B (Business-to-Business)", ["B2C", "C2C", "D2C"], "B2C oznacza sprzedaż do konsumenta indywidualnego.", 2),
    ("Jak nazywa się opłata uiszczana przez firmę za prawo do używania znanej marki i gotowego modelu sklepu?", "Franczyza", ["Licencja wolna", "Leasing", "Faktoring"], "Na tym modelu działa wiele popularnych sieci kawiarni i sklepów spożywczych.", 2),
    ("Jak nazywa się umowa, na mocy której przedsiębiorca płaci raty za używanie np. auta, zamiast kupować je od razu?", "Leasing", ["Kredyt hipoteczny", "Hipoteka", "Lokata"], "Popularna forma finansowania w firmach.", 2),
    ("Co oznacza termin „monopol”?", "Sytuacja, gdy na rynku działa tylko jeden dostawca danego towaru lub usługi", ["Podział rynku na dwie firmy", "Zakaz handlu zagranicznego", "Stała obniżka cen"], "Przeciwieństwem jest doskonała konkurencja.", 2),
    ("Jak nazywa się firma technologiczna założona w garażu przez Jeffa Bezosa jako księgarnia internetowa?", "Amazon", ["Google", "Apple", "eBay"], "Startowała w 1994 roku w Seattle.", 2),
    ("Jak nazywa się europejska waluta wspólna wprowadzona do obiegu gotówkowego w 2002 roku?", "Euro", ["ECU", "Frank europejski", "Marka"], "Używana w ponad 20 państwach Europy.", 2),
    ("Który organ Unii Europejskiej odpowiada za ochronę konkurencji i nakłada wysokie kary na monopole?", "Komisja Europejska", ["Parlament Europejski", "Trybunał Obrachunkowy", "Komitet Regionów"], "Ma siedzibę w Brukseli.", 3),
    ("Co oznacza zasada „zeroemisyjności netto” w biznesie i polityce klimatycznej?", "Równoważenie emisji CO₂ jej pochłanianiem lub kompensacją", ["Zakaz używania prądu", "Całkowite zamknięcie fabryk", "Podwojenie podatków"], "Cel UE zakłada neutralność klimatyczną do 2050 roku.", 3),
    ("Jak nazywa się najwyższy sąd w Polsce sprawujący nadzór nad orzecznictwem sądów powszechnych?", "Sąd Najwyższy", ["Trybunał Stanu", "Naczelny Sąd Administracyjny", "Rzecznik Praw Obywatelskich"], "Siedziba znajduje się w Warszawie na placu Krasińskich.", 2),
    ("Czym jest „dywidenda” wypłacana przez spółkę giełdową?", "Częścią zysku netto wypłacaną akcjonariuszom", ["Podatkiem od sprzedaży", "Kosztem reklamy", "Karą umowną"], "Nie każda spółka wypłaca dywidendę — niektóre reinwestują cały zysk.", 3),
]
for pr, c, w, ex, d in EKO:
    add_mcq("ekonomia", "eko", pr, c, w, ex, d)

# 7. TEATR, KABARET I KULTURA POLSKA (~35)
KUL_PL = [
    ("Kto założył słynny krakowski kabaret literacki „Piwnica pod Baranami”?", "Piotr Skrzynecki", ["Zenon Laskowik", "Jonasz Kofta", "Jacek Fedorowicz"], "Działa w Krakowie nieprzerwanie od 1956 roku.", 3),
    ("Który polski kabaret zasłynął kultowymi skeczami z „Z tyłu sklepu” (Zenon Laskowik, Bohdan Smoleń)?", "Kabaret Tey", ["Kabaret Dudek", "Kabaret Starszych Panów", "Kabaret Ani Mru-Mru"], "Powstał w Poznaniu w latach 70.", 3),
    ("Kto tworzył legendarny „Kabaret Starszych Panów”?", "Jeremi Przybora i Jerzy Wasowski", ["Wojciech Młynarski i Jonasz Kofta", "Edward Dziewoński i Wiesław Gołas", "Stanisław Tym i Jerzy Dobrowolski"], "Kwintesencja inteligentnego humoru w TVP.", 3),
    ("Który aktor założył warszawski Teatr Polonia i Och-Teatr?", "Krystyna Janda", ["Anna Dymna", "Krystyna Feldman", "Maja Ostaszewska"], "Ikona polskiego kina i teatru.", 2),
    ("Który aktor zagrał słynną rolę Prezesa Ryszarda Ochódzkiego w filmie „Miś”?", "Stanisław Tym", ["Bronisław Pawlik", "Wojciech Pokora", "Krzysztof Kowalewski"], "Był też współscenarzystą filmu.", 2),
    ("Kto zagrał słynną rolę inżyniera Stefana Karwowskiego w serialu „Czterdziestolatek”?", "Andrzej Kopiczyński", ["Roman Wilhelmi", "Leonard Pietraszak", "Jan Kobuszewski"], "Wyreżyserowany przez Jerzego Gruzę.", 2),
    ("Który aktor zagrał kultową rolę Stanisława Anioła w serialu „Alternatywy 4”?", "Roman Wilhelmi", ["Bronisław Pawlik", "Janusz Gajos", "Piotr Fronczewski"], "Wyreżyserowany przez Stanisława Bareję.", 2),
    ("Który polski aktor zasłynął jako Janek Kos w serialu „Czterej pancerni i pies”?", "Janusz Gajos", ["Franciszek Pieczka", "Włodzimierz Press", "Roman Wilhelmi"], "W roli Gustlika wystąpił Franciszek Pieczka.", 2),
    ("Który polski aktor zagrał kapitana Hansa Klossa w serialu „Stawka większa niż życie”?", "Stanisław Mikulski", ["Emil Karewicz", "Janusz Gajos", "Daniel Olbrychski"], "Emil Karewicz zagrał Hermanna Brunnera.", 2),
    ("Który polski satyryk jest autorem piosenek „Jesteśmy na wczasach” i „Róbmy swoje”?", "Wojciech Młynarski", ["Jonasz Kofta", "Agnieszka Osiecka", "Jacek Cygan"], "Wybitny autor tekstów piosenek i tłumacz.", 3),
    ("Która polska poetka i autorka tekstów napisała „Niech żyje bal” i „Okularników”?", "Agnieszka Osiecka", ["Maria Pawlikowska-Jasnorzewska", "Magda Czapińska", "Justyna Holm"], "Napisała ponad 2000 tekstów piosenek.", 2),
    ("Jak nazywa się słynny teatr muzyczny i dramatyczny w Warszawie założony w 1919 r. przez Arnolda Szyfmana?", "Teatr Polski", ["Teatr Ateneum", "Teatr Dramatyczny", "Teatr Kwadrat"], "Jeden z najważniejszych teatrów repertuarowych w Polsce.", 4),
    ("W jakim mieście odbywa się słynny Międzynarodowy Konkurs Pianistyczny im. Fryderyka Chopina?", "Warszawa", ["Kraków", "Poznań", "Gdańsk"], "Organizowany co 5 lat w Filharmonii Narodowej.", 2),
    ("W jakim mieście odbywa się Międzynarodowy Konkurs Skrzypcowy im. Henryka Wieniawskiego?", "Poznań", ["Warszawa", "Łódź", "Toruń"], "Najstarszy konkurs skrzypcowy na świecie (od 1935 r.).", 3),
    ("Jak nazywa się największa polska charytatywna akcja muzyczna organizowana w styczniu od 1993 roku?", "Wielka Orkiestra Świątecznej Pomocy (WOŚP)", ["Pol'and'Rock", "Open'er", "Caritas"], "Wspiera przede wszystkim sprzęt medyczny dla szpitali.", 1),
    ("Jak nazywa się znany festiwal muzyki współczesnej organizowany co roku w Gdyni na lotnisku?", "Open'er Festival", ["OFF Festival", "Męskie Granie", "Festiwal w Opolu"], "Jedno z największych wydarzeń muzycznych w Europie Środkowej.", 2),
    ("Który polski reżyser teatralny zdobył sławę na świecie jako twórca „Umarłej klasy” (Teatr Cricot 2)?", "Tadeusz Kantor", ["Jerzy Grotowski", "Konrad Swinarski", "Krystian Lupa"], "Kluczowa postać awangardy teatralnej XX wieku.", 4),
    ("Który polski reżyser teatralny stworzył słynną ideę „teatru ubogiego”?", "Jerzy Grotowski", ["Tadeusz Kantor", "Adam Hanuszkiewicz", "Jan Klata"], "Działał m.in. w Opolu i Wrocławiu.", 4),
    ("Który polski pisarz i dramaturg napisał „Tango” i „Emigrantów”?", "Sławomir Mrożek", ["Tadeusz Różewicz", "Witold Gombrowicz", "Stanisław Lem"], "Mistrz groteski i absurdu.", 3),
    ("Kto napisał dramat „Kartoteka”?", "Tadeusz Różewicz", ["Sławomir Mrożek", "Miron Białoszewski", "Zbigniew Herbert"], "Jeden z najważniejszych polskich dramatów powojennych.", 4),
    ("Kto napisał „Moralność pani Dulskiej”?", "Gabriela Zapolska", ["Eliza Orzeszkowa", "Maria Konopnicka", "Zofia Nałkowska"], "Słynna tragifarsa kołtuńska.", 2),
    ("Kto napisał sztukę „Śluby panieńskie” i „Zemstę”?", "Aleksander Fredro", ["Juliusz Słowacki", "Adam Mickiewicz", "Stanisław Wyspiański"], "Najwybitniejszy polski komediopisarz.", 2),
    ("Jak nazywa się słynna polska grupa kabaretowa znana z postaci „Królowej Polski” i skeczu „Chińska restauracja” (Michał Wójcik, Marcin Wójcik)?", "Kabaret Ani Mru-Mru", ["Kabaret Moralnego Niepokoju", "Kabaret Hrabi", "Neo-Nówka"], "Pochodzą z Lublina.", 2),
    ("Który kabaret współtworzy Joanna Kołaczkowska?", "Kabaret Hrabi", ["Kabaret Ani Mru-Mru", "Paranienormalni", "Kabaret Smile"], "Jeden z najbardziej lubianych polskich kabaretów współczesnych.", 2),
    ("Który satyryk jest liderem Kabaretu Moralnego Niepokoju?", "Robert Górski", ["Tomasz Jachimek", "Abelard Giza", "Igor Kwiatkowski"], "Znany też z serialu satyrycznego „Ucho Prezesa”.", 2),
    ("Który polski aktor i muzyk zasłynął z brawurowej roli Pana Kleksa w filmach z lat 80.?", "Piotr Fronczewski", ["Tomasz Kot", "Jerzy Stuhr", "Marek Kondrat"], "Stworzył też postać Franka Kimono.", 2),
    ("Kto zagrał główną rolę profesora Zbigniewa Religi w filmie „Bogowie”?", "Tomasz Kot", ["Dawid Ogrodnik", "Marcin Dorociński", "Jakub Gierszał"], "Film wyreżyserował Łukasz Palkowski.", 2),
    ("Kto zagrał rolę wirtuoza pianistyki Władysława Szpilmana w filmie „Pianista” Romana Polańskiego?", "Adrien Brody", ["Joaquin Phoenix", "Ralph Fiennes", "Christian Bale"], "Zdobył za tę rolę Oscara w 2003 roku.", 2),
    ("Który polski pisarz i podróżnik napisał serię reportaży „Cesarz” i „Heban”?", "Ryszard Kapuściński", ["Wojciech Tochman", "Mariusz Szczygieł", "Marek Hłasko"], "Jeden z najczęściej tłumaczonych polskich autorów.", 3),
    ("Który polski poeta stworzył cykl wierszy o „Panu Cogito”?", "Zbigniew Herbert", ["Czesław Miłosz", "Tadeusz Różewicz", "Julian Tuwim"], "Symbol niezależnej myśli moralnej.", 3),
    ("Która polska aktorka wcieliła się w rolę „Kobiety Pracującej” w serialu „Czterdziestolatek”?", "Irena Kwiatkowska", ["Krystyna Sienkiewicz", "Kalina Jędrusik", "Barbara Krafftówna"], "Mówiła: „Ja jestem kobieta pracująca, żadnej pracy się nie boję!”.", 2),
    ("Kto wyreżyserował kultowy film „Seksmisja” (1984)?", "Juliusz Machulski", ["Stanisław Bareja", "Sylwester Chęciński", "Marek Piwowski"], "Z Jerzym Stuhrem i Olgierdem Łukaszewiczem.", 2),
    ("Kto wyreżyserował kultową komedię „Rejs” (1970)?", "Marek Piwowski", ["Stanisław Bareja", "Andrzej Wajda", "Janusz Morgenstern"], "Z niezapomnianym Janem Himilsbachem i Zdzisławem Maklakiewiczem.", 3),
    ("Który polski film wojenny Andrzeja Wajdy przedstawia tragedię oficerów zamordowanych w 1940 roku?", "Katyń", ["Kanał", "Popiół i diament", "Pokolenie"], "Nominowany do Oscara za najlepszy film nieanglojęzyczny.", 2),
    ("Który polski serial opowiada o losach rodziny Lubiczów i jest najdłuższym serialem w Polsce?", "Klan", ["M jak miłość", "Na Wspólnej", "Pierwsza miłość"], "Emitowany w TVP1 od 1997 roku.", 2),
]
for pr, c, w, ex, d in KUL_PL:
    add_mcq("kultura_pl", "kpl", pr, c, w, ex, d)

# 8. MILITARIA, WYWIAD I TAJEMNICE HISTORII (~35)
MIL = [
    ("Jak nazywała się niemiecka elektromechaniczna maszyna szyfrująca z czasów II wojny światowej?", "Enigma", ["Lorenz", "Colossus", "SIGABA"], "Jej szyfr złamali polscy matematycy Rejewski, Różycki i Zygalski.", 2),
    ("Jak nazywał się brytyjski ośrodek kryptologiczny, w którym pracował Alan Turing?", "Bletchley Park", ["MI6 Vauxhall", "Pentagon", "Fort Meade"], "Odegrał kluczową rolę w skróceniu II wojny światowej.", 3),
    ("Jak nazywała się słynna brytyjska agencja wywiadu zagranicznego (znana m.in. z filmów o Jamesie Bondzie)?", "MI6 (SIS)", ["CIA", "FSB", "Mossad"], "MI5 zajmuje się kontrwywiadem wewnątrz kraju.", 2),
    ("Jak nazywa się główna amerykańska agencja wywiadowcza (Central Intelligence Agency)?", "CIA", ["FBI", "NSA", "DEA"], "FBI zajmuje się przestępczością federalną i kontrwywiadem w USA.", 1),
    ("Jak nazywa się słynna agencja wywiadowcza Izraela?", "Mossad", ["CIA", "MI6", "BND"], "Założona w 1949 roku.", 2),
    ("Jak nazywał się najsłynniejszy średniowieczny zakon rycerski powstały do ochrony pielgrzymów do Jerozolimy (rozwiązany w 1312 r.)?", "Templariusze", ["Krzyżacy", "Joannici", "Bożogrobcy"], "Wokół ich skarbu narosło mnóstwo legend.", 3),
    ("Jak nazywał się słynny grecki oddział piechoty walczący w zwartym szyku z długimi włóczniami?", "Falanga", ["Legion", "Huzaria", "Szarża"], "Wyposażeni w długie włócznie (sarisy) i ciężkie tarcze.", 3),
    ("Jak nazywała się ciężka polska jazda z charakterystycznymi skrzydłami na zbrojach lub siodłach?", "Husaria", ["Pancerni", "Lisowczycy", "Piechota wybraniecka"], "Uważana za jedną z najskuteczniejszych formacji kawalerii w historii.", 2),
    ("Jak nazywał się słynny polski samolot bombowy sprzed II wojny światowej?", "PZL.37 Łoś", ["PZL P.11", "Spitfire", "Ił-2"], "Jeden z najnowocześniejszych bombowców swojej epoki.", 3),
    ("Jak nazywał się słynny polski myśliwiec walczący we wrześniu 1939 roku?", "PZL P.11", ["PZL.37 Łoś", "Hurricane", "Messerschmitt Bf 109"], "Charakterystyczne skrzydło Puławskiego.", 4),
    ("Który dywizjon myśliwski RAF złożony z polskich pilotów był najskuteczniejszą jednostką Bitwy o Anglię?", "Dywizjon 303", ["Dywizjon 302", "Dywizjon 308", "Dywizjon 300"], "Zestrzelił oficjalnie 126 niemieckich samolotów.", 2),
    ("Jak nazywała się niemiecka operacja ataku na ZSRR rozpoczęta 22 czerwca 1941 roku?", "Operacja Barbarossa", ["Operacja Overlord", "Operacja Market Garden", "Operacja Sea Lion"], "Największa operacja lądowa w historii wojen.", 3),
    ("Jak nazywała się słynna operacja powietrznodesantowa aliantów w Holandii w 1944 roku (z udziałem polskiej brygady gen. Sosabowskiego)?", "Operacja Market Garden", ["Operacja Torch", "Operacja Dragoon", "Operacja Husky"], "Przedstawiona w filmie „O jeden most za daleko”.", 3),
    ("Jak nazywała się największa bitwa pancerna w historii (1943)?", "Bitwa na Łuku Kurskim", ["Bitwa pod El-Alamein", "Bitwa w Ardenach", "Bitwa pod Gazalą"], "Starcia pancerne pod Prochorowką przeszły do historii.", 3),
    ("Jak nazywał się największy japoński pancernik II wojny światowej (zatopiony w 1945 r.)?", "Yamato", ["Bismarck", "Tirpitz", "Missouri"], "Posiadał działa głównego kalibru aż 460 mm.", 4),
    ("Jak nazywał się słynny niemiecki pancernik zatopiony przez Royal Navy na Atlantyku w maju 1941 r.?", "Bismarck", ["Graf Spee", "Scharnhorst", "Gneisenau"], "W pościgu uczestniczył m.in. polski niszczyciel ORP Piorun.", 3),
    ("Jak nazywał się tajemniczy niezidentyfikowany rękopis z XV wieku pełen nieznanego pisma i dziwnych roślin?", "Manuskrypt Voynicha", ["Kodeks Gigas", "Zwoje znad Morza Martwego", "Kamień z Rosetty"], "Do dziś nie udało się go wiarygodnie odszyfrować.", 3),
    ("Jak nazywa się słynna płyta z trzema wersjami tego samego dekretu, dzięki której odczytano egipskie hieroglify?", "Kamień z Rosetty", ["Stele Hammurabiego", "Tabliczka z Pylos", "Dysk z Fajstos"], "Odczytany przez Jeana-François Champolliona w 1822 r.", 2),
    ("Jak nazywa się słynna gigantyczna „armia” z wypalonej gliny strzegąca grobowca pierwszego cesarza Chin?", "Armia Terakotowa", ["Gwardia Cesarska", "Kamienni Rycerze", "Armia Jadeitowa"], "Ponad 8000 figur żołnierzy, koni i rydwanów w Xi'an.", 2),
    ("Jak nazywa się tajemnicza linia fortyfikacji zbudowana przez Francję przed II wojną światową?", "Linia Maginota", ["Linia Zygfryda", "Wał Atlantycki", "Linia Gustawa"], "Niemcy ominęli ją w 1940 roku przez Ardeny.", 3),
    ("Jak nazywał się słynny średniowieczny system fortyfikacji obronnych chroniący południową granicę Polski (Kazimierz Wielki)?", "Szlak Orlich Gniazd", ["Wał Pomorski", "Linia Mołotowa", "Twierdza Modlin"], "M.in. Ogrodzieniec, Bobolice, Olsztyn i Mirów.", 3),
    ("Jak nazywał się słynny polski oficer wywiadu AK, który dobrowolnie wszedł do KL Auschwitz, aby napisać raport?", "Witold Pilecki", ["Jan Karski", "Stefan Rowecki", "Tadeusz Bór-Komorowski"], "Autor pierwszych raportów o Holokauście.", 2),
    ("Jak nazywał się polski kurier Podziemia, który osobiście poinformował prezydenta USA Roosevelta o zagładzie Żydów?", "Jan Karski", ["Witold Pilecki", "Marian Rejewski", "Józef Beck"], "Słynny emisariusz Polskiego Państwa Podziemnego.", 3),
    ("Jak nazywał się legendarny japoński miecz używany przez samurajów?", "Katana", ["Wakizashi", "Gladius", "Klejmor"], "Charakterystycznie zakrzywiona jednosieczna głownia.", 1),
    ("Jak nazywał się klasyczny krótki miecz rzymskich legionistów?", "Gladius", ["Katana", "Szabla", "Rapier"], "Idealny do pchnięć w zwartym szyku.", 3),
    ("Jak nazywa się wielka średniowieczna machina oblężnicza wyrzucająca kamienie za pomocą przeciwwagi?", "Trebusz", ["Balista", "Taran", "Katapulta torsyjna"], "Najpotężniejsza broń oblężnicza przed upowszechnieniem armat.", 3),
    ("W jakim amerykańskim stanie leży słynna tajna baza wojskowa „Strefa 51” (Area 51)?", "Nevada", ["Arizona", "Nowy Meksyk", "Kalifornia"], "Obok wyschniętego jeziora Groom Lake.", 2),
    ("Jak nazywa się słynny szyfr podstawieniowy przesuwający litery alfabetu o stałą liczbę pozycji?", "Szyfr Cezara", ["Szyfr Vigenère'a", "RSA", "AES"], "Używany przez Juliusza Cezara w korespondencji wojskowej.", 2),
    ("Jak nazywa się najstarszy sojusz wojskowy w Europie Północnej i Atlantyku utworzony w 1949 roku?", "NATO", ["ONZ", "OBWE", "UE"], "Organizacja Traktatu Północnoatlantyckiego.", 1),
    ("W którym roku Polska przystąpiła do sojuszu NATO?", "1999", ["2004", "1995", "1991"], "12 marca 1999 roku razem z Czechami i Węgrami.", 2),
    ("Jak nazywała się starożytna biblioteka w Egipcie, która spłonęła i była największą skarbnicą wiedzy antyku?", "Biblioteka Aleksandryjska", ["Biblioteka w Pergamonie", "Biblioteka w Niniwie", "Biblioteka Celsusa"], "Założona w III wieku p.n.e.", 2),
    ("Jak nazywa się najsłynniejsza średniowieczna twierdza krzyżowców na Bliskim Wschodzie (w Syrii)?", "Krak des Chevaliers", ["Malbork", "Masada", "Acre"], "Uznawana za najlepiej zachowany zamek krzyżowców.", 5),
    ("Jak nazywa się żydowska twierdza na pustyni Judzkiej oblegana przez Rzymian w 73 r. n.e.?", "Masada", ["Jerycho", "Krak des Chevaliers", "Akkal"], "Wpisana na listę UNESCO.", 4),
    ("Który system satelitarny jest europejską alternatywą dla amerykańskiego GPS?", "Galileo", ["GLONASS", "BeiDou", "Starlink"], "GLONASS jest rosyjski, a BeiDou chiński.", 3),
    ("Jak nazywa się tajemnicza struktura z ogromnych głazów w południowej Anglii sprzed ok. 4500 lat?", "Stonehenge", ["Carnac", "Newgrange", "Avebury"], "Prawdopodobnie pełniła funkcję obserwatorium astronomicznego i miejsca kultu.", 2),
]
for pr, c, w, ex, d in MIL:
    add_mcq("militaria", "mil", pr, c, w, ex, d)

# 9. EXTRA MITOLOGIA (słowiańska, japońska, aztecka) -> dodajemy do przeniesionych 30 mit_* pytań!
MITO_EXTRA = [
    ("Kto był głównym bogiem nieba, burzy i piorunów w mitologii słowiańskiej?", "Perun", ["Weles", "Swaróg", "Świętowit"], "Jego świętym drzewem był dąb.", 3),
    ("Kto był słowiańskim bogiem zaświatów, magii i bydła (rywal Peruna)?", "Weles", ["Dadźbóg", "Trygław", "Jarowit"], "Uznawany także za opiekuna kupców i przysiąg.", 4),
    ("Jak nazywa się czterotwarzowy bóg słowiański czczony m.in. w Arkonie na wyspie Rugia?", "Świętowit", ["Perun", "Mokosz", "Lada"], "Znany także ze słynnego posągu ze Zbrucza.", 4),
    ("Która słowiańska bogini była opiekunką ziemi, płodności, wody i kobiecych zajęć (tkactwa)?", "Mokosz", ["Marzanna", "Dziewanna", "Lada"], "Jedyne żeńskie bóstwo w głównym panteonie Włodzimierza Wielkiego.", 5),
    ("Jak nazywa się słowiański demon leśny strzegący kniei i potrafiący zmylić wędrowców?", "Leszy", ["Wodnik", "Strzyga", "Południca"], "Pojawia się często w książkach i grach z serii „Wiedźmin”.", 3),
    ("Który bóg słońca w mitologii egipskiej płynął barką po niebie w ciągu dnia?", "Ra", ["Ozyrys", "Anubis", "Ptah"], "Jeden z najważniejszych bogów starożytnego Egiptu.", 2),
    ("Kto był egipskim bogiem mądrości, pisma i księżyca (przedstawianym z głową ibisa)?", "Thot", ["Horus", "Set", "Bastet"], "Przypisywano mu wynalezienie hieroglifów.", 4),
    ("Która egipska bogini kotów była opiekunką domu i radości?", "Bastet", ["Izyda", "Sekhmet", "Nephthys"], "Słynie ze smukłych brązowych figurek kota.", 3),
    ("Jak nazywa się aztecki bóg wiatru i mądrości przedstawiany jako Pierzasty Wąż?", "Quetzalcoatl (Pierzasty Wąż)", ["Tezcatlipoca", "Tlaloc", "Huitzilopochtli"], "Jeden z najważniejszych bogów Mezoameryki.", 4),
    ("Jak nazywa się bogini słońca i najważniejsze bóstwo w japońskiej religii shintō?", "Amaterasu", ["Susanoo", "Tsukuyomi", "Inari"], "Z jej imienia wywodzono ród cesarski Japonii.", 4),
    ("Jak nazywa się grecki bóg słońca, muzyki, poezji i wróżbiarstwa?", "Apollo", ["Helios", "Ares", "Hermes"], "Jego główna wyrocznia znajdowała się w Delfach.", 2),
    ("Jak nazywała się kapłanka w świątyni Apollina w Delfach wygłaszająca słynne przepowiednie?", "Pytia", ["Kasandra", "Ariadna", "Syrena"], "Słynęła z dwuznacznych odpowiedzi.", 3),
    ("Jak nazywał się wielki tytan dźwigający sklepienie niebieskie na swoich barkach?", "Atlas", ["Kronos", "Prometeusz", "Oceanos"], "Od jego imienia pochodzi zbiór map.", 2),
    ("Który nordycki bóg był znany jako bóg psot, oszustw i zmiennokształtności?", "Loki", ["Thor", "Tyr", "Baldur"], "Ojciec wilka Fenrira i węża Jörmungandra.", 2),
    ("Jak nazywał się ogromny wilk z mitologii nordyckiej, który ma pochłonąć Odyna w czasie Ragnaröku?", "Fenrir", ["Geri", "Sleipnir", "Sköll"], "Bogowie związali go magiczną wstęgą Gleipnir.", 3),
]
for pr, c, w, ex, d in MITO_EXTRA:
    add_mcq("mitologia", "mit2", pr, c, w, ex, d)

# Save ALL packs and updated manifest.json identically to both dirs
grand_total = 0
for p in manifest["packs"]:
    items = packs[p["id"]]
    grand_total += len(items)
    for d in (DATA_DIR, PUB_DATA_DIR):
        with open(os.path.join(d, p["file"]), "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=2)

for d in (DATA_DIR, PUB_DATA_DIR):
    with open(os.path.join(d, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

print(f"✓ Moved {moved_mit} mythology questions from historia_lit -> mitologia")
print(f"✓ Added {added} brand-new questions across 9 new categories!")
print(f"✓ Total categories: {len(manifest['packs'])}")
print("\n=== FULL COUNTS BY CATEGORY ===")
for p in manifest["packs"]:
    print(f"  {p['icon']} {p['name']} ({p['id']}): {len(packs[p['id']])}")
print(f"\nGRAND TOTAL: {grand_total} questions")
