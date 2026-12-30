// Second pass: tempting moves that lose something, and free captures, from real positions.
import fs from 'node:fs';
import { nodeEngine } from './node-engine.mjs';
import { winPct, seeSquare, gainOf, flipTurn, uciOf, play, VAL, classify } from '../js/core.js';
import { Chess } from '../vendor/chess.js';
const [,, file, part, of, out, secs] = process.argv;
const all = fs.readFileSync(file, 'utf8').split(/\n(?=\[Event )/).filter((_, i) => i % of == part);
const h = (p, k) => (p.match(new RegExp(`\\[${k} "([^"]*)"`)) || [])[1];
let seed = 7 + +part; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const e = nodeEngine(); await e.ready;
const res = [], count = {}, QUOTA = 75, end = Date.now() + secs * 1000;
const want = ['hung_piece', 'bad_trade', 'left_undefended', 'allowed_mate', 'missed_capture'];
for (const pgn of all.sort(() => rnd() - .5)) {
  if (Date.now() > end || want.every(w => count[w] >= QUOTA)) break;
  const ch = new Chess(); try { ch.loadPgn(pgn); } catch { continue; }
  const mv = ch.history({ verbose: true }); if (mv.length < 24) continue;
  const id = h(pgn, 'Site').split('/').pop();
  for (const i of [12 + Math.floor(rnd() * 8), 24 + Math.floor(rnd() * 16)]) {
    if (i >= mv.length) continue;
    const fen = mv[i].before, c = new Chess(fen), me = c.turn();
    const legal = c.moves({ verbose: true }), cand = {};
    const hangs = x => { const s = []; for (const r of x.board()) for (const q of r) if (q && q.color === me && !'pk'.includes(q.type) && x.attackers(q.square, x.turn()).length && seeSquare(x, q.square) >= 2) s.push(q.square); return s; };
    const flip = flipTurn(fen), already = flip ? hangs(new Chess(flip)) : null;
    for (const m of legal) {
      const u = uciOf(m), a = new Chess(m.after);
      const add = k => (cand[k] ||= []).push([u, (m.san.includes('+') ? 3 : 0) + (m.captured ? 2 : 0) + ('cdef'.includes(m.to[0]) ? 1 : 0) + rnd()]);
      if (m.captured) { const g = gainOf(c, u); if (g <= -2) add('bad_trade'); if (g >= 3 && VAL[m.captured] >= 3) add('missed_capture'); }
      else if (m.piece !== 'p') { if (seeSquare(a, m.to) >= 2) add('hung_piece'); }
      if (already && !already.length && hangs(a).some(s => s !== m.to)) add('left_undefended');
      if ((count.allowed_mate || 0) < QUOTA && a.moves().some(s => s.endsWith('#'))) add('allowed_mate');
    }
    const ks = want.filter(k => cand[k] && (count[k] || 0) < QUOTA).sort((a, b) => (count[a] || 0) - (count[b] || 0));
    if (!ks.length) continue;
    const best = await e.eval(fen, 80000), w = winPct(best.score);
    if (w < 25 || w > 97) continue;
    for (const k of ks.slice(0, 2)) {
      if (k === 'missed_capture') {
        if (!cand[k].some(x => x[0] === best.pv[0])) continue;
        const alt = legal.filter(m => !m.captured && uciOf(m) !== best.pv[0]); if (!alt.length || w < 55) continue;
        res.push({ t: 'event', id: `${id}#${i}c`, fen, uci: uciOf(pick(alt)), pattern: k, best }); count[k] = (count[k] || 0) + 1; continue;
      }
      const [u] = cand[k].sort((a, b) => b[1] - a[1])[0], a = new Chess(fen); play(a, u);
      const reply = await e.eval(a.fen(), 80000), loss = w - (100 - winPct(reply.score));
      if (loss < 15) continue;
      const cl = classify(fen, u, best, reply); if (cl.pattern !== k) continue;
      res.push({ t: 'event', id: `${id}#${i}${k[0]}`, fen, uci: u, loss, best, reply, ...cl }); count[k] = (count[k] || 0) + 1;
    }
  }
}
fs.writeFileSync(out, JSON.stringify(res)); console.log(part, res.length, count); e.close();
