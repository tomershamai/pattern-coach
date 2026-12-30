// Opening names and a small book for the bots, from github.com/lichess-org/chess-openings (CC0).
import fs from 'node:fs'; import { Chess } from '../vendor/chess.js'; import { epd } from '../js/bot.js';
const names = {}, book = {};
for (const f of 'abcde') for (const l of fs.readFileSync(`${process.argv[2]}/${f}.tsv`, 'utf8').trim().split('\n').slice(1)) {
  const [, name, pgn] = l.split('\t'), c = new Chess(), mv = pgn.split(/\s+/).filter(x => !/^\d+\./.test(x));
  mv.forEach((s, i) => { const k = epd(c.fen()), m = c.move(s); if (i < 9) (book[k] ||= {})[m.lan] = (book[k][m.lan] || 0) + 1; });
  if (mv.length <= 12) names[epd(c.fen())] = name;
}
for (const k in book) { const t = Math.max(...Object.values(book[k])); for (const u in book[k]) if (book[k][u] < 4 || book[k][u] < t * .06) delete book[k][u]; if (!Object.keys(book[k]).length) delete book[k]; }
fs.writeFileSync('data/book.json', JSON.stringify({ names, book })); console.log(Object.keys(names).length, Object.keys(book).length, fs.statSync('data/book.json').size);
