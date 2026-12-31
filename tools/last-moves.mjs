// Adds the move that was played just before each position, so nothing has to be guessed (en passant!).
// node tools/last-moves.mjs games.pgn
import fs from 'node:fs'; import { Chess } from '../vendor/chess.js';
const P = JSON.parse(fs.readFileSync('data/puzzles.json')), need = new Map(); for (const q of P) if (!q.last) { const id = q.id.slice(q.id.indexOf(':') + 1).split('#')[0]; need.set(id, [...(need.get(id) || []), q]); }
const key = f => f.split(' ').slice(0, 3).join(' '); let ok = 0;
for (const f of process.argv.slice(2)) for (const pgn of fs.readFileSync(f, 'utf8').split(/\n(?=\[Event )/)) {
  const id = pgn.match(/\[Site "[^"]*\/([^"\/]+)"/)?.[1], qs = need.get(id); if (!qs) continue; const c = new Chess(); try { c.loadPgn(pgn); } catch { continue; }
  const mv = c.history({ verbose: true }); for (const q of qs) { const m = mv.find(m => key(m.after) === key(q.fen)); if (m && !q.last) { q.last = [m.from, m.to]; ok++; } }
}
fs.writeFileSync('data/puzzles.json', JSON.stringify(P)); console.log('restored', ok, 'still missing', P.filter(q => !q.last).length);
