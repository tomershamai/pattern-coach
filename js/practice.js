// Practising an opening against someone who does not know the script.
// The opponent's moves come from human.js (what people of that rating play) and from your own games,
// never from Stockfish. Stockfish only judges your moves. Everything here is plain logic; the screen is practice-view.js.
import { Chess } from '../vendor/chess.js';
import { NAME, VAL, play, uciOf, other, flipTurn, seeSquare, winPct } from './core.js';
import { steps, head } from './openings.js';

export const key = fen => fen.split(' ').slice(0, 4).join(' ');

// ---------- who sits across the board ----------
// Chess.com to Lichess (the networks were trained there): 800 is about 1150, 1200 about 1455, 2300 about 2300 (ChessGoals comparison).
export const toLichess = r => Math.round(r < 800 ? 1150 - (800 - r) * .75 : r < 1200 ? 1150 + (r - 800) * .7625 : 1455 + (r - 1200) * .77);
export const fromLichess = r => Math.round(r < 1150 ? 800 - (1150 - r) / .75 : r < 1455 ? 800 + (r - 1150) / .7625 : 1200 + (r - 1455) / .77);
export const NETS = [1100, 1300, 1500, 1700, 1900];
// Below the weakest network, people's choices are more scattered. 1.25 fitted best on 958 moves by real opponents rated 340 to 430.
// Chosen characters: network, how scattered its choices are, how often it looks again for a blunder, and how unlikely a move may be.
// Each was fitted to real players of its rating on 720 positions: the same share of best moves, the same loss per move and as many big mistakes (docs/FINDINGS.md, 21).
// So nobody looks again any more: that made them play the computer's move far more often than people do.
export const CAST = { pip: [1100, 2.2, 0, .07], plume: [1100, 1.7, 0, .1], dana: [1100, 1.25, 0], pepper: [1100, 1.12, 0], omri: [1100, .95, 0], button: [1300, 1.1, 0], noa: [1300, .9, 0], salt: [1500, 1, 0], viktor: [1500, .85, 0], bolt: [1700, 1, 0], stone: [1700, .7, 0], tangle: [1900, 1, 0], tyrant: [1900, 1, 0], splice: [1900, 1, 0] };
// Keeps the human-like choices that lose nothing. Above 1900 there is no network of human moves, so stronger players are made this way.
export async function careful(people, fen, engine, tol = 8, nodes = 30000) {
  const v = await engine.moves(fen, 24, nodes), top = v.length ? winPct(v[0].score) : 0, ok = new Set(v.filter(x => top - winPct(x.score) < tol).map(x => x.uci)), k = people.filter(m => ok.has(m.uci));
  return k.length ? k : v[0] ? [{ ...people.find(m => m.uci === v[0].uci), uci: v[0].uci, san: play(new Chess(fen), v[0].uci).san, p: 1 }] : people;
}
// Stronger than the strongest network. They do not play the computer's first choice: among good moves, the one that people like most has the best chance.
// like: how much the human choice counts. tau: how fast a move loses its chance for every point of winning chance that it gives away.
// nodes: how far they look. It is short on purpose: they see a piece that hangs, and sometimes miss a long or quiet idea, like people.
export const STRONG = { tangle: { like: 1, tau: 8, nodes: 1500 }, tyrant: { like: 1.2, tau: 8, nodes: 3000 }, splice: { like: 1, tau: 5, nodes: 4000 } };
export async function blend(people, fen, engine, { like, tau, nodes }, rnd = Math.random) {
  const v = await engine.moves(fen, 10, nodes), win = v[0] ? winPct(v[0].score) : 0, far = win > 85 || win < 15, num = s => s.mate !== undefined ? (s.mate > 0 ? 3000 - s.mate * 50 : -3000 - s.mate * 50) : s.cp;
  if (!v.length) return people[0].uci;
  const l = v.map(x => { const lose = win - winPct(x.score) + (far ? (num(v[0].score) - num(x.score)) / 60 : 0); return { uci: x.uci, w: (people.find(m => m.uci === x.uci)?.p + .004 || .004) ** like * Math.exp(-lose / tau) }; });      // in a won or lost position the winning chance hardly moves, so material counts too
  return pickBy(l, x => x.w, rnd).uci;
}
export async function person(id, people, fen, engine, rnd = Math.random) {
  if (STRONG[id]) return blend(people, fen, engine, STRONG[id], rnd);
  const [, temp, care, low, tol, nodes] = CAST[id], l = rnd() < care ? await careful(people, fen, engine, tol, nodes) : people;
  return reply({ fen, people: l, temp, low, rnd }).uci;
}
export function level(games, pick) {
  if (CAST[pick]) return { rating: null, pick, strong: STRONG[pick], net: CAST[pick][0], temp: CAST[pick][1], care: CAST[pick][2], tol: CAST[pick][4], nodes: CAST[pick][5] };
  const r = [...games].sort((a, b) => b.endTime - a.endTime).slice(0, 20).map(g => +g.oppRating).filter(x => x > 0);
  if (!r.length) return { rating: null, net: 1100, temp: 1 };
  const rating = Math.round(r.reduce((a, b) => a + b, 0) / r.length), l = toLichess(rating);
  return { rating, strong: rating >= 2200 ? STRONG.splice : rating >= 2025 ? STRONG.tyrant : undefined, net: NETS.reduce((a, b) => (Math.abs(b - l) < Math.abs(a - l) ? b : a)), temp: l < 1000 ? 1.25 : 1, care: Math.max(0, Math.min(.6, (l - 1900) / 1000)) };
}

// ---------- what is known about the opening ----------
const maps = new Map();
export function tree(course) {                                                    // position -> course moves there
  if (maps.has(course.id)) return maps.get(course.id); const t = new Map();
  course.lines.forEach((_, i) => steps(course, i).forEach(s => { const k = key(s.fen), l = t.get(k) || []; if (!l.some(x => x.uci === s.uci)) l.push(s); t.set(k, l); }));
  maps.set(course.id, t); return t;
}
// Replies your real opponents played, by position.
export function met(games, color) {
  const out = new Map();
  for (const g of games.slice(-300)) {
    if (g.color !== color) continue;
    for (const m of head(g).moves) if (m.color !== color) { const k = key(m.before), o = out.get(k) || {}; o[uciOf(m)] = (o[uciOf(m)] || 0) + 1; out.set(k, o); }
  }
  return out;
}
// The moves that define the opening, e.g. e4 e5 Nf3 Nc6 d4 for the Scotch. Only starts that the course teaches.
export function entries(course) {
  return [course.match].flat().map(m => m.split(' ')).filter(m => course.lines.some(l => l.moves.split(' ').slice(0, m.length).join(' ') === m.join(' ')));
}

// ---------- choosing the opponent's move ----------
const pickBy = (a, w, rnd) => { let t = a.reduce((s, x) => s + w(x), 0) * rnd(); for (const x of a) { t -= w(x); if (t <= 0) return x; } return a.at(-1); };
//   people  [{ uci, san, p }] from human.js      own   { uci: times met in your own games }
//   book    course replies here                  mode  'book' stays in the course, 'leave' leaves it, 'free' anything natural
//   seen    { "position uci": 'ok' | 'bad' } so you meet new problems, and the ones that went wrong again
export function reply({ fen, people, own = {}, book = [], mode = 'free', temp = 1, seen = {}, rnd = Math.random, low = .12 }) {
  const n = Object.values(own).reduce((a, b) => a + b, 0), share = n / (n + 6), k = key(fen);
  let list = people.map(m => ({ ...m, p: Math.pow(m.p, 1 / temp) })); const z = list.reduce((a, m) => a + m.p, 0);
  list = list.map(m => ({ ...m, met: own[m.uci] || 0, book: book.some(b => b.uci === m.uci), p: (1 - share) * m.p / z + (n ? share * (own[m.uci] || 0) / n : 0) }));
  if (mode === 'book' && book.length) { const b = list.filter(m => m.book); return pickBy(b, m => m.p + .02, rnd); }
  let pool = mode === 'leave' ? list.filter(m => !m.book) : list; if (!pool.length) pool = list;
  const top = Math.max(...pool.map(m => m.p)); pool = pool.filter(m => m.p >= Math.max(low / 4, top * low) || m.p === top);   // nothing far-fetched
  return pickBy(pool, m => m.p * (mode === 'leave' ? { ok: .25, bad: 2 }[seen[k + ' ' + m.uci]] || 1 : 1), rnd);
}

// ---------- what a move does, in words. Only things that can be read off the board. ----------
const HOME = { w: '1', b: '8' }, list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
export function tells(fen, uci, mine) {
  const b = new Chess(fen), me = b.turn(), O = other(me), a = new Chess(fen), m = play(a, uci), out = { hit: [], arrows: [] }, yo = mine ? 'your' : 'their', op = mine ? 'their' : 'your';
  const done = (text, x = {}) => ({ text, ...out, ...x });
  if (a.isCheckmate()) return done('Checkmate.');
  // Real threats only: the piece could actually be won if it stayed there.
  // Out of check, old captures become possible again: then only the piece that moved makes a new threat.
  const f = flipTurn(a.fen()), F = f && new Chess(f), checked = b.inCheck(), byMe = s => !checked || F.moves({ verbose: true }).some(x => x.from === m.to && x.to === s), risk = F ? a.board().flat().filter(p => p && p.color === O && p.type !== 'k' && seeSquare(F, p.square) >= 1 && seeSquare(b, p.square) < 1 && byMe(p.square)).sort((x, y) => VAL[y.type] - VAL[x.type]) : [];
  const names = list(risk.slice(0, 2).map(p => `${op} ${NAME[p.type]} on ${p.square}`)), show = { hit: risk.slice(0, 2).map(p => p.square), threat: risk.length > 0 };
  const loose = seeSquare(a, m.to) >= 1;                                         // the piece that moved can itself be taken
  if (a.inCheck()) return done(risk.length ? `Check, and it attacks ${names}.` : loose ? 'Check.' : `Check. ${mine ? 'They' : 'You'} must answer it.`, { ...show, threat: true });
  if (m.piece === 'k' && !/^O-O/.test(m.san) && Number(fen.split(' ')[5]) <= 12 && fen.split(' ')[2].split('').some(x => x !== '-' && (x === x.toUpperCase()) === (me === 'w'))) return done(`${mine ? 'Your' : 'Their'} king moved, so ${mine ? 'you' : 'they'} can't castle any more.`);
  if (m.captured) return done(`It takes ${op} ${NAME[m.captured]}${m.isEnPassant?.() || m.flags.includes('e') ? ' with the special pawn move called en passant' : ` on ${m.to}`}${risk.length ? `, and now attacks ${names}` : ''}.`, { ...show, took: true });
  if (risk.length) return done(`It attacks ${names}.`, { ...show, arrows: [] });
  if (checked) return done(m.piece === 'k' ? `${mine ? 'Your' : 'Their'} king moves out of check.` : 'It blocks the check.');
  if (/^O-O/.test(m.san)) return done(mine ? 'Your king is safer now, and your rook can join the game.' : 'Their king is safer now, and their rook can join the game.');
  const was = flipTurn(fen); if (was && seeSquare(new Chess(was), m.from) >= 1 && !loose) return done(`${mine ? 'Your' : 'Their'} ${NAME[m.piece]} moves away from danger.`);
  const guards = b.board().flat().filter(p => p && p.color === me && !'k'.includes(p.type) && p.square !== m.from && seeSquare(new Chess(flipTurn(fen) || fen), p.square) >= 1 && flipTurn(fen) && seeSquare(a, p.square) < 1);
  if (guards.length) return done(`It protects ${yo} ${NAME[guards[0].type]} on ${guards[0].square}.`);
  const early = Number(fen.split(' ')[5]) <= 12, [fx, fy] = [m.from.charCodeAt(0), +m.from[1]];
  if (m.piece === 'q' && Number(fen.split(' ')[5]) <= 6 && !mine) return done('Their queen came out early. Bring out a piece that attacks the queen, and it must move again.');
  if ('nb'.includes(m.piece) && m.from[1] === HOME[me]) return done(`${mine ? 'It brings' : 'They bring'} out a new piece.`);
  if ('nb'.includes(m.piece) && early) return done(`${mine ? 'You moved' : 'They moved'} that ${NAME[m.piece]} a second time.`, { slow: true });
  if (m.piece === 'p') {
    const home = me === 'w' ? 2 : 7, up = me === 'w' ? 1 : -1, bis = [-1, 1].map(d => String.fromCharCode(fx + d) + HOME[me]).filter(s => 'cf'.includes(s[0]) && b.get(s)?.type === 'b' && b.get(s).color === me);
    const centre = 'de'.includes(m.to[0]) && '45'.includes(m.to[1]), way = s => { const d = fx - s.charCodeAt(0); return `${m.from[0]}${home}` === m.from && Math.abs(d) === 1 && fy === home; };
    const opens = bis.filter(way), shut = 'cf'.split('').map(c => c + HOME[me]).filter(s => { const q = b.get(s); if (q?.type !== 'b' || q.color !== me) return false; const d = m.to.charCodeAt(0) - s.charCodeAt(0), r = (+m.to[1] - +s[1]) * up; return Math.abs(d) === r && r === 2 && !b.get(String.fromCharCode(s.charCodeAt(0) + Math.sign(d)) + (+s[1] + up)); });
    if (centre) return done(`It puts a pawn in the centre${opens.length ? ` and opens the way for ${yo} bishop` : ''}.`);
    if (shut.length) return done(`It ${'de'.includes(m.to[0]) ? 'helps control the centre, but it ' : ''}blocks ${yo} bishop on ${shut[0]}.`);
    if (opens.length) return done(`It opens the way for ${yo} bishop on ${opens[0]}.`);
    if ('ah'.includes(m.to[0]) && early) return done('This is a slow move. It does not bring out a piece.', { slow: true });
    if ('cf'.includes(m.to[0]) && '45'.includes(m.to[1])) return done('It helps control the centre from the side.');
  }
  return done('');
}
// What is left of the usual opening jobs.
export function todo(fen, me) {
  const c = new Chess(fen), home = c.board().flat().filter(p => p && p.color === me && 'nb'.includes(p.type) && p.square[1] === HOME[me] && ('n' === p.type ? 'bg' : 'cf').includes(p.square[0])).length;
  const can = fen.split(' ')[2].split('').some(x => x !== '-' && (x === x.toUpperCase()) === (me === 'w')), castle = can && c.get('e' + HOME[me])?.type === 'k';
  return [home && `bring out ${home} more piece${home > 1 ? 's' : ''}`, castle && 'castle'].filter(Boolean);
}
