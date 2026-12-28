import { selectQuestions, evaluateOpenAnswer, getExpectedAnswerText } from './js/quizEngine.js';
import { loadQuestionBank, CHARACTER_AVATARS, renderAvatarHtml, renderMediaHtml } from './js/dataLoader.js';

const LETTERS = ['A', 'B', 'C', 'D'];

let questionBank = [];
let deck = [];
let deckIdx = 0;
let players = [];
let stage = 1; // 1 = Rozgrzewka (2 Qs each), 2 = Nominacje, 3 = Wielki Finał
let currentId = 1;
let lastCorrectId = null;
let lastTakenSelf = false;
let timeLimitSec = 12;
let answerMode = 'open'; // 'open' (classic TVP1) | 'mcq'
let selectedAvatarId = CHARACTER_AVATARS[0].id;
let timerId = null;
let aiTimeout = null;
let awaitingNomination = false;
let finaleQuestionsAsked = 0;
const FINALE_MAX_QUESTIONS = 25;

const EXTRA_ROSTER = [
  { name: 'Tadeusz', avatar: '🎙️' },
  { name: 'Kasia', avatar: '☕' },
  { name: 'Marek', avatar: '🔥' },
  { name: 'Zosia', avatar: '⭐' },
  { name: 'Paweł', avatar: '🚀' },
  { name: 'Ola', avatar: '🎉' },
  { name: 'Piotr', avatar: '🎸' },
  { name: 'Basia', avatar: '🍕' },
  { name: 'Tomasz', avatar: '🏆' },
];

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function clearTimers() {
  if (timerId) { clearInterval(timerId); timerId = null; }
  if (aiTimeout) { clearTimeout(aiTimeout); aiTimeout = null; }
}

function showView(id) {
  ['z-setup', 'z-arena', 'z-winner'].forEach((k) => {
    document.getElementById(k).classList.toggle('hidden', k !== id);
  });
}

function updateMuteLabel() {
  document.getElementById('z-mute').textContent = window.WT_SFX.muted ? '🔇 Wyciszono' : '🔊 Dźwięk';
}
updateMuteLabel();
document.getElementById('z-mute').addEventListener('click', () => {
  window.WT_SFX.toggleMute();
  updateMuteLabel();
});

// Setup avatar picker
const picker = document.getElementById('z-avatar-picker');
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

function getAlivePlayers() {
  return players.filter((p) => p.chances > 0);
}

function drawQuestion() {
  if (deckIdx >= deck.length) {
    const allowed = answerMode === 'open' ? ['mcq', 'true_false', 'open_text', 'numeric'] : ['mcq', 'true_false'];
    const picked = selectQuestions(questionBank, {
      count: 60,
      types: allowed,
      progressiveDifficulty: false,
    });
    deck = picked.questions;
    deckIdx = 0;
  }
  const q = deck[deckIdx];
  deckIdx += 1;
  return q;
}

function renderStands(nominatableIds = new Set()) {
  const alive = getAlivePlayers();
  document.getElementById('z-stage-badge').classList.remove('hidden');
  document.getElementById('z-alive-badge').classList.remove('hidden');
  document.getElementById('z-stage-badge').textContent =
    stage === 1 ? 'Etap I — Rozgrzewka' : stage === 2 ? 'Etap II — Nominacje' : `🏆 Wielki Finał (${finaleQuestionsAsked}/${FINALE_MAX_QUESTIONS})`;
  document.getElementById('z-alive-badge').textContent = `${alive.length} / 10 żywych`;

  const el = document.getElementById('z-stands');
  el.innerHTML = players.map((p) => {
    const isAlive = p.chances > 0;
    const isActive = p.id === currentId && isAlive && !awaitingNomination;
    const isNom = nominatableIds.has(p.id);
    const cls = [
      'stand',
      isActive ? 'active' : '',
      isNom ? 'nominatable' : '',
      !isAlive ? 'eliminated' : '',
      p.isHuman ? 'human-tag' : '',
    ].filter(Boolean).join(' ');
    const bulbs = [0, 1, 2].map((i) => `<span class="chance-bulb ${i < p.chances ? 'on' : ''}"></span>`).join('');
    return `
      <div class="${cls}" data-stand="${p.id}">
        <span class="stand-num">#${p.id}</span>
        <div>${renderAvatarHtml(p.avatar, 50)}</div>
        <div class="stand-name">${escapeHtml(p.name)}</div>
        <div class="chances" title="Pozostałe szanse">${bulbs}</div>
        <div class="stand-score">${p.score} pkt</div>
      </div>
    `;
  }).join('');

  if (nominatableIds.size > 0) {
    el.querySelectorAll('[data-stand]').forEach((node) => {
      const sid = Number(node.dataset.stand);
      if (nominatableIds.has(sid)) {
        node.addEventListener('click', () => chooseNominee(sid));
      }
    });
  }
}

function buildPlayers() {
  const humanCount = Number(document.getElementById('z-humans').value) || 1;
  const p1Name = document.getElementById('z-name').value.trim() || 'Gracz 1';
  const usedNames = new Set([p1Name.toLowerCase()]);
  const otherChars = CHARACTER_AVATARS.filter((c) => c.id !== selectedAvatarId);
  const roster = [...otherChars.map((c) => ({ name: c.name, avatar: c.id })), ...EXTRA_ROSTER];

  players = [];
  for (let i = 1; i <= 10; i += 1) {
    if (i === 1) {
      players.push({ id: 1, name: p1Name, avatar: selectedAvatarId, isHuman: true, chances: 3, score: 0, stage1Asked: 0 });
    } else {
      const isHuman = i <= humanCount;
      let pick = roster.find((r) => !usedNames.has(r.name.toLowerCase())) || { name: `Zawodnik ${i}`, avatar: '🎯' };
      usedNames.add(pick.name.toLowerCase());
      players.push({
        id: i,
        name: isHuman ? `Gracz ${i}` : pick.name,
        avatar: pick.avatar,
        isHuman,
        chances: 3,
        score: 0,
        stage1Asked: 0,
      });
    }
  }
}

function checkGameEndOrFinale() {
  const alive = getAlivePlayers();
  if (alive.length <= 1) {
    finishTournament();
    return true;
  }
  if (stage === 2 && alive.length <= 3) {
    stage = 3;
    finaleQuestionsAsked = 0;
    window.WT_SFX.fanfare();
    return false;
  }
  if (stage === 3 && finaleQuestionsAsked >= FINALE_MAX_QUESTIONS) {
    finishTournament();
    return true;
  }
  return false;
}

function finishTournament() {
  clearTimers();
  window.WT_SFX.fanfare();
  // Award +10 bonus points per remaining chance (classic 1z10 bonus!)
  const ranked = players.map((p) => ({
    ...p,
    bonus: p.chances * 10,
    finalScore: p.score + p.chances * 10,
  })).sort((a, b) => (b.chances > 0 ? 1 : 0) - (a.chances > 0 ? 1 : 0) || b.finalScore - a.finalScore);

  const win = ranked[0];
  showView('z-winner');
  document.getElementById('z-win-avatar').innerHTML = renderAvatarHtml(win.avatar, 96);
  document.getElementById('z-win-name').textContent = win.name;
  document.getElementById('z-win-score').textContent = `${win.finalScore} pkt`;
  document.getElementById('z-win-summary').textContent =
    `Punkty za odpowiedzi: ${win.score} pkt + bonus za ${win.chances} zachowane szanse (+${win.bonus} pkt).`;

  document.getElementById('z-final-table').innerHTML = ranked.map((p, idx) => `
    <div class="leader-row rank-${idx + 1}">
      <div class="leader-rank">${idx + 1}</div>
      <div>${renderAvatarHtml(p.avatar, 38)}</div>
      <div style="flex:1;">
        <div style="font-weight:900;">${escapeHtml(p.name)} ${p.isHuman ? '<span class="badge badge-lime" style="font-size:0.7rem;padding:2px 6px;">TY</span>' : ''}</div>
        <div class="muted" style="font-size:0.8rem;">${p.chances > 0 ? `Szanse: ${p.chances} (+${p.bonus} pkt)` : 'Wyeliminowany'}</div>
      </div>
      <div class="player-score">${p.finalScore} pkt</div>
    </div>
  `).join('');
}

function chooseNominee(targetId) {
  awaitingNomination = false;
  lastTakenSelf = (stage === 3 && lastCorrectId === targetId);
  currentId = targetId;
  document.getElementById('z-nom-panel').classList.add('hidden');
  runTurn();
}

function openNomination(selectorPlayer) {
  awaitingNomination = true;
  const alive = getAlivePlayers();
  // In Stage 2, nominate someone else; in Finale (Stage 3), you can also take it "na siebie"!
  const candidates = stage === 3
    ? alive
    : alive.filter((p) => p.id !== selectorPlayer.id);
  const pool = candidates.length ? candidates : alive;

  if (!selectorPlayer.isHuman) {
    // AI picks smartly: in Finale occasionally takes question "na siebie"
    renderStands(new Set());
    document.getElementById('z-feedback').classList.remove('hidden');
    document.getElementById('z-feedback').innerHTML = `<strong>${escapeHtml(selectorPlayer.name)}</strong> wybiera kolejnego gracza…`;
    aiTimeout = setTimeout(() => {
      const target = pool[Math.floor(Math.random() * pool.length)];
      chooseNominee(target.id);
    }, 1100);
    return;
  }

  const nomIds = new Set(pool.map((p) => p.id));
  renderStands(nomIds);
  const panel = document.getElementById('z-nom-panel');
  panel.classList.remove('hidden');
  document.getElementById('z-area').innerHTML = '';
  document.getElementById('z-btn-next').classList.add('hidden');
  document.getElementById('z-nom-title').textContent =
    stage === 3 ? 'Wielki Finał! Bierzesz na siebie (+20 pkt) czy wyznaczasz?' : 'Kogo wyznaczasz do następnego pytania?';

  const btnsEl = document.getElementById('z-nom-buttons');
  btnsEl.innerHTML = pool.map((p) => {
    const isSelf = p.id === selectorPlayer.id;
    return `<button type="button" class="btn ${isSelf ? 'btn-gold' : 'btn-secondary'} btn-sm" data-nom="${p.id}">
      ${isSelf ? '⭐ Na siebie (+20 pkt)' : `#${p.id} ${escapeHtml(p.name)}`}
    </button>`;
  }).join('');
  btnsEl.querySelectorAll('[data-nom]').forEach((b) => {
    b.addEventListener('click', () => chooseNominee(Number(b.dataset.nom)));
  });
}

function resolveAnswer(player, q, isCorrect, timedOut = false, canOverride = false) {
  clearTimers();
  const fb = document.getElementById('z-feedback');
  fb.classList.remove('hidden');

  if (stage === 1) player.stage1Asked += 1;
  if (stage === 3) finaleQuestionsAsked += 1;

  const ansText = getExpectedAnswerText(q);
  let overrideBtnHtml = '';

  if (isCorrect) {
    const pts = stage === 3 && lastTakenSelf ? 20 : 10;
    player.score += pts;
    lastCorrectId = player.id;
    window.WT_SFX.correct();
    fb.innerHTML = `<strong>✅ ${escapeHtml(player.name)} — dobrze! +${pts} pkt</strong>
      <div style="margin-top:5px;">Odpowiedź: <strong>${escapeHtml(ansText)}</strong>. ${escapeHtml(q.explanation || '')}</div>`;
  } else {
    player.chances = Math.max(0, player.chances - 1);
    window.WT_SFX.wrong();
    const elimNote = player.chances === 0 ? ' — <strong>odpada z gry!</strong>' : ` (zostało szans: ${player.chances})`;
    if (canOverride) {
      overrideBtnHtml = `<div style="margin-top:10px;"><button type="button" class="btn btn-primary btn-sm" id="z-btn-override">✅ Jednak zalicz (uznaj odpowiedź)</button></div>`;
    }
    fb.innerHTML = `<strong>${timedOut ? '⏰ Czas minął!' : '❌ Błąd!'} ${escapeHtml(player.name)}${elimNote}.</strong>
      <div style="margin-top:5px;">Poprawna odpowiedź: <strong>${escapeHtml(ansText)}</strong>. ${escapeHtml(q.explanation || '')}</div>${overrideBtnHtml}`;
  }

  let currentOutcome = isCorrect;
  const ovBtn = document.getElementById('z-btn-override');
  if (ovBtn) {
    ovBtn.addEventListener('click', () => {
      const pts = stage === 3 && lastTakenSelf ? 20 : 10;
      player.chances = Math.min(3, player.chances + 1);
      player.score += pts;
      lastCorrectId = player.id;
      currentOutcome = true;
      window.WT_SFX.correct();
      fb.innerHTML = `<strong>✅ ${escapeHtml(player.name)} — odpowiedź uznana! +${pts} pkt</strong>
        <div style="margin-top:5px;">${escapeHtml(q.explanation || '')}</div>`;
      renderStands(new Set());
    });
  }

  renderStands(new Set());
  const nextBtn = document.getElementById('z-btn-next');
  nextBtn.classList.remove('hidden');
  nextBtn.textContent = '➡ Dalej';
  nextBtn.onclick = () => advanceAfterTurn(player, currentOutcome);
}

function advanceAfterTurn(prevPlayer, wasCorrect) {
  if (checkGameEndOrFinale()) return;

  if (stage === 1) {
    // Find next alive player who still has fewer than 2 stage-1 questions
    const next = players.find((p) => p.chances > 0 && p.stage1Asked < 2);
    if (next) {
      currentId = next.id;
      runTurn();
      return;
    }
    // Transition from Stage 1 to Stage 2 (Nominations)!
    stage = 2;
    const alive = getAlivePlayers();
    if (alive.length <= 3) {
      stage = 3;
      finaleQuestionsAsked = 0;
      window.WT_SFX.fanfare();
    }
    const starter = alive.find((p) => p.id === lastCorrectId) || alive[0];
    currentId = starter.id;
    openNomination(starter);
    return;
  }

  // Stage 2 or Stage 3:
  const alive = getAlivePlayers();
  if (wasCorrect && prevPlayer.chances > 0) {
    openNomination(prevPlayer);
  } else {
    // If wrong, the last player who answered correctly chooses; otherwise first alive
    const selector = alive.find((p) => p.id === lastCorrectId) || alive[0];
    currentId = selector.id;
    openNomination(selector);
  }
}

function runTurn() {
  clearTimers();
  const player = players.find((p) => p.id === currentId);
  if (!player || player.chances <= 0) {
    const alive = getAlivePlayers();
    if (alive.length <= 1) return finishTournament();
    currentId = alive[0].id;
    return runTurn();
  }

  const q = drawQuestion();
  awaitingNomination = false;
  document.getElementById('z-nom-panel').classList.add('hidden');
  document.getElementById('z-feedback').classList.add('hidden');
  document.getElementById('z-btn-next').classList.add('hidden');
  document.getElementById('z-speaker-badge').textContent = `Stanowisko #${player.id}: ${player.name}`;
  document.getElementById('z-cat-badge').textContent = `${q.packIcon || '❓'} ${q.packName || q.category}`;
  document.getElementById('z-self-badge').classList.toggle('hidden', !(stage === 3 && lastTakenSelf));
  document.getElementById('z-prompt').textContent = q.prompt;
  document.getElementById('z-media').innerHTML = renderMediaHtml(q.media);
  renderStands(new Set());

  const area = document.getElementById('z-area');
  let locked = false;
  const useOpenUi = answerMode === 'open' && q.type !== 'true_false';

  if (useOpenUi) {
    area.innerHTML = player.isHuman
      ? `<form id="z-open-form" style="display:flex;flex-direction:column;gap:12px;">
          <input id="z-open-input" class="input" ${q.type === 'numeric' ? 'inputmode="decimal" placeholder="Wpisz liczbę…"' : 'placeholder="Wpisz odpowiedź (lub powiedz na głos i odkryj poniżej)…"'} autocomplete="off" />
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-gold" style="flex:1;min-width:160px;">Sprawdź odpowiedź</button>
            <button type="button" class="btn btn-secondary" id="z-btn-oral" style="flex:1;min-width:180px;">👁 Pokaż odpowiedź (ustnie)</button>
          </div>
        </form>
        <div id="z-oral-judge" class="hidden" style="margin-top:12px;padding:14px;border-radius:14px;background:rgba(255,255,255,0.08);text-align:center;">
          <div class="muted" style="font-size:0.86rem;margin-bottom:4px;">Poprawna odpowiedź:</div>
          <div style="font-size:1.35rem;font-weight:900;color:#fde047;margin-bottom:12px;">${escapeHtml(getExpectedAnswerText(q))}</div>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="z-judge-ok">✅ Zaliczone</button>
            <button type="button" class="btn btn-danger" id="z-judge-bad">❌ Błąd</button>
          </div>
        </div>`
      : `<div class="muted" style="padding:14px;text-align:center;font-weight:700;">🎙️ Pytanie otwarte — ${escapeHtml(player.name)} (AI) odpowiada…</div>`;
  } else if (q.type === 'mcq') {
    area.innerHTML = `<div class="options-grid">${q.options.map((opt, idx) =>
      `<button type="button" class="option-tile opt-${idx}" data-i="${idx}" ${!player.isHuman ? 'disabled' : ''}>
        <span class="option-letter">${LETTERS[idx]}</span><span>${escapeHtml(opt)}</span>
      </button>`
    ).join('')}</div>`;
  } else {
    area.innerHTML = `<div class="options-grid">
      <button type="button" class="option-tile opt-3" data-tf="true" ${!player.isHuman ? 'disabled' : ''}><span class="option-letter">P</span><span>Prawda</span></button>
      <button type="button" class="option-tile opt-1" data-tf="false" ${!player.isHuman ? 'disabled' : ''}><span class="option-letter">F</span><span>Fałsz</span></button>
    </div>`;
  }

  if (player.isHuman) {
    const endsAt = Date.now() + timeLimitSec * 1000;
    const tEl = document.getElementById('z-timer-text');
    const barEl = document.getElementById('z-timer-bar');
    barEl.style.width = '100%';
    barEl.classList.remove('urgent');

    timerId = setInterval(() => {
      const remMs = Math.max(0, endsAt - Date.now());
      const remSec = Math.ceil(remMs / 1000);
      tEl.textContent = `${remSec}s`;
      barEl.style.width = `${Math.max(0, Math.min(100, (remMs / (timeLimitSec * 1000)) * 100))}%`;
      barEl.classList.toggle('urgent', remSec <= 4);
      if (remMs <= 0 && !locked) {
        locked = true;
        resolveAnswer(player, q, false, true, false);
      }
    }, 100);

    if (useOpenUi) {
      const inputEl = document.getElementById('z-open-input');
      inputEl?.focus();
      document.getElementById('z-open-form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (locked) return;
        const val = inputEl.value.trim();
        if (!val) return;
        locked = true;
        const res = evaluateOpenAnswer(q, val);
        area.querySelectorAll('button, input').forEach((el) => { el.disabled = true; });
        resolveAnswer(player, q, res.isCorrect, false, !res.isCorrect);
      });
      document.getElementById('z-btn-oral').addEventListener('click', () => {
        clearTimers();
        document.getElementById('z-open-form').classList.add('hidden');
        document.getElementById('z-oral-judge').classList.remove('hidden');
        tEl.textContent = 'Ocena';
      });
      document.getElementById('z-judge-ok').addEventListener('click', () => {
        if (locked) return;
        locked = true;
        document.getElementById('z-oral-judge').classList.add('hidden');
        resolveAnswer(player, q, true, false, false);
      });
      document.getElementById('z-judge-bad').addEventListener('click', () => {
        if (locked) return;
        locked = true;
        document.getElementById('z-oral-judge').classList.add('hidden');
        resolveAnswer(player, q, false, false, false);
      });
    } else {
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
          resolveAnswer(player, q, pick === q.answer, false, false);
        });
      });
      area.querySelectorAll('[data-tf]').forEach((b) => {
        b.addEventListener('click', () => {
          if (locked) return;
          locked = true;
          const pick = b.dataset.tf === 'true';
          area.querySelectorAll('[data-tf]').forEach((x) => {
            const xv = x.dataset.tf === 'true';
            if (xv === q.answer) x.classList.add('correct');
            else x.classList.add('dimmed');
            x.disabled = true;
          });
          resolveAnswer(player, q, pick === q.answer, false, false);
        });
      });
    }
  } else {
    // AI contestant turn with realistic delay & accuracy
    document.getElementById('z-timer-text').textContent = 'AI myśli…';
    document.getElementById('z-timer-bar').style.width = '50%';
    document.getElementById('z-timer-bar').classList.remove('urgent');
    const acc = stage === 3 ? 0.62 : 0.72;
    const ok = Math.random() < acc;
    aiTimeout = setTimeout(() => {
      if (!useOpenUi) {
        if (q.type === 'mcq') {
          area.querySelectorAll('[data-i]').forEach((x) => {
            if (Number(x.dataset.i) === q.answer) x.classList.add('correct');
          });
        } else {
          area.querySelectorAll('[data-tf]').forEach((x) => {
            if ((x.dataset.tf === 'true') === q.answer) x.classList.add('correct');
          });
        }
      }
      resolveAnswer(player, q, ok, false, false);
    }, 1350);
  }
}

document.getElementById('z-btn-start').addEventListener('click', () => {
  window.WT_SFX.ensure();
  if (!questionBank.length) return;
  answerMode = document.getElementById('z-ans-mode').value || 'open';
  timeLimitSec = Number(document.getElementById('z-timer-sec').value) || 12;
  stage = 1;
  currentId = 1;
  lastCorrectId = null;
  lastTakenSelf = false;
  finaleQuestionsAsked = 0;
  buildPlayers();
  const allowed = answerMode === 'open' ? ['mcq', 'true_false', 'open_text', 'numeric'] : ['mcq', 'true_false'];
  deck = selectQuestions(questionBank, {
    count: 80,
    types: allowed,
    progressiveDifficulty: false,
  }).questions;
  deckIdx = 0;
  showView('z-arena');
  runTurn();
});

document.getElementById('z-btn-replay').addEventListener('click', () => {
  clearTimers();
  showView('z-setup');
});

loadQuestionBank().then((bank) => {
  questionBank = bank.questions;
}).catch(() => {});
