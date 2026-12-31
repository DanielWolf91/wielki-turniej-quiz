// Local Hall of Fame ("Sala Chwały") + Tournament Results Exporter (Text & PNG)
const HOF_KEY = 'wt_hall_of_fame_v1';
const MAX_RECORDS = 15;

export function loadHallOfFame() {
  try {
    const raw = localStorage.getItem(HOF_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordTournamentResults(players, modeName = 'ŻABQUIZ', totalRounds = 10) {
  if (!Array.isArray(players) || players.length === 0) return loadHallOfFame();
  const list = loadHallOfFame();
  const now = new Date().toISOString();
  const winner = players[0];
  if (winner && winner.score > 0) {
    list.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: String(winner.name || 'Gracz').slice(0, 18),
      avatar: winner.avatar || '🐸',
      score: Number(winner.score || 0),
      bestStreak: Number(winner.bestStreak || winner.streak || 0),
      modeName: String(modeName || 'ŻABQUIZ'),
      playersCount: players.length,
      rounds: totalRounds,
      date: now,
    });
  }
  list.sort((a, b) => (b.score - a.score) || (b.bestStreak - a.bestStreak));
  const trimmed = list.slice(0, MAX_RECORDS);
  try {
    localStorage.setItem(HOF_KEY, JSON.stringify(trimmed));
  } catch { /* ignore quota */ }
  return trimmed;
}

export function clearHallOfFame() {
  try { localStorage.removeItem(HOF_KEY); } catch { /* ignore */ }
}

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function renderHallOfFameHtml(records, renderAvatarHtml, { limit = 5, showClear = false } = {}) {
  if (!records || records.length === 0) return '';
  const top = records.slice(0, limit);
  const medals = ['🥇', '🥈', '🥉'];
  return `
    <div class="hof-head">
      <h3 style="margin:0;font-size:1.05rem;">🏆 Sala Chwały — Lokalne Rekordy</h3>
      ${showClear ? '<button type="button" class="btn btn-secondary btn-sm" id="btn-hof-clear" style="min-height:30px;font-size:0.76rem;padding:4px 10px;">Wyczyść</button>' : ''}
    </div>
    <div class="hof-list">
      ${top.map((r, i) => {
        const dt = r.date ? new Date(r.date).toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' }) : '';
        return `
          <div class="hof-row">
            <span class="hof-rank">${medals[i] || `#${i + 1}`}</span>
            <span>${renderAvatarHtml ? renderAvatarHtml(r.avatar, 32) : '🐸'}</span>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(r.name)}</div>
              <div class="muted" style="font-size:0.76rem;">${esc(r.modeName)} • ${r.playersCount} gr. • ${dt}${r.bestStreak >= 2 ? ` • 🔥${r.bestStreak}` : ''}</div>
            </div>
            <div class="hof-score">${r.score} pkt</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

export function buildResultsText(players, modeName = 'ŻABQUIZ', totalRounds = 10) {
  const medals = ['🥇', '🥈', '🥉'];
  const lines = [
    `🐸 ŻABQUIZ — Wyniki Turnieju (${modeName}, ${totalRounds} rund)`,
    '',
    ...players.map((p, idx) => {
      const m = medals[idx] || `${idx + 1}.`;
      const streak = (p.bestStreak || p.streak) >= 2 ? ` (🔥 seria ${p.bestStreak || p.streak})` : '';
      return `${m} ${p.name} — ${p.score} pkt${streak}`;
    }),
    '',
    'Zagraj z nami: https://danielwolf91.github.io/wielki-turniej-quiz/',
  ];
  return lines.join('\n');
}

export async function exportResultsPng(players, modeName = 'ŻABQUIZ', totalRounds = 10) {
  const W = 900;
  const rows = Math.min(players.length, 8);
  const H = 300 + rows * 56;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a311a');
  bg.addColorStop(1, '#04160c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle gold/lime spotlights
  const g1 = ctx.createRadialGradient(140, 80, 10, 140, 80, 320);
  g1.addColorStop(0, 'rgba(163, 247, 60, 0.22)');
  g1.addColorStop(1, 'rgba(163, 247, 60, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W - 140, 80, 10, W - 140, 80, 300);
  g2.addColorStop(0, 'rgba(250, 204, 21, 0.2)');
  g2.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Outer border
  ctx.strokeStyle = 'rgba(163, 247, 60, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(18, 18, W - 36, H - 36, 28);
  ctx.stroke();

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a3f73c';
  ctx.font = '900 44px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('🐸 ŻABQUIZ — WYNIKI TURNIEJU', W / 2, 88);

  ctx.fillStyle = '#aad0b8';
  ctx.font = '700 22px system-ui, -apple-system, Segoe UI, sans-serif';
  const dateStr = new Date().toLocaleDateString('pl-PL');
  ctx.fillText(`${modeName}  •  ${totalRounds} rund  •  ${dateStr}`, W / 2, 126);

  // Winner spotlight banner
  const winner = players[0];
  if (winner) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(56, 152, W - 112, 68, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 28px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`🏆 ZWYCIĘZCA: ${winner.name} (${winner.score} pkt)`, W / 2, 196);
  }

  // Rows
  const medals = ['🥇', '🥈', '🥉'];
  const startY = 248;
  players.slice(0, rows).forEach((p, idx) => {
    const y = startY + idx * 54;
    ctx.fillStyle = idx === 0 ? 'rgba(163, 247, 60, 0.14)' : 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    ctx.roundRect(56, y, W - 112, 44, 12);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f6fdf7';
    ctx.font = '800 22px system-ui, -apple-system, Segoe UI, sans-serif';
    const rankStr = medals[idx] || `#${idx + 1}`;
    ctx.fillText(`${rankStr}  ${p.name}`, 78, y + 30);

    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 0 ? '#facc15' : '#a3f73c';
    ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`${p.score} pkt`, W - 78, y + 30);
  });

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(170, 208, 184, 0.72)';
  ctx.font = '600 16px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('danielwolf91.github.io/wielki-turniej-quiz', W / 2, H - 30);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
