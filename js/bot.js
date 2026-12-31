// Bots that make human-sized mistakes. Stockfish scores the moves; the level decides how often,
// and how badly, the bot goes wrong. `rate` is measured: costly moves per 100 when playing itself.
import { Chess } from '../vendor/chess.js';
import { winPct, play, VAL } from './core.js';

export const BOTS = [
  { id: 'pip', name: 'Crumb', about: 'New to chess. Makes many mistakes', temp: 12, slip: .38, rate: 19 },
  { id: 'dana', name: 'Waffles', about: 'Plays like many beginners', temp: 8, slip: .24, rate: 11 },
  { id: 'omri', name: 'Moss', about: 'A little more careful', temp: 6, slip: .14, rate: 9 },
  { id: 'noa', name: 'Swipe', about: 'Sees many of your mistakes', temp: 4, slip: .06, rate: 7.7 },
  { id: 'viktor', name: 'Madame Quill', about: 'Makes few mistakes', temp: 2, slip: .015, rate: 3.5 },
  { id: 'stone', name: 'Gravel', about: 'Almost never gives away a piece', temp: 0, slip: 0 },
  { id: 'tangle', name: 'Tangle', about: 'The strongest one. Plays eight games at the same time', temp: 0, slip: 0 },
];
export const epd = fen => fen.split(' ').slice(0, 4).join(' ');
// Winning chances, plus a little for raw material so a won game still gets finished.
const value = s => winPct(s) + (s.mate !== undefined ? (s.mate > 0 ? 60 - s.mate * 2 : -60 - s.mate * 2) : Math.max(-3000, Math.min(3000, s.cp)) / 60);
const pickBy = (a, w, rnd) => { let t = a.reduce((s, x) => s + w(x), 0) * rnd(); for (const x of a) { t -= w(x); if (t <= 0) return x; } return a.at(-1); };

// A slip is a move that looks natural but forgets the opponent's reply.
function natural(m, inCheck) {
  let w = 1; if (m.captured) w += VAL[m.captured] * 2; if (/[+#]/.test(m.san)) w += 2;
  if ('cdef'.includes(m.to[0]) && '3456'.includes(m.to[1])) w += 1.5; if ('nb'.includes(m.piece) && '18'.includes(m.from[1])) w += 2;
  if (m.piece === 'k' && !inCheck && !/O-O/.test(m.san)) w *= .3; return w;
}
export async function botMove(fen, bot, engine, { book, rnd = Math.random } = {}) {
  const ch = new Chess(fen), legal = ch.moves({ verbose: true }); if (legal.length === 1) return legal[0].lan;
  const known = book?.[epd(fen)];
  if (known && bot.temp < 8) { const a = Object.entries(known), u = pickBy(a, x => x[1], rnd)[0]; if (legal.some(m => m.lan === u)) return u; }
  if (!bot.temp) return (await engine.eval(fen, 150000, true)).pv[0];
  if (rnd() < bot.slip) return pickBy(legal, m => natural(m, ch.inCheck()), rnd).lan;
  const list = (await engine.moves(fen, Math.min(legal.length, 24), 18000)).map(x => ({ u: x.uci, w: value(x.score) }));
  if (!list.length) return legal[0].lan;
  const top = Math.max(...list.map(x => x.w));
  return pickBy(list, x => Math.exp((x.w - top) / bot.temp), rnd).u;
}
