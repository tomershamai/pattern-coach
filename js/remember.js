// Remembers who is playing. Some iPhones lose one kind of saved data when a home screen app is closed,
// so the name is kept in four places and any one of them is enough to recover it.
const KEY = 'pattern-coach-user', DAY = 86400;
const open = () => new Promise((ok, no) => { const r = indexedDB.open('pc-who', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const idb = async (mode, fn) => { const db = await open(); try { const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); return await new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); }); } finally { db.close(); } };
const FILE = new URL('../saved-player', import.meta.url).href;
const PLACES = {
  browser: { get: async () => localStorage.getItem(KEY), set: async v => localStorage.setItem(KEY, v) },
  cookie: { get: async () => { const m = document.cookie.match(/(?:^|; )pcwho=([^;]*)/); return m && decodeURIComponent(m[1]); }, set: async v => { document.cookie = `pcwho=${encodeURIComponent(v)}; max-age=${400 * DAY}; path=${new URL('../', import.meta.url).pathname}; SameSite=Lax`; } },
  database: { get: () => idb('readonly', s => s.get(KEY)), set: v => idb('readwrite', s => s.put(v, KEY)) },
  files: { get: async () => { const r = await (await caches.open('pc-saved')).match(FILE); return r && r.text(); }, set: async v => (await caches.open('pc-saved')).put(FILE, new Response(v)) },
};
const parse = s => { if (!s) return null; try { const x = JSON.parse(s); if (x && typeof x === 'object') return x; } catch { /* the first versions stored just the name */ } return { u: s, t: 0, n: 0 }; };
const quick = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 2500))]);
const write = async rec => { const v = JSON.stringify(rec); await Promise.all(Object.values(PLACES).map(p => quick(Promise.resolve().then(() => p.set(v))).catch(() => {}))); };

let last = {};
// The newest record wins. With no record at all, saved games themselves reveal the name.
export async function recall() {
  const names = Object.keys(PLACES), got = await Promise.all(names.map(k => quick(Promise.resolve().then(() => PLACES[k].get())).then(parse).catch(() => null)));
  last = Object.fromEntries(names.map((k, i) => [k, got[i]?.n || (got[i] ? 1 : 0)]));
  const best = got.filter(Boolean).sort((a, b) => b.t - a.t)[0];
  if (best) { await write({ ...best, n: Math.max(...got.map(g => g?.n || 0)) + 1 }); return best.u || null; }
  try { const db = (await quick(indexedDB.databases())).map(d => d.name).find(n => n?.startsWith('pattern-coach-')); if (db) { const u = db.slice(14); await write({ u, t: Date.now(), n: 1 }); return u; } } catch { /* not supported here */ }
  return null;
}
export const remember = u => write({ u: u || '', t: Date.now(), n: Math.max(1, ...Object.values(last)) });
// How many times in a row each place still had the name when the app opened.
export const report = () => Object.entries(last).map(([k, n]) => `${k} ${n}`).join(', ');
