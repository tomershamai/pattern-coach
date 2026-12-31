// Names the quiet mistakes: moves that lose no piece, so the fixed rules in core.js find nothing.
// The engine answers one more question: what if you had simply passed? That separates three causes that chess books
// have always kept apart: your move did harm, you did not see their plan, or you missed something good.
import { Chess } from '../vendor/chess.js';
import { NAME, classify, winPct, play, other, flipTurn, isEndgame, isPassed, VAL, seeSquare } from './core.js';

export const PASS_NODES = 60000, CLEAR = 6;        // win-chance points that count as a clear difference
const AT = (f, r) => (f >= 97 && f <= 104 && r >= 1 && r <= 8 ? String.fromCharCode(f) + r : null);
const fwd = me => (me === 'w' ? 1 : -1);
const hits = (s, me) => [-1, 1].map(d => AT(s.charCodeAt(0) + d, +s[1] + fwd(me))).filter(Boolean);   // squares a pawn attacks

// Number of squares a piece can go to without being lost to a pawn.
export function reach(ch, sq) {
  const p = ch.get(sq); if (!p) return 0; let c = ch;
  if (ch.turn() !== p.color) { const f = flipTurn(ch.fen()); if (!f) return 0; c = new Chess(f); }
  return new Set(c.moves({ square: sq, verbose: true }).filter(m => !c.attackers(m.to, other(p.color)).some(s => c.get(s).type === 'p' && VAL[p.type] > 1)).map(m => m.to)).size;
}
const filePawns = (ch, f, c) => ch.board().flat().filter(p => p && p.type === 'p' && p.color === c && p.square[0] === f).length;
export function fileKind(ch, sq, me) { return filePawns(ch, sq[0], me) ? null : filePawns(ch, sq[0], other(me)) ? 'half' : 'open'; }

// What a quiet move does. Only facts that can be read off the board, strongest first.
export function deeds(fen, uci) {
  const b = new Chess(fen), me = b.turn(), O = other(me), a = new Chess(fen), m = play(a, uci), out = [], end = isEndgame(b), t = a.get(m.to).type;
  const safe = seeSquare(a, m.to) < 1;
  if (/O-O/.test(m.san)) out.push({ k: 'castle' });
  if (m.captured) out.push({ k: 'trade', piece: m.piece, took: m.captured, back: seeSquare(a, m.to) > 0 });
  if (a.inCheck() && safe) out.push({ k: 'check' });
  if (m.piece === 'p') {
    const lever = hits(m.to, me).filter(s => { const p = b.get(s); return p && p.color === O && p.type === 'p'; });
    if (lever.length) out.push({ k: 'break', on: lever });
    if (isPassed(b, m.from, me)) out.push({ k: 'push' });
    const kick = hits(m.to, me).filter(s => { const p = b.get(s); return p && p.color === O && !'pk'.includes(p.type); });
    if (kick.length && safe) out.push({ k: 'kick', on: kick, piece: b.get(kick[0]).type });
  } else {
    const F = flipTurn(a.fen()), hit = a.board().flat().filter(p => p && p.color === O && !'pk'.includes(p.type) && a.attackers(p.square, me).includes(m.to) && !b.attackers(p.square, me).includes(m.from) && (VAL[p.type] > VAL[t] || !a.attackers(p.square, O).length));
    if (F && hit.length && safe) out.push({ k: 'attack', on: hit.map(p => p.square), piece: hit[0].type });
  }
  if (m.piece === 'r' || m.piece === 'q') {
    const k = fileKind(a, m.to, me); if (m.piece === 'r' && k && m.to[0] !== m.from[0] ) out.push({ k: 'file', kind: k });
    if (m.piece === 'r' && m.to[1] === (me === 'w' ? '7' : '2') && m.from[1] !== m.to[1]) out.push({ k: 'seventh' });
  }
  if (m.piece === 'k' && end) { const mid = s => Math.max(Math.abs(s.charCodeAt(0) - 100.5), Math.abs(+s[1] - 4.5)); if (mid(m.to) < mid(m.from)) out.push({ k: 'king' }); }
  if (m.piece === 'k' && !end && !/O-O/.test(m.san)) out.push({ k: 'kingsafe' });
  if ('nb'.includes(m.piece) && m.from[1] === (me === 'w' ? '1' : '8')) out.push({ k: 'develop' });
  if (m.piece === 'n' && (me === 'w' ? +m.to[1] >= 4 : +m.to[1] <= 5) && a.attackers(m.to, me).some(s => a.get(s).type === 'p') && !chasedByPawn(a, m.to, O)) out.push({ k: 'outpost' });
  if (!'pk'.includes(m.piece)) { const x = reach(b, m.from), y = reach(a, m.to); if (y - x >= 3) out.push({ k: 'active', from: x, to: y }); }
  if (m.piece === 'p') {
    const wake = b.board().flat().filter(p => p && p.color === me && 'bqr'.includes(p.type)).map(p => ({ p, d: reach(a, p.square) - reach(b, p.square) })).sort((x, y) => y.d - x.d)[0];
    if (wake?.d >= 2) out.push({ k: 'opens', piece: wake.p.type, sq: wake.p.square });
    if ('cdef'.includes(m.to[0]) && (me === 'w' ? +m.to[1] >= 4 : +m.to[1] <= 5)) out.push({ k: 'space' });
  }
  return out;
}
function chasedByPawn(ch, sq, by) {                 // can a pawn of `by` ever attack this square?
  const f = sq.charCodeAt(0), r = +sq[1];
  return ch.board().flat().some(p => p && p.type === 'p' && p.color === by && Math.abs(p.square.charCodeAt(0) - f) === 1 && (by === 'w' ? +p.square[1] < r : +p.square[1] > r));
}

// ev: a mistake that core.js could not name. pass: the engine's view when the other side moves instead of you.
export function nameQuiet(ev, pass) {
  if (!pass?.pv?.length || !ev.best.pv[0] || !ev.reply.pv[0]) return null;
  const b = new Chess(ev.fen), a = new Chess(ev.fen), m = play(a, ev.uci), end = isEndgame(b), top = winPct(ev.best.score), did = 100 - winPct(ev.reply.score), idle = 100 - winPct(pass.score);
  const info = { idle: Math.round(idle) }, r = play(new Chess(a.fen()), ev.reply.pv[0]), good = deeds(ev.fen, ev.best.pv[0]), g = good[0]?.k;
  // 1. Doing nothing was clearly better than this move: the move itself did harm.
  if (idle - did >= CLEAR) {
    if (m.captured) return { ...info, pattern: 'trade', why: 'wrong', piece: m.piece, took: m.captured };
    if (m.piece === 'p') return { ...info, pattern: 'pawn_weak', why: 'harm' };
    if (m.piece === 'k') return { ...info, pattern: end ? 'endgame' : 'king_exposed', why: 'step' };
    return { ...info, pattern: 'bad_square', why: 'harm', piece: m.piece };
  }
  // 2. Their answer was already a strong plan before your move, and the best move dealt with it.
  const plan = pass.pv[0], same = plan === ev.reply.pv[0] || (plan.slice(2, 4) === r.to && b.get(plan.slice(0, 2))?.type === r.piece);
  if (same && top - idle >= CLEAR) return { ...info, pattern: 'their_plan', why: 'plan', plan };
  // 3. Nothing bad happened. You missed something good: what kind of move was it?
  if (top - did < CLEAR) return null;
  if (g === 'castle') return { ...info, pattern: 'opening', why: 'castle' };
  if (g === 'trade' && !good[0].back) return { ...info, pattern: 'missed_capture', square: ev.best.pv[0].slice(2, 4), piece: good[0].took, gain: VAL[good[0].took] };
  if (g === 'trade') return { ...info, pattern: 'trade', why: 'missed', piece: good[0].piece, took: good[0].took };
  if (g === 'break' || good.some(x => x.k === 'break')) return { ...info, pattern: 'pawn_break', why: 'missed' };
  if (end && (g === 'king' || g === 'push')) return { ...info, pattern: 'endgame', why: g };
  if (['check', 'attack', 'kick'].includes(g)) return { ...info, pattern: 'initiative', why: g, on: good[0].on, piece: good[0].piece };
  if (['file', 'seventh', 'outpost', 'develop', 'active'].includes(g)) return { ...info, pattern: 'passive', why: g };
  if (['opens', 'space'].includes(g)) return { ...info, pattern: 'pawn_break', why: g };
  return null;
}

// The name for a mistake. Quiet ones need the engine for one or two more looks; a dead or busy engine leaves them unnamed.
export async function classifyDeep(fen, uci, best, reply, engine, urgent = false) {
  const c = classify(fen, uci, best, reply); if (c.pattern !== 'drift') return c;
  return { ...c, ...await deepen({ fen, uci, best, reply }, engine, urgent) };
}
export async function deepen(ev, engine, urgent = false) {
  const f = flipTurn(ev.fen); if (!f || new Chess(f).isGameOver()) return { quiet: 1 };       // in check there is no "pass"
  const x = nameQuiet(ev, await engine.eval(f, PASS_NODES, urgent)); if (!x) return { quiet: 1 };
  if (x.pattern === 'their_plan') {                                        // does the best move really stop the plan?
    const c = new Chess(ev.fen); play(c, ev.best.pv[0]); let can = true; try { play(c, x.plan); } catch { can = false; }
    x.stops = !can ? 'cant' : winPct((await engine.eval(c.fen(), PASS_NODES, urgent)).score) >= winPct(ev.best.score) - 3 ? 'weak' : null;
  }
  return { ...x, quiet: 1 };
}

// ---------- in words ----------
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1), nth = { 7: '7th', 2: '2nd' };
// One sentence for the strongest things a move does. mine: the player's own move.
export function deedText(d, fen, uci, mine = true) {
  const m = play(new Chess(fen), uci), yo = mine ? 'your' : 'their', Yo = mine ? 'Your' : 'Their', op = mine ? 'their' : 'your', n = NAME[m.piece], A = [uci.slice(0, 4)];
  switch (d.k) {
    case 'trade': return d.back ? { text: `It trades ${yo} ${n} for ${op} ${NAME[d.took]}.`, short: 'A good moment to trade', arrows: A } : null;
    case 'break': return { text: `It attacks ${op} pawn on ${list(d.on)}. A pawn trade there opens lines for ${yo} pieces (a pawn break).`, short: 'A pawn attacks a pawn', hit: d.on, arrows: d.on.map(s => m.to + s) };
    case 'push': return { text: `It pushes ${yo} passed pawn. ${mine ? 'They' : 'You'} must watch it now.`, short: 'The passed pawn moves', arrows: A };
    case 'kick': case 'attack': return { text: `It attacks ${op} ${NAME[d.piece]} on ${d.on[0]}, so ${mine ? 'they' : 'you'} must answer.`, short: `It attacks ${op} ${NAME[d.piece]}`, hit: d.on.slice(0, 1), arrows: [m.to + d.on[0]] };
    case 'check': return { text: `It is a safe check, and ${mine ? 'they' : 'you'} must answer it.`, short: 'A safe check', arrows: A };
    case 'file': return { text: d.kind === 'open' ? `It puts ${yo} rook on the ${m.to[0]}-file. No pawns stand on this file (an open file), so the rook can go far.` : `It puts ${yo} rook on the ${m.to[0]}-file, where no pawn of ${mine ? 'yours' : 'theirs'} blocks it (a half-open file).`, short: 'The rook gets a free line', arrows: A };
    case 'seventh': return { text: `${Yo} rook goes to the ${nth[m.to[1]]} row, deep in ${op} position. Rooks are very strong there.`, short: 'The rook goes deep', arrows: A };
    case 'king': return { text: `It brings ${yo} king closer to the centre. When few pieces are left, the king is a strong piece.`, short: 'The king helps', arrows: A };
    case 'develop': return { text: `${Yo} ${n} leaves its first square and joins the game.`, short: 'A new piece comes out', arrows: A };
    case 'outpost': return { text: `A pawn protects ${yo} knight on ${m.to}, and none of ${op} pawns can ever attack it there (an outpost).`, short: 'A safe square for the knight', hit: [m.to], arrows: A };
    case 'active': return { text: `${Yo} ${n} gets a better square: from ${m.to} it can reach ${d.to} squares, and from ${m.from} only ${d.from}.`, short: `A better square for the ${n}`, arrows: A };
    case 'opens': return { text: `It opens the way for ${yo} ${NAME[d.piece]} on ${d.sq}.`, short: `The ${NAME[d.piece]} gets more squares`, hit: [d.sq], arrows: A };
    case 'space': return { text: `It moves ${yo} pawn forward in the centre and gives ${yo} pieces more space.`, short: 'More space', arrows: A };
    default: return null;
  }
}
export function goodDeed(fen, uci, mine = true) { for (const d of deeds(fen, uci)) { const t = deedText(d, fen, uci, mine); if (t) return t; } return null; }

const NAMED = ['their_plan', 'initiative', 'passive', 'pawn_break', 'pawn_weak', 'trade', 'bad_square'];
// Why the quiet move was wrong. soft: only the comparison with passing, no detail on the board.
export function quietBad(ev) {
  if (ev.idle === undefined) return null;
  const b = new Chess(ev.fen), me = b.turn(), a = new Chess(ev.fen), m = play(a, ev.uci), did = Math.round(100 - winPct(ev.reply.score)), n = NAME[m.piece], u = ev.reply.pv[0], r = play(new Chess(a.fen()), u);
  const L = []; { const c = new Chess(a.fen()); for (const x of ev.reply.pv.slice(0, 6)) { try { L.push(play(c, x)); } catch { break; } } }
  const say = (text, short, x = {}) => ({ text, cue: null, ...(x.soft ? { soft: true } : {}), show: { step: x.step || 0, short, hit: x.hit || [], arrows: x.arrows || [u.slice(0, 4)] } });
  const harm = `With no move at all, your chance to win would be about ${ev.idle}%. After ${m.san} it is ${did}%.`;
  if (ev.why === 'plan') {
    const d = goodDeed(a.fen(), u, false);
    return say(`Your opponent's plan was ${r.san}, and ${m.san} does not stop it.${d ? ` ${d.text}` : r.captured ? ` It takes your ${NAME[r.captured]}.` : ''}`, 'This was their plan', { hit: d?.hit, arrows: [u.slice(0, 4), ...(d?.arrows || []).filter(x => x !== u.slice(0, 4))] });
  }
  if (ev.pattern === 'pawn_weak') {
    const gone = hits(m.from, me), i = L.findIndex((x, k) => k % 2 === 0 && x.piece !== 'p' && x.piece !== 'k' && gone.includes(x.to));
    if (i >= 0) return say(`A pawn can't go back. After ${m.san}, your pawn no longer protects ${L[i].to}, and their ${NAME[L[i].piece]} goes there${i ? ' soon' : ''}. ${harm}`, `Your pawn left ${L[i].to} weak`, { step: i, hit: [L[i].to], arrows: [uciOf2(L[i])] });
    if (hits(r.to, other(me)).includes(m.to) && r.piece === 'p') return say(`A pawn can't go back. Now ${r.san} attacks your pawn on ${m.to}. ${harm}`, 'They attack the pawn', { hit: [m.to], arrows: [r.to + m.to] });
    const k = b.board().flat().find(p => p && p.type === 'k' && p.color === me).square;
    if (Math.abs(k.charCodeAt(0) - m.from.charCodeAt(0)) <= 1 && 'abcfgh'.includes(k[0]) && k[1] === (me === 'w' ? '1' : '8')) return say(`This pawn stood in front of your king and protected it. A pawn can't go back. ${harm}`, 'Your king has less protection', { hit: [k] });
    return say(`A pawn can't go back, and here the move made your position weaker. ${harm}`, 'The pawn move did harm', { soft: true });
  }
  if (ev.pattern === 'trade' && ev.why === 'wrong') {
    if (r.to === m.to) {
      const before = r.piece === 'p' ? null : [reach(a, r.from), reach(new Chess(r.after), r.to)];
      if (before && before[1] - before[0] >= 2) return say(`An equal trade, but it helps your opponent. ${r.san} takes back, and now their ${NAME[r.piece]} can reach ${before[1]} squares, not ${before[0]}. ${harm}`, `Their ${NAME[r.piece]} gets better`, { hit: [r.to] });
      return say(`You trade your ${n} for their ${NAME[ev.took]}. The points are equal, but your ${n} was doing more. ${harm}`, 'The trade helps them', { soft: true });
    }
    return say(`${m.san} was not the right moment to take. ${harm}`, 'Not the right moment', { soft: true });
  }
  if (ev.pattern === 'bad_square') {
    const lost = b.board().flat().filter(p => p && p.square !== m.from && p.type !== 'k' && b.attackers(p.square, me).includes(m.from) && !a.attackers(p.square, me).includes(m.to)), used = lost.find(p => p.color === me && L.some((x, k) => k % 2 === 0 && x.to === p.square));
    if (used) return say(`On ${m.from}, your ${n} protected the ${NAME[used.type]} on ${used.square}. After ${m.san} it does not, and your opponent uses this. ${harm}`, `The ${NAME[used.type]} lost its protection`, { hit: [used.square] });
    if (a.attackers(m.to, other(me)).length === 0 && new Chess(r.after).attackers(m.to, other(me)).includes(r.to)) return say(`${r.san} attacks your ${n} on its new square, so you must move it again. ${harm}`, `They attack your ${n}`, { hit: [m.to], arrows: [r.to + m.to] });
    const x = reach(b, m.from), y = reach(a, m.to); if (x - y >= 2) return say(`On ${m.from}, your ${n} could reach ${x} squares. On ${m.to} it can reach only ${y}. ${harm}`, `Your ${n} got worse`, { hit: [m.to] });
    return say(`Your ${n} was better on ${m.from}. ${harm}`, `Your ${n} was better before`, { soft: true });
  }
  if (ev.why === 'step') return say(`${/O-O/.test(m.san) ? 'Castling is usually good, but on this side your king is not safer.' : `Your king was better on ${m.from}.`} ${harm}`, 'Your king was better before', { hit: [m.to] });
  if (!NAMED.includes(ev.pattern) && ev.why !== 'castle' && ev.pattern !== 'endgame') return null;
  const tell = did - ev.idle < CLEAR ? `${m.san} changes almost nothing. With no move at all, your chance to win would be about the same.` : `${m.san} is not a bad idea, but there was something much better.`;
  return say(`${tell} ${HINT[ev.pattern]?.[ev.why] || HINT[ev.pattern] || 'You had a stronger move.'}`, 'You missed a stronger move');
}
const HINT = {
  initiative: { check: 'You had a strong check.', attack: 'You could attack one of their pieces.', kick: 'You could attack one of their pieces with a pawn.' },
  passive: { develop: 'One of your pieces was still on its first square and wanted to join the game.', file: 'One of your rooks needed a free line.', seventh: 'Your rook could go deep into their position.', outpost: 'Your knight could go to a very strong square.', active: 'One of your pieces needed a better square.' },
  pawn_break: 'A pawn move was stronger here.', trade: 'This was a good moment for a trade.', opening: 'This was a good moment to castle.', endgame: { king: 'In the endgame, your king should help.', push: 'Your passed pawn wanted to move forward.' },
};
const uciOf2 = m => m.from + m.to;

// When a move does nothing you can point at, the next move in the engine's line often shows the idea.
export function nextDeed(fen, pv) {
  const c = new Chess(fen); let at, m; try { play(c, pv[0]); play(c, pv[1]); at = c.fen(); m = play(c, pv[2]); } catch { return null; }
  if (m.captured) return null; const d = goodDeed(at, pv[2]); return d && { text: `The idea comes next: ${m.san}. ${d.text}`, short: `The idea is ${m.san}`, step: 2, hit: d.hit, arrows: d.arrows };
}
