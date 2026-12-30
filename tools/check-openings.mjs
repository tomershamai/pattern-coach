// Every move we teach must be sound. SF=<stockfish.js> node tools/check-openings.mjs
import fs from 'node:fs'; import { nodeEngine } from './node-engine.mjs'; import { COURSES, steps } from '../js/openings.js'; import { winPct } from '../js/core.js'; import { epd } from '../js/bot.js';
const { names } = JSON.parse(fs.readFileSync('data/book.json')); const e = nodeEngine(); await e.ready; let bad = 0;
const only = process.argv[2]?.split(','); for (const c of COURSES.filter(c => !only || only.includes(c.id))) for (let i = 0; i < c.lines.length; i++) {
  const st = steps(c, i), mine = st.filter(s => s.mine); if (mine.length !== c.lines[i].why.length) { bad++; console.log('WHY COUNT', c.id, i, mine.length, c.lines[i].why.length); }
  const flags = []; let name = '';
  for (const s of st) { name = names[epd(s.after)] || name; const b = await e.eval(s.fen, 150000), a = await e.eval(s.after, 150000), loss = winPct(b.score) - 100 + winPct(a.score); if (s.mine && loss > 5) { flags.push(`${s.san} -${loss.toFixed(1)} (best ${b.pv[0]})`); if (loss > 8) bad++; } if (s === st.at(-1)) flags.push('end ' + Math.round(s.mine ? 100 - winPct(a.score) : winPct(a.score)) + '%'); }
  console.log(c.id, '|', c.lines[i].name, '|', name, '|', flags.join('; '));
}
console.log(bad ? bad + ' problems' : 'all sound'); e.close();
