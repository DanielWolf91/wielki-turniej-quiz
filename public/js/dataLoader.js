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
  { id: 'char:janusz', name: 'Janusz', img: './assets/avatars/janusz.png', color: '#7ED321' },
  { id: 'char:grazyna', name: 'Grażyna', img: './assets/avatars/grazyna.png', color: '#EC4899' },
  { id: 'char:sebek', name: 'Sebek', img: './assets/avatars/sebek.png', color: '#3B82F6' },
  { id: 'char:bartosz', name: 'Bartosz', img: './assets/avatars/bartosz.png', color: '#22C55E' },
  { id: 'char:jakub', name: 'Jakub', img: './assets/avatars/jakub.png', color: '#F59E0B' },
  { id: 'char:czarek', name: 'Czarek', img: './assets/avatars/czarek.png', color: '#0EA5E9' },
  { id: 'char:rafal', name: 'Rafał', img: './assets/avatars/rafal.png', color: '#84CC16' },
  { id: 'char:agnieszka', name: 'Agnieszka', img: './assets/avatars/agnieszka.png', color: '#D946EF' },
  { id: 'char:wojtek', name: 'Wojtek', img: './assets/avatars/wojtek.png', color: '#06B6D4' },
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

export function renderAvatarHtml(avatar, size = 56, extraClass = '') {
  const ch = findCharacterAvatar(avatar);
  if (ch) {
    return `<img src="${ch.img}" alt="${ch.name}" class="avatar-img ${extraClass}" style="width:${size}px;height:${size}px;border-color:${ch.color};" />`;
  }
  const safe = String(avatar ?? '🐸').replace(/[&<>"']/g, '');
  return `<span class="avatar-emoji ${extraClass}" style="font-size:${Math.round(size * 0.62)}px;line-height:1;">${safe}</span>`;
}
