/**
 * Pure deterministic quiz & party game engine for "Wielki Turniej".
 * Handles seeded shuffling, LRU anti-repeat selection, option remapping,
 * answer validation across question types, and fair scoring.
 */

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const WHEEL_SEGMENTS = [
  { id: 'classic', label: 'Klasyk', shortLabel: '×1', multiplier: 1, color: '#006B2F', textColor: '#FFFFFF', kind: 'multiplier', description: 'Standardowa punktacja za trudność i szybkość.' },
  { id: 'double', label: 'Podwójne Punkty', shortLabel: '×2', multiplier: 2, color: '#7ED321', textColor: '#0E2414', kind: 'multiplier', description: 'Ta runda liczy się podwójnie!' },
  { id: 'speed', label: 'Szybka Runda', shortLabel: '12s', multiplier: 1.5, timeLimitOverride: 12, color: '#F06449', textColor: '#FFFFFF', kind: 'speed', description: 'Tylko 12 sekund na odpowiedź, ale punkty ×1.5!' },
  { id: 'bonus', label: 'Koszyk Bonusowy', shortLabel: '+150', multiplier: 1, bonusFlat: 150, color: '#FACC15', textColor: '#1F2937', kind: 'bonus', description: 'Poprawna odpowiedź daje ekstra +150 pkt!' },
  { id: 'steal', label: 'Gorące Krzesła', shortLabel: '×1.5', multiplier: 1.5, color: '#3B82F6', textColor: '#FFFFFF', kind: 'multiplier', description: 'Stawka rośnie o 50% dla najodważniejszych!' },
  { id: 'triple', label: 'Wielki Finał', shortLabel: '×3', multiplier: 3, color: '#D92638', textColor: '#FFFFFF', kind: 'multiplier', description: 'Jackpot! Wszystkie punkty w rundzie ×3!' },
];

export const BASE_POINTS_BY_DIFFICULTY = {
  1: 100,
  2: 150,
  3: 200,
  4: 250,
  5: 300,
};

/**
 * Mulberry32 deterministic PRNG from integer seed.
 */
export function createRng(seed) {
  let t = (seed >>> 0) || 1;
  return function next() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStringToSeed(str) {
  let h = 2166136261;
  const s = String(str);
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateRoomCode(length = 5, rng = Math.random) {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(rng() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

/**
 * Fisher-Yates shuffle returning a new array.
 */
export function shuffleArray(items, rng = Math.random) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Normalizes Polish/Unicode text for fuzzy answer matching and deduping.
 */
export function normalizeText(text) {
  if (typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) dp[j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

/**
 * Shuffles options for MCQ questions while remapping the correct answer index.
 */
export function prepareQuestionForRound(question, rng = Math.random) {
  const q = structuredClone(question);
  if (q.type === 'mcq' && Array.isArray(q.options) && typeof q.answer === 'number') {
    const indexed = q.options.map((label, idx) => ({ label, isCorrect: idx === q.answer }));
    const shuffled = shuffleArray(indexed, rng);
    q.options = shuffled.map((o) => o.label);
    q.answer = shuffled.findIndex((o) => o.isCorrect);
  }
  if (q.type === 'order' && Array.isArray(q.options)) {
    q.correctOrder = q.options.slice();
    q.options = shuffleArray(q.options, rng);
    // Avoid accidentally serving already-sorted list if length >= 3
    if (
      q.options.length >= 3 &&
      q.options.every((item, i) => item === q.correctOrder[i])
    ) {
      [q.options[0], q.options[1]] = [q.options[1], q.options[0]];
    }
  }
  return q;
}

/**
 * Strips sensitive answer/explanation fields before sending to players in live play.
 */
export function sanitizeQuestionForClient(question) {
  const { answer, acceptedAnswers, correctOrder, explanation, ...safe } = question;
  return safe;
}

/**
 * Selects questions with anti-repeat LRU tracking, category round-robin,
 * and optional progressive difficulty ramp-up.
 */
export function selectQuestions(pool, options = {}) {
  const {
    count = 10,
    categories = null,
    types = null,
    difficulty = null,
    seenMap = {}, // { [questionId]: timestampMs }
    seed = null,
    progressiveDifficulty = true,
  } = options;

  const rng = seed !== null && seed !== undefined
    ? createRng(typeof seed === 'string' ? hashStringToSeed(seed) : seed)
    : Math.random;

  let filtered = pool.filter((q) => {
    if (Array.isArray(categories) && categories.length > 0 && !categories.includes(q.category)) {
      return false;
    }
    if (Array.isArray(types) && types.length > 0 && !types.includes(q.type)) {
      return false;
    }
    if (difficulty && difficulty !== 'all') {
      if (difficulty === 'easy' && q.difficulty > 2) return false;
      if (difficulty === 'medium' && (q.difficulty < 2 || q.difficulty > 3)) return false;
      if (difficulty === 'hard' && q.difficulty < 3) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    filtered = pool.slice();
  }

  const unseen = shuffleArray(
    filtered.filter((q) => !seenMap[q.id]),
    rng
  );
  const seen = filtered
    .filter((q) => Boolean(seenMap[q.id]))
    .sort((a, b) => (seenMap[a.id] || 0) - (seenMap[b.id] || 0));

  const candidatePool = unseen.concat(seen);
  const chosen = [];
  const usedIds = new Set();

  // Category round-robin to avoid repeating the same category back-to-back
  let lastCategory = null;
  for (let round = 0; round < count; round += 1) {
    let pickIdx = candidatePool.findIndex(
      (q) => !usedIds.has(q.id) && q.category !== lastCategory
    );
    if (pickIdx === -1) {
      pickIdx = candidatePool.findIndex((q) => !usedIds.has(q.id));
    }
    if (pickIdx === -1) break;
    const picked = candidatePool[pickIdx];
    usedIds.add(picked.id);
    chosen.push(picked);
    lastCategory = picked.category;
  }

  if (progressiveDifficulty && chosen.length >= 4) {
    chosen.sort((a, b) => (a.difficulty || 2) - (b.difficulty || 2));
  }

  const exhaustedUnseen = unseen.length < count;
  return {
    questions: chosen.map((q) => prepareQuestionForRound(q, rng)),
    exhaustedUnseen,
    totalMatching: filtered.length,
    unseenAvailable: unseen.length,
  };
}

/**
 * Evaluates a submitted player answer against a prepared round question.
 */
export function evaluateAnswer(question, submittedAnswer) {
  if (submittedAnswer === null || submittedAnswer === undefined) {
    return { isCorrect: false, accuracy: 0 };
  }

  switch (question.type) {
    case 'mcq': {
      const ok = Number(submittedAnswer) === Number(question.answer);
      return { isCorrect: ok, accuracy: ok ? 1 : 0 };
    }
    case 'true_false': {
      const expected = Boolean(question.answer);
      const actual =
        submittedAnswer === true ||
        submittedAnswer === 'true' ||
        submittedAnswer === 1 ||
        submittedAnswer === '1';
      const ok = expected === actual;
      return { isCorrect: ok, accuracy: ok ? 1 : 0 };
    }
    case 'open_text': {
      const normUser = normalizeText(String(submittedAnswer));
      if (!normUser) return { isCorrect: false, accuracy: 0 };
      const accepted = Array.isArray(question.acceptedAnswers)
        ? question.acceptedAnswers
        : [String(question.answer ?? '')];
      for (const candidate of accepted) {
        const normCand = normalizeText(candidate);
        if (!normCand) continue;
        if (normUser === normCand) return { isCorrect: true, accuracy: 1 };
        const maxDist = normCand.length >= 7 ? 2 : normCand.length >= 4 ? 1 : 0;
        if (maxDist > 0 && levenshteinDistance(normUser, normCand) <= maxDist) {
          return { isCorrect: true, accuracy: 0.95 };
        }
      }
      return { isCorrect: false, accuracy: 0 };
    }
    case 'numeric': {
      const val = Number(String(submittedAnswer).replace(',', '.').trim());
      if (!Number.isFinite(val)) return { isCorrect: false, accuracy: 0 };
      const target = Number(question.answer);
      const tol = Number(question.tolerance ?? 0);
      const diff = Math.abs(val - target);
      if (diff <= tol) {
        const accuracy = tol === 0 ? 1 : Math.max(0.5, 1 - diff / (tol * 2));
        return { isCorrect: true, accuracy, diff };
      }
      return { isCorrect: false, accuracy: 0, diff };
    }
    case 'order': {
      const correct = question.correctOrder || question.options;
      if (!Array.isArray(submittedAnswer) || submittedAnswer.length !== correct.length) {
        return { isCorrect: false, accuracy: 0 };
      }
      const exact = correct.every((item, i) => item === submittedAnswer[i]);
      return { isCorrect: exact, accuracy: exact ? 1 : 0 };
    }
    default:
      return { isCorrect: false, accuracy: 0 };
  }
}

export function getExpectedAnswerText(question) {
  if (!question) return '';
  if (question.type === 'mcq' && Array.isArray(question.options)) {
    return String(question.options[question.answer] ?? '');
  }
  if (question.type === 'true_false') {
    return question.answer ? 'Prawda' : 'Fałsz';
  }
  if (question.type === 'open_text') {
    return Array.isArray(question.acceptedAnswers) ? String(question.acceptedAnswers[0] ?? '') : String(question.answer ?? '');
  }
  if (question.type === 'numeric') {
    return `${question.answer}${question.unit ? ` ${question.unit}` : ''}`;
  }
  if (question.type === 'order') {
    return (question.correctOrder || question.options || []).join(' → ');
  }
  return String(question.answer ?? '');
}

/**
 * Evaluates a free-text (open-ended) answer against ANY question type (including MCQ questions asked without options).
 */
export function evaluateOpenAnswer(question, submittedText) {
  const raw = String(submittedText ?? '').trim();
  const normUser = normalizeText(raw);
  if (!normUser) return { isCorrect: false, accuracy: 0 };

  if (question.type === 'true_false') {
    const isYes = ['prawda', 'tak', 'true', 'p'].includes(normUser);
    const isNo = ['falsz', 'nie', 'false', 'f'].includes(normUser);
    if (!isYes && !isNo) return { isCorrect: false, accuracy: 0 };
    const ok = Boolean(question.answer) === isYes;
    return { isCorrect: ok, accuracy: ok ? 1 : 0 };
  }

  if (question.type === 'numeric') {
    return evaluateAnswer(question, raw);
  }

  let candidates = [];
  if (question.type === 'open_text') {
    candidates = Array.isArray(question.acceptedAnswers)
      ? question.acceptedAnswers
      : [String(question.answer ?? '')];
  } else if (question.type === 'mcq' && Array.isArray(question.options)) {
    const correct = String(question.options[question.answer] ?? '');
    candidates = [correct];
    // Allow answering by surname when correct option is "Imię Nazwisko"
    const words = correct.split(/\s+/).filter(Boolean);
    if (words.length >= 2 && words[words.length - 1].length >= 4) {
      candidates.push(words[words.length - 1]);
    }
  } else {
    candidates = [String(question.answer ?? '')];
  }

  for (const cand of candidates) {
    const normCand = normalizeText(cand);
    if (!normCand) continue;
    if (normUser === normCand) return { isCorrect: true, accuracy: 1 };
    const maxDist = normCand.length >= 8 ? 2 : normCand.length >= 4 ? 1 : 0;
    if (maxDist > 0 && levenshteinDistance(normUser, normCand) <= maxDist) {
      return { isCorrect: true, accuracy: 0.95 };
    }
  }
  return { isCorrect: false, accuracy: 0 };
}

/**
 * Calculates fair round score: base difficulty + gentle speed bonus + streak + wheel modifier.
 */
export function calculateScore({
  difficulty = 2,
  isCorrect = false,
  elapsedMs = 0,
  timeLimitSec = 20,
  streak = 0,
  multiplier = 1,
  bonusFlat = 0,
  accuracy = 1,
}) {
  if (!isCorrect) {
    return { points: 0, breakdown: { base: 0, speed: 0, streak: 0, bonus: 0, multiplier } };
  }
  const base = BASE_POINTS_BY_DIFFICULTY[difficulty] || 150;
  const totalMs = Math.max(1000, timeLimitSec * 1000);
  // 1s reading grace window so network lag isn't penalized unfairly
  const effectiveElapsed = Math.max(0, elapsedMs - 1000);
  const ratio = Math.max(0, Math.min(1, 1 - effectiveElapsed / totalMs));
  const speed = Math.round(ratio * 100);
  const streakBonus = Math.min(125, Math.max(0, streak) * 25);
  const raw = Math.round((base + speed + streakBonus) * Math.max(0.5, accuracy));
  const points = Math.round(raw * multiplier + bonusFlat);
  return {
    points,
    breakdown: { base, speed, streak: streakBonus, bonus: bonusFlat, multiplier },
  };
}

export function pickWheelSegment(rng = Math.random) {
  const idx = Math.floor(rng() * WHEEL_SEGMENTS.length);
  return { index: idx, segment: WHEEL_SEGMENTS[idx] };
}
