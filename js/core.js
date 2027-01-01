// Pure chess logic: how costly a move was, and which pattern it belongs to.
import { Chess } from '../vendor/chess.js';

export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const RULES_VERSION = 3; // raise when classify() changes, so saved games are re-sorted
export const NODES = 25000;     // how long the engine looks at each position of a game
export const COSTLY = 10; // win-chance points lost before a move counts as costly

export const PATTERNS = {
  hung_piece:   { title: 'Putting pieces on unsafe squares', short: 'Unsafe squares', habit: 'Before you move a piece, ask: can my opponent take it there?' },
  bad_trade:    { title: 'Making bad trades', short: 'Bad trades', habit: 'Before you take a piece, count: what do I win, and what can they take back?', what: 'A trade: you take a piece, and they take one of yours back. Pawn = 1 point, knight or bishop = 3, rook = 5, queen = 9.' },
  ignored_threat: { title: 'Missing your opponent’s threats', short: 'Missed threats', habit: 'After each move your opponent makes, ask: what does it attack now?' },
  left_undefended: { title: 'Leaving a piece without protection', short: 'Unprotected pieces', habit: 'Before you move a piece, ask: was it protecting something?' },
  walked_into_tactic: { title: 'Allowing your opponent’s tactics', short: 'Allowed tactics', habit: 'Before you move, look at every check and every capture your opponent can play next.', what: 'A tactic is a short series of moves that wins a piece.' },
  allowed_mate: { title: 'Allowing checkmate', short: 'Allowed checkmate', habit: 'Before you move, ask: can they now give a dangerous check to my king?' },
  missed_capture: { title: 'Not taking free pieces', short: 'Missed free pieces', habit: 'On every turn, look at their pieces first: is one of them not protected?' },
  missed_tactic: { title: 'Missing your own tactics', short: 'Missed tactics', habit: 'On every turn, look at your checks first, then your captures, then your attacks.', what: 'A tactic is a short series of moves that wins a piece.' },
  missed_mate:  { title: 'Missing checkmate', short: 'Missed checkmate', habit: 'When their king has little protection, look at every check first.' },
  wrong_capture: { title: 'Choosing the wrong capture', short: 'Wrong captures', habit: 'When you can take in more than one way, compare them all. Which one wins the most?' },
  lost_pawn:    { title: 'Losing pawns', short: 'Lost pawns', habit: 'Before you move, look at your pawns too: can they take one for free?' },
  king_exposed: { title: 'Leaving your king unsafe', short: 'Unsafe king', habit: 'Before you move, count the checks your opponent will have. Make your king safe first.' },
  passed_pawn:  { title: 'Losing the pawn race', short: 'Pawn races', habit: 'When a pawn is close to the last row, count the moves. Can it be stopped? Whose pawn becomes a queen first?', what: 'A pawn race: both sides try to move a pawn to the last row first, to make a new queen.' },
  opening:      { title: 'Breaking opening rules', short: 'Opening rules', habit: 'At the start: bring out a new piece on each move, do not use your queen early, and castle.' },
  endgame:      { title: 'Playing endgames too slowly', short: 'Slow endgames', habit: 'When few pieces are left, use your king and push your passed pawns.', what: 'The endgame is the last part of the game, when few pieces are left. A passed pawn has no enemy pawn that can stop it.' },
  their_plan:   { title: 'Not stopping your opponent’s plan', short: 'Their plan', habit: 'Before you choose a move, ask: what would they play if I did nothing? Can I stop it?', what: 'A move that stops the other player’s plan before it starts is called prophylaxis in chess books.' },
  initiative:   { title: 'Playing slowly when you could attack', short: 'Slow moves', habit: 'Look for a safe move that attacks something. Then they must answer you.', what: 'The player who makes the threats has the initiative. The other player can only answer.' },
  passive:      { title: 'Leaving your pieces on bad squares', short: 'Sleeping pieces', habit: 'When there is nothing to attack, find your worst piece and give it a better square.', what: 'Chess books call a piece that does very little a passive piece. An active piece can reach many squares.' },
  pawn_break:   { title: 'Missing the right pawn move', short: 'Pawn breaks', habit: 'When your pieces have no good squares, ask: which pawn move opens a line for them?', what: 'A pawn break is a pawn move that attacks an enemy pawn, to open lines for your pieces.' },
  pawn_weak:    { title: 'Pawn moves that make you weaker', short: 'Weak pawn moves', habit: 'A pawn can not go back. Before you push it, ask: which squares does it stop protecting?', what: 'A square that your pawns can not protect any more is called a weak square, or a hole.' },
  trade:        { title: 'Equal trades at the wrong moment', short: 'Trade timing', habit: 'Before an equal trade, ask: which piece is better, mine or theirs? Keep your good pieces.', what: 'In an equal trade both players lose the same number of points. It can still help one side more.' },
  bad_square:   { title: 'Moving a good piece to a worse square', short: 'Worse squares', habit: 'Before you move a piece, ask: what does it do now, and will it do more on the new square?' },
  drift:        { title: 'Other mistakes', short: 'Other', habit: 'These moves cost you, but the app found no clear reason. The app never chooses them for your training.', noFocus: true },
};

// Version 1 filed anything it couldn't name under these. Re-sort them with the current rules.
const CATCH_ALL = ['endgame', 'opening', 'drift'];
export function resort(e) {
  const wrong = e.pattern === 'missed_capture' && e.best?.pv[0]?.slice(2, 4) === e.uci?.slice(2, 4);      // they did take it, with the wrong piece
  if (!wrong && (!CATCH_ALL.includes(e.pattern) || e.quiet)) return e;
  const { pattern, promo, why, side, square, piece, ...rest } = e;
  return { ...rest, ...classify(e.fen, e.uci, e.best, e.reply) };
}

// Score objects are { cp } or { mate }, from the side to move's point of view.
export function winPct(s) {
  if (s.mate !== undefined) return s.mate > 0 ? 100 : 0;
  const cp = Math.max(-1500, Math.min(1500, s.cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

// Two comments in a row ("White offers draw" next to the clock) are legal, but the reader stops there.
export const cleanPgn = p => p.replace(/\}\s*\{/g, ' ');
export const uciOf = m => m.from + m.to + (m.promotion || '');
export const other = c => (c === 'w' ? 'b' : 'w');
export function play(ch, uci) {
  return ch.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
}

// Net material the side to move wins by starting a capture sequence on sq.
export function seeSquare(ch, sq) {
  const target = ch.get(sq);
  if (!target || !ch.attackers(sq, ch.turn()).length) return 0;
  const caps = ch.moves({ verbose: true }).filter(m => m.to === sq && m.captured);
  if (!caps.length) return 0;
  caps.sort((a, b) => VAL[a.piece] - VAL[b.piece] || (b.promotion === 'q') - (a.promotion === 'q'));
  return Math.max(0, gainOf(ch, uciOf(caps[0])));
}
// Net material won by one specific capture, allowing for recaptures.
export function gainOf(ch, uci) {
  const m = play(ch, uci);
  const won = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0);
  const g = won - seeSquare(ch, m.to);
  ch.undo();
  return g;
}

// Same position with the other side to move (null if that would be illegal).
export function flipTurn(fen) {
  const ch = new Chess(fen);
  if (ch.inCheck()) return null;
  const p = fen.split(' ');
  p[1] = other(p[1]); p[3] = '-';
  try { return new Chess(p.join(' ')).fen(); } catch { return null; }
}

// Material change for the side to move after following an engine line.
export function walkLine(fen, pv, max = 7) {
  const ch = new Chess(fen), me = ch.turn();
  let bal = 0, promo = false, last = null;
  for (let i = 0; i < pv.length; i++) {
    let m; try { m = play(ch, pv[i]); } catch { break; }
    const gain = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0);
    if (i >= max && !m.captured) break;       // finish a capture sequence, then stop
    bal += m.color === me ? gain : -gain;
    if (m.promotion && m.color === me) promo = true;
    last = m;
  }
  // The line can stop in the middle of a trade: count the recapture too.
  if (last?.captured) { const g = seeSquare(ch, last.to); bal += last.color === me ? -g : g; }
  return { bal, promo };
}

export function isEndgame(ch) {
  const pts = { w: 0, b: 0 };
  for (const row of ch.board()) for (const s of row) if (s && s.type !== 'p' && s.type !== 'k') pts[s.color] += VAL[s.type];
  return pts.w <= 13 && pts.b <= 13;
}

// best:  { score, pv } for the position before the move
// reply: { score, pv } for the position after it (opponent to move)
export function classify(fen, uci, best, reply) {
  const before = new Chess(fen), after = new Chess(fen);
  const m = play(after, uci);
  const won = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0);
  const r = reply.pv[0], b = best.pv[0];
  const info = { pattern: 'drift' };

  if (after.isCheckmate()) return info;
  if (reply.score.mate > 0 && reply.score.mate <= 4 && !(best.score.mate < 0)) return { pattern: 'allowed_mate', mate: reply.score.mate };
  if (best.score.mate > 0 && best.score.mate <= 3) return { pattern: 'missed_mate', mate: best.score.mate };

  if (r) {
    const line = walkLine(after.fen(), reply.pv);
    const target = after.get(r.slice(2, 4));
    const g = target ? gainOf(after, r) : 0;
    if (target && g - won >= 2 && line.bal - won >= 1) {
      const sq = r.slice(2, 4), base = { square: sq, piece: target.type, lost: g - won };
      if (sq === m.to) return { pattern: won ? 'bad_trade' : 'hung_piece', ...base };
      const flip = flipTurn(fen);
      const already = flip && seeSquare(new Chess(flip), sq) >= 2;
      return { pattern: already ? 'ignored_threat' : 'left_undefended', ...base };
    }
    if (line.bal - won >= 2) {
      if (line.promo && isEndgame(before)) return { pattern: 'passed_pawn', side: 'them' };
      return { pattern: 'walked_into_tactic', lost: line.bal - won };
    }
  }
  if (b) {
    const t = before.get(b.slice(2, 4));
    const g = t ? gainOf(before, b) : 0;
    if (t && g >= 2 && !(won && m.to === b.slice(2, 4))) return { pattern: 'missed_capture', square: b.slice(2, 4), piece: t.type, gain: g };
    const line = walkLine(fen, best.pv);
    if (line.bal - won >= 2 && !(line.promo && isEndgame(before))) return { pattern: 'missed_tactic', gain: line.bal };
  }
  return finer(before, after, m, won, best, reply) || info;
}

// Smaller mistakes. Each needs its own evidence; with none, the move stays unsorted.
function finer(before, after, m, won, best, reply) {
  const fen = before.fen(), aFen = after.fen(), me = before.turn(), end = isEndgame(before);
  const theirs = walkLine(aFen, reply.pv), mine = best.pv.length ? walkLine(fen, best.pv) : { bal: 0 };
  const bm = best.pv[0] && play(new Chess(fen), best.pv[0]);

  const r = reply.pv[0] && play(new Chess(aFen), reply.pv[0]);

  // Right idea, wrong piece.
  if (bm?.captured && m.captured && bm.to === m.to) return { pattern: 'wrong_capture', why: 'piece', square: m.to };
  // A pawn queens, or could have.
  if (end && theirs.promo && !mine.promo) return { pattern: 'passed_pawn', side: 'them' };
  if (end && mine.promo) return { pattern: 'passed_pawn', side: 'you' };

  if (end && r?.piece === 'p' && !r.captured && isPassed(after, r.to, other(me)) && (me === 'w' ? r.to[1] <= '4' : r.to[1] >= '6')) return { pattern: 'passed_pawn', side: 'runs' };

  // They get check after check.
  const c = new Chess(aFen); let checks = 0;
  reply.pv.slice(0, 5).forEach((u, i) => { try { const x = play(c, u); if (i % 2 === 0 && /[+#]/.test(x.san)) checks++; } catch { /* line ended */ } });
  if (checks >= 2) return { pattern: 'king_exposed', checks };

  // A pawn falls.
  if (r?.captured === 'p' && r.to !== m.to && theirs.bal - won >= 1) return { pattern: 'lost_pawn', square: r.to };

  // The best move was a different capture.
  if (bm?.captured) {
    if (mine.bal - won >= 1 || VAL[bm.captured] >= 3) return { pattern: 'wrong_capture', why: 'missed', square: bm.to, piece: bm.captured };
  }

  const move = Number(fen.split(' ')[5]);
  if (move <= 15 && !end && m.piece === 'q' && m.captured === 'p') return { pattern: 'opening', why: 'grab' };
  if (theirs.bal - won >= 1 && reply.pv.length > 2) return { pattern: 'lost_pawn', why: 'later' };
  if (move <= 12 && !end) {
    if (r?.piece === 'p' && !r.promotion) {
      const c2 = new Chess(aFen); play(c2, reply.pv[0]);
      const hit = c2.board().flat().find(q => q && q.color === me && 'nbrq'.includes(q.type) && c2.attackers(q.square, other(me)).includes(r.to));
      if (hit) return { pattern: 'opening', why: 'chased', piece: hit.type };
    }
    const home = me === 'w' ? '1' : '8', minors = ['b', 'c', 'f', 'g'].filter(f => { const p = before.get(f + home); return p && p.color === me && 'nb'.includes(p.type); }).length;
    if (m.piece === 'q' && !m.captured && minors >= 2) return { pattern: 'opening', why: 'queen' };
    if (m.piece === 'k' && !/O-O/.test(m.san) && /[kq]/i.test(fen.split(' ')[2].replace(me === 'w' ? /[a-z]/g : /[A-Z]/g, '')) && !before.inCheck()) return { pattern: 'opening', why: 'king' };
    if (bm && /O-O/.test(bm.san)) return { pattern: 'opening', why: 'castle' };
    if ('nbr'.includes(m.piece) && !m.captured && m.from[1] !== home && minors >= 2 && !before.isAttacked(m.from, other(me))) return { pattern: 'opening', why: 'twice' };
    if (m.piece === 'p' && 'abgh'.includes(m.from[0]) && !m.captured && minors >= 2 && bm && 'nbd'.includes(bm.piece)) return { pattern: 'opening', why: 'edge' };
  }
  if (end && bm) {
    if (bm.piece === 'k' && m.piece !== 'k') return { pattern: 'endgame', why: 'king' };
    if (bm.piece === 'p' && isPassed(before, bm.from, me)) return { pattern: 'endgame', why: 'push' };
  }
  return null;
}
export function isPassed(ch, sq, me) {
  const f = sq.charCodeAt(0), r = Number(sq[1]), up = me === 'w' ? 1 : -1;
  for (let q = r + up; q >= 1 && q <= 8; q += up) for (const g of [f - 1, f, f + 1]) {
    if (g < 97 || g > 104) continue; const p = ch.get(String.fromCharCode(g) + q);
    if (p?.type === 'p' && p.color !== me) return false;
  }
  return true;
}

// Your pieces the opponent could win right now by capturing (empty = nothing).
export function threatened(fen) {
  const f = flipTurn(fen); if (!f) return null;
  const ch = new Chess(f), out = [];
  for (const row of ch.board()) for (const s of row)
    if (s && s.color !== ch.turn() && s.type !== 'k' && s.type !== 'p' && seeSquare(ch, s.square) >= 2) out.push(s.square);
  return out;
}

const sanOf = (fen, uci) => { try { return play(new Chess(fen), uci).san; } catch { return uci; } };
export function sanLine(fen, pv, n = 5) {
  const ch = new Chess(fen), out = [];
  for (const u of pv.slice(0, n)) { try { out.push(play(ch, u).san); } catch { break; } }
  return out;
}
const pts = n => `${n} point${n === 1 ? '' : 's'}`;

// Plain-language explanation. Every statement comes from the rules or the engine line.
export function explain(ev) {
  const { fen, uci, pattern, best, reply } = ev;
  const after = new Chess(fen), m = play(after, uci), aFen = after.fen();
  const mine = NAME[m.piece], played = m.san;
  const r = reply.pv[0] && sanOf(aFen, reply.pv[0]);
  const rm = reply.pv[0] && play(new Chess(aFen), reply.pv[0]);
  const b = best.pv[0] && sanOf(fen, best.pv[0]);
  const lost = NAME[ev.piece];
  const better = b && b !== played ? ` ${b} was better.` : '';
  switch (pattern) {
    case 'hung_piece': return `${played} put your ${mine} on ${ev.square}. There, their ${NAME[rm.piece]} can win it with ${r}.${better}`;
    case 'bad_trade': return `You took a ${NAME[m.captured]} with ${played}, but then ${r} takes your ${mine}. In total, you lose ${pts(ev.lost)}.${better}`;
    case 'ignored_threat': return `Your ${lost} on ${ev.square} was already under attack, and ${played} did not save it. Now ${r} wins it.${better}`;
    case 'left_undefended': return `After ${played}, your ${lost} on ${ev.square} is not safe: ${r} wins it.${better}`;
    case 'walked_into_tactic': return `After ${played}, your opponent can win about ${pts(ev.lost)}: ${sanLine(aFen, reply.pv).join(' ')}.${better}`;
    case 'allowed_mate': return `After ${played}, ${ev.mate === 1 ? `${r} is checkmate` : `they can force checkmate in ${ev.mate} moves, starting with ${r}`}.${better}`;
    case 'missed_mate': return ev.mate === 1 ? `You could give checkmate in one move: ${b}.` : `You could force checkmate in ${ev.mate} moves, starting with ${b}.`;
    case 'missed_capture': return `You could win their ${lost} on ${ev.square}. ${b} takes it, and you gain ${pts(ev.gain)}.`;
    case 'missed_tactic': return `You could win material with ${b}: ${sanLine(fen, best.pv).join(' ')}.`;
    case 'passed_pawn': return ev.side === 'runs' ? `After ${played}, you can't stop ${r}. Their passed pawn gets closer to becoming a queen.${better}` : ev.side === 'them' ? `After ${played}, one of their pawns becomes a queen: ${sanLine(aFen, reply.pv, 8).join(' ')}.${better}` : `You could turn a pawn into a queen: ${sanLine(fen, best.pv, 8).join(' ')}.`;
    case 'king_exposed': return ev.why === 'step' ? `${played} moves your king to a worse square.${better}` : `After ${played}, your king is not safe. They can give many checks: ${sanLine(aFen, reply.pv).join(' ')}.${better}`;
    case 'lost_pawn': return ev.why === 'later' ? `${played} loses a pawn: ${sanLine(aFen, reply.pv).join(' ')}.${better}` : `After ${played}, they can take your pawn on ${ev.square} with ${r}.${better}`;
    case 'wrong_capture': return ev.why === 'piece' ? `It was right to take on ${ev.square}, but you used the wrong piece. ${b} was better.` : `There was a better capture: ${b} takes the ${NAME[ev.piece]} on ${ev.square}.`;
    case 'opening': return ({ grab: `${played} takes a pawn with your queen, but then your opponent gets a strong attack.`, chased: `After ${played}, they can play ${r}. It attacks your ${NAME[ev.piece]}, so you must move it again.`, queen: `${played} brings your queen out too early. Bring out your knights and bishops first.`, king: `After ${played}, you can't castle any more.`, castle: `This was a good time to castle and make your king safer.`, twice: `${played} moves the same ${mine} again, but other pieces have not moved yet.`, edge: `${played} does not help your pieces come out. Bring out a new piece first.` }[ev.why] || `${played} was not the best move here.`) + better;
    case 'endgame': return (ev.why === 'step' ? `${played} moves your king to a worse square.` : ev.why === 'king' ? `Your king should help here.` : `You should push your passed pawn here.`) + better;
    case 'their_plan': return `${played} does not stop your opponent's plan${r ? `: ${r}` : ''}.${better}`;
    case 'initiative': return `${played} is too slow. You had a strong active move.${better}`;
    case 'passive': return `${played} does not help your pieces. One of them needed a better square.${better}`;
    case 'pawn_break': return `${played} misses the right pawn move.${better}`;
    case 'pawn_weak': return `${played} makes your position weaker, and a pawn can't go back.${better}`;
    case 'trade': return (ev.why === 'missed' ? `This was a good moment for a trade.` : `${played} is an equal trade, but it helps your opponent more.`) + better;
    case 'bad_square': return `Your ${mine} was better on its old square.${better}`;
    default: return `${played} made your position worse, but the app found no single clear reason.${better}`;
  }
}

// Why a game is drawn, in plain words.
export function drawWhy(ch, me) {
  if (ch.isStalemate()) return `Stalemate: ${ch.turn() === me ? 'you have' : 'your opponent has'} no legal move, but the king is not in check. That is a draw.`;
  if (ch.isInsufficientMaterial()) return 'Nobody has enough pieces left to give checkmate.';
  if (ch.isThreefoldRepetition()) return 'The same position came three times (repetition).';
  return '50 moves without a capture or a pawn move (the 50-move rule).';
}
