// Lesson generation (one per plan day), cached in IndexedDB, with linked flashcards.
import { db } from './db.js';
import { generateJSON } from './gemini.js';
import { lessonGenPrompt } from './prompts.js';
import { knownWords, newCard, addCards } from './srs.js';
import { CURRICULUM } from './curriculum.js';

export async function getLesson(id) { return db.get('lessons', id); }

export async function generateLesson(entry) {
  const known = await knownWords();
  const prev = (await db.all('lessons')).flatMap(l => (l.vocab || []).map(v => v.word));
  const data = await generateJSON(lessonGenPrompt({ entry, knownWords: known, prevVocab: prev }));
  const knownSet = new Set([...known, ...prev]);
  data.vocab = (data.vocab || []).filter(v => v.word && !knownSet.has(v.word));
  const lesson = { id: entry.id, day: entry.day, date: entry.date, entry, ...data, createdAt: new Date().toISOString() };
  await db.put('lessons', lesson);
  return lesson;
}

export function lessonCards(lesson) {
  const words = (lesson.vocab || []).map(v => newCard({
    id: `word:${v.word}`, lessonId: lesson.id, kind: 'word', front: v.word, reading: v.reading, meaning: v.meaning,
    emoji: v.emoji, example: v.example, exampleEn: v.exampleEn, mnemonic: v.mnemonic, pitch: v.pitch,
  }));
  const sentences = (lesson.grammarPoint?.examples || []).slice(0, 3).map(e => newCard({
    id: `sentence:${e.jp}`, lessonId: lesson.id, kind: 'sentence', front: e.jp, reading: e.reading, meaning: e.en,
    note: lesson.grammarPoint?.title,
  }));
  return [...words, ...sentences].map((c, i) => ({ ...c, order: i }));
}

export async function addLessonCards(lesson) {
  const n = await addCards(lessonCards(lesson));
  lesson.cardsAdded = true;
  await db.put('lessons', lesson);
  return n;
}

export async function addCorrectionCard({ said, correct, reading, explanation }) {
  if (!correct) return 0;
  return addCards([newCard({
    id: `fix:${correct}`, lessonId: 'corrections', kind: 'correction', front: correct, reading, meaning: explanation, note: said ? `You said: ${said}` : '',
  })]);
}

export function entryById(id) { return CURRICULUM.find(d => d.id === id); }
