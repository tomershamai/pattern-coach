// Runs one game through the engine and returns its costly moves.
import { Chess } from '../vendor/chess.js';
import { winPct, uciOf, cleanPgn, COSTLY, NODES } from './core.js';
import { classifyDeep } from './quiet.js';
import { count } from './skills.js';

export { NODES };
export const VERIFY = 100000;

export function parseClock(s) { const p = s.split(':').map(Number); return p.reduce((a, b) => a * 60 + b, 0); }

export async function analyseGame(game, engine, { onProgress, cancelled } = {}) {
  const ch = new Chess(); ch.loadPgn(cleanPgn(game.pgn));
  const moves = ch.history({ verbose: true });
  const clocks = [...game.pgn.matchAll(/\[%clk\s+([\d:.]+)\]/g)].map(m => parseClock(m[1]));
  const hasClk = clocks.length === moves.length && !String(game.timeControl).includes("/"); // daily games have no useful clock
  const [base, inc] = String(game.timeControl || '').split('+').map(Number);
  const evals = [];
  const at = i => evals[i] ||= engine.eval(i < moves.length ? moves[i].before : moves.at(-1).after, NODES);

  const events = [], stats = { moves: 0, fast: 0, timed: 0 }, good = [];
  for (let i = 0; i < moves.length; i++) {
    if (cancelled?.()) return null;
    const m = moves[i];
    if (m.color !== game.color) continue;
    let best = await at(i), reply = await at(i + 1);
    let loss = winPct(best.score) - (100 - winPct(reply.score));
    let spent = null;
    if (hasClk && i >= 2) spent = Math.max(0, clocks[i - 2] - clocks[i] + (inc || 0));
    const recapture = i > 0 && moves[i - 1].captured && m.to === moves[i - 1].to;
    const left = hasClk ? clocks[i] : null;
    const low = left !== null && base > 0 && left < Math.max(15, base * 0.1);
    const fast = spent !== null && spent < 3 && !low && !recapture && i >= 10;
    stats.moves++;
    if (spent !== null && !low && !recapture && i >= 10) { stats.timed++; if (fast) stats.fast++; }
    const uci = uciOf(m);
    if (loss >= COSTLY * 0.7 && best.pv[0] !== uci) {
      // Look deeper before calling it a mistake.
      best = await engine.eval(m.before, VERIFY); reply = await engine.eval(m.after, VERIFY);
      loss = winPct(best.score) - (100 - winPct(reply.score));
      if (loss >= COSTLY && best.pv[0] !== uci) {
        const wBefore = winPct(best.score);
        events.push({ id: `${game.id}#${i}`, gameId: game.id, ply: i, fen: m.before, uci, loss: Math.round(loss * 10) / 10,
          best: { score: best.score, pv: best.pv.slice(0, 10) }, reply: { score: reply.score, pv: reply.pv.slice(0, 10) },
          ...await classifyDeep(m.before, uci, best, reply, engine), spent, fast, low, threwWin: wBefore >= 80 && wBefore - loss < 55 });
      }
    } else if (loss < 2 && i >= 10 && !recapture && good.length < 2 && i % 7 === 3) {
      good.push({ id: `${game.id}#${i}`, fen: m.before, uci });   // sound moves, used as "yes, it's safe" questions
    }
    onProgress?.((i + 1) / moves.length);
  }
  return { events, stats, good, skills: await count(game, moves, at) };
}
