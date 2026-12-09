// Gemini REST helpers: model discovery, JSON generation, text-to-speech.
import { kvGet, kvSet } from './db.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

export async function getKey() {
  const k = await kvGet('apiKey', '');
  if (!k) throw new Error('Add your free Gemini API key in Settings first.');
  return k;
}

async function api(path, { method = 'GET', body } = {}) {
  const key = await getKey();
  const res = await fetch(`${BASE}/${path}${path.includes('?') ? '&' : '?'}key=${encodeURIComponent(key)}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) {
    const msg = data?.error?.message || text.slice(0, 200);
    const err = new Error(`Gemini ${res.status}: ${msg}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// ---- Model discovery: pick the newest live, text and TTS models this key can use. ----
function versionScore(name) {
  const m = name.match(/gemini-(\d+(?:\.\d+)?)/);
  let score = m ? parseFloat(m[1]) * 100 : 0;
  if (/preview|exp/.test(name)) score -= 5;
  if (/\d{2}-\d{4}|\d{2}-\d{2}$/.test(name)) score -= 1; // dated snapshots
  return score;
}

export async function discoverModels() {
  const all = [];
  let pageToken = '';
  for (let i = 0; i < 5; i++) {
    const data = await api(`models?pageSize=1000${pageToken ? '&pageToken=' + pageToken : ''}`);
    all.push(...(data.models || []));
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  const names = all.map(m => ({ name: m.name.replace(/^models\//, ''), methods: m.supportedGenerationMethods || [] }));
  const live = names.filter(m => m.methods.includes('bidiGenerateContent') && !/translate/.test(m.name))
    .sort((a, b) => versionScore(b.name) - versionScore(a.name) + (/live/.test(b.name) - /live/.test(a.name)) * 1000);
  const tts = names.filter(m => /tts/.test(m.name) && m.methods.includes('generateContent'))
    .sort((a, b) => (/flash/.test(b.name) - /flash/.test(a.name)) * 1000 + versionScore(b.name) - versionScore(a.name));
  const text = names.filter(m => m.methods.includes('generateContent') && /flash/.test(m.name)
      && !/tts|live|image|audio|embed|lite|thinking|robotics|computer/.test(m.name))
    .sort((a, b) => versionScore(b.name) - versionScore(a.name));
  const picked = {
    live: live[0]?.name || '',
    tts: tts[0]?.name || '',
    text: text[0]?.name || '',
    options: { live: live.map(m => m.name), tts: tts.map(m => m.name), text: text.map(m => m.name) },
    checkedAt: new Date().toISOString(),
  };
  const current = await kvGet('models', {});
  // Keep user overrides when they are still available.
  for (const k of ['live', 'tts', 'text']) {
    if (current[k] && picked.options[k].includes(current[k]) && current.pinned?.[k]) picked[k] = current[k];
  }
  picked.pinned = current.pinned || {};
  await kvSet('models', picked);
  return picked;
}

export async function models() {
  let m = await kvGet('models', null);
  if (!m || !m.text) m = await discoverModels();
  return m;
}

// ---- JSON generation (lessons, glosses) ----
export async function generateJSON(prompt, { system, temperature = 0.8 } = {}) {
  const { text: model } = await models();
  if (!model) throw new Error('No text model is available for this API key.');
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const data = await api(`models/${model}:generateContent`, { method: 'POST', body });
  const txt = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
  try { return JSON.parse(txt); }
  catch { return JSON.parse(txt.replace(/^```json\s*|```$/g, '')); }
}

export async function generateText(prompt, { system, temperature = 0.4 } = {}) {
  const { text: model } = await models();
  const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature } };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const data = await api(`models/${model}:generateContent`, { method: 'POST', body });
  return (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
}

// ---- Text to speech: returns a WAV Blob ----
export async function tts(text, { voice } = {}) {
  const { tts: model } = await models();
  if (!model) throw new Error('No TTS model available.');
  const v = voice || (await kvGet('voice', 'Puck'));
  // Send only the Japanese text: any English instruction in the prompt gets read aloud
  // and pushes the voice toward an English accent.
  const body = (withLang) => ({
    contents: [{ role: 'user', parts: [{ text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: v } }, ...(withLang ? { languageCode: 'ja-JP' } : {}) },
    },
  });
  let data;
  try { data = await api(`models/${model}:generateContent`, { method: 'POST', body: body(true) }); }
  catch (e) {
    if (e.status !== 400) throw e;
    data = await api(`models/${model}:generateContent`, { method: 'POST', body: body(false) });
  }
  const part = (data.candidates?.[0]?.content?.parts || []).find(p => p.inlineData);
  if (!part) throw new Error('TTS returned no audio.');
  const rate = Number((part.inlineData.mimeType.match(/rate=(\d+)/) || [])[1] || 24000);
  const pcm = base64ToBytes(part.inlineData.data);
  if (/wav/.test(part.inlineData.mimeType)) return new Blob([pcm], { type: 'audio/wav' });
  return pcmToWav(pcm, rate);
}

export function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToBase64(bytes) {
  let s = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(s);
}

export function pcmToWav(pcmBytes, sampleRate, channels = 1) {
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + pcmBytes.length, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, channels, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * channels * 2, true);
  v.setUint16(32, channels * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcmBytes.length, true);
  return new Blob([header, pcmBytes], { type: 'audio/wav' });
}
