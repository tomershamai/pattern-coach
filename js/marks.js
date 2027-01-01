// A mark for every move of a game, for both players: from brilliant to blunder.
import { Chess } from '../vendor/chess.js';
import { winPct, uciOf, play, seeSquare, gainOf, flipTurn, cleanPgn, VAL, NAME } from './core.js';
import { deeds } from './quiet.js';
import { fromLichess } from './practice.js';

export const VERSION = 8, LOOK = 40000, DEEP = 90000;        // raise when the rules below change, so games are marked again
// The names and the cutoffs are the ones most online players know: 2, 5, 10 and 20 points of the chance to win.
export const MARKS = {
  brilliant: { name: 'Brilliant', sign: '!!', what: 'You gave up a piece, and it was the right idea.' },
  great: { name: 'Great', sign: '!', what: 'The only good move in the position.' },
  tricky: { name: 'Tricky', sign: '!?', what: 'Not the best move, but many players answer it badly.' },
  best: { name: 'Best', sign: '1', what: 'No other move is better.' },
  excellent: { name: 'Excellent', sign: '✓✓', what: 'Almost as good as the best move.' },
  good: { name: 'Good', sign: '✓', what: 'Not the best move, but it loses very little.' },
  book: { name: 'Book', sign: '≡', what: 'A known opening move.' },
  inaccuracy: { name: 'Inaccuracy', sign: '?!', what: 'A small mistake. It loses 5 to 10 points of your chance to win.' },
  mistake: { name: 'Mistake', sign: '?', what: 'It loses 10 points or more of your chance to win.' },
  miss: { name: 'Miss', sign: '○', what: 'You had a big chance, and you did not use it.' },
  blunder: { name: 'Blunder', sign: '??', what: 'A very big mistake. It loses 20 points or more of your chance to win, and also pieces or the game.' },
};
export const KINDS = Object.keys(MARKS);
// The chance to win, as the best-known reviews count it. They score a clear advantage higher than our engine does (for example 4.0 with us is about 6.7 there),
// so our score is first moved to that scale. Measured on 30 reviewed games (2107 moves): it raised the share of equal marks on games it had not seen from 58% to 64%.
const SCALE = [[0, 0], [100, 102], [150, 178], [225, 305], [300, 467], [400, 665], [500, 795], [700, 1025], [1300, 1130], [2500, 1160]];
const sig = z => 1 / (1 + Math.exp(-z));
// A beginner often gives an advantage back, so the same advantage is worth less at a low rating. The help page of Chess.com says the rating counts, but not how.
// The shape is from a public project that studied reviews with strong players; checked here on 30 games: with their own engine scores 80% of the ordinary marks at 2400 (before: 16%).
// r: the average rating of both players, because uneven games fit that best (213 moves).
const worth = r => r <= 300 ? 3 : r <= 800 ? 3 - .2 * (r - 300) / 500 : r <= 2000 ? 2.8 - 1.7 * (r - 800) / 1200 : 1.1;
const level = g => g.rating && g.oppRating ? (g.rating + g.oppRating) / 2 : g.rating || 1200;
export const chance = (s, rating = 1200) => {
  if (s.mate !== undefined) return s.mate > 0 ? 100 : 0; const c = Math.min(2499, Math.abs(s.cp)), i = SCALE.findLastIndex(x => x[0] <= c), [a, b] = [SCALE[i], SCALE[i + 1]];
  const x = Math.sign(s.cp) * (a[1] + (b[1] - a[1]) * (c - a[0]) / (b[0] - a[0])) / worth(rating); return 50 * (1 + sig((x - 120) / 85) - sig((-x - 120) / 85));
};
const epd = f => f.split(' ').slice(0, 4).join(' ');
// How a normal loss is called. mv: is it the engine's own choice?
export const byLoss = (loss, first) => (first ? 'best' : loss < 2.5 ? 'excellent' : loss < 5 ? 'good' : loss < 10 ? 'inaccuracy' : loss < 20 ? 'mistake' : 'blunder');

// What the opponent could take after this move, in points, beyond what the move itself won. 0: nothing is offered.
// left: a piece that was already attacked and is left there on purpose, because this move does something stronger.
export function offered(m, left = false) {
  const a = new Chess(m.after), me = m.color, won = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0); if (a.isGameOver()) return null;
  let top = null; for (const p of a.board().flat()) if (p && p.color === me && !'pk'.includes(p.type)) { const s = seeSquare(a, p.square); if (s - won >= (p.square === m.to ? 1 : 2) && (!top || s > top.pts)) top = { sq: p.square, piece: p.type, pts: s }; }
  if (!top) return null;
  if (left) {
    if (top.sq === m.to) return null; const f = flipTurn(m.after); if (!f) return top; const c = new Chess(f);
    return threat(m) || c.moves({ verbose: true }).some(x => x.from === m.to && x.captured && gainOf(c, uciOf(x)) >= 1) ? top : null;
  }
  // A piece that was already lost, and could not be saved, is no gift.
  const f = flipTurn(m.before); if (!f) return top.sq === m.to ? top : null;
  const was = seeSquare(new Chess(f), top.sq === m.to ? m.from : top.sq); return was >= 2 ? null : top;
}
// at(i): the engine's view of the position before move i. events: the mistakes that were checked more deeply.
// What kind of problem does this move set? null: none. Only moves with a real threat or a sacrifice can be tricky.
export function threat(m) {
  if (offered(m)) return 'gift'; const f = flipTurn(m.after);
  if (f) { const c = new Chess(f); if (c.moves().some(x => x.endsWith('#'))) return 'mate'; }
  const d = deeds(m.before, m.from + m.to + (m.promotion || '')), a = new Chess(m.after), aims = a.board().flat().filter(p => p && p.color !== m.color && p.type !== 'p' && a.attackers(p.square, m.color).includes(m.to) && (p.type === 'k' || VAL[p.type] > VAL[a.get(m.to).type] || !a.attackers(p.square, p.color).length));
  return aims.length > 1 ? 'fork' : d.some(x => ['attack', 'kick', 'check'].includes(x.k)) ? 'attack' : null;
}
// Tricky: a good move or a small mistake that few people play, and that most people of this level answer with a big mistake.
// people(ply): the moves people play in the position before that move, most likely first.
async function trap(moves, i, best, people, engine, w) {
  const m = moves[i], u = uciOf(m), kind = threat(m); if (!kind || kind === 'attack') return null;      // one simple attack is not enough
  const back = moves[i - 1]?.captured && moves[i - 1].to === m.to, retreat = !m.captured && m.piece !== 'p' && (m.color === 'w' ? m.to[1] < m.from[1] : m.to[1] > m.from[1]) && !new Chess(m.after).inCheck(); if (back || retreat) return null;
  if (threat(new Chess(m.before).move({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] })) === kind) return null;          // the best move had the same idea
  const me = people(i).find(x => x.uci.slice(0, 4) === u.slice(0, 4)); if (!me || me.p > .08) return null;
  const v = await engine.moves(m.after, 24, LOOK * 3); if (v.length < 3) return null; const top = chance(v[0].score, w), lost = new Map(v.map(x => [x.uci.slice(0, 4), top - chance(x.score, w)])), ans = people(i + 1);
  let bad = 0, worst = null; for (const x of ans) if ((lost.get(x.uci.slice(0, 4)) ?? (v.length >= 24 ? 100 : 0)) >= 10) { bad += x.p; worst ||= x; }
  return bad >= .6 && worst.p >= .25 ? { kind, reply: worst.uci, p: Math.round(100 * worst.p), bad: Math.round(100 * bad), right: v[0].uci } : null;
}
// Does this move also lose pieces, or the game? pv: the best play after it. Without that, a big drop is a mistake and not a blunder.
const costs = (m, pv, now) => {
  if (now <= 0) return true; const c = new Chess(m.after); let v = m.captured ? VAL[m.captured] : 0, low = 9; v += m.promotion ? 8 : 0;
  for (let i = 0; i < Math.min(6, pv.length); i++) { let x; try { x = play(c, pv[i]); } catch { break; } const g = (x.captured ? VAL[x.captured] : 0) + (x.promotion ? 8 : 0); v += x.color === m.color ? g : -g; if (i === 1) low = v; }
  return low <= -1 || v <= -2;
};
// How big a score is in plain points, also when one side is already lost: allowing checkmate still counts.
const flat = z => (z.mate !== undefined ? (z.mate > 0 ? 3000 : -3000) - 10 * z.mate : Math.max(-2500, Math.min(2500, z.cp)));
export const DECIDED = 1000;
// From this level on, a capture that simply wins something is expected: it is the best move, but not a great one. In games below 1000 Chess.com still calls many of them great.
export const TAKES = 1200;
// Games from Chess.com carry a link to their opening. If it ends with moves ("...5.Bc4-e6"), that is exactly where the opening book of Chess.com ends.
export function bookEnd(pgn) {
  const u = pgn?.match(/\[ECOUrl "([^"]*)"\]/)?.[1], q = u && [...u.matchAll(/(\d+)\.(\.\.)?/g)].at(-1); if (!q) return null;
  return q[2] || u.slice(q.index).split('-').filter(Boolean).length > 1 ? 2 * q[1] : 2 * q[1] - 1;
}
export async function markMoves(game, moves, at, engine, names = {}, { onProgress, stopped = () => false, people = null } = {}) {
  const wrong = new Map((game.analysis?.events || game.events || []).map(e => [e.ply, e])), line = [], out = [], top = [], acc = [[], []]; let book = 0, slip = null, gave = 0;
        // the lower the rating, the more generous
  const w = level(game), need = w < 1000 ? 8 : 10;      // the lower the rating, the more generous
  for (let i = 0; i < Math.min(moves.length, 30); i++) if (names[epd(moves[i].after)]) book = i + 1;
  book = bookEnd(game.pgn) ?? book;
  for (let i = 0; i < moves.length; i++) {
    if (stopped()) return null;
    const m = moves[i], mine = m.color === game.color,  a = await at(i), b = await at(i + 1), was = chance(a.score, w), now = 100 - chance(b.score, w), u = uciOf(m), first = u === a.pv[0], loss = Math.max(0, was - now); line.push(Math.round(m.color === game.color ? was : 100 - was)); if (slip) slip = 100 - chance(slip, w);
    onProgress?.((i + 1) / moves.length);
    const e = mine && wrong.get(i), real = e ? 100 - chance(e.reply.score, w) : now; let k = e ? was - real >= 20 && costs(m, b.pv, real) ? 'blunder' : 'mistake' : mine && wrong.size && loss >= 10 ? 'inaccuracy' : byLoss(loss, first || loss < 2 && flat(a.score) + flat(b.score) <= 0);      // two moves can be equally good: then both are the best move

    if (k === 'blunder' && !e && loss < 60 && !costs(m, b.pv, now)) k = 'mistake';
    // A miss: they had just gone wrong, and this move gives the present back without making things worse than before.
    if ((k === 'mistake' || k === 'blunder') && slip !== null && (real >= slip - 5 && real >= 30 || gave >= 20)) k = 'miss';
    if (a.score.mate > 0 && a.score.mate <= 3 && !(now === 100 && (moves[i].san.endsWith('#') || b.score.mate !== undefined && Math.abs(b.score.mate) < a.score.mate + 2))) k = 'miss';      // checkmate was close, and this move lets it go
    if (!e && !first && loss < 10 && !m.san.endsWith('#') && b.score.mate !== 0 && k !== 'miss' && flat(a.score) + flat(b.score) >= DECIDED) k = 'mistake';      // a big step down in a game that was already decided
    slip = null; gave = 0;
    if (!e && i < book) k = 'book';
    else if (!e && k !== 'mistake' && k !== 'miss' && loss < (offered(m) ? first ? 15 : 5 : 2.5) && now >= 25 && !a.over) {
      // Only moves that are neither forced nor obvious can be more than "best".
      const c = new Chess(m.before), back = i && moves[i - 1].captured && moves[i - 1].to === m.to, gift = now >= 50 && offered(m), easy = m.captured && gainOf(c, u) >= 2, plain = a.score.mate > 0 && a.score.mate <= 1;
      if (c.moves().length > 1 && !plain && (gift || !back)) {
        const v = await engine.moves(m.before, 3, LOOK * (gift || first ? 5 : 2)), o = v.find(x => x.uci !== u), own = v.find(x => x.uci === u); if (o) { const next = chance(o.score, w), gap = (own ? chance(own.score, w) : Math.min(was, now)) - next;
        if (gift && flat(o.score) < 900 && gap >= (w < 1000 ? 0 : -5)) { const deep = await engine.eval(m.after, 150000); if (100 - chance(deep.score, w) >= Math.max(45, first ? 0 : was - 6)) k = 'brilliant'; }
        if (k !== 'brilliant' && first && gap >= need && next < 85 && !(gift && m.captured && easy) && !(w >= TAKES && m.captured && gainOf(c, u) >= 1)) k = 'great';
        if (mine && (k === 'brilliant' || k === 'great')) top.push({ ply: i, k, uci: u, gap: Math.round(gap), next: Math.round(next), alt: o?.uci, gift: k === 'brilliant' ? gift : undefined, score: a.score, now: Math.round(now), pv: [u, ...b.pv].slice(0, 9) });
        }
      }
    }
    if (people && (k === 'good' || k === 'inaccuracy') && i >= 2 && now >= 15 && a.pv[0]) {
      const t = await trap(moves, i, a.pv[0], people, engine, w);
      if (t) { k = 'tricky'; if (mine) { const c = new Chess(m.after); play(c, t.reply); const w = await engine.eval(c.fen(), LOOK); top.push({ ply: i, k, uci: u, gap: 0, alt: a.pv[0], score: a.score, now: Math.round(now), ...t, pv: [u, t.reply, ...w.pv].slice(0, 9) }); } }
    }
    if (loss >= 10) { slip = a.score; gave = loss; }                                   // for the other player: their chance before this mistake
    if (!e && ['best', 'excellent', 'good', 'inaccuracy'].includes(k) && loss < 12 && now >= 50 && i >= 6) {
      const gift = offered(m, true), v = gift && !offered(m) ? await engine.moves(m.before, 3, LOOK) : [], o = v.find(x => x.uci !== u);
      if (o && chance(o.score, w) < 95) {
        const c = new Chess(m.after); let take = 100; for (const x of c.moves({ verbose: true }).filter(x => x.to === gift.sq)) take = Math.min(take, chance((await engine.eval(x.after, LOOK)).score, w));
        if (take >= 70) { k = 'brilliant'; if (mine) top.push({ ply: i, k, uci: u, gap: 0, next: Math.round(chance(o.score, w)), gift, take: Math.round(take), score: a.score, now: Math.round(now), pv: [u, ...b.pv].slice(0, 9) }); }
      }
    }
    acc[mine ? 0 : 1].push(first ? 0 : Math.max(0, winPct(a.score) - (100 - winPct(b.score)))); out.push(KINDS.indexOf(k).toString(36));
  }
  const end = await at(moves.length), l = chance(end.score, w), turn = new Chess(moves.at(-1).after).turn(); line.push(Math.round(turn === game.color ? l : 100 - l));
  return { v: VERSION, k: out.join(''), line, top, acc: acc.map(accuracy) };
}
// One number for a whole game, from the loss of every move. Each move gets 0 to 100 points, and bad moves pull the number down more than good moves lift it.
// Losses below 1.8 are noise of the engine and cost nothing. The settings were found on 260 known results, rated 650 to 2000: 2.7 points off on games left out (before: 4.3).
export function accuracy(l) {
  if (!l.length) return null; const v = l.map(x => Math.max(.01, Math.min(100, 103.1668 * Math.exp(-.135 * Math.max(0, x - 1.8)) - 3.1669)) ** .467);
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) ** (1 / .467) * 10) / 10;
}
// The accuracy Chess.com itself gave this game, [you, opponent]. Only there if somebody reviewed the game on Chess.com.
export const known = g => { const a = g.theirs; return Array.isArray(a) && a.length === 2 && a.every(x => typeof x === 'number' && x > 0 && x <= 100) ? a : null; };
// How strong this one game looked: the rating, moved up or down by the accuracy and the result. The result counts less for stronger players.
// Checked on 26 known results from 270 to 2404: 135 points off on games it had not seen. TYPICAL: the normal accuracy at each level (Kaufman 2023, 10-minute games).
const TYPICAL = [[400, 68.8], [1000, 75.7], [1600, 80.6], [2000, 83.9], [2400, 89.2]];
// exact: the accuracy comes from Chess.com itself. Then rating and accuracy alone fit best: on 34 known results 108 points off on games it had not seen (without three odd ones).
export function playedLike(acc, rating, result, scale = r => r, exact = false) {
  if (!rating || acc === null || acc === undefined) return null; if (exact) return Math.max(100, Math.min(3500, Math.round((237 + .74 * rating + 32.4 * (acc - 70)) / 50) * 50));
  const r = scale(rating), i = Math.min(TYPICAL.length - 2, Math.max(0, TYPICAL.findLastIndex(x => x[0] <= r))), [a, b] = [TYPICAL[i], TYPICAL[i + 1]];
  const usual = a[1] + (b[1] - a[1]) * (Math.min(2800, r) - a[0]) / (b[0] - a[0]), t = Math.max(0, Math.min(1, (r - 450) / 400));
  return Math.max(100, Math.round((rating + 100 + 150 * t + 25 * (acc - usual) + (1 - t) * (result === 'win' ? 100 : result === 'loss' ? -400 : 0)) / 50) * 50);
}
const clean = e => ({ eval: (fen, nodes) => e.eval(fen, nodes, true, true), moves: (fen, multi, nodes) => e.moves(fen, multi, nodes, true) });
export async function markGame(game, engine, names, o) {
  const c = new Chess(); c.loadPgn(cleanPgn(game.pgn)); const mv = c.history({ verbose: true }), e = [];
  engine = clean(engine);                                               // the same game always gets the same marks
  if (/lichess/.test(game.url || '')) game = { ...game, rating: game.rating && fromLichess(game.rating), oppRating: game.oppRating && fromLichess(game.oppRating) };      // the two sites count ratings differently
  return markMoves(game, mv, i => e[i] ||= engine.eval(i < mv.length ? mv[i].before : mv.at(-1).after, DEEP, true), engine, names, o);
}
export const kindOf = (marks, ply) => KINDS[parseInt(marks.k[ply], 36)];
// How often each mark was given: { best: [you, opponent], ... }
export function tally(marks, color) {
  const t = Object.fromEntries(KINDS.map(k => [k, [0, 0]])); [...marks.k].forEach((x, i) => { t[KINDS[parseInt(x, 36)]][(i % 2 ? 'b' : 'w') === color ? 0 : 1]++; }); return t;
}
// Why a very good move was good, in words. The rest of the reason comes from ideas.js.
export function praise(t, fen) {
  if (t.k === 'tricky') {
    const c = new Chess(fen); play(c, t.uci); const at = c.fen(), r = play(new Chess(at), t.reply).san, good = play(new Chess(at), t.right).san, better = play(new Chess(fen), t.alt).san;
    return `About ${t.p} of 100 players at this level answer ${r}, and it is a big mistake. The right answer is ${good}. The best move for you was ${better}.`;
  }
  if (t.take) return `Your ${NAME[t.gift.piece]} on ${t.gift.sq} was under attack. You left it there and played something stronger. If they take it, your chance to win is still ${t.take}%.`;
  const alt = t.alt && play(new Chess(fen), t.alt).san, only = alt && t.now - t.next >= 3 ? `The next best move, ${alt}, gives you only ${t.next}%. Your move gives ${t.now}%.` : '';
  return t.k === 'brilliant' ? `They can take your ${NAME[t.gift.piece]} on ${t.gift.sq}, but it does not help them. ${only}` : `This was the only good move. ${only}`;
}
