import { selectQuestions, evaluateAnswer } from './js/quizEngine.js';
import { loadQuestionBank, GAME_MODES, findGameMode, renderMediaHtml } from './js/dataLoader.js';

const LETTERS = ['A', 'B', 'C', 'D'];
let questionBank = [];
let questions = [];
let selectedModeId = 'classic';
let activeMode = GAME_MODES[0];
let idx = 0;
let score = 0;
let correctCount = 0;
let streak = 0;
let lives = 0;
let orderPicks = [];
let soloTimerId = null;

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function getSeenIds() {
  try { return JSON.parse(localStorage.getItem('wt_seen_ids') || '[]'); } catch { return []; }
}

function markSeen(id) {
  const list = getSeenIds().filter((x) => x !== id);
  list.push(id);
  localStorage.setItem('wt_seen_ids', JSON.stringify(list.slice(-800)));
}

function clearSoloTimer() {
  if (soloTimerId) {
    clearInterval(soloTimerId);
    soloTimerId = null;
  }
}

function show(id) {
  ['solo-setup', 'solo-game', 'solo-done'].forEach((k) => {
    document.getElementById(k).classList.toggle('hidden', k !== id);
  });
}

function updateLivesBadge() {
  const badge = document.getElementById('s-lives-badge');
  if (activeMode.survivalLives > 0) {
    badge.classList.remove('hidden');
    badge.textContent = lives > 0 ? '❤️'.repeat(lives) : '💔 0 żyć';
  } else {
    badge.classList.add('hidden');
  }
}

function startSolo(daily = false) {
  window.WT_SFX.ensure();
  clearSoloTimer();
  activeMode = daily ? GAME_MODES[0] : findGameMode(selectedModeId);

  const categories = Array.from(document.querySelectorAll('#s-cats .chip.active')).map((c) => c.dataset.cat);
  const count = daily ? 10 : Number(document.getElementById('s-count').value);
  const difficulty = daily ? 'all' : (activeMode.difficultyOverride || document.getElementById('s-diff').value);

  const seenMap = {};
  if (!daily) {
    const now = Date.now();
    for (const id of getSeenIds()) seenMap[id] = now;
  }

  let pool = questionBank;
  if (activeMode.onlyMedia) {
    pool = questionBank.filter((q) => Boolean(q.media));
  }

  const seed = daily ? new Date().toISOString().slice(0, 10) : null;
  const result = selectQuestions(pool, {
    count,
    categories: activeMode.onlyMedia ? null : (categories.length ? categories : null),
    types: activeMode.allowedTypes || null,
    difficulty,
    seenMap,
    seed,
    progressiveDifficulty: !activeMode.difficultyOverride,
  });

  questions = result.questions || [];
  idx = 0;
  score = 0;
  correctCount = 0;
  streak = 0;
  lives = activeMode.survivalLives || 0;
  document.getElementById('solo-score-hdr').classList.remove('hidden');
  document.getElementById('solo-score-hdr').textContent = '0 pkt';
  updateLivesBadge();

  const muteBtn = document.getElementById('btn-solo-mute');
  if (muteBtn && !muteBtn._bound) {
    muteBtn._bound = true;
    const syncMute = () => { muteBtn.textContent = window.WT_SFX.muted ? '🔇' : '🔊'; };
    syncMute();
    muteBtn.addEventListener('click', () => {
      window.WT_SFX.toggleMute();
      syncMute();
    });
  }

  show('solo-game');
  renderQuestion();
}

function finishQuestion(isCorrect, q, timedOut = false) {
  clearSoloTimer();
  markSeen(q.id);
  const fb = document.getElementById('s-feedback');
  fb.classList.remove('hidden');
  if (isCorrect) {
    correctCount += 1;
    streak += 1;
    const modeBonus = activeMode.id === 'blitz' ? 60 : activeMode.id === 'expert' ? 80 : 0;
    const pts = (q.difficulty * 50 + 50 + modeBonus) + Math.min(100, (streak - 1) * 25);
    score += pts;
    if (streak >= 2) window.WT_SFX.streak(streak);
    else window.WT_SFX.correct();
    fb.innerHTML = `<strong>✅ Brawo! +${pts} pkt${streak >= 2 ? ` (🔥 seria ${streak})` : ''}</strong><div style="margin-top:6px;">${escapeHtml(q.explanation || '')}</div>`;
  } else {
    streak = 0;
    if (activeMode.survivalLives > 0 && lives > 0) {
      lives -= 1;
      updateLivesBadge();
    }
    if (timedOut) window.WT_SFX.timeUp();
    else window.WT_SFX.wrong();
    let ansText = '';
    if (q.type === 'mcq') ansText = q.options[q.answer];
    else if (q.type === 'true_false') ansText = q.answer ? 'Prawda' : 'Fałsz';
    else if (q.type === 'open_text') ansText = (q.acceptedAnswers || [])[0] || '';
    else if (q.type === 'numeric') ansText = `${q.answer} ${q.unit || ''}`;
    else if (q.type === 'order') ansText = (q.correctOrder || []).join(' → ');
    const prefix = timedOut ? '⏰ Czas minął!' : '❌ Poprawna odpowiedź:';
    fb.innerHTML = `<strong>${prefix} ${escapeHtml(ansText)}</strong><div style="margin-top:6px;">${escapeHtml(q.explanation || '')}</div>`;
  }
  document.getElementById('solo-score-hdr').textContent = `${score} pkt`;
  const nextBtn = document.getElementById('btn-s-next');
  nextBtn.classList.remove('hidden');
  if (activeMode.survivalLives > 0 && lives <= 0) {
    nextBtn.textContent = '💔 Koniec żyć — zobacz wynik';
  } else {
    nextBtn.textContent = idx + 1 >= questions.length ? '🏆 Zobacz wynik' : '➡ Dalej';
  }
}

function showFinal() {
  clearSoloTimer();
  show('solo-done');
  window.WT_SFX.fanfare();
  document.getElementById('s-final-score').textContent = `${score} pkt`;
  const answered = activeMode.survivalLives > 0 && lives <= 0 ? idx + 1 : questions.length;
  document.getElementById('s-final-stats').textContent =
    `Tryb: ${activeMode.icon} ${activeMode.name} • Poprawnych: ${correctCount} / ${answered}`;
}

function renderQuestion() {
  clearSoloTimer();
  const q = questions[idx];
  if (!q) {
    showFinal();
    return;
  }
  window.WT_SFX.questionStart();

  document.getElementById('s-cat-badge').textContent = `${q.packIcon || '❓'} ${q.packName || q.category}`;
  document.getElementById('s-progress').textContent = `${idx + 1} / ${questions.length}`;
  document.getElementById('s-prompt').textContent = q.prompt;
  document.getElementById('s-media').innerHTML = renderMediaHtml(q.media);
  document.getElementById('s-feedback').classList.add('hidden');
  document.getElementById('btn-s-next').classList.add('hidden');
  updateLivesBadge();

  const area = document.getElementById('s-area');
  let locked = false;

  const limitSec = activeMode.timeLimitOverride || 0;
  const timerBadge = document.getElementById('s-timer-badge');
  const timerTrack = document.getElementById('s-timer-track');
  const timerBar = document.getElementById('s-timer-bar');
  if (limitSec > 0) {
    const endsAt = Date.now() + limitSec * 1000;
    let lastTickSec = null;
    timerBadge.classList.remove('hidden');
    timerTrack.classList.remove('hidden');
    timerBar.style.width = '100%';
    timerBar.classList.remove('urgent');
    soloTimerId = setInterval(() => {
      const remMs = Math.max(0, endsAt - Date.now());
      const remSec = Math.ceil(remMs / 1000);
      timerBadge.textContent = `${remSec}s`;
      timerBar.style.width = `${Math.max(0, Math.min(100, (remMs / (limitSec * 1000)) * 100))}%`;
      timerBar.classList.toggle('urgent', remSec <= 3);
      if (remSec <= 3 && remSec > 0 && remSec !== lastTickSec) {
        lastTickSec = remSec;
        window.WT_SFX.tick();
      }
      if (remMs <= 0 && !locked) {
        locked = true;
        area.querySelectorAll('button, input').forEach((el) => { el.disabled = true; });
        finishQuestion(false, q, true);
      }
    }, 100);
  } else {
    timerBadge.classList.add('hidden');
    timerTrack.classList.add('hidden');
  }

  if (q.type === 'mcq') {
    area.innerHTML = `<div class="options-grid">${q.options.map((o, i) =>
      `<button type="button" class="option-tile opt-${i}" data-i="${i}"><span class="option-letter">${LETTERS[i]}</span><span>${escapeHtml(o)}</span></button>`
    ).join('')}</div>`;
    area.querySelectorAll('[data-i]').forEach((b) => {
      b.addEventListener('click', () => {
        if (locked) return;
        locked = true;
        const pick = Number(b.dataset.i);
        area.querySelectorAll('[data-i]').forEach((x) => {
          const xi = Number(x.dataset.i);
          if (xi === q.answer) x.classList.add('correct');
          else if (xi === pick) x.classList.add('wrong');
          else x.classList.add('dimmed');
          x.disabled = true;
        });
        finishQuestion(pick === q.answer, q);
      });
    });
  } else if (q.type === 'true_false') {
    area.innerHTML = `<div class="options-grid">
      <button type="button" class="option-tile opt-3" id="s-tf-t"><span class="option-letter">P</span><span>Prawda</span></button>
      <button type="button" class="option-tile opt-1" id="s-tf-f"><span class="option-letter">F</span><span>Fałsz</span></button>
    </div>`;
    const handle = (val) => {
      if (locked) return;
      locked = true;
      document.getElementById('s-tf-t').classList.add(q.answer === true ? 'correct' : 'dimmed');
      document.getElementById('s-tf-f').classList.add(q.answer === false ? 'correct' : 'dimmed');
      finishQuestion(val === q.answer, q);
    };
    document.getElementById('s-tf-t').addEventListener('click', () => handle(true));
    document.getElementById('s-tf-f').addEventListener('click', () => handle(false));
  } else if (q.type === 'numeric' || q.type === 'open_text') {
    area.innerHTML = `<form id="s-form" style="display:flex;flex-direction:column;gap:12px;">
      <input id="s-in" class="input" ${q.type === 'numeric' ? 'inputmode="decimal" placeholder="Wpisz liczbę…"' : 'placeholder="Wpisz odpowiedź…"'} required />
      <button type="submit" class="btn btn-primary">Sprawdź</button>
    </form>`;
    document.getElementById('s-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (locked) return;
      locked = true;
      const val = document.getElementById('s-in').value.trim();
      const res = evaluateAnswer(q, val);
      finishQuestion(res.isCorrect, q);
    });
  } else if (q.type === 'order') {
    orderPicks = [];
    const renderOrd = () => {
      area.innerHTML = q.options.map((opt) => {
        const pi = orderPicks.indexOf(opt);
        return `<button type="button" class="order-item ${pi >= 0 ? 'picked' : ''}" data-opt="${escapeHtml(opt)}"><span class="order-num">${pi >= 0 ? pi + 1 : '•'}</span><span>${escapeHtml(opt)}</span></button>`;
      }).join('') + `<button type="button" class="btn btn-primary" style="width:100%;" id="s-ord-ok" ${orderPicks.length !== q.options.length ? 'disabled' : ''}>Sprawdź kolejność</button>`;
      area.querySelectorAll('[data-opt]').forEach((b) => {
        b.addEventListener('click', () => {
          if (locked) return;
          const v = b.dataset.opt;
          orderPicks = orderPicks.includes(v) ? orderPicks.filter((x) => x !== v) : [...orderPicks, v];
          renderOrd();
        });
      });
      document.getElementById('s-ord-ok').addEventListener('click', () => {
        if (locked) return;
        locked = true;
        const ok = (q.correctOrder || []).every((x, i) => x === orderPicks[i]);
        finishQuestion(ok, q);
      });
    };
    renderOrd();
  }
}

// Render 5 game mode cards
const modesEl = document.getElementById('s-modes');
modesEl.innerHTML = GAME_MODES.map((m, i) => `
  <button type="button" class="mode-card ${i === 0 ? 'active' : ''}" data-mode="${m.id}">
    <div class="mode-card-title">${m.icon} ${m.name}</div>
    <div class="mode-card-desc">${m.desc}</div>
  </button>
`).join('');
modesEl.querySelectorAll('.mode-card').forEach((card) => {
  card.addEventListener('click', () => {
    const m = findGameMode(card.dataset.mode);
    if (m.href) {
      location.href = m.href;
      return;
    }
    modesEl.querySelectorAll('.mode-card').forEach((c) => c.classList.remove('active'));
    card.classList.add('active');
    selectedModeId = card.dataset.mode;
  });
});

loadQuestionBank().then((bank) => {
  questionBank = bank.questions;
  const cats = document.getElementById('s-cats');
  cats.innerHTML = bank.packs.map((p) =>
    `<button type="button" class="chip" data-cat="${escapeHtml(p.id)}">${escapeHtml(p.icon)} ${escapeHtml(p.name)} (${p.count})</button>`
  ).join('');
  cats.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => c.classList.toggle('active')));
}).catch(() => {});

document.getElementById('btn-solo-start').addEventListener('click', () => startSolo(false));
document.getElementById('btn-solo-daily').addEventListener('click', () => startSolo(true));
document.getElementById('btn-s-next').addEventListener('click', () => {
  if (activeMode.survivalLives > 0 && lives <= 0) {
    showFinal();
    return;
  }
  idx += 1;
  renderQuestion();
});
document.getElementById('btn-s-replay').addEventListener('click', () => show('solo-setup'));
