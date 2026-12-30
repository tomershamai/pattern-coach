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
  { id: 'scotch', color: 'w', name: 'Scotch Game', when: 'After e4 e5, open the centre at once', match: 'e4 e5 Nf3 Nc6 d4', idea: 'Open the centre before they are ready.', lines: [
    { name: 'Main line', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3', why: ['Take the centre', 'Attack the e5 pawn', 'Open the centre', 'Knight in the centre', 'Guard e4', 'Swap, and break the pressure', 'Guard e4, ready to castle'] },
    { name: 'They play Bc5', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4', why: ['Take the centre', 'Attack the e5 pawn', 'Open the centre', 'Knight in the centre', 'Guard the knight', 'Guard it again', 'Aim at f7'] },
    { name: 'They swap knights', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nxd4 Qxd4 d6 Nc3 Nf6 Bc4 Be7 O-O', why: ['Take the centre', 'Attack the e5 pawn', 'Open the centre', 'Knight in the centre', 'Queen is safe here', 'Develop, guard e4', 'Aim at f7', 'King safe'] },
  ] },
  { id: 'qg', color: 'w', name: "Queen's Gambit", when: 'You open d4 and offer the c-pawn', match: 'd4 d5 c4', idea: 'Trade a side pawn for the centre.', lines: [
    { name: 'They decline with e6', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Bd3', why: ['Take the centre', 'Attack d5 from the side', 'Press on d5', 'Pin the knight', 'Free the bishop', 'Develop', 'Aim at their king'] },
    { name: 'They take the pawn', moves: 'd4 d5 c4 dxc4 e3 Nf6 Bxc4 e6 Nf3 c5 O-O', why: ['Take the centre', 'Attack d5 from the side', 'Get the pawn back', 'And here it is', 'Develop', 'King safe'] },
    { name: 'They hold with c6', moves: 'd4 d5 c4 c6 Nf3 Nf6 e3 Bf5 Nc3 e6 Nh4 Bg6 Nxg6', why: ['Take the centre', 'Attack d5 from the side', 'Develop', 'Guard c4', 'Press on d5', 'Hunt the bishop', 'Win the bishop pair'] },
  ] },
  { id: 'london', color: 'w', name: 'London System', when: 'You open d4 with an early Bf4', match: ['d4 d5 Bf4', 'd4 Nf6 Bf4', 'd4 d5 Nf3 Nf6 Bf4', 'd4 Nf6 Nf3 d5 Bf4'], idea: 'The same solid setup almost every game.', lines: [
    { name: 'Main setup', moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O Bd3', why: ['Take the centre', 'Bishop out first', 'Support d4', 'Hold the centre', 'Develop', 'Develop, eye e5', 'Keep the bishop', 'Aim at their king'] },
    { name: 'They hit b2', moves: 'd4 d5 Bf4 c5 e3 Nc6 c3 Nf6 Nf3 Qb6 Qb3', why: ['Take the centre', 'Bishop out first', 'Support d4', 'Hold the centre', 'Develop', 'Offer a queen trade'] },
    { name: 'They play g6', moves: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 Nbd7 O-O', why: ['Take the centre', 'Bishop out first', 'Support d4', 'Develop', 'Make room to castle', 'A home for the bishop', 'King safe'] },
  ] },
  { id: 'ruy', color: 'w', name: 'Ruy Lopez', when: 'After e4 e5, bishop to b5', match: 'e4 e5 Nf3 Nc6 Bb5', idea: 'Press on the knight that guards e5.', lines: [
    { name: 'Main line', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3', why: ['Take the centre', 'Attack the e5 pawn', 'Press on its guard', 'Keep the pressure', 'King safe', 'Guard e4', 'Still aiming at f7', 'Get ready for d4'] },
    { name: 'They take on e4', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+', why: ['Take the centre', 'Attack the e5 pawn', 'Press on its guard', 'e4 is not lost', 'Open the centre', 'Swap first', 'Win the pawn back', 'Their king loses castling'] },
    { name: 'They play d6', moves: 'e4 e5 Nf3 Nc6 Bb5 d6 d4 Bd7 Nc3 Nf6 O-O Be7 Re1', why: ['Take the centre', 'Attack the e5 pawn', 'Press on its guard', 'Pin, then open up', 'Guard e4', 'King safe', 'Guard e4 again'] },
  ] },
  { id: 'vienna', color: 'w', name: 'Vienna Game', when: 'After e4 e5, knight to c3 first', match: 'e4 e5 Nc3', idea: 'Guard e4 first, then strike with f4.', lines: [
    { name: 'They play Nf6', moves: 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4', why: ['Take the centre', 'Guard e4', 'Strike at e5', 'Take the centre pawn', 'Develop', 'Big centre'] },
    { name: 'They grab f4', moves: 'e4 e5 Nc3 Nf6 f4 exf4 e5 Ng8 Nf3 d6 d4', why: ['Take the centre', 'Guard e4', 'Strike at e5', 'Kick the knight home', 'Develop', 'Big centre'] },
    { name: 'They play Nc6', moves: 'e4 e5 Nc3 Nc6 Bc4 Nf6 d3 Bc5 Nf3 d6 O-O', why: ['Take the centre', 'Guard e4', 'Aim at f7', 'Hold e4', 'Develop', 'King safe'] },
  ] },
  { id: 'caro', color: 'b', name: 'Caro-Kann', when: 'They open e4, you answer c6', match: 'e4 c6', idea: 'Solid centre, and your bishop gets out.', lines: [
    { name: 'They play Nc3', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7', why: ['Prepare d5', 'Strike the centre', 'Take it', 'Bishop out, hit the knight', 'Step back', 'Save the bishop', 'Stop Ne5'] },
    { name: 'They push e5', moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7 O-O Ne7', why: ['Prepare d5', 'Strike the centre', 'Bishop out before e6', 'Close the door', 'Develop', 'Develop'] },
    { name: 'They trade on d5', moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4', why: ['Prepare d5', 'Strike the centre', 'Take back', 'Hit d4', 'Develop', 'Bishop out'] },
  ] },
  { id: 'french', color: 'b', name: 'French Defence', when: 'They open e4, you answer e6', match: 'e4 e6', idea: 'Let them build a centre, then hit d4.', lines: [
    { name: 'They push e5', moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Be2 cxd4 cxd4 Nge7', why: ['Prepare d5', 'Strike the centre', 'Hit d4', 'Hit d4 again', 'And again', 'Open the line', 'Knight heads for f5'] },
    { name: 'They trade on d5', moves: 'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O', why: ['Prepare d5', 'Strike the centre', 'Bishop is free now', 'Develop', 'Aim at their king', 'King safe'] },
    { name: 'They play Nc3', moves: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7', why: ['Prepare d5', 'Strike the centre', 'Hit e4', 'Break the pin', 'Step back, hit e5 later', 'Take back'] },
  ] },
  { id: 'sicilian', color: 'b', name: 'Sicilian Defence', when: 'They open e4, you answer c5', match: 'e4 c5', idea: 'Trade a side pawn for a centre pawn.', lines: [
    { name: 'Main line', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7', why: ['Fight for d4', 'Guard e5', 'Side pawn for centre pawn', 'Hit e4', 'Keep pieces off b5', 'Take the centre', 'Make room to castle'] },
    { name: 'They play an early Bc4', moves: 'e4 c5 Bc4 e6 Nf3 d5 exd5 exd5 Bb5+ Nc6 O-O Bd6', why: ['Fight for d4', 'Block the bishop', 'Kick it, take the centre', 'Take back', 'Block and develop', 'Aim at their king'] },
    { name: 'They play c3', moves: 'e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 e6 Be2 Nc6', why: ['Fight for d4', 'Strike at once', 'No knight can chase you', 'Develop', 'Solid', 'Press on d4'] },
  ] },
  { id: 'kid', color: 'b', name: "King's Indian", when: 'They open d4, you answer Nf6 and g6', match: ['d4 Nf6 c4 g6', 'd4 Nf6 Nf3 g6', 'd4 Nf6 Bf4 g6', 'd4 g6'], idea: 'Castle fast, then hit the centre.', lines: [
    { name: 'They build a big centre', moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6', why: ['Stop e4 for now', 'Room for the bishop', 'Aim down the long line', 'Stop e5', 'King safe', 'Now hit the centre', 'Press on d4'] },
    { name: 'They play Bf4', moves: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 Nbd7', why: ['Stop e4 for now', 'Room for the bishop', 'Aim down the long line', 'King safe', 'Take the bishop\'s square', 'Get ready for e5'] },
    { name: 'They play g3', moves: 'd4 Nf6 c4 g6 Nf3 Bg7 g3 O-O Bg2 d6 O-O Nbd7 Nc3 e5', why: ['Stop e4 for now', 'Room for the bishop', 'Aim down the long line', 'King safe', 'Stop e5', 'Prepare e5', 'Now hit the centre'] },
  ] },
];
// Results below a 1000 rating: points scored minus the average for that side in the same data.
// l = LWSED (3.06M Lichess blitz/rapid games, Sept 2026), c = Chessigma (Chess.com blitz/rapid, Oct 2025 to Oct 2026).
// Vienna: no average available, but Chessbook puts it level with the Italian. King's Indian: only 1,561 games.
export const EDGE = { scotch: 6, qg: 2.9, london: 2.1, italian: 1.7, ruy: 1.6, vienna: 1.7, caro: 3.9, french: 2.1, sicilian: 1.8, kid: 2, e5: -0.7, d4: -0.3 };
const ROUGH = new Set(['vienna', 'kid']);
export const strength = id => EDGE[id] === undefined ? null : { bars: EDGE[id] >= 2.5 ? 3 : EDGE[id] >= 1 ? 2 : 1, text: ROUGH.has(id) ? 'Above average, on less data' : EDGE[id] >= 1 ? `Scores ${Math.round(EDGE[id])}% above average` : 'Scores about average' };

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

// The first moves of a game. Reading a whole game is slow on a phone, so only the opening is read, and only once.
const heads = new WeakMap();
export function head(g) {
  if (heads.has(g)) return heads.get(g);
  const sans = (g.pgn.split(/\r?\n\r?\n/).slice(1).join(' ') || g.pgn).replace(/\{[^}]*\}|\([^)]*\)|\$\d+/g, ' ').replace(/\d+\.+/g, ' ').trim().split(/\s+/).filter(x => x && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x)).slice(0, 24).map(x => x.replace(/[!?]+$/, ''));
  const o = { sans, get moves() { const c = new Chess(), out = []; for (const s of sans) { try { out.push(c.move(s)); } catch { break; } } Object.defineProperty(o, 'moves', { value: out }); return out; } };
  heads.set(g, o); return o;
}

// How the player's own games went in each course, and where they usually left it.
export function record(course, games) {
  const starts = [course.match].flat(); let n = 0, won = 0, known = null; const left = {};
  for (const g of games) {
    if (g.color !== course.color) continue;
    const H = head(g), mv = H.sans;
    if (!starts.some(s => mv.slice(0, s.split(' ').length).join(' ') === s)) continue;
    n++; if (g.result === 'win') won++;
    if (!known) { known = new Map(); course.lines.forEach((_, i) => steps(course, i).forEach(s => known.set(s.fen.split(' ').slice(0, 4).join(' '), [...(known.get(s.fen.split(' ').slice(0, 4).join(' ')) || []), s])));
    }
    for (const m of H.moves.slice(0, 14)) { const k = known.get(m.before.split(' ').slice(0, 4).join(' ')); if (!k) break; if (m.color === course.color && !k.some(s => s.uci === uciOf(m))) { const key = m.san + ' instead of ' + k.find(s => s.mine)?.san; (left[key] ||= { n: 0, move: Number(m.before.split(' ')[5]) }).n++; break; } }
  }
  return { n, won, left: Object.entries(left).map(([what, x]) => ({ what, ...x })).sort((a, b) => b.n - a.n) };
}
export const mastery = (store, course) => course.lines.filter((_, i) => (store?.[lineId(course, i)]?.ok || 0) >= 2).length;
