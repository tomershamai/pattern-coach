// What the numbers say about an opening, in words: how often it is played at a level, how it goes, what often goes wrong there.
import { Chess } from '../vendor/chess.js';
import { play, NAME } from './core.js';
import { COURSES, easy } from './openings.js';
import { STATS, LEVELS, COUNTED } from './opening-stats.js';
import { h, mini } from './ui.js';

const TOPS = [500, 800, 1100, 1400, 1700], SHORT = ['<500', '500', '800', '1100', '1400', '1700+'], DEEP = ['nimzo', 'qid', 'grunfeld', 'benoni', 'catalan'];
// Openings that the other player chooses: you do not pick them, you meet them.
const MEET = ['scandi', 'wsic', 'wfrench', 'wcaro', 'wpirc', 'walekhine', 'windian', 'wdutch', 'attack', 'antilondon', 'vsflank'];
// Never on the first screen: tricks that stop working, and openings for White that need one certain defence first.
const SKIP = ['queenattack', 'napoleon', 'portuguese', 'damiano', 'halloween', 'latvian', 'duras', 'englund', 'blackburne', 'rousseau', 'grob', 'kadas', 'caroadv', 'caroexch', 'fantasy', 'twoknightscaro', 'frenchadv', 'frenchexch', 'frenchtar', 'alapin', 'smithmorra', 'closedsic', 'grandprix', 'opensic', 'bowdler'];
export const bandOf = r => { const i = TOPS.findIndex(t => r < t); return i < 0 ? 5 : i; };
let chosen = null; export const band = ctx => chosen ?? bandOf(ctx.rating() || 700);
export const choose = b => { chosen = b; };
// Every opening the app knows, with how hard it is to learn (1 to 3).
const hardness = c => c.hard || (easy(c.id) ? 1 : DEEP.includes(c.id) ? 3 : 2);
export const ALL = COURSES.map(c => ({ ...c, hard: hardness(c) })).filter(c => STATS[c.id]);
export const often = s => { if (!s) return 'Almost never'; if (s >= 18000) return `${Math.round(s / 1e4)} in 10 games`; const n = 1e5 / s, u = n < 30 ? 1 : n < 100 ? 5 : n < 1000 ? 10 : n < 10000 ? 100 : 1000; return `1 in ${(Math.round(n / u) * u).toLocaleString('en')} games`; };
export const rarity = s => s >= 4000 ? 'Very common' : s >= 1000 ? 'Common' : s >= 300 ? 'Less common' : s >= 50 ? 'Rare' : 'Very rare';
export const EFFORT = [null, 'Easy to learn', 'Takes some study', 'Hard to learn'];

// Where an opening fits, as levels. fit: the lowest and highest level on its badge, where it is played most or goes well, never below what its difficulty asks.
// last: after this level hardly anyone plays it. An opening your opponent chooses has no right rating: its badge shows where you meet it.
const SUIT = {}; export function suits(c) {
  if (SUIT[c.id]) return SUIT[c.id]; const { s, d } = STATS[c.id], max = Math.max(...s), from = [0, 0, 1, 3][hardness(c)], all = s.map((x, i) => i), met = all.filter(i => s[i] >= 1000);
  if (MEET.includes(c.id) && met.length) return SUIT[c.id] = { lo: met[0], hi: met.at(-1), last: 5 };
  const ok = all.filter(i => i >= from && (d[i] ?? 0) > -3.5 && (s[i] >= max * .7 || s[i] >= max / 2 && (d[i] ?? 0) >= 2 || i > s.indexOf(max) && s[i] >= 2500 && (d[i] ?? 0) > -1.5)), use = ok.length ? ok : [Math.max(from, s.indexOf(max))], hi = use.at(-1);
  return SUIT[c.id] = { lo: use[0], hi, last: Math.max(hi, ...all.filter(i => (s[i] >= max / 2 || s[i] >= 1000) && (d[i] ?? 0) > -3.5)) };
}
export const range = c => { const { lo, hi } = suits(c); return lo === 0 && hi === 5 ? 'Any rating' : lo === 0 ? `Up to ${TOPS[hi]}` : hi === 5 ? `${TOPS[lo - 1]}+` : `${TOPS[lo - 1]}–${TOPS[hi]}`; };
// One short sentence about an opening and the player's own level: [words, tone], or null.
export function fits(ctx, c) {
  if (!ctx.rating()) return null; const b = bandOf(ctx.rating()), { lo, last } = suits(c), x = STATS[c.id], meet = MEET.includes(c.id);
  if (!meet && b < lo) return lo - b === 1 && hardness(c) < 3 ? ['A good next step for you', 'soon'] : hardness(c) === 1 ? ['You rarely need it yet', 'low'] : hardness(c) === 3 || b < 2 ? ['Too advanced for you now', 'far'] : ['Mostly for higher ratings', 'low'];
  if (!meet && b > last) return [hardness(c) === 1 ? 'Too simple for your rating' : 'Stronger players leave it behind', 'low'];
  if (!meet && x.e < 42) return ['Risky: it can go wrong fast', 'far'];
  if (!meet && (x.d[b] ?? 0) <= -3) return ['Often goes badly at your rating', 'far'];
  return best(c.color, b).includes(c.id) ? ['Goes well at your rating', 'good'] : null;
}
// Only the two best of the suggestions get that label. On every opening it would say nothing.
const BEST = {}; const best = (color, b) => BEST[color + b] ||= picks(color, b).flatMap(x => x[1]).filter(c => !MEET.includes(c.id) && (STATS[c.id].d[b] ?? 0) >= 1).sort((x, y) => STATS[y.id].d[b] - STATS[x.id].d[b]).slice(0, 2).map(c => c.id);
// For a hard opening that you play anyway: an easier one with the same colour and the same first move, if there is one.
export function instead(ctx, c, known = []) {
  const b = bandOf(ctx.rating() || 700), l = picks(c.color, b).flatMap(x => x[1]).filter(x => x.id !== c.id && !MEET.includes(x.id) && x.hard < 3 && !known.includes(x.id) && fits(ctx, x)?.[1] !== 'far');
  return l.filter(x => x.group === c.group).sort((x, y) => x.hard - y.hard)[0] || (c.color === 'w' || !['e4', 'd4'].includes(c.group) ? l.sort((x, y) => x.hard - y.hard)[0] : null) || null;
}
// What the first screen suggests for a level: [title, openings] blocks.
const top = (l, f, n) => l.map(c => [f(c), c]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]), by = b => (x, y) => STATS[y.id].s[b] - STATS[x.id].s[b];
export function picks(color, b) {
  const l = ALL.filter(c => c.color === color), w = color === 'w', inside = c => { const { lo, hi } = suits(c); return b >= lo && (b <= hi || STATS[c.id].s[b] >= 2000); };
  const own = l.filter(c => !MEET.includes(c.id) && !SKIP.includes(c.id) && inside(c) && STATS[c.id].e >= 42 && STATS[c.id].s[b] >= 150 && (STATS[c.id].d[b] ?? 0) > -3), f = c => Math.min(3, STATS[c.id].d[b] ?? 0) * .8 + Math.log10(STATS[c.id].s[b]) * 3 - c.hard * (b < 2 ? 2.4 : b < 4 ? 1.2 : 0) + (b > 3 && c.hard > 1 && STATS[c.id].s[b] >= Math.max(...STATS[c.id].s) * .9 ? 1.5 : 0);      // strong players: openings that people keep playing at their level
  return [[w ? 'Start with e4' : 'Against e4', top(own.filter(c => c.group === 'e4'), f, 4).sort(by(b))], [w ? 'Start with d4' : 'Against d4', top(own.filter(c => c.group === 'd4'), f, w ? 3 : 4).sort(by(b))], ['You will meet these often', l.filter(c => MEET.includes(c.id)).sort(by(b)).slice(0, 4)]].filter(x => x[1].length);
}
// The library: every list starts with the openings that people play most at the level.
export const SETS = {
  all: ['All', () => true], you: ['Right for me', (c, b) => { const { lo, last } = suits(c); return b >= lo && b <= last && STATS[c.id].e >= 42; }], easy: ['Easy to learn', c => c.hard === 1 && STATS[c.id].e >= 42],
  rare: ['Surprising', (c, b) => !MEET.includes(c.id) && STATS[c.id].s[b] < 600 && (STATS[c.id].d[b] ?? -1) > 1],
};
// Searching: accents, apostrophes, hyphens and move numbers do not matter, and every word may come from another place.
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\d+\s*\.+/g, ' ').replace(/['’‘`´.,]/g, '').replace(/[-–_/]/g, ' ').replace(/defense/g, 'defence').replace(/center/g, 'centre').replace(/\s+/g, ' ').trim();
const ALSO = { friedliver: 'fried liver', italian: 'giuoco piano', ruy: 'spanish', queenattack: 'scholars mate wayward queen', caro: 'caro', kid: 'kid', sicilian: 'sicilian', russian: 'petrov petroff', petrov: 'petroff russian', bdg: 'bdg', qg: 'queens gambit', e5: 'kings pawn', d4: 'queens pawn', bscandi: 'centre counter', kia: 'kia', vantkruijs: 'vant kruijs' };
const INDEX = ALL.map(c => ({ c, name: plain(c.name), text: plain([c.name, c.id, ALSO[c.id] || '', c.when, ...c.lines.map(l => l.v), ...[c.match].flat()].join(' ')) }));
export function search(q, color, b) {
  const w = plain(q).split(' ').filter(Boolean); if (!w.length) return [];
  const whole = w.join(' '), l = INDEX.filter(x => x.text.includes(whole) || w.every(y => (' ' + x.text).includes(' ' + y)));
  return l.map(x => [(x.name.includes(whole) ? 2 : 0) + (x.c.color === color ? 1 : 0), x.c]).sort((x, y) => y[0] - x[0] || STATS[y[1].id].s[b] - STATS[x[1].id].s[b]).map(x => x[1]);
}
export const shelf = (color, set, b) => ALL.filter(c => c.color === color && SETS[set][1](c, b)).sort(by(b));

// A small chart: one column for each level. Tapping a column shows that level.
function columns(s, b, pick) {
  const max = Math.max(...s); return h('div', { class: 'cols', role: 'group', 'aria-label': 'How often it is played, by level' }, s.map((x, i) => h('button', { 'aria-pressed': String(i === b), 'aria-label': `${LEVELS[i]}: ${often(x)}`, onclick: () => pick(i) }, h('i', { style: `height:${Math.max(4, Math.round(64 * x / max))}px` }), h('span', { class: 'num' }, SHORT[i]))));
}
// How often people go wrong there is only true for that exact position, so the page also says how rare the position is.
const WHY = pct => `In this exact position, ${pct >= 95 ? 'almost everyone plays this' : pct >= 15 ? `${Math.round(pct / 10)} of 10 players play this` : '1 of 10 players plays this'}.`;
const REACH = r => r >= 95 ? 'You get this position in almost every game with this opening.' : r >= 30 ? `You get this position in about ${Math.round(r / 10)} of 10 games with this opening.` : r >= 1 ? `You get this position in about 1 of ${r >= 15 ? Math.round(100 / r) : Math.round(100 / r / 5) * 5 || 5} games with this opening.` : r > 0 ? 'You do not get this position often: in fewer than 1 of 100 games with this opening.' : '';
// What the moves after the mistake cost, in pieces. lost: points for the side that made the mistake.
const COST = n => n >= 8 ? 'a queen' : n >= 5 ? 'a rook' : n >= 3 ? 'a piece' : n === 2 ? 'two pawns' : 'a pawn';
export function slip(c, [, who, before, u, pct, best, next, reach]) {
  const g = new Chess(); for (const x of before.split(' ')) play(g, x); const fen = g.fen(), bad = play(g, u).san, at = g.fen(), ans = next.split(' ')[0], good = new Chess(fen), better = play(good, best.split(' ')[0]).san, reply = play(new Chess(at), ans).san, me = who === 'me'; const end = new Chess(at), seq = next.split(' ').map(x => play(end, x)), took = seq[0].captured, what = took && took !== 'p' ? ` and take your ${NAME[took]}` : '', mate = end.isCheckmate() && seq.length > 1 ? `, and checkmate comes ${seq.length > 3 ? 'soon' : 'next move'}` : '';
  const worth = f => f.split(' ')[0].split('').reduce((n, x) => n + ({ p: -1, n: -3, b: -3, r: -5, q: -9, P: 1, N: 3, B: 3, R: 5, Q: 9 }[x] || 0), 0), bySide = new Chess(fen).turn() === 'w' ? 1 : -1, gone = [3, 4, 5].slice(0, 3).map(k => end.history({ verbose: true }).at(-k + 2)?.after).filter(Boolean).map(f => (worth(fen) - worth(f)) * bySide), lost = Math.min(...gone);      // the last positions must agree, so a trade that is not finished does not count
  const lose = mate || me && what || end.isCheckmate() ? '' : lost >= 1 ? me ? ` You lose ${COST(lost)}.` : ` You win ${COST(lost)}.` : me ? ' Your position gets much worse.' : ' You get a much better position.';
  return h('li', {}, mini(at, { color: c.color, move: u }), h('div', {}, h('strong', {}, me ? `You play ${bad}` : `They play ${bad}`), h('p', {}, me ? `They answer ${reply}${what}.${lose} Play ${better}, not ${bad}.` : reply.includes('#') ? `${reply.replace('#', '')} is checkmate.` : `Your best answer is ${reply}${mate}.${lose}`), h('p', { class: 'small quiet' }, `${WHY(pct)} ${REACH(reach || 0)}`)));
}
// The part of an opening's page that is about one level.
export function facts(ctx, c) {
  const S = STATS[c.id], box = h('div', { class: 'facts' }); if (!S) return box;
  const draw = () => {
    const b = band(ctx), own = ctx.rating() ? bandOf(ctx.rating()) : null, s = S.s[b], d = S.d[b], side = c.color === 'w' ? 'White' : 'Black', avg = c.color === 'w' ? 52 : 48, best = S.s.indexOf(Math.max(...S.s)), grp = b < 3 ? 0 : b < 5 ? 1 : 2, l = S.m.filter(m => m[0] === grp && m[5].split(' ')[0] !== m[3]), them = l.filter(m => m[1] === 'them'), me = l.filter(m => m[1] === 'me');
    const n = c.lines.length, mv = Math.max(...c.lines.map(x => x.why.length));
    const res = d === null ? ['Not enough games', 'Too few people play it here to say if it goes well.'] : [d >= 3 ? 'Very good results' : d >= 1.5 ? 'Good results' : d > -1.5 ? 'Normal results' : d > -3 ? 'Weak results' : 'Bad results', `${side} scores ${Math.round(avg + d)}%. Usually ${side} scores ${avg}% at this level.`];
    const fact = (t, x, cls = '') => h('div', {}, h('strong', { class: cls }, t), h('span', {}, x));
    box.replaceChildren(h('h2', {}, b === own ? 'At your level' : 'At this level'), h('p', { class: 'small quiet' }, `Players rated ${LEVELS[b].toLowerCase()}. Tap a column to see another level.`), columns(S.s, b, i => { choose(i); draw(); }),
      h('div', { class: 'known' }, fact(rarity(s), `${often(s)}. ${best === b ? 'It is most popular at this level.' : `It is most popular ${best % 5 ? 'at ' : ''}${LEVELS[best].toLowerCase()}.`}`), fact(res[0], res[1], d >= 1.5 ? 'win' : d !== null && d <= -1.5 ? 'mark' : ''), fact(EFFORT[hardness(c)], `${n} variations, with up to ${mv} moves of yours.`), S.e < 42 ? fact('Risky', 'With perfect play, your opponent gets the better position.', 'mark') : null),
      ...[them.length ? [h('h2', {}, 'Mistakes you can punish'), h('ul', { class: 'slips' }, them.map(x => slip(c, x)))] : [], me.length ? [h('h2', {}, 'Mistakes to avoid'), h('ul', { class: 'slips' }, me.map(x => slip(c, x)))] : []].flat(),
      h('details', { class: 'words' }, h('summary', {}, 'About these numbers'), h('p', { class: 'small' }, `They come from ${(COUNTED / 1e6).toFixed(1)} million rated games on Lichess in December 2026. The ratings are converted to the Chess.com scale, so they are not exact, mostly for the lowest levels. The ratings next to an opening show where it is played most or goes well. Openings that are hard to learn start higher. They are advice, not a rule. A draw counts as half a win. A good result does not prove that the opening is the reason.`)));
  };
  draw(); return box;
}
