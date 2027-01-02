import {
  WHEEL_SEGMENTS,
  generateRoomCode,
  selectQuestions,
  sanitizeQuestionForClient,
  evaluateAnswer,
  calculateScore,
  pickWheelSegment,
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
import { createPeerOptions, formatPeerError } from './js/peerConfig.js';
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
const TYPE_LABELS = {
  mcq: 'Wybór A–D',
  true_false: 'Prawda / Fałsz',
  open_text: 'Odpowiedź tekstowa',
  numeric: 'Liczba / Szacowanie',
  order: 'Kolejność',
};

let questionBank = [];
let packs = [];
let peer = null;
let hostRelay = null;
let room = null;
let wheelRotationDeg = 0;
let timerInterval = null;
let lastPhase = null;
let lastRoundIndex = -1;
let lastTickSecond = null;

// Active PeerJS connections: playerId -> DataConnection
const playerConns = new Map();

const els = {
  err: document.getElementById('host-error'),
  hdrRoom: document.getElementById('hdr-room'),
  hdrRound: document.getElementById('hdr-round'),
  btnMute: document.getElementById('btn-mute'),
  btnStart: document.getElementById('btn-start'),
  connStatus: document.getElementById('lobby-conn-status'),
  views: {
    lobby: document.getElementById('view-lobby'),
    wheel: document.getElementById('view-wheel'),
    question: document.getElementById('view-question'),
    leaderboard: document.getElementById('view-leaderboard'),
    podium: document.getElementById('view-podium'),
  },
};

function showView(name) {
  Object.entries(els.views).forEach(([k, node]) => node.classList.toggle('hidden', k !== name));
}

function showError(msg) {
  els.err.textContent = msg;
  els.err.classList.remove('hidden');
  setTimeout(() => els.err.classList.add('hidden'), 6000);
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function makeToken() {
  return `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

function updateMuteLabel() {
  els.btnMute.textContent = window.WT_SFX.muted ? '🔇 Wyciszono' : '🔊 Dźwięk';
}
updateMuteLabel();
els.btnMute.addEventListener('click', () => {
  window.WT_SFX.toggleMute();
  updateMuteLabel();
});

function getJoinUrl(code) {
  const base = location.href.replace(/host\.html.*$/i, '').replace(/\/$/, '');
  const bParam = hostRelay && hostRelay.brokerIndex > 0 ? `&b=${hostRelay.brokerIndex}` : '';
  return `${base}/join.html?code=${encodeURIComponent(code)}${bParam}`;
}

let currentQrDataUrl = null;
let currentJoinUrl = '';

async function renderQr(code) {
  const url = getJoinUrl(code);
  currentJoinUrl = url;
  document.getElementById('lobby-url').textContent = url;
  const qrLink = document.getElementById('lobby-qr-link');
  const openBtn = document.getElementById('btn-open-room');
  if (qrLink) qrLink.href = url;
  if (openBtn) openBtn.href = url;

  const img = document.getElementById('lobby-qr');
  try {
    const qrApi = window.WT_QR || window.QRCode;
    if (!qrApi || typeof qrApi.toDataURL !== 'function') {
      throw new Error('QR library missing');
    }
    const dataUrl = await qrApi.toDataURL(url, {
      margin: 1,
      width: 280,
      color: { dark: '#0B2413', light: '#FFFFFF' },
    });
    currentQrDataUrl = dataUrl;
    img.src = dataUrl;
    img.style.display = 'block';
  } catch (err) {
    console.error('QR error:', err);
    img.alt = 'Nie udało się wygenerować kodu QR';
  }
}

function flashBtnLabel(btn, tempText, origText) {
  btn.textContent = tempText;
  clearTimeout(btn._ft);
  btn._ft = setTimeout(() => { btn.textContent = origText; }, 1800);
}

document.getElementById('btn-copy-link')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const orig = '🔗 Kopiuj link';
  try {
    await navigator.clipboard.writeText(currentJoinUrl);
    flashBtnLabel(btn, '✅ Skopiowano link!', orig);
  } catch {
    prompt('Skopiuj link do pokoju:', currentJoinUrl);
  }
});

document.getElementById('lobby-code')?.addEventListener('click', async () => {
  if (!room?.code) return;
  const code = room.code;
  const toast = document.getElementById('lobby-code-toast');
  try {
    await navigator.clipboard.writeText(code);
    if (toast) {
      toast.textContent = `✓ Skopiowano kod: ${code}`;
      toast.classList.remove('hidden');
      clearTimeout(toast._ct);
      toast._ct = setTimeout(() => toast.classList.add('hidden'), 1600);
    }
  } catch {
    prompt('Skopiuj kod pokoju:', code);
  }
});

document.getElementById('btn-new-code')?.addEventListener('click', (e) => {
  const btn = e.currentTarget;
  const connectedCount = room ? Array.from(room.players.values()).filter((p) => p.connected).length : 0;
  if (connectedCount > 0 && !confirm(`W pokoju jest ${connectedCount} graczy. Wygenerować nowy kod pokoju? Obecni gracze będą musieli dołączyć ponownie.`)) {
    return;
  }
  createHostPeer();
  flashBtnLabel(btn, '✅ Nowy kod!', '🔄 Nowy kod');
});

document.getElementById('btn-copy-qr')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const orig = '📋 Kopiuj QR';
  try {
    if (currentQrDataUrl && window.ClipboardItem && navigator.clipboard?.write) {
      const blob = await (await fetch(currentQrDataUrl)).blob();
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
      flashBtnLabel(btn, '✅ Skopiowano QR!', orig);
      return;
    }
    throw new Error('ClipboardItem unavailable');
  } catch {
    // Graceful fallback: copy the room join link
    try {
      await navigator.clipboard.writeText(currentJoinUrl);
      flashBtnLabel(btn, '✅ Skopiowano link!', orig);
    } catch {
      prompt('Skopiuj link do pokoju:', currentJoinUrl);
    }
  }
});

document.getElementById('btn-share-invite')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const orig = '📤 Udostępnij';
  if (!room?.code || !currentJoinUrl) return;
  const shareText = `🐸 Dołącz do mojej gry w ŻABQUIZ! Kod pokoju: ${room.code}`;
  if (navigator.share) {
    try {
      await navigator.share({
        title: `ŻABQUIZ — Pokój ${room.code}`,
        text: shareText,
        url: currentJoinUrl,
      });
      flashBtnLabel(btn, '✅ Wysłano!', orig);
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${shareText}\n${currentJoinUrl}`);
    flashBtnLabel(btn, '✅ Skopiowano zaproszenie!', orig);
  } catch {
    prompt('Skopiuj zaproszenie:', `${shareText} ${currentJoinUrl}`);
  }
});

function makePublicSnapshot() {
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
      pingMs: typeof p.pingMs === 'number' ? p.pingMs : null,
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
    wheel: room.currentWheel,
    wheelIndex: room.currentWheelIndex,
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

function broadcastRoom() {
  const snap = makePublicSnapshot();
  renderRoom(snap);
  const payload = { type: 'room:state', state: snap };
  if (hostRelay?.connected) {
    hostRelay.broadcast(payload);
  }
  for (const conn of playerConns.values()) {
    if (!conn._isRelay && conn.open) {
      conn.send(payload);
    }
  }
}

function clearRoomTimer() {
  if (room?.timerId) {
    clearTimeout(room.timerId);
    room.timerId = null;
  }
}

function lockAndRevealRoom() {
  if (!room || room.phase !== 'QUESTION') return;
  clearRoomTimer();
  room.phase = 'LOCKED';
  room.endsAt = null;
  broadcastRoom();

  const currentQ = room.questions[room.roundIndex];
  const wheel = room.currentWheel || WHEEL_SEGMENTS[0];
  const mode = findGameMode(room.settings.modeId);
  const timeLimitSec = wheel.timeLimitOverride || mode.timeLimitOverride || currentQ.timeLimitSec || 20;

  const preOrder = Array.from(room.players.values())
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'pl'));
  const prevRankMap = new Map(preOrder.map((p, i) => [p.id, i + 1]));
  const isFinalRound = room.questions.length >= 2 && room.roundIndex === room.questions.length - 1;
  const roundMult = (wheel.multiplier || 1) * (isFinalRound ? 2 : 1);

  for (const player of room.players.values()) {
    const sub = room.answers.get(player.id);
    if (sub) player.answeredCount = (player.answeredCount || 0) + 1;
    if (sub && sub.isCorrect) {
      player.streak += 1;
      player.bestStreak = Math.max(player.bestStreak || 0, player.streak);
      player.correctCount = (player.correctCount || 0) + 1;
      player.totalCorrectMs = (player.totalCorrectMs || 0) + Math.max(0, sub.elapsedMs || 0);
      const scored = calculateScore({
        difficulty: currentQ.difficulty || 2,
        isCorrect: true,
        elapsedMs: sub.elapsedMs,
        timeLimitSec,
        streak: player.streak - 1,
        multiplier: roundMult,
        bonusFlat: wheel.bonusFlat || 0,
        accuracy: sub.accuracy ?? 1,
      });
      player.score += scored.points;
      player.lastDelta = scored.points;
      player.lastCorrect = true;
    } else {
      player.streak = 0;
      player.lastDelta = 0;
      player.lastCorrect = sub ? false : null;
      if (mode.survivalLives > 0 && typeof player.lives === 'number' && player.lives > 0) {
        player.lives -= 1;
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
    room.nextAt = room.settings?.autoNext ? Date.now() + 5000 : null;
    broadcastRoom();
  }, 550);
}

function startQuestionPhase() {
  clearRoomTimer();
  room.nextAt = null;
  const currentQ = room.questions[room.roundIndex];
  if (!currentQ) {
    room.phase = 'FINAL_PODIUM';
    room.endsAt = null;
    broadcastRoom();
    return;
  }
  const wheel = room.currentWheel || WHEEL_SEGMENTS[0];
  const mode = findGameMode(room.settings.modeId);
  const baseLimit = mode.timeLimitOverride || currentQ.timeLimitSec || 20;
  const timeLimitSec = room.settings.noTimer ? 0 : (wheel.timeLimitOverride || baseLimit);
  room.answers.clear();
  try { document.activeElement?.blur(); } catch { /* ignore */ }
  for (const p of room.players.values()) {
    p.lastCorrect = null;
    p.lastDelta = 0;
  }
  room.phase = 'QUESTION';
  room.questionStartedAt = Date.now();
  room.endsAt = timeLimitSec > 0 ? room.questionStartedAt + timeLimitSec * 1000 : null;
  broadcastRoom();

  if (timeLimitSec > 0) {
    room.timerId = setTimeout(() => {
      window.WT_SFX.timeUp();
      lockAndRevealRoom();
    }, timeLimitSec * 1000 + 350);
  }
}

function drawWheelSvg(segments) {
  const svg = document.getElementById('wheel-svg');
  const cx = 150, cy = 150, r = 148;
  const step = 360 / segments.length;
  let markup = '';

  segments.forEach((seg, i) => {
    const startAngle = (i * step - 90) * Math.PI / 180;
    const endAngle = ((i + 1) * step - 90) * Math.PI / 180;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const largeArc = step > 180 ? 1 : 0;
    markup += `<path d="M${cx},${cy} L${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 ${largeArc},1 ${x2.toFixed(2)},${y2.toFixed(2)} Z" fill="${seg.color}" stroke="#072213" stroke-width="2" />`;

    const midDeg = i * step + step / 2 - 90;
    const midRad = midDeg * Math.PI / 180;
    const tx = cx + 92 * Math.cos(midRad);
    const ty = cy + 92 * Math.sin(midRad);
    markup += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="${seg.textColor}" font-size="18" font-weight="900" text-anchor="middle" dominant-baseline="middle" transform="rotate(${midDeg + 90}, ${tx.toFixed(1)}, ${ty.toFixed(1)})">${escapeHtml(seg.shortLabel)}</text>`;
  });

  markup += `<circle cx="${cx}" cy="${cy}" r="36" fill="#072213" stroke="#facc15" stroke-width="4" />`;
  markup += `<text x="${cx}" y="${cy}" fill="#98f033" font-size="22" font-weight="900" text-anchor="middle" dominant-baseline="middle">🐸</text>`;
  svg.innerHTML = markup;
}

function spinWheelTo(index, segments) {
  const step = 360 / segments.length;
  const targetOffset = 360 - (index * step + step / 2);
  wheelRotationDeg += 360 * 5 + ((targetOffset - (wheelRotationDeg % 360) + 360) % 360);
  document.getElementById('wheel-svg').style.transform = `rotate(${wheelRotationDeg}deg)`;
  window.WT_SFX.wheelSpin();
}

const ALLOWED_REACTIONS = new Set(['🤔', '🔥', '😅', '😎']);
const THINK_PHRASES = ['Hmm… 🤔', 'Chwila… •••', 'Myślę…', 'Wiedziałem!', 'Zaraz…'];
const reactionBubbles = new Map(); // playerId -> { emoji, expiresAt }
let lastPanicState = false;

function getPlayerBubble(p, revealMode, isPanic) {
  const react = reactionBubbles.get(p.id);
  if (react && react.expiresAt > Date.now()) {
    return { text: react.emoji, cls: 'tv-bubble react visible' };
  }
  if (revealMode) {
    if (p.lastCorrect === true) return { text: `🎉 +${p.lastDelta}!`, cls: 'tv-bubble correct visible' };
    if (p.lastCorrect === false) return { text: '😅 Pudło', cls: 'tv-bubble wrong visible' };
    return { text: '⏰ Brak odp.', cls: 'tv-bubble wrong visible' };
  }
  if (room?.phase === 'QUESTION' || room?.phase === 'LOCKED') {
    if (p.answered) return { text: '🔒 Gotowy!', cls: 'tv-bubble locked visible' };
    if (isPanic) return { text: '💦 Szybko!', cls: 'tv-bubble panic visible' };
    const idx = p.name.length % THINK_PHRASES.length;
    return { text: THINK_PHRASES[idx], cls: 'tv-bubble visible' };
  }
  return { text: '', cls: 'tv-bubble' };
}

function getPlayerAnimState(p, revealMode, isPanic) {
  if (revealMode) {
    return p.lastCorrect === true ? 'state-correct' : 'state-wrong';
  }
  if (room?.phase === 'QUESTION' || room?.phase === 'LOCKED') {
    if (p.answered) return 'state-locked';
    return isPanic ? 'state-panic' : 'state-thinking';
  }
  return '';
}

function getConnIndicator(p) {
  if (!p.connected) return { cls: 'bad', title: 'Rozłączony' };
  if (p.isHostPlayer) return { cls: 'good', title: 'Host (lokalnie)' };
  if (typeof p.pingMs !== 'number') return { cls: 'good', title: 'Połączony' };
  if (p.pingMs <= 160) return { cls: 'good', title: `Połączenie dobre (${p.pingMs} ms)` };
  if (p.pingMs <= 450) return { cls: 'warn', title: `Połączenie średnie (${p.pingMs} ms)` };
  return { cls: 'bad', title: `Wysokie opóźnienie (${p.pingMs} ms)` };
}

function renderPlayerPodiums(containerId, players, allowKick = false, revealMode = false) {
  const el = document.getElementById(containerId);
  el.classList.add('tv-stage');
  const isPanic = room?.phase === 'QUESTION' && room?.endsAt && (room.endsAt - Date.now()) <= 5000;
  lastPanicState = Boolean(isPanic);
  const inGame = room && room.phase !== 'LOBBY';

  el.innerHTML = players.map((p) => {
    const bubble = getPlayerBubble(p, revealMode, isPanic);
    const animState = getPlayerAnimState(p, revealMode, isPanic);
    const cls = ['podium-unit', animState, !p.connected ? 'offline' : ''].filter(Boolean).join(' ');
    const conn = getConnIndicator(p);
    const canKickThis = allowKick && !(inGame && p.isHostPlayer);
    const deltaHtml = revealMode
      ? `<div style="margin-top:5px;font-size:0.8rem;font-weight:900;color:${p.lastCorrect ? '#98f033' : '#fb7185'};">${p.lastCorrect === true ? `+${p.lastDelta} pkt` : '0 pkt'}</div>`
      : '';
    return `
      <div class="${cls}" data-pid="${escapeHtml(p.id)}" style="--podium-color:${escapeHtml(p.color)}">
        ${canKickThis ? `<button class="kick-btn" data-kick="${escapeHtml(p.id)}" title="${inGame ? 'Usuń gracza z aktywnej rundy' : 'Usuń gracza'}">×</button>` : ''}
        <div class="${bubble.cls}">${escapeHtml(bubble.text)}</div>
        <div class="tv-avatar-wrap">${renderAvatarHtml(p.avatar, 74)}</div>
        <div class="tv-desk">
          <div class="tv-buzzer"></div>
          <div class="player-name" style="margin-top:0;"><span class="conn-dot ${conn.cls}" title="${escapeHtml(conn.title)}"></span>${escapeHtml(p.name)}</div>
          <div class="tv-led">${p.score}</div>
          ${typeof p.lives === 'number' && room?.settings?.modeId === 'survival' ? `<div class="lives-row">${p.lives > 0 ? '❤️'.repeat(p.lives) : '💔'}</div>` : ''}
          ${deltaHtml}
          ${p.streak >= 2 ? `<div style="margin-top:4px;font-size:0.78rem;color:#fde047;font-weight:800;">🔥 seria ${p.streak}</div>` : ''}
        </div>
      </div>
    `;
  }).join('');

  if (allowKick) {
    el.querySelectorAll('[data-kick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.kick;
        const target = room.players.get(pid);
        if (!target) return;
        if (room.phase !== 'LOBBY' && !confirm(`Usunąć gracza „${target.name}” z aktywnej gry?`)) {
          return;
        }
        if (pid === HOST_PLAYER_ID) {
          hostPlayerState.active = false;
          updateHostPlayerLobbyUi();
        }
        const conn = playerConns.get(pid);
        if (conn) { try { conn.send({ type: 'kicked' }); conn.close(); } catch { /* ignore */ } playerConns.delete(pid); }
        room.players.delete(pid);
        room.answers.delete(pid);
        broadcastRoom();

        if (room.phase === 'QUESTION') {
          const online = Array.from(room.players.values()).filter((pl) => pl.connected);
          if (online.length > 0 && online.every((pl) => room.answers.has(pl.id))) {
            setTimeout(() => lockAndRevealRoom(), 250);
          }
        }
      });
    });
  }
}

function showReactionBubbleOnTv(playerId, emoji) {
  if (!ALLOWED_REACTIONS.has(emoji)) return;
  window.WT_SFX.pop();
  reactionBubbles.set(playerId, { emoji, expiresAt: Date.now() + 1800 });
  document.querySelectorAll(`.podium-unit[data-pid="${CSS.escape(playerId)}"] .tv-bubble`).forEach((b) => {
    b.textContent = emoji;
    b.className = 'tv-bubble react visible';
  });
  setTimeout(() => {
    const entry = reactionBubbles.get(playerId);
    if (entry && entry.expiresAt <= Date.now()) {
      reactionBubbles.delete(playerId);
      if (room?.phase === 'LOBBY') {
        renderPlayerPodiums('lobby-players', makePublicSnapshot().players, true, false);
      } else if (['QUESTION', 'LOCKED', 'REVEAL'].includes(room?.phase)) {
        renderPlayerPodiums('q-players', makePublicSnapshot().players, false, room.phase === 'REVEAL');
      }
    }
  }, 1900);
}

function updateTimerLoop(state) {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (!room || room.phase !== 'QUESTION') return;
    const textEl = document.getElementById('q-timer-text');
    const barEl = document.getElementById('q-timer-bar');
    if (!room.endsAt) {
      textEl.textContent = '∞ bez limitu';
      barEl.style.width = '100%';
      barEl.classList.remove('urgent');
      return;
    }
    const totalMs = (room.currentWheel?.timeLimitOverride || state.question?.timeLimitSec || 20) * 1000;
    const remMs = Math.max(0, room.endsAt - Date.now());
    const remSec = Math.ceil(remMs / 1000);
    const isPanic = remSec <= 5 && remSec > 0;
    textEl.textContent = `${remSec}s`;
    barEl.style.width = `${Math.max(0, Math.min(100, (remMs / totalMs) * 100))}%`;
    barEl.classList.toggle('urgent', isPanic);
    if (isPanic !== lastPanicState) {
      lastPanicState = isPanic;
      renderPlayerPodiums('q-players', makePublicSnapshot().players, false, false);
    }
    if (isPanic && remSec !== lastTickSecond) {
      lastTickSecond = remSec;
      window.WT_SFX.tick();
    }
  }, 120);
}

function updateStartButtonState() {
  if (!els.btnStart || !room) return;
  const count = room.players.size;
  if (!room.ready) {
    els.btnStart.disabled = true;
    els.btnStart.textContent = '⏳ Łączenie pokoju…';
  } else if (count === 0) {
    els.btnStart.disabled = true;
    els.btnStart.textContent = '⏳ Czekamy na graczy (0)';
  } else {
    els.btnStart.disabled = false;
    els.btnStart.textContent = `🎬 Start Turnieju (${count} ${count === 1 ? 'gracz' : 'graczy'})`;
  }
}

function renderRoom(state) {
  els.hdrRoom.classList.remove('hidden');
  els.hdrRoom.textContent = `Kod: ${state.code}`;
  if (state.roundIndex >= 0 && state.totalRounds > 0) {
    els.hdrRound.classList.remove('hidden');
    els.hdrRound.textContent = `Runda ${state.roundIndex + 1}/${state.totalRounds}`;
  } else {
    els.hdrRound.classList.add('hidden');
  }

  if (state.phase === 'LOBBY') {
    showView('lobby');
    document.getElementById('lobby-code').textContent = state.code;
    document.getElementById('lobby-count').textContent = String(state.players.length);
    document.getElementById('lobby-empty').classList.toggle('hidden', state.players.length > 0);
    renderPlayerPodiums('lobby-players', state.players, true, false);
    updateStartButtonState();
  } else if (state.phase === 'WHEEL') {
    showView('wheel');
    document.getElementById('wheel-round-num').textContent = `${state.roundIndex + 1}/${state.totalRounds}`;
    if (lastPhase !== 'WHEEL' || lastRoundIndex !== state.roundIndex) {
      document.getElementById('wheel-badge').textContent = 'Kręcimy kołem…';
      document.getElementById('wheel-desc').textContent = '';
      setTimeout(() => spinWheelTo(state.wheelIndex, WHEEL_SEGMENTS), 80);
      setTimeout(() => {
        if (room?.phase === 'WHEEL' && room?.currentWheel) {
          document.getElementById('wheel-badge').textContent = `${room.currentWheel.label} (${room.currentWheel.shortLabel})`;
          document.getElementById('wheel-desc').textContent = room.currentWheel.description;
        }
      }, 3950);
    }
  } else if (['QUESTION', 'LOCKED', 'REVEAL'].includes(state.phase)) {
    showView('question');
    const q = state.question;
    if (state.phase === 'QUESTION' && lastPhase !== 'QUESTION') {
      lastTickSecond = null;
      window.WT_SFX.questionStart();
    }
    document.getElementById('q-category').textContent = `${q.packIcon || '❓'} ${q.packName || q.category}`;
    const qModEl = document.getElementById('q-modifier');
    if (state.isFinalRound) {
      qModEl.textContent = '🔥 FINAŁ ×2!';
      qModEl.className = 'badge final-x2-pill';
    } else {
      qModEl.textContent = `🎡 ${state.wheel?.label || 'Klasyk'} (${state.wheel?.shortLabel || '×1'})`;
      qModEl.className = 'badge badge-gold';
    }
    document.getElementById('q-type-badge').textContent = TYPE_LABELS[q.type] || q.type;
    document.getElementById('q-progress').textContent = `${state.answeredCount} / ${state.totalPlayers} odpowiedziało`;
    document.getElementById('q-prompt').textContent = q.prompt;
    document.getElementById('q-media').innerHTML = renderMediaHtml(q.media);

    const optsEl = document.getElementById('q-options');
    const hintEl = document.getElementById('q-special-hint');
    const explEl = document.getElementById('q-explanation');
    const isReveal = state.phase === 'REVEAL';
    const hostCompeting = hostPlayerState.active && room?.players.has(HOST_PLAYER_ID);
    const hostCanPick = hostCompeting && state.phase === 'QUESTION' && !room.answers.has(HOST_PLAYER_ID);

    if (q.type === 'mcq' && Array.isArray(q.options)) {
      hintEl.classList.add('hidden');
      optsEl.classList.remove('hidden');
      const totalAns = state.reveal?.totalAnswered || 0;
      optsEl.innerHTML = q.options.map((label, idx) => {
        let cls = `option-tile opt-${idx}${hostCanPick ? ' hp-clickable' : ''}`;
        let pctHtml = '';
        if (isReveal) {
          const isCorr = idx === state.reveal.correctAnswer;
          cls += isCorr ? ' correct' : ' dimmed';
          const count = Number(state.reveal.distribution?.[String(idx)] || 0);
          const pct = totalAns ? Math.round((count / totalAns) * 100) : 0;
          pctHtml = `<span class="option-pct">${isCorr ? '✓ ' : ''}${pct}%</span>`;
        }
        if (hostCanPick) {
          return `<button type="button" class="${cls}" data-hp-opt="${idx}"><span class="option-letter">${LETTERS[idx]}</span><span>${escapeHtml(label)}</span></button>`;
        }
        return `<div class="${cls}"><span class="option-letter">${LETTERS[idx]}</span><span>${escapeHtml(label)}</span>${pctHtml}</div>`;
      }).join('');
      if (hostCanPick) {
        optsEl.querySelectorAll('[data-hp-opt]').forEach((b) => {
          b.addEventListener('click', () => submitHostAnswer(Number(b.dataset.hpOpt)));
        });
      }
    } else if (q.type === 'true_false') {
      hintEl.classList.add('hidden');
      optsEl.classList.remove('hidden');
      optsEl.innerHTML = [true, false].map((val, idx) => {
        let cls = `option-tile opt-${idx}${hostCanPick ? ' hp-clickable' : ''}`;
        let pctHtml = '';
        if (isReveal) {
          const isCorr = val === state.reveal.correctAnswer;
          cls += isCorr ? ' correct' : ' dimmed';
          const count = Number(state.reveal.distribution?.[String(val)] || 0);
          const totalAns = state.reveal?.totalAnswered || 0;
          const pct = totalAns ? Math.round((count / totalAns) * 100) : 0;
          pctHtml = `<span class="option-pct">${isCorr ? '✓ ' : ''}${pct}%</span>`;
        }
        if (hostCanPick) {
          return `<button type="button" class="${cls}" data-hp-tf="${val}"><span class="option-letter">${val ? 'P' : 'F'}</span><span>${val ? 'Prawda' : 'Fałsz'}</span></button>`;
        }
        return `<div class="${cls}"><span class="option-letter">${val ? 'P' : 'F'}</span><span>${val ? 'Prawda' : 'Fałsz'}</span>${pctHtml}</div>`;
      }).join('');
      if (hostCanPick) {
        optsEl.querySelectorAll('[data-hp-tf]').forEach((b) => {
          b.addEventListener('click', () => submitHostAnswer(b.dataset.hpTf === 'true'));
        });
      }
    } else if (q.type === 'order') {
      optsEl.classList.add('hidden');
      hintEl.classList.remove('hidden');
      hintEl.innerHTML = isReveal
        ? `<strong>Poprawna kolejność:</strong> ${state.reveal.correctAnswer.map((s, i) => `${i + 1}. ${escapeHtml(s)}`).join(' → ')}`
        : `📱 <strong>Gracze układają kolejność na telefonach!</strong>`;
    } else if (q.type === 'numeric') {
      optsEl.classList.add('hidden');
      hintEl.classList.remove('hidden');
      hintEl.innerHTML = isReveal
        ? `<strong>Poprawna odpowiedź:</strong> ${state.reveal.correctAnswer} ${escapeHtml(q.unit || '')}${q.tolerance ? ` (tolerancja ±${q.tolerance})` : ''}`
        : `📱 <strong>Gracze wpisują liczbę na telefonach!</strong>`;
    } else {
      optsEl.classList.add('hidden');
      hintEl.classList.remove('hidden');
      hintEl.innerHTML = isReveal
        ? `<strong>Akceptowane odpowiedzi:</strong> ${(state.reveal.acceptedAnswers || []).map(escapeHtml).join(', ')}`
        : `📱 <strong>Gracze wpisują odpowiedź na telefonach!</strong>`;
    }

    if (isReveal) {
      explEl.classList.remove('hidden');
      explEl.innerHTML = `<strong>Ciekawostka:</strong> ${escapeHtml(state.reveal?.explanation || '')}`;
      const rankEl = document.getElementById('q-ranking');
      if (rankEl && Array.isArray(state.players) && state.players.length > 0) {
        rankEl.classList.remove('hidden');
        const ansMap = state.reveal?.answersByPlayer || {};
        const rows = state.players.map((p, idx) => {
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
        rankEl.innerHTML = `<div class="mini-rank-title"><span>🏆 Aktualny ranking</span><span>Po pytaniu ${state.roundIndex + 1}/${state.totalRounds}</span></div><div class="mini-rank-list">${rows}</div>`;
      }
      if (lastPhase !== 'REVEAL') {
        if (hostCompeting) {
          const meHost = room.players.get(HOST_PLAYER_ID);
          const mySub = room.answers.get(HOST_PLAYER_ID);
          if (meHost) {
            trackAchievementEvent('answer_result', {
              correct: meHost.lastCorrect === true,
              streak: meHost.streak || 0,
              delta: meHost.lastDelta || 0,
              isFinalRound: Boolean(state.isFinalRound),
              elapsedMs: mySub?.elapsedMs || 0,
            });
          }
        }
        const anyCorrect = (state.reveal?.correctCount || 0) > 0;
        if (anyCorrect) {
          window.WT_SFX.correct();
          window.WT_VFX?.confetti({ count: 65 });
          window.WT_VFX?.flash('correct');
        } else {
          window.WT_SFX.wrong();
          window.WT_VFX?.flash('wrong');
          window.WT_VFX?.shake(document.getElementById('view-question'));
        }
      }
    } else {
      explEl.classList.add('hidden');
      document.getElementById('q-ranking')?.classList.add('hidden');
    }

    const hideSkipForFairPlay = hostCompeting && Boolean(room.endsAt);
    document.getElementById('btn-skip').classList.toggle('hidden', state.phase !== 'QUESTION' || hideSkipForFairPlay);
    document.getElementById('btn-leaderboard').classList.toggle('hidden', !isReveal || state.roundIndex + 1 >= state.totalRounds);
    const btnNext = document.getElementById('btn-next-round');
    btnNext.classList.toggle('hidden', !isReveal);
    const baseNextLabel = state.roundIndex + 1 >= state.totalRounds ? '🏆 Zobacz podium' : '➡ Następna runda';
    btnNext.textContent = baseNextLabel;

    if (isReveal && lastPhase !== 'REVEAL' && room.settings?.autoNext) {
      startAutoAdvance(btnNext, baseNextLabel, 5, goNextRound);
    } else if (!isReveal) {
      clearAutoAdvance();
    }

    renderPlayerPodiums('q-players', state.players, true, isReveal);
    renderHostAnswerPad(state);
    updateTimerLoop(state);
  } else if (state.phase === 'LEADERBOARD') {
    showView('leaderboard');
    const lbNextBtn = document.getElementById('btn-lb-next');
    lbNextBtn.textContent = '➡ Następna runda';
    if (lastPhase !== 'LEADERBOARD' && room.settings?.autoNext) {
      startAutoAdvance(lbNextBtn, '➡ Następna runda', 5, goNextRound);
    }
    document.getElementById('lb-list').innerHTML = state.players.map((p, idx) => `
      <div class="leader-row rank-${idx + 1}">
        <div class="leader-rank">${idx + 1}</div>
        <div style="font-size:1.6rem;">${renderAvatarHtml(p.avatar, 44)}</div>
        <div style="flex:1;">
          <div style="font-weight:900;font-size:1.1rem;">${escapeHtml(p.name)}</div>
          <div class="muted" style="font-size:0.85rem;">${p.lastDelta ? `+${p.lastDelta} pkt w ostatniej rundzie` : '0 pkt w ostatniej rundzie'}${p.streak >= 2 ? ` • 🔥 ${p.streak}` : ''}</div>
        </div>
        <div class="player-score">${p.score} pkt</div>
      </div>
    `).join('');
  } else if (state.phase === 'FINAL_PODIUM') {
    clearAutoAdvance();
    showView('podium');
    const top = state.players;
    if (lastPhase !== 'FINAL_PODIUM') {
      window.WT_SFX.fanfare();
      window.WT_VFX?.victoryRain();
      const modeObj = findGameMode(room.settings?.modeId);
      const records = recordTournamentResults(top, modeObj?.name || 'ŻABQUIZ', state.totalRounds || 10);
      renderPodiumHof(records);
      trackAchievementEvent('game_start', { mode: 'host', lobbySize: top.length });
      if (hostPlayerState.active) {
        const myRank = top.findIndex((p) => p.isHostPlayer) + 1;
        const meObj = top.find((p) => p.isHostPlayer);
        if (meObj) {
          trackAchievementEvent('avatar_pick', { avatar: meObj.avatar });
          trackAchievementEvent('game_finish', {
            rank: myRank || 99,
            score: meObj.score || 0,
            lobbySize: top.length,
            perfect: (state.totalRounds >= 3) && ((meObj.correctCount || 0) === state.totalRounds),
          });
        }
      }
    }
    const awardsEl = document.getElementById('podium-awards');
    if (awardsEl) {
      const awardsHtml = renderAwardsHtml(top, state.totalRounds || 1);
      awardsEl.innerHTML = awardsHtml;
      awardsEl.classList.toggle('hidden', !awardsHtml);
    }
    const order = [
      top[1] ? { p: top[1], cls: 'second', medal: '🥈' } : null,
      top[0] ? { p: top[0], cls: 'first', medal: '🥇' } : null,
      top[2] ? { p: top[2], cls: 'third', medal: '🥉' } : null,
    ];
    document.getElementById('podium-top3').innerHTML = order.map((item) => {
      if (!item) return '<div></div>';
      return `
        <div class="podium-col ${item.cls}">
          <div style="font-size:2.4rem;">${item.medal}</div>
          <div style="margin:6px 0;">${renderAvatarHtml(item.p.avatar, 74)}</div>
          <div style="font-weight:900;font-size:1.1rem;">${escapeHtml(item.p.name)}</div>
          <div class="player-score" style="margin-top:8px;">${item.p.score}</div>
        </div>
      `;
    }).join('');
    document.getElementById('podium-rest').innerHTML = top.slice(3).map((p, idx) => `
      <div class="leader-row">
        <div class="leader-rank">${idx + 4}</div>
        <div style="font-size:1.4rem;">${renderAvatarHtml(p.avatar, 38)}</div>
        <div style="flex:1;font-weight:800;">${escapeHtml(p.name)}</div>
        <div class="player-score">${p.score} pkt</div>
      </div>
    `).join('');
  }

  lastPhase = state.phase;
  lastRoundIndex = state.roundIndex;
}

function handlePlayerConnection(conn) {
  let boundPlayerId = null;

  conn.on('data', (msg) => {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'room:join') {
      const cleanName = String(msg.name || '').trim().slice(0, 18);
      if (!cleanName) return conn.send({ type: 'join:err', error: 'Wpisz swój nick.' });

      let finalName = cleanName;
      const existing = new Set(Array.from(room.players.values()).map((p) => p.name.toLowerCase()));
      let suffix = 2;
      while (existing.has(finalName.toLowerCase())) {
        finalName = `${cleanName.slice(0, 15)} #${suffix}`;
        suffix += 1;
      }

      const playerId = makeToken();
      const playerToken = makeToken();
      const safeAvatar = isValidAvatar(msg.avatar) ? msg.avatar : AVATARS[room.players.size % AVATARS.length];
      const player = {
        id: playerId,
        token: playerToken,
        name: finalName,
        avatar: safeAvatar,
        color: getAvatarColor(safeAvatar, room.players.size),
        score: 0,
        streak: 0,
        connected: true,
        lastDelta: 0,
        lastCorrect: null,
      };
      boundPlayerId = playerId;
      room.players.set(playerId, player);
      playerConns.set(playerId, conn);

      conn.send({
        type: 'join:ok',
        player: { id: player.id, name: player.name, avatar: player.avatar, color: player.color, score: player.score },
        playerToken,
        state: makePublicSnapshot(),
      });
      window.WT_SFX.playerJoin();
      broadcastRoom();
    } else if (msg.type === 'room:reconnect') {
      const player = Array.from(room.players.values()).find((p) => p.token === msg.playerToken);
      if (!player) return conn.send({ type: 'join:err', error: 'Nie znaleziono Twojej sesji w tym pokoju.' });
      boundPlayerId = player.id;
      player.connected = true;
      playerConns.set(player.id, conn);
      conn.send({
        type: 'join:ok',
        player: { id: player.id, name: player.name, avatar: player.avatar, color: player.color, score: player.score },
        playerToken: player.token,
        state: makePublicSnapshot(),
      });
      broadcastRoom();
    } else if (msg.type === 'player:answer' && boundPlayerId) {
      if (room.phase !== 'QUESTION') {
        return conn.send({ type: 'answer:ack', ok: false, error: 'Runda nie przyjmuje teraz odpowiedzi.' });
      }
      if (room.answers.has(boundPlayerId)) {
        return conn.send({ type: 'answer:ack', ok: true, duplicate: true });
      }
      const currentQ = room.questions[room.roundIndex];
      const elapsedMs = Date.now() - (room.questionStartedAt || Date.now());
      const res = evaluateAnswer(currentQ, msg.answer);
      room.answers.set(boundPlayerId, {
        answer: msg.answer,
        isCorrect: res.isCorrect,
        accuracy: res.accuracy,
        elapsedMs,
      });
      conn.send({ type: 'answer:ack', ok: true });
      window.WT_SFX.lock();
      broadcastRoom();

      const online = Array.from(room.players.values()).filter((p) => p.connected);
      if (online.length > 0 && online.every((p) => room.answers.has(p.id))) {
        setTimeout(() => lockAndRevealRoom(), 300);
      }
    } else if (msg.type === 'player:react' && boundPlayerId) {
      showReactionBubbleOnTv(boundPlayerId, String(msg.emoji || ''));
    } else if (msg.type === 'pong' && boundPlayerId && typeof msg.ts === 'number') {
      const p = room?.players.get(boundPlayerId);
      if (p) {
        p.pingMs = Math.max(1, Math.min(9999, Date.now() - msg.ts));
        const info = getConnIndicator(p);
        document.querySelectorAll(`.podium-unit[data-pid="${CSS.escape(boundPlayerId)}"] .conn-dot`).forEach((dot) => {
          dot.className = `conn-dot ${info.cls}`;
          dot.title = info.title;
        });
      }
    }
  });

  conn.on('close', () => {
    if (boundPlayerId && room.players.has(boundPlayerId)) {
      const pl = room.players.get(boundPlayerId);
      pl.connected = false;
      pl.pingMs = null;
      playerConns.delete(boundPlayerId);
      broadcastRoom();
    }
  });
}

// Lightweight 4s ping heartbeat to keep connection quality dots accurate
setInterval(() => {
  if (!room || playerConns.size === 0) return;
  const ts = Date.now();
  for (const conn of playerConns.values()) {
    if (conn.open) {
      try { conn.send({ type: 'ping', ts }); } catch { /* ignore */ }
    }
  }
}, 4000);

let selectedModeId = 'classic';

function readSettings() {
  return {
    modeId: selectedModeId,
    count: Number(document.getElementById('cfg-count').value) || 10,
    difficulty: document.getElementById('cfg-diff').value || 'all',
    categories: Array.from(document.querySelectorAll('#cfg-cats .chip.active')).map((b) => b.dataset.cat),
    useWheel: document.getElementById('cfg-wheel').checked,
    noTimer: document.getElementById('cfg-notimer').checked,
    autoNext: Boolean(document.getElementById('cfg-auto-next')?.checked),
  };
}

function createHostPeer() {
  clearRoomTimer();
  const prevSeen = room?.seenMap || {};
  for (const conn of playerConns.values()) {
    try { conn.close(); } catch { /* ignore */ }
  }
  playerConns.clear();
  if (hostRelay) {
    try { hostRelay.destroy(); } catch { /* ignore */ }
    hostRelay = null;
  }
  if (peer) {
    try { peer.destroy(); } catch { /* ignore */ }
    peer = null;
  }

  els.btnStart.disabled = true;
  els.connStatus.textContent = 'Łączenie pokoju…';
  els.connStatus.classList.remove('badge-coral');
  els.connStatus.classList.add('badge-lime');
  els.err.classList.add('hidden');

  const code = generateRoomCode(5);
  room = {
    code,
    ready: false,
    phase: 'LOBBY',
    roundIndex: -1,
    questions: [],
    settings: readSettings(),
    seenMap: prevSeen,
    currentWheel: WHEEL_SEGMENTS[0],
    currentWheelIndex: 0,
    endsAt: null,
    nextAt: null,
    questionStartedAt: null,
    timerId: null,
    players: new Map(),
    answers: new Map(),
  };

  syncHostPlayerToRoom();
  renderRoom(makePublicSnapshot());
  renderQr(code);

  // 1. Primary transport: fast, NAT-proof MQTT-over-WSS relay (EMQX -> HiveMQ)
  let relayReady = false;
  let peerReady = false;

  const updateOpenStatus = (label) => {
    room.ready = true;
    els.connStatus.textContent = `✓ Pokój otwarty (${label}) — czekamy na graczy`;
    els.connStatus.classList.remove('badge-coral');
    els.connStatus.classList.add('badge-lime');
    updateStartButtonState();
    els.err.classList.add('hidden');
  };

  const currentRelay = createHostRelay(code, {
    onOpen: (broker) => {
      if (hostRelay !== currentRelay) return;
      relayReady = true;
      updateOpenStatus(broker.label);
      if (currentRelay.brokerIndex > 0) renderQr(code);
    },
    onConnection: (conn) => {
      if (hostRelay !== currentRelay) return;
      handlePlayerConnection(conn);
    },
    onStatus: (status) => {
      if (hostRelay !== currentRelay) return;
      if (status === 'reconnecting' && !peerReady) {
        els.connStatus.textContent = '↻ Przywracanie połączenia…';
        els.connStatus.classList.remove('badge-lime');
        els.connStatus.classList.add('badge-coral');
      }
    },
    onError: () => {
      if (hostRelay !== currentRelay) return;
      relayReady = false;
      if (!peerReady) {
        els.connStatus.textContent = '⚠ Łączenie zapasowe (P2P)…';
      }
    },
  });
  hostRelay = currentRelay;

  // 2. Secondary fallback transport: PeerJS WebRTC (for networks blocking ports 8084/8884)
  if (typeof window.Peer === 'function') {
    const currentPeer = new window.Peer(`wt-turniej-${code}`, createPeerOptions());
    peer = currentPeer;

    currentPeer.on('open', () => {
      if (peer !== currentPeer) return;
      peerReady = true;
      if (!relayReady) updateOpenStatus('P2P');
    });

    currentPeer.on('connection', (conn) => {
      if (peer !== currentPeer) return;
      handlePlayerConnection(conn);
    });

    currentPeer.on('disconnected', () => {
      if (peer !== currentPeer) return;
      setTimeout(() => {
        if (peer === currentPeer && !currentPeer.destroyed && currentPeer.disconnected) {
          try { currentPeer.reconnect(); } catch { /* ignore */ }
        }
      }, 2000);
    });

    currentPeer.on('error', (err) => {
      if (peer !== currentPeer) return;
      if (err?.type === 'unavailable-id' && !relayReady) {
        currentPeer.destroy();
        createHostPeer();
        return;
      }
      // Only show error if primary WSS relay also failed
      if (!relayReady) {
        els.connStatus.textContent = '⚠ Problem z połączeniem';
        els.connStatus.classList.remove('badge-lime');
        els.connStatus.classList.add('badge-coral');
        showError(formatPeerError(err, 'host'));
      }
    });
  }
}

async function init() {
  drawWheelSvg(WHEEL_SEGMENTS);
  try {
    const bank = await loadQuestionBank();
    questionBank = bank.questions;
    packs = bank.packs;

    const modesEl = document.getElementById('cfg-modes');
    if (modesEl) {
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
          document.getElementById('cfg-wheel').checked = Boolean(m.useWheelDefault);
          const autoNextEl = document.getElementById('cfg-auto-next');
          if (autoNextEl) autoNextEl.checked = selectedModeId === 'blitz';
          if (room) room.settings = readSettings();
        });
      });
    }

    const catsEl = document.getElementById('cfg-cats');
    catsEl.innerHTML = packs.map((p) =>
      `<button type="button" class="chip" data-cat="${escapeHtml(p.id)}">${escapeHtml(p.icon)} ${escapeHtml(p.name)} (${p.count})</button>`
    ).join('');
    catsEl.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        chip.classList.toggle('active');
        if (room) room.settings = readSettings();
      });
    });

    ['cfg-count', 'cfg-diff', 'cfg-wheel', 'cfg-notimer', 'cfg-auto-next'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', () => {
        if (room) room.settings = readSettings();
      });
    });

    createHostPeer();
  } catch (err) {
    showError(err?.message || 'Nie udało się załadować bazy pytań.');
  }
}

let autoAdvanceTimer = null;

function clearAutoAdvance() {
  if (autoAdvanceTimer) {
    clearInterval(autoAdvanceTimer);
    autoAdvanceTimer = null;
  }
  if (room) room.nextAt = null;
}

function startAutoAdvance(btnEl, baseLabel, seconds, onFinish) {
  clearAutoAdvance();
  if (room) room.nextAt = Date.now() + seconds * 1000;
  let left = seconds;
  if (btnEl) btnEl.textContent = `${baseLabel} (${left}s)`;
  autoAdvanceTimer = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      clearAutoAdvance();
      onFinish();
    } else if (btnEl) {
      btnEl.textContent = `${baseLabel} (${left}s)`;
    }
  }, 1000);
}

function renderPodiumHof(records) {
  const el = document.getElementById('podium-hof');
  if (!el) return;
  if (!records || records.length === 0) {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  el.classList.remove('hidden');
  el.innerHTML = renderHallOfFameHtml(records, renderAvatarHtml, { limit: 5, showClear: true });
  el.querySelector('#btn-hof-clear')?.addEventListener('click', () => {
    if (!confirm('Wyczyścić lokalną Salę Chwały?')) return;
    clearHallOfFame();
    renderPodiumHof([]);
  });
}

function startTournament() {
  if (!room || room.players.size === 0) {
    showError('Nie można rozpocząć gry bez graczy! Poczekaj, aż ktoś dołączy, albo kliknij „Dołącz jako gracz”.');
    updateStartButtonState();
    return;
  }
  clearAutoAdvance();
  clearRoomTimer();
  window.WT_SFX.ensure();
  requestHostWakeLock();
  room.settings = readSettings();
  const mode = findGameMode(room.settings.modeId);
  const pool = mode.onlyMedia ? questionBank.filter((q) => Boolean(q.media)) : questionBank;
  const picked = selectQuestions(pool, {
    count: room.settings.count,
    categories: mode.onlyMedia ? null : (room.settings.categories.length ? room.settings.categories : null),
    types: mode.allowedTypes || null,
    difficulty: mode.difficultyOverride || room.settings.difficulty,
    seenMap: room.seenMap,
    progressiveDifficulty: !mode.difficultyOverride,
  });
  const now = Date.now();
  for (const q of picked.questions) room.seenMap[q.id] = now;
  room.questions = picked.questions;
  room.roundIndex = 0;
  room.answers.clear();
  for (const p of room.players.values()) {
    p.score = 0;
    p.streak = 0;
    p.bestStreak = 0;
    p.rankDelta = 0;
    p.correctCount = 0;
    p.answeredCount = 0;
    p.totalCorrectMs = 0;
    p.lives = mode.survivalLives > 0 ? mode.survivalLives : null;
    p.lastDelta = 0;
    p.lastCorrect = null;
  }
  if (room.settings.useWheel) {
    const spin = pickWheelSegment();
    room.currentWheelIndex = spin.index;
    room.currentWheel = spin.segment;
    room.phase = 'WHEEL';
    room.endsAt = null;
    broadcastRoom();
  } else {
    room.currentWheelIndex = 0;
    room.currentWheel = WHEEL_SEGMENTS[0];
    startQuestionPhase();
  }
}

document.getElementById('btn-start').addEventListener('click', startTournament);
document.getElementById('btn-quick-rematch')?.addEventListener('click', startTournament);

document.getElementById('btn-export-text')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const orig = '📋 Kopiuj wyniki';
  if (!room) return;
  const snap = makePublicSnapshot();
  const modeObj = findGameMode(room.settings?.modeId);
  const text = buildResultsText(snap.players, modeObj?.name || 'ŻABQUIZ', snap.totalRounds || 10);
  try {
    await navigator.clipboard.writeText(text);
    flashBtnLabel(btn, '✅ Skopiowano wyniki!', orig);
  } catch {
    prompt('Skopiuj wyniki turnieju:', text);
  }
});

document.getElementById('btn-export-png')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const orig = '🖼️ Pobierz kartę wyników (PNG)';
  if (!room) return;
  try {
    const snap = makePublicSnapshot();
    const modeObj = findGameMode(room.settings?.modeId);
    const blob = await exportResultsPng(snap.players, modeObj?.name || 'ŻABQUIZ', snap.totalRounds || 10);
    if (!blob) throw new Error('Brak obrazu');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zabquiz-wyniki-${room.code.toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    flashBtnLabel(btn, '✅ Pobrano PNG!', orig);
  } catch {
    flashBtnLabel(btn, '⚠ Błąd eksportu', orig);
  }
});

document.getElementById('btn-begin-round').addEventListener('click', () => {
  window.WT_SFX.ensure();
  if (room?.phase === 'WHEEL') startQuestionPhase();
});
document.getElementById('btn-skip').addEventListener('click', () => {
  if (hostPlayerState.active && room?.players.has(HOST_PLAYER_ID) && room?.endsAt) return;
  lockAndRevealRoom();
});
document.getElementById('btn-leaderboard').addEventListener('click', () => {
  clearAutoAdvance();
  room.phase = 'LEADERBOARD';
  room.endsAt = null;
  room.nextAt = room.settings?.autoNext ? Date.now() + 5000 : null;
  broadcastRoom();
});

function goNextRound() {
  clearAutoAdvance();
  if (room.roundIndex + 1 >= room.questions.length) {
    room.phase = 'FINAL_PODIUM';
    room.endsAt = null;
    broadcastRoom();
    return;
  }
  room.roundIndex += 1;
  if (room.settings.useWheel) {
    const spin = pickWheelSegment();
    room.currentWheelIndex = spin.index;
    room.currentWheel = spin.segment;
    room.phase = 'WHEEL';
    room.endsAt = null;
    broadcastRoom();
  } else {
    startQuestionPhase();
  }
}

document.getElementById('btn-next-round').addEventListener('click', goNextRound);
document.getElementById('btn-lb-next').addEventListener('click', goNextRound);
document.getElementById('btn-play-again').addEventListener('click', () => {
  clearAutoAdvance();
  clearRoomTimer();
  room.phase = 'LOBBY';
  room.roundIndex = -1;
  room.answers.clear();
  room.endsAt = null;
  for (const p of room.players.values()) {
    p.score = 0; p.streak = 0; p.bestStreak = 0; p.rankDelta = 0; p.correctCount = 0; p.answeredCount = 0; p.totalCorrectMs = 0; p.lastDelta = 0; p.lastCorrect = null;
  }
  broadcastRoom();
});

// =========================================================================
// Host + Player in-window mode (PC & mobile) + Screen Wake Lock
// =========================================================================
const HOST_PLAYER_ID = 'host_local_player';
let hostPlayerState = {
  active: false,
  name: localStorage.getItem('wt_host_player_name') || '',
  avatar: localStorage.getItem('wt_host_player_avatar') || CHARACTER_AVATARS[0].id,
};
let hostPadRoundKey = '';
let hostOrderPicks = [];
let hostWakeLock = null;

async function requestHostWakeLock() {
  try {
    if ('wakeLock' in navigator && !hostWakeLock) {
      hostWakeLock = await navigator.wakeLock.request('screen');
      hostWakeLock.addEventListener('release', () => { hostWakeLock = null; });
    }
  } catch { /* ignore unsupported/denied wakeLock */ }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && room && room.phase !== 'FINAL_PODIUM') {
    requestHostWakeLock();
  }
});

function syncHostPlayerToRoom() {
  if (!room) return;
  if (!hostPlayerState.active) {
    room.players.delete(HOST_PLAYER_ID);
    room.answers.delete(HOST_PLAYER_ID);
    return;
  }
  const existing = room.players.get(HOST_PLAYER_ID);
  if (existing) {
    existing.name = hostPlayerState.name;
    existing.avatar = hostPlayerState.avatar;
    existing.connected = true;
    existing.color = getAvatarColor(hostPlayerState.avatar, 0);
  } else {
    room.players.set(HOST_PLAYER_ID, {
      id: HOST_PLAYER_ID,
      token: 'host_local_token',
      name: hostPlayerState.name,
      avatar: hostPlayerState.avatar,
      color: getAvatarColor(hostPlayerState.avatar, 0),
      score: 0,
      streak: 0,
      connected: true,
      lastDelta: 0,
      lastCorrect: null,
      isHostPlayer: true,
    });
  }
}

function updateHostPlayerLobbyUi() {
  const btn = document.getElementById('btn-hp-toggle');
  const badge = document.getElementById('hp-status-badge');
  const nameIn = document.getElementById('hp-name');
  if (!btn || !badge || !nameIn) return;
  if (hostPlayerState.active) {
    btn.textContent = '✕ Opuść grę';
    btn.className = 'btn btn-danger btn-sm';
    badge.textContent = `✓ Grasz jako: ${hostPlayerState.name}`;
    badge.className = 'badge badge-lime';
  } else {
    btn.textContent = '🎮 Dołącz jako gracz';
    btn.className = 'btn btn-gold btn-sm';
    badge.className = 'badge hidden';
  }
}

function initHostPlayerControls() {
  const strip = document.getElementById('hp-avatars');
  const nameIn = document.getElementById('hp-name');
  const toggleBtn = document.getElementById('btn-hp-toggle');
  if (!strip || !nameIn || !toggleBtn) return;

  nameIn.value = hostPlayerState.name;
  strip.innerHTML = CHARACTER_AVATARS.map((ch) => `
    <button type="button" class="hp-av-btn ${hostPlayerState.avatar === ch.id ? 'active' : ''}" data-hp-av="${ch.id}" style="--char-color:${ch.color}">
      ${renderAvatarHtml(ch.id, 44)}
      <span>${escapeHtml(ch.name)}</span>
    </button>
  `).join('');

  strip.querySelectorAll('.hp-av-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      strip.querySelectorAll('.hp-av-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      hostPlayerState.avatar = btn.dataset.hpAv;
      localStorage.setItem('wt_host_player_avatar', hostPlayerState.avatar);
      if (hostPlayerState.active) {
        syncHostPlayerToRoom();
        broadcastRoom();
      }
    });
  });

  toggleBtn.addEventListener('click', () => {
    window.WT_SFX.ensure();
    requestHostWakeLock();
    if (hostPlayerState.active) {
      hostPlayerState.active = false;
      syncHostPlayerToRoom();
      updateHostPlayerLobbyUi();
      broadcastRoom();
      return;
    }
    const cleanName = nameIn.value.trim().slice(0, 18) || 'Host';
    nameIn.value = cleanName;
    hostPlayerState.name = cleanName;
    hostPlayerState.active = true;
    localStorage.setItem('wt_host_player_name', cleanName);
    syncHostPlayerToRoom();
    updateHostPlayerLobbyUi();
    broadcastRoom();
  });

  updateHostPlayerLobbyUi();
}

function submitHostAnswer(answer) {
  if (!room || !hostPlayerState.active || !room.players.has(HOST_PLAYER_ID)) return;
  if (room.phase !== 'QUESTION' || room.answers.has(HOST_PLAYER_ID)) return;
  window.WT_SFX.lock();
  const currentQ = room.questions[room.roundIndex];
  const elapsedMs = Date.now() - (room.questionStartedAt || Date.now());
  const res = evaluateAnswer(currentQ, answer);
  room.answers.set(HOST_PLAYER_ID, {
    answer,
    isCorrect: res.isCorrect,
    accuracy: res.accuracy,
    elapsedMs,
  });
  broadcastRoom();

  const online = Array.from(room.players.values()).filter((p) => p.connected);
  if (online.length > 0 && online.every((p) => room.answers.has(p.id))) {
    setTimeout(() => lockAndRevealRoom(), 300);
  }
}

function renderHostAnswerPad(state) {
  const pad = document.getElementById('q-host-answer');
  if (!pad) return;
  const active = hostPlayerState.active && room?.players.has(HOST_PLAYER_ID);
  if (!active || state.phase !== 'QUESTION' || !state.question) {
    pad.classList.add('hidden');
    pad.innerHTML = '';
    hostPadRoundKey = '';
    return;
  }

  const q = state.question;
  const already = room.answers.has(HOST_PLAYER_ID);
  const usesMainTiles = (q.type === 'mcq' && Array.isArray(q.options)) || q.type === 'true_false';

  // For A–D and Prawda/Fałsz, main #q-options tiles are directly clickable — no duplicate pad!
  if (usesMainTiles && !already) {
    pad.classList.add('hidden');
    pad.innerHTML = '';
    hostPadRoundKey = '';
    return;
  }

  pad.classList.remove('hidden');
  const key = `${state.code}-${state.roundIndex}-${already ? 'done' : 'open'}`;
  if (key === hostPadRoundKey) return;
  hostPadRoundKey = key;

  if (already) {
    pad.innerHTML = `<div class="hp-locked">✓ Twoja odpowiedź zapisana (${escapeHtml(hostPlayerState.name)}) — czekamy na resztę graczy!</div>`;
    return;
  }

  const head = `<div class="hp-pad-head"><span>🎮 Twoja odpowiedź: ${escapeHtml(hostPlayerState.name)}</span><span class="muted" style="font-size:0.78rem;">Wybór jest ukryty przed innymi</span></div>`;

  if (q.type === 'numeric') {
    pad.innerHTML = `${head}
      <form id="hp-num-form" style="display:flex;gap:10px;flex-wrap:wrap;">
        <input id="hp-num-in" class="input" type="number" step="any" placeholder="Wpisz liczbę…" style="flex:1;min-width:150px;" required />
        <button type="submit" class="btn btn-primary btn-sm" style="min-height:46px;padding:0 20px;">Wyślij</button>
      </form>`;
    document.getElementById('hp-num-form').addEventListener('submit', (e) => {
      e.preventDefault();
      submitHostAnswer(Number(document.getElementById('hp-num-in').value));
    });
  } else if (q.type === 'order' && Array.isArray(q.items)) {
    hostOrderPicks = [];
    pad.innerHTML = `${head}
      <div class="order-list" id="hp-order-list" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        ${q.items.map((item) => `<button type="button" class="chip" data-hp-ord="${escapeHtml(item)}">${escapeHtml(item)}</button>`).join('')}
      </div>
      <div id="hp-order-preview" class="muted" style="font-size:0.86rem;margin-bottom:10px;">Klikaj elementy w odpowiedniej kolejności.</div>
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn btn-secondary btn-sm" id="hp-ord-clear">Wyczyść</button>
        <button type="button" class="btn btn-primary btn-sm" id="hp-ord-send" disabled>Wyślij kolejność</button>
      </div>`;
    const list = pad.querySelector('#hp-order-list');
    const prev = pad.querySelector('#hp-order-preview');
    const sendBtn = pad.querySelector('#hp-ord-send');
    const refresh = () => {
      prev.textContent = hostOrderPicks.length ? hostOrderPicks.map((v, i) => `${i + 1}. ${v}`).join(' → ') : 'Klikaj elementy w odpowiedniej kolejności.';
      sendBtn.disabled = hostOrderPicks.length !== q.items.length;
    };
    list.querySelectorAll('[data-hp-ord]').forEach((b) => {
      b.addEventListener('click', () => {
        const val = b.dataset.hpOrd;
        const pos = hostOrderPicks.indexOf(val);
        if (pos >= 0) {
          hostOrderPicks.splice(pos, 1);
          b.classList.remove('active');
        } else {
          hostOrderPicks.push(val);
          b.classList.add('active');
        }
        refresh();
      });
    });
    pad.querySelector('#hp-ord-clear').addEventListener('click', () => {
      hostOrderPicks = [];
      list.querySelectorAll('[data-hp-ord]').forEach((b) => b.classList.remove('active'));
      refresh();
    });
    sendBtn.addEventListener('click', () => submitHostAnswer([...hostOrderPicks]));
  } else {
    pad.innerHTML = `${head}
      <form id="hp-txt-form" style="display:flex;gap:10px;flex-wrap:wrap;">
        <input id="hp-txt-in" class="input" type="text" placeholder="Wpisz odpowiedź…" autocomplete="off" style="flex:1;min-width:160px;" required />
        <button type="submit" class="btn btn-primary btn-sm" style="min-height:46px;padding:0 20px;">Wyślij</button>
      </form>`;
    document.getElementById('hp-txt-form').addEventListener('submit', (e) => {
      e.preventDefault();
      submitHostAnswer(document.getElementById('hp-txt-in').value.trim());
    });
  }
}

document.addEventListener('keydown', (e) => {
  if (!room || room.phase !== 'QUESTION' || !hostPlayerState.active || room.answers.has(HOST_PLAYER_ID)) return;
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  const key = e.key.toLowerCase();
  const map = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
  if (!(key in map)) return;
  const btns = document.querySelectorAll('#q-options button.hp-clickable');
  if (btns[map[key]]) btns[map[key]].click();
});

initHostPlayerControls();
init();
