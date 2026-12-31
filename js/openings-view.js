// Learn an opening by following arrows, repeat it from memory, then practise it (practice-view.js).
import { play } from './core.js';
import { Chess } from '../vendor/chess.js';
import { COURSES, EDGE, strength, steps, lineId, mastery, record, alsoRight } from './openings.js';
import { practise, loadNet } from './practice-view.js';
import { level } from './practice.js';
import { BOTS } from './bot.js';
import { h, plural, show, showFit, board, sq2, talk, acts, pawn, cheer, moving } from './ui.js';

const pips = (n, of) => h('span', { class: 'pips', role: 'img', 'aria-label': `${n} of ${of} lessons known` }, Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'on' : '' })));
export async function openingsHome(ctx) {
  const st = (await ctx.S.store.get('openings')) || {}; if (ctx.S.view !== 'openings') return;
  loadNet(level(ctx.scoped(), ctx.S.set.partner).net).catch(() => {});            // so Practice also works offline later
  const rows = COURSES.map(c => ({ c, r: record(c, ctx.scoped()) }));
  // Worst results first, as long as there are enough games to say anything.
  const weak = rows.filter(x => x.r.n >= 3 && mastery(st, x.c) < x.c.lines.length).sort((a, b) => a.r.won / a.r.n - b.r.won / b.r.n)[0];
  const yours = rows.filter(x => x.r.n >= 2).sort((a, b) => b.r.n - a.r.n), fresh = rows.filter(x => x.r.n < 2).sort((a, b) => (EDGE[b.c.id] ?? -9) - (EDGE[a.c.id] ?? -9));
  const mine = new Map(); for (const g of ctx.scoped()) if (g.color === 'w') { const m = g.pgn.match(/\n1\. ?(\S+)/)?.[1]; mine.set(m, (mine.get(m) || 0) + 1); }
  const first = [...mine].sort((a, b) => b[1] - a[1])[0]?.[0];                       // the move this player opens with
  const row = ({ c, r }) => { const s = strength(c.id), isNew = r.n < 2; return h('li', {}, h('button', { class: 'item op', onclick: () => course(ctx, c) },
    pawn(c.color),
    h('span', { class: 'who' }, h('strong', {}, c.name), h('span', {}, isNew ? c.when : `You won ${r.won} of ${plural(r.n, 'game')}`), isNew && s ? h('span', { class: 'edge' }, bars(s.bars), s.text) : null),
    h('span', { class: 'r' }, weak?.c === c ? h('span', { class: 'tag' }, 'Start here') : isNew && c.color === 'w' && first && c.lines[0].moves.startsWith(first + ' ') ? h('span', { class: 'tag' }, `Also starts with ${first}`) : null, pips(mastery(st, c), c.lines.length)))); };
  const block = (title, list) => list.length ? [h('h3', { class: 'sub' }, title), h('ul', { class: 'list' }, list.map(row))] : null;
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Openings'), yours.length ? [h('h2', { style: 'margin-top:1rem' }, 'Your openings'), h('ul', { class: 'list' }, yours.map(row))] : null,
    h('h2', {}, yours.length ? 'New openings to try' : 'Openings to learn'), h('p', { class: 'small quiet' }, 'The first ones in each list work best for players rated below 1000.'),
    block('With White', fresh.filter(x => x.c.color === 'w')), block('With Black', fresh.filter(x => x.c.color === 'b')),
    h('p', { class: 'small quiet', style: 'margin-top:16px' }, 'These results come from millions of online games (LWSED, Chessigma and Chessbook, 2026). The differences are small. It is more important to know one opening well than to choose the best one.')));
}
const bars = n => h('span', { class: 'bars', role: 'img', 'aria-label': `${n} of 3` }, [0, 1, 2].map(i => h('i', { class: i < n ? 'on' : '' })));
export async function course(ctx, c) {
  ctx.redraw = () => course(ctx, c);
  const st = (await ctx.S.store.get('openings')) || {}, pr = ((await ctx.S.store.get('practice')) || {})[c.id], lv = level(ctx.scoped(), ctx.S.set.partner), foe = BOTS.find(b => b.id === lv.pick), ready = c.lines.some((_, i) => st[lineId(c, i)]), r = record(c, ctx.scoped()), l = r.left[0], end = steps(c, 0).at(-1), b = board(end.after, { color: c.color, label: `The position after the main moves of the ${c.name}` });
  const next = c.lines.findIndex((_, i) => (st[lineId(c, i)]?.ok || 0) < 2);
  show(h('button', { class: 'link', onclick: () => ctx.go('openings') }, 'All openings'), h('div', { class: 'split' }, h('div', {}, h('h1', {}, c.name), h('p', { class: 'habit' }, c.idea), b.el),
    h('div', { class: 'under' }, h('button', { class: (ready ? '' : 'main ') + 'wide', onclick: () => drill(ctx, c, next < 0 ? Math.floor(Math.random() * c.lines.length) : next, next >= 0 && !st[lineId(c, next)]) }, next < 0 ? 'Repeat a lesson' : st[lineId(c, next)] ? 'Continue learning' : ready ? 'Learn the next lesson' : 'Learn'),
      h('button', { class: (ready ? 'main ' : '') + 'wide', style: 'margin-top:8px', onclick: () => practise(ctx, c, () => course(ctx, c)) }, 'Practice'),
      h('p', { class: 'small quiet', style: 'margin:8px 0 0' }, pr ? `You practised ${plural(pr.n, 'time')}. ${pr.clean} of them without a big mistake or a hint. ` : 'Your opponent also plays moves that are not in the lesson, like in real games. ', foe ? `You play against ${foe.name}. ` : lv.rating ? `They play like your real opponents, rated about ${lv.rating}. ` : '', h('button', { class: 'link', onclick: () => ctx.go('settings') }, 'Change')),
      r.n < 2 && strength(c.id) ? h('p', { class: 'edge', style: 'margin-top:14px' }, bars(strength(c.id).bars), strength(c.id).text + ' for players rated below 1000') : r.n ? h('p', { style: 'margin-top:16px' }, `You won ${r.won} of ${plural(r.n, 'game')}.`, l && l.n > 1 ? ` In ${l.n} games, you played ${l.what} (move ${l.move}).` : '') : null,
      h('ul', { class: 'list', style: 'margin-top:14px' }, c.lines.map((x, i) => { const s = st[lineId(c, i)]; return h('li', {}, h('button', { class: 'item', onclick: () => drill(ctx, c, i, !s) }, h('strong', {}, x.name), h('span', { class: 'r' }, pips(Math.min(2, s?.ok || 0), 2)))); })))));
  scrollTo(0, 0);
}
function drill(ctx, c, i, guided) {
  const st = steps(c, i), b = board(st[0].fen, { color: c.color, live: true }), side = h('div', { class: 'under' }), bar = h('div', { class: 'dots', 'aria-hidden': 'true' }); let k = 0, miss = 0;
  const on = () => b.el.isConnected;
  showFit(h('div', { class: 'top' }, h('button', { class: 'link', onclick: () => course(ctx, c) }, 'Back'), h('span', { class: 'mid' }, c.lines[i].name), h('span')), h('div', { class: 'split' }, h('div', { class: 'left' }, bar, b.el), side));
  const total = st.filter(s => s.mine).length, last = () => k ? sq2(st[k - 1].uci) : undefined;
  const say = (big, small, cls = '') => side.replaceChildren(h('div', { class: cls }, talk(big, small, { tone: cls === 'ok' ? 'good' : cls === 'no' ? 'bad' : '' })));
  const dots = () => { const n = st.slice(0, k).filter(s => s.mine).length; bar.replaceChildren(...Array.from({ length: total }, (_, j) => h('i', { class: j < n ? 'y' : j === n ? 'now' : '' }))); };
  async function step() {
    if (!on() && k) return; dots(); if (k >= st.length) return end();
    const s = st[k];
    if (!s.mine) { b.set(s.fen, { last: last() }); if (!k) say(guided ? 'Follow the arrows' : 'Play without arrows', c.lines[i].name); setTimeout(() => { if (!on()) return; k++; b.set(s.after, { last: sq2(s.uci) }); setTimeout(step, 380); }, 520); return; }
    let shown = guided;
    const ask = () => {
      say(shown ? s.why : 'Your move', shown ? s.san : c.lines[i].name);
      b.set(s.fen, { last: last(), arrows: shown ? [[s.uci, 'green']] : [], onMove: u => {
        if (u === s.uci) { k++; b.set(s.after, { last: sq2(s.uci) }); say(s.why, s.san, 'ok'); return setTimeout(step, guided ? 700 : 520); }
        const san = play(new Chess(s.fen), u).san;
        if (alsoRight(c, s.fen, u)) { ask(); return say(`${san} is also good`, 'But this lesson uses another move. Try again.'); }
        if (!shown) miss++; shown = true; ask(); say(s.why, `Not ${san}. Play ${s.san}.`, 'no');
      } });
      if (!shown) side.append(acts(h('button', { onclick: () => { miss++; shown = true; ask(); } }, 'Show me')));
    };
    ask();
  }
  async function end() {
    const all = (await ctx.S.store.get('openings')) || {}, id = lineId(c, i), o = all[id] || { ok: 0 };
    if (!guided) o.ok = miss ? Math.max(0, o.ok - 1) : o.ok + 1; all[id] = o; await ctx.S.store.set('openings', all); if (!on()) return;
    if (!guided && !miss) cheer();
    const more = c.lines.findIndex((_, j) => j !== i && (all[lineId(c, j)]?.ok || 0) < 2);
    side.replaceChildren(h('div', { class: 'done' }, talk(guided ? 'Lesson learned' : miss ? `Good. ${plural(miss, 'mistake')}` : 'Perfect', guided ? 'Now play it without the arrows.' : miss ? 'Play it once more, so you remember it better.' : 'You know this lesson.', { tone: 'good' })),
      acts(more >= 0 && !guided ? h('button', { onclick: () => drill(ctx, c, more, !all[lineId(c, more)]) }, 'Next lesson') : null, h('button', { onclick: () => practise(ctx, c, () => course(ctx, c)) }, 'Practice'), h('button', { class: 'main', onclick: () => drill(ctx, c, i, false) }, guided ? 'Without arrows' : 'Again')));
  }
  step();
}
