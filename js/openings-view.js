// Learn an opening by following arrows, repeat it from memory, then practise it (practice-view.js).
import { play } from './core.js';
import { Chess } from '../vendor/chess.js';
import { PLANS } from './plans.js';
import { COURSES, steps, lineId, mastery, record, alsoRight, branches, shared } from './openings.js';
import { practise } from './practice-view.js';
import { loadNet } from './human.js';
import { level } from './practice.js';
import { BOTS } from './bot.js';
import { ALL, SETS, shelf, search, picks, facts, fits, instead, range, band, bandOf, choose, often } from './opening-facts.js';
import { STATS, LEVELS } from './opening-stats.js';
import { h, drop, plural, show, showFit, board, sq2, talk, acts, pawn, cheer } from './ui.js';

const pips = (n, of) => h('span', { class: 'pips', role: 'img', 'aria-label': `${n} of ${of} lessons known` }, Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'on' : '' })));
// For the plan of the day: an opening you began, else the one you score worst with, else the one you play most.
export async function nextOpening(ctx) {
  const st = (await ctx.S.store.get('openings')) || {}, seen = c => c.lines.filter((_, i) => st[lineId(c, i)]).length, open = COURSES.filter(c => mastery(st, c) < c.lines.length), rows = open.filter(c => fits(ctx, c)?.[1] !== 'far').map(c => ({ c, r: record(c, ctx.scoped()) }));
  const begun = open.filter(c => seen(c)).sort((a, b) => seen(b) - seen(a))[0], weak = rows.filter(x => x.r.n >= 5).sort((a, b) => a.r.won / a.r.n - b.r.won / b.r.n)[0], most = rows.filter(x => x.r.n).sort((a, b) => b.r.n - a.r.n)[0], c = begun || weak?.c || most?.c || picks('w', bandOf(ctx.rating() || 700))[0][1].find(c => open.some(x => x.id === c.id)) || open[0];
  return c && { name: c.name, start: () => learn(ctx, c, { guided: seen(c) < c.lines.length }) };
}
let side = 'w', set = 'all', find = '', from = null;                               // colour, list and search words of the library; from: where in the library you were
const badge = c => h('span', { class: 'elo', 'aria-label': `For ratings: ${range(c)}` }, range(c));
const sides = draw => h('div', { class: 'sides', role: 'group', 'aria-label': 'Your colour' }, [['w', 'With White'], ['b', 'With Black']].map(([c, t]) => h('button', { 'aria-pressed': String(side === c), onclick: () => { side = c; draw(); } }, pawn(c), t)));
// One opening in a list: its name and first moves, what it means for you, the ratings it suits, how often people play it.
const row = (ctx, st, c, b, go) => { const known = mastery(st, c), fit = fits(ctx, c); return h('li', {}, h('button', { class: 'item op', onclick: go }, pawn(c.color), h('span', { class: 'who' }, h('strong', {}, c.name), h('span', {}, c.when), fit ? h('span', { class: 'fit-' + fit[1] }, fit[0]) : null), h('span', { class: 'r' }, badge(c), h('span', { class: 'num' }, often(STATS[c.id].s[b])), known ? pips(known, c.lines.length) : null))); };
export async function openingsHome(ctx) {
  const st = (await ctx.S.store.get('openings')) || {}; if (ctx.S.view !== 'openings') return; from = null; choose(null);
  loadNet(level(ctx.scoped(), ctx.S.set.partner).net).catch(() => {});            // so Practice also works offline later
  const rows = COURSES.map(c => ({ c, r: record(c, ctx.scoped()) })), me = ctx.rating(), b = band(ctx);
  // Worst results first, as long as there are enough games to say anything.
  const hard = c => fits(ctx, c)?.[1] === 'far', weak = rows.filter(x => x.r.n >= 5 && x.r.won * 2 < x.r.n && !hard(x.c) && mastery(st, x.c) < x.c.lines.length).sort((a, b) => a.r.won / a.r.n - b.r.won / b.r.n)[0], yours = rows.filter(x => x.r.n >= 2).sort((a, b) => b.r.n - a.r.n);
  const mine = ({ c, r }) => h('li', {}, h('button', { class: 'item op', onclick: () => course(ctx, c) }, pawn(c.color), h('span', { class: 'who' }, h('strong', {}, c.name), h('span', {}, `You won ${r.won} of ${plural(r.n, 'game')}`), hard(c) ? h('span', { class: 'fit-far' }, fits(ctx, c)[0]) : weak?.c === c ? h('span', { class: 'fit-good' }, 'Start here') : null), h('span', { class: 'r' }, badge(c), pips(mastery(st, c), c.lines.length))));
  const mineBox = h('div'), few = all => mineBox.replaceChildren(h('ul', { class: 'list' }, (all ? yours : yours.slice(0, 3)).map(mine)), !all && yours.length > 3 ? h('button', { class: 'link', onclick: () => few(true) }, `Show all ${yours.length}`) : ''); few(yours.length < 5);
  // You play something that is hard at your rating: one easier opening to try, with the reason.
  const why = c => fits(ctx, c)[0].replace(/^./, x => x.toLowerCase()), tough = yours.find(x => hard(x.c)), easier = tough && instead(ctx, tough.c, yours.filter(x => !hard(x.c)).map(x => x.c.id));
  const swap = easier ? h('p', { class: 'swap' }, `${tough.c.name}: ${why(tough.c)}. Try this one for a while: `, h('button', { class: 'link', onclick: () => course(ctx, easier) }, easier.name)) : tough ? h('p', { class: 'swap' }, `${tough.c.name}: ${why(tough.c)}. Your other openings are easier to learn first.`) : null;
  const box = h('div'), draw = () => box.replaceChildren(sides(draw), ...picks(side, b).flatMap(([t, l]) => [h('h3', { class: 'sub' }, t), h('ul', { class: 'list' }, l.map(c => row(ctx, st, c, b, () => course(ctx, c))))])); draw();
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Openings'), yours.length ? [h('h2', { style: 'margin-top:1rem' }, 'Your openings'), mineBox, swap] : null,
    h('h2', {}, me ? 'Openings for your rating' : 'Good openings to start with'), me ? h('p', { class: 'small quiet' }, `Your rating is about ${me}. The numbers next to an opening show the ratings where it fits best.`) : null, box,
    h('button', { class: 'wide more', onclick: () => library(ctx) }, `More openings (${ALL.length})`)));
}
// Every opening, the most played ones first.
async function library(ctx) {
  ctx.redraw = () => library(ctx); const st = (await ctx.S.store.get('openings')) || {}, top = from, box = h('div'), tabs = h('div'), sets = h('div', { class: 'sets', role: 'group', 'aria-label': 'Which openings' }), about = h('p', { class: 'small quiet' });
  const lv = drop({ label: 'Level of the players', list: LEVELS.map((t, i) => [String(i), 'Players rated ' + t.toLowerCase()]), art: i => h('span', { class: 'rungs', 'aria-hidden': 'true' }, LEVELS.map((_, j) => h('i', { class: j <= +i ? 'on' : '' }))), now: () => String(band(ctx)), pick: i => { choose(+i); draw(); } }), seek = h('input', { type: 'text', placeholder: 'Search by name or moves', 'aria-label': 'Search by name or moves', value: find, oninput: () => { find = seek.value; list(); } });
  const open = c => () => { from = scrollY; course(ctx, c); };
  const list = () => { const b = band(ctx), q = find.trim(), l = q ? search(q, side, b) : shelf(side, set, b); sets.hidden = tabs.hidden = !!q;
    about.textContent = q ? `${plural(l.length, 'opening')} found, for White and for Black.` : `${plural(l.length, 'opening')}. The most played ones at this level come first.`; about.hidden = !l.length; box.replaceChildren(l.length ? h('ul', { class: 'list' }, l.map(c => row(ctx, st, c, b, open(c)))) : h('p', {}, q ? 'I found no opening with this name or these moves. Try a shorter name, like "Sicilian", or the first moves, like "e4 c5".' : 'There is nothing in this list at this level.')); };
  const draw = () => { tabs.replaceChildren(sides(draw)); sets.replaceChildren(...Object.entries(SETS).map(([k, [t]]) => h('button', { 'aria-pressed': String(set === k), onclick: () => { set = k; draw(); } }, t))); list(); };
  lv.classList.add('rated');   draw(); show(h('div', { class: 'narrow' }, h('button', { class: 'link', onclick: () => ctx.go('openings') }, 'Back'), h('h1', {}, 'All openings'), tabs, lv, sets, seek, about, box)); scrollTo(0, top || 0);
}
export async function course(ctx, c) {
  ctx.redraw = () => course(ctx, c);
  const st = (await ctx.S.store.get('openings')) || {}, pr = ((await ctx.S.store.get('practice')) || {})[c.id], lv = level(ctx.scoped(), ctx.S.set.partner), foe = BOTS.find(b => b.id === lv.pick), r = record(c, ctx.scoped()), l = r.left[0], ply = [c.match].flat()[0].split(' ').length, at = steps(c, 0)[ply > 4 && c.lines[0].moves.split(' ').length > ply ? ply - 1 : steps(c, 0).length - 1], b = board(at.after, { color: c.color, last: ply > 4 ? sq2(at.uci) : undefined, label: `A position from the ${c.name}` });
  const fit = fits(ctx, c), known = c.lines.filter((_, i) => st[lineId(c, i)]).length, all = c.lines.length;
  show(h('button', { class: 'link', onclick: () => from === null ? ctx.go('openings') : library(ctx) }, from === null ? 'Openings' : 'All openings'), h('div', { class: 'split' }, h('div', {}, h('h1', {}, c.name), h('p', { class: 'suit' }, badge(c), fit ? h('span', { class: 'fit-' + fit[1] }, fit[0]) : null), h('p', { class: 'habit' }, c.idea), b.el),
    h('div', { class: 'under' }, h('button', { class: (known === all ? '' : 'main ') + 'wide', onclick: () => learn(ctx, c, { guided: known < all }) }, !known ? 'Learn' : known < all ? 'Continue learning' : 'Play without arrows'),
      h('button', { class: (known === all ? 'main ' : '') + 'wide', style: 'margin-top:8px', onclick: () => practise(ctx, c, () => course(ctx, c)) }, 'Practice'),
      h('p', { class: 'small quiet', style: 'margin:8px 0 0' }, pr ? `You practised ${plural(pr.n, 'time')}. ${pr.clean} of them without a big mistake or a hint. ` : 'Your opponent also plays moves that are not in the lesson, like in real games. ', foe ? `You play against ${foe.name}, level ${foe.level}. ` : lv.rating ? `They play like your real opponents, rated about ${lv.rating}. ` : '', h('button', { class: 'link', onclick: () => ctx.go('settings') }, 'Change')),
      r.n ? h('p', { style: 'margin-top:16px' }, `You won ${r.won} of ${plural(r.n, 'game')}.`, l && l.n > 1 ? ` In ${l.n} games, you played ${l.what} (move ${l.move}).` : '') : null,
      h('h2', {}, 'Your plan after the opening'), h('p', { class: 'plan' }, PLANS[c.id][0]), h('p', { class: 'small quiet' }, `This is the plan for ${c.lines[0].v}. Each variation ends with its own plan.`),
      h('h2', {}, 'Variations'), h('p', { class: 'small quiet' }, 'The opening splits where a player can choose. "Learn" takes you through all of it, one variation after another. You can also tap one.'), map(c, st, i => learn(ctx, c, { guided: !st[lineId(c, i)], only: i })),
      more(ctx, c))));
  scrollTo(0, 0);
}
// The numbers wait behind one tap: the page is for learning first.
function more(ctx, c) { const d = h('details', { class: 'more', ontoggle: () => { if (d.open && d.childElementCount < 2) d.append(facts(ctx, c)); } }, h('summary', {}, 'Common mistakes and numbers')); return d; }
// The tree of a course: the shared moves, then one branch for every answer.
function map(c, st, open) {
  const chip = (n) => { const s = steps(c, n.ids[0])[n.from]; return h('b', { class: 'mv ' + (n.from % 2 ? 'dark' : 'lite') }, s.san); };
  const draw = n => n.kids.length ? h('li', { class: 'fork' }, h('div', { class: 'row' }, chip(n), h('span', { class: 'small quiet' }, steps(c, n.ids[0]).slice(n.from + 1, n.to).map(s => s.san).join(' '))), h('ul', {}, n.kids.map(draw)))
    : h('li', {}, h('button', { class: 'row leaf', onclick: () => open(n.line) }, chip(n), h('span', { class: 'who' }, h('strong', {}, c.lines[n.line].v), h('span', {}, c.lines[n.line].name)), pips(Math.min(2, st[lineId(c, n.line)]?.ok || 0), 2)));
  const r = branches(c).root; return h('ul', { class: 'tree' }, r.to ? draw(r) : h('li', { class: 'fork' }, h('div', { class: 'row' }, 'They can start in different ways'), h('ul', {}, r.kids.map(draw))));
}
// Learning an opening as one journey. Guided: arrows, branch after branch, going back only to where they split.
// Not guided: from move 1, and the opponent picks a branch without telling you.
function learn(ctx, c, { guided = true, only = null } = {}) {
  const T = branches(c), b = board(steps(c, 0)[0].fen, { color: c.color, live: true }), side = h('div', { class: 'under' }), bar = h('div', { class: 'dots', 'aria-hidden': 'true' }), title = h('span', { class: 'mid' }, c.name);
  let all = {}, i = 0, st = [], k = 0, k0 = 0, miss = 0; const mineTurn = p => (p % 2 === 0) === (c.color === 'w');
  const on = () => b.el.isConnected, seen = j => !!all[lineId(c, j)], score = j => all[lineId(c, j)]?.ok || 0, wait = (f, ms) => setTimeout(() => on() && f(), ms);
  showFit(h('div', { class: 'top' }, h('button', { class: 'link', onclick: () => course(ctx, c) }, 'Back'), title, h('span')), h('div', { class: 'split' }, h('div', { class: 'left' }, bar, b.el), side));
  const last = () => k ? sq2(st[k - 1].uci) : undefined, nodeAt = () => { let n = T.root; for (;;) { if (n.to === k && n.kids.length) return n; const x = n.kids.find(y => y.ids.includes(i)); if (!x || n.to > k) return null; n = x; } };
  const say = (big, small, cls = '') => side.replaceChildren(h('div', { class: cls }, talk(big, small, { tone: cls === 'ok' ? 'good' : cls === 'no' ? 'bad' : '' })));
  const dots = () => { const mine = st.slice(k0).filter(s => s.mine).length, n = st.slice(k0, k).filter(s => s.mine).length; bar.replaceChildren(...Array.from({ length: mine }, (_, j) => h('i', { class: j < n ? 'y' : j === n ? 'now' : '' }))); };
  const named = () => { title.textContent = T.order.every(j => j === i || shared(c, i, j) < k) ? c.lines[i].v : c.name; };   // the variation has a name once no other line is possible
  const either = a => a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' or ' + a.at(-1), called = n => { const x = n.kids.find(y => y.ids.includes(i)); return x && !x.kids.length ? ` This is called: ${c.lines[i].v}.` : ''; };
  const arrowsTo = n => n.kids.map(x => [steps(c, x.ids[0])[n.to].uci, x.ids.includes(i) ? 'green' : 'blue']).sort((x, y) => (x[1] === 'green') - (y[1] === 'green'));   // the next one is drawn on top

  function begin(j, at) { i = j; st = steps(c, i); k = k0 = at; miss = 0; dots(); named(); b.set(at ? st[at - 1].after : st[0].fen, { last: last() }); }
  function next() {                                                               // the next branch not seen yet
    const j = only ?? T.order.find(x => !seen(x)), known = T.order.filter(x => seen(x) && x !== j);
    if (!known.length) { begin(j, 0); say('Follow the arrows', c.idea); return wait(step, 900); }
    const at = Math.max(...known.map(x => shared(c, j, x))), twin = known.find(x => shared(c, j, x) === at), san = steps(c, j)[at].san, other = steps(c, twin)[at]?.san, no = Math.floor(at / 2) + 1;
    begin(j, at); const n = nodeAt();
    say(`Back to move ${no}`, `${mineTurn(at) ? `You can also play ${san} here, not only ${other}. Let's see what happens.` : `Now let's see what happens if they play ${san}, not ${other}.`}${n ? called(n) : ''}`);
    b.set(k ? st[k - 1].after : st[0].fen, { last: last(), arrows: n ? arrowsTo(n) : [[st[k].uci, 'green']] }); side.append(acts(h('button', { class: 'main', onclick: mineTurn(at) ? step : theirs }, 'Continue')));
  }
  function theirs() { const s = st[k]; b.set(s.fen, { last: last() }); wait(() => { k++; b.set(s.after, { last: sq2(s.uci) }); named(); wait(step, 380); }, 420); }
  function step() {
    if (!on()) return; dots(); named(); if (k >= st.length) return end();
    const s = st[k];
    if (!s.mine) {
      const n = guided && (k > k0 || !k) && nodeAt();
      if (n && n.kids.some(x => !x.ids.some(seen) && !x.ids.includes(i))) {      // first time at a split: look at all their answers
        say(`Here your opponent can choose: ${either(n.kids.map(x => steps(c, x.ids[0])[n.to].san))}`, `First, let's see what happens if they play ${s.san}.${called(n)}`); b.set(s.fen, { last: last(), arrows: arrowsTo(n) });
        return side.append(acts(h('button', { class: 'main', onclick: theirs }, 'Continue')));
      }
      if (!k) say(guided ? 'Follow the arrows' : 'Play without arrows', guided ? c.idea : 'They choose the variation. Find your answers.'); return theirs();
    }
    let shown = guided;
    const ask = (head, body) => {
      head ? say(head, body) : say(shown ? s.why : 'Your move', shown ? s.san : k ? `They played ${st[k - 1].san}.` : 'Start the opening.');
      b.set(s.fen, { last: last(), arrows: shown ? [[s.uci, 'green']] : [], onMove: u => {
        if (u !== s.uci && !guided) { const j = T.order.find(x => shared(c, x, i) >= k && steps(c, x)[k]?.uci === u); if (j !== undefined) { i = j; st = steps(c, i); } }   // another move of this opening: follow it
        const t = st[k]; if (u === t.uci) { k++; b.set(t.after, { last: sq2(t.uci) }); say(t.why, t.san, 'ok'); return wait(step, guided ? 700 : 520); }
        const san = play(new Chess(s.fen), u).san;
        if (alsoRight(c, s.fen, u)) return ask(`${san} is also good`, 'But here we play another move. Try again.');
        if (!shown) miss++; shown = true; ask(); say(s.why, `Not ${san}. Play ${s.san}.`, 'no');
      } });
      if (!shown) side.append(acts(h('button', { onclick: () => { miss++; shown = true; ask(); } }, 'Show me')));
    };
    ask();
  }
  function blind() {                                                              // from move 1; the branches you know least come first
    guided = false; const pool = T.order.filter(seen), low = Math.min(...pool.map(score)), l = only === null ? pool.filter(x => score(x) === low && (pool.length < 2 || x !== i || pool.every(y => y === x || score(y) > low))) : [only];
    begin(l[Math.floor(Math.random() * l.length)], 0); say('Play without arrows', 'They choose the variation. Find your answers.'); wait(step, 900);
  }
  async function end() {
    all = (await ctx.S.store.get('openings')) || {}; const id = lineId(c, i), o = all[id] || { ok: 0 }, was = seen(i);
    if (!guided) o.ok = miss ? Math.max(0, o.ok - 1) : o.ok + 1; all[id] = o; await ctx.S.store.set('openings', all); ctx.did('opening'); if (!on()) return;
    const left = T.order.filter(x => !seen(x)).length, v = c.lines[i].v, plan = PLANS[c.id][i], btn = (t, f, cls = '') => h('button', { class: cls, onclick: () => { only = null; f(); } }, t), again = () => { guided = false; blind(); };
    if (!guided && !miss) cheer(); const done = !left && T.order.every(x => score(x) >= 2);
    const head = guided ? `You learned: ${v}` : miss > 2 ? `${plural(miss, 'mistake')}. Try it again` : miss ? `Good. Only ${plural(miss, 'mistake')}` : 'Perfect';
    const more = left ? `${plural(left, 'variation')} left.` : done ? 'You know the whole opening.' : guided ? 'Now play it without arrows.' : '', took = !st.at(-1).mine && st.at(-1).san.includes('x');
    // One thing to read: the plan. Everything else is a short line under it.
    side.replaceChildren(h('div', { class: 'done' }, talk(head, `${took ? `First take back on ${sq2(st.at(-1).uci)[1]}. ` : ''}Your plan: ${plan}`, { tone: 'good', small: plan.length > 120 ? (guided ? null : `This was: ${v}.`) : [!guided && `This was: ${v}.`, more].filter(Boolean).join(' ') || null })),
      acts(guided && left ? btn('Without arrows', again) : h('button', { onclick: () => practise(ctx, c, () => course(ctx, c)) }, 'Practice'),
        guided && left ? btn('Next variation', () => { guided = true; next(); }, 'main') : !guided && left ? btn('Learn the next one', () => { guided = true; next(); }, 'main') : btn(guided ? 'Without arrows' : 'Play again', again, 'main')));
  }
  (async () => { all = (await ctx.S.store.get('openings')) || {}; if (!on()) return; guided ? next() : blind(); })();
}
