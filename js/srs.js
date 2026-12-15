// Flashcards scheduled with FSRS (the algorithm Anki uses), via ts-fsrs.
import { fsrs, generatorParameters, createEmptyCard, Rating, State } from '../vendor/ts-fsrs.mjs';
import { db, kvGet, kvSet } from './db.js';
import { localDateStr } from './curriculum.js';
import { EXTRA_DECKS } from './decks/index.js';

let scheduler;
async function f() {
  if (!scheduler) {
    const retention = await kvGet('retention', 0.9);
    scheduler = fsrs(generatorParameters({ request_retention: retention, enable_fuzz: true, enable_short_term: true }));
  }
  return scheduler;
}
export function resetScheduler() { scheduler = null; }

export { Rating, State };

const reviveDates = (s) => ({ ...s, due: new Date(s.due), last_review: s.last_review ? new Date(s.last_review) : undefined });

export function newCard({ id, lessonId, kind = 'word', front, reading, meaning, emoji, example, exampleEn, mnemonic, pitch, note }) {
  return {
    id: id || `${kind}:${front}`,
    lessonId, kind, front, reading, meaning, emoji, example, exampleEn, mnemonic, pitch, note,
    createdAt: new Date().toISOString(),
    introducedOn: null, // set when first studied (counts toward the daily new-card limit)
    srs: createEmptyCard(new Date()),
  };
}

export async function addCards(cards) {
  const existing = new Set(await db.keys('cards'));
  const fresh = cards.filter(c => !existing.has(c.id));
  await db.putMany('cards', fresh);
  return fresh.length;
}

export async function allCards() {
  return (await db.all('cards')).map(c => ({ ...c, srs: reviveDates(c.srs) }));
}

// Build today's queue: due reviews first (oldest due first), then new cards up to the daily limit.
// Extra decks (e.g. class vocabulary) have their own daily new-card limit and only introduce new cards
// when studied on their own; their reviews still show up in the main queue.
export async function buildQueue({ lessonId } = {}) {
  const now = new Date();
  const today = localDateStr();
  const extraIds = new Set(EXTRA_DECKS.map(d => d.id));
  const deck = EXTRA_DECKS.find(d => d.id === lessonId);
  const limit = deck ? await kvGet(`deckNewPerDay:${deck.id}`, deck.newPerDay) : await kvGet('newPerDay', 20);
  const all = await allCards();
  const cards = lessonId ? all.filter(c => c.lessonId === lessonId) : all;
  const countsHere = c => (deck ? c.lessonId === deck.id : !extraIds.has(c.lessonId));
  const introducedToday = all.filter(c => c.introducedOn === today && countsHere(c)).length;
  // Like Anki's 20-minute "learn ahead" limit: short-step learning cards come back within the session.
  const learnAhead = new Date(now.getTime() + 20 * 60000);
  const isLearning = c => c.srs.state === State.Learning || c.srs.state === State.Relearning;
  const due = cards.filter(c => c.srs.state !== State.New && c.srs.due <= now).sort((a, b) => a.srs.due - b.srs.due);
  const ahead = cards.filter(c => isLearning(c) && c.srs.due > now && c.srs.due <= learnAhead).sort((a, b) => a.srs.due - b.srs.due);
  const fresh = cards.filter(c => c.srs.state === State.New && countsHere(c))
    .sort((a, b) => (a.lessonId || '').localeCompare(b.lessonId || '') || (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt))
    .slice(0, Math.max(0, limit - introducedToday));
  // Learning cards that come due within 20 minutes are shown only once nothing else is left.
  const queue = [...due, ...fresh];
  return { due, fresh, queue: queue.length ? queue : ahead };
}

export async function counts() {
  const { due, fresh } = await buildQueue();
  const all = await allCards();
  const today = localDateStr();
  const log = await db.all('log');
  const reviewedToday = log.filter(l => l.day === today).length;
  const learned = all.filter(c => c.srs.state === State.Review).length;
  return { due: due.length, fresh: fresh.length, total: all.length, learned, reviewedToday };
}

export async function preview(card) {
  const s = await f();
  const rec = s.repeat(card.srs, new Date());
  const out = {};
  for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy]) out[g] = rec[g].card.due;
  return out;
}

export async function grade(card, rating) {
  const s = await f();
  const now = new Date();
  const { card: next } = s.next(card.srs, now, rating);
  const updated = { ...card, srs: next, introducedOn: card.introducedOn || localDateStr() };
  await db.put('cards', updated);
  await db.put('log', { cardId: card.id, rating, at: now.toISOString(), day: localDateStr() });
  return updated;
}

export function humanInterval(due) {
  const mins = Math.max(1, Math.round((due - new Date()) / 60000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 31) return `${days}d`;
  const months = Math.round(days / 30);
  return months < 12 ? `${months}mo` : `${(days / 365).toFixed(1)}y`;
}

// Study streak from the review log.
export async function streak() {
  const days = new Set((await db.all('log')).map(l => l.day));
  let n = 0;
  const d = new Date();
  if (!days.has(localDateStr(d))) d.setDate(d.getDate() - 1);
  while (days.has(localDateStr(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---- Known words (e.g. from a JALUP / Anki export) ----
export async function knownWords() {
  const imported = await kvGet('knownWords', []);
  const fromCards = (await allCards()).filter(c => c.kind === 'word' && c.srs.state !== State.New).map(c => c.front);
  return [...new Set([...imported, ...fromCards])];
}

const JP = /[぀-ヿ㐀-鿿ｦ-ﾟ]/;
// Accepts an Anki "Notes in Plain Text" export, a CSV/TSV, or one word per line.
export function parseKnownWords(text) {
  const words = new Set();
  for (let line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    line = line.replace(/<[^>]+>/g, ' ').replace(/\[sound:[^\]]+\]/g, ' ').replace(/&nbsp;/g, ' ');
    const fields = line.split(/\t|,|;/).map(s => s.trim()).filter(Boolean);
    // First field that contains Japanese is taken as the word; strip furigana brackets like 食[た]べる.
    const field = fields.find(x => JP.test(x));
    if (!field) continue;
    const w = field.replace(/\s*\[[^\]]*\]/g, '').replace(/[「」『』。、！？!?.]/g, '').trim();
    if (w && w.length <= 12) words.add(w);
  }
  return [...words];
}

export async function saveKnownWords(list, { replace = false } = {}) {
  const prev = replace ? [] : await kvGet('knownWords', []);
  const merged = [...new Set([...prev, ...list])];
  await kvSet('knownWords', merged);
  return merged.length;
}
