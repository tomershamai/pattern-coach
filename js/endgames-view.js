// Endgame lessons on screen: watch the idea, then play it out against the best defence.
import { Chess } from '../vendor/chess.js';
import { play } from './core.js';
import { ENDGAMES, BASIC } from './endgames.js';
import { lessonOrder } from './coach.js';
import { h, plural, board, showFit, talk, acts, sq2, cheer, flash } from './ui.js';

const load = ctx => ctx.S.store.get('ends').then(x => x || {}), wait = ms => new Promise(r => setTimeout(r, ms));
const done = (rec, e) => e.play.filter((_, i) => rec[`${e.id}:${i}`]).length;
const GOAL = { mate: 'Give checkmate', queen: 'Win: bring your pawn to the last row', draw: 'Hold the draw' };

export async function nextEndgame(ctx) {
  const rec = await load(ctx), e = lessonOrder(ENDGAMES.map(e => e.id), ctx.rating()).map(id => ENDGAMES.find(e => e.id === id)).find(e => done(rec, e) < e.play.length); return e && { name: e.name, start: () => watch(ctx, e, () => ctx.go('home')), basic: BASIC.includes(e.id) };
}
export function endgameList(ctx) {
  const box = h('section', { class: 'ends' }, h('h2', {}, 'Endgames')); const { S } = ctx, store = S.store, hard = (ctx.rating() || 0) >= 1200; let all = hard;
  load(ctx).then(rec => {
    if (S.store !== store) return; const list = h('ul', { class: 'list' }), more = h('div');
    const order = lessonOrder(ENDGAMES.map(e => e.id), ctx.rating()), first = order.find(id => { const e = ENDGAMES.find(x => x.id === id); return done(rec, e) < e.play.length; }), sorted = hard ? order.map(id => ENDGAMES.find(e => e.id === id)) : ENDGAMES;
    const row = e => { const n = done(rec, e); return h('li', {}, h('button', { class: 'item', onclick: () => watch(ctx, e, () => ctx.go('train')) }, h('strong', {}, e.name), h('span', { class: 'r num' }, n === e.play.length ? h('span', { class: 'win' }, '✓ Done') : [e.id === first ? h('span', { class: 'tag' }, 'For you') : null, ` ${n} of ${e.play.length}`]), h('span', { class: 'aka' }, `Players call this: ${e.aka}`))); };
    const draw = () => { list.replaceChildren(...sorted.filter(e => all || BASIC.includes(e.id)).map(row)); more.replaceChildren(all ? '' : h('button', { class: 'link', onclick: () => { all = true; draw(); } }, `Show ${ENDGAMES.length - BASIC.length} harder lessons`)); }; draw();
    box.append(h('p', { class: 'quiet' }, 'Winning a won position is a skill. Watch the idea, then play it yourself against the best defence.'), list, more);
  }); return box;
}
const top = (ctx, e, back, right) => h('div', { class: 'top' }, h('button', { class: 'link', onclick: back }, 'Back'), h('span', { class: 'mid' }, e.name), h('span', { class: 'quiet small num' }, right));

function watch(ctx, e, back) {
  ctx.redraw = null; ctx.setView('train'); const side = e.play[0].side || 'w', c = new Chess(), at = [];
  for (const s of e.show) { if (s.fen) c.load(s.fen); const path = [{ fen: c.fen() }]; for (const m of (s.m || '').split(' ').filter(Boolean)) { const x = c.move(m); path.push({ fen: c.fen(), last: [x.from, x.to] }); } at.push({ ...s, path }); }
  let k = 0, run = 0; const b = board(at[0].path[0].fen, { color: side }), under = h('div', { class: 'under' }), num = h('span', { class: 'quiet small num' });
  const head = top(ctx, e, back, ''); head.lastChild.replaceWith(num); showFit(head, h('div', { class: 'split' }, b.el, under));
  const paint = async () => {
    const s = at[k], my = ++run, end = k === at.length - 1; num.textContent = `${k + 1} of ${at.length}`;
    under.replaceChildren(talk(k ? null : e.idea, s.say), acts(h('button', { disabled: !k, onclick: () => { k--; paint(); } }, 'Previous'), h('button', { class: 'main', onclick: () => { if (end) return drill(ctx, e, 0, back); k++; paint(); } }, end ? 'Now play it' : 'Next')));
    for (let i = s.path.length > 1 ? 1 : 0; i < s.path.length; i++) { if (i > 1) await wait(1000); if (my !== run || !b.el.isConnected) return; const p = s.path[i], z = i === s.path.length - 1; b.set(p.fen, { last: p.last, arrows: z ? (s.arrows || []).map(a => [a, 'green']) : [], hit: z ? s.hit || [] : [] }); }
  }; paint();
}

// Play a position out. The engine defends, and says at once when a move gives the result away.
async function drill(ctx, e, i, back) {
  ctx.setView('train'); const p = e.play[i], me = p.side || 'w', eng = ctx.engine(), ch = new Chess(p.fen), b = board(p.fen, { color: me, live: true }), under = h('div', { class: 'under' });
  let last, mine = 0; const on = () => b.el.isConnected, say = (...x) => under.replaceChildren(...x), btn = (t, f, c) => h('button', { onclick: f, class: c }, t);
  const value = r => r.score.mate !== undefined ? (r.score.mate > 0 ? 9999 : -9999) : r.score.cp;                         // for the side to move
  showFit(top(ctx, e, back, `${i + 1} of ${e.play.length}`), h('div', { class: 'split' }, b.el, under));
  const tools = () => acts(btn('Hint', async () => { const f = ch.fen(), r = await eng.eval(f, 400000, true).catch(() => null); if (r?.pv[0] && on() && ch.fen() === f) b.set(f, { last, onMove: moved, arrows: [[r.pv[0], 'green']] }); }), btn('Show the idea', () => watch(ctx, e, back)), btn('Start again', () => drill(ctx, e, i, back)));
  const ask = (head, body) => { b.set(ch.fen(), { last, onMove: moved }); say(talk(head, body), tools()); };
  async function win(head, body) {
    b.set(ch.fen(), { last }); cheer(); const rec = await load(ctx); rec[`${e.id}:${i}`] = Date.now(); await ctx.S.store.set('ends', rec); ctx.did('ends'); if (!on()) return;
    const more = e.play.findIndex((_, j) => !rec[`${e.id}:${j}`]);
    say(talk(head, `${body}${more < 0 ? ' You finished this lesson.' : ''}`, { tone: 'good' }), acts(btn('Play it again', () => drill(ctx, e, i, back)), more >= 0 ? btn('Next position', () => drill(ctx, e, more, back), 'main') : btn('Done', back, 'main')));
  }
  function wrong(head, body, undo) { flash(b.el, 'bad'); say(talk(head, body, { tone: 'bad' }), acts(btn('Take back', () => { undo(); ask('Try another move', e.idea); }, 'main'), btn('Show the idea', () => watch(ctx, e, back)))); }
  async function moved(u) {
    const was = last, m = play(ch, u), back1 = () => { ch.undo(); last = was; mine--; }; last = sq2(u); mine++; b.set(ch.fen(), { last });
    if (ch.isCheckmate()) return win('Checkmate!', `You needed ${mine} move${mine > 1 ? 's' : ''}.`);
    if (ch.isDraw() || ch.isThreefoldRepetition()) return p.goal === 'draw' ? win('It is a draw!', 'You saved the game.') : wrong(ch.isStalemate() ? 'Stalemate' : 'A draw', ch.isStalemate() ? 'Their king can not move and is not in check, so the game is a draw. Always leave the king one square, or give check.' : 'You had a winning position, but now it is a draw.', back1);
    say(talk(null, 'They are thinking…'));
    let r; try { r = await eng.eval(ch.fen(), 200000, true); } catch { return on() && say(h('div', { class: 'err' }, 'The chess engine stopped. Reload the page.')); } if (!on()) return;
    const v = -value(r);
    if (p.goal === 'draw' ? v < -300 : v < (p.goal === 'mate' ? 100 : 400)) { const x = r.pv[0] && play(new Chess(ch.fen()), r.pv[0]).san; return wrong(p.goal === 'draw' ? `${m.san} loses` : `${m.san} gives the win away`, x ? `They answer ${x}.` : '', back1); }
    if (p.goal === 'queen' && m.promotion && !ch.moves({ verbose: true }).some(x => x.to === m.to)) return win('You have a new piece!', 'Now the game is won. The other lessons show how to give checkmate.');
    await wait(450); if (!on()) return; const y = play(ch, r.pv[0]); last = [y.from, y.to]; b.set(ch.fen(), { last });
    if (ch.isCheckmate()) return wrong('Checkmate', 'Your king had no safe square.', () => { ch.undo(); back1(); });
    if (ch.isDraw() || ch.isThreefoldRepetition()) return p.goal === 'draw' ? win('It is a draw!', 'You saved the game.') : wrong('A draw', ch.isThreefoldRepetition() ? 'The same position came three times.' : 'They took your last piece, or 50 moves passed.', () => { ch.undo(); back1(); });
    if (p.goal === 'draw' && mine >= 14) return win('Well defended!', 'They can not make progress. It is a draw.');
    ask(null, p.goal === 'draw' ? `Hold the draw. ${plural(14 - mine, 'more move')}.` : ch.inCheck() ? 'You are in check.' : 'Your move.');
  }
  if (ch.turn() === me) return ask(GOAL[p.goal], `You play ${me === 'w' ? 'White' : 'Black'}. ${e.idea}`);
  b.set(ch.fen()); say(talk(GOAL[p.goal], `You play ${me === 'w' ? 'White' : 'Black'}. They move first.`)); const r = await eng.eval(ch.fen(), 200000, true).catch(() => null); await wait(1200); if (!r || !on()) return; const y = play(ch, r.pv[0]); last = [y.from, y.to]; ask(GOAL[p.goal], e.idea);
}
