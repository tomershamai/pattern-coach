// Builds data/puzzles-2.json: questions for every level, from 900 to 2700.
// node tools/pack-levels.mjs picked.csv out.json [analysed games .jsonl ...]
import fs from 'node:fs';
import { Chess } from '../vendor/chess.js';
import { play, explain, threatened } from '../js/core.js';
import { lesson, lessonLine } from '../js/ideas.js';
const [,, csv, out, ...files] = process.argv, res = [], cnt = {}, seen = new Set();
const old = new Set(JSON.parse(fs.readFileSync(new URL('../data/puzzles.json', import.meta.url))).map(q => q.id));
const PER = { missed_tactic: 26, missed_mate: 18, missed_capture: 14, endgame: 14, passed_pawn: 14, their_plan: 16, initiative: 16 };
const add = (q, k, r, max) => { const key = k + ':' + Math.floor(r / 100); if (seen.has(q.id) || old.has(q.id) || seen.has(q.fen) || (cnt[key] || 0) >= max) return; seen.add(q.id).add(q.fen); cnt[key] = (cnt[key] || 0) + 1; res.push(q); };
let dull = 0;
for (const l of fs.readFileSync(csv, 'utf8').trim().split(/\r?\n/)) {
  const [id, fen, moves, rating, p] = l.split(','), c = new Chess(fen), mv = moves.split(' '), m = play(c, mv[0]), at = c.fen(), line = mv.slice(1);
  const t = lessonLine(at, line).good; if (!t && !['endgame', 'their_plan', 'initiative', 'passed_pawn'].includes(p)) { dull++; continue; }      // the coach must be able to say why
  add({ id: 'li:' + id, source: 'library', kind: 'line', pattern: p, fen: at, last: [m.from, m.to], line, rating: +rating }, p, +rating, PER[p]);
}
const SAFETY = ['hung_piece', 'bad_trade', 'left_undefended', 'walked_into_tactic', 'allowed_mate', 'lost_pawn', 'king_exposed', 'pawn_weak', 'bad_square'];
const cut = x => ({ score: x.score, pv: x.pv.slice(0, 7) }), games = files.flatMap(f => fs.readFileSync(f, 'utf8').trim().split('\n').map(l => JSON.parse(l))).filter(g => g.analysis);
for (const g of games) {
  const last = ply => { const c = new Chess(); c.loadPgn(g.pgn.replace(/\}\s*\{/g, ' ')); const m = c.history({ verbose: true })[ply - 1]; return m && [m.from, m.to]; };
  for (const x of g.analysis.events) {
    if (x.pattern === 'drift' || x.low || !x.reply.pv.length) continue; const l = lesson(x); if ((l.soft && !['pawn_weak', 'bad_square', 'trade'].includes(x.pattern)) || !l.good) continue;            // only what can be explained
    const e = { fen: x.fen, uci: x.uci, best: cut(x.best), reply: cut(x.reply) }; for (const k of ['square', 'piece', 'lost', 'gain', 'mate', 'why', 'side', 'checks', 'idle', 'plan', 'stops', 'on', 'took', 'quiet']) if (x[k] !== undefined && x[k] !== null) e[k] = x[k];
    if (x.pattern === 'ignored_threat') { const s = threatened(x.fen); if (!s?.length) continue; add({ id: 'e:' + x.id, source: 'library', kind: 'threat', pattern: x.pattern, rating: g.rating, last: last(x.ply), fen: x.fen, squares: s }, x.pattern, g.rating, 14); continue; }
    if (/undefined|NaN/.test(explain({ ...x, ...e }))) continue;
    add({ id: 'e:' + x.id, source: 'library', kind: SAFETY.includes(x.pattern) ? 'safe' : 'find', pattern: x.pattern, rating: g.rating, last: last(x.ply), ...e }, x.pattern, g.rating, 16);
  }
  for (const x of g.analysis.good) add({ id: 'g:' + x.id, source: 'library', kind: 'safe', calm: 'safe', rating: g.rating, last: last(+x.id.split('#')[1]), fen: x.fen, uci: x.uci }, 'calm', g.rating, 24);
}
fs.writeFileSync(out, JSON.stringify(res)); const T = {}; for (const k in cnt) { const [p, b] = k.split(':'); (T[p] ||= {})[b] = cnt[k]; }
console.log(res.length, 'questions,', dull, 'left out without a reason,', fs.statSync(out).size, 'bytes'); for (const p in T) console.log(p.padEnd(20), Array.from({ length: 21 }, (_, i) => T[p][i + 6] || 0).join(' '));
