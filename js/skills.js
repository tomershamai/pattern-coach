// What a player is good at, compared with the real opponents in the same games.
import { Chess } from '../vendor/chess.js';
import { winPct, walkLine, threatened, isEndgame, uciOf, cleanPgn, NODES } from './core.js';

export const VERSION = 1;           // raise when count() changes, so games are counted again
export const POOL = 90, WINDOW = 60, SHIFT = 30, MIN = 10, FIRST = 30;        // FIRST: games before the first result is shown, and before a skill is called clearly better or weaker. In a test with 30 players, no clear result was lost after 30 games
// likely: how far apart two players of the same rating usually are, in percent. train: the mistakes that belong to a skill.
export const SKILLS = {
  opening: { name: 'Openings', likely: 3, what: 'Your first 10 moves in each game. A good move does not lose much of your chance to win.', train: ['opening'] },
  attack: { name: 'Attacking', likely: 4, what: 'Positions where you can win a piece or give checkmate. Do you find the move?', train: ['missed_tactic', 'missed_capture', 'missed_mate', 'wrong_capture'] },
  defence: { name: 'Defending', likely: 4, what: 'Positions where your opponent attacks one of your pieces. Do you find a good answer?', train: ['ignored_threat', 'left_undefended', 'walked_into_tactic', 'allowed_mate'] },
  safe: { name: 'Careful moves', likely: 3, what: 'Quiet positions: nothing to win, and nothing in danger. Do your moves keep it that way?', train: ['walked_into_tactic', 'hung_piece', 'bad_trade', 'left_undefended', 'lost_pawn', 'king_exposed', 'allowed_mate'] },
  endgame: { name: 'Endgames', likely: 3, what: 'The last part of a game, when few pieces are left. A good move does not lose much of your chance to win.', train: ['endgame', 'passed_pawn'] },
  finish: { name: 'Winning won positions', likely: 8, what: 'Games where your chance to win was 80% or more at some moment. Did you win the game?', train: null },
};
const KEYS = Object.keys(SKILLS), breath = () => new Promise(r => setTimeout(r));

// How good a move was, from 1 to 0. Between losing 5 and 20 percent of the chance to win it counts in part:
// the engine looks quickly, and with a hard limit the close calls would fall to a different side each time.
export const worth = loss => Math.min(1, Math.max(0, (20 - loss) / 15));

// One game. at(i): the engine's view of the position before move i. Returns [points, all] for each skill, for both players.
export async function count(game, moves, at) {
  const t = { v: VERSION, me: {}, op: {} }, peak = {}, r2 = x => Math.round(100 * x) / 100, add = (w, k, ok, n = 1) => { const x = t[w][k] ||= [0, 0]; x[0] = r2(x[0] + ok * n); x[1] = r2(x[1] + n); };
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i], w = m.color === game.color ? 'me' : 'op', a = await at(i), b = await at(i + 1); if (i % 4 === 3) await breath();
    const best = winPct(a.score), ok = uciOf(m) === a.pv[0] ? 1 : worth(best - (100 - winPct(b.score))); if (best >= 80) peak[w] = true;
    if (best < 10) continue;                                             // already lost: nothing left to judge
    const c = new Chess(m.before); if (c.moves().length < 2) continue;    // only one legal move
    const prev = moves[i - 1], back = prev?.captured && a.pv[0]?.slice(2, 4) === prev.to;
    // How much of a chance it is: a whole piece or checkmate is 1, a pawn is a small part of that.
    const chance = a.score.mate > 0 && a.score.mate <= 4 ? 1 : Math.min(1, Math.max(0, (walkLine(m.before, a.pv).bal - .5) / 3));
    if (i < 20) add(w, 'opening', ok); if (isEndgame(c)) add(w, 'endgame', ok);
    if (chance && !back) add(w, 'attack', ok, chance);                    // simply taking back is not "finding a chance"
    if (chance < 1) add(w, threatened(m.before)?.length ? 'defence' : 'safe', ok, 1 - chance);
  }
  if (peak.me) add('me', 'finish', game.result === 'win' ? 1 : 0); if (peak.op) add('op', 'finish', game.result === 'loss' ? 1 : 0);
  return t;
}
export async function countGame(game, engine, stopped = () => false) {
  const ch = new Chess(); ch.loadPgn(cleanPgn(game.pgn)); const moves = ch.history({ verbose: true }), e = [];
  const at = i => { if (stopped()) throw new Error('stopped'); return e[i] ||= engine.eval(i < moves.length ? moves[i].before : moves.at(-1).after, NODES); };
  return count(game, moves, at);
}

export const counted = games => games.filter(g => g.skills?.v === VERSION).sort((a, b) => b.endTime - a.endTime).slice(0, POOL);
// Small numbers can be luck. A difference counts for less when there are few examples behind it.
// score: 50 is the level of the opponents. level: 2 better, 1 probably better, 0 about the same, and the same below zero. null: too few examples.
export function profile(games) {
  const sum = (w, k) => games.reduce((s, g) => { const x = g.skills[w][k]; return x ? [s[0] + x[0], s[1] + x[1]] : s; }, [0, 0]);
  return Object.fromEntries(KEYS.map(k => {
    const a = sum('me', k), b = sum('op', k), few = k === 'finish' ? 5 : 15; if (a[1] < few || b[1] < few) return [k, { score: 50, level: null, me: a, op: b }];
    const p = a[0] / a[1], q = b[0] / b[1], v = (x, n) => Math.max(x * (1 - x), .02) / n, err = Math.hypot(120 * Math.sqrt(v(p, a[1]) + v(q, b[1])), .7), d = 100 * (p - q), L = SKILLS[k].likely;   // 1.2 times the plain error: moves in one game are related. .7: the engine itself is not exact
    const z = d / err, level = Math.sign(z) * (Math.abs(z) >= 1.65 && games.length >= FIRST ? 2 : Math.abs(z) >= 1 ? 1 : 0);
    return [k, { score: Math.round(Math.min(95, Math.max(5, 50 + 20 * d * (L * L / (L * L + err * err)) / L))), level: level || 0, z, me: a, op: b, pct: [Math.round(100 * p), Math.round(100 * q)] }];
  }));
}
// The newest games, and the same number of games from 30 games earlier.
export function periods(games) {
  const l = counted(games); return { games: l, now: l.length >= MIN ? profile(l.slice(0, WINDOW)) : null, n: Math.min(WINDOW, l.length), before: l.length >= WINDOW + SHIFT ? profile(l.slice(SHIFT, SHIFT + WINDOW)) : null };
}
export function extremes(p) { const l = KEYS.filter(k => p[k].level !== null).sort((a, b) => p[b].z - p[a].z); return { best: l[0], worst: l.at(-1) }; }
