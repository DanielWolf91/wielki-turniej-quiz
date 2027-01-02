/**
 * ŻABQUIZ — 100 Achievements engine + persistent localStorage album store.
 * Zero backend required; automatically shows unlock toasts with SFX/VFX.
 */

const STORAGE_KEY = 'zabquiz_achievements_v1';

export const ACHIEVEMENT_CATEGORIES = [
  { id: 'start', name: 'Start i pierwsze kroki', icon: '🚀' },
  { id: 'accuracy', name: 'Celność', icon: '🎯' },
  { id: 'streak', name: 'Serie i rozpęd', icon: '🔥' },
  { id: 'speed', name: 'Szybkość i refleks', icon: '⚡' },
  { id: 'tournament', name: 'Turnieje i podium', icon: '🏆' },
  { id: 'score', name: 'Punkty i rekordy', icon: '💎' },
  { id: 'social', name: 'Towarzystwo i emocje', icon: '👥' },
  { id: 'style', name: 'Postacie i styl', icon: '🎭' },
  { id: 'mastery', name: 'Wyzwania i tryby', icon: '🧠' },
  { id: 'legend', name: 'Legenda ŻABQUIZ', icon: '🌟' },
];

export const RARITY_META = {
  common: { label: 'Zwykłe', color: '#94a3b8' },
  rare: { label: 'Rzadkie', color: '#38bdf8' },
  epic: { label: 'Epickie', color: '#c084fc' },
  legendary: { label: 'Legendarne', color: '#facc15' },
};

// Exactly 100 achievements (10 categories × 10 each)
export const ACHIEVEMENTS = [
  // 1. START (10)
  { id: 'start_01', cat: 'start', rarity: 'common', icon: '🐸', title: 'Pierwszy skok', desc: 'Rozegraj swoją pierwszą grę w ŻABQUIZ.', stat: 'gamesPlayed', target: 1 },
  { id: 'start_02', cat: 'start', rarity: 'common', icon: '✋', title: 'Pierwsza odpowiedź', desc: 'Wyślij swoją pierwszą odpowiedź na pytanie.', stat: 'totalAnswered', target: 1 },
  { id: 'start_03', cat: 'start', rarity: 'common', icon: '✅', title: 'Pierwsze trafienie', desc: 'Odpowiedz poprawnie po raz pierwszy.', stat: 'totalCorrect', target: 1 },
  { id: 'start_04', cat: 'start', rarity: 'common', icon: '📒', title: 'Otwarcie albumu', desc: 'Odwiedź Album Osiągnięć.', stat: 'albumVisits', target: 1 },
  { id: 'start_05', cat: 'start', rarity: 'common', icon: '📱', title: 'Szybki start', desc: 'Zagraj w trybie Szybka gra.', stat: 'quickGames', target: 1 },
  { id: 'start_06', cat: 'start', rarity: 'common', icon: '🎙️', title: 'Prowadzący', desc: 'Uruchom turniej jako pełny Host.', stat: 'hostGames', target: 1 },
  { id: 'start_07', cat: 'start', rarity: 'common', icon: '🧩', title: 'Rozgrzewka', desc: 'Odpowiedz na 10 pytań.', stat: 'totalAnswered', target: 10 },
  { id: 'start_08', cat: 'start', rarity: 'common', icon: '🔁', title: 'Jeszcze raz!', desc: 'Uruchom rewanż po zakończonej grze.', stat: 'rematches', target: 1 },
  { id: 'start_09', cat: 'start', rarity: 'rare', icon: '🎪', title: 'Stały bywalec', desc: 'Rozegraj 5 pełnych gier.', stat: 'gamesPlayed', target: 5 },
  { id: 'start_10', cat: 'start', rarity: 'rare', icon: '📅', title: 'Weteran salonu', desc: 'Rozegraj 10 pełnych gier.', stat: 'gamesPlayed', target: 10 },

  // 2. ACCURACY (10)
  { id: 'acc_01', cat: 'accuracy', rarity: 'common', icon: '🎯', title: 'Dobre oko', desc: 'Udziel 5 poprawnych odpowiedzi.', stat: 'totalCorrect', target: 5 },
  { id: 'acc_02', cat: 'accuracy', rarity: 'common', icon: '🏹', title: 'Celny strzał', desc: 'Udziel 15 poprawnych odpowiedzi.', stat: 'totalCorrect', target: 15 },
  { id: 'acc_03', cat: 'accuracy', rarity: 'common', icon: '📚', title: 'Oczytany', desc: 'Udziel 30 poprawnych odpowiedzi.', stat: 'totalCorrect', target: 30 },
  { id: 'acc_04', cat: 'accuracy', rarity: 'rare', icon: '🎓', title: 'Student roku', desc: 'Udziel 50 poprawnych odpowiedzi.', stat: 'totalCorrect', target: 50 },
  { id: 'acc_05', cat: 'accuracy', rarity: 'rare', icon: '🦉', title: 'Mądra sowa', desc: 'Udziel 75 poprawnych odpowiedzi.', stat: 'totalCorrect', target: 75 },
  { id: 'acc_06', cat: 'accuracy', rarity: 'rare', icon: '💯', title: 'Setka trafień', desc: 'Udziel 100 poprawnych odpowiedzi.', stat: 'totalCorrect', target: 100 },
  { id: 'acc_07', cat: 'accuracy', rarity: 'epic', icon: '🧬', title: 'Chodząca encyklopedia', desc: 'Udziel 175 poprawnych odpowiedzi.', stat: 'totalCorrect', target: 175 },
  { id: 'acc_08', cat: 'accuracy', rarity: 'epic', icon: '📖', title: 'Mistrz wiedzy', desc: 'Udziel 250 poprawnych odpowiedzi.', stat: 'totalCorrect', target: 250 },
  { id: 'acc_09', cat: 'accuracy', rarity: 'legendary', icon: '🏅', title: 'Profesor Żabki', desc: 'Udziel 400 poprawnych odpowiedzi.', stat: 'totalCorrect', target: 400 },
  { id: 'acc_10', cat: 'accuracy', rarity: 'legendary', icon: '👑', title: 'Omnibus', desc: 'Udziel 600 poprawnych odpowiedzi.', stat: 'totalCorrect', target: 600 },

  // 3. STREAK (10)
  { id: 'str_01', cat: 'streak', rarity: 'common', icon: '✨', title: 'Dwa z rzędu', desc: 'Osiągnij serię 2 poprawnych odpowiedzi.', stat: 'bestStreak', target: 2 },
  { id: 'str_02', cat: 'streak', rarity: 'common', icon: '🔥', title: 'Rozgrzany', desc: 'Osiągnij serię 3 poprawnych odpowiedzi.', stat: 'bestStreak', target: 3 },
  { id: 'str_03', cat: 'streak', rarity: 'common', icon: '☄️', title: 'Dobra passa', desc: 'Osiągnij serię 4 poprawnych odpowiedzi.', stat: 'bestStreak', target: 4 },
  { id: 'str_04', cat: 'streak', rarity: 'rare', icon: '🖐️', title: 'Piątka z rzędu', desc: 'Osiągnij serię 5 poprawnych odpowiedzi.', stat: 'bestStreak', target: 5 },
  { id: 'str_05', cat: 'streak', rarity: 'rare', icon: '🚀', title: 'Nie do zatrzymania', desc: 'Osiągnij serię 6 poprawnych odpowiedzi.', stat: 'bestStreak', target: 6 },
  { id: 'str_06', cat: 'streak', rarity: 'rare', icon: '🎰', title: 'Szczęśliwa siódemka', desc: 'Osiągnij serię 7 poprawnych odpowiedzi.', stat: 'bestStreak', target: 7 },
  { id: 'str_07', cat: 'streak', rarity: 'epic', icon: '🌋', title: 'Erupcja wiedzy', desc: 'Osiągnij serię 8 poprawnych odpowiedzi.', stat: 'bestStreak', target: 8 },
  { id: 'str_08', cat: 'streak', rarity: 'epic', icon: '💫', title: 'Na fali', desc: 'Osiągnij serię 10 poprawnych odpowiedzi.', stat: 'bestStreak', target: 10 },
  { id: 'str_09', cat: 'streak', rarity: 'legendary', icon: '🐉', title: 'Smok quizu', desc: 'Osiągnij serię 15 poprawnych odpowiedzi.', stat: 'bestStreak', target: 15 },
  { id: 'str_10', cat: 'streak', rarity: 'legendary', icon: '🌞', title: 'Wieczny płomień', desc: 'Osiągnij serię 20 poprawnych odpowiedzi.', stat: 'bestStreak', target: 20 },

  // 4. SPEED (10)
  { id: 'spd_01', cat: 'speed', rarity: 'common', icon: '⚡', title: 'Szybki palec', desc: 'Odpowiedz poprawnie w mniej niż 4 sekundy.', stat: 'fastAnswers', target: 1 },
  { id: 'spd_02', cat: 'speed', rarity: 'common', icon: '💨', title: 'Refleks szachisty', desc: 'Zaliczone 5 szybkich trafień (<4s).', stat: 'fastAnswers', target: 5 },
  { id: 'spd_03', cat: 'speed', rarity: 'common', icon: '🐇', title: 'Jak Pan Królik', desc: 'Zaliczone 10 szybkich trafień (<4s).', stat: 'fastAnswers', target: 10 },
  { id: 'spd_04', cat: 'speed', rarity: 'rare', icon: '🐆', title: 'Gepard ekranu', desc: 'Zaliczone 20 szybkich trafień (<4s).', stat: 'fastAnswers', target: 20 },
  { id: 'spd_05', cat: 'speed', rarity: 'rare', icon: '🏎️', title: 'Formuła 1', desc: 'Zaliczone 35 szybkich trafień (<4s).', stat: 'fastAnswers', target: 35 },
  { id: 'spd_06', cat: 'speed', rarity: 'epic', icon: '⏱️', title: 'Ułamek sekundy', desc: 'Odpowiedz poprawnie w mniej niż 2 sekundy.', stat: 'ultraFastAnswers', target: 1 },
  { id: 'spd_07', cat: 'speed', rarity: 'epic', icon: '🌩️', title: 'Błyskawica!', desc: 'Zaliczone 5 ultraszybkich trafień (<2s).', stat: 'ultraFastAnswers', target: 5 },
  { id: 'spd_08', cat: 'speed', rarity: 'epic', icon: '🚄', title: 'Pendolino', desc: 'Zaliczone 60 szybkich trafień (<4s).', stat: 'fastAnswers', target: 60 },
  { id: 'spd_09', cat: 'speed', rarity: 'legendary', icon: '🛸', title: 'Prędkość światła', desc: 'Zaliczone 15 ultraszybkich trafień (<2s).', stat: 'ultraFastAnswers', target: 15 },
  { id: 'spd_10', cat: 'speed', rarity: 'legendary', icon: '⌛', title: 'Władca czasu', desc: 'Zaliczone 100 szybkich trafień (<4s).', stat: 'fastAnswers', target: 100 },

  // 5. TOURNAMENT (10)
  { id: 'trn_01', cat: 'tournament', rarity: 'common', icon: '🥉', title: 'Pierwsze podium', desc: 'Zakończ grę w pierwszej trójce.', stat: 'podiums', target: 1 },
  { id: 'trn_02', cat: 'tournament', rarity: 'common', icon: '🥇', title: 'Pierwsze zwycięstwo', desc: 'Wygraj swoją pierwszą grę.', stat: 'gamesWon', target: 1 },
  { id: 'trn_03', cat: 'tournament', rarity: 'rare', icon: '🥈', title: 'Regularny medalista', desc: 'Stań na podium 3 razy.', stat: 'podiums', target: 3 },
  { id: 'trn_04', cat: 'tournament', rarity: 'rare', icon: '🏆', title: 'Dublet', desc: 'Wygraj 2 turnieje.', stat: 'gamesWon', target: 2 },
  { id: 'trn_05', cat: 'tournament', rarity: 'rare', icon: '🎩', title: 'Hat-trick', desc: 'Wygraj 3 turnieje.', stat: 'gamesWon', target: 3 },
  { id: 'trn_06', cat: 'tournament', rarity: 'epic', icon: '🎖️', title: 'Podium to mój dom', desc: 'Stań na podium 10 razy.', stat: 'podiums', target: 10 },
  { id: 'trn_07', cat: 'tournament', rarity: 'epic', icon: '🛡️', title: 'Dominator', desc: 'Wygraj 5 turniejów.', stat: 'gamesWon', target: 5 },
  { id: 'trn_08', cat: 'tournament', rarity: 'epic', icon: '💯', title: 'Gra idealna', desc: 'Ukończ grę bez ani jednej pomyłki.', stat: 'perfectGames', target: 1 },
  { id: 'trn_09', cat: 'tournament', rarity: 'legendary', icon: '👑', title: 'Król stołu', desc: 'Wygraj 10 turniejów.', stat: 'gamesWon', target: 10 },
  { id: 'trn_10', cat: 'tournament', rarity: 'legendary', icon: '🏛️', title: 'Żywa legenda', desc: 'Wygraj 25 turniejów.', stat: 'gamesWon', target: 25 },

  // 6. SCORE (10)
  { id: 'scr_01', cat: 'score', rarity: 'common', icon: '🪙', title: 'Pierwszy tysiąc', desc: 'Zdobądź łącznie 1 000 punktów.', stat: 'totalScore', target: 1000 },
  { id: 'scr_02', cat: 'score', rarity: 'common', icon: '💰', title: 'Mała fortuna', desc: 'Zdobądź łącznie 2 500 punktów.', stat: 'totalScore', target: 2500 },
  { id: 'scr_03', cat: 'score', rarity: 'common', icon: '💵', title: 'Pięć koła', desc: 'Zdobądź łącznie 5 000 punktów.', stat: 'totalScore', target: 5000 },
  { id: 'scr_04', cat: 'score', rarity: 'rare', icon: '💸', title: 'Dziesięć tysięcy', desc: 'Zdobądź łącznie 10 000 punktów.', stat: 'totalScore', target: 10000 },
  { id: 'scr_05', cat: 'score', rarity: 'rare', icon: '💎', title: 'Diamentowy wynik', desc: 'Zdobądź co najmniej 1 500 pkt w jednej grze.', stat: 'bestGameScore', target: 1500 },
  { id: 'scr_06', cat: 'score', rarity: 'epic', icon: '🏦', title: 'Bankowiec', desc: 'Zdobądź łącznie 25 000 punktów.', stat: 'totalScore', target: 25000 },
  { id: 'scr_07', cat: 'score', rarity: 'epic', icon: '🤑', title: 'Rekordzista', desc: 'Zdobądź co najmniej 2 500 pkt w jednej grze.', stat: 'bestGameScore', target: 2500 },
  { id: 'scr_08', cat: 'score', rarity: 'epic', icon: '🔥', title: 'Finałowy cios', desc: 'Traf Rundę Finałową ×2.', stat: 'finalRoundHits', target: 1 },
  { id: 'scr_09', cat: 'score', rarity: 'legendary', icon: '🤑', title: 'Pół miliona?', desc: 'Zdobądź łącznie 50 000 punktów.', stat: 'totalScore', target: 50000 },
  { id: 'scr_10', cat: 'score', rarity: 'legendary', icon: '🌠', title: 'Kosmiczny wynik', desc: 'Zdobądź łącznie 100 000 punktów.', stat: 'totalScore', target: 100000 },

  // 7. SOCIAL (10)
  { id: 'soc_01', cat: 'social', rarity: 'common', icon: '😎', title: 'Emotka na start', desc: 'Wyślij pierwszą reakcję emotką.', stat: 'reactionsSent', target: 1 },
  { id: 'soc_02', cat: 'social', rarity: 'common', icon: '🎭', title: 'Ekspresyjny', desc: 'Wyślij 10 reakcji emotką.', stat: 'reactionsSent', target: 10 },
  { id: 'soc_03', cat: 'social', rarity: 'common', icon: '🎉', title: 'Dusza towarzystwa', desc: 'Wyślij 25 reakcji emotką.', stat: 'reactionsSent', target: 25 },
  { id: 'soc_04', cat: 'social', rarity: 'rare', icon: '🥳', title: 'Komik rundy', desc: 'Wyślij 50 reakcji emotką.', stat: 'reactionsSent', target: 50 },
  { id: 'soc_05', cat: 'social', rarity: 'common', icon: '👥', title: 'Ekipa gotowa', desc: 'Zagraj w grze z co najmniej 2 graczami.', stat: 'maxLobbySize', target: 2 },
  { id: 'soc_06', cat: 'social', rarity: 'rare', icon: '🎊', title: 'Mała domówka', desc: 'Zagraj w grze z co najmniej 4 graczami.', stat: 'maxLobbySize', target: 4 },
  { id: 'soc_07', cat: 'social', rarity: 'epic', icon: '🏟️', title: 'Pełna sala', desc: 'Zagraj w grze z co najmniej 6 graczami.', stat: 'maxLobbySize', target: 6 },
  { id: 'soc_08', cat: 'social', rarity: 'rare', icon: '🔄', title: 'Seria rewanżów', desc: 'Zagraj 3 rewanże z rzędu/łącznie.', stat: 'rematches', target: 3 },
  { id: 'soc_09', cat: 'social', rarity: 'epic', icon: '🍻', title: 'Impreza roku', desc: 'Rozegraj 10 gier jako Szybka gra.', stat: 'quickGames', target: 10 },
  { id: 'soc_10', cat: 'social', rarity: 'legendary', icon: '📺', title: 'Gwiazda wieczoru', desc: 'Poprowadź 10 pełnych turniejów jako Host.', stat: 'hostGames', target: 10 },

  // 8. STYLE & AVATARS (10)
  { id: 'sty_01', cat: 'style', rarity: 'common', icon: '🐶', title: 'Team Kajtek', desc: 'Zagraj postacią Kajtek (Jack Russell).', stat: 'usedKajtek', target: 1 },
  { id: 'sty_02', cat: 'style', rarity: 'common', icon: '🐰', title: 'Team Pan Królik', desc: 'Zagraj postacią Pan Królik.', stat: 'usedPanKrolik', target: 1 },
  { id: 'sty_03', cat: 'style', rarity: 'common', icon: '🧔', title: 'Klasyczny Janusz', desc: 'Zagraj postacią Janusz.', stat: 'usedJanusz', target: 1 },
  { id: 'sty_04', cat: 'style', rarity: 'common', icon: '💁‍♀️', title: 'Królowa Grażyna', desc: 'Zagraj postacią Grażyna.', stat: 'usedGrazyna', target: 1 },
  { id: 'sty_05', cat: 'style', rarity: 'common', icon: '🧢', title: 'Sebek w akcji', desc: 'Zagraj postacią Sebek.', stat: 'usedSebek', target: 1 },
  { id: 'sty_06', cat: 'style', rarity: 'rare', icon: '🎨', title: 'Kolekcjoner twarzy', desc: 'Wypróbuj 3 różne awatary.', stat: 'uniqueAvatars', target: 3 },
  { id: 'sty_07', cat: 'style', rarity: 'rare', icon: '🪞', title: 'Kameleon', desc: 'Wypróbuj 5 różnych awatarów.', stat: 'uniqueAvatars', target: 5 },
  { id: 'sty_08', cat: 'style', rarity: 'epic', icon: '🐾', title: 'Zwierzyniec', desc: 'Zagraj zarówno Kajtkiem, jak i Panem Królikiem.', stat: 'usedBothPets', target: 1 },
  { id: 'sty_09', cat: 'style', rarity: 'epic', icon: '🎪', title: 'Cała obsada', desc: 'Wypróbuj 8 różnych awatarów.', stat: 'uniqueAvatars', target: 8 },
  { id: 'sty_10', cat: 'style', rarity: 'legendary', icon: '🌈', title: 'Ikona mody', desc: 'Wypróbuj wszystkie 11 postaci turnieju.', stat: 'uniqueAvatars', target: 11 },

  // 9. MASTERY & MODES (10)
  { id: 'mst_01', cat: 'mastery', rarity: 'common', icon: '❓', title: 'Ciekawski świata', desc: 'Odpowiedz na 25 pytań.', stat: 'totalAnswered', target: 25 },
  { id: 'mst_02', cat: 'mastery', rarity: 'common', icon: '📋', title: 'Pięćdziesiątka', desc: 'Odpowiedz na 50 pytań.', stat: 'totalAnswered', target: 50 },
  { id: 'mst_03', cat: 'mastery', rarity: 'rare', icon: '🗂️', title: 'Setka pytań', desc: 'Odpowiedz na 100 pytań.', stat: 'totalAnswered', target: 100 },
  { id: 'mst_04', cat: 'mastery', rarity: 'rare', icon: '🔥', title: 'Finałowy weteran', desc: 'Traf Rundę Finałową ×2 aż 3 razy.', stat: 'finalRoundHits', target: 3 },
  { id: 'mst_05', cat: 'mastery', rarity: 'epic', icon: '🎯', title: 'Bez litości', desc: 'Odpowiedz na 250 pytań.', stat: 'totalAnswered', target: 250 },
  { id: 'mst_06', cat: 'mastery', rarity: 'epic', icon: '🏆', title: 'Mistrz finałów', desc: 'Traf Rundę Finałową ×2 aż 5 razy.', stat: 'finalRoundHits', target: 5 },
  { id: 'mst_07', cat: 'mastery', rarity: 'epic', icon: '🌙', title: 'Nocny marek', desc: 'Zagraj rundę między 22:00 a 05:00.', stat: 'nightGames', target: 1 },
  { id: 'mst_08', cat: 'mastery', rarity: 'rare', icon: '☕', title: 'Poranna kawa', desc: 'Zagraj rundę między 05:00 a 10:00.', stat: 'morningGames', target: 1 },
  { id: 'mst_09', cat: 'mastery', rarity: 'legendary', icon: '💯', title: '500 pytań!', desc: 'Odpowiedz na 500 pytań.', stat: 'totalAnswered', target: 500 },
  { id: 'mst_10', cat: 'mastery', rarity: 'legendary', icon: '🧠', title: '1000 pytań!', desc: 'Odpowiedz na 1 000 pytań.', stat: 'totalAnswered', target: 1000 },

  // 10. LEGEND (10)
  { id: 'leg_01', cat: 'legend', rarity: 'rare', icon: '🔓', title: 'Łowca odznak', desc: 'Odblokuj 10 osiągnięć.', stat: 'unlockedCount', target: 10 },
  { id: 'leg_02', cat: 'legend', rarity: 'rare', icon: '📗', title: 'Cierpliwy zbieracz', desc: 'Odblokuj 20 osiągnięć.', stat: 'unlockedCount', target: 20 },
  { id: 'leg_03', cat: 'legend', rarity: 'rare', icon: '📘', title: 'Solidna kolekcja', desc: 'Odblokuj 30 osiągnięć.', stat: 'unlockedCount', target: 30 },
  { id: 'leg_04', cat: 'legend', rarity: 'epic', icon: '📙', title: 'Połowa drogi', desc: 'Odblokuj 40 osiągnięć.', stat: 'unlockedCount', target: 40 },
  { id: 'leg_05', cat: 'legend', rarity: 'epic', icon: '⭐', title: 'Pół albumu!', desc: 'Odblokuj 50 osiągnięć.', stat: 'unlockedCount', target: 50 },
  { id: 'leg_06', cat: 'legend', rarity: 'epic', icon: '🌟', title: 'Mistrz kolekcji', desc: 'Odblokuj 60 osiągnięć.', stat: 'unlockedCount', target: 60 },
  { id: 'leg_07', cat: 'legend', rarity: 'legendary', icon: '💫', title: 'Prawie wszystko', desc: 'Odblokuj 75 osiągnięć.', stat: 'unlockedCount', target: 75 },
  { id: 'leg_08', cat: 'legend', rarity: 'legendary', icon: '👑', title: 'Elita ŻABQUIZ', desc: 'Odblokuj 85 osiągnięć.', stat: 'unlockedCount', target: 85 },
  { id: 'leg_09', cat: 'legend', rarity: 'legendary', icon: '🏅', title: 'Ostatnia prosta', desc: 'Odblokuj 95 osiągnięć.', stat: 'unlockedCount', target: 95 },
  { id: 'leg_10', cat: 'legend', rarity: 'legendary', icon: '🐸', title: 'Bóg ŻABQUIZ', desc: 'Odblokuj wszystkie 99 pozostałych osiągnięć!', stat: 'unlockedCount', target: 99 },
];

const DEFAULT_STATE = {
  stats: {},
  unlocked: {},
  avatars: [],
};

function readRaw() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!parsed || typeof parsed !== 'object') return structuredClone(DEFAULT_STATE);
    return {
      stats: parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : {},
      unlocked: parsed.unlocked && typeof parsed.unlocked === 'object' ? parsed.unlocked : {},
      avatars: Array.isArray(parsed.avatars) ? parsed.avatars : [],
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function writeRaw(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* ignore quota */ }
}

export function loadAchievementState() {
  return readRaw();
}

export function getAchievementSummary() {
  const s = readRaw();
  const unlocked = Object.keys(s.unlocked).length;
  const total = ACHIEVEMENTS.length;
  return { total, unlocked, pct: total ? Math.round((unlocked / total) * 100) : 0 };
}

export function resetAchievements() {
  writeRaw(structuredClone(DEFAULT_STATE));
}

function inc(stats, key, by = 1) {
  stats[key] = (Number(stats[key]) || 0) + by;
}

function showUnlockToast(ach) {
  try {
    const existing = document.getElementById('ach-toast-stack');
    const stack = existing || (() => {
      const el = document.createElement('div');
      el.id = 'ach-toast-stack';
      el.className = 'ach-toast-stack';
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
      return el;
    })();
    const card = document.createElement('div');
    card.className = `ach-toast rarity-${ach.rarity}`;
    card.innerHTML = `<div class="ach-toast-icon">${ach.icon}</div>
      <div class="ach-toast-body">
        <div class="ach-toast-kicker">🏅 Nowe osiągnięcie!</div>
        <div class="ach-toast-title">${ach.title}</div>
      </div>`;
    stack.appendChild(card);
    setTimeout(() => card.classList.add('show'), 20);
    setTimeout(() => {
      card.classList.remove('show');
      setTimeout(() => card.remove(), 350);
    }, 3400);
    window.WT_SFX?.correct?.();
  } catch { /* ignore */ }
}

function evaluateUnlocks(state, { silent = false } = {}) {
  const newlyUnlocked = [];
  let changed = true;
  let guard = 0;

  // Iterate so meta-achievements (leg_01..leg_10 based on unlockedCount) chain unlock immediately
  while (changed && guard < 12) {
    changed = false;
    guard += 1;
    state.stats.unlockedCount = Object.keys(state.unlocked).length;
    for (const ach of ACHIEVEMENTS) {
      if (state.unlocked[ach.id]) continue;
      const val = Number(state.stats[ach.stat]) || 0;
      if (val >= ach.target) {
        state.unlocked[ach.id] = Date.now();
        newlyUnlocked.push(ach);
        changed = true;
      }
    }
  }

  state.stats.unlockedCount = Object.keys(state.unlocked).length;
  if (!silent && newlyUnlocked.length > 0) {
    newlyUnlocked.slice(0, 3).forEach((ach, idx) => {
      setTimeout(() => showUnlockToast(ach), idx * 420);
    });
  }
  return newlyUnlocked;
}

export function trackAchievementEvent(type, payload = {}) {
  const state = readRaw();
  const s = state.stats;

  if (type === 'album_visit') {
    inc(s, 'albumVisits', 1);
  } else if (type === 'avatar_pick') {
    const av = String(payload.avatar || '');
    if (av && !state.avatars.includes(av)) {
      state.avatars.push(av);
    }
    s.uniqueAvatars = state.avatars.length;
    if (av === 'char:kajtek') s.usedKajtek = 1;
    if (av === 'char:pan_krolik') s.usedPanKrolik = 1;
    if (av === 'char:janusz') s.usedJanusz = 1;
    if (av === 'char:grazyna') s.usedGrazyna = 1;
    if (av === 'char:sebek') s.usedSebek = 1;
    if (s.usedKajtek && s.usedPanKrolik) s.usedBothPets = 1;
  } else if (type === 'game_start') {
    const hr = new Date().getHours();
    if (hr >= 22 || hr < 5) inc(s, 'nightGames', 1);
    if (hr >= 5 && hr < 10) inc(s, 'morningGames', 1);
    if (payload.mode === 'quick') inc(s, 'quickGames', 1);
    if (payload.mode === 'host') inc(s, 'hostGames', 1);
    if (payload.lobbySize) s.maxLobbySize = Math.max(Number(s.maxLobbySize) || 0, Number(payload.lobbySize) || 0);
  } else if (type === 'rematch') {
    inc(s, 'rematches', 1);
  } else if (type === 'react') {
    inc(s, 'reactionsSent', 1);
  } else if (type === 'answer_result') {
    inc(s, 'totalAnswered', 1);
    if (payload.correct) {
      inc(s, 'totalCorrect', 1);
      if (payload.elapsedMs > 0 && payload.elapsedMs <= 4000) inc(s, 'fastAnswers', 1);
      if (payload.elapsedMs > 0 && payload.elapsedMs <= 2000) inc(s, 'ultraFastAnswers', 1);
      if (payload.isFinalRound) inc(s, 'finalRoundHits', 1);
    }
    if (typeof payload.streak === 'number') {
      s.bestStreak = Math.max(Number(s.bestStreak) || 0, payload.streak);
    }
    if (typeof payload.delta === 'number' && payload.delta > 0) {
      inc(s, 'totalScore', payload.delta);
    }
  } else if (type === 'game_finish') {
    inc(s, 'gamesPlayed', 1);
    const rank = Number(payload.rank) || 99;
    if (rank <= 3) inc(s, 'podiums', 1);
    if (rank === 1) inc(s, 'gamesWon', 1);
    if (typeof payload.score === 'number') {
      s.bestGameScore = Math.max(Number(s.bestGameScore) || 0, payload.score);
    }
    if (payload.perfect) inc(s, 'perfectGames', 1);
    if (payload.lobbySize) s.maxLobbySize = Math.max(Number(s.maxLobbySize) || 0, Number(payload.lobbySize) || 0);
  }

  const newly = evaluateUnlocks(state, { silent: Boolean(payload.silent) });
  writeRaw(state);
  return newly;
}
