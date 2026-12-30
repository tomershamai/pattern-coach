// Merges mined positions and the Lichess CSV into data/puzzles.json
import fs from 'node:fs';
import { Chess } from '../vendor/chess.js';
import { play, explain, threatened, resort } from '../js/core.js';
const [,, csv, out, ...files] = process.argv;
const SAFETY = ['hung_piece', 'bad_trade', 'left_undefended', 'walked_into_tactic', 'allowed_mate', 'lost_pawn', 'king_exposed'];
const BASE = { hung_piece: 500, bad_trade: 600, left_undefended: 750, walked_into_tactic: 1000, allowed_mate: 700, missed_capture: 500, missed_tactic: 1000, missed_mate: 800, endgame: 900, opening: 800, ignored_threat: 650, wrong_capture: 700, lost_pawn: 600, king_exposed: 900, passed_pawn: 850 };
const seen = new Set(), res = [], cnt = {};
const add = q => { const fk = q.fen + (q.pattern || q.calm); if (seen.has(q.id) || seen.has(fk)) return; seen.add(q.id).add(fk); const k = q.calm ? 'calm:' + q.calm : q.pattern; cnt[k] = (cnt[k] || 0) + 1; res.push(q); };
const cut = x => ({ score: x.score, pv: x.pv.slice(0, 7) });
for (const f of files) for (const raw of JSON.parse(fs.readFileSync(f))) {
  const x = raw.t === 'event' && raw.reply ? resort(raw) : raw;
  if (x.t === 'good') add({ id: 'g:' + x.id, source: 'library', kind: 'safe', calm: 'safe', fen: x.fen, uci: x.uci });
  else if (x.t === 'threat') { if (x.squares.length) add({ id: 't:' + x.id, source: 'library', kind: 'threat', pattern: 'ignored_threat', fen: x.fen, squares: x.squares, rating: 650 }); else if ((cnt['calm:threat'] || 0) < 150) add({ id: 't:' + x.id, source: 'library', kind: 'threat', calm: 'threat', fen: x.fen, squares: [] }); }
  else if (x.pattern !== 'drift') {
    const e = { fen: x.fen, uci: x.uci, best: cut(x.best) };
    for (const k of ['square', 'piece', 'lost', 'gain', 'mate', 'why', 'side', 'checks']) if (x[k] !== undefined) e[k] = x[k];
    const id = 'e:' + x.id, rating = BASE[x.pattern] + Math.max(0, (x.reply?.score.mate || x.mate || 1) - 1) * 150;
    if (SAFETY.includes(x.pattern)) { e.reply = cut(x.reply); if (e.reply.pv.length) add({ id, source: 'library', kind: 'safe', pattern: x.pattern, rating, ...e }); }
    else if (x.pattern === 'ignored_threat') { const s = threatened(x.fen); if (s?.length) add({ id, source: 'library', kind: 'threat', pattern: x.pattern, fen: x.fen, squares: s, rating }); }
    else { if (x.pattern === 'missed_capture' && !e.square) { const c = new Chess(x.fen), sq = x.best.pv[0].slice(2, 4); e.square = sq; e.piece = c.get(sq).type; e.gain = 3; const { gainOf } = await import('../js/core.js'); e.gain = gainOf(c, x.best.pv[0]); }
      e.reply = x.reply ? cut(x.reply) : { score: { cp: 0 }, pv: [] }; add({ id, source: 'library', kind: 'find', pattern: x.pattern, rating, ...e }); }
  }
}
const themeTo = t => /mateIn[123]\b/.test(t) ? 'missed_mate' : /hangingPiece/.test(t) ? 'missed_capture' : /fork|pin|skewer|discoveredAttack|deflection|attraction/.test(t) ? 'missed_tactic' : /advancedPawn|promotion/.test(t) ? 'passed_pawn' : /(pawn|rook)Endgame/.test(t) ? 'endgame' : null;
for (const l of fs.readFileSync(csv, 'utf8').trim().split('\n').slice(1)) {
  const [id, fen, moves, rating,,,, themes] = l.split(','), p = themeTo(themes); if (!p || +rating > 1700) continue;
  const c = new Chess(fen), mv = moves.split(' '), m = play(c, mv[0]); add({ id: 'li:' + id, source: 'library', kind: 'line', pattern: p, fen: c.fen(), last: [m.from, m.to], line: mv.slice(1), rating: +rating });
}
// Every entry must replay and explain itself before it ships.
for (const q of res) { const c = new Chess(q.fen); for (const u of q.line || (q.uci ? [q.uci] : [])) play(c, u); if (q.reply?.pv[0]) { const a = new Chess(q.fen); play(a, q.uci); play(a, q.reply.pv[0]); } if (q.best && q.pattern) { const t = explain(q); if (/undefined|NaN/.test(t)) throw new Error(q.id + ' ' + t); } }
fs.writeFileSync(out, JSON.stringify(res)); console.log(res.length, cnt, fs.statSync(out).size);
