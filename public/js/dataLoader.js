/**
 * Static data loader for GitHub Pages (loads manifest & JSON question packs via relative URLs).
 */
export async function loadQuestionBank() {
  const manifestRes = await fetch('./data/packs/pl/manifest.json');
  if (!manifestRes.ok) throw new Error('Nie udało się załadować manifestu pytań.');
  const manifest = await manifestRes.json();

  const packResults = await Promise.all(
    manifest.packs.map(async (pack) => {
      const res = await fetch(`./data/packs/pl/${pack.file}`);
      if (!res.ok) return { pack, items: [] };
      const items = await res.json();
      return { pack, items };
    })
  );

  const questions = [];
  const packs = [];
  for (const { pack, items } of packResults) {
    packs.push({ ...pack, count: items.length });
    for (const q of items) {
      questions.push({
        ...q,
        packName: pack.name,
        packIcon: pack.icon,
        packColor: pack.color,
      });
    }
  }

  return {
    title: manifest.title,
    packs,
    questions,
    totalQuestions: questions.length,
  };
}

export const CHARACTER_AVATARS = [
  { id: 'char:janusz', name: 'Janusz', img: './assets/avatars/janusz.png', color: '#7ED321', frames: ['idle', 'blink', 'think', 'cheer', 'sad'] },
  { id: 'char:grazyna', name: 'Grażyna', img: './assets/avatars/grazyna.png', color: '#EC4899', frames: ['idle', 'blink', 'think', 'cheer', 'sad'] },
  { id: 'char:sebek', name: 'Sebek', img: './assets/avatars/sebek.png', color: '#3B82F6', frames: ['idle', 'blink', 'think', 'cheer', 'sad'] },
  { id: 'char:bartosz', name: 'Bartosz', img: './assets/avatars/bartosz.png', color: '#22C55E', frames: ['idle', 'blink', 'think', 'cheer', 'sad'] },
  { id: 'char:jakub', name: 'Jakub', img: './assets/avatars/jakub.png', color: '#F59E0B', frames: ['idle', 'blink', 'think', 'cheer', 'sad'] },
  { id: 'char:czarek', name: 'Czarek', img: './assets/avatars/czarek.png', color: '#0EA5E9', frames: ['idle', 'blink', 'think', 'cheer', 'sad'] },
  { id: 'char:rafal', name: 'Rafał', img: './assets/avatars/rafal.png', color: '#84CC16', frames: ['idle', 'blink', 'think', 'cheer', 'sad'] },
  { id: 'char:agnieszka', name: 'Agnieszka', img: './assets/avatars/agnieszka.png', color: '#D946EF', frames: ['idle', 'blink', 'think', 'cheer', 'sad'] },
  { id: 'char:wojtek', name: 'Wojtek', img: './assets/avatars/wojtek.png', color: '#06B6D4', frames: ['idle', 'blink', 'think', 'cheer', 'sad'] },
  { id: 'char:kajtek', name: 'Kajtek', img: './assets/avatars/kajtek.png', color: '#F97316', frames: ['idle', 'blink', 'think', 'cheer', 'sad'] },
  { id: 'char:pan_krolik', name: 'Pan Królik', img: './assets/avatars/pan_krolik.png', color: '#A855F7', frames: ['idle', 'blink', 'think', 'cheer', 'sad'] },
];

export const AVATARS = ['🐸', '🌭', '☕', '🎉', '🔥', '😎', '🦊', '🚀', '🎸', '🍕', '⭐', '🏆'];
export const PODIUM_COLORS = ['#3B82F6', '#F06449', '#FACC15', '#7ED321', '#A855F7', '#EC4899', '#14B8A6', '#F97316'];

export function findCharacterAvatar(avatar) {
  return CHARACTER_AVATARS.find((c) => c.id === avatar) || null;
}

export function isValidAvatar(avatar) {
  return Boolean(findCharacterAvatar(avatar)) || AVATARS.includes(avatar);
}

export function getAvatarColor(avatar, fallbackIndex = 0) {
  const ch = findCharacterAvatar(avatar);
  return ch ? ch.color : PODIUM_COLORS[fallbackIndex % PODIUM_COLORS.length];
}

export const GAME_MODES = [
  {
    id: 'classic',
    name: 'ŻABQUIZ',
    icon: '🏆',
    desc: 'Klasyczny turniej z Kołem Fortuny i rosnącą trudnością.',
    badge: 'Klasyk',
    timeLimitOverride: null,
    onlyMedia: false,
    difficultyOverride: null,
    useWheelDefault: true,
    survivalLives: 0,
  },
  {
    id: 'blitz',
    name: 'Błyskawica 8s',
    icon: '⚡',
    desc: 'Tylko 8 sekund na odpowiedź! Dynamiczne pytania A–D i Prawda/Fałsz.',
    badge: '8 sek',
    timeLimitOverride: 8,
    onlyMedia: false,
    allowedTypes: ['mcq', 'true_false'],
    difficultyOverride: null,
    useWheelDefault: false,
    survivalLives: 0,
  },
  {
    id: 'survival',
    name: 'Przetrwanie',
    icon: '❤️',
    desc: 'Każdy gracz ma 3 życia. Błędna odpowiedź = strata serca!',
    badge: '3 życia',
    timeLimitOverride: 15,
    onlyMedia: false,
    difficultyOverride: null,
    useWheelDefault: false,
    survivalLives: 3,
  },
  {
    id: 'visual',
    name: 'Runda Obrazkowa',
    icon: '🖼️',
    desc: 'Flagi świata, znaki drogowe oraz rebusy filmowe i kulturalne.',
    badge: '91 obrazków',
    timeLimitOverride: 16,
    onlyMedia: true,
    difficultyOverride: null,
    useWheelDefault: true,
    survivalLives: 0,
  },
  {
    id: 'expert',
    name: 'Mistrz Ekspert',
    icon: '🔥',
    desc: 'Tylko trudniejsze pytania (poziom 3–5) ze wszystkich kategorii.',
    badge: 'Trudny',
    timeLimitOverride: 18,
    onlyMedia: false,
    difficultyOverride: 'hard',
    useWheelDefault: true,
    survivalLives: 0,
  },
  {
    id: '1z10',
    name: '1 z 10 ↗',
    icon: '🔟',
    desc: '10 stanowisk, 3 szanse, nominacje i Wielki Finał (pytania otwarte).',
    badge: 'Studio TV',
    href: './1z10.html',
  },
  {
    id: 'vabanque',
    name: 'Va Banque ↗',
    icon: '💰',
    desc: 'Tablica 6×5, Premia ze stawką i Finał Va Banque (pytania otwarte).',
    badge: 'Studio TV',
    href: './vabanque.html',
  },
];

export function findGameMode(modeId) {
  return GAME_MODES.find((m) => m.id === modeId) || GAME_MODES[0];
}

export function renderMediaHtml(media) {
  if (!media || typeof media !== 'object') return '';
  if (media.kind === 'image' && media.src) {
    const alt = String(media.alt || 'Obrazek do pytania').replace(/[&<>"']/g, '');
    return `<div class="question-media-wrap"><img src="${media.src}" alt="${alt}" class="question-media-img" loading="eager" /></div>`;
  }
  if (media.kind === 'emoji' && media.value) {
    const val = String(media.value).replace(/[&<>"']/g, '');
    return `<div class="question-media-wrap"><div class="question-media-emoji" aria-label="Rebus">${val}</div></div>`;
  }
  return '';
}

export function renderAvatarHtml(avatar, size = 56, extraClass = '') {
  const ch = findCharacterAvatar(avatar);
  if (ch) {
    const idx = CHARACTER_AVATARS.findIndex((c) => c.id === ch.id);
    const delay = ((idx >= 0 ? idx : 0) * -0.57).toFixed(2);
    const slug = ch.id.replace(/^char:/, '');
    const hasFrames = Array.isArray(ch.frames) && ch.frames.length > 0;
    const frameSet = new Set(hasFrames ? ch.frames : []);
    const inner = hasFrames
      ? `<img src="./assets/avatars/frames/${slug}/idle.webp" alt="${ch.name}" class="avatar-img av-frame av-idle" />
        ${frameSet.has('blink') ? `<img src="./assets/avatars/frames/${slug}/blink.webp" alt="" aria-hidden="true" class="avatar-img av-frame av-blink" />` : ''}
        ${frameSet.has('think') ? `<img src="./assets/avatars/frames/${slug}/think.webp" alt="" aria-hidden="true" class="avatar-img av-frame av-think" />` : ''}
        ${frameSet.has('cheer') ? `<img src="./assets/avatars/frames/${slug}/cheer.webp" alt="" aria-hidden="true" class="avatar-img av-frame av-cheer" />` : ''}
        ${frameSet.has('sad') ? `<img src="./assets/avatars/frames/${slug}/sad.webp" alt="" aria-hidden="true" class="avatar-img av-frame av-sad" />` : ''}`
      : `<img src="${ch.img}" alt="${ch.name}" class="avatar-img" />`;
    const cls = hasFrames ? `has-frames ${frameSet.has('sad') ? 'has-sad' : ''} ${extraClass}` : extraClass;
    return `<span class="wt-avatar-stage ${cls}" style="--av-size:${size}px;--av-color:${ch.color};--av-delay:${delay}s;">
      <span class="wt-avatar-ring" aria-hidden="true"></span>
      <span class="wt-avatar-crop">
        ${inner}
        <span class="wt-avatar-sheen" aria-hidden="true"></span>
      </span>
      <span class="wt-av-spark s1" aria-hidden="true">✦</span>
      <span class="wt-av-spark s2" aria-hidden="true">✦</span>
    </span>`;
  }
  const safe = String(avatar ?? '🐸').replace(/[&<>"']/g, '');
  return `<span class="avatar-emoji ${extraClass}" style="font-size:${Math.round(size * 0.62)}px;line-height:1;">${safe}</span>`;
}

export function renderAwardsHtml(players, totalRounds = 1) {
  if (!Array.isArray(players) || players.length === 0) return '';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const awards = [];

  const withSpeed = players.filter((p) => (p.correctCount || 0) >= 1 && typeof p.avgCorrectMs === 'number' && p.avgCorrectMs > 0);
  if (withSpeed.length > 0) {
    const fastest = [...withSpeed].sort((a, b) => a.avgCorrectMs - b.avgCorrectMs)[0];
    awards.push({ icon: '⚡', title: 'Najszybszy palec', name: fastest.name, meta: `śr. ${(fastest.avgCorrectMs / 1000).toFixed(1)}s` });
  }

  const withStreak = players.filter((p) => (p.bestStreak || 0) >= 2);
  if (withStreak.length > 0) {
    const streaker = [...withStreak].sort((a, b) => (b.bestStreak || 0) - (a.bestStreak || 0))[0];
    awards.push({ icon: '🔥', title: 'Najdłuższa seria', name: streaker.name, meta: `${streaker.bestStreak} z rzędu` });
  }

  const denom = Math.max(1, totalRounds || 1);
  const withHits = players.filter((p) => (p.correctCount || 0) >= 1);
  if (withHits.length > 0) {
    const sniper = [...withHits].sort((a, b) => (b.correctCount || 0) - (a.correctCount || 0) || (a.avgCorrectMs || 9e9) - (b.avgCorrectMs || 9e9))[0];
    const pct = Math.min(100, Math.round(((sniper.correctCount || 0) / denom) * 100));
    awards.push({ icon: '🎯', title: 'Snajper', name: sniper.name, meta: `${sniper.correctCount}/${denom} (${pct}%)` });
  }

  if (awards.length === 0) return '';
  return awards.map((a) => `
    <div class="award-pill">
      <span class="award-icon">${a.icon}</span>
      <div>
        <div class="award-title">${a.title}</div>
        <div class="award-name">${esc(a.name)} <span class="award-meta">• ${a.meta}</span></div>
      </div>
    </div>
  `).join('');
}

