#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Appends 100 genuinely hard (difficulty 4-5), fact-checked Polish TV-show questions
(1 z 10 / Va Banque quality) across 16 serious categories.
Deduplicates against existing questions, checks option uniqueness after normalization,
and writes identically to data/packs/pl/ and public/data/packs/pl/.
"""
import json
import os
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data", "packs", "pl")
PUB_DATA_DIR = os.path.join(ROOT, "public", "data", "packs", "pl")

def norm(s):
    s = unicodedata.normalize("NFD", str(s).lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return "".join(ch for ch in s if ch.isalnum() or ch.isspace()).strip()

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
skipped = []

def add_mcq(cat, prefix, prompt, correct, wrongs, expl, diff=4):
    global added
    if added >= 100:
        return False
    if norm(prompt) in seen:
        skipped.append((cat, prompt))
        return False
    opts = [correct] + list(wrongs)
    if len({norm(o) for o in opts}) != len(opts):
        raise ValueError(f"Duplicate normalized options in {prompt}: {opts}")
    seen.add(norm(prompt))
    packs[cat].append({
        "id": next_id(prefix),
        "category": cat,
        "difficulty": diff,
        "type": "mcq",
        "prompt": prompt,
        "options": opts,
        "answer": 0,
        "timeLimitSec": 20,
        "explanation": expl,
    })
    added += 1
    added_by_cat[cat] = added_by_cat.get(cat, 0) + 1
    return True

QUESTIONS = [
    # POLSKA (6)
    ("polska", "plh2", "Jak nazywa się najgłębsze jezioro na Pojezierzu Kaszubskim, osiągające około 43 m głębokości?", "Wdzydze", ["Raduńskie Dolne", "Ostrzyckie", "Charzykowskie"], "Jezioro Wdzydze nazywane jest potocznie Kaszubskim Morzem.", 5),
    ("polska", "plh2", "Które polskie miasto było w latach 1920–1922 stolicą tzw. Litwy Środkowej?", "Wilno", ["Grodno", "Kowno", "Suwałki"], "Litwa Środkowa została utworzona po buncie generała Lucjana Żeligowskiego.", 4),
    ("polska", "plh2", "Który polski matematyk z tzw. szkoły lwowskiej sformułował słynne twierdzenie o punkcie stałym?", "Stefan Banach", ["Hugo Steinhaus", "Wacław Sierpiński", "Stanisław Ulam"], "Twierdzenie Banacha o kontrakcji jest fundamentem analizy funkcjonalnej.", 4),
    ("polska", "plh2", "Która rzeka przepływa przez Zamość i wpada do Wieprza?", "Łabuńka", ["Tanew", "Huczwa", "Bystrzyca"], "Łabuńka przepływa przez południową część Zamościa.", 5),
    ("polska", "plh2", "W którym województwie leży rezerwat przyrody Błędne Skały?", "Dolnośląskim", ["Opolskim", "Śląskim", "Małopolskim"], "Błędne Skały znajdują się w Parku Narodowym Gór Stołowych na Dolnym Śląsku.", 4),
    ("polska", "plh2", "Kto zaprojektował renesansowy ratusz w Poznaniu ze słynnymi koziołkami?", "Giovanni Battista di Quadro", ["Bartolomeo Berrecci", "Santi Gucci", "Bernardo Morando"], "Włoski architekt przebudował poznański ratusz w latach 1550–1560.", 5),

    # ŚWIAT (6)
    ("swiat", "swh2", "Która cieśnina oddziela australijską Tasmanię od kontynentalnej części Australii?", "Cieśnina Bassa", ["Cieśnina Torresa", "Cieśnina Cooka", "Cieśnina Makasarska"], "Cieśnina Bassa została nazwana na cześć brytyjskiego badacza George'a Bassa.", 4),
    ("swiat", "swh2", "Jaką nazwę nosi najwyższy czynny wulkan w Europie kontynentalnej poza Sycylią?", "Wezuwiusz", ["Stromboli", "Santoryn", "Teide"], "Etna i Stromboli leżą na wyspach, natomiast Wezuwiusz znajduje się na Półwyspie Apenińskim.", 4),
    ("swiat", "swh2", "Które państwo ma swoją wyłączną strefę czasową przesuniętą o +5:45 względem UTC?", "Nepal", ["Bhutan", "Mjanma", "Sri Lanka"], "Czas nepalski (UTC+5:45) jest jednym z nielicznych z przesunięciem o 45 minut.", 5),
    ("swiat", "swh2", "Nad jaką rzeką leży stolica Laosu — Wientian?", "Mekong", ["Irawadi", "Saluin", "Menam"], "Mekong wyznacza w rejonie Wientianu granicę między Laosem a Tajlandią.", 4),
    ("swiat", "swh2", "Jak nazywa się najdłuższy łańcuch górski świata biegnący pod powierzchnią oceanów?", "Grzbiet Śródoceaniczny", ["Grzbiet Łomonosowa", "Rów Mariański", "Grzbiet Wschodnioindyjski"], "System grzbietów śródoceanicznych ma łączną długość ponad 65 tys. km.", 5),
    ("swiat", "swh2", "Które z poniższych państw jest enklawą całkowicie otoczoną przez Republikę Południowej Afryki?", "Lesotho", ["Eswatini", "Botswana", "Malawi"], "Eswatini graniczy również z Mozambikiem, natomiast Lesotho leży wyłącznie wewnątrz RPA.", 4),

    # HISTORIA I LITERATURA (8)
    ("historia_lit", "hlh2", "Który rzymski cesarz ustanowił w 293 roku n.e. ustrój tetrarchii, dzieląc władzę między czterech władców?", "Dioklecjan", ["Konstantyn Wielki", "Aurelian", "Teodozjusz I"], "Tetrarchia miała ustabilizować imperium po kryzysie III wieku.", 4),
    ("historia_lit", "hlh2", "Kto był autorem łacińskiego poematu epickiego „Farsalia” opisującego wojnę domową Cezara z Pompejuszem?", "Lukan", ["Wergiliusz", "Owidiusz", "Stacjusz"], "Marek Anneusz Lukan był bratankiem filozofa Seneki Młodszego.", 5),
    ("historia_lit", "hlh2", "W którym roku podpisano pokój westfalski kończący wojnę trzydziestoletnią?", "1648", ["1618", "1635", "1660"], "Traktaty zawarto w Münster i Osnabrück w październiku 1648 roku.", 4),
    ("historia_lit", "hlh2", "Jak nazywał się bizantyjski wódz, który za panowania Justyniana I odbił Italię z rąk Ostrogotów?", "Belizariusz", ["Narses", "Herakliusz", "Stilicho"], "Belizariusz dowodził również kampanią przeciwko Wandalom w Afryce Północnej.", 5),
    ("historia_lit", "hlh2", "Kto napisał powieść „Czarodziejska góra”, osadzoną w szwajcarskim sanatorium w Davos?", "Tomasz Mann", ["Hermann Hesse", "Robert Musil", "Stefan Zweig"], "Książka ukazała się w 1924 roku i przyniosła autorowi światową sławę.", 4),
    ("historia_lit", "hlh2", "Który polski poeta barokowy był autorem zbioru „Lutnia” oraz przekładu „Cyda” Corneille'a?", "Jan Andrzej Morsztyn", ["Wacław Potocki", "Mikołaj Sęp Szarzyński", "Daniel Naborowski"], "Morsztyn był głównym przedstawicielem polskiego marinizmu.", 4),
    ("historia_lit", "hlh2", "Jak nazywał się słynny edykt z 1598 roku nadający hugenotom wolność wyznania we Francji?", "Edykt nantejski", ["Edykt z Fontainebleau", "Edykt mediolański", "Edykt wormacki"], "Edykt nantejski wydał król Henryk IV Burbon.", 4),
    ("historia_lit", "hlh2", "Który pisarz stworzył postać detektywa C. Auguste'a Dupina, uznawanego za pierwowzór Sherlocka Holmesa?", "Edgar Allan Poe", ["Wilkie Collins", "Émile Gaboriau", "Arthur Conan Doyle"], "Dupin pojawił się po raz pierwszy w opowiadaniu „Zabójstwo przy Rue Morgue” (1841).", 5),

    # NAUKA I CHEMIA (8)
    ("nauka_matma", "nmh2", "Jak nazywa się zjawisko spontanicznego przechodzenia ciała stałego bezpośrednio w gaz z pominięciem fazy ciekłej?", "Sublimacja", ["Resublimacja", "Kondensacja", "Krystalizacja"], "Przykładem sublimacji jest parowanie suchego lodu (stałego CO₂).", 4),
    ("nauka_matma", "nmh2", "Który pierwiastek chemiczny o liczbie atomowej 74 ma najwyższą temperaturę topnienia spośród wszystkich metali?", "Wolfram", ["Osm", "Ren", "Tantal"], "Wolfram topi się dopiero w temperaturze ok. 3422 °C.", 4),
    ("nauka_matma", "nmh2", "Które prawo fizyki mówi, że siła elektromotoryczna indukcji przeciwdziała przyczynie, która ją wywołała?", "Reguła Lenza", ["Prawo Biota-Savarta", "Prawo Gaussa", "Prawo Ohma"], "Heinrich Lenz sformułował tę zasadę w 1834 roku.", 4),
    ("nauka_matma", "nmh2", "Jak nazywa się cząsteczka RNA zdolna do pełnienia funkcji katalizatora reakcji biochemicznych?", "Rybozym", ["Rybosom", "Plazmid", "Intron"], "Odkrycie rybozymów przyniosło Thomasowi Cechowi i Sidneyowi Altmanowi Nobla w 1989 roku.", 5),
    ("nauka_matma", "nmh2", "Który gaz szlachetny jest najcięższym naturalnie występującym radioaktywnym pierwiastkiem w grupie helowców?", "Radon", ["Ksenon", "Krypton", "Oganeson"], "Radon powstaje w szeregu promieniotwórczym uranu i gromadzi się w piwnicach.", 4),
    ("nauka_matma", "nmh2", "Jak nazywa się stała matematyczna równa granicy różnicy między n-tą liczbą harmoniczną a logarytmem naturalnym z n?", "Stała Eulera-Mascheroniego", ["Stała Catalana", "Stała Feigenbauma", "Stała Apéry'ego"], "Oznaczana grecką literą gamma (γ ≈ 0,57721).", 5),
    ("nauka_matma", "nmh2", "Która witamina jest rozpuszczalna w tłuszczach i odpowiada za syntezę czynników krzepnięcia krwi w wątrobie?", "Witamina K", ["Witamina B12", "Witamina C", "Witamina B6"], "Nazwa pochodzi od niemieckiego słowa Koagulation (krzepnięcie).", 4),
    ("nauka_matma", "nmh2", "Jaką nazwę nosi jednostka indukcji magnetycznej w układzie SI?", "Tesla", ["Weber", "Henr", "Gaus"], "Jedna tesla to jeden weber na metr kwadratowy (1 T = 1 Wb/m²).", 4),

    # POPKULTURA (6)
    ("popkultura", "pph2", "Kto skomponował muzykę do filmów „Misja”, „Dawno temu w Ameryce” oraz „Dobry, zły i brzydki”?", "Ennio Morricone", ["Nino Rota", "Vangelis", "Hans Zimmer"], "Włoski kompozytor napisał muzykę do ponad 500 filmów i seriali.", 4),
    ("popkultura", "pph2", "Który reżyser nakręcił słynną „Trylogię kolorów”: „Niebieski”, „Biały” i „Czerwony”?", "Krzysztof Kieślowski", ["Andrzej Wajda", "Roman Polański", "Agnieszka Holland"], "Filmy powstały w latach 1993–1994 ze ścieżką dźwiękową Zbigniewa Preisnera.", 4),
    ("popkultura", "pph2", "Jak nazywał się pierwszy w pełni komercyjny syntezator polifoniczny z pamięcią programowalnych brzmień z 1978 roku?", "Prophet-5", ["Minimoog", "Yamaha DX7", "Roland Juno-106"], "Stworzony przez Dave'a Smitha z Sequential Circuits zrewolucjonizował muzykę lat 80.", 5),
    ("popkultura", "pph2", "Które studio gier stworzyło kultową serię „Metal Gear” kierowaną przez Hideo Kojimę?", "Konami", ["Capcom", "Square Enix", "Sega"], "Pierwsza część Metal Gear ukazała się w 1987 roku na komputer MSX2.", 4),
    ("popkultura", "pph2", "Który film z 1994 roku zdobył Złotą Palmę w Cannes, wyprzedzając „Trzy kolory: Czerwony” Kieślowskiego?", "Pulp Fiction", ["Forrest Gump", "Skazani na Shawshank", "Leon zawodowiec"], "Film Quentina Tarantino odmienił amerykańskie kino niezależne.", 4),
    ("popkultura", "pph2", "Jak nazywa się islandzki zespół post-rockowy znany z używania fikcyjnego języka „hopelandic” (vonlenska)?", "Sigur Rós", ["Björk", "Múm", "Of Monsters and Men"], "Wokalista Jónsi śpiewa również charakterystycznym falsetem, grając na gitarze smyczkiem.", 5),

    # KUCHNIA (4)
    ("kuchnia", "kch2", "Z mleka jakiego zwierzęcia tradycyjnie wytwarza się oryginalny włoski ser Mozzarella di Bufala Campana?", "Bawolicy wodnej", ["Krowy rasy Chianina", "Kozy górskiej", "Owcy sardyńskiej"], "Mleko bawolic ma znacznie wyższą zawartość tłuszczu i białka niż krowie.", 4),
    ("kuchnia", "kch2", "Który związek chemiczny odpowiada za charakterystyczną ostrość papryczek chili mierzoną w skali Scoville'a?", "Kapsaicyna", ["Piperyna", "Allicyna", "Kurkumina"], "Piperyna odpowiada za ostrość pieprzu, a allicyna za aromat czosnku.", 4),
    ("kuchnia", "kch2", "Jak nazywa się francuski sos bazowy przygotowywany z żółtek, masła klarowanego i redukcji z octu oraz estragonu?", "Sos bearneński", ["Sos beszamelowy", "Sos velouté", "Sos espagnole"], "Sos bearneński (béarnaise) jest pochodną sosu holenderskiego i podaje się go często do steków.", 5),
    ("kuchnia", "kch2", "Która przyprawa uzyskiwana jest ze znamion słupków krokusa uprawnego i uchodzi za najdroższą na świecie?", "Szafran", ["Kardamon", "Wanilia", "Anyż gwiaździsty"], "Na jeden kilogram szafranu potrzeba około 150 tysięcy ręcznie zbieranych kwiatów.", 4),

    # SPORT I TECHNOLOGIA (6)
    ("sport_tech", "sth2", "Który polski lekkoatleta zdobył złoty medal olimpijski w trójskoku na igrzyskach w Rzymie (1960) i Tokio (1964)?", "Józef Szmidt", ["Zdzisław Krzyszkowiak", "Jerzy Chromik", "Tadeusz Rut"], "Szmidt był także pierwszym człowiekiem, który w trójskoku przekroczył granicę 17 metrów.", 4),
    ("sport_tech", "sth2", "Jak nazywa się protokół sieciowy z warstwy łącza danych służący do tłumaczenia adresu IPv4 na fizyczny adres MAC?", "ARP", ["DNS", "BGP", "ICMP"], "Address Resolution Protocol pozwala urządzeniom w sieci lokalnej odnaleźć adres sprzętowy.", 4),
    ("sport_tech", "sth2", "Który tenisista jako pierwszy w erze Open wygrał wszystkie cztery turnieje Wielkiego Szlema w jednym roku kalendarzowym (1969)?", "Rod Laver", ["Björn Borg", "Jimmy Connors", "Pete Sampras"], "Australijczyk Rod Laver dokonał tego wcześniej także w 1962 roku przed erą Open.", 5),
    ("sport_tech", "sth2", "Kto był twórcą języka programowania C, powstałego w laboratoriach Bell Labs na początku lat 70.?", "Dennis Ritchie", ["Ken Thompson", "Bjarne Stroustrup", "Brian Kernighan"], "Ritchie współtworzył również system operacyjny Unix.", 4),
    ("sport_tech", "sth2", "Jaką nazwę nosi algorytm wyznaczania najkrótszej ścieżki w grafie o nieujemnych wagach krawędzi?", "Algorytm Dijkstry", ["Algorytm Kruskala", "Algorytm Prima", "Algorytm Huffmana"], "Holenderski informatyk Edsger Dijkstra opublikował go w 1959 roku.", 4),
    ("sport_tech", "sth2", "Który kolarz wygrał Tour de France pięciokrotnie jako pierwszy w historii (1957, 1961–1964)?", "Jacques Anquetil", ["Eddy Merckx", "Bernard Hinault", "Miguel Induráin"], "Francuz był mistrzem jazdy indywidualnej na czas.", 5),

    # SZTUKA I ARCHITEKTURA (7)
    ("sztuka", "szth2", "Jak nazywa się technika malarska polegająca na ostrym kontrastowaniu silnego światła i głębokiego cienia, charakterystyczna dla Caravaggia?", "Tenebryzm", ["Sfumato", "Pointylizm", "Impast"], "Tenebryzm to skrajna odmiana światłocienia (chiaroscuro).", 5),
    ("sztuka", "szth2", "Który architekt zaprojektował słynny budynek Muzeum Guggenheima w Bilbao pokryty płytami tytanowymi?", "Frank Gehry", ["Norman Foster", "Renzo Piano", "Santiago Calatrava"], "Otwarte w 1997 roku muzeum stało się ikoną dekonstruktywizmu.", 4),
    ("sztuka", "szth2", "Kto jest autorem obrazu „Rozstrzelanie powstańców madryckich” (Trzeci maja 1808)?", "Francisco Goya", ["Diego Velázquez", "El Greco", "Bartolomé Esteban Murillo"], "Obraz znajduje się w zbiorach Muzeum Prado w Madrycie.", 4),
    ("sztuka", "szth2", "Jak nazywa się trójkątne zwieńczenie fasady świątyni greckiej umieszczone nad belkowaniem?", "Tympanon", ["Fryz", "Architraw", "Kapitel"], "Wewnątrz tympanonu często umieszczano dekoracje rzeźbiarskie.", 4),
    ("sztuka", "szth2", "Który niderlandzki mistrz namalował słynny tryptyk „Ogród rozkoszy ziemskich”?", "Hieronim Bosch", ["Pieter Bruegel Starszy", "Jan van Eyck", "Rogier van der Weyden"], "Dzieło powstało ok. 1500 roku i jest wystawione w Muzeum Prado.", 4),
    ("sztuka", "szth2", "Jak nazywa się charakterystyczny dla architektury gotyckiej zewnętrzny łuk przenoszący ciężar sklepienia na przypory?", "Łuk oporowy", ["Łuk tęczowy", "Łuk triumfalny", "Łuk podkowy"], "Łuki oporowe pozwoliły na odciążenie ścian i wstawienie wielkich witraży.", 5),
    ("sztuka", "szth2", "Który polski malarz młodopolski był autorem słynnego obrazu „Szał uniesień”?", "Władysław Podkowiński", ["Jacek Malczewski", "Józef Chełmoński", "Stanisław Wyspiański"], "Podkowiński sam pociął nożem płótno pod koniec wystawy w Zachęcie w 1894 roku.", 4),

    # JĘZYK, PRZYSŁOWIA I LOGIKA (7)
    ("jezyk", "jezh2", "Jak nazywa się figura stylistyczna polegająca na zestawieniu dwóch wyrazów o przeciwstawnym znaczeniu, np. „gorący lód”?", "Oksymoron", ["Pleonazm", "Anafora", "Synekdocha"], "Oksymoron to inaczej epitet sprzeczny.", 4),
    ("jezyk", "jezh2", "Jak w językoznawstwie nazywa się wyraz złożony z co najmniej dwóch części o identycznym znaczeniu, np. „cofnąć się do tyłu”?", "Pleonazm", ["Homofon", "Eufemizm", "Kontaminacja"], "Potocznie pleonazm nazywany jest „masłem maślanym”.", 4),
    ("jezyk", "jezh2", "Co w logice formalnej oznacza łacińskie określenie błędu „argumentum ad ignorantiām”?", "Dowodzenie prawdziwości tezy tylko tym, że nikt jej nie obalił", ["Atakowanie osoby zamiast jej argumentów", "Powoływanie się na fałszywy autorytet", "Wnioskowanie z błędnego koła"], "Brak dowodu przeciwko tezie nie jest dowodem jej prawdziwości.", 5),
    ("jezyk", "jezh2", "Jak nazywa się wyraz lub zdanie, które brzmi tak samo czytane od lewej do prawej i od prawej do lewej?", "Palindrom", ["Anagram", "Akronim", "Homogram"], "Polskim przykładem palindromu jest zdanie „Kobyła ma mały bok”.", 4),
    ("jezyk", "jezh2", "Z jakiego języka pochodzi polskie słowo „wihajster” używane na określenie nieznanego przedmiotu?", "Z niemieckiego", ["Z francuskiego", "Z jidysz", "Z czeskiego"], "Wywodzi się od niemieckiego pytania „wie heißt er?” (jak on się nazywa?).", 4),
    ("jezyk", "jezh2", "Jak nazywa się figura retoryczna polegająca na zastąpieniu nazwy właściwej opisowym zwrotem, np. „król zwierząt” zamiast „lew”?", "Peryfraza", ["Hiperbola", "Apostrofa", "Metonimia"], "Peryfraza bywa też nazywana omówieniem.", 5),
    ("jezyk", "jezh2", "Co oznacza rzadkie polskie słowo „imponderabilia”?", "Rzeczy nieuchwytne, lecz mające wielkie znaczenie moralne lub emocjonalne", ["Drobne przedmioty codziennego użytku", "Nieprzewidziane wydatki budżetowe", "Dawne miary objętości zboża"], "Słowo pochodzi z łaciny (dosł. rzeczy niedające się zważyć).", 5),

    # MOTORYZACJA I TRANSPORT (6)
    ("motoryzacja", "moth2", "Jak nazywa się silnik spalinowy z wirującym tłokiem w kształcie trójkąta Reuleaux, stosowany m.in. w Mazdzie RX-7?", "Silnik Wankla", ["Silnik Stirlinga", "Silnik Atkinsona", "Silnik Millera"], "Felix Wankel opatentował konstrukcję, którą Mazda dopracowała w modelach sportowych.", 4),
    ("motoryzacja", "moth2", "Która niemiecka marka wyprodukowała w 1954 roku słynny sportowy model 300 SL z drzwiami unoszonymi do góry (Gullwing)?", "Mercedes-Benz", ["Porsche", "BMW", "Auto Union"], "Był to również pierwszy seryjny samochód z bezpośrednim wtryskiem paliwa.", 4),
    ("motoryzacja", "moth2", "Jaki jest międzynarodowy standardowy rozstaw szyn kolejowych używany m.in. w Polsce i większości Europy?", "1435 mm", ["1520 mm", "1668 mm", "1000 mm"], "Rozstaw normalnotorowy 1435 mm (4 stopy i 8,5 cala) wprowadził George Stephenson.", 4),
    ("motoryzacja", "moth2", "Jak nazywa się układ mechaniczny w samochodzie pozwalający kołom tej samej osi obracać się z różną prędkością na zakręcie?", "Mechanizm różnicowy", ["Sprzęgło hydrokinetyczne", "Wał Kardana", "Koło zamachowe"], "Potocznie nazywany dyferencjałem.", 4),
    ("motoryzacja", "moth2", "Który francuski samolot pasażerski wspólnie z Wielką Brytanią wykonywał regularne loty naddźwiękowe w latach 1976–2003?", "Concorde", ["Caravelle", "Tu-144", "Mirage IV"], "Concorde osiągał prędkość przelotową ponad Mach 2 (ok. 2179 km/h).", 4),
    ("motoryzacja", "moth2", "Jak nazywa się najdłuższy tunel kolejowy na świecie (ok. 57 km), otwarty w 2016 roku w Szwajcarii?", "Tunel bazowy Świętego Gotarda", ["Tunel Seikan", "Eurotunel", "Tunel Lötschberg"], "Przebiega pod masywem Gottharda, łącząc północną i południową Szwajcarię.", 5),

    # PRZYRODA I ZWIERZĘTA (6)
    ("przyroda", "przh2", "Który ssak jajorodny z rzędu stekowców potrafi wykrywać słabe pola elektryczne swoich ofiar w wodzie dzięki elektrorecepcji?", "Dziobak", ["Kolczatka australijska", "Wombat", "Koala"], "Elektroreceptory dziobaka mieszczą się w skórze jego charakterystycznego dzioba.", 4),
    ("przyroda", "przh2", "Jak nazywa się gatunek głębinowej meduzy znany ze zdolności biologicznego odwracania cyklu życiowego (tzw. nieśmiertelna meduza)?", "Turritopsis dohrnii", ["Physalia physalis", "Chironex fleckeri", "Aurelia aurita"], "W obliczu stresu lub urazu potrafi powrócić ze stadium meduzy do stadium polipa.", 5),
    ("przyroda", "przh2", "Które drzewo jest jedynym żyjącym przedstawicielem całej gromady miłorzębowych, nazywanym żywą skamieniałością?", "Miłorząb dwuklapowy", ["Sekwoja wieczniezielona", "Cis pospolity", "Metasekwoja chińska"], "Ginkgo biloba przetrwał niemal niezmieniony od ery mezozoicznej.", 4),
    ("przyroda", "przh2", "Ile serc posiada ośmiornica?", "Trzy", ["Jedno", "Dwa", "Cztery"], "Dwa serca skrzelowe pompują krew przez skrzela, a jedno główne rozprowadza ją po całym ciele.", 4),
    ("przyroda", "przh2", "Jak nazywa się proces zrzucania i ponownego wytwarzania oskórka przez stawonogi w trakcie wzrostu?", "Linienie", ["Przepoczwarczenie", "Autotomia", "Diapauza"], "Hormonem sterującym linieniem owadów jest ekdyzon.", 4),
    ("przyroda", "przh2", "Który ptak potrafi latać do tyłu dzięki wyjątkowej budowie stawu barkowego i ruchowi skrzydeł po torze ósemki?", "Koliber", ["Jerzyk", "Zimorodek", "Sokół wędrowny"], "Skrzydła małych kolibrów wykonują nawet 50–80 uderzeń na sekundę.", 4),

    # KOSMOS I ASTRONAUTYKA (6)
    ("kosmos", "kosh2", "Jak nazywa się granica odległości od masywnego ciała niebieskiego, wewnątrz której mniejszy satelita ulega rozerwaniu przez siły pływowe?", "Granica Roche'a", ["Granica Chandrasekhara", "Horyzont zdarzeń", "Sfera Hilla"], "To z materii rozerwanej wewnątrz granicy Roche'a powstają m.in. pierścienie planetarne.", 5),
    ("kosmos", "kosh2", "Która sonda kosmiczna jako pierwsza w historii weszła na orbitę wokół komety (67P/Czuriumow-Gierasimienko) i wypuściła lądownik Philae?", "Rosetta", ["Giotto", "Stardust", "Deep Impact"], "Misja Europejskiej Agencji Kosmicznej (ESA) dotarła do komety w 2014 roku.", 4),
    ("kosmos", "kosh2", "Który księżyc Jowisza jest najbardziej aktywnym wulkanicznie obiektem w całym Układzie Słonecznym?", "Io", ["Europa", "Ganimedes", "Kallisto"], "Wulkanizm Io napędzany jest potężnym nagrzewaniem pływowym przez grawitację Jowisza.", 4),
    ("kosmos", "kosh2", "Jak nazywa się najjaśniejsza gwiazda nocnego nieba obserwowana z Ziemi?", "Syriusz", ["Kanopus", "Arktur", "Wega"], "Syriusz znajduje się w gwiazdozbiorze Wielkiego Psa w odległości ok. 8,6 roku świetlnego.", 4),
    ("kosmos", "kosh2", "Jaką nazwę nosi punkt w układzie dwóch ciał (np. Słońca i Ziemi), w którym umieszczono Kosmiczny Teleskop Jamesa Webba?", "Punkt Lagrange'a L2", ["Punkt Lagrange'a L1", "Punkt Lagrange'a L4", "Orbita geostacjonarna"], "Punkt L2 leży ok. 1,5 mln km od Ziemi po stronie przeciwnej do Słońca.", 5),
    ("kosmos", "kosh2", "Kto był pierwszym człowiekiem, który wykonał spacer kosmiczny (wyjście w otwartą przestrzeń kosmiczną) w 1965 roku?", "Aleksiej Leonow", ["Jurij Gagarin", "Ed White", "Neil Armstrong"], "Leonow wyszedł ze statku Woschod 2 na około 12 minut.", 4),

    # EKONOMIA, PRAWO I MARKI (6)
    ("ekonomia", "ekoh2", "Jak w ekonomii nazywa się jednoczesne występowanie wysokiej inflacji i stagnacji gospodarczej (braku wzrostu PKB)?", "Stagflacja", ["Deflacja", "Dezinflacja", "Recesja techniczna"], "Klasycznym przykładem stagflacji był kryzys naftowy w latach 70. XX wieku.", 4),
    ("ekonomia", "ekoh2", "Która zasada prawa rzymskiego oznacza, że prawo nie działa wstecz?", "Lex retro non agit", ["Pacta sunt servanda", "Dura lex, sed lex", "In dubio pro reo"], "Zasada niedziałania prawa wstecz jest fundamentem bezpieczeństwa prawnego.", 4),
    ("ekonomia", "ekoh2", "Jak nazywa się współczynnik statystyczny (od 0 do 1) mierzący nierówności w rozkładzie dochodów społeczeństwa?", "Współczynnik Giniego", ["Indeks Big Maca", "Wskaźnik Shannona", "Krzywa Laffera"], "Im wyższa wartość współczynnika Giniego, tym większe rozwarstwienie dochodowe.", 5),
    ("ekonomia", "ekoh2", "Które miasto jest siedzibą Europejskiego Banku Centralnego (EBC)?", "Frankfurt nad Menem", ["Bruksela", "Luksemburg", "Zurych"], "EBC zarządza polityką pieniężną strefy euro.", 4),
    ("ekonomia", "ekoh2", "Jak nazywa się rynek, na którym działa tylko jeden nabywca dominujący nad wieloma sprzedawcami?", "Monopson", ["Monopol", "Oligopol", "Duopol"], "Monopol to jeden sprzedawca, natomiast monopson to jeden główny kupujący.", 5),
    ("ekonomia", "ekoh2", "Co w prawie karnym oznacza łacińska paremia „Nullum crimen sine lege”?", "Nie ma przestępstwa bez ustawy", ["Niewinny aż do udowodnienia winy", "Nieznajomość prawa szkodzi", "Nikt nie może być sędzią we własnej sprawie"], "Czyn musi być wyraźnie zakazany przez ustawę w chwili jego popełnienia.", 4),

    # TEATR, KABARET I KULTURA PL (6)
    ("kultura_pl", "kulh2", "Kto był twórcą i wieloletnim kierownikiem krakowskiego kabaretu „Piwnica pod Baranami”?", "Piotr Skrzynecki", ["Jerzy Przybora", "Wojciech Młynarski", "Zenon Laskowik"], "Piwnica pod Baranami rozpoczęła działalność w 1956 roku.", 4),
    ("kultura_pl", "kulh2", "Który polski reżyser teatralny założył eksperymentalny Teatr Laboratorium we Wrocławiu i stworzył koncepcję „teatru ubogiego”?", "Jerzy Grotowski", ["Tadeusz Kantor", "Konrad Swinarski", "Erwin Axer"], "Książka Grotowskiego „Ku teatrowi ubogiemu” wpłynęła na teatr na całym świecie.", 5),
    ("kultura_pl", "kulh2", "Jak nazywał się krakowski teatr stworzony przez Tadeusza Kantora, słynny ze spektaklu „Umarła klasa”?", "Cricot 2", ["Teatr Rapsodyczny", "Teatr Stu", "Teatr Groteska"], "Premiera „Umarłej klasy” w 1975 roku przeszła do historii światowego teatru.", 4),
    ("kultura_pl", "kulh2", "Kto napisał teksty piosenek do kultowego „Kabaretu Starszych Panów”?", "Jeremi Przybora", ["Jerzy Wasowski", "Agnieszka Osiecka", "Jonasz Kofta"], "Jeremi Przybora pisał teksty, a Jerzy Wasowski komponował muzykę.", 4),
    ("kultura_pl", "kulh2", "Który polski kompozytor współczesny stworzył słynną „III Symfonię pieśni żałosnych”, która podbiła światowe listy przebojów?", "Henryk Mikołaj Górecki", ["Krzysztof Penderecki", "Witold Lutosławski", "Wojciech Kilar"], "Nagranie z udziałem Dawn Upshaw z 1992 roku sprzedało się w ponad milionie egzemplarzy.", 5),
    ("kultura_pl", "kulh2", "Które polskie miasto od 1963 roku gości Krajowy Festiwal Piosenki Polskiej w słynnym Amfiteatrze Tysiąclecia?", "Opole", ["Sopot", "Kołobrzeg", "Zielona Góra"], "Opole nazywane jest od dekad stolicą polskiej piosenki.", 4),

    # MILITARIA I TAJEMNICE (6)
    ("militaria", "milh2", "Jaką nazwę nosiła niemiecka operacja desantowa na Kretę w maju 1941 roku, będąca pierwszą wielką operacją powietrznodesantową?", "Operacja Merkury", ["Operacja Lew Morski", "Operacja Market Garden", "Operacja Cytadela"], "Mimo zdobycia wyspy niemieckie straty wśród spadochroniarzy były tak wysokie, że Hitler zakazał podobnych akcji.", 5),
    ("militaria", "milh2", "Który polski oficer wywiadu i matematyk kierował zespołem, który złamał kod niemieckiej Enigmy (wspólnie z Różyckim i Zygalskim)?", "Marian Rejewski", ["Jan Kowalewski", "Stefan Banach", "Witold Pilecki"], "Rejewski zastosował teorię permutacji i cykli do odtworzenia okablowania wirników Enigmy już w 1932 roku.", 4),
    ("militaria", "milh2", "Jak nazywał się pierwszy w historii okręt podwodny o napędzie jądrowym, zwodowany przez USA w 1954 roku?", "USS Nautilus", ["USS Seawolf", "USS Enterprise", "K-3 Leninskij Komsomoł"], "W 1958 roku USS Nautilus jako pierwszy przepłynął pod biegunem północnym.", 4),
    ("militaria", "milh2", "Która bitwa morska z czerwca 1942 roku była punktem zwrotnym wojny na Pacyfiku, gdzie Japonia straciła cztery lotniskowce?", "Bitwa o Midway", ["Bitwa na Morzu Koralowym", "Bitwa w zatoce Leyte", "Bitwa o Guadalcanal"], "Amerykanie złamali japoński szyfr JN-25, co pozwoliło zastawić pułapkę.", 4),
    ("militaria", "milh2", "Jak nazywał się słynny manuskrypt z XV wieku zapisany nieznanym dotąd pismem i pełen rysunków nieistniejących roślin?", "Manuskrypt Voynicha", ["Kodeks Gigas", "Tablica z Fajstos", "Kodeks Rohonczi"], "Przechowywany w bibliotece Uniwersytetu Yale, do dziś pozostaje nieodszyfrowany.", 4),
    ("militaria", "milh2", "Które polskie zgrupowanie pod dowództwem gen. Stanisława Maczka wyzwoliło w 1944 roku m.in. Bredę i walczyło pod Falaise?", "1. Dywizja Pancerna", ["2. Korpus Polski", "1. Samodzielna Brygada Spadochronowa", "Armia Poznań"], "1. Dywizja Pancerna walczyła na froncie zachodnim w składzie 1. Armii Kanadyjskiej.", 4),

    # MITOLOGIA I WIERZENIA (6)
    ("mitologia", "mith2", "Jak w mitologii nordyckiej nazywa się gigantyczny wąż oplatający cały świat Midgard i będący śmiertelnym wrogiem Thora?", "Jörmungandr", ["Fenrir", "Níðhöggr", "Sleipnir"], "Wąż Midgardu jest jednym z dzieci Lokiego i podczas Ragnaröku zabija Thora, sam ginąc od jego młota.", 4),
    ("mitologia", "mith2", "Która rzeka w greckim Hadesie była rzeką zapomnienia, z której dusze piły przed ponownymi narodzinami?", "Lete", ["Styks", "Acheron", "Flegeton"], "Stąd pochodzi określenie „pogrążyć się w letejskim zapomnieniu”.", 4),
    ("mitologia", "mith2", "Jak w mitologii egipskiej nazywał się bóg mądrości, pisma i księżyca, przedstawiany z głową ibisa lub pawiana?", "Thot", ["Anubis", "Horus", "Ptah"], "Thot zapisywał wynik ważenia serca zmarłego na sądzie Ozyrysa.", 4),
    ("mitologia", "mith2", "Który bohater sumeryjskiego eposu wyruszył na poszukiwanie nieśmiertelności po śmierci przyjaciela Enkidu?", "Gilgamesz", ["Sargon", "Hammurabi", "Marduk"], "Epos o Gilgameszu jest jednym z najstarszych zachowanych dzieł literackich ludzkości.", 4),
    ("mitologia", "mith2", "Jak nazywał się w mitologii słowiańskiej trójgłowy lub czterogłowy bóg czczony szczególnie na Pomorzu (w Szczecinie i na Rugii)?", "Świętowit", ["Weles", "Swaróg", "Mokosz"], "Posąg Świętowita z czterema twarzami stał w słynnej świątyni w Arkonie na Rugii.", 4),
    ("mitologia", "mith2", "Kto w mitologii greckiej był boginią sprawiedliwej zemsty i nieuchronnego losu karzącego za pychę (hybris)?", "Nemezis", ["Tyche", "Eris", "Hekate"], "Od jej imienia pochodzi określenie nieubłaganego przeciwnika.", 5),

    # BUFFER (in case any prompt above collided with existing questions)
    ("historia_lit", "hlh2", "Który starożytny grecki historyk napisał „Wojnę peloponeską”, uznawaną za początek krytycznej historiografii?", "Tukidydes", ["Herodot", "Ksenofont", "Polibiusz"], "Tukidydes sam brał udział w tej wojnie jako ateński strateg.", 5),
    ("nauka_matma", "nmh2", "Jak nazywa się zjawisko ugięcia fali świetlnej lub dźwiękowej na krawędzi przeszkody albo szczeliny?", "Dyfrakcja", ["Refrakcja", "Polaryzacja", "Dyspersja"], "Dyfrakcja jest jednym z głównych dowodów falowej natury światła.", 4),
    ("kosmos", "kosh2", "Który astronom sformułował trzy prawa ruchu planet wokół Słońca na początku XVII wieku?", "Johannes Kepler", ["Tycho Brahe", "Galileusz", "Edmond Halley"], "Kepler wykorzystał niezwykle precyzyjne obserwacje Marsa zgromadzone przez Tychona Brahego.", 4),
    ("ekonomia", "ekoh2", "Jak nazywa się krzywa w ekonomii ilustrująca zależność między stawką podatkową a wpływami do budżetu państwa?", "Krzywa Laffera", ["Krzywa Phillipsa", "Krzywa Lorenza", "Krzywa Engla"], "Wskazuje, że zarówno podatek 0%, jak i 100% przynosi państwu zerowe dochody.", 5),
    ("sztuka", "szth2", "Który renesansowy rzeźbiarz stworzył w Rzymie marmurową „Pietę” oraz posąg „Dawida” we Florencji?", "Michał Anioł", ["Donatello", "Gianlorenzo Bernini", "Benvenuto Cellini"], "Michał Anioł ukończył Pietę watykańską mając zaledwie 24 lata.", 4),
    ("mitologia", "mith2", "Jak w mitologii rzymskiej nazywał się dwulicy bóg początków, bram i przejść, od którego pochodzi nazwa stycznia (January)?", "Janus", ["Saturn", "Kwiryn", "Wulkan"], "Jedna twarz Janusa patrzyła w przeszłość, a druga w przyszłość.", 4),
    ("przyroda", "przh2", "Jak nazywa się warstwa tkanek twórczych u roślin drzewiastych odpowiadająca za przyrost pnia na grubość?", "Kambium", ["Floem", "Ksylem", "Parenchyma"], "Kambium (miazga twórcza) odkłada na zewnątrz łyko, a do wewnątrz drewno.", 5),
    ("jezyk", "jezh2", "Jak nazywa się błąd polegający na połączeniu dwóch różnych związków frazeologicznych w jeden, np. „odgrywać znaczenie”?", "Kontaminacja", ["Elipsa", "Inwersja", "Katachreza"], "Poprawne związki to „odgrywać rolę” oraz „mieć znaczenie”.", 5),
]

for item in QUESTIONS:
    add_mcq(*item)

if added < 100:
    raise RuntimeError(f"Expected 100 new questions, only added {added}! Skipped: {skipped}")

for p in manifest["packs"]:
    fn = p["file"]
    data = packs[p["id"]]
    for d in (DATA_DIR, PUB_DATA_DIR):
        with open(os.path.join(d, fn), "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

total = sum(len(v) for v in packs.values())
print(f"Added: {added} hard questions (skipped collisions: {len(skipped)})")
print("Added per category:")
for k, v in sorted(added_by_cat.items()):
    print(f"  {k:15s}: +{v} (total now {len(packs[k])})")
print(f"Grand total questions: {total}")
