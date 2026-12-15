import { kvGet, kvSet, exportBackup, importBackup, db } from './db.js';
import { CURRICULUM, todayEntry, prettyDate, grammarSoFar, localDateStr } from './curriculum.js';
import { discoverModels, generateText } from './gemini.js';
import { speak, stopAudio, prefetch } from './audio.js';
import { getLesson, generateLesson, addLessonCards, addCorrectionCard, entryById } from './lessons.js';
import { buildQueue, counts, grade, preview, humanInterval, Rating, streak, knownWords, parseKnownWords, saveKnownWords, allCards, resetScheduler } from './srs.js';
import { conversationSystem, lessonPracticeSystem, glossPrompt, GLOSS_SYSTEM } from './prompts.js';
import { LiveSession } from './live.js';
import { EXTRA_DECKS, deckById, isExtraDeck, deckStatus, addDeck, removeDeck } from './decks.js';
import { limits, setLimit, studyMoreToday, getDirection, setDirection } from './srs.js';

const view = document.getElementById('view');
const MALE_VOICES = ['Puck', 'Charon', 'Fenrir', 'Orus', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Enceladus', 'Iapetus', 'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Umbriel', 'Zubenelgenubi'];

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = view) => root.querySelector(sel);
const $$ = (sel, root = view) => [...root.querySelectorAll(sel)];
function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, ms);
}
function pill(text) {
  const p = document.getElementById('status-pill');
  p.hidden = !text; p.textContent = text || '';
}
// Kanji-only text (学校, 先生) can be read with Chinese pronunciation by the voice model.
// Single words are always voiced from their kana reading; sentences fall back to it when they have no kana.
const KANA = /[\u3040-\u30ff]/;
const sayWord = (word, reading) => (reading && KANA.test(reading) ? reading.replace(/\s+/g, '') : word);
const saySentence = (jp, reading) => (!KANA.test(jp) && reading && KANA.test(reading) ? reading : jp);
const sayCard = (c) => (c.kind === 'word' ? sayWord(c.front, c.reading) : saySentence(c.front, c.reading));
const speakBtn = (text, label = '▶') => `<button class="iconbtn" data-speak="${esc(text)}" title="Play">${label}</button>`;
function wireSpeak(root = view) {
  $$('[data-speak]', root).forEach(b => b.onclick = async (e) => {
    e.stopPropagation();
    b.disabled = true;
    try { await speak(b.dataset.speak, { rate: Number(b.dataset.rate || 1) }); } finally { b.disabled = false; }
  });
}
async function hasKey() { return !!(await kvGet('apiKey', '')); }

// ---------- router ----------
let cleanup = null;
async function route() {
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  stopAudio();
  const [name, arg] = (location.hash.slice(1) || 'today').split('/');
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.route === name || (name === 'lesson' && b.dataset.route === 'lessons') || (name === 'review' && b.dataset.route === 'cards')));
  window.scrollTo(0, 0);
  const views = { today: Today, lessons: Lessons, lesson: Lesson, talk: Talk, cards: Cards, review: Review, settings: Settings };
  try { await (views[name] || Today)(arg); }
  catch (e) { console.error(e); view.innerHTML = `<div class="card"><b>Something went wrong.</b><p class="small">${esc(e.message)}</p></div>`; }
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { location.hash = b.dataset.route; });
window.addEventListener('hashchange', route);

// ---------- Today ----------
async function Today() {
  const e = todayEntry();
  const keyOk = await hasKey();
  const c = await counts();
  const s = await streak();
  const lesson = await getLesson(e.id);
  const extras = await Promise.all(EXTRA_DECKS.map(async d => ({ d, st: await deckStatus(d) })));
  const inPlan = localDateStr() >= CURRICULUM[0].date && localDateStr() <= CURRICULUM.at(-1).date;
  view.innerHTML = `
    ${keyOk ? '' : `<div class="card" style="border-color:var(--accent)"><b>First step: add your free Gemini API key.</b>
      <p class="small">It powers Kenta's voice, lessons and card audio. Takes about 2 minutes.</p>
      <a class="btn primary" href="#settings">Open Settings</a></div>`}
    <h1>Day ${e.day} of 28 <span class="muted small">· ${prettyDate(e.date)}${inPlan ? '' : ' (plan day shown)'}</span></h1>
    <div class="progress"><div style="width:${Math.round(e.day / 28 * 100)}%"></div></div>
    <div class="card" style="margin-top:12px">
      <div class="row spread"><b>Today's focus</b>${e.light ? '<span class="tag light">Light day</span>' : e.review ? '<span class="tag">Review day</span>' : ''}</div>
      <p class="jp" style="margin:8px 0">${esc(e.grammar)}</p>
      <p class="small muted">Words: ${esc(e.theme)}<br>Speaking: ${esc(e.task)}</p>
    </div>
    <div class="grid2">
      <div class="card stat"><b>${c.due}</b><span class="small muted">cards due</span></div>
      <div class="card stat"><b>${c.fresh}</b><span class="small muted">new today</span></div>
      <div class="card stat"><b>${s}</b><span class="small muted">day streak</span></div>
      <div class="card stat"><b>${c.learned}</b><span class="small muted">cards learned</span></div>
    </div>
    <h2>Today's routine (about 2 hours)</h2>
    <div class="card">
      <div class="row spread"><span>1. Flashcards <span class="muted small">30 min</span></span><a class="btn ${c.due + c.fresh ? 'primary' : ''}" href="#review">${c.due + c.fresh ? 'Review' : 'Done'}</a></div>
    </div>
    ${extras.filter(x => x.st.added).map(({ d, st }) => `<div class="card">
      <div class="row spread"><span>${esc(d.title)} <span class="muted small">${st.due} due · ${st.fresh} new</span></span><a class="btn ${st.due + st.fresh ? 'primary' : ''}" href="#review/${encodeURIComponent(d.id)}">${st.due + st.fresh ? 'Study' : 'Done'}</a></div>
    </div>`).join('')}
    <div class="card">
      <div class="row spread"><span>2. Lesson <span class="muted small">30 min</span></span><a class="btn" href="#lesson/${e.id}">${lesson ? 'Open' : 'Create'}</a></div>
    </div>
    <div class="card">
      <div class="row spread"><span>3. Speak with Kenta <span class="muted small">25 min</span></span><a class="btn" href="#talk/today">Talk</a></div>
      <p class="small muted" style="margin:6px 0 0">Includes 15 min shadowing: repeat Kenta's lines out loud.</p>
    </div>
    <div class="card">
      <div class="row spread"><span>4. Listening <span class="muted small">20 min</span></span><span class="small muted">A Japanese podcast or vlog, ideally on a walk</span></div>
    </div>`;
}

// ---------- Lessons list ----------
async function Lessons() {
  const done = new Set((await db.all('lessons')).map(l => l.id));
  const t = todayEntry().id;
  view.innerHTML = `<h1>Lessons</h1><p class="small muted">One per day, Dec 8 to Jan 4. Each lesson creates its own flashcards.</p>
    <div class="card">${CURRICULUM.map(d => `
      <div class="lesson-row ${d.id === t ? 'today' : ''}" data-id="${d.id}">
        <div class="date">${prettyDate(d.date)}</div>
        <div class="title">${esc(d.grammar)}<div class="small muted">${esc(d.theme)}</div></div>
        ${done.has(d.id) ? '<span class="tag done">ready</span>' : d.light ? '<span class="tag light">light</span>' : d.review ? '<span class="tag">review</span>' : ''}
      </div>`).join('')}</div>`;
  $$('.lesson-row').forEach(r => r.onclick = () => { location.hash = 'lesson/' + r.dataset.id; });
}

// ---------- Lesson detail ----------
async function Lesson(id) {
  const entry = entryById(id) || todayEntry();
  let lesson = await getLesson(entry.id);
  const render = () => {
    if (!lesson) {
      view.innerHTML = `<a href="#lessons" class="small">← All lessons</a>
        <h1>${esc(prettyDate(entry.date))}: ${esc(entry.grammar)}</h1>
        <div class="card"><p>Words: ${esc(entry.theme)}<br>Speaking task: ${esc(entry.task)}</p>
        ${entry.light && !/Christmas|クリスマス|大晦日|あけまして/.test(entry.theme) ? '<p class="small muted">Light day: just do your flashcards and some listening. You can still create a lesson if you want.</p>' : ''}
        <button class="btn primary big" id="gen">Create this lesson with Kenta</button>
        <p class="small muted">Takes about 20 seconds. It skips words you already know.</p></div>`;
      $('#gen').onclick = async () => {
        if (!(await hasKey())) { location.hash = 'settings'; return; }
        $('#gen').disabled = true; $('#gen').innerHTML = '<span class="spinner"></span> Writing your lesson…';
        try { lesson = await generateLesson(entry); render(); }
        catch (e) { toast(e.message, 6000); $('#gen').disabled = false; $('#gen').textContent = 'Try again'; }
      };
      return;
    }
    const g = lesson.grammarPoint || {};
    view.innerHTML = `<a href="#lessons" class="small">← All lessons</a>
      <h1>${esc(lesson.title || entry.grammar)}</h1>
      <p class="small muted">${esc(prettyDate(entry.date))} · ${esc(entry.theme)}</p>
      <div class="row" style="margin-bottom:12px">
        <button class="btn primary" id="cards">${lesson.cardsAdded ? 'Cards added ✓' : `Add ${(lesson.vocab || []).length + Math.min(3, (g.examples || []).length)} flashcards`}</button>
        <a class="btn" href="#talk/lesson-${entry.id}">Practice by voice</a>
      </div>
      <div class="card"><h2 style="margin-top:0">Grammar: ${esc(g.title)}</h2>
        <p>${esc(g.explanation)}</p>
        ${g.formation ? `<p class="small"><b>How to form it:</b> ${esc(g.formation)}</p>` : ''}
        ${(g.examples || []).map(x => `<div class="row" style="align-items:flex-start;margin:8px 0">${speakBtn(saySentence(x.jp, x.reading))}<div><div class="jp">${esc(x.jp)}</div><div class="small muted">${esc(x.reading)}</div><div class="en">${esc(x.en)}</div></div></div>`).join('')}
      </div>
      <div class="card dialogue hidden-en" id="dlg"><div class="row spread"><h2 style="margin:0">Dialogue</h2>
        <div class="row"><button class="btn" id="playall">▶ Play all</button><button class="btn" id="toggle-en">Show English</button></div></div>
        ${(lesson.dialogue || []).map(l => `<div class="line">${speakBtn(l.jp)}<div class="who">${l.speaker === 'Y' ? 'ゆい' : '健太'}</div><div><div class="jp">${esc(l.jp)}</div><div class="en">${esc(l.en)}</div></div></div>`).join('')}
        <p class="small muted">Shadowing: play a line, pause, and say it out loud with the same rhythm.</p>
      </div>
      <div class="card"><h2 style="margin-top:0">Words (${(lesson.vocab || []).length})</h2>
        ${(lesson.vocab || []).map(v => `<div class="vocab"><div class="e">${esc(v.emoji || '')}</div><div style="flex:1">
          <div class="row">${speakBtn(sayWord(v.word, v.reading))}<span class="w">${esc(v.word)}</span><span class="muted">${esc(v.reading)}${v.pitch != null ? ` [${esc(v.pitch)}]` : ''}</span></div>
          <div>${esc(v.meaning)}</div>
          <div class="small"><span class="jp" style="font-size:15px">${esc(v.example)}</span> ${speakBtn(v.example, '♪')} <span class="en">${esc(v.exampleEn)}</span></div>
          ${v.mnemonic ? `<div class="small muted">💡 ${esc(v.mnemonic)}</div>` : ''}
        </div></div>`).join('')}
        <p class="small muted">Pitch numbers: 0 = flat (heiban), 1 = high then drops, 2+ = drops after that mora.</p>
      </div>
      <div class="card"><h2 style="margin-top:0">Quick drills</h2>
        ${(lesson.drills || []).map((d, i) => `<details style="margin:8px 0"><summary>${i + 1}. ${esc(d.en)}</summary><div class="row" style="margin-top:6px">${speakBtn(d.jp)}<span class="jp">${esc(d.jp)}</span></div></details>`).join('')}
        <p class="small muted">Say your answer out loud before opening it.</p>
      </div>
      ${lesson.culturalNote ? `<div class="card"><b>Culture note</b><p class="small">${esc(lesson.culturalNote)}</p></div>` : ''}
      <button class="btn danger" id="regen">Regenerate this lesson</button>`;
    wireSpeak();
    $('#toggle-en').onclick = () => { $('#dlg').classList.toggle('hidden-en'); $('#toggle-en').textContent = $('#dlg').classList.contains('hidden-en') ? 'Show English' : 'Hide English'; };
    let playing = false;
    $('#playall').onclick = async () => {
      if (playing) { playing = false; stopAudio(); $('#playall').textContent = '▶ Play all'; return; }
      playing = true; $('#playall').textContent = '■ Stop';
      const yuiVoice = await kvGet('voice2', 'Leda');
      const kentaVoice = await kvGet('voice', 'Puck');
      for (const l of lesson.dialogue || []) {
        if (!playing) break;
        await speak(l.jp, { voice: l.speaker === 'Y' ? yuiVoice : kentaVoice });
        await new Promise(r => setTimeout(r, 500));
      }
      playing = false; if ($('#playall')) $('#playall').textContent = '▶ Play all';
    };
    $('#cards').onclick = async () => {
      if (lesson.cardsAdded) { location.hash = 'review'; return; }
      const n = await addLessonCards(lesson);
      toast(`Added ${n} cards. They'll appear in your daily reviews.`);
      render();
      prefetch((lesson.vocab || []).map(v => sayWord(v.word, v.reading)));
    };
    $('#regen').onclick = async () => {
      if (!confirm('Write a fresh version of this lesson? Cards you already added stay.')) return;
      $('#regen').disabled = true; $('#regen').innerHTML = '<span class="spinner"></span> Rewriting…';
      try { const keep = lesson.cardsAdded; lesson = await generateLesson(entry); if (keep) await addLessonCards(lesson); render(); }
      catch (e) { toast(e.message, 6000); $('#regen').disabled = false; }
    };
  };
  render();
}

// ---------- Talk ----------
async function Talk(arg = '') {
  const today = todayEntry();
  let mode = 'free';
  let lessonEntry = null;
  if (arg === 'today') mode = 'today';
  if (arg.startsWith('lesson-')) { mode = 'lesson'; lessonEntry = entryById(arg.slice(7)); }
  const lesson = lessonEntry ? await getLesson(lessonEntry.id) : null;

  view.innerHTML = `
    <div class="talk-wrap">
      <div class="card" style="margin-bottom:8px">
        <div class="row">
          <select id="mode" style="flex:1">
            <option value="free">Free conversation</option>
            <option value="today">Today's task: ${esc(today.task)}</option>
            ${lessonEntry ? `<option value="lesson">Lesson practice: ${esc(lessonEntry.grammar)}</option>` : ''}
          </select>
        </div>
        <input type="text" id="topic" placeholder="Optional topic, e.g. soccer, my trip to Tokyo, church" style="margin-top:8px">
      </div>
      <div class="subs" id="subs"><p class="small muted" style="text-align:center">Tap the microphone to start. Kenta speaks first.<br>Tap any Japanese line for readings and a translation.<br>Use headphones for the best results.</p></div>
      <div class="talk-controls">
        <button class="mic" id="mic" title="Start or stop">🎙</button>
        <div style="flex:1">
          <div class="row"><input type="text" id="typed" placeholder="Or type in Japanese / English" style="flex:1"><button class="btn" id="send">Send</button></div>
          <div class="row small" style="margin-top:6px">
            <button class="btn" data-quick="もうちょっとゆっくり言って。">🐢 Slower</button>
            <button class="btn" data-quick="もう一回言って。">🔁 Again</button>
            <button class="btn" data-quick="(English please: explain what you just said.)">🇺🇸 English</button>
          </div>
        </div>
      </div>
      <div class="small muted" id="fixcount" style="padding-top:6px"></div>
    </div>`;
  $('#mode').value = mode;
  const subs = $('#subs');
  let session = null, meBubble = null, aiBubble = null, fixes = 0, transcript = [];

  const scroll = () => { subs.scrollTop = subs.scrollHeight; };
  const addBubble = (cls, text = '') => {
    if (subs.querySelector('p.muted')) subs.innerHTML = '';
    const b = document.createElement('div');
    b.className = 'bubble ' + cls; b.textContent = text; subs.appendChild(b); scroll(); return b;
  };
  const isMostlyEnglish = (t) => (t.match(/[a-z]/gi) || []).length > (t.match(/[぀-ヿ㐀-鿿]/g) || []).length;
  subs.onclick = async (ev) => {
    const b = ev.target.closest('.bubble');
    if (!b || b.classList.contains('note') || b.querySelector('.gloss')) return;
    const text = b.firstChild?.textContent || b.textContent;
    if (!/[぀-ヿ㐀-鿿]/.test(text)) return;
    const g = document.createElement('div'); g.className = 'gloss'; g.innerHTML = '<span class="spinner"></span>'; b.appendChild(g);
    try { g.textContent = await generateText(glossPrompt(text), { system: GLOSS_SYSTEM }); } catch (e) { g.textContent = e.message; }
  };

  const finishTurn = () => {
    if (meBubble) transcript.push('Learner: ' + meBubble.textContent);
    if (aiBubble) {
      transcript.push('Kenta: ' + aiBubble.textContent);
      if (isMostlyEnglish(aiBubble.textContent)) aiBubble.classList.add('note');
    }
    meBubble = null; aiBubble = null;
  };

  async function start() {
    if (!(await hasKey())) { location.hash = 'settings'; return; }
    const m = $('#mode').value;
    const known = await knownWords();
    const grammar = grammarSoFar(today);
    const dialect = await kvGet('dialect', 'light');
    const topic = $('#topic').value.trim();
    const system = m === 'lesson'
      ? lessonPracticeSystem({ dialect, knownWords: known, grammar, today: lessonEntry, lesson })
      : conversationSystem({ dialect, knownWords: known, grammar, today: m === 'today' ? today : null,
          topic: m === 'today' ? `${today.task}${topic ? ' / ' + topic : ''}` : topic });
    session = new LiveSession({
      system, voice: await kvGet('voice', 'Puck'),
      onUserText: (t) => { if (aiBubble) finishTurn(); meBubble = meBubble || addBubble('me'); meBubble.textContent += t; scroll(); },
      onAiText: (t) => { aiBubble = aiBubble || addBubble('ai'); aiBubble.textContent += t; scroll(); },
      onTurnComplete: finishTurn,
      onInterrupted: () => { if (aiBubble) aiBubble.textContent += ' …'; },
      onCorrection: async (args) => {
        const n = await addCorrectionCard(args);
        fixes++;
        const note = addBubble('note');
        note.innerHTML = `<b>Saved to cards${n ? '' : ' (already saved)'}:</b> ${esc(args.correct)}<br><span class="small">${esc(args.explanation)}</span>`;
        $('#fixcount').textContent = `${fixes} correction${fixes > 1 ? 's' : ''} saved as flashcards this session.`;
      },
      onStatus: (s, detail) => {
        const labels = { connecting: 'Connecting…', live: '● Live', reconnecting: 'Reconnecting…', ended: 'Session ended', closed: '' };
        pill(labels[s] ?? s);
        if (s === 'ended') {
          $('#mic')?.classList.remove('live');
          addBubble('note', `The session ended${detail ? ` (${detail})` : ''}. Tap the microphone to continue where you left off.`);
          session = null;
        }
      },
    });
    session.resumeNotes = transcript.slice(-8).join('\n');
    if (transcript.length) session.system = conversationSystem({ dialect, knownWords: known, grammar, today: m === 'today' ? today : null, topic, resumeNotes: session.resumeNotes });
    $('#mic').disabled = true;
    try {
      await session.connect({ kickoff: !transcript.length });
      await session.startMic();
      $('#mic').classList.add('live');
    } catch (e) {
      toast(e.message, 7000); pill('');
      session?.close(); session = null;
    } finally { $('#mic').disabled = false; }
  }
  function stop() {
    session?.close(); session = null; pill('');
    $('#mic')?.classList.remove('live');
  }
  $('#mic').onclick = () => (session ? stop() : start());
  const sendTyped = async (text) => {
    if (!text) return;
    if (!session) await start();
    if (!session) return;
    finishTurn();
    addBubble('me', text);
    transcript.push('Learner: ' + text);
    session.sendText(text);
  };
  $('#send').onclick = () => { const t = $('#typed').value.trim(); $('#typed').value = ''; sendTyped(t); };
  $('#typed').onkeydown = (e) => { if (e.key === 'Enter') $('#send').click(); };
  $$('[data-quick]').forEach(b => b.onclick = () => sendTyped(b.dataset.quick));
  cleanup = () => { stop(); };
}

// ---------- Cards overview ----------
async function Cards() {
  const c = await counts();
  const cards = await allCards();
  const byLesson = {};
  cards.filter(x => !isExtraDeck(x.lessonId)).forEach(x => { (byLesson[x.lessonId || 'other'] ||= []).push(x); });
  const extras = await Promise.all(EXTRA_DECKS.map(async d => ({ d, st: await deckStatus(d), lim: await limits(d.id) })));
  const mainLim = await limits();
  const name = (id) => id === 'corrections' ? 'Corrections from conversations' : (entryById(id) ? `${prettyDate(entryById(id).date)}: ${entryById(id).grammar}` : id);
  view.innerHTML = `<h1>Flashcards</h1>
    <div class="grid2"><div class="card stat"><b>${c.due}</b><span class="small muted">due now</span></div>
      <div class="card stat"><b>${c.fresh}</b><span class="small muted">new today</span></div></div>
    <a class="btn primary big" href="#review" ${c.due + c.fresh ? '' : 'style="opacity:.6"'}>Study now</a>
    <p class="small muted">Scheduled with FSRS, the same algorithm Anki uses. ${c.total} cards total, ${c.reviewedToday} reviews today.</p>
    <div class="card" data-scope=""><b class="small">Daily limits for lessons and corrections</b><div style="margin-top:8px">${limitsHTML(mainLim)}</div></div>
    <h2>Class decks</h2>
    ${extras.map(({ d, st, lim }) => `<div class="card" data-deck="${d.id}">
      <div class="row spread"><b>${esc(d.title)}</b>${st.added ? `<a class="btn primary" href="#review/${encodeURIComponent(d.id)}">Study</a>` : ''}</div>
      <p class="small muted" style="margin:6px 0">${esc(d.blurb)}</p>
      ${st.added
        ? `<p class="small" style="margin:6px 0">${st.due} due · ${st.fresh} new today · ${st.seen} of ${st.total} seen</p>
           <div data-scope="${d.id}">${limitsHTML(lim)}</div>
           <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn danger deck-remove">Remove deck</button></div>
           <details><summary class="small">${st.total} cards</summary><div class="small" style="margin-top:6px">${cards.filter(x => x.lessonId === d.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map(x => `${esc(x.front)} <span class="muted">· ${esc(x.meaning)} · ${x.srs.state === 0 ? 'new' : 'due ' + humanInterval(x.srs.due)}</span>`).join('<br>')}</div></details>`
        : `<button class="btn primary deck-add">Add ${st.total} cards</button>`}
    </div>`).join('')}
    <h2>Lesson decks</h2>
    ${Object.keys(byLesson).length ? Object.entries(byLesson).sort().map(([id, list]) => `
      <div class="card"><div class="row spread"><b class="small">${esc(name(id))}</b><a class="btn" href="#review/${encodeURIComponent(id)}">Study</a></div>
      <details><summary class="small">${list.length} cards</summary><div class="small" style="margin-top:6px">${list.map(x => `${esc(x.front)} <span class="muted">· due ${x.srs.state === 0 ? 'new' : humanInterval(x.srs.due)}</span>`).join('<br>')}</div></details></div>`).join('')
      : '<div class="card small muted">No cards yet. Open a lesson and tap "Add flashcards", or talk with Kenta and your corrections become cards.</div>'}`;
  $$('[data-deck]').forEach(el => {
    const d = deckById(el.dataset.deck);
    const add = $('.deck-add', el), rm = $('.deck-remove', el);
    if (add) add.onclick = async () => { const n = await addDeck(d); toast(`Added ${n} cards. Tap Study to start.`); Cards(); };
    if (rm) rm.onclick = async () => {
      if (!confirm(`Remove "${d.title}"? Its cards and their progress are deleted. You can add the deck again later.`)) return;
      const n = await removeDeck(d); toast(`Removed ${n} cards.`); Cards();
    };
  });
  wireLimits(Cards);
}

// Daily limits block (Anki-style): new/day, reviews/day, and "study more today".
function limitsHTML(l) {
  const extra = l.extraNew || l.extraReviews ? `<span class="muted"> · today +${l.extraNew} new${l.extraReviews ? `, +${l.extraReviews} reviews` : ''}</span>` : '';
  return `<div class="row small" style="gap:12px;flex-wrap:wrap">
      <label class="row" style="gap:6px">New / day <input type="number" class="lim-new" min="0" max="500" value="${l.newPerDay}" style="width:70px"></label>
      <label class="row" style="gap:6px">Reviews / day <input type="number" class="lim-rev" min="0" max="9999" value="${l.reviewsPerDay}" style="width:80px"></label></div>
    <div class="row small" style="gap:6px;margin-top:8px;flex-wrap:wrap"><span>Study more today${extra}:</span>
      <button class="btn more-new" data-n="10">+10 new</button><button class="btn more-new" data-n="25">+25 new</button><button class="btn more-rev" data-n="50">+50 reviews</button></div>`;
}
function wireLimits(rerender) {
  $$('[data-scope]').forEach(el => {
    const scope = el.dataset.scope || undefined;
    $('.lim-new', el).onchange = async (e) => { await setLimit(scope, 'new', e.target.value); rerender(); };
    $('.lim-rev', el).onchange = async (e) => { await setLimit(scope, 'rev', e.target.value); rerender(); };
    $$('.more-new', el).forEach(b => b.onclick = async () => { await studyMoreToday(scope, { newCards: Number(b.dataset.n) }); toast(`+${b.dataset.n} new cards for today.`); rerender(); });
    $$('.more-rev', el).forEach(b => b.onclick = async () => { await studyMoreToday(scope, { reviews: Number(b.dataset.n) }); toast(`+${b.dataset.n} reviews for today.`); rerender(); });
  });
}

// ---------- Review ----------
async function Review(lessonId) {
  lessonId = lessonId ? decodeURIComponent(lessonId) : undefined;
  let done = 0;
  const next = async () => {
    const { queue, due, fresh } = await buildQueue({ lessonId });
    if (!queue.length) {
      const unseen = (await allCards()).filter(c => c.srs.state === 0 && (!lessonId || c.lessonId === lessonId) && (lessonId || !isExtraDeck(c.lessonId))).length;
      view.innerHTML = `<div class="card" style="text-align:center"><div class="emoji-big">🎉</div><h1>All done for now</h1>
        <p>${done} cards reviewed. Come back tomorrow, or talk with Kenta.</p>
        ${unseen ? `<p class="small muted">${unseen} new cards are still waiting. Study more now?</p>
          <div class="row" style="justify-content:center;margin-bottom:12px"><button class="btn primary" data-more="10">+10 new</button><button class="btn" data-more="20">+20 new</button><button class="btn" data-more="${unseen}">All ${unseen}</button></div>` : ''}
        <a class="btn" href="#talk/today">Talk with Kenta</a></div>`;
      $$('[data-more]').forEach(b => b.onclick = async () => { await studyMoreToday(lessonId, { newCards: Number(b.dataset.more) }); next(); });
      return;
    }
    show(queue[0], due.length, fresh.length);
  };
  const show = async (card, dueN, newN) => {
    const dir = await getDirection();
    const production = card.kind === 'correction' || dir === 'en'
      || (dir === 'mixed' && card.kind === 'word' && card.srs.reps % 2 === 1 && card.srs.state === 2);
    const front = production
      ? `<div class="emoji-big">${esc(card.emoji || '🗣')}</div><p style="text-align:center;font-size:20px"><b>${esc(card.meaning)}</b></p>
         ${card.kind === 'correction' && card.note ? `<p class="small muted" style="text-align:center">${esc(card.note)}</p>` : ''}<p class="small muted" style="text-align:center">Say it in Japanese, out loud.</p>`
      : `<div class="jp-big">${esc(card.front)}</div><div style="text-align:center">${speakBtn(sayCard(card))}</div>
         <p class="small muted" style="text-align:center">Read it aloud. What does it mean?</p>`;
    view.innerHTML = `<div class="row spread small muted"><span>${deckById(lessonId) ? esc(deckById(lessonId).title) + ' · ' : ''}${dueN} due · ${newN} new</span>
        <span class="row" style="gap:8px"><select id="dir" title="Card direction" style="width:auto;padding:4px 6px;font-size:13px">
          <option value="jp" ${dir === 'jp' ? 'selected' : ''}>日本語 → English</option>
          <option value="en" ${dir === 'en' ? 'selected' : ''}>English → 日本語</option>
          <option value="mixed" ${dir === 'mixed' ? 'selected' : ''}>Mixed</option></select><a href="#cards">Exit</a></span></div>
      <div class="card review-card" id="rc">${front}
        <button class="btn big" id="flip" style="margin-top:16px">Show answer</button></div>`;
    wireSpeak();
    $('#dir').onchange = async () => { await setDirection($('#dir').value); stopAudio(); show(card, dueN, newN); };
    if (!production) speak(sayCard(card)).catch(() => {});
    $('#flip').onclick = async () => {
      const iv = await preview(card);
      $('#rc').innerHTML = `
        <div class="jp-big">${esc(card.front)}</div>
        <div class="reading">${esc(card.reading || '')}${card.pitch != null && card.pitch !== '' ? ` [${esc(card.pitch)}]` : ''}</div>
        <div style="text-align:center;margin:6px 0">${speakBtn(sayCard(card))} ${speakBtn(sayCard(card), '🐢').replace('data-speak', 'data-rate="0.75" data-speak')}</div>
        ${card.emoji ? `<div class="emoji-big" style="font-size:44px">${esc(card.emoji)}</div>` : ''}
        <p style="text-align:center"><b>${esc(card.meaning || '')}</b></p>
        ${card.example ? `<p class="jp" style="text-align:center;font-size:16px">${esc(card.example)} ${speakBtn(card.example, '♪')}<br><span class="en">${esc(card.exampleEn || '')}</span></p>` : ''}
        ${card.mnemonic ? `<p class="small muted" style="text-align:center">💡 ${esc(card.mnemonic)}</p>` : ''}
        ${card.note && card.kind !== 'correction' ? `<p class="small muted" style="text-align:center">${esc(card.note)}</p>` : ''}
        <div class="grades">
          <button class="g1" data-g="${Rating.Again}">Again<small>${humanInterval(iv[Rating.Again])}</small></button>
          <button class="g2" data-g="${Rating.Hard}">Hard<small>${humanInterval(iv[Rating.Hard])}</small></button>
          <button class="g3" data-g="${Rating.Good}">Good<small>${humanInterval(iv[Rating.Good])}</small></button>
          <button class="g4" data-g="${Rating.Easy}">Easy<small>${humanInterval(iv[Rating.Easy])}</small></button>
        </div>`;
      wireSpeak();
      if (production) speak(sayCard(card)).catch(() => {});
      $$('.grades button').forEach(b => b.onclick = async () => { stopAudio(); await grade(card, Number(b.dataset.g)); done++; next(); });
    };
  };
  const onKey = (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space' && $('#flip')) { e.preventDefault(); $('#flip').click(); }
    const b = $(`.grades button:nth-child(${e.key})`);
    if (b && ['1', '2', '3', '4'].includes(e.key)) b.click();
  };
  document.addEventListener('keydown', onKey);
  cleanup = () => document.removeEventListener('keydown', onKey);
  next();
}

// ---------- Settings ----------
async function Settings() {
  const key = await kvGet('apiKey', '');
  const m = await kvGet('models', null);
  const voice = await kvGet('voice', 'Puck');
  const dialect = await kvGet('dialect', 'light');
  const ttsMode = await kvGet('ttsMode', 'gemini');
  const newPerDay = await kvGet('newPerDay', 20);
  const known = await kvGet('knownWords', []);
  view.innerHTML = `<h1>Settings</h1>
    <div class="card"><h2 style="margin-top:0">1. Gemini API key (free)</h2>
      <p class="small">Get one at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> (sign in with Google, then "Create API key"). The free tier costs nothing. Note: on the free tier, Google may use your conversations to improve its products.</p>
      <label>API key (stored only on this device)</label>
      <input type="password" id="key" value="${esc(key)}" placeholder="AIza…">
      <div class="row" style="margin-top:8px"><button class="btn primary" id="savekey">Save and check</button><span id="modelinfo" class="small muted">${m ? `Voice: ${esc(m.live || 'none')} · Text: ${esc(m.text || 'none')} · TTS: ${esc(m.tts || 'none')}` : ''}</span></div>
    </div>
    <div class="card"><h2 style="margin-top:0">2. Kenta's voice and speech</h2>
      <label>Voice (male voices)</label>
      <div class="row"><select id="voice" style="flex:1">${MALE_VOICES.map(v => `<option ${v === voice ? 'selected' : ''}>${v}</option>`).join('')}</select><button class="btn" id="testvoice">▶ Test</button></div>
      <label>Fukuoka dialect (博多弁)</label>
      <select id="dialect">
        <option value="off" ${dialect === 'off' ? 'selected' : ''}>Off: standard casual Japanese</option>
        <option value="light" ${dialect === 'light' ? 'selected' : ''}>Light: a little Hakata-ben, explained (recommended)</option>
        <option value="strong" ${dialect === 'strong' ? 'selected' : ''}>Strong: full Hakata-ben with standard forms</option>
      </select>
      <p class="small muted">The voices are trained on standard Japanese, so the accent stays mostly Tokyo-standard; the Fukuoka flavor comes from word choice.</p>
      <label>Card and lesson audio</label>
      <select id="ttsmode"><option value="gemini" ${ttsMode === 'gemini' ? 'selected' : ''}>Gemini voice (natural, uses free quota)</option><option value="browser" ${ttsMode === 'browser' ? 'selected' : ''}>Phone/PC voice (offline, less natural)</option></select>
    </div>
    <div class="card"><h2 style="margin-top:0">3. Words you already know</h2>
      <p class="small">From Anki desktop: File → Export → "Notes in Plain Text (.txt)", pick your JALUP Beginner deck, then choose that file here. You can also paste words, one per line.</p>
      <input type="file" id="kwfile" accept=".txt,.csv,.tsv">
      <textarea id="kwtext" placeholder="食べる&#10;学校&#10;友だち" style="margin-top:8px"></textarea>
      <div class="row" style="margin-top:8px"><button class="btn primary" id="kwsave">Add words</button><span class="small muted" id="kwcount">${known.length} known words saved</span>
      ${known.length ? '<button class="btn danger" id="kwclear">Clear list</button>' : ''}</div>
    </div>
    <div class="card"><h2 style="margin-top:0">4. Study settings</h2>
      <label>New cards per day</label><input type="number" id="newper" min="0" max="500" value="${newPerDay}">
      <label>Maximum reviews per day</label><input type="number" id="revper" min="0" max="9999" value="${await kvGet('reviewsPerDay', 200)}">
      <p class="small muted">Fluent Forever suggests 15 to 30. If you miss a day, lower it by 2 or 3 for a few days.</p>
    </div>
    <div class="card"><h2 style="margin-top:0">5. Move between phone and laptop</h2>
      <p class="small">Your progress lives on each device. Export a backup on one and import it on the other.</p>
      <div class="row"><button class="btn" id="export">Export backup</button><label class="btn" style="margin:0;color:inherit">Import backup<input type="file" id="import" accept=".json" hidden></label></div>
    </div>`;

  $('#savekey').onclick = async () => {
    await kvSet('apiKey', $('#key').value.trim());
    $('#modelinfo').innerHTML = '<span class="spinner"></span> Checking…';
    try {
      const mm = await discoverModels();
      $('#modelinfo').textContent = `Voice: ${mm.live || 'none'} · Text: ${mm.text || 'none'} · TTS: ${mm.tts || 'none'}`;
      toast(mm.live ? 'Key works. Kenta is ready to talk.' : 'Key works, but no live voice model was found for it.');
    } catch (e) { $('#modelinfo').textContent = e.message; }
  };
  $('#voice').onchange = () => kvSet('voice', $('#voice').value);
  $('#testvoice').onclick = async () => { await kvSet('voice', $('#voice').value); speak('よっ、健太だよ。今日も一緒にがんばろうね！'); };
  $('#dialect').onchange = () => kvSet('dialect', $('#dialect').value);
  $('#ttsmode').onchange = () => kvSet('ttsMode', $('#ttsmode').value);
  $('#newper').onchange = () => kvSet('newPerDay', Math.max(0, Number($('#newper').value) || 0));
  $('#revper').onchange = () => kvSet('reviewsPerDay', Math.max(0, Number($('#revper').value) || 0));
  $('#kwsave').onclick = async () => {
    let text = $('#kwtext').value;
    const f = $('#kwfile').files[0];
    if (f) text += '\n' + await f.text();
    const words = parseKnownWords(text);
    if (!words.length) { toast('No Japanese words found in that text.'); return; }
    const total = await saveKnownWords(words);
    $('#kwcount').textContent = `${total} known words saved`;
    toast(`Added ${words.length} words. Kenta will use them and lessons will skip them.`);
  };
  $('#kwclear') && ($('#kwclear').onclick = async () => { if (confirm('Clear your known-word list?')) { await kvSet('knownWords', []); Settings(); } });
  $('#export').onclick = async () => {
    const data = await exportBackup();
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `kenta-backup-${localDateStr()}.json`; a.click();
  };
  $('#import').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { await importBackup(JSON.parse(await f.text())); resetScheduler(); toast('Backup imported.'); Settings(); }
    catch (err) { toast(err.message, 5000); }
  };
}

// ---------- boot ----------
window.addEventListener('kenta-toast', (e) => toast(e.detail, 8000));
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
route();
