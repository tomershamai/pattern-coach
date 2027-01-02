import test from 'node:test'; import assert from 'node:assert/strict';
import { Chess } from '../vendor/chess.js';
import { classify, seeSquare, threatened, winPct, explain } from '../js/core.js';
import { advance, luck, progress, queue, RULES } from '../js/focus.js';
import { parseClock } from '../js/analyse.js';

test('win chance', () => { assert.equal(winPct({ cp: 0 }), 50); assert.equal(winPct({ mate: 2 }), 100); assert.equal(winPct({ mate: -0.5 }), 0); });
test('exchange maths', () => {
  assert.equal(seeSquare(new Chess('4k3/8/8/3r4/8/8/8/3RK3 w - - 0 1'), 'd5'), 5);
  assert.equal(seeSquare(new Chess('4k3/8/4p3/3n4/8/8/8/3RK3 w - - 0 1'), 'd5'), 0);   // defended knight, rook attacker
  assert.equal(seeSquare(new Chess('4k3/8/4p3/3n4/4P3/8/8/4K3 w - - 0 1'), 'd5'), 2);
});
test('hung piece', () => {
  const fen = '4k3/8/8/2p5/8/8/8/3QK3 w - - 0 1';
  const ev = { fen, uci: 'd1d4', best: { score: { cp: 800 }, pv: ['d1d5'] }, reply: { score: { cp: 0 }, pv: ['c5d4'] } };
  const c = classify(ev.fen, ev.uci, ev.best, ev.reply); assert.equal(c.pattern, 'hung_piece');
  assert.match(explain({ ...ev, ...c }), /queen on d4.*pawn can win it with cxd4/);
});
test('ignored threat and undefended piece are told apart', () => {
  const r = { score: { cp: 0 }, pv: ['d8d4'] }, b = { score: { cp: 300 }, pv: ['d4f3'] };
  assert.equal(classify('3rk3/8/8/8/3N4/8/P7/4K3 w - - 0 1', 'a2a3', b, r).pattern, 'ignored_threat');
  assert.equal(classify('3rk3/8/8/8/3N4/4K3/8/8 w - - 0 1', 'e3e2', b, r).pattern, 'left_undefended');
});
test('threat squares', () => {
  assert.deepEqual(threatened('3rk3/8/8/8/3N4/8/P7/4K3 w - - 0 1'), ['d4']);
  assert.deepEqual(threatened('3rk3/8/8/8/3N4/4K3/8/8 w - - 0 1'), []);
});
test('allowed mate', () => assert.equal(classify('6k1/5ppp/8/8/8/8/r4PPP/1R4K1 w - - 0 1', 'b1b7', { score: { cp: 0 }, pv: ['b1b8'] }, { score: { mate: 1 }, pv: ['a2a1'] }).pattern, 'allowed_mate'));
test('clock', () => assert.equal(parseClock('0:09:58.5'), 598.5));

const game = (t, pats) => ({ id: 'g' + t, endTime: t, analysis: { stats: {}, events: pats.map(p => ({ pattern: p, loss: 30 })) } });
const run = (from, n, f) => Array.from({ length: n }, (_, i) => game(from + i, f(i)));
const old = run(1, 30, i => ['hung_piece', ...(i % 2 ? ['missed_mate'] : [])]);
test('picks the costliest pattern', () => assert.equal(advance({}, old).state.focus.pattern, 'hung_piece'));
test('needs enough games', () => assert.equal(advance({}, old.slice(0, 5)).state.focus, null));
test('older games added later do not count as progress', () => {
  const s = advance({}, old).state; assert.equal(progress(s.focus, [...run(-40, 30, () => []), ...old]).games, 0);
});
test('moves on once cleared, and only then', () => {
  let s = advance({}, old).state;
  const few = [...old, ...run(31, 19, () => ['missed_mate'])]; assert.equal(advance(s, few).state.focus.pattern, 'hung_piece');
  const same = [...old, ...run(31, 25, () => ['hung_piece'])]; assert.equal(advance(s, same).state.focus.pattern, 'hung_piece');
  const good = [...old, ...run(31, 20, i => ['missed_mate', ...(i % 5 ? [] : ['hung_piece'])])];
  const r = advance(s, good); assert.deepEqual(r.news.map(n => n.type), ['cleared', 'focus']); assert.equal(r.state.focus.pattern, 'missed_mate');
  // and it returns if the habit comes back
  const back = [...good, ...run(60, 20, () => ['hung_piece'])];
  const b = advance(r.state, back); assert.ok(b.news.some(n => n.type === 'returned'));
});
test('quiet mistakes are never the focus', () => assert.equal(advance({}, run(1, 20, () => ['drift'])).state.focus, null));
test('luck', () => { assert.ok(luck(30, 30, 20, 20) > .4); assert.ok(luck(30, 30, 4, 20) < .01); });
import { fromLichess, grade, buildSession } from '../js/puzzles.js';
import { parsePgnFile } from '../js/importer.js';
test('Lichess puzzle format', () => {
  const r = fromLichess({ puzzles: [{ game: { pgn: 'e4 e5 Bc4 Nc6 Qh5 Nf6' }, puzzle: { id: 'x', initialPly: 5, solution: ['h5f7'], rating: 600 } }, { game: { pgn: 'e4' }, puzzle: { id: 'bad', initialPly: 0, solution: ['a1a8'] } }] }, 'missed_mate');
  assert.equal(r.length, 1); assert.equal(new Chess(r[0].fen).turn(), 'w'); assert.deepEqual(r[0].last, ['g8', 'f6']);
});
test('PGN upload', () => {
  const p = '[Event "Live Chess"]\n[Site "Chess.com"]\n[White "Me"]\n[Black "You"]\n[Result "0-1"]\n[UTCDate "2026.12.01"]\n[UTCTime "10:00:00"]\n[TimeControl "600"]\n[Link "https://www.chess.com/game/live/123"]\n\n1. e4 e5 0-1';
  const r = parsePgnFile(p + '\n\n' + p.replace('"Me"', '"Else"'), 'ME'); assert.equal(r.games.length, 1); assert.equal(r.skipped, 1);
  assert.equal(r.games[0].id, '123'); assert.equal(r.games[0].result, 'loss'); assert.equal(r.games[0].timeClass, 'rapid'); assert.ok(r.games[0].endTime > 1.79e9);
});
test('missed questions come back tomorrow, solved ones later', () => {
  const d = 86400e3; assert.equal(grade(null, 'a', false, 0).due, d); const a = grade(null, 'a', true, 0); assert.equal(a.due, 3 * d); assert.equal(grade(a, 'a', true, 0).due, 7 * d); assert.equal(grade(a, 'a', false, 0).due, d);
});

import { resort } from '../js/core.js';
import { rebase, ranking } from '../js/focus.js';
const ev = (fen, uci, best, reply, b = 100, r = 100) => { const x = { fen, uci, pattern: 'opening', best: { score: { cp: b }, pv: best }, reply: { score: { cp: r }, pv: reply } }; return resort(x); };
test('catch-alls are re-sorted by cause (real positions)', () => {
  assert.equal(ev('rnbqkbnr/pp1ppppp/8/2p4Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', 'g8h6', ['e7e6'], ['h5c5', 'b8c6', 'b1c3']).pattern, 'lost_pawn');
  const w = ev('rnb1kb1r/p1ppqppp/1p3n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R w KQkq - 2 5', 'g5f7', ['c4f7', 'e8d8', 'f7b3', 'd8e8', 'g5f7'], ['d7d5', 'c4d5', 'f6d5', 'f7h8']);
  assert.equal(w.pattern, 'wrong_capture'); assert.match(explain(w), /wrong piece/);
  assert.equal(ev('8/p1r4p/5PP1/1k4K1/8/8/8/8 b - - 0 42', 'a7a5', ['h7g6'], ['g6g7', 'c7c5']).pattern, 'passed_pawn');
  assert.equal(ev('r2k1b1r/pp4pp/2n1Qn2/1qp3N1/3p4/3P3P/PPPB1PP1/R3K2R b KQ - 2 14', 'b5b2', ['c5c4', 'e1g1'], ['e1g1', 'b2c2']).why, 'grab');
});
test('no evidence means unsorted, not opening or endgame', () => {
  assert.equal(ev('rn1qkb1r/p1p2ppp/1p1p1n2/4p1N1/2B1P1b1/2N5/PPPP1PPP/R1BQK2R w KQkq - 2 6', 'f2f3', ['c4f7', 'e8d7', 'f2f3', 'g4h5', 'd2d4', 'e5d4', 'c3e2', 'd8e7'], ['g4h5', 'd2d4', 'b8d7', 'h2h4', 'e5d4', 'd1d4']).pattern, 'drift');
  assert.equal(ev('2k5/pp3p1p/8/3rBK2/4P3/P4N2/P5PP/7n b - - 0 23', 'd5d7', ['d5a5'], ['e5d4']).pattern, 'drift');
});
test('one messy game cannot top the ranking', () => {
  const messy = [game(1, Array(10).fill('passed_pawn')), ...run(2, 12, i => i % 2 ? ['hung_piece'] : [])];
  assert.equal(ranking(messy)[0].pattern, 'hung_piece');
});
test('old focus on a catch-all is dropped, others keep their start', () => {
  assert.equal(rebase({ focus: { pattern: 'endgame', since: 5, baseline: {} } }, old).focus, null);
  const k = rebase({ focus: { pattern: 'hung_piece', since: 30, baseline: {} } }, old).focus; assert.equal(k.since, 30); assert.equal(k.baseline.inGames, 30);
});

import { lesson, lessonLine, lessonThreat } from '../js/ideas.js';
test('ideas: fork, opened line, pinned defender, mate (real positions)', () => {
  const L = (fen, uci, best, reply, pattern) => lesson({ fen, uci, pattern, best: { score: { cp: 0 }, pv: best }, reply: { score: { cp: 300 }, pv: reply } });
  const f = L('r7/ppk2R2/8/8/3Pp1b1/N1P1q3/PPKN4/8 b - - 3 35', 'c7b6', ['c7d8'], ['a3c4', 'b6a6', 'c4e3'], 'walked_into_tactic');
  assert.match(f.bad, /fork: the knight attacks your king on b6/) ; assert.equal(f.cue[0], 'Fork');
  const o = L('r2qk1r1/4bp1p/p2p3p/1P1Np3/3nP1b1/3B1N2/PP3PPP/R2Q1RK1 w q - 1 14', 'f3d4', ['d3e2'], ['g4d1', 'f1d1'], 'left_undefended');
  assert.match(o.bad, /When you moved the knight, you opened the line between their bishop on g4 and your queen on d1/);
  const p = L('4nb1r/ppk2Npp/2n5/2p5/3p4/3P3P/P1RBKPP1/7R b - - 0 19', 'c6b4', ['h8g8'], ['d2b4', 'c7b8'], 'hung_piece');
  assert.match(p.bad, /pawn on c5 is pinned, so it can't really protect/); assert.match(p.good, /rook was under attack on h8/);
  assert.match(lessonLine('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', ['d1d8']).good, /can't leave the last row/);
});
test('ideas: a plain recapture is not called winning a piece', () => {
  const l = lesson({ fen: 'rn1qkb1r/ppp2ppp/3p1nb1/4p3/2B1P1P1/2N2N1P/PPPP1P2/R1BQK2R w KQkq - 1 7', uci: 'f3g5', pattern: 'lost_pawn', best: { score: { cp: 66 }, pv: ['d2d3'] }, reply: { score: { cp: 166 }, pv: ['h7h6', 'g5f3', 'f6e4', 'c3e4', 'g6e4'] } });
  assert.ok(l.soft && !/wins|take/.test(l.bad));
});
test('ideas: en passant does not break the explanation', () => {
  assert.ok(lesson({ fen: '4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1', uci: 'e2e4', pattern: 'lost_pawn', best: { score: { cp: 0 }, pv: ['e1d2'] }, reply: { score: { cp: 100 }, pv: ['d4e3'] } }));
});

import { COURSES, steps, record, alsoRight } from '../js/openings.js';
import { BOTS, botMove, epd } from '../js/bot.js';
test('openings: every line is legal and every move of yours has a reason', () => {
  for (const c of COURSES) c.lines.forEach((l, i) => { const s = steps(c, i); assert.equal(s.filter(x => x.mine).length, l.why.length, c.id + i); assert.ok(s.filter(x => x.mine).every(x => x.why)); });
});
test('openings: your record finds where you leave the line', () => {
  const g = { color: 'b', result: 'loss', pgn: '1. e4 e5 2. Bc4 Nh6 3. d3 Nc6 0-1' }, r = record(COURSES.find(c => c.id === 'attack'), [g, g]);
  assert.deepEqual([r.n, r.won, r.left[0].what, r.left[0].n], [2, 0, 'Nh6 instead of Nf6', 2]);
});
test('bots always play a legal move, also without the engine naming one', async () => {
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', eng = { eval: async () => ({ pv: ['e2e4'], score: { cp: 0 } }), moves: async () => [{ uci: 'e2e4', score: { cp: 30 } }, { uci: 'a2a3', score: { cp: -20 } }] };
  for (const b of BOTS) for (let i = 0; i < 20; i++) { const u = await botMove(fen, b, eng); assert.ok(new Chess(fen).moves({ verbose: true }).some(m => m.lan === u), b.name + ' ' + u); }
});

import { tells, todo, reply, level, toLichess, CAST, tree, entries, met, key } from '../js/practice.js';
import { parseNet, guess } from '../js/human.js';
import fs from 'node:fs';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', at = s => { const c = new Chess(); s.split(' ').forEach(m => c.move(m)); return c.fen(); };
test('practice: the opponent follows the rating of the people you meet', () => {
  const g = r => Array.from({ length: 25 }, (_, i) => ({ endTime: i, oppRating: r }));
  assert.deepEqual([400, 1000, 1200, 1600, 2300].map(r => level(g(r)).net), [1100, 1300, 1500, 1700, 1900]);
  assert.equal(level([]).rating, null); assert.equal(level([...g(400).slice(0, 5), ...g(1200).map(x => ({ ...x, endTime: x.endTime + 100 }))]).rating, 1200);
  for (let r = 200; r < 2400; r += 50) assert.ok(toLichess(r + 50) > toLichess(r));
});
test('practice: what the coach says is on the board', () => {
  const T = (line, uci, mine) => tells(at(line), uci, mine).text;
  assert.match(T('e4 e5', 'g1f3', true), /attacks their pawn on e5/); assert.match(T('e4 e5 Nf3', 'b8c6'), /protects their pawn on e5/);
  assert.match(T('e4 e5 Nf3', 'd7d6'), /protects their pawn on e5|blocks their bishop on f8/); assert.match(T('e4 e5 Nf3', 'f7f6'), /protects their pawn/);
  assert.match(T('e4 e5 Nf3 Nc6 Bc4 Nf6', 'f3g5', true), /attacks their pawn on f7/); assert.match(T('e4 e5', 'e1e2', true), /can't castle/);
  assert.ok(tells(at('e4 e5 Nf3 Nc6 Bc4'), 'h7h6').slow); assert.deepEqual(todo(START, 'w'), ['bring out 4 more pieces', 'castle']);
});
test('practice: leaving the line, staying in it, and your own games', () => {
  const c = COURSES.find(x => x.id === 'italian'), fen = at('e4 e5 Nf3'), book = tree(c).get(key(fen)), people = [['b8c6', .6], ['d7d6', .15], ['g8f6', .1], ['f8c5', .08], ['a7a6', .005]].map(([uci, p]) => ({ uci, san: uci, p }));
  for (let i = 0; i < 300; i++) {
    const s = reply({ fen, people, book, mode: 'book' }); assert.ok(book.some(b => b.uci === s.uci)); const m = reply({ fen, people, book, mode: 'leave' }); assert.ok(!book.some(b => b.uci === m.uci)); assert.notEqual(m.uci, 'a7a6');
  }
  const own = met([{ color: 'w', pgn: '1. e4 e5 2. Nf3 f6 1-0' }, { color: 'b', pgn: '1. e4 e5 2. Nf3 d6 1-0' }], 'w'); assert.deepEqual(own.get(key(fen)), { f7f6: 1 });
  let n = 0; for (let i = 0; i < 500; i++) if (reply({ fen, people: [...people, { uci: 'f7f6', san: 'f6', p: .02 }], own: { f7f6: 9 }, book, mode: 'leave' }).uci === 'f7f6') n++; assert.ok(n > 250);
});
test('practice: every opening has a start the course teaches', () => { for (const c of COURSES) { assert.ok(entries(c).length, c.id); for (const e of entries(c)) assert.ok(tree(c).has(key(at(e.join(' ')))), c.id); } });
test('human moves: the networks load, stay legal and see both colours alike', () => {
  for (const r of [1100, 1300, 1500, 1700, 1900]) { const net = parseNet(new Uint8Array(fs.readFileSync(new URL(`../data/human-${r}.bin`, import.meta.url)))), a = guess(net, []); assert.match(a[0].san, /^[ed]4$/); assert.ok(Math.abs(a.reduce((s, m) => s + m.p, 0) - 1) < 1e-6);
    const b = guess(net, ['e2e4', 'e7e5', 'g1f3']); assert.equal(b[0].san, 'Nc6'); assert.equal(b.length, 29); }
});
import { portrait } from '../js/faces.js';
test('every opponent has a practice level and a portrait', () => {
  for (const b of BOTS) { assert.ok(CAST[b.id], b.id); assert.deepEqual([level([], b.id).net, level([], b.id).pick], [CAST[b.id][0], b.id]); }
  assert.equal(level([], 'auto').pick, undefined); globalThis.document = { createElement: () => ({ setAttribute() {} }) }; for (const b of BOTS) assert.match(portrait(b.id).innerHTML, /<path/); delete globalThis.document;
});
test('ideas: a free queen is called that, and chasing pawns are named (reported positions)', () => {
  const a = lesson({ fen: 'rn2k2r/pppbbppp/3q4/1B1pP3/3Pn3/2N2N2/PPP3PP/R1BQK2R w KQkq - 0 9', uci: 'd1d3', pattern: 'missed_capture', best: { score: { cp: 962 }, pv: ['e5d6', 'e7d6', 'b5d7', 'b8d7'] }, reply: { score: { cp: -97 }, pv: ['d6b4', 'b5d7', 'b8d7'] } });
  assert.match(a.good, /^exd6 wins the queen on d6/); assert.equal(a.bad, null);
  const b = lesson({ fen: 'r2qkb1r/p3pppp/2p2n2/3p4/3P2bP/2N5/PPPQ1PP1/R1B1K1NR b KQkq - 0 9', uci: 'e7e6', pattern: 'lost_pawn', why: 'later', best: { score: { cp: 101 }, pv: ['h7h5'] }, reply: { score: { cp: 156 }, pv: ['f2f3', 'g4h5', 'g2g4', 'f6g4', 'f3g4', 'h5g4'] } });
  assert.match(b.bad, /pawns attack your bishop twice: first f3, and after Bh5, g4/);
});
test('ideas: forced replies are explained one by one (reported position)', () => {
  const l = lesson({ fen: '5r2/5p2/R5p1/1p1kp3/r7/2P4P/PP4P1/3R2K1 b - - 0 1', uci: 'd5c5', pattern: 'walked_into_tactic', lost: 3, best: { score: { cp: -132 }, pv: ['d5e4'] }, reply: { score: { cp: 803 }, pv: ['b2b4', 'a4b4', 'c3b4', 'c5b4'] } });
  assert.equal(l.bad, 'b4+ is check, and you have only 2 moves. After Kc4, Rc6 is checkmate; and after Rxb4, cxb4+ takes the rook.');
});
test('library: every "not safe" puzzle comes with a reason', () => {
  const L = JSON.parse(fs.readFileSync(new URL('../data/puzzles.json', import.meta.url))); for (const q of L) if (q.kind === 'safe' && !q.calm) assert.ok(lesson(q).bad, q.id);
});
import { THEMES, PIECES, cssOf } from '../js/look.js';
test('themes: readable text, clear squares, and right never looks like wrong', () => {
  const L = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0), C = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  for (const t of THEMES) { const v = Object.fromEntries(cssOf(t).split(';').map(x => x.split(/:(.*)/).slice(0, 2).map(y => y.replace('--', '')))), ok = (a, b, n) => assert.ok(C(v[a], v[b]) >= n, `${t.id} ${a} on ${b} ${C(v[a], v[b]).toFixed(2)}`);
    for (const bg of ['ground', 'sheet']) for (const fg of ['ink', 'soft', 'green', 'good', 'red']) ok(fg, bg, 4.5);
    ok('on-green', 'green', 4.5); ok('on-good', 'good', 4.5); ok('good', 'good-wash', 4.5); ok('red', 'red-wash', 4.5); ok('green', 'green-wash', 4.5); ok('sq-light', 'sq-dark', 1.8); }
  assert.equal(new Set(THEMES.map(t => t.id)).size, THEMES.length); assert.equal(THEMES.length, 11); assert.equal(PIECES.length, 11);
});
test('practice: opponents castle about as often as people do', () => {
  const net = parseNet(new Uint8Array(fs.readFileSync(new URL('../data/human-1300.bin', import.meta.url)))), p = (line, san) => { const c = new Chess(), h = line.split(' ').map(s => { const m = c.move(s); return m.from + m.to; }); return guess(net, h).find(x => x.san === san).p; };
  assert.ok(p('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6', 'O-O') > .2); assert.ok(p('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3', 'O-O') > .1);
});
import { branches, shared } from '../js/openings.js';
test('openings: the tree holds every line once, and neighbours share the most', () => { for (const c of COURSES) { const { order, root } = branches(c); assert.deepEqual([...order].sort((a, b) => a - b), c.lines.map((_, i) => i), c.id); assert.ok(root.kids.length > 1, c.id); for (let i = 0; i < c.lines.length; i++) for (let j = 0; j < i; j++) { const n = shared(c, i, j); assert.ok(n < c.lines[i].moves.split(' ').length && n < c.lines[j].moves.split(' ').length, c.id + ' one line contains another'); } } });
import { quickLimit, slowDown, paceNote, stage, shouldAsk, askKind } from '../js/pace.js';
const ans = (...l) => l.map(([t, r, s]) => ({ t, right: !!r, shown: !!s }));
test('pace: only quick AND wrong answers bring up the pop-up', () => {
  assert.ok(slowDown(ans([3, 0], [2, 0]))); assert.equal(slowDown(ans([3, 0], [2, 0])).sec, 3);
  assert.equal(slowDown(ans([2, 1], [2, 1], [3, 1])), null);                                   // quick and right
  assert.equal(slowDown(ans([20, 0], [25, 0], [18, 0])), null);                                // slow and wrong: they did look
  assert.equal(slowDown(ans([2, 0])), null); assert.equal(slowDown(ans([2, 0], [3, 0], [9, 1])), null);   // one slip; or already better
  assert.equal(slowDown(ans([2, 0, 1], [2, 0, 1])), null);                                     // asked to be shown: not a guess
  assert.ok(slowDown(ans([2, 0], [15, 1], [3, 0]))); assert.equal(slowDown(ans([2, 0], [3, 0], [2, 0]), 1), null);   // rests after a pop-up
});
test('pace: quick is measured against the player', () => { assert.equal(quickLimit(ans([5, 1])), 6); assert.equal(quickLimit(ans([5, 1], [6, 1], [7, 1], [6, 1])), 4); assert.equal(quickLimit(ans([40, 1], [30, 1], [50, 1], [60, 1])), 10); });
test('pace: the end note needs real evidence', () => { assert.ok(paceNote(ans([2, 0], [3, 0], [2, 1], [12, 1], [14, 1], [20, 1]))); assert.equal(paceNote(ans([2, 1], [3, 1], [2, 1], [12, 1], [14, 1], [20, 1])), null); assert.equal(paceNote(ans([2, 0], [12, 1])), null); });
test('bot games: questions fade as checking gets better, and do not give the answer away', () => {
  assert.equal(stage([]), 0); assert.equal(stage(Array(10).fill(true)), 1); assert.equal(stage(Array(30).fill(true)), 2); assert.equal(stage([...Array(30).fill(true), ...Array(5).fill(false)]), 0);
  assert.equal(shouldAsk({ real: false, tense: false, since: 99, rnd: () => 0 }), false); assert.equal(shouldAsk({ real: false, tense: true, since: 1, rnd: () => 0 }), false); assert.equal(shouldAsk({ real: false, tense: true, since: 4, rnd: () => 0 }), true); assert.equal(shouldAsk({ real: true, since: 0, rnd: () => .8 }), true);
  assert.equal(askKind('walked_into_tactic'), 'danger'); assert.equal(askKind('missed_capture'), 'chance');
});
test('puzzles: every position knows the move played before it', () => { for (const q of JSON.parse(fs.readFileSync(new URL('../data/puzzles.json', import.meta.url)))) { assert.equal(q.last?.length, 2, q.id); const c = new Chess(q.fen), p = c.get(q.last[1]); assert.ok(p && p.color !== c.turn(), q.id); const ep = q.fen.split(' ')[3]; if (ep !== '-') assert.equal(q.last[1][0], ep[0], q.id); } });

// ---------- skills ----------
import { count, profile, periods, extremes, SKILLS, VERSION as SKV } from '../js/skills.js';
const tally = (me, op) => ({ skills: { v: SKV, me, op }, endTime: 1 });
test('skills: a clear difference is named, a small one is not', () => {
  const thirty = (a, b) => Array.from({ length: 30 }, () => tally(...[a, b].map(t => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.map(x => x / 30)])))));
  const G = thirty({ defence: [140, 200], attack: [82, 100] }, { defence: [180, 200], attack: [84, 100] }), p = profile(G); assert.equal(profile([tally({ defence: [140, 200] }, { defence: [180, 200] })]).defence.level, -1, 'never a clear verdict from one game');
  assert.equal(p.defence.level, -2); assert.ok(p.defence.score < 30); assert.equal(p.attack.level, 0); assert.ok(Math.abs(p.attack.score - 50) < 6);
  assert.equal(p.endgame.level, null); assert.equal(p.endgame.score, 50); assert.equal(extremes(p).worst, 'defence');
});
test('skills: few examples pull the score to the middle', () => {
  const few = profile([tally({ safe: [12, 16] }, { safe: [16, 16] })]).safe, many = profile([tally({ safe: [750, 1000] }, { safe: [990, 1000] })]).safe; assert.ok(few.score > many.score); assert.equal(many.score, 5);
});
test('skills: the older chart needs 90 games, the first one 10', () => {
  const g = n => Array.from({ length: n }, (_, i) => ({ ...tally({ safe: [9, 10] }, { safe: [9, 10] }), endTime: i })); assert.equal(periods(g(9)).now, null); assert.ok(periods(g(10)).now); assert.equal(periods(g(89)).before, null); assert.ok(periods(g(90)).before);
});
test('skills: both players are counted, and a won position must be won', async () => {
  const c = new Chess(); for (const m of ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#']) c.move(m); const mv = c.history({ verbose: true });
  const score = [30, -30, 0, 0, 0, 0].map(cp => ({ score: { cp }, pv: ['a2a3'] })); score[6] = { score: { mate: 1 }, pv: ['h5f7'] }; score[7] = { score: { mate: -.5 }, pv: [] };
  const t = await count({ color: 'w', result: 'win' }, mv, async i => score[i]);
  assert.deepEqual(t.me.finish, [1, 1]); assert.equal(t.op.finish, undefined); assert.deepEqual(t.me.attack, [1, 1]); assert.deepEqual(t.op.opening, [2, 3]);
  const l = await count({ color: 'w', result: 'loss' }, mv, async i => score[i]); assert.deepEqual(l.me.finish, [0, 1]);
});

import { readStats, ratingsOf } from '../js/importer.js';
test('ratings come from Chess.com, or from a newer loaded game', () => {
  const k = readStats({ chess_blitz: { last: { rating: 410, date: 100 } }, chess_rapid: { last: { rating: 395, date: 50 } }, chess_bullet: { last: { rating: 155, date: 10 } }, tactics: {}, fide: 0 });
  assert.deepEqual(ratingsOf([{ timeClass: 'blitz', rating: 393, endTime: 90 }], k), [['blitz', 410], ['rapid', 395], ['bullet', 155]]);
  assert.deepEqual(ratingsOf([{ timeClass: 'blitz', rating: 418, endTime: 120 }], k)[0], ['blitz', 418]);
  assert.deepEqual(ratingsOf([{ timeClass: 'blitz', rating: 393, endTime: 90 }]), [['blitz', 393]]);
});

test('files: every import exists, and every file is kept for offline use', () => {
  const dir = new URL('../js/', import.meta.url), L = fs.readdirSync(dir), src = Object.fromEntries(L.map(f => [f, fs.readFileSync(new URL(f, dir), 'utf8')])), sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const out = t => new Set([...t.matchAll(/export (?:async )?(?:const|let|function|class) (\w+)/g)].map(m => m[1]).concat([...t.matchAll(/^export const (.*)$/gm)].flatMap(m => [...m[1].matchAll(/(?:^|, )(\w+) = /g)].map(x => x[1])), [...t.matchAll(/export \{([^}]*)\}/g)].flatMap(m => m[1].split(',').map(x => x.trim().split(' as ').pop()))));
  for (const f of L) { assert.ok(sw.includes(`'js/${f}'`), `${f} is missing in sw.js`); for (const [, names, from] of src[f].matchAll(/import \{([^}]*)\} from '\.\/([\w-]+\.js)'/g)) for (const n of names.split(',').map(x => x.trim().split(' as ')[0]).filter(Boolean)) assert.ok(out(src[from]).has(n), `${f} imports ${n}, but ${from} does not export it`); }
});
import { ENDGAMES } from '../js/endgames.js';
import { PLANS } from '../js/plans.js';
test('endgames and plans: moves are legal, and nothing is missing', () => {
  for (const e of ENDGAMES) { const c = new Chess(); for (const s of e.show) { if (s.fen) c.load(s.fen); for (const m of (s.m || '').split(' ').filter(Boolean)) assert.equal(c.move(m).san, m, `${e.id} ${m}`); } assert.ok(e.play.length); }
  for (const c of COURSES) assert.equal(PLANS[c.id].length, c.lines.length, c.id);
});
test('coach: both halves of a trade are named', () => {
  const l = lesson({ fen: '2k5/ppp4p/5q1r/2B2p2/4p3/2P2n1Q/PP3PPP/3R1R1K w - - 8 25', uci: 'h3h6', pattern: 'bad_trade', best: { score: { cp: 100 }, pv: ['g2f3'] }, reply: { score: { cp: 500 }, pv: ['f6h6'] } });
  assert.match(l.bad, /You take a rook, but then Qxh6 takes your queen/);
});

import { cleanPgn, PATTERNS } from '../js/core.js';
import { nameQuiet, quietBad, deeds } from '../js/quiet.js';
import { offered, byLoss, tally as countMarks, accuracy, KINDS, MARKS } from '../js/marks.js';
import { habit } from '../js/focus.js';
import { norm, NORMS } from '../js/levels.js';
test('reader: two comments in a row do not break a game', () => {
  const g = '1. e4 { [%clk 0:01:00] } 1... e5 { White offers draw } { [%clk 0:01:00] } 2. Nf3 *', c = new Chess(); assert.throws(() => new Chess().loadPgn(g)); c.loadPgn(cleanPgn(g)); assert.equal(c.history().length, 3); assert.equal([...g.matchAll(/%clk/g)].length, 2);
});
test('quiet mistakes: the cause decides the name', () => {
  const s = cp => ({ cp }), fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4', e = (uci, best, reply) => ({ fen, uci, best, reply });
  const harm = nameQuiet(e('h2h4', { score: s(60), pv: ['e1g1'] }, { score: s(90), pv: ['g8f6'] }), { score: s(-20), pv: ['g8f6'] }); assert.deepEqual([harm.pattern, harm.why], ['pawn_weak', 'harm']);
  const plan = nameQuiet(e('a2a3', { score: s(200), pv: ['d2d4'] }, { score: s(20), pv: ['g8f6'] }), { score: s(20), pv: ['g8f6'] }); assert.equal(plan.pattern, 'their_plan');
  const castle = nameQuiet(e('a2a3', { score: s(200), pv: ['e1g1'] }, { score: s(20), pv: ['g8f6'] }), { score: s(20), pv: ['d7d6'] }); assert.deepEqual([castle.pattern, castle.why], ['opening', 'castle']);
  assert.equal(nameQuiet(e('a2a3', { score: s(20), pv: ['d2d3'] }, { score: s(-10), pv: ['g8f6'] }), { score: s(-10), pv: ['d7d6'] }), null);
  assert.ok(/goes from \d+% to \d+%/.test(quietBad({ ...e('h2h4', { score: s(60), pv: ['e1g1'] }, { score: s(90), pv: ['g8f6'] }), ...harm }).text));
  assert.ok(deeds(fen, 'e1g1').some(d => d.k === 'castle'));
});
test('marks: cutoffs, sacrifices and counting', () => {
  assert.deepEqual([[0, true], [1, false], [4, false], [7, false], [12, false], [25, false]].map(x => byLoss(...x)), ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder']);
  const c = new Chess('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'); assert.equal(offered(c.move('Qxf7#')), null);
  const d = new Chess('6k1/5ppp/8/8/8/3B4/5PPP/6K1 w - - 0 1'), m = d.move('Bxh7+'); assert.equal(offered(m).sq, 'h7');
  assert.equal(offered(new Chess().move('Nf3')), null);
  const at = k => KINDS.indexOf(k).toString(36), t = countMarks({ k: at('best') + at('blunder') + at('best') }, 'w'); assert.deepEqual([t.best, t.blunder], [[2, 0], [0, 1]]);
  assert.ok(accuracy([0, 0]) > 99); assert.ok(accuracy([40, 0]) < 75); assert.ok(accuracy([5, 5, 5]) > accuracy([15, 0, 0]) - 60); assert.equal(accuracy([]), null); for (const k of KINDS) assert.ok(MARKS[k].sign && MARKS[k].what);
});
test('habit: only a clear difference from the level is called a habit', () => {
  const g = (n, p) => Array.from({ length: 40 }, (_, i) => ({ endTime: i, analysis: { events: i < n ? [{ pattern: p, loss: 20 }] : [] } }));
  const usual = Math.round(40 * norm('opening', 1200).mu); assert.equal(habit(g(usual, 'opening'), 1200), null); assert.equal(habit(g(20, 'opening'), 1200).pattern, 'opening'); assert.equal(habit(g(20, 'opening'), null), null); assert.equal(habit(g(20, 'opening').slice(0, 15), 1200), null);
  for (const p of Object.keys(PATTERNS)) assert.ok(PATTERNS[p].noFocus || NORMS[p], p);
});
test('second puzzle file: legal, explained, and there is enough for every level', () => {
  const L = JSON.parse(fs.readFileSync(new URL('../data/puzzles-2.json', import.meta.url))), ids = new Set();
  for (const q of L) { assert.ok(!ids.has(q.id), q.id); ids.add(q.id); assert.equal(q.last?.length, 2, q.id); const c = new Chess(q.fen); for (const u of q.line || (q.uci ? [q.uci] : [])) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); if (q.uci && !q.calm) assert.ok(!/undefined|NaN/.test(explain(q)), q.id); }
  for (const r of [1000, 1400, 1800, 2200, 2500]) assert.ok(L.filter(q => !q.calm && Math.abs(q.rating - r) < 200).length > 300, String(r));
});

import { playedLike, threat, markMoves, chance, known, bookEnd, praise } from '../js/marks.js';
import { fromLichess as toChesscom } from '../js/practice.js';
test('played like: better accuracy and a win give more, and it never goes below 100', () => {
  assert.ok(playedLike(90, 400, 'win') > playedLike(70, 400, 'win')); assert.ok(playedLike(70, 400, 'win') > playedLike(70, 400, 'loss')); assert.equal(playedLike(20, 400, 'loss'), 100); assert.equal(playedLike(80, null, 'win'), null); assert.equal(playedLike(null, 400, 'win'), null);
});
test('Chess.com accuracy: used only when both numbers are there, and then rating and accuracy decide', () => {
  assert.deepEqual(known({ theirs: [71.3, 76.5] }), [71.3, 76.5]); for (const g of [{}, { theirs: [71.3, undefined] }, { theirs: [0, 50] }, { theirs: null }]) assert.equal(known(g), null);
  const x = r => r; assert.equal(playedLike(91.6, 707, 'win', x, true), 1450); assert.equal(playedLike(75.7, 2391, 'loss', x, true), 2200); assert.equal(playedLike(40, 400, 'loss', x, true), 100); assert.equal(playedLike(80, null, 'win', x, true), null);
  assert.equal(playedLike(75, 600, 'win', x, true), playedLike(75, 600, 'loss', x, true));
});
test('chance: always rises with the score, is even at 0, and the two rating scales fit together', () => {
  let last = -1; for (let cp = -3000; cp <= 3000; cp += 25) { const v = chance({ cp }); assert.ok(v >= last, String(cp)); assert.ok(Math.abs(v + chance({ cp: -cp }) - 100) < 1e-9); last = v; }
  assert.equal(chance({ cp: 0 }), 50); assert.equal(chance({ mate: 2 }), 100); assert.equal(chance({ mate: 0 }), 0); for (const r of [400, 800, 1000, 1200, 1700, 2300]) assert.ok(Math.abs(toChesscom(toLichess(r)) - r) <= 1, String(r));
});
test('marks: a big drop is a blunder only if it also loses pieces or the game', async () => {
  const c = new Chess('6k1/5ppp/8/8/8/8/3r1PPP/3Q2K1 b - - 0 1'); c.move('h6'); const mv = c.history({ verbose: true }), eng = { moves: async () => [], eval: async () => ({ score: { cp: 0 }, pv: [] }) };
  const run = async pv => KINDS[parseInt((await markMoves({ color: 'w' }, mv, async i => [{ score: { cp: 250 }, pv: ['d2d1'] }, { score: { cp: 250 }, pv }][i], eng, {}, {})).k, 36)];
  assert.equal(await run(['d1d2']), 'blunder'); assert.equal(await run(['h2h3']), 'mistake');
});
test('chance: the same advantage is worth more for a stronger player', () => {
  for (const cp of [60, 150, 300, 600]) { let last = 50; for (const r of [300, 400, 700, 800, 1200, 1700, 2200, 2800]) { const v = chance({ cp }, r); assert.ok(v >= last - 1e-6, `${cp} ${r}`); last = v; } }
  assert.ok(chance({ cp: 200 }, 400) < 75); assert.ok(chance({ cp: 200 }, 2400) > 85);
});
test('praise: never says "only" about a move that is just as good', () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 4', t = { k: 'brilliant', uci: 'f3f7', alt: 'd2d3', gift: { piece: 'q', sq: 'f7' } };
  assert.ok(!praise({ ...t, now: 95, next: 99 }, fen).includes('only')); assert.ok(praise({ ...t, now: 95, next: 60 }, fen).includes('only 60%'));
});
test('book: the opening link from Chess.com says where the book ends', () => {
  const u = x => bookEnd(`[ECOUrl "https://www.chess.com/openings/${x}"]`);
  assert.equal(u('Closed-Sicilian-Defense-Grand-Prix-Attack...5.Bc4-e6-6.d3-Nge7'), 12); assert.equal(u('Scandinavian-Defense-Mieses-Kotrc-Variation-3.Nc3'), 5);
  assert.equal(u('Nimzowitsch-Defense-Kennedy-Linksspringer-Variation-3...Nce7'), 6); assert.equal(u('Italian-Game'), null); assert.equal(bookEnd(''), null); assert.equal(bookEnd(undefined), null);
});
test('marks: a move as good as the first choice is also the best move', async () => {
  const c = new Chess(); c.move('d4'); const mv = c.history({ verbose: true }), eng = { moves: async () => [], eval: async () => ({ score: { cp: 0 }, pv: [] }) };
  const run = async after => KINDS[parseInt((await markMoves({ color: 'w' }, mv, async i => [{ score: { cp: 30 }, pv: ['e2e4'] }, { score: { cp: after }, pv: ['d7d5'] }][i], eng, {}, {})).k, 36)];
  assert.equal(await run(-30), 'best'); assert.equal(await run(-20), 'excellent');
});
test('marks: letting a checkmate go is a miss, and a big step down in a lost game is a mistake', async () => {
  const c = new Chess('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'); c.move('h3'); c.move('h6'); const mv = c.history({ verbose: true }), eng = { moves: async () => [], eval: async () => ({ score: { cp: 0 }, pv: [] }) };
  const run = async at => (await markMoves({ color: 'w' }, mv, async i => at[i], eng, {}, {})).k.split('').map(x => KINDS[parseInt(x, 36)]);
  assert.equal((await run([{ score: { mate: 1 }, pv: ['d1d8'] }, { score: { cp: -500 }, pv: ['h7h6'] }, { score: { cp: 1500 }, pv: ['d1d7'] }]))[0], 'miss');
  assert.equal((await run([{ score: { cp: 1000 }, pv: ['h2h3'] }, { score: { cp: -1000 }, pv: ['g7g6'] }, { score: { cp: 2400 }, pv: ['d1d7'] }]))[1], 'mistake');
});
test('marks: a piece left under attack for something stronger counts as a sacrifice', () => {
  const m = new Chess('r1b1k1nN/pppp2pp/2n5/2b1pp2/2B5/6P1/PPPP1P1q/RNB1KQ2 b Qq - 0 9').move('Nb4'); assert.equal(offered(m), null); assert.equal(offered(m, true).sq, 'g8'); assert.equal(offered(new Chess().move('a3'), true), null);
});
test('tricky: two targets at once is a threat, a quiet move is not', () => {
  assert.equal(threat(new Chess('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1').move('Nc7+')), 'fork'); assert.equal(threat(new Chess().move('a3')), null);
});
test('great: from 1200 up, simply taking a free piece is the best move, not a great one', async () => {
  const mv = new Chess('6k1/5ppp/8/3n4/8/8/3R1PPP/6K1 w - - 0 1'), take = [mv.move('Rxd5')].map(m => m), quiet = [new Chess('6k1/5ppp/8/3n4/8/8/3R1PPP/6K1 w - - 0 1').move('h3')];
  const run = async (m, r) => { const u = m[0].from + m[0].to, e = { eval: async () => ({ score: { cp: 0 }, pv: [] }), moves: async () => [{ uci: u, score: { cp: 600 }, pv: [u] }, { uci: 'g1f1', score: { cp: 0 }, pv: ['g1f1'] }] };
    return KINDS[parseInt((await markMoves({ color: 'w', rating: r, oppRating: r }, m, async i => [{ score: { cp: 600 }, pv: [u] }, { score: { cp: -600 }, pv: ['g7g6'] }][i], e, {}, {})).k, 36)]; };
  assert.equal(await run(take, 1500), 'best'); assert.equal(await run(take, 700), 'great'); assert.equal(await run(quiet, 1500), 'great');
});
import { weakest, lessonOrder, report as gameReport, proof, logDay, week, monday, day, ownHabit } from '../js/coach.js';
const gm = (t, ...p) => ({ endTime: t, result: 'win', rating: 1200, analysis: { events: p.map(x => ({ pattern: x, loss: 20 })), stats: { moves: 30, fast: 0, timed: 0 } } });
test('plan: the weakest skill is only named when it is really weaker', () => {
  const all = Object.fromEntries(Object.keys(SKILLS).map((k, i) => [k, { level: 0, score: 50, z: i / 10 }])); assert.equal(weakest(all), null); assert.equal(weakest({ ...all, endgame: { level: -1, score: 35, z: -2 }, safe: { level: -2, score: 44, z: -3 } }), 'safe'); assert.equal(weakest(null), null);
});
test('plan: a strong player does not start with two rooks, a beginner does', () => {
  const ids = ENDGAMES.map(e => e.id); assert.equal(lessonOrder(ids, 400)[0], 'ladder'); assert.ok(['lucena', 'philidor', 'break', 'corner'].includes(lessonOrder(ids, 1550)[0])); assert.equal(new Set(lessonOrder(ids, 1900)).size, ids.length); assert.notEqual(lessonOrder(ids, 1200)[0], 'ladder');
});
test('report: says for every new game if the mistake came back', () => {
  const r = gameReport([gm(1, 'hung_piece'), gm(5, 'hung_piece'), gm(6), gm(7, 'lost_pawn')], 'hung_piece', 1); assert.equal(r.n, 3); assert.equal(r.clean, 2); assert.equal(r.rows[0].g.endTime, 7); assert.equal(gameReport([gm(1)], 'hung_piece', 1), null);
});
test('proof: a few lucky games are not called proof', () => {
  const was = { inGames: 9, games: 30 }, few = Array.from({ length: 5 }, (_, i) => gm(10 + i)), many = Array.from({ length: 30 }, (_, i) => gm(10 + i, ...(i < 2 ? ['hung_piece'] : [])));
  assert.equal(proof(was, few.slice(0, 4), 'hung_piece', 5), null); const a = proof(was, few, 'hung_piece', 5); assert.ok(a.better && !a.sure); assert.ok(proof(was, many, 'hung_piece', 5).sure);
  assert.ok(!proof(was, many.map(g => gm(g.endTime, 'hung_piece')), 'hung_piece', 5).better);
});
test('week: counts the days and starts on Monday, also when the clock changes', () => {
  const t = new Date(2027, 2, 27, 12).getTime(); assert.equal(new Date(monday(t)).getDay(), 1); let l = {}; for (let i = 0; i < 10; i++) l = logDay(l, 'train', t); l = logDay(l, 'game', new Date(2027, 2, 28, 23).getTime()); l = logDay(l, 'right', t);
  const w = week(l, [{ ...gm(t / 1000, 'hung_piece') }], 'hung_piece', t); assert.equal(w.trained, 2); assert.equal(w.questions, 10); assert.equal(w.right, 1); assert.equal(w.games, 1); assert.equal(w.hit, 1); assert.equal(day(t), '2027-03-27');
});
test('focus: a clear habit of your own comes before the mistake that everybody makes', () => {
  const g = Array.from({ length: 30 }, (_, i) => gm(i + 1, ...(i % 3 ? [] : ['walked_into_tactic']), ...(i % 2 ? ['bad_trade'] : []))); g.forEach(x => x.analysis.events.forEach(e => { e.loss = e.pattern === 'bad_trade' ? 12 : 40; }));
  assert.equal(advance({}, g, undefined, 1400).state.focus.pattern, 'bad_trade'); assert.equal(advance({}, g).state.focus.pattern, 'walked_into_tactic'); assert.equal(ownHabit(g, 1400, ['bad_trade']), null);
});
test('reasons: the right capture with the wrong piece is told as that, and trades say what they win', () => {
  const e = { fen: 'r3k2r/ppqb1ppp/2B1p3/3pPnb1/N2P4/P4N2/1P3PPP/R2Q1RK1 b kq - 0 13', uci: 'd7c6', pattern: 'missed_capture', square: 'c6', piece: 'b', gain: 3, best: { score: { cp: 536 }, pv: ['c7c6', 'f3g5', 'c6a4', 'd1h5', 'g7g6', 'h5f3', 'h7h6'] }, reply: { score: { cp: -30 }, pv: ['f3g5', 'e8g8', 'a1c1', 'a8c8', 'a4c5'] } };
  const x = resort(e); assert.equal(x.pattern, 'wrong_capture'); assert.equal(x.why, 'piece'); assert.match(lesson(x).bad, /not with the bishop/);
  const t = lesson({ fen: 'r1b2rk1/pp2ppbp/1q4p1/2p5/2PnP3/3BBN2/PP1Q1PPP/R4RK1 b - - 4 13', uci: 'c8g4', pattern: 'wrong_capture', why: 'missed', best: { score: { cp: 206 }, pv: ['d4f3', 'g2f3', 'f8d8', 'f1d1', 'b6b2', 'd2b2', 'g7b2', 'a1b1', 'b2e5'] }, reply: { score: { cp: -11 }, pv: ['f3d4', 'c5d4'] } });
  assert.match(t.good, /You win a pawn/);
  const d = lesson({ fen: 'rnbqkb1r/pp2pppp/3p4/8/2Bpn3/2P2N2/PP3PPP/RNBQ1RK1 b kq - 1 6', uci: 'd4c3', pattern: 'lost_pawn', why: 'later', best: { score: { cp: 82 }, pv: ['d6d5', 'c4d3'] }, reply: { score: { cp: 260 }, pv: ['d1d5', 'e4f6', 'd5f7', 'e8d7', 'b1c3'] } }); assert.match(d.bad, /two things at the same time/);
});
test('questions: never asks if a checkmate is safe', async () => {
  const lib = ['puzzles', 'puzzles-2'].flatMap(f => JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url)))), bad = lib.filter(q => q.calm && q.uci && (() => { const c = new Chess(q.fen); c.move({ from: q.uci.slice(0, 2), to: q.uci.slice(2, 4), promotion: q.uci[4] }); return c.isCheckmate(); })()); assert.ok(bad.length > 0);
  const only = bad.concat(lib.filter(q => q.pattern === 'hung_piece').slice(0, 30)); for (let i = 0; i < 5; i++) assert.ok(!buildSession('hung_piece', { games: [], items: [], library: only, level: 900 }).some(q => bad.includes(q)));
});
test('progress: getting back to normal without training is not called a success', () => {
  const old = Array.from({ length: 30 }, (_, i) => gm(i + 1, ...(i < 16 ? ['walked_into_tactic'] : []))), f = { pattern: 'walked_into_tactic', since: 30, baseline: { inGames: 16, games: 30, perGame: 16 / 30 } };
  const normal = [...old, ...Array.from({ length: 20 }, (_, i) => gm(40 + i, ...(i < 6 ? ['walked_into_tactic'] : [])))], real = [...old, ...Array.from({ length: 30 }, (_, i) => gm(40 + i, ...(i < 2 ? ['walked_into_tactic'] : [])))];
  assert.ok(!progress(f, normal, undefined, 1400).cleared); assert.ok(progress(f, real, undefined, 1400).cleared); assert.ok(!proof(f.baseline, normal, f.pattern, 30, 1400).sure); assert.ok(proof(f.baseline, real, f.pattern, 30, 1400).sure);
});
import { brief, react, hello, LIMIT as WORDS } from '../js/says.js';
import { pack, unpack, merge, letter, facts } from '../js/share.js';
test('coach: short explanations keep the reason and lose only the extras', () => {
  const t = 'Nxd3+ is a fork: the knight attacks your king on c1 and bishop on c5 at the same time. You must answer the check first, so the bishop is lost.';
  assert.equal(brief(t), 'Nxd3+ is a fork: the knight attacks your king and bishop at the same time.');
  assert.equal(brief('Your queen on d6 was protecting the pawn on e5. After it moved, the pawn lost this protection. You lose the pawn on e5, because nothing protects it.'), 'Your queen no longer protects the pawn on e5.');
  assert.equal(brief('b3 does not help your position. Your chance to win goes from 28% to 16%. This was a good moment for a trade.'), 'b3 does not help your position. This was a good moment for a trade.');
  assert.equal(brief('Rxa5 wins the bishop, because nothing protects it.'), 'Rxa5 wins the bishop, because nothing protects it.');
  assert.equal(brief('It also keeps your knight on f3 protected. Your chance to win stays 52%. After Qa4, it is 13%.'), 'It keeps your knight on f3 protected.');
  assert.ok(brief('The next moves are Qxc8 Bxc8. ' + t).split(' ').length <= WORDS + 2); assert.equal(brief(null), null);
});
test('coach: the first word always says right or wrong', () => {
  for (let n = 0; n < 9; n++) for (let run = 0; run < 6; run++) for (const own of [true, false]) { assert.match(react(true, { n, run, own }), /^Correct/); assert.match(react(false, { n, miss: run, own }), /^Not correct/); }
  assert.match(react(true, { run: 4 }), /4 in a row/); assert.match(hello({ hour: 9, trained: 0, goal: 4, fresh: { n: 2, clean: 2 } }), /Great work/); assert.match(hello({ hour: 9, trained: 0, goal: 4, fresh: { n: 2, clean: 1 } }), /Remember/);
});
test('two devices: progress survives the trip, nothing is lost, and twice changes nothing', async () => {
  const a = { items: [{ id: 'x', last: 5, step: 2 }, { id: 'y', last: 1 }], kv: { log: { '2027-01-01': { train: 10 } }, openings: { 'italian:0': { ok: 2 } }, practice: { italian: { n: 3, seen: { p: 'ok' } } }, focus: { focus: { pattern: 'hung_piece', since: 50, baseline: {} }, cleared: [] } } };
  const b = { app: 'pattern-coach', user: 'Player', level: 900, items: [{ id: 'x', last: 9, step: 3 }, { id: 'z', last: 2 }], kv: { log: { '2027-01-01': { train: 4, game: 1 }, '2027-01-02': { train: 10 } }, openings: { 'italian:0': { ok: 1 }, 'scotch:0': { ok: 0 } }, practice: { italian: { n: 1, seen: { q: 'bad' } } }, focus: { focus: { pattern: 'hung_piece', since: 20, baseline: {} }, cleared: [{ pattern: 'bad_trade', at: 3 }] } } };
  const code = await pack(b), back = await unpack(`Here it is:\n${code.slice(0, 40)}\n${code.slice(40)} bye`); assert.deepEqual(back, b); await assert.rejects(unpack(code.slice(0, -9)), /not complete/); await assert.rejects(unpack('hello'), /not a progress code/);
  const m = merge(a, back); assert.equal(m.items.length, 3); assert.equal(m.items.find(x => x.id === 'x').step, 3); assert.deepEqual(m.kv.log['2027-01-01'], { train: 10, game: 1 }); assert.equal(m.kv.openings['italian:0'].ok, 2); assert.ok(m.kv.openings['scotch:0']); assert.deepEqual(m.kv.practice.italian, { n: 3, seen: { p: 'ok', q: 'bad' } }); assert.equal(m.kv.focus.focus.since, 20); assert.equal(m.kv.focus.cleared.length, 1); assert.equal(m.news.answers, 2);
  const again = merge(m, back); assert.deepEqual(again.kv, m.kv); assert.equal(again.news.answers, 0);
});
test('opinion: the letter holds only what the player sees', () => {
  const t = letter({ answers: { useful: 'Yes' }, text: ' Nice ', facts: facts({ log: { a: { train: 5, right: 3 } }, rating: 437, version: 43, phone: true }) }); assert.match(t, /Does the app help you\? Yes/); assert.match(t, /"Nice"/); assert.match(t, /rating about 450, used on 1 day, 5 questions, 3 right/); assert.doesNotMatch(t, /miss it/);
});
test('opponents: fourteen, from weak to strong, each with a story, a small and a big picture', async () => {
  const { poster, coachFace } = await import('../js/faces.js'); globalThis.requestAnimationFrame = f => f(); globalThis.document = { createElement: () => ({ setAttribute() {}, dataset: {} }) };
  assert.equal(BOTS.length, 14); BOTS.forEach((b, i) => { assert.ok(!i || b.level > BOTS[i - 1].level, b.name); assert.ok(b.about && b.win && b.lose); for (const el of [portrait(b.id), poster(b.id)]) { assert.match(el.innerHTML, /<path/); assert.doesNotMatch(el.innerHTML, /[~@^]|undefined/); } });
  assert.equal(coachFace('good').dataset.mood, 'warm'); const el = coachFace('bad'); assert.match(el.innerHTML, /m-warm/); assert.match(el.innerHTML, /m-sad/); assert.equal(el.dataset.mood, 'sad'); delete globalThis.document; delete globalThis.requestAnimationFrame;
});
test('training for strong players: no easy questions, longer lines, and short sets', async () => {
  const { buildSession: build, deepSession, loadDeep, DEEP } = await import('../js/puzzles.js'), dir = new URL('../data/', import.meta.url), lib = ['puzzles', 'puzzles-2'].flatMap(f => JSON.parse(fs.readFileSync(new URL(f + '.json', dir)))), was = globalThis.fetch;
  globalThis.fetch = async u => ({ json: async () => JSON.parse(fs.readFileSync(u)) }); const deep = await loadDeep(); globalThis.fetch = was;
  assert.ok(deep.length > 500); for (const q of deep) { const c = new Chess(q.fen); for (const u of q.line) assert.ok(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }), q.id); }
  const o = { games: [], items: [], library: lib, level: 1900 }, easy = build('walked_into_tactic', o), hard = build('walked_into_tactic', { ...o, strong: true, deep }), safe = l => l.filter(q => q.kind === 'safe').length;
  assert.equal(easy.length, 10); assert.equal(hard.length, 10); assert.ok(safe(easy) >= 9); assert.ok(safe(hard) <= 1); assert.ok(hard.some(q => q.kind === 'line') && hard.some(q => q.trap));
  assert.equal(build('walked_into_tactic', { ...o, size: 3 }).length, 3);
  for (const t in DEEP) { const l = deepSession(t, { items: [], deep, level: 1800 }); assert.equal(l.length, 6); assert.ok(l.every(q => q.type === t && Math.abs(q.rating - 1800) < 350)); }
});
test('progress: first answers against the newest ones, and only with enough of them', async () => {
  const { answers } = await import('../js/coach.js'), day = (n, r) => ({ train: n, right: r }); assert.equal(answers({ a: day(40, 10) }), null);
  assert.deepEqual(answers({ a: day(30, 12), b: day(10, 5), c: day(30, 24) }), { was: [12, 30], now: [24, 30] });
});
test('results of an opening count only real games of it', () => {
  const g = pgn => ({ color: 'w', result: 'win', pgn }), I = COURSES.find(c => c.id === 'italian'); assert.equal(record(I, [g('1. e4 e5 2. Nf3 Nc6 3. d4 exd4 1-0'), g('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 1-0')]).n, 1);
});
