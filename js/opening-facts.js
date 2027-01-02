// What the numbers say about an opening, in words: how often it is played at a level, how it goes, what often goes wrong there.
import { Chess } from '../vendor/chess.js';
import { play, NAME } from './core.js';
import { COURSES, easy } from './openings.js';
import { STATS, LEVELS, COUNTED } from './opening-stats.js';
import { h, mini } from './ui.js';

const TOPS = [500, 800, 1100, 1400, 1700], SHORT = ['<500', '500', '800', '1100', '1400', '1700+'], DEEP = ['nimzo', 'qid', 'grunfeld', 'benoni', 'catalan'];
// Openings that the other player chooses: you do not pick them, you meet them.
const MEET = ['scandi', 'wsic', 'wfrench', 'wcaro', 'wpirc', 'walekhine', 'windian', 'wdutch', 'attack', 'antilondon', 'vsflank'];
// Never in "For your level": tricks that stop working, and openings for White that need one certain defence first.
const SKIP = ['queenattack', 'napoleon', 'portuguese', 'damiano', 'halloween', 'latvian', 'duras', 'englund', 'blackburne', 'rousseau', 'grob', 'kadas', 'caroadv', 'caroexch', 'fantasy', 'twoknightscaro', 'frenchadv', 'frenchexch', 'frenchtar', 'alapin', 'smithmorra', 'closedsic', 'grandprix', 'opensic', 'bowdler'];
export const bandOf = r => { const i = TOPS.findIndex(t => r < t); return i < 0 ? 5 : i; };
let chosen = null; export const band = ctx => chosen ?? bandOf(ctx.rating() || 700);
export const choose = b => { chosen = b; };
// Every opening the app knows, with how hard it is to learn (1 to 3).
export const ALL = COURSES.map(c => ({ ...c, hard: c.hard || (easy(c.id) ? 1 : DEEP.includes(c.id) ? 3 : 2) })).filter(c => STATS[c.id]);
export const often = s => { if (!s) return 'Almost never'; if (s >= 18000) return `${Math.round(s / 1e4)} in 10 games`; const n = 1e5 / s, u = n < 30 ? 1 : n < 100 ? 5 : n < 1000 ? 10 : n < 10000 ? 100 : 1000; return `1 in ${(Math.round(n / u) * u).toLocaleString('en')} games`; };
export const rarity = s => s >= 4000 ? 'Very common' : s >= 1000 ? 'Common' : s >= 300 ? 'Less common' : s >= 50 ? 'Rare' : 'Very rare';
export const EFFORT = [null, 'Easy to learn', 'Takes some study', 'Hard to learn'];

// Sets of the library. Each returns [title, openings] blocks.
const top = (l, f, n) => l.map(c => [f(c), c]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
export const SETS = {
  mine: ['For your level', 'Simple openings that go well at this level.', (l, b) => {
    const own = l.filter(c => !MEET.includes(c.id) && !SKIP.includes(c.id) && STATS[c.id].e >= 42 && c.hard <= (b < 2 ? 1 : b < 4 ? 2 : 3) && STATS[c.id].s[b] >= 150 && (STATS[c.id].d[b] ?? 0) > -3), f = c => Math.min(6, STATS[c.id].d[b] ?? 0) * .8 + Math.log10(STATS[c.id].s[b]) * 2 - c.hard * 1.2, w = l[0]?.color === 'w';
    return [[w ? 'Start with e4' : 'Against e4', top(own.filter(c => c.group === 'e4'), f, w ? 5 : 4)], [w ? 'Start with d4' : 'Against d4', top(own.filter(c => c.group === 'd4'), f, w ? 3 : 4)], ['You will meet these often', top(l.filter(c => MEET.includes(c.id)), c => STATS[c.id].s[b], 4)]];
  }],
  common: ['Common', 'What people play most at this level.', (l, b) => [['', top(l, c => STATS[c.id].s[b], 20)]]],
  rare: ['Rare', 'Your opponents do not know these well, and they still go well for you.', (l, b) => [['', top(l.filter(c => !MEET.includes(c.id) && STATS[c.id].s[b] < 600 && (STATS[c.id].d[b] ?? -1) > 1 && STATS[c.id].e >= 33), c => STATS[c.id].d[b], 15)]]],
  easy: ['Easy', 'Few moves to remember and a clear plan.', (l, b) => [['', top(l.filter(c => c.hard === 1 && !MEET.includes(c.id) && STATS[c.id].e >= 42), c => STATS[c.id].s[b], 30)]]],
  all: ['All', '', l => [['', [...l].sort((a, b) => a.name.localeCompare(b.name))]]],
};

// A small chart: one column for each level. Tapping a column shows that level.
function columns(s, b, pick) {
  const max = Math.max(...s); return h('div', { class: 'cols', role: 'group', 'aria-label': 'How often it is played, by level' }, s.map((x, i) => h('button', { 'aria-pressed': String(i === b), 'aria-label': `${LEVELS[i]}: ${often(x)}`, onclick: () => pick(i) }, h('i', { style: `height:${Math.max(4, Math.round(64 * x / max))}px` }), h('span', { class: 'num' }, SHORT[i]))));
}
const WHY = pct => pct >= 95 ? 'Almost everyone plays this' : pct >= 15 ? `${Math.round(pct / 10)} of 10 players do this` : '1 of 10 players does this';
function slip(c, [, who, before, u, pct, best, next]) {
  const g = new Chess(); for (const x of before.split(' ')) play(g, x); const fen = g.fen(), bad = play(g, u).san, at = g.fen(), ans = next.split(' ')[0], good = new Chess(fen), better = play(good, best.split(' ')[0]).san, reply = play(new Chess(at), ans).san, me = who === 'me'; const end = new Chess(at), seq = next.split(' ').map(x => play(end, x)), took = seq[0].captured, what = took && took !== 'p' ? ` and take your ${NAME[took]}` : '', mate = end.isCheckmate() && seq.length > 1 ? `, and checkmate comes ${seq.length > 3 ? 'soon' : 'next move'}` : '';
  return h('li', {}, mini(at, { color: c.color, move: u }), h('div', {}, h('strong', {}, me ? `You play ${bad}` : `They play ${bad}`), h('p', { class: 'small quiet' }, `${WHY(pct)}.`), h('p', {}, me ? `They answer ${reply}${what}. Play ${better}, not ${bad}.` : reply.includes('#') ? `${reply.replace('#', '')} is checkmate.` : `Your best answer is ${reply}${mate}.`)));
}
// The part of an opening's page that is about one level.
export function facts(ctx, c) {
  const S = STATS[c.id], box = h('div', { class: 'facts' }); if (!S) return box;
  const draw = () => {
    const b = band(ctx), own = ctx.rating() ? bandOf(ctx.rating()) : null, s = S.s[b], d = S.d[b], side = c.color === 'w' ? 'White' : 'Black', avg = c.color === 'w' ? 52 : 48, best = S.s.indexOf(Math.max(...S.s)), grp = b < 3 ? 0 : b < 5 ? 1 : 2, l = S.m.filter(m => m[0] === grp), them = l.filter(m => m[1] === 'them'), me = l.filter(m => m[1] === 'me');
    const n = c.lines.length, mv = Math.max(...c.lines.map(x => x.why.length));
    const res = d === null ? ['Not enough games', 'Too few people play it here to say if it goes well.'] : [d >= 3 ? 'Very good results' : d >= 1.5 ? 'Good results' : d > -1.5 ? 'Normal results' : d > -3 ? 'Weak results' : 'Bad results', `${side} scores ${Math.round(avg + d)}%. Usually ${side} scores ${avg}% at this level.`];
    const fact = (t, x, cls = '') => h('div', {}, h('strong', { class: cls }, t), h('span', {}, x));
    box.replaceChildren(h('h2', {}, b === own ? 'At your level' : 'At this level'), h('p', { class: 'small quiet' }, `Players rated ${LEVELS[b].toLowerCase()}. Tap a column to see another level.`), columns(S.s, b, i => { choose(i); draw(); }),
      h('div', { class: 'known' }, fact(rarity(s), `${often(s)}. ${best === b ? 'It is most popular at this level.' : `It is most popular ${best % 5 ? 'at ' : ''}${LEVELS[best].toLowerCase()}.`}`), fact(res[0], res[1], d >= 1.5 ? 'win' : d !== null && d <= -1.5 ? 'mark' : ''), fact(EFFORT[c.hard ?? ALL.find(x => x.id === c.id).hard], `${n} variations, with up to ${mv} moves of yours.`), S.e < 42 ? fact('Risky', 'With perfect play, your opponent gets the better position.', 'mark') : null),
      ...[them.length ? [h('h2', {}, 'Mistakes you can punish'), h('ul', { class: 'slips' }, them.map(x => slip(c, x)))] : [], me.length ? [h('h2', {}, 'Mistakes to avoid'), h('ul', { class: 'slips' }, me.map(x => slip(c, x)))] : []].flat(),
      h('details', { class: 'words' }, h('summary', {}, 'About these numbers'), h('p', { class: 'small' }, `They come from ${(COUNTED / 1e6).toFixed(1)} million rated games on Lichess in December 2026. The ratings are converted to the Chess.com scale, so they are not exact, mostly for the lowest levels. A draw counts as half a win. A good result does not prove that the opening is the reason.`)));
  };
  draw(); return box;
}
