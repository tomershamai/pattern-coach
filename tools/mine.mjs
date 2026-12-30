// Builds data/puzzles.json from real CC0 Lichess games + a CC0 Lichess puzzle CSV.
// SF=<stockfish.js> node tools/mine.mjs games.pgn part of outfile
import fs from 'node:fs';
import { nodeEngine } from './node-engine.mjs';
import { analyseGame } from '../js/analyse.js';
import { threatened, flipTurn, walkLine, winPct } from '../js/core.js';
import { Chess } from '../vendor/chess.js';
const [,, file, part, of, out] = process.argv;
const all = fs.readFileSync(file, 'utf8').split(/\n(?=\[Event )/).filter((_, i) => i % of == part);
const h = (p, k) => (p.match(new RegExp(`\\[${k} "([^"]*)"`)) || [])[1];
const e = nodeEngine(); await e.ready;
const res = []; const end = Date.now() + 520e3; let n = 0;
for (const pgn of all) {
  if (Date.now() > end) break;
  if (+h(pgn, 'TotalPlyCount') < 24) continue;
  const id = h(pgn, 'Site').split('/').pop(), color = n++ % 2 ? 'b' : 'w';
  try {
    const r = await analyseGame({ id, pgn, color, timeControl: '' }, e);
    for (const x of r.events) res.push({ t: 'event', ...x });
    for (const g of r.good) res.push({ t: 'good', ...g });
    const ch = new Chess(); ch.loadPgn(pgn); const mv = ch.history({ verbose: true });
    let got = 0;
    for (let i = 14; i < mv.length && got < 3; i += 5) {
      if (mv[i].color !== color) continue;
      const fen = mv[i].before, th = threatened(fen); if (!th || th.length > 1) continue;
      const f = flipTurn(fen), ev = await e.eval(f, 60000), l = walkLine(f, ev.pv);
      if (th.length ? th.includes(ev.pv[0]?.slice(2, 4)) && l.bal >= 2 : l.bal < 2 && !(ev.score.mate > 0)) { res.push({ t: 'threat', id: id + '#' + i, fen, squares: th }); got++; }
    }
  } catch (err) { console.error(id, err.message); }
}
fs.writeFileSync(out, JSON.stringify(res)); console.log(part, n, res.length); e.close();
