// What makes the plan personal, and what there is to say after new games. Only counting, no screen: easy to test.
import { extremes } from './skills.js';
import { analysed, habit, ratesFor, luck, fair, RULES } from './focus.js';

export const PLANS_OF_DAY = { short: 10, long: 20 };                // questions a day
export const day = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Monday 00:00 of the week, in the player's own time.
export const monday = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };

// The skill to work on next to the main mistake: clearly weaker than your opponents, the clearest one first.
export function weakest(now) {
  if (!now) return null; const { worst } = extremes(now); return worst && now[worst].level < 0 ? worst : null;      // the same one that the Profile page shows
}
// From which rating (Chess.com) a lesson is useful. A strong player does not start with two rooks.
export const LESSON_FROM = { ladder: 0, queen: 0, rook: 500, square: 700, opposition: 900, hold: 1000, break: 1200, corner: 1300, lucena: 1400, philidor: 1400 };
export function lessonOrder(ids, rating) {
  const r = rating || 400, from = id => LESSON_FROM[id] ?? 0, fits = ids.filter(id => from(id) <= r + 200 && from(id) >= r - 450), rest = ids.filter(id => !fits.includes(id));
  return [...fits, ...rest.filter(id => from(id) > r).sort((a, b) => from(a) - from(b)), ...rest.filter(id => from(id) <= r).sort((a, b) => from(b) - from(a))];
}

// The games that came in since you last looked: did the mistake happen again?
export function report(games, pattern, since) {
  const l = analysed(games).filter(g => g.endTime > since); if (!l.length || !pattern) return null;
  const rows = l.map(g => { const e = g.analysis.events.filter(x => x.pattern === pattern).sort((a, b) => b.loss - a.loss)[0] || null; return { g, e }; }).reverse();
  return { rows, n: rows.length, clean: rows.filter(r => !r.e).length };
}

// Before and after, with an honest word about luck. null until there are a few new games.
export function proof(was, games, pattern, since, rating = null, rules = RULES) {
  const l = analysed(games).filter(g => g.endTime > since); if (l.length < 5 || !was?.games) return null;
  const now = ratesFor(l.slice(-rules.window), pattern), a = was.inGames / was.games, b = now.perGame, f = fair({ ...was, pattern, perGame: a }, rating), chance = b < f.perGame ? luck(f.inGames, f.games, now.inGames, now.games) : 1;
  return { was: [was.inGames, was.games, a], now: [now.inGames, now.games, b], better: b < a, sure: l.length >= rules.checkGames && b < f.perGame && chance < rules.chance };
}

// How training went at the start and now: the first 30 answers or more against the newest 30 or more. null until there are enough.
export function answers(log) {
  const l = Object.keys(log || {}).sort().map(k => log[k]).filter(x => x.train), take = a => { let n = 0, r = 0; for (const x of a) { if (n >= 30) break; n += x.train; r += x.right || 0; } return [r, n]; }, all = l.reduce((s, x) => s + x.train, 0);
  if (all < 60) return null; const was = take(l), now = take([...l].reverse()); return was[1] + now[1] <= all ? { was, now } : null;
}
// One line per day: { '2027-01-01': { train, right, opening, game } }
export function logDay(log, k, t = Date.now(), n = 1) { const d = day(t), x = { ...(log?.[d] || {}) }; x[k] = (x[k] || 0) + n; const out = { ...log, [d]: x }, keys = Object.keys(out).sort(); for (const o of keys.slice(0, -70)) delete out[o]; return out; }
const DAYS = 7, next = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
export const active = x => !!x && ((x.train || 0) >= 3 || x.opening > 0 || x.game > 0 || x.ends > 0);
export function week(log, games, pattern, t = Date.now()) {
  const from = monday(t), to = next(from, DAYS), days = Array.from({ length: DAYS }, (_, i) => log?.[day(next(from, i))]), g = analysed(games).filter(x => x.endTime * 1000 >= from && x.endTime * 1000 < to), sum = k => days.reduce((n, x) => n + (x?.[k] || 0), 0);
  return { from, days: days.map(active), trained: days.filter(active).length, questions: sum('train'), right: sum('right'), games: g.length, won: g.filter(x => x.result === 'win').length, hit: pattern ? ratesFor(g, pattern).inGames : 0 };
}
// Your own habit if there is a clear one; otherwise what costs you the most. (Less certain "habits" do not come back in later games, so they are not shown.)
export const ownHabit = (games, rating, skip = []) => { const x = rating && habit(games, rating); return x && !skip.includes(x.pattern) ? x : null; };
