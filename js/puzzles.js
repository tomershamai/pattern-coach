// Chooses what to train, and remembers how each question went.
import { Chess } from '../vendor/chess.js';
import { PATTERNS, play } from './core.js';

const SAFETY = ['hung_piece', 'bad_trade', 'left_undefended', 'walked_into_tactic', 'allowed_mate', 'lost_pawn', 'king_exposed', 'pawn_weak', 'bad_square'];
// Here nothing falls, so the question is "is it a good move?", not "is it safe?".
export const JUDGED = ['pawn_weak', 'bad_square'];
const ANGLE = { missed_capture: ['hangingPiece'], missed_tactic: ['fork', 'pin', 'skewer', 'discoveredAttack'], missed_mate: ['mateIn1', 'mateIn2'], passed_pawn: ['advancedPawn', 'promotion'], endgame: ['pawnEndgame', 'rookEndgame'], their_plan: ['defensiveMove'], initiative: ['quietMove', 'kingsideAttack'] };
const DAY = 86400e3, STEPS = [1, 3, 7, 21];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export async function loadLibrary() { return (await Promise.all(['puzzles', 'puzzles-2'].map(async f => (await fetch(new URL(`../data/${f}.json`, import.meta.url))).json()))).flat(); }

// Long calculation, quiet moves, defending and hard endgames: for strong players, from 1500 up (Lichess scale).
// [name, what it trains, the mistake whose rule fits]
export const DEEP = { calc: ['Long calculation', 'Four moves deep or more', 'missed_tactic'], quiet: ['Quiet moves', 'No check, no capture, and still the best', 'initiative'], defend: ['Hard defence', 'Find the only good answer', 'their_plan'], ending: ['Hard endgames', 'Exact moves with few pieces', 'endgame'] };
let deep = null;
export async function loadDeep() {
  return deep ||= (await (await fetch(new URL('../data/puzzles-deep.json', import.meta.url))).json()).map(([id, type, rating, from, first, rest]) => { const c = new Chess(from); play(c, first); return { id: 'li:' + id, source: 'library', kind: 'line', type, pattern: DEEP[type][2], rating, fen: c.fen(), last: [first.slice(0, 2), first.slice(2, 4)], line: rest.split(' ') }; });
}
// One kind of deep puzzle, near the player's level, easiest first.
export function deepSession(type, { items, deep, level, size = 6, now = Date.now() }) {
  const seen = new Map(items.map(i => [i.id, i])), l = deep.filter(q => q.type === type), due = l.filter(q => { const s = seen.get(q.id); return s && !s.done && s.due <= now; }).slice(0, 2), want = Math.max(1550, level);
  return [...due, ...l.filter(q => !seen.has(q.id)).map(q => [Math.abs(q.rating - want) + Math.random() * 120, q]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, size - due.length)].sort((a, b) => a.rating - b.rating);
}

// Your own costly moments, as questions.
export function ownItems(games) {
  const out = [];
  for (const g of games) for (const e of g.analysis?.events || [])
    out.push({ id: 'own:' + e.id, source: 'yours', pattern: e.pattern, kind: e.pattern === 'ignored_threat' ? 'threat' : 'fix', fen: e.fen, uci: e.uci, ev: e, game: g, squares: e.pattern === 'ignored_threat' ? null : undefined, time: g.endTime });
  return out;
}

// "Is this checkmate safe?" is not a question.
const mates = q => { if (!q.uci) return false; const c = new Chess(q.fen); try { play(c, q.uci); } catch { return false; } return c.isCheckmate(); };

export function buildSession(pattern, { games, items, library, extra = [], level = 700, size = 10, now = Date.now(), prefer = null, strong = false, deep = [] }) {
  const seen = new Map(items.map(i => [i.id, i]));
  const due = q => { const s = seen.get(q.id); return !s || (!s.done && s.due <= now); };
  const near = q => Math.abs((q.rating || 800) - level) + Math.random() * 150;
  const own = ownItems(games).filter(q => q.pattern === pattern && due(q)).sort((a, b) => (seen.has(b.id) - seen.has(a.id)) || b.time - a.time).slice(0, Math.ceil(size * .4));
  const pool = [...library, ...extra].filter(q => q.pattern === pattern && !own.some(o => o.id === q.id));
  const again = pool.filter(q => seen.has(q.id) && due(q)).slice(0, Math.min(3, size - own.length));
  const fresh = pool.filter(q => !seen.has(q.id)).sort((a, b) => near(a) - near(b));
  if (prefer) { const close = fresh.splice(0, 40), yes = [], no = []; for (const q of close) { let p = false; try { p = prefer(q); } catch { /* no reason found */ } (p ? yes : no).push(q); } fresh.unshift(...yes.slice(0, 4), ...no, ...yes.slice(4)); }
  let rest = size - own.length - again.length; const out = [...own, ...again];
  if (SAFETY.includes(pattern) || pattern === 'ignored_threat') {
    const pawn = q => new Chess(q.fen).get(q.uci.slice(0, 2)).type === 'p', fits = q => !JUDGED.includes(pattern) || pawn(q) === (pattern === 'pawn_weak');
    // Mix in "nothing wrong here" positions so the answer is never obvious.
    const calm = library.filter(q => q.calm === (pattern === 'ignored_threat' ? 'threat' : 'safe') && !seen.has(q.id) && fits(q) && !mates(q)).map(q => [near(q), q]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, strong ? Math.min(1, rest) : Math.min(rest, Math.max(size < 5 ? 1 : 3, Math.round(rest * 0.45))));
    out.push(...calm.map(q => ({ ...q, pattern }))); rest -= calm.length;
  }
  // Strong players: "is it safe?" is too easy. They look for the best move where the natural one fails, and calculate longer lines.
  if (strong) { const far = deep.filter(q => !seen.has(q.id)).map(q => [near(q), q]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, Math.min(3, Math.floor(rest / 2))); out.push(...far); rest -= far.length; }
  out.push(...fresh.slice(0, Math.max(0, rest)));
  if (out.length < size) out.push(...shuffle(pool.filter(q => seen.has(q.id) && !out.includes(q))).slice(0, size - out.length));
  return shuffle(out).slice(0, size).map(q => strong && q.kind === 'safe' && !q.calm && q.best ? { ...q, kind: 'fix', trap: true } : q);
}

export function grade(prev, id, right, now = Date.now()) {
  const step = right ? (prev?.step ?? -1) + (prev ? 1 : 2) : 0;
  return { id, step, seen: (prev?.seen || 0) + 1, right: (prev?.right || 0) + (right ? 1 : 0), last: now, done: right && step >= STEPS.length, due: now + STEPS[Math.min(step, STEPS.length - 1)] * DAY };
}

// Extra puzzles straight from Lichess, when online. The app works without them.
export async function fetchLichess(pattern, level) {
  const angles = ANGLE[pattern]; if (!angles) return [];
  const angle = angles[Math.floor(Math.random() * angles.length)], diff = level < 1050 ? 'easiest' : level < 1350 ? 'easier' : level < 1700 ? 'normal' : level < 2050 ? 'harder' : 'hardest';
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4000);
  try {
    const r = await fetch(`https://lichess.org/api/puzzle/batch/${angle}?nb=15&difficulty=${diff}`, { signal: ctl.signal });
    return r.ok ? fromLichess(await r.json(), pattern) : [];
  } catch { return []; } finally { clearTimeout(t); }
}
export function fromLichess(json, pattern) {
  const out = [];
  for (const { game, puzzle } of json.puzzles || []) try {
    const ch = new Chess(); const san = game.pgn.split(/\s+/).filter(s => !/^\d+\./.test(s)).slice(0, puzzle.initialPly + 1);
    san.forEach(s => ch.move(s)); const fen = ch.fen(), last = ch.history({ verbose: true }).at(-1);
    play(new Chess(fen), puzzle.solution[0]);
    out.push({ id: 'li:' + puzzle.id, source: 'lichess', kind: 'line', pattern, fen, last: last && [last.from, last.to], line: puzzle.solution, rating: puzzle.rating });
  } catch { /* skip anything that doesn't replay cleanly */ }
  return out;
}
export const trainable = Object.keys(PATTERNS).filter(p => !PATTERNS[p].noFocus);
