// Opening courses. Moves are standard theory, checked with Stockfish (tools/check-openings.mjs).
// Each line: moves, then a short reason for each of YOUR moves.
import { Chess } from '../vendor/chess.js';
import { uciOf } from './core.js';

export const COURSES = [
  { id: 'italian', color: 'w', name: 'Italian Game', when: 'You open e4, they answer e5', match: 'e4 e5', idea: 'Develop fast, aim at f7, castle.', lines: [
    { name: 'Main line', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1', why: ['Take the centre', 'Attack the e5 pawn', 'Aim at f7', 'Get ready for d4', 'Hold e4', 'King safe', 'Rook behind e4'] },
    { name: 'They play Nf6', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O Re1', why: ['Take the centre', 'Attack the e5 pawn', 'Aim at f7', 'Hold e4 first', 'Get ready for d4', 'King safe', 'Rook behind e4'] },
    { name: 'They waste time with h6', moves: 'e4 e5 Nf3 Nc6 Bc4 h6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 O-O', why: ['Take the centre', 'Attack the e5 pawn', 'Aim at f7', 'They are slow: open up', 'Knight in the centre', 'Guard e4', 'King safe'] },
    { name: 'They play d6', moves: 'e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Be2 O-O O-O', why: ['Take the centre', 'Attack the e5 pawn', 'Open the centre', 'Knight in the centre', 'Guard e4', 'Make room to castle', 'King safe'] },
    { name: 'They copy with Nf6', moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Be7 O-O', why: ['Take the centre', 'Attack the e5 pawn', 'Take the free pawn', 'Step back, keep the pawn', 'Take the centre', 'Challenge their knight', 'King safe'] },
  ] },
  { id: 'scandi', color: 'w', name: 'Beating 1...d5', when: 'You open e4, they answer d5', match: 'e4 d5', idea: 'Take, then chase the queen.', lines: [
    { name: 'Queen goes to a5', moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bc4 e6 Bd2', why: ['Take the centre', 'Just take it', 'Hit the queen, gain a move', 'Take the centre', 'Develop, guard d4', 'Bishop to a strong line', 'Threaten to uncover on the queen'] },
    { name: 'Queen goes home', moves: 'e4 d5 exd5 Qxd5 Nc3 Qd8 d4 Nf6 Nf3 Bg4 h3 Bxf3 Qxf3', why: ['Take the centre', 'Just take it', 'Hit the queen, gain a move', 'Take the centre', 'Develop, guard d4', 'Ask the bishop to decide', 'Queen out, with the bishop pair'] },
    { name: 'Queen checks on e6', moves: 'e4 d5 exd5 Qxd5 Nc3 Qe6+ Be2 Nf6 Nf3 c6 O-O', why: ['Take the centre', 'Just take it', 'Hit the queen, gain a move', 'Block and develop', 'Develop', 'King safe, rook to e1 next'] },
    { name: 'They take with the knight', moves: 'e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 Be2 Bg7 O-O', why: ['Take the centre', 'Just take it', 'Take the centre instead', 'Develop, guard d4', 'Make room to castle', 'King safe'] },
  ] },
  { id: 'e5', color: 'b', name: 'Answering e4 with e5', when: 'They open e4', match: 'e4 e5', idea: 'Match the centre, develop, castle.', lines: [
    { name: 'Against the Italian', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', why: ['Take your share', 'Guard e5', 'Aim at f2', 'Hit e4', 'Hold e5', 'King safe'] },
    { name: 'Against both knights', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6', why: ['Take your share', 'Guard e5', 'Hit e4', 'Copy them, it is fine', 'King safe', 'Hold e5'] },
    { name: 'Against an early d4', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3 d5', why: ['Take your share', 'Guard e5', 'Take it, do not wait', 'Hit e4', 'Pin the knight', 'Take back towards the centre', 'Strike the centre'] },
    { name: 'Against Bb5', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6', why: ['Take your share', 'Guard e5', 'Ask the bishop', 'Hit e4', 'Make room to castle', 'Chase the bishop', 'Hold e5'] },
  ] },
  { id: 'attack', color: 'b', name: 'Stopping quick attacks', when: 'They bring the bishop or queen out early', match: ['e4 e5 Bc4', 'e4 e5 Qh5', 'e4 e5 Qf3'], idea: 'Guard f7, then punish the early queen.', lines: [
    { name: 'Queen to h5', moves: 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Ne2 Bg7 Nbc3 d6', why: ['Take your share', 'Guard e5 first', 'Stop mate, hit the queen', 'Block f7 and develop', 'Bishop to a safe home', 'Hold e5'] },
    { name: 'Bishop to c4', moves: 'e4 e5 Bc4 Nf6 d3 Nc6 Nf3 Bc5 O-O d6', why: ['Take your share', 'Hit e4. Not Nh6!', 'Guard e5', 'Aim at f2', 'Hold e5'] },
    { name: 'Bishop and queen on f7', moves: 'e4 e5 Bc4 Nf6 Qf3 Nc6 Ne2 Bc5 d3 d6', why: ['Take your share', 'Hit e4 and block f7', 'Guard e5, eye d4', 'Aim at f2', 'Hold e5'] },
  ] },
  { id: 'd4', color: 'b', name: 'Answering d4 with d5', when: 'They open d4', match: 'd4', idea: 'Hold d5, develop, castle.', lines: [
    { name: 'They play c4', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7', why: ['Take your share', 'Guard d5', 'Guard d5 again', 'Break the pin', 'King safe', 'Bring the last knight'] },
    { name: 'They play Bf4', moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nf3 e6 Nbd2 Bd6', why: ['Take your share', 'Develop, guard d5', 'Strike the centre', 'Press on d4', 'Free the bishop', 'Challenge their best bishop'] },
    { name: 'They develop quietly', moves: 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6 O-O Bd6 Nbd2 O-O', why: ['Take your share', 'Develop, guard d5', 'Free the bishop', 'Strike the centre', 'Press on d4', 'Aim at their king', 'King safe'] },
  ] },
];
export const lineId = (c, i) => `${c.id}:${i}`;
const memo = new Map();
// Positions along a line: { fen, uci, san, mine, why }
export function steps(course, i) {
  const id = lineId(course, i); if (memo.has(id)) return memo.get(id);
  const c = new Chess(), l = course.lines[i]; let n = 0;
  const out = l.moves.split(' ').map(s => { const fen = c.fen(), mine = c.turn() === course.color, m = c.move(s); return { fen, uci: uciOf(m), san: m.san, mine, why: mine ? l.why[n++] : null, after: m.after }; });
  memo.set(id, out); return out;
}
// Another of the course's own moves in this position is also right.
export const alsoRight = (course, fen, uci) => course.lines.some((_, i) => steps(course, i).some(s => s.mine && s.uci === uci && s.fen.split(' ').slice(0, 4).join() === fen.split(' ').slice(0, 4).join()));

// How the player's own games went in each course, and where they usually left it.
export function record(course, games) {
  const starts = [course.match].flat(); let n = 0, won = 0; const left = {};
  for (const g of games) {
    if (g.color !== course.color) continue;
    const c = new Chess(); try { c.loadPgn(g.pgn); } catch { continue; } const mv = c.history();
    if (!starts.some(s => mv.slice(0, s.split(' ').length).join(' ') === s)) continue;
    n++; if (g.result === 'win') won++;
    const known = new Map(); course.lines.forEach((_, i) => steps(course, i).forEach(s => known.set(s.fen.split(' ').slice(0, 4).join(' '), [...(known.get(s.fen.split(' ').slice(0, 4).join(' ')) || []), s])));
    const v = c.history({ verbose: true });
    for (const m of v.slice(0, 14)) { const k = known.get(m.before.split(' ').slice(0, 4).join(' ')); if (!k) break; if (m.color === course.color && !k.some(s => s.uci === uciOf(m))) { const key = m.san + ' instead of ' + k.find(s => s.mine)?.san; (left[key] ||= { n: 0, move: Number(m.before.split(' ')[5]) }).n++; break; } }
  }
  return { n, won, left: Object.entries(left).map(([what, x]) => ({ what, ...x })).sort((a, b) => b.n - a.n) };
}
export const mastery = (store, course) => course.lines.filter((_, i) => (store?.[lineId(course, i)]?.ok || 0) >= 2).length;
