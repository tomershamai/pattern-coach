// Pure chess logic: how costly a move was, and which pattern it belongs to.
import { Chess } from '../vendor/chess.js';

export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const COSTLY = 10; // win-chance points lost before a move counts as costly

export const PATTERNS = {
  hung_piece:   { title: 'Moving onto unsafe squares', short: 'Unsafe squares', habit: 'Before you let go of the piece, ask: what can capture it there?' },
  bad_trade:    { title: 'Losing trades', short: 'Losing trades', habit: 'Before you capture, count: what do I win, and what do they win back?' },
  ignored_threat: { title: "Missing your opponent's threat", short: 'Missed threats', habit: 'After every opponent move, ask: what does that move attack?' },
  left_undefended: { title: 'Leaving a piece undefended', short: 'Undefended pieces', habit: 'Before you move, ask: what was this piece protecting?' },
  walked_into_tactic: { title: 'Walking into tactics', short: 'Walked into tactics', habit: 'Before you move, look at every check and capture your opponent will have.' },
  allowed_mate: { title: 'Walking into checkmate', short: 'Allowed mate', habit: 'Before you move, ask: does this give them a dangerous check on my king?' },
  missed_capture: { title: 'Missing free pieces', short: 'Missed free pieces', habit: 'On every turn, scan their pieces first: is anything undefended?' },
  missed_tactic: { title: 'Missing your own tactics', short: 'Missed tactics', habit: 'On every turn, check your forcing moves first: checks, captures, threats.' },
  missed_mate:  { title: 'Missing checkmate', short: 'Missed mate', habit: 'When their king is exposed, look at every check before anything else.' },
  endgame:      { title: 'Endgame slips', short: 'Endgame slips', habit: 'In endgames, bring your king forward and count the pawn races.' },
  opening:      { title: 'Opening slips', short: 'Opening slips', habit: 'Early on: develop a new piece, fight for the centre, castle.' },
  drift:        { title: 'Quiet mistakes', short: 'Quiet mistakes', habit: 'No single cause. These usually fade as the other patterns improve.', noFocus: true },
};

// Score objects are { cp } or { mate }, from the side to move's point of view.
export function winPct(s) {
  if (s.mate !== undefined) return s.mate > 0 ? 100 : 0;
  const cp = Math.max(-1500, Math.min(1500, s.cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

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
  let bal = 0, promo = false;
  for (let i = 0; i < pv.length; i++) {
    let m; try { m = play(ch, pv[i]); } catch { break; }
    const gain = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0);
    if (i >= max && !m.captured) break;       // finish a capture sequence, then stop
    bal += m.color === me ? gain : -gain;
    if (m.promotion && m.color === me) promo = true;
  }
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
      if (line.promo && isEndgame(before)) return { pattern: 'endgame', promo: true };
      return { pattern: 'walked_into_tactic', lost: line.bal - won };
    }
  }
  if (b) {
    const t = before.get(b.slice(2, 4));
    const g = t ? gainOf(before, b) : 0;
    if (t && g >= 2) return { pattern: 'missed_capture', square: b.slice(2, 4), piece: t.type, gain: g };
    const line = walkLine(fen, best.pv);
    if (line.bal - won >= 2 && !(line.promo && isEndgame(before))) return { pattern: 'missed_tactic', gain: line.bal };
  }
  if (isEndgame(before)) return { pattern: 'endgame' };
  if (Number(fen.split(' ')[5]) <= 10) return { pattern: 'opening' };
  return info;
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
    case 'hung_piece': return `${played} put your ${mine} on ${ev.square}, where their ${NAME[rm.piece]} can win it with ${r}.${better}`;
    case 'bad_trade': return `${played} won a ${NAME[m.captured]}, but ${r} takes your ${mine} back. You come out ${pts(ev.lost)} behind.${better}`;
    case 'ignored_threat': return `Your ${lost} on ${ev.square} was already under attack, and ${played} didn't deal with it. ${r} wins it.${better}`;
    case 'left_undefended': return `After ${played}, your ${lost} on ${ev.square} can be taken: ${r} wins it.${better}`;
    case 'walked_into_tactic': return `${played} allows ${r}, which wins about ${pts(ev.lost)} of material by force: ${sanLine(aFen, reply.pv).join(' ')}.${better}`;
    case 'allowed_mate': return `${played} lets them force checkmate${ev.mate === 1 ? ` straight away with ${r}` : ` in ${ev.mate}, starting with ${r}`}.${better}`;
    case 'missed_mate': return ev.mate === 1 ? `You had checkmate in one: ${b}.` : `You had a forced checkmate in ${ev.mate}, starting with ${b}.`;
    case 'missed_capture': return `Their ${lost} on ${ev.square} could be won. ${b} takes it and comes out ${pts(ev.gain)} ahead.`;
    case 'missed_tactic': return `${b} started a sequence that wins material: ${sanLine(fen, best.pv).join(' ')}.`;
    case 'endgame': return ev.promo ? `${played} lets one of their pawns become a queen.${better}` : `${played} made this endgame harder.${better}`;
    default: return `${played} gave away part of your position without losing a piece at once.${better}`;
  }
}
