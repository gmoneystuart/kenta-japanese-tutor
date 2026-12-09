// Speech playback with caching: Gemini TTS first, browser voice as a free fallback.
import { db, kvGet } from './db.js';
import { tts } from './gemini.js';

let current;
const inflight = new Map();

async function hashKey(text, voice) {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode('v2|' + voice + '|' + text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function getAudio(text, voice) {
  voice = voice || (await kvGet('voice', 'Puck'));
  const key = await hashKey(text, voice);
  const cached = await db.get('audio', key);
  if (cached) return cached;
  if (inflight.has(key)) return inflight.get(key);
  const p = tts(text, { voice })
    .then(async blob => { await db.put('audio', blob, key); return blob; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

function japaneseVoices() {
  return new Promise(resolve => {
    const get = () => speechSynthesis.getVoices().filter(v => /^ja/i.test(v.lang));
    if (speechSynthesis.getVoices().length) return resolve(get());
    speechSynthesis.onvoiceschanged = () => resolve(get());
    setTimeout(() => resolve(get()), 1000);
  });
}

let warnedNoVoice = false;
async function browserSpeak(text, rate = 1) {
  if (!('speechSynthesis' in window)) return false;
  const voices = await japaneseVoices();
  // Never read Japanese with an English voice: that is what produces the English accent.
  if (!voices.length) {
    if (!warnedNoVoice) {
      warnedNoVoice = true;
      window.dispatchEvent(new CustomEvent('kenta-toast', { detail: 'No Japanese voice on this device, and Gemini audio is unavailable right now (often the free daily limit). Install a Japanese voice in your phone or Windows speech settings, or try again later.' }));
    }
    return false;
  }
  return new Promise(resolve => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    u.rate = rate;
    const male = voices.find(v => /male|otoya|keita|ichiro|daichi|naoki/i.test(v.name) && !/female/i.test(v.name));
    if (male || voices[0]) u.voice = male || voices[0];
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  });
}

export function stopAudio() {
  if (current) { current.pause(); current = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

// speak(text, {voice, rate}) -> plays; resolves when finished.
export async function speak(text, { voice, rate = 1 } = {}) {
  stopAudio();
  const mode = await kvGet('ttsMode', 'gemini');
  if (mode === 'gemini') {
    try {
      const blob = await getAudio(text, voice);
      const url = URL.createObjectURL(blob);
      const a = new Audio(url);
      a.playbackRate = rate;
      a.preservesPitch = true;
      current = a;
      await new Promise((resolve) => { a.onended = resolve; a.onerror = resolve; a.play().catch(resolve); });
      URL.revokeObjectURL(url);
      return;
    } catch (e) {
      console.warn('Gemini TTS failed, using browser voice', e);
    }
  }
  await browserSpeak(text, rate);
}

// Warm the cache for a list of sentences (used after lesson creation). Errors are ignored.
export async function prefetch(texts, voice) {
  if ((await kvGet('ttsMode', 'gemini')) !== 'gemini') return;
  for (const t of texts) {
    try { await getAudio(t, voice); } catch (e) { if (e.status === 429) return; }
  }
}
