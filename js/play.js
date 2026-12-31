// Playing a bot, with a coach that steps in when a move goes wrong.
import { Chess } from '../vendor/chess.js';
import { play, uciOf, winPct, classify, threatened, NAME } from './core.js';
import { BOTS, botMove, epd } from './bot.js';
import { portrait } from './faces.js';
import { h, plural, show, showFit, board, sq2, demo, fromEvent, after, talk, acts, MISSED, once, taken, cheer, flash } from './ui.js';

let run = 0, B = null;                      // `run` changes whenever the screen is left, so late answers are dropped
export const leavePlay = () => { run++; };
export async function loadBook() { return B ||= await (await fetch(new URL('../data/book.json', import.meta.url))).json(); }

const face = (b, size = 56) => portrait(b.id, size);
// How much a move may cost before the coach steps in, by the setting "The coach steps in".
export const LIMIT = { calm: 20, normal: 12, strict: 7 };
// In opening practice he only stops you for blunders, about a whole piece's worth, unless you ask for more.
export const OPEN_LIMIT = { calm: 25, normal: 14, strict: 7 };
// The opponent chosen in Settings, or the one closest to your own games.
// Before stopping you, look again more deeply. Answers null if the move turns out to be fine.
export async function second(eng, fen, u, limit) {
  const next = after(fen, u), best = await eng.eval(fen, 250000, true), rep = await eng.eval(next, 250000, true), loss = winPct(best.score) - 100 + winPct(rep.score);
  if (loss < limit || best.pv[0] === u) return null;
  const ev = { fen, uci: u, loss: Math.round(loss), best: { score: best.score, pv: best.pv }, reply: { score: rep.score, pv: rep.pv }, ...classify(fen, u, best, rep) }, d = fromEvent(ev), tab = d.tabs[0];
  return { ev, d, tab, clear: tab.said || loss >= 25 };                          // clear: there is something concrete to say
}
export const partner = ctx => BOTS.find(b => b.id === ctx.S.set.partner) || closest(ctx.analysed(ctx.scoped()).slice(-30)) || BOTS[1];
export function closest(games) {
  let n = 0, m = 0; for (const g of games) { n += g.analysis.events.length; m += g.analysis.stats.moves; }
  if (m < 200) return null; const r = 100 * n / m; return BOTS.filter(b => b.rate).sort((a, b) => Math.abs(a.rate - r) - Math.abs(b.rate - r))[0];
}

export async function playHome(ctx) {
  const { S } = ctx, my = ++run, saved = await S.store.get('play'), near = closest(ctx.analysed(ctx.scoped()).slice(-30)); if (my !== run) return;
  const opt = { color: 'w', coach: true, ...(await S.store.get('playopt')) }; if (my !== run) return;
  const keep = () => S.store.set('playopt', opt);
  const seg = (key, list) => { const box = h('div', { class: 'seg', role: 'group' }); const draw = () => box.replaceChildren(...list.map(([v, t]) => h('button', { 'aria-pressed': String(opt[key] === v), onclick: () => { opt[key] = v; keep(); draw(); } }, t))); draw(); return box; };
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Play'),
    saved?.moves?.length ? h('button', { class: 'main wide', style: 'margin-bottom:18px', onclick: () => playFrom(ctx, saved) }, `Continue against ${BOTS.find(b => b.id === saved.bot)?.name}`) : null,
    h('div', { class: 'opts' }, h('div', {}, h('span', { class: 'lab' }, 'Coach'), seg('coach', [[true, 'On'], [false, 'Off']])), h('div', {}, h('span', { class: 'lab' }, 'You play'), seg('color', [['w', 'White'], ['b', 'Black'], ['r', 'Random']]))),
    h('ul', { class: 'list' }, BOTS.map(b => h('li', {}, h('button', { class: 'item bot', onclick: () => playFrom(ctx, { bot: b.id, coach: opt.coach, color: opt.color === 'r' ? 'wb'[Math.floor(Math.random() * 2)] : opt.color, moves: [], events: [] }) }, face(b), h('span', { class: 'who' }, h('strong', {}, b.name), h('span', {}, b.about)), S.set.partner === b.id ? h('span', { class: 'tag' }, 'Your choice') : near === b ? h('span', { class: 'tag' }, 'Your level') : h('span')))))));
}

export async function playFrom(ctx, game) {
  const { S } = ctx, my = ++run, live = () => my === run, eng = ctx.engine(), bot = BOTS.find(b => b.id === game.bot) || BOTS[1], me = game.color;
  const P = { events: [], ...game, moves: [...game.moves] }, ch = new Chess(); P.moves.forEach(u => play(ch, u));
  const b = board(ch.fen(), { color: me, live: true }), side = h('div', { class: 'under' }), name = h('p', { class: 'opp' }), mat = h('div', { class: 'matbox' });
  showFit(h('div', { class: 'split' }, h('div', { class: 'left' }, name, b.el, mat), side)); const count = () => mat.replaceChildren(taken(ch.fen(), me));
  let book = null, ref = null; loadBook().then(x => { book = x; title(); }).catch(() => {});
  const openingName = () => { if (!book) return ''; const c = new Chess(); let n = ''; for (const u of P.moves.slice(0, 14)) { play(c, u); n = book.names[epd(c.fen())] || n; } return n; };
  const title = () => { count(); name.classList.toggle('thinks', ch.turn() !== me && !ch.isGameOver()); name.replaceChildren(h('span', { class: 'vs' }, face(bot, 30), h('strong', {}, bot.name)), h('span', { class: 'quiet small' }, openingName())); };
  const save = () => S.store.set('play', { bot: bot.id, color: me, coach: P.coach, moves: P.moves, events: P.events });
  const last = () => P.moves.length ? sq2(P.moves.at(-1)) : undefined;
  const tools = (...x) => side.replaceChildren(...x.flat().filter(Boolean));
  const btn = (t, f, c) => h('button', { onclick: f, class: c }, t);

  function finish(text, resigned) {
    S.store.set('play', null); title(); b.set(ch.fen(), { last: last() }); if (ch.isCheckmate() && ch.turn() !== me) cheer();
    const ev = P.events, kept = ev.filter(e => !e.back).length;
    tools(talk(text, ev.length ? `You made ${plural(ev.length, 'big mistake')}${ev.length > kept ? ` and took back ${ev.length - kept}` : ''}.` : resigned || P.moves.length < 20 && !ch.isCheckmate() ? 'Do you want to play again?' : P.coach ? 'No big mistakes. Well played.' : 'Next time, turn the coach on. Then I will show you your big mistakes.', { tone: ch.isCheckmate() && ch.turn() !== me ? 'good' : '' }),
      acts( ev.length ? btn('See my mistakes', () => ctx.review({ opponent: bot.name, color: me, analysis: { events: ev }, back: () => ctx.go('play') }), 'main') : null, btn('Play again', () => playFrom(ctx, { bot: bot.id, color: me === 'w' ? 'b' : 'w', coach: P.coach, moves: [], events: [] })), btn('Other bots', () => ctx.go('play'))));
  }
  function over() {
    if (ch.isCheckmate()) return finish(ch.turn() === me ? `${bot.name} wins by checkmate` : 'Checkmate. You win!'), true;
    if (ch.isDraw() || ch.isStalemate() || ch.isThreefoldRepetition()) return finish('Draw'), true; return false;
  }
  function yourTurn() {
    if (over()) return; const fen = ch.fen(); ref = eng.eval(fen, 80000, true); ref.catch(() => {});
    b.set(fen, { last: last(), onMove: u => moved(fen, u) }); let hint = 0;
    const danger = P.coach && threatened(fen)?.length ? threatened(fen) : null;
    title(); const row = acts(btn('Hint', async e => {
      const r = await ref.catch(() => null); if (!r?.pv[0] || !live() || ch.fen() !== fen) return; hint++; const d = fromEvent({ fen, best: r, pattern: 'drift' }, { reveal: false }).tabs[0];
      b.set(fen, { last: last(), onMove: u => moved(fen, u), hit: hint === 1 ? [] : d.show?.hit, arrows: hint === 1 ? [[r.pv[0].slice(0, 2).repeat(2), 'green']] : [[r.pv[0], 'green']] });
      speak(hint === 1 ? `Look at your ${NAME[ch.get(r.pv[0].slice(0, 2)).type]}.` : `${d.label}. ${d.cap}.`);
    }), P.moves.length > 1 && btn('Take back', () => { if (P.moves.length < 2) return; ch.undo(); ch.undo(); P.moves.splice(-2); save(); yourTurn(); }), btn('Resign', () => { if (confirm('Resign this game?')) finish(`${bot.name} wins`, true); }));
    const speak = (x, extra) => side.replaceChildren(P.coach || hint ? talk(x, null, { extra }) : h('p', { class: 'ask' }, x), row);
    danger ? speak('One of your pieces is in danger. Do you see which one?', h('button', { class: 'link', onclick: () => { b.set(fen, { last: last(), hit: danger, onMove: u => moved(fen, u) }); speak(`Your ${NAME[ch.get(danger[0]).type]} is in danger.`); } }, 'Show me')) : speak('Your move');
  }
  async function moved(fen, u) {
    const next = after(fen, u); b.set(next, { last: sq2(u) });
    if (P.coach && !new Chess(next).isGameOver()) {
      tools(P.coach ? talk(null, 'Let me check…') : h('p', { class: 'quiet' }, `${bot.name} is thinking…`));
      try {
        const best = await ref, reply = await eng.eval(next, 80000, true); if (!live()) return;
        const loss = winPct(best.score) - 100 + winPct(reply.score);
        const limit = LIMIT[S.set.strict] || 12, x = loss >= limit && best.pv[0] !== u ? await second(eng, fen, u, limit) : null; if (!live()) return;
        if (x) {
          const ev = Object.assign(x.ev, { ply: P.moves.length }); P.events.push(ev); if (x.clear) flash(b.el, 'bad');
          // Without a clear reason he does not interrupt; the move is kept for the look back after the game.
          if (x.tab.cap === MISSED[ev.pattern]) x.tab.say += ' Take your move back and try to find it.';
          if (x.clear) return tools(demo(b, { tabs: [x.tab] }, { live: true, explore: { fen, best: ev.best, engine: () => eng }, lead: MISSED[ev.pattern] && x.tab.cap === MISSED[ev.pattern] ? x.tab.cap : `Wait. ${x.tab.label}?`, buttons: [btn('Keep my move', once(() => commit(u))), btn('↻ Take back', once(() => { ev.back = true; save(); yourTurn(); }), 'main')] }));
        }
      } catch { /* engine trouble: just play on without the coach */ }
      if (!live()) return;
    }
    commit(u);
  }
  function commit(u) { play(ch, u); P.moves.push(u); save(); title(); botTurn(); }
  async function botTurn() {
    if (over()) return; b.set(ch.fen(), { last: last() }); tools(P.coach ? talk(null, `${bot.name} is thinking…`) : h('p', { class: 'quiet' }, `${bot.name} is thinking…`));
    const wait = new Promise(r => setTimeout(r, 550)); let u;
    try { u = await botMove(ch.fen(), bot, eng, { book: book?.book }); } catch { return live() && tools(h('div', { class: 'err' }, 'The chess engine stopped. Reload the page; your game is saved.')); }
    await wait; if (!live()) return; play(ch, u); P.moves.push(u); save(); title(); yourTurn();
  }
  title(); ch.turn() === me ? yourTurn() : botTurn();
}
