// Decides which pattern to work on, and when it is time to move to the next one.
import { PATTERNS } from './core.js';
import { norm } from './levels.js';

export const RULES = {
  window: 30,        // recent games used to rank patterns
  minGames: 10,      // games needed before picking a focus
  minCount: 3,       // games a pattern must appear in before it can be the focus
  checkGames: 20,    // new games needed before a focus can be cleared
  dropTo: 0.6,       // must fall to 60% of its old rate or lower
  chance: 0.1,       // and be unlikely (<10%) to be luck
  relapse: 0.8,      // comes back if it returns to 80% of its old rate
};

const byTime = (a, b) => a.endTime - b.endTime;
export const analysed = games => games.filter(g => g.analysis).sort(byTime);

export function ratesFor(games, pattern) {
  // One messy game must not decide the ranking: each game counts once, by its worst case.
  let count = 0, cost = 0, inGames = 0;
  for (const g of games) {
    const e = g.analysis.events.filter(x => x.pattern === pattern);
    count += e.length; if (e.length) inGames++;
    cost += Math.max(0, ...e.map(x => x.loss));
  }
  const n = games.length || 1;
  return { pattern, count, inGames, games: games.length, perGame: inGames / n, costPerGame: cost / n };
}

export function ranking(games, rules = RULES) {
  const recent = analysed(games).slice(-rules.window);
  return Object.keys(PATTERNS).map(p => ratesFor(recent, p)).filter(r => r.count)
    .sort((a, b) => b.costPerGame - a.costPerGame);
}

// A mistake you make clearly more often than other players of your level. rating: on the Lichess scale.
// Tested on 30 players with 50 games each: in games it had not seen, the habit came 1.4 times as often as normal for the level.
export function habit(games, rating, sure = .85) {
  const l = analysed(games).slice(-60), n = l.length; if (!rating || n < 20) return null;
  const all = Object.keys(PATTERNS).filter(p => !PATTERNS[p].noFocus).map(p => {
    const { mu, a } = norm(p, rating), k = ratesFor(l, p).inGames, w = n + a / mu, now = (k + a) / w, z = (now - mu) / (Math.sqrt(k + a) / w);      // pulled towards the normal rate: few games prove little
    return { pattern: p, inGames: k, games: n, normal: mu * n, times: k / n / mu, chance: above(z) };
  }).filter(x => x.inGames >= 4 && x.chance >= sure && x.times >= 1.3);
  return all.sort((x, y) => y.chance - x.chance)[0] || null;
}
function above(z) { const t = 1 / (1 + .2316419 * Math.abs(z)), p = .3989423 * Math.exp(-z * z / 2) * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }

// How often compared with your level, pulled towards normal: few games prove little. On 30 players, this choice held up better in other games than cost alone.
export function against(r, rating) { const m = rating && norm(r.pattern, rating); return m ? (r.inGames + m.a) / (r.games + m.a / m.mu) / m.mu : 1; }

// Chance of seeing k2 or fewer in n2 games if nothing had changed since k1 in n1 games.
export function luck(k1, n1, k2, n2) {
  const n = k1 + k2, p = n2 / (n1 + n2);
  let term = Math.pow(1 - p, n), sum = 0;
  for (let k = 0; k <= k2; k++) { sum += term; term *= (n - k) / (k + 1) * p / (1 - p); }
  return Math.min(1, sum);
}

// The mistake was chosen because it came often, so some of that was bad luck, and it gets rarer without any training.
// Compared with this calmer number, 1 of 60 players who never trained was called better. With the raw number it was 11.
export function fair(was, rating) {
  const m = rating && was.pattern && norm(was.pattern, rating); if (!m || !was.games) return was;
  const perGame = Math.min(was.perGame, (was.inGames + m.a) / (was.games + m.a / m.mu)); return { ...was, perGame, inGames: Math.round(perGame * was.games) };
}

export function progress(focus, games, rules = RULES, rating = null) {
  const since = analysed(games).filter(g => g.endTime > focus.since);
  const now = ratesFor(since, focus.pattern), was = fair({ pattern: focus.pattern, ...focus.baseline }, rating);
  const ratio = was.perGame ? now.perGame / was.perGame : 1;
  const chance = since.length ? luck(was.inGames, was.games, now.inGames, since.length) : 1;
  const enough = since.length >= rules.checkGames;
  return { games: since.length, need: rules.checkGames, now, was, ratio, chance, enough,
    cleared: enough && ratio <= rules.dropTo && chance < rules.chance };
}

const startFocus = (pattern, games, rules) => {
  const a = analysed(games);
  return { pattern, since: a.at(-1)?.endTime || 0, baseline: ratesFor(a.slice(-rules.window), pattern) };
};

// state: { focus, cleared: [{pattern, at, baseline}] }. Returns the new state and what changed.
// rating (Lichess scale): with it, a habit that is clearly your own comes before what everybody of your level gets wrong.
export function advance(state, games, rules = RULES, rating = null) {
  let { focus = null, cleared = [] } = state || {};
  const news = [], a = analysed(games);

  // An old pattern that has crept back can be chosen again.
  for (const c of [...cleared]) {
    const after = a.filter(g => g.endTime > c.at).slice(-rules.checkGames);
    const r = ratesFor(after, c.pattern);
    if (after.length >= rules.checkGames && r.inGames >= rules.minCount && r.perGame >= rules.relapse * c.baseline.perGame) {
      cleared = cleared.filter(x => x !== c); news.push({ type: 'returned', pattern: c.pattern });
    }
  }
  if (focus && progress(focus, games, rules, rating).cleared) {
    cleared = [...cleared, { pattern: focus.pattern, at: a.at(-1).endTime, baseline: focus.baseline }];
    news.push({ type: 'cleared', pattern: focus.pattern }); focus = null;
  }
  if (!focus && a.length >= rules.minGames) {
    const own = rating && habit(games, rating), next = (own && !cleared.some(c => c.pattern === own.pattern) && own) || queue(games, { cleared }, rules).map(r => ({ ...r, v: r.costPerGame * against(r, rating) ** 2 })).sort((x, y) => (y.inGames >= 5) - (x.inGames >= 5) || y.v - x.v)[0];      // three games are too few to build a plan on, if there is something better
    if (next) { focus = startFocus(next.pattern, games, rules); news.push({ type: 'focus', pattern: next.pattern }); }
  }
  return { state: { focus, cleared }, news };
}

// After the sorting rules change: keep a focus that still means the same, measured the new way.
export function rebase(state, games, rules = RULES) {
  const redo = (pattern, until) => ratesFor(analysed(games).filter(g => g.endTime <= until).slice(-rules.window), pattern);
  const moved = p => p === 'endgame' || p === 'opening', f = state?.focus;
  return { focus: f && !moved(f.pattern) ? { ...f, baseline: redo(f.pattern, f.since) } : null,
    cleared: (state?.cleared || []).filter(c => !moved(c.pattern)).map(c => ({ ...c, baseline: redo(c.pattern, c.at) })) };
}

export function chooseFocus(state, pattern, games, rules = RULES) {
  return { cleared: (state.cleared || []).filter(c => c.pattern !== pattern), focus: startFocus(pattern, games, rules) };
}

export function queue(games, state, rules = RULES) {
  const skip = new Set([...(state.cleared || []).map(c => c.pattern), state.focus?.pattern]);
  return ranking(games, rules).filter(r => !PATTERNS[r.pattern].noFocus && !skip.has(r.pattern) && r.inGames >= rules.minCount);
}

// Do fast moves go wrong more often than considered ones?
export function speedInsight(games, rules = RULES) {
  let fast = 0, slow = 0, badFast = 0, badSlow = 0, threw = 0, low = 0, ev = 0;
  for (const g of analysed(games).slice(-rules.window)) {
    fast += g.analysis.stats.fast; slow += g.analysis.stats.timed - g.analysis.stats.fast;
    for (const e of g.analysis.events) {
      ev++; if (e.low) low++; if (e.threwWin) threw++;
      if (e.ply >= 10 && e.spent !== null && !e.low) e.fast ? badFast++ : badSlow++;
    }
  }
  return { fast, slow, badFast, badSlow, threw, low, events: ev,
    fastRate: fast ? badFast / fast : null, slowRate: slow ? badSlow / slow : null };
}
