// The Profile tab: who you are, what you are good at, and your games.
import { h, plural, date, pawn, moving } from './ui.js';
import { SKILLS, POOL, MIN, FIRST, SHIFT, VERSION, counted, periods, extremes } from './skills.js';
import { fetchPlayer, ratingsOf } from './importer.js';
import { ranking } from './focus.js';
import { MARKS, tally } from './marks.js';
import { sign } from './review.js';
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
  const elo = h('p', { class: 'elo' }), rate = r => { const l = ratingsOf(S.games, r); elo.hidden = !l.length; elo.replaceChildren(...l.map(([c, x]) => h('span', {}, cap(c), ' ', h('b', {}, x)))); };
  const put = m => { rate(m?.ratings); name.textContent = m?.name || ''; name.hidden = !m?.name; if (m?.avatar) { const i = h('img', { src: m.avatar, alt: '', width: 64, height: 64, referrerpolicy: 'no-referrer', onload: () => face.replaceChildren(i) }); } }; rate();
  (async () => {
    const store = S.store, m = await store.get('me'); if (m) put(m); if (m?.ratings && Date.now() - m.at < 6e4) return;
    const now = await fetchPlayer(S.user); if (now && store === S.store) { const all = { ...m, ...now, at: Date.now() }; await store.set('me', all); put(all); }
  })().catch(() => {});
  const n = r => all.filter(g => g.result === r).length, w = n('win'), d = n('draw'), l = n('loss');
  return [h('div', { class: 'phead2' }, face, h('div', {}, h('h1', {}, S.user), name, elo)),
    all.length ? h('div', { class: 'wdl' }, h('div', { class: 'bar3', 'aria-hidden': 'true' }, [['w', w], ['d', d], ['l', l]].map(([c, x]) => x ? h('i', { class: c, style: `flex:${x}` }) : null)), h('p', { class: 'small quiet num' }, `Last ${plural(all.length, 'game')}: ${w} won, ${plural(d, 'draw')}, ${l} lost`)) : null];
}

function skills(ctx) {
  const { scoped } = ctx, box = h('section', { class: 'skills' }), note = h('p', { class: 'small quiet num', role: 'status' }), body = h('div'); let open = null, past = false, news = 0;
  const pool = () => scoped().filter(g => g.pgn && !g.uncountable).sort((a, b) => b.endTime - a.endTime).slice(0, POOL);
  const go = k => {
    const T = SKILLS[k].train; if (!T) return ctx.go('play');
    ctx.train(ranking(scoped()).find(r => T.includes(r.pattern) && trainable.includes(r.pattern))?.pattern || T[0]);
  };
  const card = (k, p) => { const x = p[k];
    return h('div', { class: 'scard', 'aria-live': 'polite' }, h('h3', {}, SKILLS[k].name), h('p', { class: 'small quiet' }, SKILLS[k].what), x.level !== null && h('p', { class: 'than' + tone(x.level) }, THAN[x.level]),
      x.level === null ? h('p', {}, 'There are too few examples in your games yet.') : h('dl', {}, [['You', x.pct[0], 'you', x.me], ['Opponents', x.pct[1], 'them', x.op]].map(([t, v, c, r]) => [h('dt', {}, t), h('dd', {}, h('span', { class: 'meter' }, h('i', { class: c, style: `width:${v}%` })), h('b', { class: 'num' }, v + '%'), h('small', { class: 'num' }, k === 'finish' ? plural(r[1], 'game') : plural(Math.round(r[1]), 'move')))])),
      h('button', { class: 'main wide', onclick: () => go(k) }, k === 'finish' ? 'Play your won positions' : 'Train this')); };
  // The result on screen is a finished one, and it is kept. Games that are still being compared never change it:
  // a newer result replaces it in one step, when the page opens or when the player asks for it.
  const S = ctx.S, bar = h('progress', { max: 1, value: 0, 'aria-label': 'Games compared' });
  const next = () => {
    const all = pool(), c = counted(all), old = S.skillset; if (c.length < (old ? all.length : Math.min(all.length, FIRST)) || all.length < MIN) return null;
    const ids = c.map(g => g.id); return old && old.v === VERSION && old.ids.join() === ids.join() ? null : ids;
  };
  const adopt = ids => { const old = S.skillset, { n, now, before } = periods(pool()); news = old ? ids.filter(x => !old.ids.includes(x)).length : 0; S.skillset = { v: VERSION, ids, n, now, before }; S.store.set('skillset', S.skillset); };
  const draw = () => {
    const t = S.skillset, p = t?.now;
    if (!p) return body.replaceChildren(...(pool().length < MIN ? [h('p', {}, `The chart needs ${MIN} games. You have ${pool().length} now. Play more games, then tap "Get new games" on the Focus page.`)] : [h('p', {}, `The app compares your moves with your opponents' moves. Your first result appears after ${Math.min(FIRST, pool().length)} games.`), bar]));
    const { best, worst } = extremes(p), old = past && t.before, pick = k => { open = open === k ? null : k; draw(); body.querySelector(`[data-k=${k}]`)?.focus({ preventScroll: true }); };
    const row = (k, t) => h('li', {}, h('button', { class: 'item', onclick: () => pick(k) }, h('strong', {}, `${t}: ${SKILLS[k].name.toLowerCase()}`), h('span', { class: 'than' + tone(p[k].level) }, THAN[p[k].level])));
    const c = chart(p, old); if (body.querySelector('.hex')) c.classList.remove('grow');
    body.replaceChildren(h('p', { class: 'small quiet' }, `${news ? `New result: ${plural(news, 'new game')} included. ` : ''}From ${t.n} games. The dashed line is the level of your opponents in the same games. Tap a skill to see more.`),
      h('div', { class: 'radar' }, c, ORDER.map((k, i) => h('button', { class: `lab6 l${i}`, 'data-k': k, 'aria-pressed': String(open === k), 'aria-label': `${SKILLS[k].name}: ${p[k].level === null ? 'too few examples' : `${p[k].score} of 100. ${THAN[p[k].level]}`}`, onclick: () => pick(k) }, h('span', {}, SKILLS[k].name), h('b', { class: 'num' + tone(p[k].level) }, p[k].level === null ? '?' : p[k].score)))),
      t.before ? h('div', { class: 'then' }, h('button', { 'aria-pressed': String(past), onclick: () => { past = !past; draw(); body.querySelector('.then button').focus({ preventScroll: true }); } }, past ? 'Hide the older chart' : `Compare with ${SHIFT} games ago`), old ? h('p', { class: 'small quiet' }, h('i', { class: 'key-old' }), `You, ${SHIFT} games ago`) : null) : '',
      open ? card(open, p) : best ? h('ul', { class: 'list' }, row(best, p[best].level > 0 ? 'Your best skill' : 'Your highest score'), worst !== best && p[worst].level <= 0 && row(worst, p[worst].level < 0 ? 'Your weakest skill' : 'Your lowest score')) : '',
      !open && best && ORDER.every(k => !p[k].level) ? h('p', { class: 'small quiet' }, 'No skill is clearly better or weaker yet. You play players of your own level, so small differences are normal and can be luck.') : '');
  };
  const more = h('div', { class: 'row' }), tick = () => {
    const all = pool(), n = counted(all).length, busy = ctx.comparing(), ids = next(); bar.max = Math.min(FIRST, all.length) || 1; bar.value = n;
    if (ids && !S.skillset) { adopt(ids); draw(); }
    note.textContent = n < all.length && all.length >= MIN ? S.skillset ? busy ? `The app is comparing more games for your next result: ${n} of ${all.length}. The numbers above do not change while it works.` : '' : `${n} of ${Math.min(FIRST, all.length)} games compared. You can use the app while it works.` : ''; note.hidden = !note.textContent;
    const nx = S.skillset && next(); if (!nx) more.replaceChildren(); else if (!more.firstChild) more.replaceChildren(h('button', { onclick: () => { const i = next(); if (i) adopt(i); draw(); tick(); } }, 'Show my new result'));
  };
  { const ids = next(); if (ids) adopt(ids); }
  box.append(h('h2', {}, 'Your skills'), body, note, more); draw(); tick(); ctx.onCompare = () => (box.isConnected ? tick() : (ctx.onCompare = null)); return box;
}

// Brilliant and great moves are worth seeing from the outside.
const star = g => { if (!g.marks) return null; const t = tally(g.marks, g.color); return h('span', { class: 'stars' }, ['brilliant', 'great'].flatMap(k => t[k][0] ? [sign(k), h('span', { class: 'sr' }, `${t[k][0]} ${MARKS[k].name}`), t[k][0] > 1 ? h('b', { class: 'num' }, t[k][0]) : null] : [])); };
let every = false;
export function profileHome(ctx) {
  const { S, scoped } = ctx, gs = scoped().sort((a, b) => b.endTime - a.endTime).filter(g => g.analysis), list = h('ul', { class: 'list' }), more = h('p', { style: 'margin-top:14px' });
  const row = g => { const n = g.analysis.events.length; return h('li', {}, h('button', { class: 'item op game', onclick: () => ctx.review(g) }, pawn(g.color), h('span', { class: 'who' }, h('strong', {}, g.opponent, g.oppRating ? h('small', {}, g.oppRating) : null), h('span', {}, `${date(g.endTime)}, ${g.timeClass}`)), h('span', { class: 'r' }, h('span', { class: 'res ' + g.result }, { win: 'Won', loss: 'Lost', draw: 'Draw' }[g.result]), h('span', { class: 'cost-n' }, star(g), n ? plural(n, 'big mistake') : 'No big mistakes')))); };
  const draw = () => { list.replaceChildren(...(every ? gs : gs.slice(0, 10)).map(row)); more.replaceChildren(!every && gs.length > 10 ? h('button', { class: 'wide', onclick: () => { every = true; draw(); } }, `Show all ${gs.length} games`) : gs.length && !S.job ? h('button', { onclick: ctx.older }, 'Check 30 older games') : ''); }; draw(); ctx.onMarks = () => (list.isConnected ? draw() : (ctx.onMarks = null));
  return h('div', { class: 'narrow profile' }, head(ctx), scoped().length ? skills(ctx) : null, h('h2', {}, 'Your games'), gs.length ? [h('p', { class: 'small quiet' }, 'Tap a game for its review.'), list, more] : h('p', { class: 'quiet' }, 'Checked games appear here. Start from the Focus page.'));
}
