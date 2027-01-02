import { AVATARS, CHARACTER_AVATARS, renderAvatarHtml, renderMediaHtml } from './js/dataLoader.js';
import { createPeerOptions, normalizeRoomCode, formatPeerError } from './js/peerConfig.js';
import { connectPlayerRelay, WSS_BROKERS } from './js/roomTransport.js';
import { trackAchievementEvent } from './js/achievements.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

let peer = null;
let relayConn = null;
let hostConn = null;
let selectedAvatar = CHARACTER_AVATARS[0].id;
let myPlayer = null;
let myToken = null;
let submittedRound = -1;
let orderPicks = [];
let timerInterval = null;
let currentState = null;

const views = {
  join: document.getElementById('view-join'),
  wait: document.getElementById('view-wait'),
  play: document.getElementById('view-play'),
  result: document.getElementById('view-result'),
  final: document.getElementById('view-final'),
};

function showView(name) {
  Object.entries(views).forEach(([k, el]) => el.classList.toggle('hidden', k !== name));
}

function showError(msg) {
  const el = document.getElementById('join-error');
  el.textContent = msg;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 6000);
}

function vibrate(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* ignore */ }
}

async function requestWakeLock() {
  try { if ('wakeLock' in navigator) await navigator.wakeLock.request('screen'); } catch { /* ignore */ }
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

const charPicker = document.getElementById('char-avatar-picker');
const picker = document.getElementById('avatar-picker');

function clearAvatarActive() {
  charPicker.querySelectorAll('.char-avatar-btn').forEach((b) => b.classList.remove('active'));
  picker.querySelectorAll('.avatar-btn').forEach((b) => b.classList.remove('active'));
}

charPicker.innerHTML = CHARACTER_AVATARS.map((ch, idx) =>
  `<button type="button" class="char-avatar-btn ${idx === 0 ? 'active' : ''}" data-av="${ch.id}" style="--char-color:${ch.color}">
    ${renderAvatarHtml(ch.id, 68)}
    <span>${ch.name}</span>
  </button>`
).join('');
charPicker.querySelectorAll('.char-avatar-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    clearAvatarActive();
    btn.classList.add('active');
    selectedAvatar = btn.dataset.av;
  });
});

picker.innerHTML = AVATARS.map((av) =>
  `<button type="button" class="avatar-btn" data-av="${av}">${av}</button>`
).join('');
picker.querySelectorAll('.avatar-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    clearAvatarActive();
    btn.classList.add('active');
    selectedAvatar = btn.dataset.av;
  });
});

const params = new URLSearchParams(location.search);
const urlCode = params.get('code');
const urlBroker = Math.max(0, Number(params.get('b')) || 0);
if (urlCode) document.getElementById('in-code').value = urlCode.toUpperCase();

function updateScoreBadge(state) {
  if (!myPlayer) return;
  const fresh = state.players.find((p) => p.id === myPlayer.id);
  if (fresh) {
    myPlayer.score = fresh.score;
    const badge = document.getElementById('p-score-badge');
    badge.classList.remove('hidden');
    badge.textContent = `${fresh.score} pkt`;
  }
}

let lastJoinPhase = null;
let lastJoinTickSec = null;

function updateJoinMuteBtn() {
  const b = document.getElementById('btn-join-mute');
  if (b && window.WT_SFX) b.textContent = window.WT_SFX.muted ? '🔇' : '🔊';
}
updateJoinMuteBtn();
document.getElementById('btn-join-mute')?.addEventListener('click', () => {
  window.WT_SFX?.toggleMute();
  updateJoinMuteBtn();
});

let nextTimerInterval = null;

function stopNextTimer() {
  if (nextTimerInterval) {
    clearInterval(nextTimerInterval);
    nextTimerInterval = null;
  }
}

function hideWaitTimer() {
  document.getElementById('wait-timer-wrap')?.classList.add('hidden');
}

function startNextTimerLoop(state, { mode = 'reveal' } = {}) {
  stopNextTimer();
  const isLast = state.roundIndex + 1 >= state.totalRounds;
  const labelPrefix = mode === 'leaderboard'
    ? '➡ Następna runda'
    : (isLast ? '🏆 Wyniki' : '➡ Następne pytanie');

  const textEl = mode === 'leaderboard'
    ? document.getElementById('wait-timer')
    : document.getElementById('res-next-text');
  const trackEl = mode === 'leaderboard'
    ? document.getElementById('wait-timer-track')
    : document.getElementById('res-next-track');
  const barEl = mode === 'leaderboard'
    ? document.getElementById('wait-timer-bar')
    : document.getElementById('res-next-bar');
  const wrapEl = mode === 'leaderboard'
    ? document.getElementById('wait-timer-wrap')
    : document.getElementById('res-next-wrap');

  if (!textEl || !wrapEl) return;
  wrapEl.classList.remove('hidden');

  if (!state.nextAt) {
    if (mode === 'leaderboard') {
      wrapEl.classList.add('hidden');
    } else {
      textEl.textContent = 'Czekamy na hosta…';
      textEl.className = 'badge badge-gold';
      trackEl?.classList.add('hidden');
    }
    return;
  }

  const totalMs = Math.max(1000, state.nextAt - (state.updatedAt || Date.now()));
  trackEl?.classList.remove('hidden');

  const tick = () => {
    const remMs = Math.max(0, state.nextAt - Date.now());
    const remSec = Math.ceil(remMs / 1000);
    if (remMs <= 0) {
      textEl.textContent = isLast && mode !== 'leaderboard' ? '🏆 Ładowanie wyników…' : '➡ Za chwilę start…';
      if (barEl) {
        barEl.style.width = '0%';
        barEl.classList.remove('urgent');
      }
      stopNextTimer();
      return;
    }
    textEl.textContent = `${labelPrefix} za ${remSec}s`;
    textEl.className = 'badge badge-gold';
    if (barEl) {
      const pct = Math.max(0, Math.min(100, (remMs / totalMs) * 100));
      barEl.style.width = `${pct}%`;
      barEl.classList.toggle('urgent', remMs <= 2000);
    }
  };

  tick();
  nextTimerInterval = setInterval(tick, 120);
}

function submitAnswer(answer) {
  if (!hostConn?.open || !currentState || submittedRound === currentState.roundIndex) return;
  try { document.activeElement?.blur(); } catch { /* ignore */ }
  submittedRound = currentState.roundIndex;
  vibrate(35);
  window.WT_SFX.lock();
  hostConn.send({ type: 'player:answer', answer });
  showView('wait');
  document.getElementById('wait-avatar').textContent = '🔒';
  document.getElementById('wait-title').textContent = 'Odpowiedź zapisana!';
  document.getElementById('wait-subtitle').textContent = 'Czekamy na pozostałych graczy…';
  startTimerLoop();
}

function startTimerLoop() {
  if (timerInterval) clearInterval(timerInterval);
  lastJoinTickSec = null;
  const tick = () => {
    if (!currentState || currentState.phase !== 'QUESTION') return;
    const tEl = document.getElementById('play-timer');
    const barEl = document.getElementById('play-timer-bar');
    const waitWrap = document.getElementById('wait-timer-wrap');
    const waitEl = document.getElementById('wait-timer');
    const waitTrack = document.getElementById('wait-timer-track');
    const waitBar = document.getElementById('wait-timer-bar');
    const alreadyAnswered = submittedRound === currentState.roundIndex ||
      Boolean(currentState.players?.find((p) => p.id === myPlayer?.id)?.answered);

    if (!currentState.endsAt) {
      if (tEl) tEl.textContent = '∞';
      if (barEl) barEl.style.width = '100%';
      waitWrap?.classList.add('hidden');
      return;
    }
    const totalMs = (currentState.wheel?.timeLimitOverride || currentState.question?.timeLimitSec || 20) * 1000;
    const remMs = Math.max(0, currentState.endsAt - Date.now());
    const remSec = Math.ceil(remMs / 1000);
    const pct = Math.max(0, Math.min(100, (remMs / totalMs) * 100));

    if (tEl) tEl.textContent = `${remSec}s`;
    if (barEl) {
      barEl.style.width = `${pct}%`;
      barEl.classList.toggle('urgent', remMs <= 5000);
    }

    if (alreadyAnswered && waitWrap && waitEl) {
      waitWrap.classList.remove('hidden');
      waitTrack?.classList.remove('hidden');
      waitEl.textContent = remSec > 0 ? `⏱ Koniec pytania za ${remSec}s` : '⏳ Sprawdzamy odpowiedzi…';
      waitEl.className = remMs <= 5000 ? 'badge badge-coral' : 'badge badge-gold';
      if (waitBar) {
        waitBar.style.width = `${pct}%`;
        waitBar.classList.toggle('urgent', remMs <= 5000);
      }
    }

    if (!alreadyAnswered && remSec <= 5 && remSec > 0 && remSec !== lastJoinTickSec) {
      lastJoinTickSec = remSec;
      window.WT_SFX.tick();
    }
  };
  tick();
  timerInterval = setInterval(tick, 150);
}

let renderedPlayKey = '';

function renderState(state) {
  currentState = state;
  if (!myPlayer) return;
  const prevPhase = lastJoinPhase;
  lastJoinPhase = state.phase;
  updateScoreBadge(state);
  const me = state.players.find((p) => p.id === myPlayer.id);
  document.getElementById('wait-room-badge').textContent = `Pokój: ${state.code}`;

  if (state.phase === 'LOBBY') {
    submittedRound = -1;
    renderedPlayKey = '';
    stopNextTimer();
    hideWaitTimer();
    showView('wait');
    document.getElementById('wait-avatar').innerHTML = renderAvatarHtml(myPlayer.avatar, 86);
    document.getElementById('wait-title').textContent = `Hej, ${myPlayer.name}!`;
    document.getElementById('wait-subtitle').textContent = `W pokoju jest ${state.players.length} graczy. Czekamy na start.`;
  } else if (state.phase === 'WHEEL') {
    renderedPlayKey = '';
    stopNextTimer();
    hideWaitTimer();
    showView('wait');
    document.getElementById('wait-avatar').textContent = '🎡';
    document.getElementById('wait-title').textContent = `Runda ${state.roundIndex + 1}`;
    document.getElementById('wait-subtitle').textContent = 'Koło Fortuny losuje modyfikator — spójrz na ekran hosta!';
  } else if (state.phase === 'QUESTION') {
    stopNextTimer();
    if (me?.answered || submittedRound === state.roundIndex) {
      renderedPlayKey = '';
      showView('wait');
      document.getElementById('wait-avatar').innerHTML = `<span class="res-avatar-stage state-thinking">${renderAvatarHtml(myPlayer.avatar, 86)}</span>`;
      document.getElementById('wait-title').textContent = 'Odpowiedź zapisana!';
      document.getElementById('wait-subtitle').textContent = `${state.answeredCount} / ${state.totalPlayers} graczy odpowiedziało.`;
      startTimerLoop();
      return;
    }
    hideWaitTimer();
    if (prevPhase !== 'QUESTION') window.WT_SFX.questionStart();
    showView('play');
    const playKey = `${state.code}-${state.roundIndex}`;
    if (renderedPlayKey === playKey) {
      startTimerLoop();
      return;
    }
    renderedPlayKey = playKey;
    const q = state.question;
    const playModEl = document.getElementById('play-mod');
    if (state.isFinalRound) {
      playModEl.textContent = '🔥 FINAŁ ×2!';
      playModEl.className = 'badge final-x2-pill';
    } else {
      playModEl.textContent = `🎡 ${state.wheel?.shortLabel || '×1'}`;
      playModEl.className = 'badge badge-gold';
    }
    document.getElementById('play-prompt').textContent = q.prompt;
    document.getElementById('play-media').innerHTML = renderMediaHtml(q.media);
    const area = document.getElementById('play-input-area');

    if (q.type === 'mcq' && Array.isArray(q.options)) {
      area.innerHTML = `<div class="options-grid">${q.options.map((opt, idx) =>
        `<button type="button" class="option-tile opt-${idx}" data-idx="${idx}"><span class="option-letter">${LETTERS[idx]}</span><span>${escapeHtml(opt)}</span></button>`
      ).join('')}</div>`;
      area.querySelectorAll('[data-idx]').forEach((b) => {
        b.addEventListener('click', () => submitAnswer(Number(b.dataset.idx)));
      });
    } else if (q.type === 'true_false') {
      area.innerHTML = `
        <div class="options-grid">
          <button type="button" class="option-tile opt-3" id="tf-true"><span class="option-letter">P</span><span>Prawda</span></button>
          <button type="button" class="option-tile opt-1" id="tf-false"><span class="option-letter">F</span><span>Fałsz</span></button>
        </div>
      `;
      document.getElementById('tf-true').addEventListener('click', () => submitAnswer(true));
      document.getElementById('tf-false').addEventListener('click', () => submitAnswer(false));
    } else if (q.type === 'numeric' || q.type === 'open_text') {
      const isNum = q.type === 'numeric';
      area.innerHTML = `
        <form id="text-ans-form" style="display:flex;flex-direction:column;gap:12px;">
          <input id="text-ans-input" class="input" ${isNum ? 'inputmode="decimal" placeholder="Wpisz liczbę…"' : 'placeholder="Wpisz odpowiedź…"'} autocomplete="off" required />
          <button type="submit" class="btn btn-primary">Wyślij odpowiedź</button>
        </form>
      `;
      const inputEl = document.getElementById('text-ans-input');
      inputEl.focus();
      document.getElementById('text-ans-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const val = inputEl.value.trim();
        if (val) submitAnswer(val);
      });
    } else if (q.type === 'order') {
      orderPicks = [];
      const renderOrder = () => {
        area.innerHTML = q.options.map((opt) => {
          const pIdx = orderPicks.indexOf(opt);
          const cls = pIdx >= 0 ? 'order-item picked' : 'order-item';
          return `<button type="button" class="${cls}" data-opt="${escapeHtml(opt)}"><span class="order-num">${pIdx >= 0 ? pIdx + 1 : '•'}</span><span>${escapeHtml(opt)}</span></button>`;
        }).join('') + `
          <div style="display:flex;gap:10px;margin-top:8px;">
            <button type="button" class="btn btn-secondary btn-sm" id="ord-reset">Reset</button>
            <button type="button" class="btn btn-primary" style="flex:1;" id="ord-send" ${orderPicks.length !== q.options.length ? 'disabled' : ''}>Wyślij kolejność</button>
          </div>
        `;
        area.querySelectorAll('[data-opt]').forEach((b) => {
          b.addEventListener('click', () => {
            const val = b.dataset.opt;
            orderPicks = orderPicks.includes(val) ? orderPicks.filter((x) => x !== val) : [...orderPicks, val];
            renderOrder();
          });
        });
        document.getElementById('ord-reset').addEventListener('click', () => { orderPicks = []; renderOrder(); });
        document.getElementById('ord-send').addEventListener('click', () => submitAnswer(orderPicks));
      };
      renderOrder();
    }
    startTimerLoop();
  } else if (state.phase === 'LOCKED') {
    renderedPlayKey = '';
    stopNextTimer();
    hideWaitTimer();
    showView('wait');
    if (prevPhase !== 'LOCKED') window.WT_SFX.timeUp();
    document.getElementById('wait-avatar').textContent = '⏳';
    document.getElementById('wait-title').textContent = 'Czas minął!';
    document.getElementById('wait-subtitle').textContent = 'Sprawdzamy odpowiedzi…';
  } else if (state.phase === 'REVEAL') {
    renderedPlayKey = '';
    showView('result');
    const correct = me?.lastCorrect === true;
    const exprClass = correct ? 'state-correct' : 'state-wrong';
    document.getElementById('res-icon').innerHTML = `<span class="res-avatar-stage ${exprClass}">${renderAvatarHtml(myPlayer.avatar, 92)}</span>`;
    document.getElementById('res-title').textContent = correct ? 'Brawo! Poprawna!' : (me?.lastCorrect === false ? 'Tym razem pudło' : 'Brak odpowiedzi');
    const deltaEl = document.getElementById('res-delta');
    deltaEl.textContent = `+${me?.lastDelta || 0} pkt${me?.streak >= 2 ? ` • 🔥 ${me.streak}` : ''}`;
    deltaEl.className = `badge ${correct ? 'badge-lime' : 'badge-coral'}`;
    document.getElementById('res-expl').textContent = state.reveal?.explanation || '';
    const rankEl = document.getElementById('res-ranking');
    if (rankEl && Array.isArray(state.players) && state.players.length > 0) {
      rankEl.classList.remove('hidden');
      const myRank = state.players.findIndex((p) => p.id === myPlayer.id) + 1;
      const ansMap = state.reveal?.answersByPlayer || {};
      const rows = state.players.map((p, idx) => {
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
        const isMe = p.id === myPlayer.id;
        const deltaCls = p.lastCorrect === true ? 'ok' : 'bad';
        const deltaText = p.lastCorrect === true ? `+${p.lastDelta || 0}` : '0';
        const chosen = ansMap[p.id];
        const chosenHtml = chosen ? `<span class="mini-rank-ans" title="Wybrana odpowiedź: ${escapeHtml(chosen)}">${escapeHtml(chosen)}</span>` : '';
        const moveHtml = p.rankDelta > 0
          ? `<span class="rank-move up">▲${p.rankDelta}</span>`
          : (p.rankDelta < 0 ? `<span class="rank-move down">▼${Math.abs(p.rankDelta)}</span>` : '');
        return `
          <div class="mini-rank-row ${idx === 0 ? 'rank-1' : ''} ${isMe ? 'is-me' : ''}">
            <span class="mini-rank-num">${medal}</span>
            ${renderAvatarHtml(p.avatar, 28)}
            <span class="mini-rank-name">${escapeHtml(p.name)}${isMe ? ' (Ty)' : ''}${p.streak >= 2 ? ` 🔥${p.streak}` : ''}</span>
            ${moveHtml}
            ${chosenHtml}
            <span class="mini-rank-delta ${deltaCls}">${deltaText}</span>
            <span class="mini-rank-score">${p.score} pkt</span>
          </div>`;
      }).join('');
      rankEl.innerHTML = `<div class="mini-rank-title"><span>🏆 Aktualny ranking</span><span>Twoje: #${myRank}/${state.players.length}</span></div><div class="mini-rank-list">${rows}</div>`;
    } else if (rankEl) {
      rankEl.classList.add('hidden');
    }
    startNextTimerLoop(state, { mode: 'reveal' });
    if (prevPhase !== 'REVEAL') {
      trackAchievementEvent('answer_result', {
        correct,
        streak: me?.streak || 0,
        delta: me?.lastDelta || 0,
        isFinalRound: Boolean(state.isFinalRound),
        elapsedMs: 0,
      });
      if (correct) {
        if (me?.streak >= 2) {
          window.WT_SFX.streak(me.streak);
          window.WT_VFX?.streakBurst(me.streak);
        } else {
          window.WT_SFX.correct();
          window.WT_VFX?.confetti({ count: 55 });
        }
        window.WT_VFX?.flash('correct');
      } else {
        window.WT_SFX.wrong();
        window.WT_VFX?.flash('wrong');
        window.WT_VFX?.shake(document.getElementById('view-result'));
      }
      vibrate(correct ? [40, 40, 60] : 120);
    }
  } else if (state.phase === 'LEADERBOARD') {
    showView('wait');
    const rank = state.players.findIndex((p) => p.id === myPlayer.id) + 1;
    document.getElementById('wait-avatar').textContent = '📊';
    document.getElementById('wait-title').textContent = `Twoje miejsce: #${rank}`;
    document.getElementById('wait-subtitle').textContent = `Masz ${me?.score ?? myPlayer.score} pkt. Czekamy na następną rundę.`;
    startNextTimerLoop(state, { mode: 'leaderboard' });
  } else if (state.phase === 'FINAL_PODIUM') {
    stopNextTimer();
    hideWaitTimer();
    showView('final');
    const rank = state.players.findIndex((p) => p.id === myPlayer.id) + 1;
    if (prevPhase !== 'FINAL_PODIUM') {
      window.WT_SFX.fanfare();
      window.WT_VFX?.victoryRain();
      trackAchievementEvent('avatar_pick', { avatar: myPlayer.avatar });
      trackAchievementEvent('game_finish', {
        rank,
        score: me?.score ?? myPlayer.score ?? 0,
        lobbySize: state.players.length,
        perfect: (state.totalRounds >= 3) && ((me?.correctCount || 0) === state.totalRounds),
      });
    }
    document.getElementById('fin-rank').textContent = `Miejsce: #${rank} z ${state.players.length}`;
    document.getElementById('fin-score').textContent = `${me?.score ?? myPlayer.score} pkt`;
  }
}

let connectTimeoutId = null;

function clearConnectTimeout() {
  if (connectTimeoutId) {
    clearTimeout(connectTimeoutId);
    connectTimeoutId = null;
  }
}

function resetJoinBtn(btn) {
  btn.disabled = false;
  btn.textContent = '🚀 Dołącz do turnieju';
}

function closeActiveTransports() {
  clearConnectTimeout();
  if (relayConn) {
    try { relayConn.close(); } catch { /* ignore */ }
    relayConn = null;
  }
  if (peer) {
    try { peer.destroy(); } catch { /* ignore */ }
    peer = null;
  }
  hostConn = null;
}

function connectToRoom(code, onOpenPayload, { isAutoReconnect = false } = {}) {
  const btn = document.getElementById('btn-join-submit');
  const cleanCode = normalizeRoomCode(code);
  if (cleanCode.length < 3) {
    resetJoinBtn(btn);
    if (!isAutoReconnect) showError('Wpisz poprawny kod pokoju (np. K7M4P).');
    return;
  }

  closeActiveTransports();

  // Build transport chain: primary WSS broker -> backup WSS broker -> PeerJS WebRTC fallback
  const steps = [];
  for (let i = 0; i < WSS_BROKERS.length; i += 1) {
    const idx = (urlBroker + i) % WSS_BROKERS.length;
    steps.push({ kind: 'wss', brokerIndex: idx, label: WSS_BROKERS[idx].label, timeoutMs: 4500 });
  }
  if (typeof window.Peer === 'function') {
    steps.push({ kind: 'peerjs', label: 'P2P', timeoutMs: 11000 });
  }

  let stepIdx = 0;
  let joined = false;

  const handleServerMessage = (msg, activeConn) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'join:ok') {
      joined = true;
      clearConnectTimeout();
      hostConn = activeConn;
      myPlayer = msg.player;
      myToken = msg.playerToken;
      localStorage.setItem('wt_player_code', cleanCode);
      localStorage.setItem('wt_player_token', myToken);
      resetJoinBtn(btn);
      renderState(msg.state);
    } else if (msg.type === 'join:err') {
      joined = true;
      clearConnectTimeout();
      resetJoinBtn(btn);
      if (isAutoReconnect) {
        localStorage.removeItem('wt_player_code');
        localStorage.removeItem('wt_player_token');
        closeActiveTransports();
        return;
      }
      showError(msg.error || 'Nie udało się dołączyć.');
      closeActiveTransports();
    } else if (msg.type === 'room:state') {
      if (joined) renderState(msg.state);
    } else if (msg.type === 'answer:ack' && !msg.ok) {
      submittedRound = -1;
      showError(msg.error || 'Odpowiedź nie została przyjęta.');
    } else if (msg.type === 'ping') {
      try { activeConn.send({ type: 'pong', ts: msg.ts }); } catch { /* ignore */ }
    } else if (msg.type === 'kicked') {
      localStorage.removeItem('wt_player_code');
      localStorage.removeItem('wt_player_token');
      myPlayer = null;
      closeActiveTransports();
      showView('join');
      showError('Host usunął Cię z pokoju.');
    }
  };

  function runNextStep(lastErr) {
    if (joined) return;
    clearConnectTimeout();
    if (relayConn) { try { relayConn.close(); } catch { /* ignore */ } relayConn = null; }
    if (peer) { try { peer.destroy(); } catch { /* ignore */ } peer = null; }

    if (stepIdx >= steps.length) {
      resetJoinBtn(btn);
      if (isAutoReconnect) {
        localStorage.removeItem('wt_player_code');
        localStorage.removeItem('wt_player_token');
        return;
      }
      showError(formatPeerError(lastErr || { type: 'peer-unavailable' }, 'player'));
      return;
    }

    const step = steps[stepIdx++];
    btn.disabled = true;
    btn.textContent = stepIdx === 1 ? 'Łączenie…' : `Łączenie (${step.label})…`;

    let stepSettled = false;
    const failStep = (err) => {
      if (stepSettled || joined) return;
      stepSettled = true;
      clearConnectTimeout();
      runNextStep(err);
    };

    connectTimeoutId = setTimeout(() => failStep({ type: 'timeout' }), step.timeoutMs);

    if (step.kind === 'wss') {
      const conn = connectPlayerRelay(cleanCode, step.brokerIndex, {
        singleBroker: true,
        onOpen: (handle) => {
          if (stepSettled || joined) return;
          handle.send(onOpenPayload);
        },
        onData: (msg) => {
          if (stepSettled && !joined) return;
          handleServerMessage(msg, conn);
        },
        onClose: () => {
          if (!joined) {
            failStep({ type: 'network' });
          } else if (myPlayer) {
            showError('Połączenie z pokojem hosta zostało przerwane. Odśwież stronę, aby wrócić do pokoju.');
          }
        },
        onError: (err) => failStep(err),
      });
      relayConn = conn;
      return;
    }

    // Fallback: PeerJS WebRTC
    const currentPeer = new window.Peer(createPeerOptions());
    peer = currentPeer;

    currentPeer.on('open', () => {
      if (stepSettled || joined || peer !== currentPeer) return;
      const conn = currentPeer.connect(`wt-turniej-${cleanCode}`, { reliable: true });
      conn.on('open', () => {
        if (!stepSettled && !joined) conn.send(onOpenPayload);
      });
      conn.on('data', (msg) => {
        if (stepSettled && !joined) return;
        handleServerMessage(msg, conn);
      });
      conn.on('close', () => {
        if (!joined) {
          failStep({ type: 'network' });
        } else if (myPlayer) {
          showError('Połączenie z pokojem hosta zostało przerwane. Odśwież stronę, aby wrócić do pokoju.');
        }
      });
      conn.on('error', (err) => failStep(err));
    });

    currentPeer.on('disconnected', () => {
      if (peer === currentPeer && !currentPeer.destroyed && myPlayer) {
        try { currentPeer.reconnect(); } catch { /* ignore */ }
      }
    });

    currentPeer.on('error', (err) => failStep(err));
  }

  runNextStep(null);
}

document.getElementById('join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  window.WT_SFX.ensure();
  requestWakeLock();
  const code = normalizeRoomCode(document.getElementById('in-code').value);
  document.getElementById('in-code').value = code;
  const name = document.getElementById('in-name').value.trim();
  connectToRoom(code, { type: 'room:join', name, avatar: selectedAvatar });
});

// PC keyboard shortcuts: 1-4 or A-D to pick answer quickly
document.addEventListener('keydown', (e) => {
  if (views.play.classList.contains('hidden')) return;
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea') return;
  const key = e.key.toLowerCase();
  const map = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
  if (!(key in map)) return;
  const idx = map[key];
  const btns = document.querySelectorAll('#play-input-area .option-tile, #play-input-area .answer-btn');
  if (btns[idx] && !btns[idx].disabled) {
    btns[idx].click();
  }
});

document.getElementById('btn-leave').addEventListener('click', () => {
  localStorage.removeItem('wt_player_code');
  localStorage.removeItem('wt_player_token');
  myPlayer = null;
  myToken = null;
  closeActiveTransports();
  showView('join');
});

let lastReactAt = 0;
document.querySelectorAll('[data-react]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const now = Date.now();
    if (!hostConn?.open || now - lastReactAt < 850) return;
    lastReactAt = now;
    vibrate(20);
    window.WT_SFX.pop();
    hostConn.send({ type: 'player:react', emoji: btn.dataset.react });
    trackAchievementEvent('react');
  });
});

const savedCode = normalizeRoomCode(localStorage.getItem('wt_player_code'));
const savedToken = localStorage.getItem('wt_player_token');
if (savedCode && savedToken && (!urlCode || normalizeRoomCode(urlCode) === savedCode)) {
  connectToRoom(savedCode, { type: 'room:reconnect', playerToken: savedToken }, { isAutoReconnect: true });
}
