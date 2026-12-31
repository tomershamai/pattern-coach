// The Profile tab: who you are, what you are good at, and your games.
import { h, plural, date, pawn, moving } from './ui.js';
import { SKILLS, POOL, MIN, SHIFT, counted, periods, extremes } from './skills.js';
import { fetchPlayer } from './importer.js';
import { ranking } from './focus.js';
import { trainable } from './puzzles.js';

const ORDER = ['opening', 'attack', 'defence', 'safe', 'endgame', 'finish'], R = 100;      // clockwise from the top
const corner = (i, r) => { const a = (i * 60 - 90) * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)].map(x => x.toFixed(1)).join(); };
const ring = f => ORDER.map((k, i) => corner(i, f(k))).join(' ');
const THAN = { 2: 'Better than your opponents.', 1: 'Probably better than your opponents.', 0: 'About the same as your opponents.', '-1': 'Probably weaker than your opponents.', '-2': 'Weaker than your opponents.' };
const tone = l => (l > 0 ? ' up' : l < 0 ? ' down' : ''), cap = s => s[0].toUpperCase() + s.slice(1);

function chart(p, old) {
  const s = h('div', { class: 'hex' + (moving() ? ' grow' : ''), 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="-90 -103 180 206"><polygon class="edge" points="${ring(() => R)}"/>${ORDER.map((k, i) => `<path class="spoke" d="M0 0L${corner(i, R)}"/>`).join('')}<polygon class="you" points="${ring(k => p[k].score)}"/><polygon class="them" points="${ring(() => 50)}"/>${old ? `<polygon class="old" points="${ring(k => old[k].score)}"/>` : ''}</svg>`;
  return s;
}
function head({ S, scoped }) {
  const all = scoped().sort((a, b) => b.endTime - a.endTime), face = h('span', { class: 'me' }, S.user[0].toUpperCase()), name = h('p', { class: 'quiet', hidden: true });
  const put = m => { if (m?.name) { name.textContent = m.name; name.hidden = false; } if (m?.avatar) { const i = h('img', { src: m.avatar, alt: '', width: 64, height: 64, referrerpolicy: 'no-referrer', onload: () => face.replaceChildren(i) }); } };
  (async () => {
    const m = await S.store.get('me'); if (m) put(m); if (m && Date.now() - m.at < 864e5) return;
    const store = S.store, now = await fetchPlayer(S.user); if (now && store === S.store) { await store.set('me', { ...now, at: Date.now() }); if (now.avatar !== m?.avatar || now.name !== m?.name) put(now); }
  })().catch(() => {});
  const kinds = ['rapid', 'blitz', 'bullet', 'daily'].map(c => [c, all.find(g => g.timeClass === c && g.rating)]).filter(x => x[1]);
  const n = r => all.filter(g => g.result === r).length, w = n('win'), d = n('draw'), l = n('loss');
  return [h('div', { class: 'phead2' }, face, h('div', {}, h('h1', {}, S.user), name, kinds.length ? h('p', { class: 'elo' }, kinds.map(([c, g]) => h('span', {}, cap(c), ' ', h('b', {}, g.rating)))) : null)),
    all.length ? h('div', { class: 'wdl' }, h('div', { class: 'bar3', 'aria-hidden': 'true' }, [['w', w], ['d', d], ['l', l]].map(([c, x]) => x ? h('i', { class: c, style: `flex:${x}` }) : null)), h('p', { class: 'small quiet num' }, `Last ${plural(all.length, 'game')}: ${w} won, ${plural(d, 'draw')}, ${l} lost`)) : null];
}

function skills(ctx) {
  const { scoped } = ctx, box = h('section', { class: 'skills' }), note = h('p', { class: 'small quiet num', role: 'status' }), body = h('div'); let open = null, past = false, drawn = -1;
  const pool = () => scoped().filter(g => g.pgn && !g.uncountable).sort((a, b) => b.endTime - a.endTime).slice(0, POOL);
  const go = k => {
    const T = SKILLS[k].train; if (!T) return ctx.go('play');
    ctx.train(ranking(scoped()).find(r => T.includes(r.pattern) && trainable.includes(r.pattern))?.pattern || T[0]);
  };
  const card = (k, p) => { const x = p[k];
    return h('div', { class: 'scard', 'aria-live': 'polite' }, h('h3', {}, SKILLS[k].name), h('p', { class: 'small quiet' }, SKILLS[k].what), x.level !== null && h('p', { class: 'than' + tone(x.level) }, THAN[x.level]),
      x.level === null ? h('p', {}, 'There are too few examples in your games yet.') : h('dl', {}, [['You', x.pct[0], 'you', x.me], ['Opponents', x.pct[1], 'them', x.op]].map(([t, v, c, r]) => [h('dt', {}, t), h('dd', {}, h('span', { class: 'meter' }, h('i', { class: c, style: `width:${v}%` })), h('b', { class: 'num' }, v + '%'), h('small', { class: 'num' }, k === 'finish' ? plural(r[1], 'game') : plural(Math.round(r[1]), 'move')))])),
      h('button', { class: 'main wide', onclick: () => go(k) }, k === 'finish' ? 'Play your won positions' : 'Train this')); };
  const draw = () => {
    const t = periods(pool()), p = t.now; drawn = t.games.length;
    if (!p) return body.replaceChildren(h('p', {}, pool().length < MIN ? `The chart needs ${MIN} games. You have ${pool().length} now. Play more games, then tap "Get new games" on the Focus page.` : `The app compares your moves with your opponents' moves. The chart appears after ${MIN} games.`));
    const { best, worst } = extremes(p), old = past && t.before, pick = k => { open = open === k ? null : k; draw(); body.querySelector(`[data-k=${k}]`)?.focus({ preventScroll: true }); };
    const row = (k, t) => h('li', {}, h('button', { class: 'item', onclick: () => pick(k) }, h('strong', {}, `${t}: ${SKILLS[k].name.toLowerCase()}`), h('span', { class: 'than' + tone(p[k].level) }, THAN[p[k].level])));
    const c = chart(p, old); if (body.querySelector('.hex')) c.classList.remove('grow');
    body.replaceChildren(h('p', { class: 'small quiet' }, `Your last ${t.n} games. The dashed line is the level of your opponents in the same games. Tap a skill to see more.`),
      h('div', { class: 'radar' }, c, ORDER.map((k, i) => h('button', { class: `lab6 l${i}`, 'data-k': k, 'aria-pressed': String(open === k), 'aria-label': `${SKILLS[k].name}: ${p[k].level === null ? 'too few examples' : `${p[k].score} of 100. ${THAN[p[k].level]}`}`, onclick: () => pick(k) }, h('span', {}, SKILLS[k].name), h('b', { class: 'num' + tone(p[k].level) }, p[k].level === null ? '?' : p[k].score)))),
      t.before ? h('div', { class: 'then' }, h('button', { 'aria-pressed': String(past), onclick: () => { past = !past; draw(); body.querySelector('.then button').focus({ preventScroll: true }); } }, past ? 'Hide the older chart' : `Compare with ${SHIFT} games ago`), old ? h('p', { class: 'small quiet' }, h('i', { class: 'key-old' }), `You, ${SHIFT} games ago`) : null) : '',
      open ? card(open, p) : best ? h('ul', { class: 'list' }, row(best, p[best].level > 0 ? 'Your best skill' : 'Your highest score'), worst !== best && p[worst].level <= 0 && row(worst, p[worst].level < 0 ? 'Your weakest skill' : 'Your lowest score')) : '',
      !open && best && ORDER.every(k => !p[k].level) ? h('p', { class: 'small quiet' }, 'No skill is clearly better or weaker yet. You play players of your own level, so small differences are normal and can be luck.') : '');
  };
  const tick = () => {
    const all = pool(), n = counted(all).length, busy = ctx.comparing();
    note.textContent = n < all.length && all.length >= MIN ? busy ? `Comparing you with your opponents: ${n} of ${all.length} games. You can use the app while it works.` : `${n} of ${all.length} games compared.` : ''; note.hidden = !note.textContent;
    if (n !== drawn && (drawn < MIN || n === all.length || (n - drawn >= 10 && !open))) draw();
  };
  box.append(h('h2', {}, 'Your skills'), body, note); draw(); tick(); ctx.onCompare = () => (box.isConnected ? tick() : (ctx.onCompare = null)); return box;
}

let every = false;
export function profileHome(ctx) {
  const { S, scoped } = ctx, gs = scoped().sort((a, b) => b.endTime - a.endTime).filter(g => g.analysis), list = h('ul', { class: 'list' }), more = h('p', { style: 'margin-top:14px' });
  const row = g => { const n = g.analysis.events.length; return h('li', {}, h('button', { class: 'item op game', onclick: () => ctx.review(g) }, pawn(g.color), h('span', { class: 'who' }, h('strong', {}, g.opponent, g.oppRating ? h('small', {}, g.oppRating) : null), h('span', {}, `${date(g.endTime)}, ${g.timeClass}`)), h('span', { class: 'r' }, h('span', { class: 'res ' + g.result }, { win: 'Won', loss: 'Lost', draw: 'Draw' }[g.result]), h('span', { class: 'cost-n' }, n ? plural(n, 'big mistake') : 'No big mistakes')))); };
  const draw = () => { list.replaceChildren(...(every ? gs : gs.slice(0, 10)).map(row)); more.replaceChildren(!every && gs.length > 10 ? h('button', { class: 'wide', onclick: () => { every = true; draw(); } }, `Show all ${gs.length} games`) : gs.length && !S.job ? h('button', { onclick: ctx.older }, 'Check 30 older games') : ''); }; draw();
  return h('div', { class: 'narrow profile' }, head(ctx), scoped().length ? skills(ctx) : null, h('h2', {}, 'Your games'), gs.length ? [list, more] : h('p', { class: 'quiet' }, 'Checked games appear here. Start from the Focus page.'));
}
