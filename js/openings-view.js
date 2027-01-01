// Learn an opening by following arrows, repeat it from memory, then practise it (practice-view.js).
import { play } from './core.js';
import { Chess } from '../vendor/chess.js';
import { PLANS } from './plans.js';
import { COURSES, EASY, easy, steps, lineId, mastery, record, alsoRight, branches, shared } from './openings.js';
import { practise } from './practice-view.js';
import { loadNet } from './human.js';
import { level } from './practice.js';
import { BOTS } from './bot.js';
import { h, plural, show, showFit, board, sq2, talk, acts, pawn, cheer } from './ui.js';

const pips = (n, of) => h('span', { class: 'pips', role: 'img', 'aria-label': `${n} of ${of} lessons known` }, Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'on' : '' })));
// For the plan of the day: an opening you began, else the one you score worst with, else the one you play most.
export async function nextOpening(ctx) {
  const st = (await ctx.S.store.get('openings')) || {}, seen = c => c.lines.filter((_, i) => st[lineId(c, i)]).length, open = COURSES.filter(c => mastery(st, c) < c.lines.length), rows = open.map(c => ({ c, r: record(c, ctx.scoped()) }));
  const begun = open.filter(c => seen(c)).sort((a, b) => seen(b) - seen(a))[0], weak = rows.filter(x => x.r.n >= 5).sort((a, b) => a.r.won / a.r.n - b.r.won / b.r.n)[0], most = rows.sort((a, b) => b.r.n - a.r.n)[0], c = begun || weak?.c || most?.c;
  return c && { name: c.name, start: () => learn(ctx, c, { guided: seen(c) < c.lines.length }) };
}
let deep = false, side = 'w';                                                                   // which colour's list is open
export async function openingsHome(ctx) {
  const st = (await ctx.S.store.get('openings')) || {}; if (ctx.S.view !== 'openings') return;
  loadNet(level(ctx.scoped(), ctx.S.set.partner).net).catch(() => {});            // so Practice also works offline later
  const rows = COURSES.map(c => ({ c, r: record(c, ctx.scoped()) }));
  // Worst results first, as long as there are enough games to say anything.
  const weak = rows.filter(x => x.r.n >= 5 && mastery(st, x.c) < x.c.lines.length).sort((a, b) => a.r.won / a.r.n - b.r.won / b.r.n)[0];
  const yours = rows.filter(x => x.r.n >= 2).sort((a, b) => b.r.n - a.r.n), fresh = rows.filter(x => x.r.n < 2).sort((a, b) => (EASY.indexOf(a.c.id) + 1 || 99) - (EASY.indexOf(b.c.id) + 1 || 99));
  const row = ({ c, r }) => { const isNew = r.n < 2; return h('li', {}, h('button', { class: 'item op', onclick: () => course(ctx, c) },
    pawn(c.color),
    h('span', { class: 'who' }, h('strong', {}, c.name), h('span', {}, isNew ? c.when : `You won ${r.won} of ${plural(r.n, 'game')}`)),
    h('span', { class: 'r' }, weak?.c === c ? h('span', { class: 'tag' }, 'Start here') : null, pips(mastery(st, c), c.lines.length)))); };
  const block = (title, list) => list.length ? [h('h3', { class: 'sub' }, title), h('ul', { class: 'list' }, list.map(row))] : null;
  const SPLIT = { w: [['You start with e4', 'e4'], ['You start with d4', 'd4'], ['You start with another move', 'other']], b: [['They start with e4', 'e4'], ['They start with d4', 'd4'], ['They start with another move', 'other']] };
  const box = h('div'), tabs = h('div', { class: 'sides', role: 'group', 'aria-label': 'Your colour' }), draw = () => {
    tabs.replaceChildren(...[['w', 'With White'], ['b', 'With Black']].map(([c, t]) => h('button', { 'aria-pressed': String(side === c), onclick: () => { side = c; draw(); } }, pawn(c), t)));
    const mine = fresh.filter(x => x.c.color === side), hard = mine.filter(x => !easy(x.c.id)); box.replaceChildren(...SPLIT[side].flatMap(([t, g]) => block(t, mine.filter(x => easy(x.c.id) && x.c.group === g)) || []),
      hard.length ? h('div', {}, h('h3', { class: 'sub' }, 'Advanced openings'), h('p', { class: 'small quiet' }, 'These need more knowledge. Learn a simple opening and the endgames first.'), deep ? h('ul', { class: 'list' }, hard.map(row)) : h('button', { onclick: () => { deep = true; draw(); } }, `Show ${hard.length} advanced openings`)) : '');
  };
  draw();
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Openings'), yours.length ? [h('h2', { style: 'margin-top:1rem' }, 'Your openings'), h('ul', { class: 'list' }, yours.map(row))] : null,
    h('h2', {}, yours.length ? 'New openings to try' : 'Openings to learn'), tabs, h('p', { class: 'small quiet' }, 'The first ones in each list are the simplest: natural moves and clear plans. It is more important to know one opening well than to know many.'), box));
}
export async function course(ctx, c) {
  ctx.redraw = () => course(ctx, c);
  const st = (await ctx.S.store.get('openings')) || {}, pr = ((await ctx.S.store.get('practice')) || {})[c.id], lv = level(ctx.scoped(), ctx.S.set.partner), foe = BOTS.find(b => b.id === lv.pick), r = record(c, ctx.scoped()), l = r.left[0], end = steps(c, 0).at(-1), b = board(end.after, { color: c.color, label: `The position after the main moves of the ${c.name}` });
  const known = c.lines.filter((_, i) => st[lineId(c, i)]).length, all = c.lines.length;
  show(h('button', { class: 'link', onclick: () => ctx.go('openings') }, 'All openings'), h('div', { class: 'split' }, h('div', {}, h('h1', {}, c.name), h('p', { class: 'habit' }, c.idea), b.el),
    h('div', { class: 'under' }, h('button', { class: (known === all ? '' : 'main ') + 'wide', onclick: () => learn(ctx, c, { guided: known < all }) }, !known ? 'Learn' : known < all ? 'Continue learning' : 'Play without arrows'),
      h('button', { class: (known === all ? 'main ' : '') + 'wide', style: 'margin-top:8px', onclick: () => practise(ctx, c, () => course(ctx, c)) }, 'Practice'),
      h('p', { class: 'small quiet', style: 'margin:8px 0 0' }, pr ? `You practised ${plural(pr.n, 'time')}. ${pr.clean} of them without a big mistake or a hint. ` : 'Your opponent also plays moves that are not in the lesson, like in real games. ', foe ? `You play against ${foe.name}, level ${foe.level}. ` : lv.rating ? `They play like your real opponents, rated about ${lv.rating}. ` : '', h('button', { class: 'link', onclick: () => ctx.go('settings') }, 'Change')),
      r.n ? h('p', { style: 'margin-top:16px' }, `You won ${r.won} of ${plural(r.n, 'game')}.`, l && l.n > 1 ? ` In ${l.n} games, you played ${l.what} (move ${l.move}).` : '') : null,
      h('h2', {}, 'Your plan after the opening'), h('p', { class: 'plan' }, PLANS[c.id][0]), h('p', { class: 'small quiet' }, `This is the plan for ${c.lines[0].v}, the position on the board. Each variation ends with its own plan.`),
      h('h2', {}, 'Variations'), h('p', { class: 'small quiet' }, 'The opening splits where a player can choose. "Learn" takes you through all of it, one variation after another. You can also tap one.'), map(c, st, i => learn(ctx, c, { guided: !st[lineId(c, i)], only: i })))));
  scrollTo(0, 0);
}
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
    const ask = () => {
      say(shown ? s.why : 'Your move', shown ? s.san : k ? `They played ${st[k - 1].san}.` : 'Start the opening.');
      b.set(s.fen, { last: last(), arrows: shown ? [[s.uci, 'green']] : [], onMove: u => {
        if (u !== s.uci && !guided) { const j = T.order.find(x => shared(c, x, i) >= k && steps(c, x)[k]?.uci === u); if (j !== undefined) { i = j; st = steps(c, i); } }   // another move of this opening: follow it
        const t = st[k]; if (u === t.uci) { k++; b.set(t.after, { last: sq2(t.uci) }); say(t.why, t.san, 'ok'); return wait(step, guided ? 700 : 520); }
        const san = play(new Chess(s.fen), u).san;
        if (alsoRight(c, s.fen, u)) { ask(); return say(`${san} is also good`, 'But here we play another move. Try again.'); }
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
    const body = guided ? (left ? `${plural(left, 'variation')} left. You go back only to the move where the next one starts.` : 'You have seen every variation. Now play without the arrows.') : done ? `You know the whole ${c.name}. Now practise it in a real game.` : `That was: ${v}. Next time they can choose another one.`;
    side.replaceChildren(h('div', { class: 'done' }, talk(head, guided || !miss ? `Your plan now: ${plan}` : body, { tone: 'good', small: guided || !miss ? `If they took something, take it back first. ${left ? `${plural(left, 'variation')} left.` : body}` : `Your plan now: ${plan}` })),
      acts(guided && left ? btn('Without arrows', again) : h('button', { onclick: () => practise(ctx, c, () => course(ctx, c)) }, 'Practice'),
        guided && left ? btn('Next variation', () => { guided = true; next(); }, 'main') : !guided && left ? btn('Learn the next one', () => { guided = true; next(); }, 'main') : btn(guided ? 'Without arrows' : 'Play again', again, 'main')));
  }
  (async () => { all = (await ctx.S.store.get('openings')) || {}; if (!on()) return; guided ? next() : blind(); })();
}
