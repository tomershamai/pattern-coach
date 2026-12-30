// Everything lives in this browser (IndexedDB), one database per username.
const p = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export class Store {
  static async open(user) {
    const r = indexedDB.open('pattern-coach-' + user.toLowerCase(), 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('games', { keyPath: 'id' }); r.result.createObjectStore('items', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
    const s = new Store(); s.db = await p(r); s.user = user; return s;
  }
  #t(n, mode = 'readonly') { return this.db.transaction(n, mode).objectStore(n); }
  all(n) { return p(this.#t(n).getAll()); }
  put(n, v) { return p(this.#t(n, 'readwrite').put(v)); }
  async putMany(n, vs) { const t = this.db.transaction(n, 'readwrite'), o = t.objectStore(n); vs.forEach(v => o.put(v)); return new Promise((ok, no) => { t.oncomplete = ok; t.onerror = () => no(t.error); }); }
  get(k) { return p(this.#t('kv').get(k)); }
  set(k, v) { return p(this.#t('kv', 'readwrite').put(v, k)); }
  async clear() { for (const n of ['games', 'items', 'kv']) await p(this.#t(n, 'readwrite').clear()); }
  async backup() { const kv = {}; for (const k of await p(this.#t('kv').getAllKeys())) kv[k] = await this.get(k); return { app: 'pattern-coach', version: 1, user: this.user, games: await this.all('games'), items: await this.all('items'), kv }; }
  async restore(b) {
    if (b?.app !== 'pattern-coach' || !Array.isArray(b.games) || !Array.isArray(b.items)) throw new Error('This is not a backup file from this app.');
    await this.clear(); await this.putMany('games', b.games); await this.putMany('items', b.items);
    for (const [k, v] of Object.entries(b.kv || {})) await this.set(k, v);
  }
}
