// A mark for every move of a game, for both players: from brilliant to blunder.
import { Chess } from '../vendor/chess.js';
import { winPct, uciOf, play, seeSquare, gainOf, flipTurn, cleanPgn, VAL, NAME } from './core.js';

export const VERSION = 1, LOOK = 40000;        // raise when the rules below change, so games are marked again
// The names and the cutoffs are the ones most online players know: 2, 5, 10 and 20 points of the chance to win.
export const MARKS = {
  brilliant: { name: 'Brilliant', sign: '!!', what: 'You gave up a piece, and it was the right idea.' },
  great: { name: 'Great', sign: '!', what: 'The only good move in the position.' },
  best: { name: 'Best', sign: '★', what: 'The first choice of the chess engine.' },
  excellent: { name: 'Excellent', sign: '✓✓', what: 'Almost as good as the best move.' },
  good: { name: 'Good', sign: '✓', what: 'Not the best move, but it loses very little.' },
  book: { name: 'Book', sign: '≡', what: 'A known opening move.' },
  inaccuracy: { name: 'Inaccuracy', sign: '?!', what: 'A small mistake. It loses 5 to 10 points of your chance to win.' },
  mistake: { name: 'Mistake', sign: '?', what: 'It loses 10 to 20 points of your chance to win.' },
  miss: { name: 'Miss', sign: '✕', what: 'Your opponent made a mistake, and you did not use it.' },
  blunder: { name: 'Blunder', sign: '??', what: 'A very big mistake. It loses 20 points or more of your chance to win.' },
};
export const KINDS = Object.keys(MARKS);
const epd = f => f.split(' ').slice(0, 4).join(' ');
// How a normal loss is called. mv: is it the engine's own choice?
export const byLoss = (loss, first) => (first ? 'best' : loss < 2 ? 'excellent' : loss < 5 ? 'good' : loss < 10 ? 'inaccuracy' : loss < 20 ? 'mistake' : 'blunder');

// What the opponent could take after this move, in points, beyond what the move itself won. 0: nothing is offered.
export function offered(m) {
  const a = new Chess(m.after), me = m.color, won = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0); if (a.isGameOver()) return null;
  let top = null; for (const p of a.board().flat()) if (p && p.color === me && !'pk'.includes(p.type)) { const s = seeSquare(a, p.square); if (s - won >= 2 && (!top || s > top.pts)) top = { sq: p.square, piece: p.type, pts: s }; }
  if (!top) return null;
  // A piece that was already lost, and could not be saved, is no gift.
  const f = flipTurn(m.before); if (!f) return top.sq === m.to ? top : null;
  const was = seeSquare(new Chess(f), top.sq === m.to ? m.from : top.sq); return was >= 2 ? null : top;
}
// at(i): the engine's view of the position before move i. events: the mistakes that were checked more deeply.
export async function markMoves(game, moves, at, engine, names = {}, { onProgress, stopped = () => false } = {}) {
  const wrong = new Map((game.analysis?.events || game.events || []).map(e => [e.ply, e])), line = [], out = [], top = [], acc = [[], []]; let book = 0, slip = null;
  const r = game.rating || 1200, need = r < 1000 ? 8 : r < 1800 ? 12 : 15;      // the lower the rating, the more generous
  for (let i = 0; i < Math.min(moves.length, 30); i++) if (names[epd(moves[i].after)]) book = i + 1;
  for (let i = 0; i < moves.length; i++) {
    if (stopped()) return null;
    const m = moves[i], mine = m.color === game.color, a = await at(i), b = await at(i + 1), was = winPct(a.score), now = 100 - winPct(b.score), u = uciOf(m), first = u === a.pv[0], loss = Math.max(0, was - now); line.push(Math.round(m.color === game.color ? was : 100 - was));
    onProgress?.((i + 1) / moves.length);
    const e = mine && wrong.get(i); let k = e ? e.loss >= 20 ? 'blunder' : 'mistake' : mine && wrong.size && loss >= 10 ? 'inaccuracy' : byLoss(loss, first);
    // A miss: they had just gone wrong, and this move gives the present back without making things worse than before.
    const real = e ? 100 - winPct(e.reply.score) : now; if ((k === 'mistake' || k === 'blunder') && slip !== null && real >= slip - 5 && real >= 30) k = 'miss';
    slip = null;
    if (!e && i < book && loss < 5) k = 'book';
    else if (!e && loss < 2 && now >= 25 && !a.over) {
      // Only moves that are neither forced nor obvious can be more than "best".
      const c = new Chess(m.before), back = i && moves[i - 1].captured && moves[i - 1].to === m.to, gift = now >= 50 && offered(m), easy = m.captured && gainOf(c, u) >= 2, plain = a.score.mate > 0 && a.score.mate <= 1;
      if (c.moves().length > 3 && !plain && (gift || !back && !easy)) {
        const v = await engine.moves(m.before, 3, LOOK * 2), o = v.find(x => x.uci !== u); if (o) { const next = winPct(o.score), gap = Math.min(was, now) - next;
        if (gift && next < (r < 1000 ? 95 : 90) && gap >= (r < 1000 ? 0 : 3)) { const deep = await engine.eval(m.after, 150000); if (100 - winPct(deep.score) >= Math.max(50, was - 4)) k = 'brilliant'; }
        if (k !== 'brilliant' && first && gap >= need && next < 85 && !(gift && m.captured && easy)) k = 'great';
        if (mine && (k === 'brilliant' || k === 'great')) top.push({ ply: i, k, uci: u, gap: Math.round(gap), next: Math.round(next), alt: o?.uci, gift: k === 'brilliant' ? gift : undefined, score: a.score, now: Math.round(now), pv: [u, ...b.pv].slice(0, 9) });
        }
      }
    }
    if (loss >= 10) slip = 100 - was;                                   // for the other player: their chance before this mistake
    acc[mine ? 0 : 1].push([i, loss]); out.push(KINDS.indexOf(k));
  }
  const end = await at(moves.length), l = winPct(end.score), turn = new Chess(moves.at(-1).after).turn(); line.push(Math.round(turn === game.color ? l : 100 - l));
  return { v: VERSION, k: out.join(''), line, top, acc: acc.map(x => accuracy(x, line)) };
}
// One number for a whole game, with the formula Lichess publishes: moves in sharp positions count more, and bad moves pull the number down.
export function accuracy(l, line) {
  if (!l.length) return null; const size = Math.max(2, Math.min(8, Math.round(line.length / 10))), of = loss => Math.min(100, Math.max(0, 103.1668 * Math.exp(-.04354 * loss) - 3.1669 + 1));
  const w = i => { const a = line.slice(Math.max(0, Math.min(i - size + 2, line.length - size)), Math.max(size, i + 2)), m = a.reduce((x, y) => x + y, 0) / a.length; return Math.min(12, Math.max(.5, Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length))); };
  let W = 0, S = 0, H = 0; for (const [i, loss] of l) { const a = of(loss), x = w(i); W += x; S += a * x; H += 1 / Math.max(1, a); }
  return Math.round((S / W + l.length / H) / 2 * 10) / 10;
}
export async function markGame(game, engine, names, o) {
  const c = new Chess(); c.loadPgn(cleanPgn(game.pgn)); const mv = c.history({ verbose: true }), e = [];
  engine.forget?.();                                                    // the same game always gets the same marks
  return markMoves(game, mv, i => e[i] ||= engine.eval(i < mv.length ? mv[i].before : mv.at(-1).after, LOOK, true), engine, names, o);
}
export const kindOf = (marks, ply) => KINDS[+marks.k[ply]];
// How often each mark was given: { best: [you, opponent], ... }
export function tally(marks, color) {
  const t = Object.fromEntries(KINDS.map(k => [k, [0, 0]])); [...marks.k].forEach((x, i) => { t[KINDS[+x]][(i % 2 ? 'b' : 'w') === color ? 0 : 1]++; }); return t;
}
// Why a very good move was good, in words. The rest of the reason comes from ideas.js.
export function praise(t, fen) {
  const alt = t.alt && play(new Chess(fen), t.alt).san, only = alt ? `The next best move, ${alt}, gives you only ${t.next}%. Your move gives ${t.now}%.` : '';
  return t.k === 'brilliant' ? `They can take your ${NAME[t.gift.piece]} on ${t.gift.sq}, but it does not help them. ${only}` : `This was the only good move. ${only}`;
}
