// The Dec 8 to Jan 4 plan. One grammar point per weekday, Sundays for review, holidays light.
export const PLAN_START = '2026-12-08';

export const CURRICULUM = [
  { date: '2026-12-08', grammar: 'Pitch accent intro; review ます form and particles は が を に で', theme: 'People and self-introduction', task: 'Give a 1-minute self-introduction (record it and keep it for Jan 4).' },
  { date: '2026-12-09', grammar: 'Past ました / ませんでした; い and な adjectives, present and past', theme: 'Time words and days', task: 'Tell Kenta what you did yesterday.' },
  { date: '2026-12-10', grammar: 'あります / います; location words 上、中、前、となり', theme: 'Places in town', task: 'Describe your room.' },
  { date: '2026-12-11', grammar: 'て-form for all verb groups', theme: 'Daily verbs 1', task: 'Drill て-forms aloud with Kenta.' },
  { date: '2026-12-12', grammar: 'てください, てもいい, てはいけない', theme: 'Home and requests', task: 'Role-play asking permission at a friend\'s house.' },
  { date: '2026-12-13', review: true, grammar: 'Review and check 1', theme: 'Card catch-up', task: '10-minute chat using week-1 material.' },
  { date: '2026-12-14', grammar: 'ている (in progress, state); て-form sequencing', theme: 'Daily routine', task: 'Describe your morning.' },
  { date: '2026-12-15', grammar: 'Plain (dictionary) form and ない form', theme: 'Daily verbs 2', task: 'Convert ます sentences to plain form with Kenta.' },
  { date: '2026-12-16', grammar: 'Plain past た / なかった; casual questions (食べた？)', theme: 'Food and drink', task: 'Casual chat about what you ate today.' },
  { date: '2026-12-17', grammar: 'Sentence-end ね, よ, よね; explaining with んだ / の', theme: 'Reactions and あいづち (へえ、まじで、そうなんだ)', task: 'React naturally to Kenta\'s stories.' },
  { date: '2026-12-18', grammar: 'たい / たくない; 〜に行く (go to do)', theme: 'Hobbies and sports', task: 'Talk about what you want to do this weekend.' },
  { date: '2026-12-19', grammar: 'Casual contractions: てる, ちゃう, じゃん, じゃない', theme: 'Everyday casual words', task: '10-minute casual chat, recorded.' },
  { date: '2026-12-20', review: true, grammar: 'Review and check 2', theme: 'Card catch-up', task: 'Chat about your week; compare with your Dec 13 recording.' },
  { date: '2026-12-21', grammar: 'Comparisons: より, のほうが, いちばん', theme: 'Shopping and counters', task: 'Compare things you own.' },
  { date: '2026-12-22', grammar: 'から / ので (because); けど (but)', theme: 'Weather and seasons', task: 'Give reasons for your choices.' },
  { date: '2026-12-23', grammar: 'と思う; casual quoting with って', theme: 'Opinions', task: 'Share opinions on food, sports and shows.' },
  { date: '2026-12-24', light: true, grammar: 'Light day: cards only', theme: 'Christmas (クリスマス、教会、プレゼント)', task: '10-minute chat about Christmas.' },
  { date: '2026-12-25', light: true, grammar: 'Light day: cards only', theme: 'None', task: '15 minutes of listening only.' },
  { date: '2026-12-26', grammar: 'たことがある (experience); 〜たり〜たりする', theme: 'Travel', task: 'Tell Kenta a travel story.' },
  { date: '2026-12-27', review: true, grammar: 'Review and check 3', theme: 'Card catch-up', task: '15-minute chat, recorded.' },
  { date: '2026-12-28', grammar: 'Volitional form; つもり, ようと思う', theme: 'New Year plans (年末、お正月)', task: 'Talk about your plans for the new year.' },
  { date: '2026-12-29', grammar: 'Potential form (できる、食べられる)', theme: 'Skills', task: 'What you can and can\'t do.' },
  { date: '2026-12-30', grammar: 'なきゃ / なくちゃ (have to)', theme: 'Chores and work', task: 'Your to-do list for the week.' },
  { date: '2026-12-31', light: true, grammar: 'とき; 前に / 後で', theme: '大晦日、年越しそば', task: 'New Year\'s Eve plans (short chat).' },
  { date: '2027-01-01', light: true, grammar: 'Light day: cards only', theme: 'あけましておめでとう、今年もよろしく', task: 'Say New Year greetings to Kenta.' },
  { date: '2027-01-02', grammar: 'たら (if / when); てみる (try)', theme: 'Suggestions and plans with friends', task: 'Suggest weekend plans.' },
  { date: '2027-01-03', grammar: 'あげる / くれる / もらう', theme: 'Gifts and favors', task: 'Gifts you gave and received.' },
  { date: '2027-01-04', review: true, grammar: 'Final check', theme: 'Review stats', task: '10-minute free chat; re-record your self-introduction and compare with Dec 8.' },
].map((d, i) => ({ ...d, day: i + 1, id: 'day-' + String(i + 1).padStart(2, '0') }));

export function localDateStr(d = new Date()) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayEntry() {
  const t = localDateStr();
  return CURRICULUM.find(d => d.date === t) || (t < CURRICULUM[0].date ? CURRICULUM[0] : CURRICULUM[CURRICULUM.length - 1]);
}

export function prettyDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

// Grammar covered up to and including a given day (used to keep Kenta at your level).
export function grammarSoFar(entry) {
  return CURRICULUM.filter(d => d.day <= entry.day && !d.review && !d.light).map(d => d.grammar);
}
