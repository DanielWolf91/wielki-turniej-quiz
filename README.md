# Wielki Turniej — Quiz Towarzyski na Żywo

Gra quizowa i imprezowa z ekranem TV (`/host`), kontrolerem dla graczy w przeglądarce telefonu (`/join` z kodem QR) oraz trybem solo (`/solo`).

## Funkcje
- **120 pytań po polsku** w 6 paczkach tematycznych (`polska`, `swiat`, `popkultura`, `kuchnia`, `sport_tech`, `szybkie`)
- **5 typów pytań**: wybór A–D, Prawda/Fałsz, odpowiedź tekstowa (tolerancja literówek), szacowanie liczbowe, układanie kolejności
- **Koło Fortuny „WIELKI TURNIEJ”** losujące modyfikator przed rundą (`×1`, `×2`, `Szybka runda 12s`, `Koszyk Bonusowy +150`, `×1.5`, `Wielki Finał ×3`)
- **Kontroler na telefon** przez przeglądarkę (bez instalacji, kod pokoju lub QR, auto-reconnect, Wake Lock, wibracje)
- **Walidator jakości bazy pytań**: `npm run validate`

## Uruchomienie lokalne
```bash
npm install
npm start
```
Otwórz `http://localhost:8080`.

## Darmowe wdrożenie bez karty kredytowej (Render.com)
1. Połącz to repozytorium na https://render.com (plan **Free** — bez karty kredytowej).
2. Wybierz **New → Blueprint** (użyje gotowego pliku `render.yaml`) albo **Web Service**:
   - Build Command: `npm install`
   - Start Command: `node server.js`
3. Po chwili dostaniesz publiczny link HTTPS z pełną obsługą WebSocket / Socket.IO — gotowy do skanowania telefonem!
