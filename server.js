import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import QRCode from 'qrcode';
import {
  WHEEL_SEGMENTS,
  generateRoomCode,
  selectQuestions,
  sanitizeQuestionForClient,
  evaluateAnswer,
  calculateScore,
  pickWheelSegment,
} from './src/engine/quizEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;
const HOST = (process.env.K_SERVICE || process.env.RENDER || process.env.NODE_ENV === 'production') ? '0.0.0.0' : '127.0.0.1';

// Load question bank from modular JSON packs
const packsDir = path.join(__dirname, 'data', 'packs', 'pl');
const manifest = JSON.parse(fs.readFileSync(path.join(packsDir, 'manifest.json'), 'utf8'));
const questionBank = [];
for (const pack of manifest.packs) {
  const items = JSON.parse(fs.readFileSync(path.join(packsDir, pack.file), 'utf8'));
  for (const q of items) {
    questionBank.push({ ...q, packName: pack.name, packIcon: pack.icon, packColor: pack.color });
  }
}

const AVATARS = ['🐸', '🌭', '☕', '🎉', '🔥', '😎', '🦊', '🚀', '🎸', '🍕', '⭐', '🏆'];
const CHARACTER_AVATAR_COLORS = {
  'char:janusz': '#7ED321',
  'char:grazyna': '#EC4899',
  'char:sebek': '#3B82F6',
  'char:bartosz': '#22C55E',
  'char:jakub': '#F59E0B',
  'char:czarek': '#0EA5E9',
  'char:rafal': '#84CC16',
  'char:agnieszka': '#D946EF',
  'char:wojtek': '#06B6D4',
};
const PODIUM_COLORS = ['#3B82F6', '#F06449', '#FACC15', '#7ED321', '#A855F7', '#EC4899', '#14B8A6', '#F97316'];

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Active live rooms map: code -> room state
const rooms = new Map();

function makePublicRoomSnapshot(room) {
  const players = Array.from(room.players.values())
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      score: p.score,
      streak: p.streak,
      connected: p.connected,
      answered: room.phase === 'QUESTION' ? room.answers.has(p.id) : false,
      lastDelta: p.lastDelta ?? 0,
      lastCorrect: p.lastCorrect ?? null,
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'pl'));

  const currentQ = room.questions[room.roundIndex] || null;
  const totalPlayers = players.length;
  const answeredCount = room.phase === 'QUESTION' ? room.answers.size : 0;

  let questionPayload = null;
  if (currentQ && ['QUESTION', 'LOCKED', 'REVEAL'].includes(room.phase)) {
    questionPayload = room.phase === 'REVEAL' ? currentQ : sanitizeQuestionForClient(currentQ);
  }

  let revealStats = null;
  if (room.phase === 'REVEAL' && currentQ) {
    const distribution = {};
    for (const entry of room.answers.values()) {
      const key = Array.isArray(entry.answer) ? entry.answer.join(' → ') : String(entry.answer);
      distribution[key] = (distribution[key] || 0) + 1;
    }
    revealStats = {
      correctCount: Array.from(room.answers.values()).filter((a) => a.isCorrect).length,
      totalAnswered: room.answers.size,
      distribution,
      correctAnswer: currentQ.type === 'order' ? currentQ.correctOrder : currentQ.answer,
      acceptedAnswers: currentQ.acceptedAnswers || null,
      explanation: currentQ.explanation || '',
    };
  }

  return {
    code: room.code,
    phase: room.phase,
    roundIndex: room.roundIndex,
    totalRounds: room.questions.length,
    settings: room.settings,
    wheel: room.currentWheel,
    wheelIndex: room.currentWheelIndex,
    endsAt: room.endsAt,
    players,
    totalPlayers,
    answeredCount,
    question: questionPayload,
    reveal: revealStats,
    updatedAt: Date.now(),
  };
}

function broadcastRoom(room) {
  io.to(room.code).emit('room:state', makePublicRoomSnapshot(room));
}

function clearRoomTimer(room) {
  if (room.timerId) {
    clearTimeout(room.timerId);
    room.timerId = null;
  }
}

function lockAndRevealRoom(room) {
  if (room.phase !== 'QUESTION') return;
  clearRoomTimer(room);
  room.phase = 'LOCKED';
  room.endsAt = null;
  broadcastRoom(room);

  const currentQ = room.questions[room.roundIndex];
  const wheel = room.currentWheel || WHEEL_SEGMENTS[0];
  const timeLimitSec = wheel.timeLimitOverride || currentQ.timeLimitSec || 20;

  for (const player of room.players.values()) {
    const sub = room.answers.get(player.id);
    if (sub && sub.isCorrect) {
      player.streak += 1;
      const scored = calculateScore({
        difficulty: currentQ.difficulty || 2,
        isCorrect: true,
        elapsedMs: sub.elapsedMs,
        timeLimitSec,
        streak: player.streak - 1,
        multiplier: wheel.multiplier || 1,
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
    }
  }

  setTimeout(() => {
    if (room.phase !== 'LOCKED') return;
    room.phase = 'REVEAL';
    broadcastRoom(room);
  }, 550);
}

function startQuestionPhase(room) {
  clearRoomTimer(room);
  const currentQ = room.questions[room.roundIndex];
  if (!currentQ) {
    room.phase = 'FINAL_PODIUM';
    room.endsAt = null;
    broadcastRoom(room);
    return;
  }
  const wheel = room.currentWheel || WHEEL_SEGMENTS[0];
  const timeLimitSec = room.settings.noTimer ? 0 : (wheel.timeLimitOverride || currentQ.timeLimitSec || 20);
  room.answers.clear();
  room.phase = 'QUESTION';
  room.questionStartedAt = Date.now();
  room.endsAt = timeLimitSec > 0 ? room.questionStartedAt + timeLimitSec * 1000 : null;
  broadcastRoom(room);

  if (timeLimitSec > 0) {
    room.timerId = setTimeout(() => {
      lockAndRevealRoom(room);
    }, timeLimitSec * 1000 + 350);
  }
}

// REST endpoints
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, questions: questionBank.length, rooms: rooms.size });
});

app.get('/api/meta', (_req, res) => {
  const counts = {};
  for (const q of questionBank) counts[q.category] = (counts[q.category] || 0) + 1;
  res.json({
    title: manifest.title,
    totalQuestions: questionBank.length,
    packs: manifest.packs.map((p) => ({ ...p, count: counts[p.id] || 0 })),
    wheelSegments: WHEEL_SEGMENTS,
    avatars: AVATARS,
  });
});

app.get('/api/qr/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    const proto = req.get('x-forwarded-proto') || req.protocol;
    const host = req.get('host');
    const joinUrl = `${proto}://${host}/join?code=${encodeURIComponent(code)}`;
    const dataUrl = await QRCode.toDataURL(joinUrl, {
      margin: 1,
      width: 300,
      color: { dark: '#0B2413', light: '#FFFFFF' },
    });
    res.json({ code, joinUrl, dataUrl });
  } catch (err) {
    res.status(500).json({ error: 'QR generation failed' });
  }
});

// Solo mode session endpoint (uses same selector & scoring logic)
app.post('/api/solo/start', (req, res) => {
  const { count = 10, categories = [], difficulty = 'all', seenIds = [], daily = false } = req.body || {};
  const seenMap = {};
  const now = Date.now();
  for (const id of Array.isArray(seenIds) ? seenIds : []) seenMap[id] = now;
  const seed = daily ? new Date().toISOString().slice(0, 10) : null;
  const result = selectQuestions(questionBank, {
    count: Math.min(30, Math.max(5, Number(count) || 10)),
    categories: Array.isArray(categories) && categories.length ? categories : null,
    difficulty,
    seenMap,
    seed,
    progressiveDifficulty: true,
  });
  res.json({
    questions: result.questions,
    exhaustedUnseen: result.exhaustedUnseen,
    totalMatching: result.totalMatching,
    wheelSegments: WHEEL_SEGMENTS,
  });
});

// Clean SPA-like routes for Host and Phone Controller
app.get('/host', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'host.html')));
app.get('/join', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'join.html')));
app.get('/solo', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'solo.html')));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: true, credentials: true },
});

io.on('connection', (socket) => {
  socket.on('room:create', (payload = {}, cb) => {
    let code = generateRoomCode(5);
    while (rooms.has(code)) code = generateRoomCode(5);

    const hostToken = crypto.randomBytes(16).toString('hex');
    const room = {
      code,
      hostToken,
      hostSocketId: socket.id,
      phase: 'LOBBY',
      roundIndex: -1,
      questions: [],
      settings: {
        count: Math.min(25, Math.max(3, Number(payload.count) || 10)),
        categories: Array.isArray(payload.categories) ? payload.categories : [],
        difficulty: payload.difficulty || 'all',
        useWheel: payload.useWheel !== false,
        noTimer: Boolean(payload.noTimer),
      },
      seenMap: {},
      currentWheel: WHEEL_SEGMENTS[0],
      currentWheelIndex: 0,
      endsAt: null,
      questionStartedAt: null,
      timerId: null,
      players: new Map(),
      answers: new Map(),
    };
    rooms.set(code, room);
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.isHost = true;

    cb?.({ ok: true, code, hostToken, state: makePublicRoomSnapshot(room) });
  });

  socket.on('room:hostReconnect', ({ code, hostToken } = {}, cb) => {
    const room = rooms.get(String(code || '').toUpperCase());
    if (!room || room.hostToken !== hostToken) {
      return cb?.({ ok: false, error: 'Pokój nie istnieje lub sesja hosta wygasła.' });
    }
    room.hostSocketId = socket.id;
    socket.join(room.code);
    socket.data.roomCode = room.code;
    socket.data.isHost = true;
    cb?.({ ok: true, state: makePublicRoomSnapshot(room) });
  });

  socket.on('room:join', ({ code, name, avatar } = {}, cb) => {
    const roomCode = String(code || '').trim().toUpperCase();
    const room = rooms.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Nie znaleziono pokoju o tym kodzie.' });

    const cleanName = String(name || '').trim().slice(0, 18);
    if (!cleanName) return cb?.({ ok: false, error: 'Wpisz swój nick, aby dołączyć.' });

    // Avoid duplicate names nicely
    let finalName = cleanName;
    const existingNames = new Set(Array.from(room.players.values()).map((p) => p.name.toLowerCase()));
    let suffix = 2;
    while (existingNames.has(finalName.toLowerCase())) {
      finalName = `${cleanName.slice(0, 15)} #${suffix}`;
      suffix += 1;
    }

    const playerId = crypto.randomBytes(8).toString('hex');
    const playerToken = crypto.randomBytes(16).toString('hex');
    const color = CHARACTER_AVATAR_COLORS[avatar] || PODIUM_COLORS[room.players.size % PODIUM_COLORS.length];
    const safeAvatar = (CHARACTER_AVATAR_COLORS[avatar] || AVATARS.includes(avatar)) ? avatar : AVATARS[room.players.size % AVATARS.length];

    const player = {
      id: playerId,
      token: playerToken,
      socketId: socket.id,
      name: finalName,
      avatar: safeAvatar,
      color,
      score: 0,
      streak: 0,
      connected: true,
      lastDelta: 0,
      lastCorrect: null,
    };
    room.players.set(playerId, player);
    socket.join(room.code);
    socket.data.roomCode = room.code;
    socket.data.playerId = playerId;

    broadcastRoom(room);
    cb?.({
      ok: true,
      player: { id: player.id, name: player.name, avatar: player.avatar, color: player.color },
      playerToken,
      state: makePublicRoomSnapshot(room),
    });
  });

  socket.on('room:reconnect', ({ code, playerToken } = {}, cb) => {
    const room = rooms.get(String(code || '').trim().toUpperCase());
    if (!room) return cb?.({ ok: false, error: 'Pokój już nie istnieje.' });
    const player = Array.from(room.players.values()).find((p) => p.token === playerToken);
    if (!player) return cb?.({ ok: false, error: 'Nie znaleziono Twojej sesji w tym pokoju.' });

    player.socketId = socket.id;
    player.connected = true;
    socket.join(room.code);
    socket.data.roomCode = room.code;
    socket.data.playerId = player.id;
    broadcastRoom(room);

    cb?.({
      ok: true,
      player: { id: player.id, name: player.name, avatar: player.avatar, color: player.color, score: player.score },
      answeredCurrent: room.answers.has(player.id),
      state: makePublicRoomSnapshot(room),
    });
  });

  socket.on('host:updateSettings', (settings = {}, cb) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !socket.data.isHost) return cb?.({ ok: false });
    room.settings = {
      count: Math.min(25, Math.max(3, Number(settings.count) || room.settings.count)),
      categories: Array.isArray(settings.categories) ? settings.categories : room.settings.categories,
      difficulty: settings.difficulty || room.settings.difficulty,
      useWheel: settings.useWheel !== undefined ? Boolean(settings.useWheel) : room.settings.useWheel,
      noTimer: settings.noTimer !== undefined ? Boolean(settings.noTimer) : room.settings.noTimer,
    };
    broadcastRoom(room);
    cb?.({ ok: true });
  });

  socket.on('host:kick', ({ playerId } = {}) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !socket.data.isHost) return;
    room.players.delete(playerId);
    room.answers.delete(playerId);
    broadcastRoom(room);
  });

  socket.on('host:startGame', (_payload = {}, cb) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !socket.data.isHost) return cb?.({ ok: false });
    const picked = selectQuestions(questionBank, {
      count: room.settings.count,
      categories: room.settings.categories.length ? room.settings.categories : null,
      difficulty: room.settings.difficulty,
      seenMap: room.seenMap,
      progressiveDifficulty: true,
    });
    const now = Date.now();
    for (const q of picked.questions) room.seenMap[q.id] = now;
    room.questions = picked.questions;
    room.roundIndex = 0;
    for (const p of room.players.values()) {
      p.score = 0;
      p.streak = 0;
      p.lastDelta = 0;
      p.lastCorrect = null;
    }

    if (room.settings.useWheel) {
      const spin = pickWheelSegment();
      room.currentWheelIndex = spin.index;
      room.currentWheel = spin.segment;
      room.phase = 'WHEEL';
      room.endsAt = null;
      broadcastRoom(room);
    } else {
      room.currentWheelIndex = 0;
      room.currentWheel = WHEEL_SEGMENTS[0];
      startQuestionPhase(room);
    }
    cb?.({ ok: true });
  });

  socket.on('host:beginRound', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !socket.data.isHost) return;
    if (room.phase === 'WHEEL' || room.phase === 'ROUND_INTRO') {
      startQuestionPhase(room);
    }
  });

  socket.on('host:skipQuestion', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !socket.data.isHost) return;
    if (room.phase === 'QUESTION') {
      lockAndRevealRoom(room);
    }
  });

  socket.on('host:nextRound', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !socket.data.isHost) return;
    if (room.roundIndex + 1 >= room.questions.length) {
      room.phase = 'FINAL_PODIUM';
      room.endsAt = null;
      broadcastRoom(room);
      return;
    }
    room.roundIndex += 1;
    // Spin wheel every round when enabled
    if (room.settings.useWheel) {
      const spin = pickWheelSegment();
      room.currentWheelIndex = spin.index;
      room.currentWheel = spin.segment;
      room.phase = 'WHEEL';
      room.endsAt = null;
      broadcastRoom(room);
    } else {
      startQuestionPhase(room);
    }
  });

  socket.on('host:showLeaderboard', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !socket.data.isHost) return;
    room.phase = 'LEADERBOARD';
    room.endsAt = null;
    broadcastRoom(room);
  });

  socket.on('host:playAgain', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !socket.data.isHost) return;
    clearRoomTimer(room);
    room.phase = 'LOBBY';
    room.roundIndex = -1;
    room.answers.clear();
    room.endsAt = null;
    for (const p of room.players.values()) {
      p.score = 0;
      p.streak = 0;
      p.lastDelta = 0;
      p.lastCorrect = null;
    }
    broadcastRoom(room);
  });

  socket.on('player:answer', ({ answer } = {}, cb) => {
    const room = rooms.get(socket.data.roomCode);
    const playerId = socket.data.playerId;
    if (!room || !playerId || room.phase !== 'QUESTION') {
      return cb?.({ ok: false, error: 'Runda nie przyjmuje teraz odpowiedzi.' });
    }
    // Idempotent guard: only accept the first submission per round
    if (room.answers.has(playerId)) {
      return cb?.({ ok: true, duplicate: true });
    }
    const currentQ = room.questions[room.roundIndex];
    const elapsedMs = Date.now() - (room.questionStartedAt || Date.now());
    const result = evaluateAnswer(currentQ, answer);
    room.answers.set(playerId, {
      answer,
      isCorrect: result.isCorrect,
      accuracy: result.accuracy,
      elapsedMs,
    });
    cb?.({ ok: true, accepted: true });
    broadcastRoom(room);

    // If all connected players answered, finish the question quickly
    const connectedPlayers = Array.from(room.players.values()).filter((p) => p.connected);
    if (connectedPlayers.length > 0 && connectedPlayers.every((p) => room.answers.has(p.id))) {
      setTimeout(() => lockAndRevealRoom(room), 300);
    }
  });

  socket.on('disconnect', () => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    if (!room) return;
    if (socket.data.playerId) {
      const p = room.players.get(socket.data.playerId);
      if (p) {
        p.connected = false;
        broadcastRoom(room);
      }
    }
  });
});

// Cleanup empty old rooms periodically
setInterval(() => {
  const cutoff = Date.now() - 4 * 60 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    if (room.players.size === 0 && (!room.questionStartedAt || room.questionStartedAt < cutoff)) {
      clearRoomTimer(room);
      rooms.delete(code);
    }
  }
}, 30 * 60 * 1000);

server.listen(PORT, HOST, () => {
  console.log(`Wielki Turniej server listening on http://localhost:${PORT} (${questionBank.length} questions)`);
});
