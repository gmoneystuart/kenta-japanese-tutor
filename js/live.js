// Gemini Live session: microphone in (16 kHz PCM), Kenta's voice out (24 kHz PCM),
// live transcripts of both sides, and a save_correction tool for the retry loop.
import { getKey, models, base64ToBytes, bytesToBase64 } from './gemini.js';

const WS_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

const TOOLS = [{
  functionDeclarations: [{
    name: 'save_correction',
    description: 'Save a corrected sentence as a flashcard after correcting a real mistake by the learner.',
    parameters: {
      type: 'OBJECT',
      properties: {
        said: { type: 'STRING', description: 'What the learner said (as heard), in Japanese or English.' },
        correct: { type: 'STRING', description: 'The correct, natural casual Japanese sentence.' },
        reading: { type: 'STRING', description: 'The correct sentence in hiragana.' },
        explanation: { type: 'STRING', description: 'One short English sentence explaining the fix.' },
      },
      required: ['said', 'correct', 'explanation'],
    },
  }],
}];

function downsampleTo16k(input, inRate) {
  if (inRate === 16000) return input;
  const ratio = inRate / 16000;
  const outLen = Math.floor(input.length / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio), end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = sum / Math.max(1, end - start);
  }
  return out;
}

function floatToPcm16Bytes(f32) {
  const out = new Int16Array(f32.length);
  for (let i = 0; i < f32.length; i++) {
    const s = Math.max(-1, Math.min(1, f32[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return new Uint8Array(out.buffer);
}

export class LiveSession {
  constructor({ system, voice, onUserText, onAiText, onTurnComplete, onInterrupted, onCorrection, onStatus, onLevel }) {
    Object.assign(this, { system, voice, onUserText, onAiText, onTurnComplete, onInterrupted, onCorrection, onStatus, onLevel });
    this.ws = null;
    this.ready = false;
    this.micOn = false;
    this.resumeHandle = null;
    this.minimalSetup = false;
    this.closedByUser = false;
    this.playCtx = null;
    this.nextPlayTime = 0;
    this.sources = new Set();
  }

  status(s, detail) { this.onStatus?.(s, detail); }

  async connect({ kickoff = true } = {}) {
    const key = await getKey();
    const { live } = await models();
    if (!live) throw new Error('No Live (voice) model is available for this API key. Open Settings and tap "Check models".');
    this.model = live;
    this.closedByUser = false;
    this.status('connecting');
    await this.ensurePlayback();
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`${WS_URL}?key=${encodeURIComponent(key)}`);
      this.ws = ws;
      let settled = false;
      ws.onopen = () => ws.send(JSON.stringify(this.setupMessage()));
      ws.onmessage = async (ev) => {
        const raw = typeof ev.data === 'string' ? ev.data : await ev.data.text();
        let msg;
        try { msg = JSON.parse(raw); } catch { return; }
        if (msg.setupComplete !== undefined) {
          this.ready = true;
          this.status('live');
          if (kickoff && !this.resumeHandle) this.sendText('（会話を始めてください / Please start the conversation.）', true);
          if (!settled) { settled = true; resolve(); }
          return;
        }
        this.handle(msg);
      };
      ws.onerror = () => { /* onclose carries the details */ };
      ws.onclose = (ev) => {
        this.ready = false;
        const wasSetup = settled;
        if (!settled && !this.minimalSetup && (ev.code === 1007 || ev.code === 1008 || /invalid|unknown|field/i.test(ev.reason))) {
          // Retry once with a minimal setup in case an optional feature is not supported by this model.
          this.minimalSetup = true;
          this.connect({ kickoff }).then(resolve, reject);
          return;
        }
        if (!settled) { settled = true; reject(new Error(`Could not start the voice session (${ev.code}${ev.reason ? ': ' + ev.reason : ''}).`)); }
        this.stopMic();
        if (this.closedByUser) { this.status('closed'); return; }
        if (wasSetup && this.resumeHandle && !this._reconnecting) {
          this._reconnecting = true;
          this.status('reconnecting');
          setTimeout(() => this.connect({ kickoff: false }).then(() => { this._reconnecting = false; return this.startMic(); })
            .catch(() => { this._reconnecting = false; this.status('ended', ev.reason); }), 300);
          return;
        }
        this.status('ended', ev.reason || `code ${ev.code}`);
      };
    });
  }

  setupMessage() {
    const setup = {
      model: `models/${this.model}`,
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.voice || 'Puck' } } },
      },
      systemInstruction: { parts: [{ text: this.system }] },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
    };
    if (!this.minimalSetup) {
      setup.tools = TOOLS;
      setup.sessionResumption = this.resumeHandle ? { handle: this.resumeHandle } : {};
      setup.contextWindowCompression = { slidingWindow: {} };
    }
    return { setup };
  }

  handle(msg) {
    if (msg.sessionResumptionUpdate?.newHandle && msg.sessionResumptionUpdate.resumable !== false) {
      this.resumeHandle = msg.sessionResumptionUpdate.newHandle;
    }
    if (msg.goAway) this.status('reconnecting');
    const sc = msg.serverContent;
    if (sc) {
      if (sc.interrupted) { this.flushPlayback(); this.onInterrupted?.(); }
      for (const part of sc.modelTurn?.parts || []) {
        if (part.inlineData?.data && /audio/.test(part.inlineData.mimeType || 'audio')) this.play(part.inlineData.data, part.inlineData.mimeType);
      }
      if (sc.inputTranscription?.text) this.onUserText?.(sc.inputTranscription.text);
      if (sc.outputTranscription?.text) this.onAiText?.(sc.outputTranscription.text);
      if (sc.turnComplete) this.onTurnComplete?.();
    }
    if (msg.toolCall?.functionCalls?.length) {
      const responses = msg.toolCall.functionCalls.map(fc => {
        if (fc.name === 'save_correction') this.onCorrection?.(fc.args || {});
        return { id: fc.id, name: fc.name, response: { result: 'saved' } };
      });
      this.send({ toolResponse: { functionResponses: responses } });
    }
  }

  send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj));
  }

  sendText(text, hidden = false) {
    this.send({ clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true } });
    return hidden;
  }

  // ---- microphone ----
  async startMic() {
    if (this.micOn) return;
    this.micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    this.micCtx = new AudioContext();
    await this.micCtx.audioWorklet.addModule(new URL('./mic-worklet.js', import.meta.url));
    const src = this.micCtx.createMediaStreamSource(this.micStream);
    this.worklet = new AudioWorkletNode(this.micCtx, 'mic-capture');
    const rate = this.micCtx.sampleRate;
    this.worklet.port.onmessage = (e) => {
      if (!this.ready) return;
      const f32 = e.data;
      let peak = 0;
      for (let i = 0; i < f32.length; i += 32) peak = Math.max(peak, Math.abs(f32[i]));
      this.onLevel?.(peak);
      const pcm = floatToPcm16Bytes(downsampleTo16k(f32, rate));
      this.send({ realtimeInput: { audio: { data: bytesToBase64(pcm), mimeType: 'audio/pcm;rate=16000' } } });
    };
    src.connect(this.worklet);
    this.micOn = true;
  }

  stopMic() {
    if (!this.micOn) return;
    this.micOn = false;
    try { this.worklet?.disconnect(); } catch {}
    this.micStream?.getTracks().forEach(t => t.stop());
    this.micCtx?.close();
    // Tell the server the audio stream paused so it can finish the turn.
    this.send({ realtimeInput: { audioStreamEnd: true } });
  }

  // ---- playback ----
  async ensurePlayback() {
    if (!this.playCtx || this.playCtx.state === 'closed') {
      this.playCtx = new AudioContext({ sampleRate: 24000 });
      this.nextPlayTime = 0;
    }
    if (this.playCtx.state === 'suspended') await this.playCtx.resume();
  }

  play(b64, mime = '') {
    const rate = Number((mime.match(/rate=(\d+)/) || [])[1] || 24000);
    const bytes = base64ToBytes(b64);
    const i16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.length / 2));
    const f32 = new Float32Array(i16.length);
    for (let i = 0; i < i16.length; i++) f32[i] = i16[i] / 32768;
    const buf = this.playCtx.createBuffer(1, f32.length, rate);
    buf.copyToChannel(f32, 0);
    const src = this.playCtx.createBufferSource();
    src.buffer = buf;
    src.connect(this.playCtx.destination);
    const now = this.playCtx.currentTime;
    if (this.nextPlayTime < now) this.nextPlayTime = now + 0.05;
    src.start(this.nextPlayTime);
    this.nextPlayTime += buf.duration;
    this.sources.add(src);
    src.onended = () => this.sources.delete(src);
  }

  flushPlayback() {
    for (const s of this.sources) { try { s.stop(); } catch {} }
    this.sources.clear();
    this.nextPlayTime = 0;
  }

  close() {
    this.closedByUser = true;
    this.stopMic();
    this.flushPlayback();
    try { this.ws?.close(); } catch {}
    this.playCtx?.close();
    this.playCtx = null;
  }
}
