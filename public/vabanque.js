import { prepareQuestionForRound, shuffleArray, evaluateOpenAnswer, getExpectedAnswerText } from './js/quizEngine.js';
import { loadQuestionBank, CHARACTER_AVATARS, renderAvatarHtml, renderMediaHtml } from './js/dataLoader.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const BASE_VALUES = [200, 400, 600, 800, 1000];

let bank = { packs: [], questions: [] };
let players = [];
let selectedAvatarId = CHARACTER_AVATARS[0].id;
let answerMode = 'open'; // 'open' (classic TVP2) | 'mcq'
let totalRounds = 1;
let currentRound = 1;
let boardCats = []; // 6 pack objects
let boardCells = []; // [catIdx][rowIdx] = { value, question, used, isPremia }
let selectorIdx = 0; // player index choosing next clue
let activeCell = null;
let currentStake = 0;
let isFinaleQuestion = false;
let finaleQuestion = null;
let finaleWagers = [];
let finaleQueue = [];
let timerId = null;
let aiTimeout = null;

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function fmtMoney(n) {
  return `${Math.round(n)} zł`;
}

function clearTimers() {
  if (timerId) { clearInterval(timerId); timerId = null; }
  if (aiTimeout) { clearTimeout(aiTimeout); aiTimeout = null; }
}

function showSection(id) {
  ['vb-setup', 'vb-arena', 'vb-winner'].forEach((k) => {
    document.getElementById(k).classList.toggle('hidden', k !== id);
  });
}

function showArenaPanel(id) {
  ['vb-board-panel', 'vb-premia-panel', 'vb-clue-panel', 'vb-finale-wager-panel'].forEach((k) => {
    document.getElementById(k).classList.toggle('hidden', k !== id);
  });
}

function updateMuteLabel() {
  document.getElementById('vb-mute').textContent = window.WT_SFX.muted ? '🔇 Wyciszono' : '🔊 Dźwięk';
}
updateMuteLabel();
document.getElementById('vb-mute').addEventListener('click', () => {
  window.WT_SFX.toggleMute();
  updateMuteLabel();
});

// Setup avatar picker
const picker = document.getElementById('vb-avatar-picker');
picker.innerHTML = CHARACTER_AVATARS.map((ch, idx) => `
  <button type="button" class="char-avatar-btn ${idx === 0 ? 'active' : ''}" data-av="${ch.id}" style="--char-color:${ch.color}">
    <img src="${ch.img}" alt="${ch.name}" />
    <span>${ch.name}</span>
  </button>
`).join('');
picker.querySelectorAll('.char-avatar-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    picker.querySelectorAll('.char-avatar-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedAvatarId = btn.dataset.av;
  });
});

function buildPlayers() {
  const humanCount = Number(document.getElementById('vb-humans').value) || 1;
  const p1Name = document.getElementById('vb-name').value.trim() || 'Gracz 1';
  const others = CHARACTER_AVATARS.filter((c) => c.id !== selectedAvatarId);

  players = [
    { name: p1Name, avatar: selectedAvatarId, isHuman: true, money: 0 },
  ];
  for (let i = 1; i < 3; i += 1) {
    const isHuman = i < humanCount;
    const ch = others[(i - 1) % others.length];
    players.push({
      name: isHuman ? `Gracz ${i + 1}` : ch.name,
      avatar: ch.id,
      isHuman,
      money: 0,
    });
  }
}

function buildBoard(roundNum) {
  const mult = roundNum === 2 ? 2 : 1;
  const allowed = answerMode === 'open' ? ['mcq', 'true_false', 'open_text', 'numeric'] : ['mcq', 'true_false'];
  const shuffledPacks = shuffleArray(bank.packs.filter((p) =>
    bank.questions.some((q) => q.category === p.id && allowed.includes(q.type))
  ));
  boardCats = shuffledPacks.slice(0, 6);
  const usedIds = new Set();

  boardCells = boardCats.map((cat) => {
    const catQs = shuffleArray(
      bank.questions.filter((q) => q.category === cat.id && allowed.includes(q.type))
    );
    // Pick 5 questions spread across difficulty
    const sorted = catQs.sort((a, b) => (a.difficulty || 2) - (b.difficulty || 2));
    const chosen = [];
    for (let row = 0; row < 5; row += 1) {
      const targetIdx = Math.min(sorted.length - 1, Math.floor((row / 4) * Math.max(0, sorted.length - 1)));
      let pick = sorted[targetIdx];
      if (!pick || usedIds.has(pick.id)) {
        pick = sorted.find((q) => !usedIds.has(q.id)) || sorted[0];
      }
      if (pick) usedIds.add(pick.id);
      chosen.push({
        catName: cat.name,
        catIcon: cat.icon,
        value: BASE_VALUES[row] * mult,
        question: prepareQuestionForRound(pick),
        used: false,
        isPremia: false,
      });
    }
    return chosen;
  });

  // Hide Premia! (Daily Double): 1 in Round I, 2 in Round II
  const premiaCount = roundNum === 2 ? 2 : 1;
  let placed = 0;
  while (placed < premiaCount) {
    const c = Math.floor(Math.random() * boardCells.length);
    const r = 1 + Math.floor(Math.random() * 4);
    if (!boardCells[c][r].isPremia) {
      boardCells[c][r].isPremia = true;
      placed += 1;
    }
  }
}

function countRemainingCells() {
  let left = 0;
  for (const col of boardCells) {
    for (const cell of col) if (!cell.used) left += 1;
  }
  return left;
}

function renderPodiums(highlightIdx = selectorIdx) {
  const el = document.getElementById('vb-podiums');
  el.innerHTML = players.map((p, idx) => `
    <div class="vb-podium ${idx === highlightIdx ? 'active' : ''}">
      <div>${renderAvatarHtml(p.avatar, 54)}</div>
      <div class="player-name" style="margin-top:4px;font-size:0.95rem;">${escapeHtml(p.name)} ${p.isHuman ? '' : '<span class="muted" style="font-size:0.74rem;">(AI)</span>'}</div>
      <div class="vb-money ${p.money < 0 ? 'neg' : ''}">${fmtMoney(p.money)}</div>
    </div>
  `).join('');
}

function renderBoard() {
  const left = countRemainingCells();
  document.getElementById('vb-round-badge').classList.remove('hidden');
  document.getElementById('vb-left-badge').classList.remove('hidden');
  document.getElementById('vb-round-badge').textContent = `Runda ${currentRound}/${totalRounds}`;
  document.getElementById('vb-left-badge').textContent = `${left} pól`;
  document.getElementById('vb-turn-badge').textContent = `Wybiera: ${players[selectorIdx].name}`;
  renderPodiums(selectorIdx);

  const boardEl = document.getElementById('vb-board');
  let html = boardCats.map((c) => `
    <div class="vb-cat-head">
      <span style="font-size:1.3rem;">${escapeHtml(c.icon)}</span>
      <span>${escapeHtml(c.name)}</span>
    </div>
  `).join('');

  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < boardCats.length; c += 1) {
      const cell = boardCells[c][r];
      if (cell.used) {
        html += `<button type="button" class="vb-tile used" disabled>—</button>`;
      } else {
        html += `<button type="button" class="vb-tile" data-c="${c}" data-r="${r}">${cell.value} zł</button>`;
      }
    }
  }
  boardEl.innerHTML = html;

  const pickerPlayer = players[selectorIdx];
  if (pickerPlayer.isHuman) {
    boardEl.querySelectorAll('.vb-tile:not(.used)').forEach((btn) => {
      btn.addEventListener('click', () => {
        openCell(Number(btn.dataset.c), Number(btn.dataset.r));
      });
    });
  } else {
    // AI picks an available cell smoothly
    boardEl.querySelectorAll('.vb-tile').forEach((b) => { b.disabled = true; });
    aiTimeout = setTimeout(() => {
      const avail = [];
      for (let c = 0; c < boardCats.length; c += 1) {
        for (let r = 0; r < 5; r += 1) {
          if (!boardCells[c][r].used) avail.push([c, r]);
        }
      }
      if (avail.length) {
        const [rc, rr] = avail[Math.floor(Math.random() * avail.length)];
        openCell(rc, rr);
      } else {
        advanceAfterBoard();
      }
    }, 950);
  }
}

function openCell(c, r) {
  clearTimers();
  const cell = boardCells[c][r];
  if (!cell || cell.used) return;
  cell.used = true;
  activeCell = cell;
  isFinaleQuestion = false;
  currentStake = cell.value;

  if (cell.isPremia) {
    window.WT_SFX.fanfare();
    const p = players[selectorIdx];
    const maxBet = Math.max(currentRound === 2 ? 2000 : 1000, p.money);
    if (!p.isHuman) {
      currentStake = Math.min(maxBet, Math.max(200, Math.round(maxBet * 0.5 / 100) * 100));
      showClue(cell, true);
      return;
    }
    showArenaPanel('vb-premia-panel');
    document.getElementById('vb-premia-cat').textContent = `${cell.catIcon} ${cell.catName}`;
    document.getElementById('vb-premia-desc').textContent =
      `${p.name}, trafiłeś na Premię! Możesz postawić od 100 zł do ${fmtMoney(maxBet)}.`;
    const input = document.getElementById('vb-premia-wager');
    input.max = String(maxBet);
    input.value = String(Math.min(maxBet, cell.value));

    document.querySelectorAll('[data-vw]').forEach((b) => {
      b.onclick = () => { input.value = String(Math.min(maxBet, Number(b.dataset.vw))); };
    });
    document.getElementById('vb-premia-allin').onclick = () => { input.value = String(maxBet); };
    document.getElementById('vb-premia-confirm').onclick = () => {
      const val = Number(input.value);
      currentStake = Number.isFinite(val) ? Math.max(100, Math.min(maxBet, Math.round(val))) : cell.value;
      showClue(cell, true);
    };
    return;
  }

  showClue(cell, false);
}

function showClue(cell, isPremia) {
  clearTimers();
  showArenaPanel('vb-clue-panel');
  const q = cell.question;
  const p = players[selectorIdx];
  renderPodiums(selectorIdx);

  document.getElementById('vb-clue-cat').textContent = `${cell.catIcon} ${cell.catName}`;
  document.getElementById('vb-clue-val').textContent = fmtMoney(currentStake);
  document.getElementById('vb-clue-premia').classList.toggle('hidden', !isPremia);
  document.getElementById('vb-prompt').textContent = q.prompt;
  document.getElementById('vb-media').innerHTML = renderMediaHtml(q.media);
  document.getElementById('vb-feedback').classList.add('hidden');
  document.getElementById('vb-btn-back-board').classList.add('hidden');
  document.getElementById('vb-btn-pass').classList.toggle('hidden', !p.isHuman || isFinaleQuestion);

  const area = document.getElementById('vb-options');
  let locked = false;
  const useOpenUi = answerMode === 'open' && q.type !== 'true_false';

  if (useOpenUi) {
    area.innerHTML = p.isHuman
      ? `<form id="vb-open-form" style="display:flex;flex-direction:column;gap:12px;">
          <input id="vb-open-input" class="input" ${q.type === 'numeric' ? 'inputmode="decimal" placeholder="Wpisz liczbę…"' : 'placeholder="Wpisz odpowiedź (lub powiedz na głos i odkryj poniżej)…"'} autocomplete="off" />
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-gold" style="flex:1;min-width:160px;">Sprawdź odpowiedź</button>
            <button type="button" class="btn btn-secondary" id="vb-btn-oral" style="flex:1;min-width:180px;">👁 Pokaż odpowiedź (ustnie)</button>
          </div>
        </form>
        <div id="vb-oral-judge" class="hidden" style="margin-top:12px;padding:14px;border-radius:14px;background:rgba(255,255,255,0.08);text-align:center;">
          <div class="muted" style="font-size:0.86rem;margin-bottom:4px;">Poprawna odpowiedź:</div>
          <div style="font-size:1.35rem;font-weight:900;color:#fde047;margin-bottom:12px;">${escapeHtml(getExpectedAnswerText(q))}</div>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="vb-judge-ok">✅ Zaliczone (+${fmtMoney(currentStake)})</button>
            <button type="button" class="btn btn-danger" id="vb-judge-bad">❌ Błąd (-${fmtMoney(currentStake)})</button>
          </div>
        </div>`
      : `<div class="muted" style="padding:14px;text-align:center;font-weight:700;">🎙️ Pytanie otwarte — ${escapeHtml(p.name)} (AI) odpowiada…</div>`;
  } else if (q.type === 'mcq') {
    area.innerHTML = `<div class="options-grid">${q.options.map((opt, idx) =>
      `<button type="button" class="option-tile opt-${idx}" data-i="${idx}" ${!p.isHuman ? 'disabled' : ''}>
        <span class="option-letter">${LETTERS[idx]}</span><span>${escapeHtml(opt)}</span>
      </button>`
    ).join('')}</div>`;
  } else {
    area.innerHTML = `<div class="options-grid">
      <button type="button" class="option-tile opt-3" data-tf="true" ${!p.isHuman ? 'disabled' : ''}><span class="option-letter">P</span><span>Prawda</span></button>
      <button type="button" class="option-tile opt-1" data-tf="false" ${!p.isHuman ? 'disabled' : ''}><span class="option-letter">F</span><span>Fałsz</span></button>
    </div>`;
  }

  const finishClue = (outcome, canOverride = false) => {
    // outcome: 'correct' | 'wrong' | 'pass'
    if (locked) return;
    locked = true;
    clearTimers();
    const fb = document.getElementById('vb-feedback');
    fb.classList.remove('hidden');
    document.getElementById('vb-btn-pass').classList.add('hidden');

    if (!useOpenUi) {
      if (q.type === 'mcq') {
        area.querySelectorAll('[data-i]').forEach((x) => {
          const xi = Number(x.dataset.i);
          if (xi === q.answer) x.classList.add('correct');
          x.disabled = true;
        });
      } else {
        area.querySelectorAll('[data-tf]').forEach((x) => {
          if ((x.dataset.tf === 'true') === q.answer) x.classList.add('correct');
          x.disabled = true;
        });
      }
    }

    const ansText = getExpectedAnswerText(q);
    let currentOutcome = outcome;
    if (outcome === 'correct') {
      p.money += currentStake;
      window.WT_SFX.correct();
      fb.innerHTML = `<strong>✅ ${escapeHtml(p.name)} odpowiada dobrze! +${fmtMoney(currentStake)}</strong>
        <div style="margin-top:5px;">Odpowiedź: <strong>${escapeHtml(ansText)}</strong>. ${escapeHtml(q.explanation || '')}</div>`;
    } else if (outcome === 'pass') {
      fb.innerHTML = `<strong>⏭ ${escapeHtml(p.name)} pasuje (0 zł).</strong>
        <div style="margin-top:5px;">Poprawna odpowiedź: <strong>${escapeHtml(ansText)}</strong>. ${escapeHtml(q.explanation || '')}</div>`;
    } else {
      p.money -= currentStake;
      window.WT_SFX.wrong();
      const ovHtml = canOverride
        ? `<div style="margin-top:10px;"><button type="button" class="btn btn-primary btn-sm" id="vb-btn-override">✅ Jednak zalicz (uznaj odpowiedź)</button></div>`
        : '';
      fb.innerHTML = `<strong>❌ Błąd! ${escapeHtml(p.name)} traci ${fmtMoney(currentStake)}.</strong>
        <div style="margin-top:5px;">Poprawna odpowiedź: <strong>${escapeHtml(ansText)}</strong>. ${escapeHtml(q.explanation || '')}</div>${ovHtml}`;
    }

    const ovBtn = document.getElementById('vb-btn-override');
    if (ovBtn) {
      ovBtn.addEventListener('click', () => {
        p.money += currentStake * 2;
        currentOutcome = 'correct';
        window.WT_SFX.correct();
        fb.innerHTML = `<strong>✅ ${escapeHtml(p.name)} — odpowiedź uznana! +${fmtMoney(currentStake)}</strong>
          <div style="margin-top:5px;">${escapeHtml(q.explanation || '')}</div>`;
        renderPodiums(selectorIdx);
      });
    }

    renderPodiums(selectorIdx);
    const backBtn = document.getElementById('vb-btn-back-board');
    backBtn.classList.remove('hidden');
    backBtn.textContent = isFinaleQuestion ? '➡ Następny finalista / Wyniki' : '➡ Wróć na tablicę';
    backBtn.onclick = () => {
      if (isFinaleQuestion) {
        nextFinalePlayer();
      } else {
        if (currentOutcome !== 'correct') {
          selectorIdx = (selectorIdx + 1) % players.length;
        }
        if (countRemainingCells() === 0) {
          advanceAfterBoard();
        } else {
          showArenaPanel('vb-board-panel');
          renderBoard();
        }
      }
    };
  };

  document.getElementById('vb-btn-pass').onclick = () => finishClue('pass', false);

  if (p.isHuman) {
    const limit = useOpenUi ? 22 : 15;
    const endsAt = Date.now() + limit * 1000;
    const tEl = document.getElementById('vb-timer-text');
    const barEl = document.getElementById('vb-timer-bar');
    barEl.style.width = '100%';
    barEl.classList.remove('urgent');

    timerId = setInterval(() => {
      const remMs = Math.max(0, endsAt - Date.now());
      const remSec = Math.ceil(remMs / 1000);
      tEl.textContent = `${remSec}s`;
      barEl.style.width = `${Math.max(0, Math.min(100, (remMs / (limit * 1000)) * 100))}%`;
      barEl.classList.toggle('urgent', remSec <= 4);
      if (remMs <= 0) finishClue('wrong', false);
    }, 100);

    if (useOpenUi) {
      const inputEl = document.getElementById('vb-open-input');
      inputEl?.focus();
      document.getElementById('vb-open-form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (locked) return;
        const val = inputEl.value.trim();
        if (!val) return;
        const res = evaluateOpenAnswer(q, val);
        area.querySelectorAll('button, input').forEach((el) => { el.disabled = true; });
        finishClue(res.isCorrect ? 'correct' : 'wrong', !res.isCorrect);
      });
      document.getElementById('vb-btn-oral').addEventListener('click', () => {
        clearTimers();
        document.getElementById('vb-open-form').classList.add('hidden');
        document.getElementById('vb-oral-judge').classList.remove('hidden');
        tEl.textContent = 'Ocena';
      });
      document.getElementById('vb-judge-ok').addEventListener('click', () => {
        document.getElementById('vb-oral-judge').classList.add('hidden');
        finishClue('correct', false);
      });
      document.getElementById('vb-judge-bad').addEventListener('click', () => {
        document.getElementById('vb-oral-judge').classList.add('hidden');
        finishClue('wrong', false);
      });
    } else {
      area.querySelectorAll('[data-i]').forEach((b) => {
        b.addEventListener('click', () => {
          const pick = Number(b.dataset.i);
          if (pick !== q.answer) b.classList.add('wrong');
          finishClue(pick === q.answer ? 'correct' : 'wrong', false);
        });
      });
      area.querySelectorAll('[data-tf]').forEach((b) => {
        b.addEventListener('click', () => {
          const pick = b.dataset.tf === 'true';
          finishClue(pick === q.answer ? 'correct' : 'wrong', false);
        });
      });
    }
  } else {
    document.getElementById('vb-timer-text').textContent = 'AI myśli…';
    document.getElementById('vb-timer-bar').style.width = '50%';
    document.getElementById('vb-timer-bar').classList.remove('urgent');
    aiTimeout = setTimeout(() => {
      const r = Math.random();
      finishClue(r < 0.62 ? 'correct' : (r < 0.8 ? 'wrong' : 'pass'), false);
    }, 1300);
  }
}

function advanceAfterBoard() {
  if (currentRound < totalRounds) {
    currentRound += 1;
    buildBoard(currentRound);
    // Player with lowest money starts Round II (classic Jeopardy/Va Banque rule!)
    let minIdx = 0;
    for (let i = 1; i < players.length; i += 1) {
      if (players[i].money < players[minIdx].money) minIdx = i;
    }
    selectorIdx = minIdx;
    showArenaPanel('vb-board-panel');
    renderBoard();
    return;
  }
  startFinaleSetup();
}

function startFinaleSetup() {
  clearTimers();
  const eligible = players.map((p, idx) => ({ p, idx })).filter((x) => x.p.money > 0);
  if (eligible.length === 0) {
    return finishGame();
  }
  const cat = shuffleArray(bank.packs)[0];
  const pool = bank.questions.filter((q) => q.category === cat.id && (q.type === 'mcq' || q.type === 'true_false'));
  finaleQuestion = prepareQuestionForRound(shuffleArray(pool)[0] || bank.questions[0]);

  showArenaPanel('vb-finale-wager-panel');
  document.getElementById('vb-round-badge').textContent = '👑 Finał Va Banque';
  document.getElementById('vb-left-badge').textContent = 'Ostatnie pytanie';
  document.getElementById('vb-fin-cat').textContent = `${cat.icon} ${cat.name}`;
  renderPodiums(-1);

  const wEl = document.getElementById('vb-fin-wagers');
  wEl.innerHTML = eligible.map(({ p, idx }) => {
    if (!p.isHuman) {
      const aiWager = Math.round((p.money * (0.4 + Math.random() * 0.45)) / 50) * 50;
      return `<div class="leader-row">
        <div>${renderAvatarHtml(p.avatar, 40)}</div>
        <div style="flex:1;"><strong>${escapeHtml(p.name)}</strong> <span class="muted">(AI — tajna stawka)</span></div>
        <input type="hidden" data-fw="${idx}" value="${Math.min(p.money, Math.max(0, aiWager))}" />
        <span class="badge badge-gold">🔒 Gotowa</span>
      </div>`;
    }
    return `<div class="leader-row" style="flex-wrap:wrap;">
      <div>${renderAvatarHtml(p.avatar, 40)}</div>
      <div style="flex:1;"><strong>${escapeHtml(p.name)}</strong><div class="muted" style="font-size:0.82rem;">Maksymalnie: ${fmtMoney(p.money)}</div></div>
      <input type="number" class="input" style="max-width:160px;" data-fw="${idx}" min="0" max="${p.money}" value="${Math.round(p.money * 0.5)}" />
    </div>`;
  }).join('');

  document.getElementById('vb-btn-start-finale-q').onclick = () => {
    finaleWagers = {};
    finaleQueue = eligible.map((x) => x.idx);
    wEl.querySelectorAll('[data-fw]').forEach((inp) => {
      const pIdx = Number(inp.dataset.fw);
      const maxM = players[pIdx].money;
      const val = Number(inp.value);
      finaleWagers[pIdx] = Number.isFinite(val) ? Math.max(0, Math.min(maxM, Math.round(val))) : 0;
    });
    nextFinalePlayer();
  };
}

function nextFinalePlayer() {
  if (!finaleQueue.length) {
    return finishGame();
  }
  const nextIdx = finaleQueue.shift();
  selectorIdx = nextIdx;
  isFinaleQuestion = true;
  currentStake = finaleWagers[nextIdx] || 0;
  showClue({
    catIcon: '👑',
    catName: 'FINAŁ VA BANQUE',
    value: currentStake,
    question: finaleQuestion,
  }, false);
}

function finishGame() {
  clearTimers();
  window.WT_SFX.fanfare();
  const ranked = players.slice().sort((a, b) => b.money - a.money);
  const win = ranked[0];
  showSection('vb-winner');
  document.getElementById('vb-win-avatar').innerHTML = renderAvatarHtml(win.avatar, 96);
  document.getElementById('vb-win-name').textContent = win.name;
  document.getElementById('vb-win-score').textContent = fmtMoney(win.money);
  document.getElementById('vb-final-table').innerHTML = ranked.map((p, idx) => `
    <div class="leader-row rank-${idx + 1}">
      <div class="leader-rank">${idx + 1}</div>
      <div>${renderAvatarHtml(p.avatar, 40)}</div>
      <div style="flex:1;font-weight:900;">${escapeHtml(p.name)}</div>
      <div class="vb-money ${p.money < 0 ? 'neg' : ''}" style="font-size:1rem;margin-top:0;">${fmtMoney(p.money)}</div>
    </div>
  `).join('');
}

document.getElementById('vb-btn-start').addEventListener('click', () => {
  window.WT_SFX.ensure();
  if (!bank.questions.length) return;
  answerMode = document.getElementById('vb-ans-mode').value || 'open';
  totalRounds = Number(document.getElementById('vb-length').value) || 1;
  currentRound = 1;
  selectorIdx = 0;
  buildPlayers();
  buildBoard(1);
  showSection('vb-arena');
  showArenaPanel('vb-board-panel');
  renderBoard();
});

document.getElementById('vb-btn-to-finale').addEventListener('click', () => {
  startFinaleSetup();
});

document.getElementById('vb-btn-replay').addEventListener('click', () => {
  clearTimers();
  showSection('vb-setup');
});

loadQuestionBank().then((data) => {
  bank = data;
}).catch(() => {});
