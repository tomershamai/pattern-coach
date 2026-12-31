// Two judgements, kept apart from the screens so they can be tested:
// when to ask someone to slow down in training, and when the coach asks a question during a bot game.
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };

// ---------- training: quick and wrong ----------
// answers: [{ t: seconds, right, shown: the answer was asked for }], oldest first.
// "Quick" follows the player: half the time they usually need to get one right, between 4 and 10 seconds. 6 until that is known.
export function quickLimit(answers) {
  const ok = answers.filter(a => a.right).map(a => a.t); return ok.length < 4 ? 6 : Math.round(Math.min(10, Math.max(4, median(ok) / 2)));
}
const rushed = (a, lim) => !a.shown && !a.right && a.t < lim;
// Being quick is fine, and so is being wrong. Two of the last three answers must be both, and the pop-up rests for five questions.
export function slowDown(answers, lastNudge = -99) {
  const n = answers.length, lim = quickLimit(answers); if (!n || n - lastNudge < 5) return null;
  const near = answers.slice(-3), bad = near.filter(a => rushed(a, lim));
  if (bad.length < 2 || !rushed(answers[n - 1], lim)) return null;
  return { wrong: bad.length, of: near.length, sec: Math.max(1, Math.round(bad.reduce((s, a) => s + a.t, 0) / bad.length)) };
}
// For the end of a set: does taking time help this player? Only said when the numbers show it.
export function paceNote(answers) {
  const real = answers.filter(a => !a.shown), lim = quickLimit(answers), q = real.filter(a => a.t < lim), s = real.filter(a => a.t >= lim), ok = l => l.filter(a => a.right).length;
  if (q.length < 3 || s.length < 3 || ok(s) / s.length - ok(q) / q.length < .25) return null;
  return { lim, quick: [ok(q), q.length], slow: [ok(s), s.length] };
}

// ---------- bot games: asking before a move counts ----------
const CHANCE = new Set(['missed_capture', 'missed_tactic', 'missed_mate', 'wrong_capture']);
export const askKind = pattern => (CHANCE.has(pattern) ? 'chance' : 'danger');
// The better the player checks, the less the coach asks. log: right or wrong, oldest first.
export function stage(log) {
  const good = k => log.length >= k && log.slice(-10).filter(Boolean).length >= 8; return good(25) ? 2 : good(10) ? 1 : 0;
}
// real: there is something to see. tense: it at least looks as if there could be. since: own moves since the last question.
export function shouldAsk({ real, tense, since, log = [], rnd = Math.random }) {
  const s = stage(log); if (real) return rnd() < [.9, .65, .4][s];
  return tense && since >= [3, 5, 8][s] && rnd() < [.4, .3, .2][s];               // safe moves too, or the question would give the answer away
}
