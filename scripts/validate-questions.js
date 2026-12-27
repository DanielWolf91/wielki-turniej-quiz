#!/usr/bin/env node
/**
 * Automated QA validator for Wielki Turniej question packs.
 * Checks schema completeness, duplicate IDs, exact & near-duplicate prompts,
 * distractor length balance, time-sensitive wording, and outputs a coverage matrix.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeText } from '../src/engine/quizEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const packsDir = path.join(rootDir, 'data', 'packs', 'pl');
const manifestPath = path.join(packsDir, 'manifest.json');

const TIME_SENSITIVE_PATTERNS = [
  /\bobecnie\b/i,
  /\baktualnie\b/i,
  /\bteraz\b/i,
  /\bnajnowszy\b/i,
  /\bw tym roku\b/i,
  /\baktualny prezydent\b/i,
];

function jaccardSimilarity(a, b) {
  const setA = new Set(a.split(' ').filter((w) => w.length > 2));
  const setB = new Set(b.split(' ').filter((w) => w.length > 2));
  if (!setA.size || !setB.size) return 0;
  let inter = 0;
  for (const w of setA) if (setB.has(w)) inter += 1;
  return inter / (setA.size + setB.size - inter);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const allQuestions = [];
const errors = [];
const warnings = [];
const seenIds = new Set();
const seenPrompts = new Map();

for (const pack of manifest.packs) {
  const filePath = path.join(packsDir, pack.file);
  if (!fs.existsSync(filePath)) {
    errors.push(`Missing pack file: ${pack.file}`);
    continue;
  }
  const items = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  for (const q of items) {
    allQuestions.push(q);
    if (!q.id || typeof q.id !== 'string') {
      errors.push(`Question missing valid string id: ${JSON.stringify(q.prompt)}`);
      continue;
    }
    if (seenIds.has(q.id)) errors.push(`Duplicate id: ${q.id}`);
    seenIds.add(q.id);

    for (const field of ['category', 'difficulty', 'type', 'prompt']) {
      if (q[field] === undefined || q[field] === null || q[field] === '') {
        errors.push(`[${q.id}] Missing required field: ${field}`);
      }
    }

    if (q.difficulty < 1 || q.difficulty > 5) {
      errors.push(`[${q.id}] Difficulty out of range (1-5): ${q.difficulty}`);
    }

    if (q.prompt.length > 180) {
      warnings.push(`[${q.id}] Long prompt (${q.prompt.length} chars) — may wrap heavily on TV.`);
    }

    if (q.type === 'mcq') {
      if (!Array.isArray(q.options) || q.options.length < 2) {
        errors.push(`[${q.id}] MCQ must have at least 2 options`);
      } else {
        const uniqOpts = new Set(q.options.map((o) => normalizeText(String(o))));
        if (uniqOpts.size !== q.options.length) {
          errors.push(`[${q.id}] Duplicate options detected`);
        }
        if (typeof q.answer !== 'number' || q.answer < 0 || q.answer >= q.options.length) {
          errors.push(`[${q.id}] Invalid MCQ answer index: ${q.answer}`);
        } else {
          const correctLen = String(q.options[q.answer]).length;
          const wrongLens = q.options.filter((_, i) => i !== q.answer).map((o) => String(o).length);
          const avgWrong = wrongLens.reduce((s, n) => s + n, 0) / Math.max(1, wrongLens.length);
          if (avgWrong >= 4 && correctLen > avgWrong * 2.1) {
            warnings.push(`[${q.id}] Correct option is much longer than distractors (${correctLen} vs ${avgWrong.toFixed(1)})`);
          }
        }
      }
    } else if (q.type === 'true_false') {
      if (typeof q.answer !== 'boolean') {
        errors.push(`[${q.id}] true_false answer must be boolean`);
      }
    } else if (q.type === 'open_text') {
      if (!Array.isArray(q.acceptedAnswers) || q.acceptedAnswers.length === 0) {
        errors.push(`[${q.id}] open_text requires non-empty acceptedAnswers array`);
      }
    } else if (q.type === 'numeric') {
      if (typeof q.answer !== 'number') {
        errors.push(`[${q.id}] numeric answer must be a number`);
      }
    } else if (q.type === 'order') {
      if (!Array.isArray(q.options) || q.options.length < 3) {
        errors.push(`[${q.id}] order requires at least 3 options`);
      }
    }

    for (const pat of TIME_SENSITIVE_PATTERNS) {
      if (pat.test(q.prompt) && !q.validUntil) {
        warnings.push(`[${q.id}] Possibly time-sensitive prompt without validUntil: "${q.prompt}"`);
        break;
      }
    }

    const mediaKey = q.media?.src || q.media?.value || '';
    const normPrompt = normalizeText(q.prompt) + (mediaKey ? `|${mediaKey}` : '');
    if (seenPrompts.has(normPrompt)) {
      errors.push(`[${q.id}] Exact duplicate prompt of ${seenPrompts.get(normPrompt)}`);
    } else {
      if (!mediaKey) {
        for (const [prevNorm, prevId] of seenPrompts.entries()) {
          if (!prevNorm.includes('|') && jaccardSimilarity(normPrompt, prevNorm) >= 0.88) {
            warnings.push(`[${q.id}] Near-duplicate prompt of ${prevId}: "${q.prompt}"`);
            break;
          }
        }
      }
      seenPrompts.set(normPrompt, q.id);
    }
  }
}

const byCat = {};
const byType = {};
const byDiff = {};
for (const q of allQuestions) {
  byCat[q.category] = (byCat[q.category] || 0) + 1;
  byType[q.type] = (byType[q.type] || 0) + 1;
  byDiff[q.difficulty] = (byDiff[q.difficulty] || 0) + 1;
}

console.log('=== Wielki Turniej Question Bank QA Report ===');
console.log(`Total questions: ${allQuestions.length}`);
console.log('By category:', byCat);
console.log('By type:', byType);
console.log('By difficulty:', byDiff);
console.log(`Errors: ${errors.length} | Warnings: ${warnings.length}`);

if (warnings.length) {
  console.log('\nWarnings:');
  for (const w of warnings.slice(0, 20)) console.log('  ⚠', w);
}
if (errors.length) {
  console.error('\nErrors:');
  for (const e of errors) console.error('  ✗', e);
  process.exit(1);
}
console.log('\n✓ All question packs passed validation.');
