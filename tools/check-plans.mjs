// Every variation has a plan. The first move it names must be legal and good:
// after the reply it names, or after most of the replies that people really play (Maia network, players about 1100 on Lichess).
import fs from 'node:fs'; import { Chess } from '../vendor/chess.js'; import { COURSES, steps } from '../js/openings.js'; import { PLANS } from '../js/plans.js'; import { winPct } from '../js/core.js'; import { parseNet, guess } from '../js/human.js'; import { nodeEngine } from './node-engine.mjs';
const E = await nodeEngine(), net = parseNet(new Uint8Array(fs.readFileSync(new URL('../data/human-1100.bin', import.meta.url)))), MOVE = /\b(O-O-O|O-O|[KQRBN][a-h1-8]?x?[a-h][1-8]\+?|[a-h]x[a-h][1-8]|[a-h][1-8])(?![-\w])/g; let bad = 0, n = 0; const say = (...x) => { console.log(...x); bad++; };
// The move a plan starts with, on this board.
function first(text, ch) {
  if (/^Castle\b/.test(text)) return ch.moves().includes('O-O') ? 'O-O' : null; const w = [...text.replace(/[a-h][1-8]-\w+/g, '').replace(/protect [a-h][1-8]/g, '').matchAll(MOVE)].map(x => x[1])[0]; if (!w) return null;
  const l = ch.moves({ verbose: true }), kind = /knight/.test(text.slice(0, 40)) ? 'n' : /rook/.test(text.slice(0, 40)) ? 'r' : 'p';
  return (l.find(m => m.san.replace(/[+#]/, '') === w.replace(/[+#]/, '')) || (/^[a-h][1-8]$/.test(w) && l.find(m => m.to === w && m.piece === kind)))?.san || null;
}
const loss = async (fen, san) => { const a = await E.eval(fen, 150000), d = new Chess(fen); d.move(san); const b = await E.eval(d.fen(), 150000); return winPct(a.score) - 100 + winPct(b.score); };
const only = process.argv.slice(2); for (const c of COURSES) { if (only.length && !only.includes(c.id)) continue; if (PLANS[c.id]?.length !== c.lines.length) { say('COUNT', c.id); continue; }
  for (let i = 0; i < c.lines.length; i++) { n++; const t = PLANS[c.id][i], st = steps(c, i), fen = st.at(-1).after, cond = t.match(/^If they play (\S+?), /), rest = cond ? t.slice(cond[0].length) : t, ch = new Chess(fen); let ok = 0, all = 0; const notes = [];
    const replies = ch.turn() === c.color ? [null] : cond ? [{ san: cond[1], p: 1 }] : guess(net, st.map(s => s.uci)).filter(x => !x.san.includes('x')).slice(0, 5);   // when they take something, you take back first: the app says so
    for (const r of replies) { const d = new Chess(fen); if (r) { try { d.move(r.san); } catch { say('THEIR MOVE', c.id, i, r.san); continue; } } const m = first(rest, d), w = r?.p ?? 1; all += w; if (!m) { notes.push(`${r?.san}: not legal`); continue; } const x = await loss(d.fen(), m); if (x <= 7) ok += w; else notes.push(`${r?.san}: ${m} costs ${x.toFixed(0)}`); }
    if (ok / all < .6) say('WEAK', c.id, i, c.lines[i].v, (100 * ok / all).toFixed(0) + '%', notes.join('; ')); } }
console.log('plans', n, 'problems', bad); process.exit(bad ? 1 : 0);
