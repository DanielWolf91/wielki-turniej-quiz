import { AVATARS, CHARACTER_AVATARS, renderAvatarHtml, renderMediaHtml } from './js/dataLoader.js';
import { createPeerOptions, normalizeRoomCode, formatPeerError } from './js/peerConfig.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

let peer = null;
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

function submitAnswer(answer) {
  if (!hostConn?.open || !currentState || submittedRound === currentState.roundIndex) return;
  submittedRound = currentState.roundIndex;
  vibrate(35);
  window.WT_SFX.lock();
  hostConn.send({ type: 'player:answer', answer });
  showView('wait');
  document.getElementById('wait-avatar').textContent = '🔒';
  document.getElementById('wait-title').textContent = 'Odpowiedź zapisana!';
  document.getElementById('wait-subtitle').textContent = 'Czekamy na pozostałych graczy…';
}

function startTimerLoop() {
  if (timerInterval) clearInterval(timerInterval);
  lastJoinTickSec = null;
  timerInterval = setInterval(() => {
    if (!currentState || currentState.phase !== 'QUESTION') return;
    const tEl = document.getElementById('play-timer');
    const barEl = document.getElementById('play-timer-bar');
    if (!currentState.endsAt) {
      tEl.textContent = '∞';
      barEl.style.width = '100%';
      return;
    }
    const totalMs = (currentState.wheel?.timeLimitOverride || currentState.question?.timeLimitSec || 20) * 1000;
    const remMs = Math.max(0, currentState.endsAt - Date.now());
    const remSec = Math.ceil(remMs / 1000);
    tEl.textContent = `${remSec}s`;
    barEl.style.width = `${Math.max(0, Math.min(100, (remMs / totalMs) * 100))}%`;
    barEl.classList.toggle('urgent', remMs <= 5000);
    if (remSec <= 5 && remSec > 0 && remSec !== lastJoinTickSec) {
      lastJoinTickSec = remSec;
      window.WT_SFX.tick();
    }
  }, 150);
}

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
    showView('wait');
    document.getElementById('wait-avatar').innerHTML = renderAvatarHtml(myPlayer.avatar, 86);
    document.getElementById('wait-title').textContent = `Hej, ${myPlayer.name}!`;
    document.getElementById('wait-subtitle').textContent = `W pokoju jest ${state.players.length} graczy. Czekamy na start.`;
  } else if (state.phase === 'WHEEL') {
    showView('wait');
    document.getElementById('wait-avatar').textContent = '🎡';
    document.getElementById('wait-title').textContent = `Runda ${state.roundIndex + 1}`;
    document.getElementById('wait-subtitle').textContent = 'Koło Fortuny losuje modyfikator — spójrz na ekran hosta!';
  } else if (state.phase === 'QUESTION') {
    if (me?.answered || submittedRound === state.roundIndex) {
      showView('wait');
      document.getElementById('wait-avatar').textContent = '🔒';
      document.getElementById('wait-title').textContent = 'Odpowiedź zapisana!';
      document.getElementById('wait-subtitle').textContent = `${state.answeredCount} / ${state.totalPlayers} graczy odpowiedziało.`;
      return;
    }
    if (prevPhase !== 'QUESTION') window.WT_SFX.questionStart();
    showView('play');
    const q = state.question;
    document.getElementById('play-mod').textContent = `🎡 ${state.wheel?.shortLabel || '×1'}`;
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
    showView('wait');
    if (prevPhase !== 'LOCKED') window.WT_SFX.timeUp();
    document.getElementById('wait-avatar').textContent = '⏳';
    document.getElementById('wait-title').textContent = 'Czas minął!';
    document.getElementById('wait-subtitle').textContent = 'Sprawdzamy odpowiedzi…';
  } else if (state.phase === 'REVEAL') {
    showView('result');
    const correct = me?.lastCorrect === true;
    document.getElementById('res-icon').textContent = correct ? '🎉' : (me?.lastCorrect === false ? '😅' : '⏰');
    document.getElementById('res-title').textContent = correct ? 'Brawo! Poprawna!' : (me?.lastCorrect === false ? 'Tym razem pudło' : 'Brak odpowiedzi');
    const deltaEl = document.getElementById('res-delta');
    deltaEl.textContent = `+${me?.lastDelta || 0} pkt${me?.streak >= 2 ? ` • 🔥 ${me.streak}` : ''}`;
    deltaEl.className = `badge ${correct ? 'badge-lime' : 'badge-coral'}`;
    document.getElementById('res-expl').textContent = state.reveal?.explanation || '';
    if (prevPhase !== 'REVEAL') {
      if (correct) {
        if (me?.streak >= 2) window.WT_SFX.streak(me.streak);
        else window.WT_SFX.correct();
      } else {
        window.WT_SFX.wrong();
      }
      vibrate(correct ? [40, 40, 60] : 120);
    }
  } else if (state.phase === 'LEADERBOARD') {
    showView('wait');
    const rank = state.players.findIndex((p) => p.id === myPlayer.id) + 1;
    document.getElementById('wait-avatar').textContent = '📊';
    document.getElementById('wait-title').textContent = `Twoje miejsce: #${rank}`;
    document.getElementById('wait-subtitle').textContent = `Masz ${me?.score ?? myPlayer.score} pkt. Czekamy na następną rundę.`;
  } else if (state.phase === 'FINAL_PODIUM') {
    showView('final');
    if (prevPhase !== 'FINAL_PODIUM') window.WT_SFX.fanfare();
    const rank = state.players.findIndex((p) => p.id === myPlayer.id) + 1;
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

function connectToRoom(code, onOpenPayload, { isAutoReconnect = false, attempt = 0 } = {}) {
  const btn = document.getElementById('btn-join-submit');
  const cleanCode = normalizeRoomCode(code);
  if (cleanCode.length < 3) {
    resetJoinBtn(btn);
    if (!isAutoReconnect) showError('Wpisz poprawny kod pokoju (np. K7M4P).');
    return;
  }

  btn.disabled = true;
  btn.textContent = attempt > 0 ? 'Ponawianie (2/2)…' : 'Łączenie…';
  clearConnectTimeout();

  if (peer) { try { peer.destroy(); } catch { /* ignore */ } }
  peer = new window.Peer(createPeerOptions());
  let settled = false;

  const fail = (err, canRetry = false) => {
    if (settled) return;
    settled = true;
    clearConnectTimeout();

    if (canRetry && attempt < 1 && !isAutoReconnect) {
      try { peer.destroy(); } catch { /* ignore */ }
      setTimeout(() => {
        connectToRoom(cleanCode, onOpenPayload, { isAutoReconnect, attempt: attempt + 1 });
      }, 600);
      return;
    }

    resetJoinBtn(btn);
    if (isAutoReconnect) {
      // Stale saved room from an earlier session — clear quietly without alarming user
      localStorage.removeItem('wt_player_code');
      localStorage.removeItem('wt_player_token');
      return;
    }
    showError(formatPeerError(err, 'player'));
  };

  connectTimeoutId = setTimeout(() => {
    fail({ type: 'timeout' }, true);
  }, 7000);

  peer.on('open', () => {
    hostConn = peer.connect(`wt-turniej-${cleanCode}`, { reliable: true });

    hostConn.on('open', () => {
      hostConn.send(onOpenPayload);
    });

    hostConn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'join:ok') {
        settled = true;
        clearConnectTimeout();
        myPlayer = msg.player;
        myToken = msg.playerToken;
        localStorage.setItem('wt_player_code', cleanCode);
        localStorage.setItem('wt_player_token', myToken);
        resetJoinBtn(btn);
        renderState(msg.state);
      } else if (msg.type === 'join:err') {
        settled = true;
        clearConnectTimeout();
        resetJoinBtn(btn);
        if (isAutoReconnect) {
          localStorage.removeItem('wt_player_code');
          localStorage.removeItem('wt_player_token');
          return;
        }
        showError(msg.error || 'Nie udało się dołączyć.');
      } else if (msg.type === 'room:state') {
        renderState(msg.state);
      } else if (msg.type === 'answer:ack' && !msg.ok) {
        submittedRound = -1;
        showError(msg.error || 'Odpowiedź nie została przyjęta.');
      } else if (msg.type === 'ping') {
        try { hostConn.send({ type: 'pong', ts: msg.ts }); } catch { /* ignore */ }
      } else if (msg.type === 'kicked') {
        localStorage.removeItem('wt_player_code');
        localStorage.removeItem('wt_player_token');
        myPlayer = null;
        showView('join');
        showError('Host usunął Cię z pokoju.');
      }
    });

    hostConn.on('close', () => {
      if (!settled) {
        fail({ type: 'network' }, true);
      } else if (myPlayer) {
        showError('Połączenie z pokojem hosta zostało przerwane. Odśwież stronę, aby wrócić do pokoju.');
      }
    });

    hostConn.on('error', (err) => {
      fail(err, true);
    });
  });

  peer.on('disconnected', () => {
    if (peer && !peer.destroyed && myPlayer) {
      try { peer.reconnect(); } catch { /* ignore */ }
    }
  });

  peer.on('error', (err) => {
    const retryable = err?.type === 'network' || err?.type === 'socket-error' || err?.type === 'server-error' || err?.type === 'peer-unavailable';
    fail(err, retryable);
  });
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
  const btns = document.querySelectorAll('#play-input-area .answer-btn');
  if (btns[idx] && !btns[idx].disabled) {
    btns[idx].click();
  }
});

document.getElementById('btn-leave').addEventListener('click', () => {
  localStorage.removeItem('wt_player_code');
  localStorage.removeItem('wt_player_token');
  myPlayer = null;
  myToken = null;
  clearConnectTimeout();
  if (peer) { try { peer.destroy(); } catch { /* ignore */ } }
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
  });
});

const savedCode = normalizeRoomCode(localStorage.getItem('wt_player_code'));
const savedToken = localStorage.getItem('wt_player_token');
if (savedCode && savedToken && (!urlCode || normalizeRoomCode(urlCode) === savedCode)) {
  connectToRoom(savedCode, { type: 'room:reconnect', playerToken: savedToken }, { isAutoReconnect: true });
}
