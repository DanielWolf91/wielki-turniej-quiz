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

export const AVATARS = ['🐸', '🌭', '☕', '🎉', '🔥', '😎', '🦊', '🚀', '🎸', '🍕', '⭐', '🏆'];
export const PODIUM_COLORS = ['#3B82F6', '#F06449', '#FACC15', '#7ED321', '#A855F7', '#EC4899', '#14B8A6', '#F97316'];
