import { selectQuestions, evaluateAnswer } from './js/quizEngine.js';
import { loadQuestionBank } from './js/dataLoader.js';

const LETTERS = ['A', 'B', 'C', 'D'];
let questionBank = [];
let questions = [];
let idx = 0;
let score = 0;
let correctCount = 0;
let streak = 0;
let orderPicks = [];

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
  localStorage.setItem('wt_seen_ids', JSON.stringify(list.slice(-500)));
}

function show(id) {
  ['solo-setup', 'solo-game', 'solo-done'].forEach((k) => {
    document.getElementById(k).classList.toggle('hidden', k !== id);
  });
}

function startSolo(daily = false) {
  window.WT_SFX.ensure();
  const categories = Array.from(document.querySelectorAll('#s-cats .chip.active')).map((c) => c.dataset.cat);
  const count = daily ? 10 : Number(document.getElementById('s-count').value);
  const difficulty = daily ? 'all' : document.getElementById('s-diff').value;
  const seenMap = {};
  if (!daily) {
    const now = Date.now();
    for (const id of getSeenIds()) seenMap[id] = now;
  }
  const seed = daily ? new Date().toISOString().slice(0, 10) : null;
  const result = selectQuestions(questionBank, {
    count,
    categories: categories.length ? categories : null,
    difficulty,
    seenMap,
    seed,
    progressiveDifficulty: true,
  });

  questions = result.questions || [];
  idx = 0;
  score = 0;
  correctCount = 0;
  streak = 0;
  document.getElementById('solo-score-hdr').classList.remove('hidden');
  document.getElementById('solo-score-hdr').textContent = '0 pkt';
  show('solo-game');
  renderQuestion();
}

function finishQuestion(isCorrect, q) {
  markSeen(q.id);
  const fb = document.getElementById('s-feedback');
  fb.classList.remove('hidden');
  if (isCorrect) {
    correctCount += 1;
    streak += 1;
    const pts = (q.difficulty * 50 + 50) + Math.min(100, (streak - 1) * 25);
    score += pts;
    window.WT_SFX.correct();
    fb.innerHTML = `<strong>✅ Brawo! +${pts} pkt${streak >= 2 ? ` (🔥 seria ${streak})` : ''}</strong><div style="margin-top:6px;">${escapeHtml(q.explanation || '')}</div>`;
  } else {
    streak = 0;
    window.WT_SFX.wrong();
    let ansText = '';
    if (q.type === 'mcq') ansText = q.options[q.answer];
    else if (q.type === 'true_false') ansText = q.answer ? 'Prawda' : 'Fałsz';
    else if (q.type === 'open_text') ansText = (q.acceptedAnswers || [])[0] || '';
    else if (q.type === 'numeric') ansText = `${q.answer} ${q.unit || ''}`;
    else if (q.type === 'order') ansText = (q.correctOrder || []).join(' → ');
    fb.innerHTML = `<strong>❌ Poprawna odpowiedź: ${escapeHtml(ansText)}</strong><div style="margin-top:6px;">${escapeHtml(q.explanation || '')}</div>`;
  }
  document.getElementById('solo-score-hdr').textContent = `${score} pkt`;
  document.getElementById('btn-s-next').classList.remove('hidden');
}

function renderQuestion() {
  const q = questions[idx];
  if (!q) {
    show('solo-done');
    window.WT_SFX.fanfare();
    document.getElementById('s-final-score').textContent = `${score} pkt`;
    document.getElementById('s-final-stats').textContent = `Poprawnych odpowiedzi: ${correctCount} / ${questions.length}`;
    return;
  }

  document.getElementById('s-cat-badge').textContent = `${q.packIcon || '❓'} ${q.packName || q.category}`;
  document.getElementById('s-progress').textContent = `${idx + 1} / ${questions.length}`;
  document.getElementById('s-prompt').textContent = q.prompt;
  document.getElementById('s-feedback').classList.add('hidden');
  document.getElementById('btn-s-next').classList.add('hidden');

  const area = document.getElementById('s-area');
  let locked = false;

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

loadQuestionBank().then((bank) => {
  questionBank = bank.questions;
  const cats = document.getElementById('s-cats');
  cats.innerHTML = bank.packs.map((p) =>
    `<button type="button" class="chip" data-cat="${escapeHtml(p.id)}">${escapeHtml(p.icon)} ${escapeHtml(p.name)}</button>`
  ).join('');
  cats.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => c.classList.toggle('active')));
}).catch(() => {});

document.getElementById('btn-solo-start').addEventListener('click', () => startSolo(false));
document.getElementById('btn-solo-daily').addEventListener('click', () => startSolo(true));
document.getElementById('btn-s-next').addEventListener('click', () => { idx += 1; renderQuestion(); });
document.getElementById('btn-s-replay').addEventListener('click', () => show('solo-setup'));
