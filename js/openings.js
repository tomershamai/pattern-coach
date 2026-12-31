// Opening courses. Moves are standard theory, checked with Stockfish (tools/check-openings.mjs).
// Each line: moves, then a short reason for each of YOUR moves.
import { Chess } from '../vendor/chess.js';
import { uciOf } from './core.js';

export const COURSES = [
  { id: 'italian', color: 'w', name: 'Italian Game', when: 'You play e4, they play e5', match: 'e4 e5', idea: 'Bring out your pieces fast, point your bishop at f7, and castle.', lines: [
    { name: 'Main moves', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1', why: ['Put a pawn in the centre', 'Attack the e5 pawn', 'Point your bishop at f7', 'Prepare to play d4', 'Protect your e4 pawn', 'Castle to keep your king safe', 'Put your rook behind the e4 pawn'] },
    { name: 'They play Nf6 on move 3', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O Re1', why: ['Put a pawn in the centre', 'Attack the e5 pawn', 'Point your bishop at f7', 'Protect your e4 pawn first', 'Prepare to play d4', 'Castle to keep your king safe', 'Put your rook behind the e4 pawn'] },
    { name: 'They play h6', moves: 'e4 e5 Nf3 Nc6 Bc4 h6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 O-O', why: ['Put a pawn in the centre', 'Attack the e5 pawn', 'Point your bishop at f7', 'They lost time, so open the centre', 'Put your knight in the centre', 'Protect your e4 pawn', 'Castle to keep your king safe'] },
    { name: 'They play d6', moves: 'e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Be2 O-O O-O', why: ['Put a pawn in the centre', 'Attack the e5 pawn', 'Attack their centre with a pawn', 'Put your knight in the centre', 'Protect your e4 pawn', 'Move the bishop so you can castle', 'Castle to keep your king safe'] },
    { name: 'They play Nf6 on move 2', moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Be7 O-O', why: ['Put a pawn in the centre', 'Attack the e5 pawn', 'Take the pawn. Nothing protects it', 'Move your knight back to safety', 'Put a pawn in the centre', 'Attack their knight on e4', 'Castle to keep your king safe'] },
  ] },
  { id: 'scandi', color: 'w', name: 'Playing against d5', when: 'You play e4, they play d5', match: 'e4 d5', idea: 'Take the pawn. When their queen takes back, attack it.', lines: [
    { name: 'Their queen goes to a5', moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bc4 e6 Bd2', why: ['Put a pawn in the centre', 'Take the pawn', 'Attack the queen, so it must move again', 'Put a pawn in the centre', 'Bring out a knight and protect d4', 'Put your bishop on a long open line', 'Prepare a discovered attack on the queen'] },
    { name: 'Their queen goes back to d8', moves: 'e4 d5 exd5 Qxd5 Nc3 Qd8 d4 Nf6 Nf3 Bg4 h3 Bxf3 Qxf3', why: ['Put a pawn in the centre', 'Take the pawn', 'Attack the queen, so it must move again', 'Put a pawn in the centre', 'Bring out a knight and protect d4', 'Attack the bishop, so it must move or take', 'Take back with your queen. You still have both bishops'] },
    { name: 'Their queen gives check on e6', moves: 'e4 d5 exd5 Qxd5 Nc3 Qe6+ Be2 Nf6 Nf3 c6 O-O', why: ['Put a pawn in the centre', 'Take the pawn', 'Attack the queen, so it must move again', 'Block the check with your bishop', 'Bring out a knight', 'Castle. Next, put your rook on e1'] },
    { name: 'They take with the knight', moves: 'e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 Be2 Bg7 O-O', why: ['Put a pawn in the centre', 'Take the pawn', 'Put another pawn in the centre', 'Bring out a knight and protect d4', 'Move the bishop so you can castle', 'Castle to keep your king safe'] },
  ] },
  { id: 'e5', color: 'b', name: 'Playing e5 against e4', when: 'They play e4 first', match: 'e4 e5', idea: 'Put a pawn in the centre, bring out your pieces, and castle.', lines: [
    { name: 'They play Bc4', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', why: ['Put your own pawn in the centre', 'Protect your e5 pawn', 'Point your bishop at f2', 'Attack their e4 pawn', 'Protect e5 with a pawn', 'Castle to keep your king safe'] },
    { name: 'They bring out both knights', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6', why: ['Put your own pawn in the centre', 'Protect your e5 pawn', 'Attack their e4 pawn', 'Make the same move as them. It is safe here', 'Castle to keep your king safe', 'Protect e5 with a pawn'] },
    { name: 'They play d4 early', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3 d5', why: ['Put your own pawn in the centre', 'Protect your e5 pawn', 'Take the pawn now', 'Attack their e4 pawn', 'Pin the knight to the king', 'Take back with your b-pawn', 'Attack their centre with a pawn'] },
    { name: 'They play Bb5', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6', why: ['Put your own pawn in the centre', 'Protect your e5 pawn', 'Attack the bishop with a pawn', 'Attack their e4 pawn', 'Move the bishop so you can castle', 'Attack the bishop again', 'Protect e5 with a pawn'] },
  ] },
  { id: 'attack', color: 'b', name: 'Stopping early attacks', when: 'They bring out the bishop or queen early', match: ['e4 e5 Bc4', 'e4 e5 Qh5', 'e4 e5 Qf3'], idea: 'Protect f7 first, then attack their queen.', lines: [
    { name: 'Their queen goes to h5', moves: 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Ne2 Bg7 Nbc3 d6', why: ['Put your own pawn in the centre', 'Protect your e5 pawn first', 'Stop checkmate and attack the queen', 'Stop checkmate again with your knight', 'Put your bishop on a safe square', 'Protect e5 with a pawn'] },
    { name: 'Their bishop goes to c4', moves: 'e4 e5 Bc4 Nf6 d3 Nc6 Nf3 Bc5 O-O d6', why: ['Put your own pawn in the centre', 'Attack their e4 pawn. Do not play Nh6', 'Protect your e5 pawn', 'Point your bishop at f2', 'Protect e5 with a pawn'] },
    { name: 'Bishop and queen attack f7', moves: 'e4 e5 Bc4 Nf6 Qf3 Nc6 Ne2 Bc5 d3 d6', why: ['Put your own pawn in the centre', 'Attack e4. The knight also blocks the way to f7', 'Protect e5. Your knight can go to d4 later', 'Point your bishop at f2', 'Protect e5 with a pawn'] },
  ] },
  { id: 'd4', color: 'b', name: 'Playing d5 against d4', when: 'They play d4 first', match: 'd4', idea: 'Protect your d5 pawn, bring out your pieces, and castle.', lines: [
    { name: 'They play c4', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7', why: ['Put your own pawn in the centre', 'Protect your d5 pawn', 'Protect your d5 pawn again', 'Unpin your knight with your bishop', 'Castle to keep your king safe', 'Bring out your last knight'] },
    { name: 'They play Bf4', moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nf3 e6 Nbd2 Bd6', why: ['Put your own pawn in the centre', 'Bring out a knight and protect d5', 'Attack their centre with a pawn', 'Add another attacker on d4', 'Open the way for your bishop', 'Offer to trade bishops'] },
    { name: 'They play slow, safe moves', moves: 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6 O-O Bd6 Nbd2 O-O', why: ['Put your own pawn in the centre', 'Bring out a knight and protect d5', 'Open the way for your bishop', 'Attack their centre with a pawn', 'Add another attacker on d4', 'Point your bishop at their king', 'Castle to keep your king safe'] },
  ] },
  { id: 'scotch', color: 'w', name: 'Scotch Game', when: 'After e4 e5, you play d4 early', match: 'e4 e5 Nf3 Nc6 d4', idea: 'Attack the centre early, before they are ready.', lines: [
    { name: 'Main moves', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3', why: ['Put a pawn in the centre', 'Attack the e5 pawn', 'Attack their centre with a pawn', 'Put your knight in the centre', 'Protect your e4 pawn', 'Trade knights, so your d4 knight is not attacked', 'Protect e4 and prepare to castle'] },
    { name: 'They play Bc5', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4', why: ['Put a pawn in the centre', 'Attack the e5 pawn', 'Attack their centre with a pawn', 'Put your knight in the centre', 'Protect your knight', 'Protect your knight again', 'Point your bishop at f7'] },
    { name: 'They trade knights', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nxd4 Qxd4 d6 Nc3 Nf6 Bc4 Be7 O-O', why: ['Put a pawn in the centre', 'Attack the e5 pawn', 'Attack their centre with a pawn', 'Put your knight in the centre', 'Take back. Your queen is safe here', 'Bring out a knight and protect e4', 'Point your bishop at f7', 'Castle to keep your king safe'] },
  ] },
  { id: 'qg', color: 'w', name: "Queen's Gambit", when: 'You play d4, then offer the c-pawn', match: 'd4 d5 c4', idea: 'Trade your c-pawn for their centre pawn.', lines: [
    { name: 'They play e6', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Bd3', why: ['Put a pawn in the centre', 'Attack their d5 pawn with your c-pawn', 'Add another attacker on d5', 'Pin the knight to the queen', 'Open the way for your bishop', 'Bring out a knight', 'Point your bishop at their king'] },
    { name: 'They take the pawn', moves: 'd4 d5 c4 dxc4 e3 Nf6 Bxc4 e6 Nf3 c5 O-O', why: ['Put a pawn in the centre', 'Attack their d5 pawn with your c-pawn', 'Open the way for your bishop to take on c4', 'Take the pawn back', 'Bring out a knight', 'Castle to keep your king safe'] },
    { name: 'They play c6', moves: 'd4 d5 c4 c6 Nf3 Nf6 e3 Bf5 Nc3 e6 Nh4 Bg6 Nxg6', why: ['Put a pawn in the centre', 'Attack their d5 pawn with your c-pawn', 'Bring out a knight', 'Now your bishop protects the c4 pawn', 'Add another attacker on d5', 'Attack the bishop with your knight', 'Take the bishop. You still have both of yours'] },
  ] },
  { id: 'london', color: 'w', name: 'London System', when: 'You play d4, then Bf4 early', match: ['d4 d5 Bf4', 'd4 Nf6 Bf4', 'd4 d5 Nf3 Nf6 Bf4', 'd4 Nf6 Nf3 d5 Bf4'], idea: 'Put your pieces on the same squares in almost every game.', lines: [
    { name: 'Main moves', moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O Bd3', why: ['Put a pawn in the centre', 'Bring out your bishop early', 'Protect your d4 pawn', 'Protect your d4 pawn again', 'Bring out a knight', 'Bring out a knight that can go to e5', 'Move your bishop back to keep it', 'Point your bishop at their king'] },
    { name: 'They attack b2', moves: 'd4 d5 Bf4 c5 e3 Nc6 c3 Nf6 Nf3 Qb6 Qb3', why: ['Put a pawn in the centre', 'Bring out your bishop early', 'Protect your d4 pawn', 'Protect your d4 pawn again', 'Bring out a knight', 'Offer a queen trade'] },
    { name: 'They play g6', moves: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 Nbd7 O-O', why: ['Put a pawn in the centre', 'Bring out your bishop early', 'Protect your d4 pawn', 'Bring out a knight', 'Move the bishop so you can castle', 'Give your bishop a safe square on h2', 'Castle to keep your king safe'] },
  ] },
  { id: 'ruy', color: 'w', name: 'Ruy Lopez', when: 'After e4 e5, your bishop goes to b5', match: 'e4 e5 Nf3 Nc6 Bb5', idea: 'Attack the knight that protects e5.', lines: [
    { name: 'Main moves', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3', why: ['Put a pawn in the centre', 'Attack the e5 pawn', 'Attack the knight that protects e5', 'Move back, but still attack the knight', 'Castle to keep your king safe', 'Protect your e4 pawn', 'Your bishop now points at f7', 'Prepare to play d4'] },
    { name: 'They take on e4', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+', why: ['Put a pawn in the centre', 'Attack the e5 pawn', 'Attack the knight that protects e5', 'Castle. You can win the e4 pawn back later', 'Attack their centre with a pawn', 'Trade your bishop for the knight', 'Win the pawn back', 'Trade queens. Now their king cannot castle'] },
    { name: 'They play d6', moves: 'e4 e5 Nf3 Nc6 Bb5 d6 d4 Bd7 Nc3 Nf6 O-O Be7 Re1', why: ['Put a pawn in the centre', 'Attack the e5 pawn', 'Attack the knight that protects e5', 'Attack the centre while their knight is pinned', 'Protect your e4 pawn', 'Castle to keep your king safe', 'Protect your e4 pawn again'] },
  ] },
  { id: 'vienna', color: 'w', name: 'Vienna Game', when: 'After e4 e5, your knight goes to c3', match: 'e4 e5 Nc3', idea: 'Protect e4 first, then attack with f4.', lines: [
    { name: 'They play Nf6', moves: 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4', why: ['Put a pawn in the centre', 'Protect your e4 pawn', 'Attack their e5 pawn with your f-pawn', 'Take their centre pawn', 'Bring out a knight', 'Put another pawn in the centre'] },
    { name: 'They take on f4', moves: 'e4 e5 Nc3 Nf6 f4 exf4 e5 Ng8 Nf3 d6 d4', why: ['Put a pawn in the centre', 'Protect your e4 pawn', 'Attack their e5 pawn with your f-pawn', 'Attack the knight, so it must go back', 'Bring out a knight', 'Put another pawn in the centre'] },
    { name: 'They play Nc6', moves: 'e4 e5 Nc3 Nc6 Bc4 Nf6 d3 Bc5 Nf3 d6 O-O', why: ['Put a pawn in the centre', 'Protect your e4 pawn', 'Point your bishop at f7', 'Protect your e4 pawn', 'Bring out a knight', 'Castle to keep your king safe'] },
  ] },
  { id: 'caro', color: 'b', name: 'Caro-Kann', when: 'They play e4, you play c6', match: 'e4 c6', idea: 'Build a strong centre and bring out your bishop early.', lines: [
    { name: 'They play Nc3', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7', why: ['Prepare to play d5', 'Attack their centre with a pawn', 'Take the pawn', 'Bring out your bishop and attack the knight', 'Move your bishop back to safety', 'Give your bishop a safe square on h7', 'Stop their knight from going to e5'] },
    { name: 'They play e5', moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7 O-O Ne7', why: ['Prepare to play d5', 'Attack their centre with a pawn', 'Bring out your bishop before you play e6', 'Protect your d5 pawn', 'Bring out a knight', 'Bring out a knight'] },
    { name: 'They trade on d5', moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4', why: ['Prepare to play d5', 'Attack their centre with a pawn', 'Take the pawn back', 'Attack their d4 pawn', 'Bring out a knight', 'Bring out your bishop'] },
  ] },
  { id: 'french', color: 'b', name: 'French Defence', when: 'They play e4, you play e6', match: 'e4 e6', idea: 'Let them build a centre, then attack d4.', lines: [
    { name: 'They play e5', moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Be2 cxd4 cxd4 Nge7', why: ['Prepare to play d5', 'Attack their centre with a pawn', 'Attack their d4 pawn', 'Attack their d4 pawn again', 'Attack b2. Your queen also helps against d4', 'Trade pawns on d4', 'Your knight can go to f5 next'] },
    { name: 'They trade on d5', moves: 'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O', why: ['Prepare to play d5', 'Attack their centre with a pawn', 'Take back. Your bishop can come out now', 'Bring out a knight', 'Point your bishop at their king', 'Castle to keep your king safe'] },
    { name: 'They play Nc3', moves: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7', why: ['Prepare to play d5', 'Attack their centre with a pawn', 'Attack their e4 pawn', 'Unpin your knight with your bishop', 'Move your knight back. Attack e5 later', 'Take the bishop back'] },
  ] },
  { id: 'sicilian', color: 'b', name: 'Sicilian Defence', when: 'They play e4, you play c5', match: 'e4 c5', idea: 'Trade your c-pawn for their d-pawn.', lines: [
    { name: 'Main moves', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7', why: ['Use your c-pawn to control d4', 'Stop them from playing e5', 'Trade your side pawn for a centre pawn', 'Attack their e4 pawn', 'Stop their pieces from using b5', 'Put a pawn in the centre', 'Move the bishop so you can castle'] },
    { name: 'They play an early Bc4', moves: 'e4 c5 Bc4 e6 Nf3 d5 exd5 exd5 Bb5+ Nc6 O-O Bd6', why: ['Use your c-pawn to control d4', 'Block their bishop with a pawn', 'Attack the bishop with a pawn', 'Take the pawn back', 'Block the check with your knight', 'Point your bishop at their king'] },
    { name: 'They play c3', moves: 'e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 e6 Be2 Nc6', why: ['Use your c-pawn to control d4', 'Attack their centre now', 'Take back. Their knight cannot go to c3 to attack you', 'Bring out a knight', 'Open the way for your bishop', 'Add another attacker on d4'] },
  ] },
  { id: 'kid', color: 'b', name: "King's Indian", when: 'They play d4, you play Nf6 and g6', match: ['d4 Nf6 c4 g6', 'd4 Nf6 Nf3 g6', 'd4 Nf6 Bf4 g6', 'd4 g6'], idea: 'Castle early, then attack the centre.', lines: [
    { name: 'They put three pawns in the centre', moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6', why: ['Stop them from playing e4 now', 'Make a place for your bishop', 'Put your bishop on the long diagonal', 'Stop them from playing e5', 'Castle to keep your king safe', 'Now attack the centre', 'Add another attacker on d4'] },
    { name: 'They play Bf4', moves: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 Nbd7', why: ['Stop them from playing e4 now', 'Make a place for your bishop', 'Put your bishop on the long diagonal', 'Castle to keep your king safe', 'Block their bishop with a pawn', 'Prepare to play e5'] },
    { name: 'They play g3', moves: 'd4 Nf6 c4 g6 Nf3 Bg7 g3 O-O Bg2 d6 O-O Nbd7 Nc3 e5', why: ['Stop them from playing e4 now', 'Make a place for your bishop', 'Put your bishop on the long diagonal', 'Castle to keep your king safe', 'Stop them from playing e5', 'Prepare to play e5', 'Now attack the centre'] },
  ] },
];
// Results below a 1000 rating: points scored minus the average for that side in the same data.
// l = LWSED (3.06M Lichess blitz/rapid games, Sept 2026), c = Chessigma (Chess.com blitz/rapid, Oct 2025 to Oct 2026).
// Vienna: no average available, but Chessbook puts it level with the Italian. King's Indian: only 1,561 games.
export const EDGE = { scotch: 6, qg: 2.9, london: 2.1, italian: 1.7, ruy: 1.6, vienna: 1.7, caro: 3.9, french: 2.1, sicilian: 1.8, kid: 2, e5: -0.7, d4: -0.3 };
const ROUGH = new Set(['vienna', 'kid']);
export const strength = id => EDGE[id] === undefined ? null : { bars: EDGE[id] >= 2.5 ? 3 : EDGE[id] >= 1 ? 2 : 1, text: ROUGH.has(id) ? 'Better than average (from fewer games)' : EDGE[id] >= 1 ? `Results ${Math.round(EDGE[id])}% better than average` : 'About average results' };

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
