import {
  WHEEL_SEGMENTS,
  generateRoomCode,
  selectQuestions,
  sanitizeQuestionForClient,
  evaluateAnswer,
  calculateScore,
} from './js/quizEngine.js';
import {
  loadQuestionBank,
  AVATARS,
  CHARACTER_AVATARS,
  GAME_MODES,
  findGameMode,
  isValidAvatar,
  getAvatarColor,
  renderAvatarHtml,
  renderMediaHtml,
  renderAwardsHtml,
} from './js/dataLoader.js';
import { createPeerOptions } from './js/peerConfig.js';
import { createHostRelay } from './js/roomTransport.js';
import { trackAchievementEvent } from './js/achievements.js';
import {
  recordTournamentResults,
  renderHallOfFameHtml,
  buildResultsText,
  exportResultsPng,
  clearHallOfFame,
} from './js/hallOfFame.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const HOST_ID = 'quick_host_player';

// Quick Game shows inline modes only (keeps 1z10 / Va Banque inside full host/mode selection)
const QUICK_MODES = GAME_MODES.filter((m) => !m.href);

let questionBank = [];
let selectedModeId = 'classic';
let selectedCount = 10;
let myAvatar = localStorage.getItem('wt_host_player_avatar') || CHARACTER_AVATARS[0].id;
let myName = localStorage.getItem('wt_host_player_name') || '';
let playToo = true;

let hostRelay = null;
let peer = null;
let room = null;
const playerConns = new Map();

let currentJoinUrl = '';
let timerInterval = null;
let autoNextInterval = null;
let lastTickSec = null;
let wakeLock = null;
let lastRenderedQuestionKey = '';
let orderPicks = [];

const views = {
  setup: document.getElementById('qk-setup'),
  invite: document.getElementById('qk-invite'),
  play: document.getElementById('qk-play'),
  podium: document.getElementById('qk-podium'),
};

function showView(name) {
  Object.entries(views).forEach(([k, el]) => el?.classList.toggle('hidden', k !== name));
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function makeToken() {
  return `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

function showError(msg) {
  const box = document.getElementById('q-error');
  box.textContent = msg;
  box.classList.remove('hidden');
  clearTimeout(box._t);
  box._t = setTimeout(() => box.classList.add('hidden'), 5000);
}

function flashBtn(btn, tempText, origText) {
  btn.textContent = tempText;
  clearTimeout(btn._ft);
  btn._ft = setTimeout(() => { btn.textContent = origText; }, 1600);
}

async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch { /* ignore */ }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && room && room.phase !== 'FINAL_PODIUM') {
    requestWakeLock();
  }
});

// Mute button
const muteBtn = document.getElementById('q-btn-mute');
function syncMute() {
  muteBtn.textContent = window.WT_SFX.muted ? '🔇' : '🔊';
}
syncMute();
muteBtn.addEventListener('click', () => {
  window.WT_SFX.toggleMute();
  syncMute();
});

// Setup UI
function initSetup() {
  const modesEl = document.getElementById('qk-modes');
  modesEl.innerHTML = QUICK_MODES.map((m, i) => `
    <button type="button" class="mode-card ${i === 0 ? 'active' : ''}" data-mode="${m.id}">
      <div class="mode-card-title">${m.icon} ${m.name}</div>
      <div class="mode-card-desc">${m.desc}</div>
    </button>
  `).join('');
  modesEl.querySelectorAll('.mode-card').forEach((card) => {
    card.addEventListener('click', () => {
      modesEl.querySelectorAll('.mode-card').forEach((c) => c.classList.remove('active'));
      card.classList.add('active');
      selectedModeId = card.dataset.mode;
    });
  });

  document.querySelectorAll('#qk-counts .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#qk-counts .chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      selectedCount = Number(chip.dataset.cnt) || 10;
    });
  });

  const playTooEl = document.getElementById('qk-play-too');
  const fieldsEl = document.getElementById('qk-me-fields');
  const nameIn = document.getElementById('qk-me-name');
  nameIn.value = myName;
  playTooEl.addEventListener('change', () => {
    playToo = playTooEl.checked;
    fieldsEl.classList.toggle('hidden', !playToo);
  });

  const strip = document.getElementById('qk-me-avatars');
  strip.innerHTML = CHARACTER_AVATARS.map((ch) => `
    <button type="button" class="hp-av-btn ${myAvatar === ch.id ? 'active' : ''}" data-av="${ch.id}" style="--char-color:${ch.color}">
      ${renderAvatarHtml(ch.id, 44)}
      <span>${escapeHtml(ch.name)}</span>
    </button>
  `).join('');
  strip.querySelectorAll('.hp-av-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      strip.querySelectorAll('.hp-av-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      myAvatar = btn.dataset.av;
      localStorage.setItem('wt_host_player_avatar', myAvatar);
    });
  });
}

function getJoinUrl(code) {
  const base = location.href.replace(/quick\.html.*$/i, '').replace(/\/$/, '');
  const bParam = hostRelay && hostRelay.brokerIndex > 0 ? `&b=${hostRelay.brokerIndex}` : '';
  return `${base}/join.html?code=${encodeURIComponent(code)}${bParam}`;
}

async function renderBigQr(code) {
  const url = getJoinUrl(code);
  currentJoinUrl = url;
  const link = document.getElementById('qk-qr-link');
  link.href = url;
  const img = document.getElementById('qk-qr-img');
  try {
    const qrApi = window.WT_QR || window.QRCode;
    if (!qrApi || typeof qrApi.toDataURL !== 'function') throw new Error('QR missing');
    const dataUrl = await qrApi.toDataURL(url, {
      margin: 1,
      width: 340,
      color: { dark: '#0B2413', light: '#FFFFFF' },
    });
    img.src = dataUrl;
  } catch {
    img.alt = 'Nie udało się wygenerować kodu QR';
  }
}

function clearTimers() {
  if (room?.timerId) { clearTimeout(room.timerId); room.timerId = null; }
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  if (autoNextInterval) { clearInterval(autoNextInterval); autoNextInterval = null; }
}

function destroyTransports() {
  clearTimers();
  for (const c of playerConns.values()) { try { c.close(); } catch { /* ignore */ } }
  playerConns.clear();
  if (hostRelay) { try { hostRelay.destroy(); } catch { /* ignore */ } hostRelay = null; }
  if (peer) { try { peer.destroy(); } catch { /* ignore */ } peer = null; }
}

function makeSnapshot() {
  const players = Array.from(room.players.values())
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      score: p.score,
      streak: p.streak,
      bestStreak: p.bestStreak ?? p.streak ?? 0,
      rankDelta: p.rankDelta || 0,
      correctCount: p.correctCount || 0,
      answeredCount: p.answeredCount || 0,
      avgCorrectMs: (p.correctCount || 0) > 0 ? Math.round((p.totalCorrectMs || 0) / p.correctCount) : null,
      lives: typeof p.lives === 'number' ? p.lives : null,
      connected: p.connected,
      isHostPlayer: Boolean(p.isHostPlayer),
      answered: room.phase === 'QUESTION' ? room.answers.has(p.id) : false,
      lastDelta: p.lastDelta ?? 0,
      lastCorrect: p.lastCorrect ?? null,
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'pl'));

  const currentQ = room.questions[room.roundIndex] || null;
  let questionPayload = null;
  if (currentQ && ['QUESTION', 'LOCKED', 'REVEAL'].includes(room.phase)) {
    questionPayload = room.phase === 'REVEAL' ? currentQ : sanitizeQuestionForClient(currentQ);
  }

  let revealStats = null;
  if (room.phase === 'REVEAL' && currentQ) {
    const distribution = {};
    const answersByPlayer = {};
    for (const [pid, entry] of room.answers.entries()) {
      const key = Array.isArray(entry.answer) ? entry.answer.join(' → ') : String(entry.answer);
      distribution[key] = (distribution[key] || 0) + 1;
      if (currentQ.type === 'mcq' && typeof entry.answer === 'number') {
        answersByPlayer[pid] = LETTERS[entry.answer] || '?';
      } else if (currentQ.type === 'true_false') {
        answersByPlayer[pid] = entry.answer === true ? 'Prawda' : 'Fałsz';
      } else if (currentQ.type === 'order' && Array.isArray(entry.answer)) {
        answersByPlayer[pid] = entry.answer.join(' → ').slice(0, 28);
      } else {
        answersByPlayer[pid] = String(entry.answer ?? '').slice(0, 24) || '—';
      }
    }
    revealStats = {
      correctCount: Array.from(room.answers.values()).filter((a) => a.isCorrect).length,
      totalAnswered: room.answers.size,
      distribution,
      answersByPlayer,
      correctAnswer: currentQ.type === 'order' ? currentQ.correctOrder : currentQ.answer,
      acceptedAnswers: currentQ.acceptedAnswers || null,
      explanation: currentQ.explanation || '',
    };
  }

  const isFinalRound = room.questions.length >= 2 && room.roundIndex === room.questions.length - 1;

  return {
    code: room.code,
    phase: room.phase,
    roundIndex: room.roundIndex,
    totalRounds: room.questions.length,
    isFinalRound,
    settings: room.settings,
    wheel: WHEEL_SEGMENTS[0],
    wheelIndex: 0,
    endsAt: room.endsAt,
    nextAt: room.nextAt || null,
    players,
    totalPlayers: players.length,
    answeredCount: room.phase === 'QUESTION' ? room.answers.size : 0,
    question: questionPayload,
    reveal: revealStats,
    updatedAt: Date.now(),
  };
}

function broadcast() {
  const snap = makeSnapshot();
  renderState(snap);
  const payload = { type: 'room:state', state: snap };
  if (hostRelay?.connected) hostRelay.broadcast(payload);
  for (const conn of playerConns.values()) {
    if (!conn._isRelay && conn.open) conn.send(payload);
  }
}

function updateStartBtn() {
  const btn = document.getElementById('qk-btn-start');
  if (!btn || !room) return;
  const count = room.players.size;
  if (!room.ready) {
    btn.disabled = true;
    btn.textContent = '⏳ Łączenie pokoju…';
  } else if (count === 0) {
    btn.disabled = true;
    btn.textContent = '⏳ Czekamy na graczy (0)';
  } else {
    btn.disabled = false;
    btn.textContent = `🎬 Start gry (${count} ${count === 1 ? 'gracz' : 'graczy'})`;
  }
}

function renderRoster(elId, players, { showState = false, reveal = false } = {}) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.innerHTML = players.map((p) => {
    let badge = '';
    if (showState) {
      if (reveal) {
        badge = p.lastCorrect === true ? `<span class="qk-p-tag ok">+${p.lastDelta}</span>` : `<span class="qk-p-tag bad">0</span>`;
      } else if (p.answered) {
        badge = `<span class="qk-p-tag">🔒</span>`;
      } else {
        badge = `<span class="qk-p-tag">…</span>`;
      }
    }
    return `
      <div class="qk-player-pill ${!p.connected ? 'offline' : ''}">
        ${renderAvatarHtml(p.avatar, 36)}
        <span class="qk-p-name">${escapeHtml(p.name)}</span>
        ${showState ? `<span class="qk-p-score">${p.score}</span>` : ''}
        ${badge}
      </div>
    `;
  }).join('');
}

function startAutoNext(btn, label, sec, fn) {
  if (autoNextInterval) clearInterval(autoNextInterval);
  let left = sec;
  btn.textContent = `${label} (${left}s)`;
  autoNextInterval = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      clearInterval(autoNextInterval);
      autoNextInterval = null;
      fn();
    } else {
      btn.textContent = `${label} (${left}s)`;
    }
  }, 1000);
}

function submitHostAnswer(answer) {
  if (!room || !room.players.has(HOST_ID) || room.phase !== 'QUESTION' || room.answers.has(HOST_ID)) return;
  window.WT_SFX.lock();
  const q = room.questions[room.roundIndex];
  const elapsedMs = Date.now() - (room.questionStartedAt || Date.now());
  const res = evaluateAnswer(q, answer);
  room.answers.set(HOST_ID, { answer, isCorrect: res.isCorrect, accuracy: res.accuracy, elapsedMs });
  broadcast();
  checkAllAnswered();
}

function checkAllAnswered() {
  const online = Array.from(room.players.values()).filter((p) => p.connected);
  if (online.length > 0 && online.every((p) => room.answers.has(p.id))) {
    setTimeout(() => lockAndReveal(), 250);
  }
}

function lockAndReveal() {
  if (!room || room.phase !== 'QUESTION') return;
  if (room.timerId) { clearTimeout(room.timerId); room.timerId = null; }
  room.phase = 'LOCKED';
  room.endsAt = null;
  broadcast();

  const q = room.questions[room.roundIndex];
  const mode = findGameMode(room.settings.modeId);
  const timeLimitSec = mode.timeLimitOverride || q.timeLimitSec || 20;

  const preOrder = Array.from(room.players.values())
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'pl'));
  const prevRankMap = new Map(preOrder.map((p, i) => [p.id, i + 1]));
  const isFinalRound = room.questions.length >= 2 && room.roundIndex === room.questions.length - 1;

  for (const p of room.players.values()) {
    const sub = room.answers.get(p.id);
    if (sub) p.answeredCount = (p.answeredCount || 0) + 1;
    if (sub && sub.isCorrect) {
      p.streak += 1;
      p.bestStreak = Math.max(p.bestStreak || 0, p.streak);
      p.correctCount = (p.correctCount || 0) + 1;
      p.totalCorrectMs = (p.totalCorrectMs || 0) + Math.max(0, sub.elapsedMs || 0);
      const scored = calculateScore({
        difficulty: q.difficulty || 2,
        isCorrect: true,
        elapsedMs: sub.elapsedMs,
        timeLimitSec,
        streak: p.streak - 1,
        multiplier: isFinalRound ? 2 : 1,
        bonusFlat: 0,
        accuracy: sub.accuracy ?? 1,
      });
      p.score += scored.points;
      p.lastDelta = scored.points;
      p.lastCorrect = true;
    } else {
      p.streak = 0;
      p.lastDelta = 0;
      p.lastCorrect = sub ? false : null;
      if (mode.survivalLives > 0 && typeof p.lives === 'number' && p.lives > 0) {
        p.lives -= 1;
      }
    }
  }

  const postOrder = Array.from(room.players.values())
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'pl'));
  postOrder.forEach((p, idx) => {
    const prevRank = prevRankMap.get(p.id) || (idx + 1);
    p.rankDelta = prevRank - (idx + 1);
  });

  setTimeout(() => {
    if (!room || room.phase !== 'LOCKED') return;
    room.phase = 'REVEAL';
    room.nextAt = Date.now() + 5000;
    broadcast();
  }, 450);
}

function startQuestion() {
  if (autoNextInterval) { clearInterval(autoNextInterval); autoNextInterval = null; }
  if (room.timerId) { clearTimeout(room.timerId); room.timerId = null; }
  room.nextAt = null;
  const q = room.questions[room.roundIndex];
  if (!q) {
    room.phase = 'FINAL_PODIUM';
    room.endsAt = null;
    broadcast();
    return;
  }
  const mode = findGameMode(room.settings.modeId);
  const timeLimitSec = mode.timeLimitOverride || q.timeLimitSec || 20;
  room.answers.clear();
  try { document.activeElement?.blur(); } catch { /* ignore */ }
  for (const p of room.players.values()) {
    p.lastCorrect = null;
    p.lastDelta = 0;
  }
  room.phase = 'QUESTION';
  room.questionStartedAt = Date.now();
  room.endsAt = room.questionStartedAt + timeLimitSec * 1000;
  lastTickSec = null;
  window.WT_SFX.questionStart();
  broadcast();

  room.timerId = setTimeout(() => {
    window.WT_SFX.timeUp();
    lockAndReveal();
  }, timeLimitSec * 1000 + 300);
}

function startTimerBar(snap) {
  if (timerInterval) clearInterval(timerInterval);
  const tEl = document.getElementById('qk-q-timer');
  const barEl = document.getElementById('qk-q-bar');
  timerInterval = setInterval(() => {
    if (!room || room.phase !== 'QUESTION' || !room.endsAt) return;
    const mode = findGameMode(room.settings.modeId);
    const totalMs = (mode.timeLimitOverride || snap.question?.timeLimitSec || 20) * 1000;
    const remMs = Math.max(0, room.endsAt - Date.now());
    const remSec = Math.ceil(remMs / 1000);
    tEl.textContent = `${remSec}s`;
    barEl.style.width = `${Math.max(0, Math.min(100, (remMs / totalMs) * 100))}%`;
    barEl.classList.toggle('urgent', remSec <= 5);
    if (remSec <= 5 && remSec > 0 && remSec !== lastTickSec) {
      lastTickSec = remSec;
      window.WT_SFX.tick();
    }
  }, 120);
}

let prevPhase = null;
function renderState(snap) {
  const hdrRound = document.getElementById('q-hdr-round');
  if (snap.roundIndex >= 0 && snap.totalRounds > 0 && snap.phase !== 'LOBBY') {
    hdrRound.classList.remove('hidden');
    hdrRound.textContent = `${snap.roundIndex + 1}/${snap.totalRounds}`;
  } else {
    hdrRound.classList.add('hidden');
  }

  if (snap.phase === 'LOBBY') {
    showView('invite');
    document.getElementById('qk-room-code').textContent = snap.code;
    document.getElementById('qk-player-count').textContent = String(snap.players.length);
    const mode = findGameMode(snap.settings.modeId);
    document.getElementById('qk-mode-summary').textContent = `${mode.icon} ${mode.name} • ${snap.settings.count} pyt.`;
    document.getElementById('qk-empty-hint').classList.toggle('hidden', snap.players.length > 0);
    renderRoster('qk-player-list', snap.players, { showState: false });
    updateStartBtn();
  } else if (['QUESTION', 'LOCKED', 'REVEAL'].includes(snap.phase)) {
    showView('play');
    const q = snap.question;
    const isReveal = snap.phase === 'REVEAL';
    const hostCompeting = room.players.has(HOST_ID);
    const hostAnswered = room.answers.has(HOST_ID);
    const hostCanPick = hostCompeting && snap.phase === 'QUESTION' && !hostAnswered;

    const qCatEl = document.getElementById('qk-q-cat');
    if (snap.isFinalRound) {
      qCatEl.textContent = `🔥 FINAŁ ×2 • ${q.packName || q.category}`;
      qCatEl.className = 'badge final-x2-pill';
    } else {
      qCatEl.textContent = `${q.packIcon || '❓'} ${q.packName || q.category}`;
      qCatEl.className = 'badge badge-lime';
    }
    document.getElementById('qk-q-progress').textContent = `${snap.answeredCount}/${snap.totalPlayers}`;
    document.getElementById('qk-q-prompt').textContent = q.prompt;
    document.getElementById('qk-q-media').innerHTML = renderMediaHtml(q.media);

    const optsEl = document.getElementById('qk-q-options');
    const inputEl = document.getElementById('qk-q-input');
    const statusEl = document.getElementById('qk-q-status');
    const explEl = document.getElementById('qk-q-expl');
    const nextBtn = document.getElementById('qk-btn-next');

    const isChoice = (q.type === 'mcq' && Array.isArray(q.options)) || q.type === 'true_false';
    if (isChoice) {
      optsEl.classList.remove('hidden');
      inputEl.classList.add('hidden');
      const items = q.type === 'mcq'
        ? q.options.map((label, i) => ({ label, letter: LETTERS[i], val: i }))
        : [{ label: 'Prawda', letter: 'P', val: true }, { label: 'Fałsz', letter: 'F', val: false }];
      const totalAns = snap.reveal?.totalAnswered || 0;
      optsEl.innerHTML = items.map((it, idx) => {
        let cls = `option-tile opt-${idx}${hostCanPick ? ' hp-clickable' : ''}`;
        let pctHtml = '';
        if (isReveal) {
          const isCorr = it.val === snap.reveal.correctAnswer;
          cls += isCorr ? ' correct' : ' dimmed';
          const count = Number(snap.reveal.distribution?.[String(it.val)] || 0);
          const pct = totalAns ? Math.round((count / totalAns) * 100) : 0;
          pctHtml = `<span class="option-pct">${isCorr ? '✓ ' : ''}${pct}%</span>`;
        }
        return hostCanPick
          ? `<button type="button" class="${cls}" data-qopt="${idx}"><span class="option-letter">${it.letter}</span><span>${escapeHtml(it.label)}</span></button>`
          : `<div class="${cls}"><span class="option-letter">${it.letter}</span><span>${escapeHtml(it.label)}</span>${pctHtml}</div>`;
      }).join('');
      if (hostCanPick) {
        optsEl.querySelectorAll('[data-qopt]').forEach((b) => {
          b.addEventListener('click', () => submitHostAnswer(items[Number(b.dataset.qopt)].val));
        });
      }
    } else {
      optsEl.classList.add('hidden');
      const qKey = `${snap.code}-${snap.roundIndex}-${hostAnswered ? 'done' : 'open'}-${snap.phase}`;
      if (hostCanPick) {
        inputEl.classList.remove('hidden');
        if (lastRenderedQuestionKey !== qKey) {
          lastRenderedQuestionKey = qKey;
          if (q.type === 'order' && Array.isArray(q.options)) {
            orderPicks = [];
            const drawOrder = () => {
              inputEl.innerHTML = q.options.map((opt) => {
                const pIdx = orderPicks.indexOf(opt);
                return `<button type="button" class="order-item ${pIdx >= 0 ? 'picked' : ''}" data-ord="${escapeHtml(opt)}"><span class="order-num">${pIdx >= 0 ? pIdx + 1 : '•'}</span><span>${escapeHtml(opt)}</span></button>`;
              }).join('') + `<button type="button" class="btn btn-primary btn-sm" id="qk-ord-send" style="width:100%;margin-top:8px;" ${orderPicks.length !== q.options.length ? 'disabled' : ''}>Wyślij kolejność</button>`;
              inputEl.querySelectorAll('[data-ord]').forEach((b) => {
                b.addEventListener('click', () => {
                  const v = b.dataset.ord;
                  orderPicks = orderPicks.includes(v) ? orderPicks.filter((x) => x !== v) : [...orderPicks, v];
                  drawOrder();
                });
              });
              inputEl.querySelector('#qk-ord-send').addEventListener('click', () => submitHostAnswer([...orderPicks]));
            };
            drawOrder();
          } else {
            const isNum = q.type === 'numeric';
            inputEl.innerHTML = `<form id="qk-txt-form" style="display:flex;gap:8px;flex-wrap:wrap;">
              <input id="qk-txt-in" class="input" ${isNum ? 'inputmode="decimal" placeholder="Wpisz liczbę…"' : 'placeholder="Wpisz odpowiedź…"'} autocomplete="off" style="flex:1;min-width:150px;" required />
              <button type="submit" class="btn btn-primary btn-sm" style="min-height:46px;">Wyślij</button>
            </form>`;
            inputEl.querySelector('#qk-txt-form').addEventListener('submit', (e) => {
              e.preventDefault();
              const val = inputEl.querySelector('#qk-txt-in').value.trim();
              if (val) submitHostAnswer(isNum ? Number(val.replace(',', '.')) : val);
            });
          }
        }
      } else {
        inputEl.classList.add('hidden');
      }
    }

    if (hostCompeting && hostAnswered && snap.phase === 'QUESTION') {
      statusEl.classList.remove('hidden');
      statusEl.textContent = '✓ Twoja odpowiedź zapisana — czekamy na resztę!';
    } else {
      statusEl.classList.add('hidden');
    }

    if (isReveal) {
      explEl.classList.remove('hidden');
      const corrText = q.type === 'order' ? (snap.reveal.correctAnswer || []).join(' → ')
        : q.type === 'open_text' ? (snap.reveal.acceptedAnswers || []).join(', ')
        : q.type === 'numeric' ? `${snap.reveal.correctAnswer} ${q.unit || ''}`
        : '';
      explEl.innerHTML = `${corrText ? `<strong>Poprawna:</strong> ${escapeHtml(corrText)}<br/>` : ''}<strong>Ciekawostka:</strong> ${escapeHtml(snap.reveal?.explanation || '')}`;
      const rankEl = document.getElementById('qk-q-ranking');
      if (rankEl && Array.isArray(snap.players) && snap.players.length > 0) {
        rankEl.classList.remove('hidden');
        const ansMap = snap.reveal?.answersByPlayer || {};
        const rows = snap.players.map((p, idx) => {
          const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
          const deltaCls = p.lastCorrect === true ? 'ok' : 'bad';
          const deltaText = p.lastCorrect === true ? `+${p.lastDelta || 0}` : '0';
          const chosen = ansMap[p.id];
          const chosenHtml = chosen ? `<span class="mini-rank-ans" title="Wybrana odpowiedź: ${escapeHtml(chosen)}">${escapeHtml(chosen)}</span>` : '';
          const moveHtml = p.rankDelta > 0
            ? `<span class="rank-move up">▲${p.rankDelta}</span>`
            : (p.rankDelta < 0 ? `<span class="rank-move down">▼${Math.abs(p.rankDelta)}</span>` : '');
          return `
            <div class="mini-rank-row ${idx === 0 ? 'rank-1' : ''} ${p.isHostPlayer ? 'is-me' : ''}">
              <span class="mini-rank-num">${medal}</span>
              ${renderAvatarHtml(p.avatar, 28)}
              <span class="mini-rank-name">${escapeHtml(p.name)}${p.streak >= 2 ? ` 🔥${p.streak}` : ''}</span>
              ${moveHtml}
              ${chosenHtml}
              <span class="mini-rank-delta ${deltaCls}">${deltaText}</span>
              <span class="mini-rank-score">${p.score} pkt</span>
            </div>`;
        }).join('');
        rankEl.innerHTML = `<div class="mini-rank-title"><span>🏆 Aktualny ranking</span><span>Po pytaniu ${snap.roundIndex + 1}/${snap.totalRounds}</span></div><div class="mini-rank-list">${rows}</div>`;
      }
      if (prevPhase !== 'REVEAL') {
        const myAns = room.answers.get(HOST_ID);
        const meObj = room.players.get(HOST_ID);
        if (hostCompeting && meObj) {
          trackAchievementEvent('answer_result', {
            correct: meObj.lastCorrect === true,
            streak: meObj.streak || 0,
            delta: meObj.lastDelta || 0,
            isFinalRound: Boolean(snap.isFinalRound),
            elapsedMs: myAns?.elapsedMs || 0,
          });
        }
        if (hostCompeting && myAns?.isCorrect) {
          if ((meObj?.streak || 0) >= 2) {
            window.WT_SFX.streak(meObj.streak);
            window.WT_VFX?.streakBurst(meObj.streak);
          } else {
            window.WT_SFX.correct();
            window.WT_VFX?.confetti({ count: 55 });
          }
          window.WT_VFX?.flash('correct');
        } else if ((snap.reveal?.correctCount || 0) > 0 && !hostCompeting) {
          window.WT_SFX.correct();
          window.WT_VFX?.confetti({ count: 55 });
          window.WT_VFX?.flash('correct');
        } else {
          window.WT_SFX.wrong();
          window.WT_VFX?.flash('wrong');
          window.WT_VFX?.shake(document.getElementById('qk-play'));
        }
      }
      nextBtn.classList.remove('hidden');
      const lbl = snap.roundIndex + 1 >= snap.totalRounds ? '🏆 Zobacz wyniki' : '➡ Następne pytanie';
      if (prevPhase !== 'REVEAL') startAutoNext(nextBtn, lbl, 5, goNext);
    } else {
      explEl.classList.add('hidden');
      document.getElementById('qk-q-ranking')?.classList.add('hidden');
      nextBtn.classList.add('hidden');
    }

    renderRoster('qk-live-players', snap.players, { showState: true, reveal: isReveal });
    if (snap.phase === 'QUESTION') startTimerBar(snap);
  } else if (snap.phase === 'FINAL_PODIUM') {
    showView('podium');
    const top = snap.players;
    if (prevPhase !== 'FINAL_PODIUM') {
      window.WT_SFX.fanfare();
      window.WT_VFX?.victoryRain();
      const modeObj = findGameMode(room.settings.modeId);
      const recs = recordTournamentResults(top, modeObj.name, snap.totalRounds);
      renderHof(recs);
      trackAchievementEvent('game_start', { mode: 'quick', lobbySize: top.length });
      if (hostCompeting) {
        const myRank = top.findIndex((p) => p.isHostPlayer) + 1;
        const meObj = top.find((p) => p.isHostPlayer);
        if (meObj) {
          trackAchievementEvent('avatar_pick', { avatar: meObj.avatar });
          trackAchievementEvent('game_finish', {
            rank: myRank || 99,
            score: meObj.score || 0,
            lobbySize: top.length,
            perfect: (snap.totalRounds >= 3) && ((meObj.correctCount || 0) === snap.totalRounds),
          });
        }
      }
    }
    const awardsEl = document.getElementById('qk-podium-awards');
    if (awardsEl) {
      const awardsHtml = renderAwardsHtml(top, snap.totalRounds || 1);
      awardsEl.innerHTML = awardsHtml;
      awardsEl.classList.toggle('hidden', !awardsHtml);
    }
    const order = [
      top[1] ? { p: top[1], cls: 'second', medal: '🥈' } : null,
      top[0] ? { p: top[0], cls: 'first', medal: '🥇' } : null,
      top[2] ? { p: top[2], cls: 'third', medal: '🥉' } : null,
    ];
    document.getElementById('qk-podium-top3').innerHTML = order.map((item) => item ? `
      <div class="podium-col ${item.cls}">
        <div style="font-size:2.2rem;">${item.medal}</div>
        <div style="margin:6px 0;">${renderAvatarHtml(item.p.avatar, 64)}</div>
        <div style="font-weight:900;font-size:1rem;">${escapeHtml(item.p.name)}</div>
        <div class="player-score" style="margin-top:6px;">${item.p.score}</div>
      </div>` : '<div></div>').join('');
    document.getElementById('qk-podium-rest').innerHTML = top.slice(3).map((p, i) => `
      <div class="leader-row">
        <div class="leader-rank">${i + 4}</div>
        <div>${renderAvatarHtml(p.avatar, 36)}</div>
        <div style="flex:1;font-weight:800;">${escapeHtml(p.name)}</div>
        <div class="player-score">${p.score} pkt</div>
      </div>`).join('');
  }

  prevPhase = snap.phase;
}

function renderHof(recs) {
  const el = document.getElementById('qk-hof');
  if (!recs?.length) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.innerHTML = renderHallOfFameHtml(recs, renderAvatarHtml, { limit: 5, showClear: true });
  el.querySelector('#btn-hof-clear')?.addEventListener('click', () => {
    if (!confirm('Wyczyścić lokalną Salę Chwały?')) return;
    clearHallOfFame();
    renderHof([]);
  });
}

function goNext() {
  if (autoNextInterval) { clearInterval(autoNextInterval); autoNextInterval = null; }
  room.nextAt = null;
  if (room.roundIndex + 1 >= room.questions.length) {
    room.phase = 'FINAL_PODIUM';
    room.endsAt = null;
    broadcast();
    return;
  }
  room.roundIndex += 1;
  startQuestion();
}

function handleIncomingConn(conn) {
  let boundId = null;
  conn.on('data', (msg) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'room:join') {
      const cleanName = String(msg.name || '').trim().slice(0, 18);
      if (!cleanName) return conn.send({ type: 'join:err', error: 'Wpisz swój nick.' });
      let finalName = cleanName;
      const used = new Set(Array.from(room.players.values()).map((p) => p.name.toLowerCase()));
      let s = 2;
      while (used.has(finalName.toLowerCase())) { finalName = `${cleanName.slice(0, 15)} #${s++}`; }
      const pid = makeToken();
      const token = makeToken();
      const safeAv = isValidAvatar(msg.avatar) ? msg.avatar : AVATARS[room.players.size % AVATARS.length];
      const player = {
        id: pid, token, name: finalName, avatar: safeAv,
        color: getAvatarColor(safeAv, room.players.size),
        score: 0, streak: 0, bestStreak: 0, connected: true, lastDelta: 0, lastCorrect: null,
      };
      boundId = pid;
      room.players.set(pid, player);
      playerConns.set(pid, conn);
      conn.send({
        type: 'join:ok',
        player: { id: pid, name: finalName, avatar: safeAv, color: player.color, score: 0 },
        playerToken: token,
        state: makeSnapshot(),
      });
      window.WT_SFX.playerJoin();
      broadcast();
    } else if (msg.type === 'room:reconnect') {
      const p = Array.from(room.players.values()).find((x) => x.token === msg.playerToken);
      if (!p) return conn.send({ type: 'join:err', error: 'Nie znaleziono Twojej sesji.' });
      boundId = p.id;
      p.connected = true;
      playerConns.set(p.id, conn);
      conn.send({
        type: 'join:ok',
        player: { id: p.id, name: p.name, avatar: p.avatar, color: p.color, score: p.score },
        playerToken: p.token,
        state: makeSnapshot(),
      });
      broadcast();
    } else if (msg.type === 'player:answer' && boundId) {
      if (room.phase !== 'QUESTION') return conn.send({ type: 'answer:ack', ok: false, error: 'Czas minął.' });
      if (room.answers.has(boundId)) return conn.send({ type: 'answer:ack', ok: true, duplicate: true });
      const q = room.questions[room.roundIndex];
      const res = evaluateAnswer(q, msg.answer);
      room.answers.set(boundId, { answer: msg.answer, isCorrect: res.isCorrect, accuracy: res.accuracy, elapsedMs: Date.now() - (room.questionStartedAt || Date.now()) });
      conn.send({ type: 'answer:ack', ok: true });
      window.WT_SFX.lock();
      broadcast();
      checkAllAnswered();
    } else if (msg.type === 'player:react' && boundId) {
      const emoji = String(msg.emoji || '');
      const allowed = new Set(['🤔', '🔥', '😅', '😎']);
      if (allowed.has(emoji)) {
        const sender = room.players.get(boundId);
        window.WT_SFX.pop();
        window.WT_VFX?.popText(`${sender ? sender.name : 'Gracz'}: ${emoji}`);
      }
    }
  });
  conn.on('close', () => {
    if (boundId && room?.players.has(boundId)) {
      room.players.get(boundId).connected = false;
      playerConns.delete(boundId);
      broadcast();
    }
  });
}

function createQuickRoom() {
  destroyTransports();
  const code = generateRoomCode(5);
  room = {
    code,
    ready: false,
    phase: 'LOBBY',
    roundIndex: -1,
    questions: [],
    settings: { modeId: selectedModeId, count: selectedCount },
    seenMap: room?.seenMap || {},
    endsAt: null,
    questionStartedAt: null,
    timerId: null,
    players: new Map(),
    answers: new Map(),
  };

  if (playToo) {
    const clean = document.getElementById('qk-me-name').value.trim().slice(0, 18) || 'Ja';
    myName = clean;
    localStorage.setItem('wt_host_player_name', clean);
    room.players.set(HOST_ID, {
      id: HOST_ID,
      token: 'quick_host_token',
      name: clean,
      avatar: myAvatar,
      color: getAvatarColor(myAvatar, 0),
      score: 0,
      streak: 0,
      bestStreak: 0,
      connected: true,
      lastDelta: 0,
      lastCorrect: null,
      isHostPlayer: true,
    });
  }

  prevPhase = null;
  broadcast();
  renderBigQr(code);

  const statusEl = document.getElementById('qk-conn-status');
  statusEl.textContent = 'Łączenie…';
  let relayReady = false;
  let peerReady = false;

  const markReady = (label) => {
    room.ready = true;
    statusEl.textContent = `✓ Gotowy (${label})`;
    statusEl.className = 'badge badge-lime';
    updateStartBtn();
  };

  const relay = createHostRelay(code, {
    onOpen: (broker) => {
      if (hostRelay !== relay) return;
      relayReady = true;
      markReady(broker.label);
      if (relay.brokerIndex > 0) renderBigQr(code);
    },
    onConnection: (conn) => { if (hostRelay === relay) handleIncomingConn(conn); },
    onStatus: (st) => {
      if (hostRelay !== relay || peerReady) return;
      if (st === 'reconnecting') {
        statusEl.textContent = '↻ Łączenie…';
        statusEl.className = 'badge badge-coral';
      }
    },
    onError: () => { if (hostRelay === relay) relayReady = false; },
  });
  hostRelay = relay;

  if (typeof window.Peer === 'function') {
    const p = new window.Peer(`wt-turniej-${code}`, createPeerOptions());
    peer = p;
    p.on('open', () => {
      if (peer !== p) return;
      peerReady = true;
      if (!relayReady) markReady('P2P');
    });
    p.on('connection', (c) => { if (peer === p) handleIncomingConn(c); });
    p.on('error', () => {});
  }
}

function startQuickGame() {
  if (!room || room.players.size === 0) {
    showError('Poczekaj na przynajmniej 1 gracza!');
    return;
  }
  window.WT_SFX.ensure();
  requestWakeLock();
  const mode = findGameMode(room.settings.modeId);
  const pool = mode.onlyMedia ? questionBank.filter((q) => Boolean(q.media)) : questionBank;
  const picked = selectQuestions(pool, {
    count: room.settings.count,
    types: mode.allowedTypes || null,
    difficulty: mode.difficultyOverride || 'all',
    seenMap: room.seenMap,
    progressiveDifficulty: !mode.difficultyOverride,
  });
  const now = Date.now();
  for (const q of picked.questions) room.seenMap[q.id] = now;
  room.questions = picked.questions;
  room.roundIndex = 0;
  trackAchievementEvent('rematch');
  for (const p of room.players.values()) {
    p.score = 0; p.streak = 0; p.bestStreak = 0; p.rankDelta = 0; p.correctCount = 0; p.answeredCount = 0; p.totalCorrectMs = 0;
    p.lives = mode.survivalLives > 0 ? mode.survivalLives : null;
    p.lastDelta = 0; p.lastCorrect = null;
  }
  startQuestion();
}

// Button bindings
document.getElementById('qk-btn-create').addEventListener('click', () => {
  window.WT_SFX.ensure();
  requestWakeLock();
  createQuickRoom();
});
document.getElementById('qk-btn-back-setup').addEventListener('click', () => {
  destroyTransports();
  showView('setup');
});
document.getElementById('qk-btn-start').addEventListener('click', startQuickGame);
document.getElementById('qk-btn-rematch').addEventListener('click', startQuickGame);
document.getElementById('qk-btn-next').addEventListener('click', goNext);
document.getElementById('qk-btn-new').addEventListener('click', () => {
  destroyTransports();
  showView('setup');
});

document.getElementById('qk-room-code').addEventListener('click', async () => {
  if (!room?.code) return;
  const toast = document.getElementById('qk-code-toast');
  try {
    await navigator.clipboard.writeText(room.code);
    toast.textContent = `✓ Skopiowano kod: ${room.code}`;
    toast.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.add('hidden'), 1500);
  } catch { prompt('Skopiuj kod:', room.code); }
});

document.getElementById('qk-btn-copy-link').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  try {
    await navigator.clipboard.writeText(currentJoinUrl);
    flashBtn(btn, '✅ Skopiowano!', '🔗 Kopiuj link');
  } catch { prompt('Skopiuj link:', currentJoinUrl); }
});

document.getElementById('qk-btn-share').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const text = `🐸 Szybka gra w ŻABQUIZ! Kod: ${room?.code || ''}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'ŻABQUIZ — Szybka gra', text, url: currentJoinUrl });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${currentJoinUrl}`);
    flashBtn(btn, '✅ Skopiowano!', '📤 Wyślij link');
  } catch { prompt('Skopiuj zaproszenie:', `${text} ${currentJoinUrl}`); }
});

document.getElementById('qk-btn-copy-res').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const snap = makeSnapshot();
  const mode = findGameMode(room.settings.modeId);
  const text = buildResultsText(snap.players, mode.name, snap.totalRounds);
  try {
    await navigator.clipboard.writeText(text);
    flashBtn(btn, '✅ Skopiowano!', '📋 Kopiuj wyniki');
  } catch { prompt('Skopiuj wyniki:', text); }
});

document.getElementById('qk-btn-png').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  try {
    const snap = makeSnapshot();
    const mode = findGameMode(room.settings.modeId);
    const blob = await exportResultsPng(snap.players, mode.name, snap.totalRounds);
    if (!blob) throw new Error();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zabquiz-szybka-${room.code.toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    flashBtn(btn, '✅ Pobrano!', '🖼️ Pobierz PNG');
  } catch { flashBtn(btn, '⚠ Błąd', '🖼️ Pobierz PNG'); }
});

// PC keyboard shortcuts 1-4 / A-D
document.addEventListener('keydown', (e) => {
  if (!room || room.phase !== 'QUESTION' || views.play.classList.contains('hidden')) return;
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea') return;
  const map = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
  const idx = map[e.key.toLowerCase()];
  if (idx === undefined) return;
  const btns = document.querySelectorAll('#qk-q-options button.hp-clickable');
  if (btns[idx]) btns[idx].click();
});

async function init() {
  initSetup();
  try {
    const bank = await loadQuestionBank();
    questionBank = bank.questions;
  } catch (err) {
    showError(err?.message || 'Nie udało się załadować pytań.');
  }
}

init();
