// Tiny IndexedDB wrapper. Stores: kv (settings etc), lessons, cards, audio, log.
const DB_NAME = 'kenta-tutor';
const DB_VERSION = 1;
const STORES = ['kv', 'lessons', 'cards', 'audio', 'log'];
let dbp;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('lessons')) db.createObjectStore('lessons', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('cards')) {
        const s = db.createObjectStore('cards', { keyPath: 'id' });
        s.createIndex('lessonId', 'lessonId');
      }
      if (!db.objectStoreNames.contains('audio')) db.createObjectStore('audio');
      if (!db.objectStoreNames.contains('log')) db.createObjectStore('log', { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then(r => { result = r; });
    t.oncomplete = () => resolve(result && result.__req ? result.__req.result : result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}
const wrap = req => ({ __req: req });

export const db = {
  get: (store, key) => tx(store, 'readonly', s => wrap(s.get(key))),
  put: (store, value, key) => tx(store, 'readwrite', s => wrap(key === undefined ? s.put(value) : s.put(value, key))),
  del: (store, key) => tx(store, 'readwrite', s => wrap(s.delete(key))),
  all: (store) => tx(store, 'readonly', s => wrap(s.getAll())),
  keys: (store) => tx(store, 'readonly', s => wrap(s.getAllKeys())),
  clear: (store) => tx(store, 'readwrite', s => wrap(s.clear())),
  putMany: (store, values) => tx(store, 'readwrite', s => { values.forEach(v => s.put(v)); }),
  STORES,
};

export async function kvGet(key, fallback) {
  const v = await db.get('kv', key);
  return v === undefined ? fallback : v;
}
export const kvSet = (key, value) => db.put('kv', value, key);

// Backup everything except cached audio (it can be regenerated).
export async function exportBackup() {
  const out = { app: 'kenta-tutor', version: 1, exportedAt: new Date().toISOString() };
  const kvKeys = await db.keys('kv');
  out.kv = {};
  for (const k of kvKeys) if (k !== 'apiKey') out.kv[k] = await db.get('kv', k);
  out.lessons = await db.all('lessons');
  out.cards = await db.all('cards');
  out.log = await db.all('log');
  return out;
}

export async function importBackup(data) {
  if (!data || data.app !== 'kenta-tutor') throw new Error('This file is not a Kenta tutor backup.');
  for (const [k, v] of Object.entries(data.kv || {})) await kvSet(k, v);
  await db.putMany('lessons', data.lessons || []);
  await db.putMany('cards', data.cards || []);
  await db.clear('log');
  await db.putMany('log', (data.log || []).map(({ id, ...rest }) => rest));
}
