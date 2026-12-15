// Extra decks: ready-made card sets (e.g. class vocabulary) that sit beside the 28-day plan.
// Each one is added, studied and removed as a whole from the Cards tab.
import { db, kvGet, kvSet } from './db.js';
import { newCard, addCards, allCards } from './srs.js';
import { EXTRA_DECKS } from './decks/index.js';
import { buildQueue } from './srs.js';

export { EXTRA_DECKS };

export const deckById = (id) => EXTRA_DECKS.find(d => d.id === id);
export const isExtraDeck = (lessonId) => !!deckById(lessonId);

export function deckCards(deck) {
  return deck.items.map((it, i) => ({
    ...newCard({
      id: `${deck.id}:${it.kind}:${it.word}`, lessonId: deck.id, kind: it.kind, front: it.word, reading: it.reading,
      meaning: it.meaning, emoji: it.emoji, example: it.example, exampleEn: it.exampleEn,
      note: [it.group, it.note].filter(Boolean).join(' · '),
    }),
    order: i,
  }));
}

export const deckNewPerDay = (deck) => kvGet(`deckNewPerDay:${deck.id}`, deck.newPerDay);
export const setDeckNewPerDay = (deck, n) => kvSet(`deckNewPerDay:${deck.id}`, n);

export async function addDeck(deck) {
  return addCards(deckCards(deck));
}

// Deletes the deck's cards (and their progress). The review log is kept so your streak stays.
export async function removeDeck(deck) {
  const ids = (await allCards()).filter(c => c.lessonId === deck.id).map(c => c.id);
  for (const id of ids) await db.del('cards', id);
  return ids.length;
}

export async function deckStatus(deck) {
  const cards = (await allCards()).filter(c => c.lessonId === deck.id);
  if (!cards.length) return { added: false, total: deck.items.length };
  const { due, fresh } = await buildQueue({ lessonId: deck.id });
  const unseen = cards.filter(c => c.srs.state === 0).length;
  return { added: true, total: cards.length, due: due.length, fresh: fresh.length, unseen, seen: cards.length - unseen };
}
