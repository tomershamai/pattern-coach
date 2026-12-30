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
