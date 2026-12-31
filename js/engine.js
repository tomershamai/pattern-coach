// Talks to Stockfish. `port` needs post(line) and an onLine callback, so the
// same code runs in the browser (Web Worker) and in Node (tests).
import { Chess } from '../vendor/chess.js';

export class Engine {
  constructor(port) {
    this.port = port; this.queue = []; this.current = null;
    port.onLine = l => this.#line(l);
    port.onFail = e => this.#fail(e);
    this.ready = new Promise((ok, no) => { this._ok = ok; this._no = no; });
    this.ready.catch(() => {});
    port.post('uci');
  }
  #line(l) {
    if (l.startsWith('uciok')) { this.port.post('setoption name Hash value 16'); this.port.post('isready'); return; }
    if (l.startsWith('readyok')) { this._ok(); this.up = true; this.#next(); return; }
    const job = this.current; if (!job) return;
    if (l.startsWith('info') && l.includes(' pv ')) {
      if (/ (lower|upper)bound /.test(l)) return;
      const s = l.match(/score (cp|mate) (-?\d+)/), pv = l.split(' pv ')[1].trim().split(/\s+/);
      const k = Number(l.match(/ multipv (\d+)/)?.[1] || 1); if (s && job.multi) { (job.list ||= [])[k - 1] = { score: { [s[1]]: Number(s[2]) }, uci: pv[0] }; }
      if (s && k === 1) job.res = { score: { [s[1]]: Number(s[2]) }, pv: pv.slice(0, 10) };
    } else if (l.startsWith('bestmove')) {
      const mv = l.split(/\s+/)[1];
      const res = job.res || { score: { cp: 0 }, pv: mv && mv !== '(none)' ? [mv] : [] };
      this.current = null; job.ok(job.multi ? (job.list || []).filter(Boolean) : res); this.#next();
    }
  }
  #fail(e) {
    this.dead = e || new Error('The chess engine stopped'); this._no(this.dead);
    for (const j of [this.current, ...this.queue]) j && j.no(this.dead);
    this.current = null; this.queue = [];
  }
  #next() {
    if (!this.up || this.current || !this.queue.length) return;
    const j = this.current = this.queue.shift(); if (this.wipe || j.clean) { this.wipe = false; this.port.post('ucinewgame'); }
    if ((j.multi || 1) !== (this.mpv || 1)) { this.mpv = j.multi || 1; this.port.post('setoption name MultiPV value ' + this.mpv); }
    this.port.post('position fen ' + j.fen); this.port.post('go nodes ' + j.nodes);
  }
  // Empties the engine's memory, so earlier positions do not change the next answers. `clean` does it for one question:
  // then the answer is always the same, whatever else the engine is working on.
  forget() { if (this.up && !this.current) this.port.post('ucinewgame'); else this.wipe = true; }
  // Scores for the best `multi` moves in one go (for the bots).
  moves(fen, multi = 40, nodes = 20000, clean = false) {
    if (this.dead) return Promise.reject(this.dead);
    return new Promise((ok, no) => { this.queue.unshift({ fen, nodes, multi, clean, ok, no }); this.#next(); });
  }
  // Finished positions are scored by the rules, everything else by Stockfish.
  eval(fen, nodes = 40000, urgent = false, clean = false) {
    const ch = new Chess(fen);
    if (ch.isCheckmate()) return Promise.resolve({ score: { mate: -0.5 }, pv: [], over: true });
    if (ch.isStalemate() || ch.isInsufficientMaterial()) return Promise.resolve({ score: { cp: 0 }, pv: [], over: true });
    if (this.dead) return Promise.reject(this.dead);
    return new Promise((ok, no) => {
      const job = { fen, nodes, clean, ok, no };
      urgent ? this.queue.unshift(job) : this.queue.push(job);
      this.#next();
    });
  }
}

export function browserEngine() {
  const w = new Worker(new URL('../engine/stockfish-19-lite-single.js', import.meta.url));
  const port = { post: l => w.postMessage(l) };
  w.onmessage = e => String(e.data).split('\n').forEach(l => port.onLine(l));
  w.onerror = e => port.onFail(new Error(e.message || 'The chess engine could not start'));
  return new Engine(port);
}
