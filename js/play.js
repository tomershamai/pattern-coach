// Playing a bot, with a coach that steps in when a move goes wrong.
import { Chess } from '../vendor/chess.js';
import { classifyDeep } from './quiet.js';
import { cleanPgn, play, uciOf, winPct, threatened, seeSquare, NAME, PATTERNS, drawWhy } from './core.js';
import { guess, loadNet } from './human.js';
import { CAST, person } from './practice.js';
import { BOTS, botMove, epd } from './bot.js';
import { portrait, poster } from './faces.js';
import { askKind, shouldAsk } from './pace.js';
import { h, sure, openModal, plural, show, showFit, board, mini, sq2, iconBtn, demo, fromEvent, after, talk, acts, MISSED, once, taken, cheer, flash } from './ui.js';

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
  const ev = { fen, uci: u, loss: Math.round(loss), best: { score: best.score, pv: best.pv }, reply: { score: rep.score, pv: rep.pv }, ...await classifyDeep(fen, u, best, rep, eng, true) }, d = fromEvent(ev), tab = d.tabs[0];
  return { ev, d, tab, clear: tab.said && !tab.soft || loss >= 25 };                          // clear: there is something concrete to say
}
export const nearest = rating => rating ? [...BOTS].sort((a, b) => Math.abs(a.level - rating) - Math.abs(b.level - rating))[0] : null;
export const partner = ctx => BOTS.find(b => b.id === ctx.S.set.partner) || nearest(ctx.rating()) || BOTS[2];

// ---------- games you were winning ----------
// The move that lost the advantage, newest first: { g, e, moves: up to that move, done }
export async function wonGames(ctx) {
  const done = (await ctx.S.store.get('won')) || {}, out = [];
  for (const g of ctx.analysed(ctx.scoped()).slice(-60).reverse()) { const e = g.analysis.events.find(x => x.threwWin); if (e) out.push({ g, e, done: !!done[e.id] }); }
  return out;
}
export function playWon(ctx, { g, e }) {
  const c = new Chess(); let moves; try { c.loadPgn(cleanPgn(g.pgn)); moves = c.history({ verbose: true }).slice(0, e.ply).map(uciOf); } catch { return; }
  const at = new Chess(); moves.forEach(u => play(at, u)); if (at.fen().split(' ')[0] !== e.fen.split(' ')[0]) return;
  ctx.playFrom({ bot: partner(ctx).id, color: g.color, coach: true, moves, events: [], base: moves.length, won: { id: e.id, opp: g.opponent, pct: Math.round(winPct(e.best.score)), e } });
}
async function wonList(ctx) {
  const l = await wonGames(ctx); if (!l.length) return null; const left = l.filter(x => !x.done), box = h('section', {}); let n = 3;
  const draw = () => box.replaceChildren(h('h2', {}, 'Win the games you were winning'), h('p', { class: 'small quiet' }, `In these games you were winning, but one move changed that. The coach shows you that move, and then you play the rest against him.${left.length < l.length ? ` You won ${l.length - left.length} of ${l.length} so far.` : ''}`),
    h('ul', { class: 'list' }, left.slice(0, n).map(x => h('li', {}, h('button', { class: 'item withmini', onclick: () => playWon(ctx, x) }, h('span', { class: 'mrow' }, mini(x.e.fen, { color: x.g.color }), h('span', { class: 'who' }, h('strong', {}, `Against ${x.g.opponent}`), h('span', {}, `Move ${Math.floor(x.e.ply / 2) + 1}. You play ${x.g.color === 'w' ? 'White' : 'Black'}.`), h('span', {}, `Your chance to win was ${Math.round(winPct(x.e.best.score))}%.`))))))),
    left.length > n ? h('button', { class: 'link', onclick: () => { n = 99; draw(); } }, `Show all ${left.length}`) : left.length ? '' : h('p', {}, 'You won them all. Well done!'));
  draw(); return box;
}

// The opponent as a big picture. The arrows go to the next one; "All opponents" shows everybody.
function arena(now, pick, near) {
  const box = h('div', { class: 'arena' }), at = () => BOTS.findIndex(b => b.id === now());
  const choose = id => { pick(id); draw(); }, step = (d, t) => iconBtn(t, d < 0 ? 'back' : 'fwd', () => { const b = BOTS[at() + d]; if (b) { choose(b.id); box.querySelector(`[aria-label="${t}"]`)?.focus({ preventScroll: true }); } }, !BOTS[at() + d]);
  const all = () => { const d = h('dialog', { class: 'breathe everybody', 'aria-label': 'All opponents', onclick: e => { if (e.target === d) d.close(); }, onclose: () => d.remove() }, h('h2', {}, 'All opponents'), h('ul', {}, BOTS.map(b => h('li', {}, h('button', { 'aria-pressed': String(b.id === now()), onclick: () => { choose(b.id); d.close(); } }, poster(b.id), h('span', { class: 'nm' }, h('strong', {}, b.name), h('b', { class: 'lv num' }, b.level)))))), h('button', { class: 'wide', onclick: () => d.close() }, 'Close')); document.body.append(d); openModal(d); d.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' }); };
  const draw = () => { const b = BOTS[at()]; box.replaceChildren(h('div', { class: 'stage' }, step(-1, 'Easier opponent'), poster(b.id), step(1, 'Harder opponent')), h('div', { class: 'story', 'aria-live': 'polite' }, h('p', { class: 'nm' }, h('strong', {}, b.name), h('b', { class: 'lv num' }, b.level), near === b ? h('span', { class: 'small quiet' }, 'your level') : null), h('p', {}, b.about), h('button', { class: 'link', onclick: all }, 'All opponents'))); };
  draw(); return box;
}

export async function playHome(ctx) {
  const { S } = ctx, my = ++run, saved = await S.store.get('play'), near = nearest(ctx.rating()); if (my !== run) return;
  const wonBox = await wonList(ctx), topic = ctx.focus(); if (my !== run) return;
  const opt = { color: 'w', coach: true, ask: true, ...(await S.store.get('playopt')) }; if (my !== run) return;
  const keep = () => S.store.set('playopt', opt);
  const ready = id => loadNet(CAST[id][0]).catch(() => {});                       // so the bot also plays without a connection later
  let foe = BOTS.some(b => b.id === opt.bot) ? opt.bot : partner(ctx).id; ready(foe);
  const seg = (key, list) => { const box = h('div', { class: 'seg', role: 'group' }); const draw = () => box.replaceChildren(...list.map(([v, t]) => h('button', { 'aria-pressed': String(opt[key] === v), onclick: () => { opt[key] = v; keep(); draw(); if (key === 'coach') asks.hidden = !v; } }, t))); draw(); return box; };
  const asks = h('div', { hidden: !opt.coach }, h('span', { class: 'lab' }, 'Coach asks questions'), seg('ask', [[true, 'On'], [false, 'Off']]), h('p', { class: 'small quiet', style: 'margin:8px 0 0' }, askKind(topic) === 'chance' ? 'Sometimes the coach asks if you can win a piece. This helps you see your chances in real games.' : 'Sometimes the coach asks if your move is safe, before the move counts. This helps you check your moves in real games.'));
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Play'),
    saved?.moves?.length ? h('button', { class: 'main wide', style: 'margin-bottom:18px', onclick: () => playFrom(ctx, saved) }, saved.won ? 'Continue your game with the coach' : `Continue against ${BOTS.find(b => b.id === saved.bot)?.name}`) : null,
    h('div', { class: 'opts foe' }, h('span', { class: 'lab' }, 'Your opponent'), arena(() => foe, id => { foe = opt.bot = id; keep(); ready(id); }, near),
      h('p', { class: 'small quiet', style: 'margin:8px 0 0' }, 'The number is about the Chess.com rating of each opponent.'),
      h('button', { class: (saved?.moves?.length ? '' : 'main ') + 'wide', style: 'margin-top:12px', onclick: () => playFrom(ctx, { bot: foe, coach: opt.coach, ask: opt.ask, color: opt.color === 'r' ? 'wb'[Math.floor(Math.random() * 2)] : opt.color, moves: [], events: [] }) }, 'Start a new game')),
    h('div', { class: 'opts' }, h('div', {}, h('span', { class: 'lab' }, 'Coach'), seg('coach', [[true, 'On'], [false, 'Off']])), asks, h('div', {}, h('span', { class: 'lab' }, 'You play'), seg('color', [['w', 'White'], ['b', 'Black'], ['r', 'Random']]))),
    wonBox));
}

// The bots play what people of their level play. Without the network file (first start with no connection) the engine helps out.
const human = async (bot, moves, fen, eng) => person(bot.id, guess(await loadNet(CAST[bot.id][0]), moves), fen, eng);

export async function playFrom(ctx, game) {
  const { S } = ctx, my = ++run, live = () => my === run, eng = ctx.engine(), bot = BOTS.find(b => b.id === game.bot) || BOTS[2], me = game.color;
  const P = { events: [], ...game, moves: [...game.moves] }, ch = new Chess(); P.moves.forEach(u => play(ch, u));
  const b = board(ch.fen(), { color: me, live: true }), side = h('div', { class: 'under' }), name = h('p', { class: 'opp' }), mat = h('div', { class: 'matbox' });
  showFit(h('div', { class: 'split' }, h('div', { class: 'left' }, name, b.el, mat), side)); const count = () => mat.replaceChildren(taken(ch.fen(), me));
  const base = P.base || 0, kind = askKind(ctx.focus()), stat = { n: 0, ok: 0 }; let since = 9, log = []; S.store.get('asks').then(x => { log = x || []; });
  if (P.ask === undefined) S.store.get('playopt').then(x => { P.ask = x?.ask !== false; });
  const asked = right => { since = 0; stat.n++; if (right) stat.ok++; log = [...log, right].slice(-40); S.store.set('asks', log); };
  let book = null, ref = null, warned = []; loadBook().then(x => { book = x; title(); }).catch(() => {});
  const openingName = () => { if (!book) return ''; const c = new Chess(); let n = ''; for (const u of P.moves.slice(0, 14)) { play(c, u); n = book.names[epd(c.fen())] || n; } return n.replace(/Defense/g, 'Defence'); };
  const title = () => { count(); name.classList.toggle('thinks', ch.turn() !== me && !ch.isGameOver()); name.replaceChildren(...(P.won ? [h('span', { class: 'vs' }, h('strong', {}, `Your game against ${P.won.opp}`))] : [h('span', { class: 'vs' }, face(bot, 30), h('strong', {}, bot.name), h('span', { class: 'lv num' }, bot.level)), h('span', { class: 'quiet small' }, openingName())]), P.moves.length > 1 ? h('button', { class: 'link small', onclick: movesBox }, 'Moves') : ''); };
  function movesBox() { const l = ch.history(), d = h('dialog', { class: 'breathe movebox', 'aria-label': 'Moves', onclick: e => { if (e.target === d) d.close(); }, onclose: () => d.remove() }, h('h2', {}, 'Moves'), h('ol', {}, Array.from({ length: Math.ceil(l.length / 2) }, (_, i) => h('li', {}, h('span', {}, l[2 * i]), h('span', {}, l[2 * i + 1] || '')))), h('button', { class: 'main wide', onclick: () => d.close() }, 'Close')); document.body.append(d); openModal(d); d.querySelector('ol').scrollTop = 1e6; }
  const save = () => S.store.set('play', { bot: bot.id, color: me, coach: P.coach, ask: P.ask, moves: P.moves, events: P.events, base, won: P.won });
  const last = () => P.moves.length ? sq2(P.moves.at(-1)) : undefined;
  const tools = (...x) => side.replaceChildren(...x.flat().filter(Boolean));
  const busy = P.won ? 'Let me think…' : `${bot.name} is thinking…`;
  const btn = (t, f, c) => h('button', { onclick: f, class: c }, t);

  function finish(text, resigned, why) {
    S.store.set('play', null); title(); b.set(ch.fen(), { last: last() }); if (ch.isCheckmate() && ch.turn() !== me) cheer();
    const mated = ch.isCheckmate() && ch.turn() !== me; if (P.moves.length - base >= 16 || mated) ctx.did('game');
    if (P.won && mated) S.store.get('won').then(x => S.store.set('won', { ...x, [P.won.id]: Date.now() }));
    const checks = stat.ok ? ` You answered ${stat.ok} of my ${plural(stat.n, 'question')} correctly.` : '';
    // After a lost game he does not count what went wrong, he says how little it was. Only when it is true, and he looked at every move.
    const lostIt = resigned || ch.isCheckmate() && ch.turn() === me, own = Math.ceil((P.moves.length - base) / 2), few = lostIt && P.coach && own >= 8 && P.events.length * 4 <= own;
    const ev = P.events, kept = ev.filter(e => !e.back).length;
    tools(talk(P.won && mated ? 'This time you won it!' : text, (why ? why + ' ' : '') + (ev.length ? `${few ? `Only ${ev.length} of your ${own} moves ${ev.length === 1 ? 'was a big mistake' : 'were big mistakes'}` : `You made ${plural(ev.length, 'big mistake')}`}${ev.length > kept ? `, and you took back ${ev.length - kept}` : ''}.${lostIt && kept ? ' Look back, and find the better move.' : ''}` : few && own >= 8 ? 'You made no big mistakes. Your opponent was stronger this time.' : resigned || P.moves.length < 20 && !ch.isCheckmate() ? 'Do you want to play again?' : P.coach ? 'No big mistakes. Well played.' : 'Next time, turn the coach on. Then I will show you your big mistakes.') + checks, { tone: ch.isCheckmate() && ch.turn() !== me ? 'good' : '' }),
      acts(P.moves.length > 9 ? btn('Look back', () => ctx.review(record()), 'main') : P.moves.length > 1 ? btn('Replay', () => ctx.replay(record(), P.moves.length)) : null, P.won ? mated ? null : btn('Try again', () => playFrom(ctx, { ...P, moves: P.moves.slice(0, base), events: [] })) : btn('Play again', () => playFrom(ctx, { bot: bot.id, color: me === 'w' ? 'b' : 'w', coach: P.coach, ask: P.ask, moves: [], events: [] })), btn(P.won ? 'More games' : 'Other bots', () => ctx.go('play'))));
    const line = P.won ? null : resigned || ch.isCheckmate() && ch.turn() === me ? bot.win : mated ? bot.lose : null; if (line) side.querySelector('.bubble')?.append(h('p', { class: 'small quiet says' }, `${bot.name}: "${line}"`));
  }
  const record = () => ({ opponent: P.won ? 'the coach' : bot.name, color: me, pgn: ch.pgn(), analysis: { events: P.events }, back: () => ctx.go('play'), result: ch.isCheckmate() ? ch.turn() === me ? 'loss' : 'win' : ch.isGameOver() ? 'draw' : null });
  function over() {
    if (ch.isCheckmate()) return finish(ch.turn() === me ? P.won ? 'I win by checkmate' : `${bot.name} wins by checkmate` : 'Checkmate. You win!'), true;
    if (ch.isDraw() || ch.isStalemate() || ch.isThreefoldRepetition()) return finish('Draw', false, drawWhy(ch, me)), true; return false;
  }
  // A game you were winning: first he shows what went wrong, then you play on from there against him.
  function lookBack() {
    const d = fromEvent(P.won.e), t = d.tabs.find(x => x.kind === 'bad'), san = play(new Chess(P.won.e.fen), P.won.e.uci).san, go = btn('Play it again', () => { P.won.seen = true; save(); yourTurn(); }, 'main'), miss = t && Object.values(MISSED).includes(t.cap), at = h('p', {}, `Your chance to win was ${P.won.pct}%. Then you played ${san}.${miss ? ` ${t.cap}. Can you find it now?` : ''}`);
    title(); b.set(P.won.e.fen, { last: last(), arrows: [[P.won.e.uci, 'red']] });
    tools(talk('Let us look at this again', null, { extra: at }), acts(t && !miss ? btn('What was wrong?', () => tools(demo(b, { tabs: [t] }, { lead: `You played ${san}`, only: true, buttons: [go] }))) : null, go));
  }
  function yourTurn() {
    if (over()) return; if (P.won?.e && !P.won.seen && P.moves.length === base) return lookBack(); const fen = ch.fen(); ref = eng.eval(fen, 80000, true); ref.catch(() => {});
    b.set(fen, { last: last(), onMove: u => moved(fen, u) }); let hint = 0;
    // He says it once: as long as the same piece is in danger, he does not repeat it every move.
    const risk = P.coach ? threatened(fen) || [] : [], fresh = risk.some(s => !warned.includes(s)), danger = fresh ? risk : null; warned = risk;
    title(); const row = acts(btn('Hint', async e => {
      const r = await ref.catch(() => null); if (!r?.pv[0] || !live() || ch.fen() !== fen) return; hint++; const d = fromEvent({ fen, best: r, pattern: 'drift' }, { reveal: false }).tabs[0];
      b.set(fen, { last: last(), onMove: u => moved(fen, u), hit: hint === 1 ? [] : d.show?.hit, arrows: hint === 1 ? [[r.pv[0].slice(0, 2).repeat(2), 'green']] : [[r.pv[0], 'green']] });
      speak(hint === 1 ? `Look at your ${NAME[ch.get(r.pv[0].slice(0, 2)).type]}.` : `${d.label}. ${d.cap}.`);
    }), P.moves.length - base > 1 && btn('Take back', () => { if (P.moves.length - base < 2) return; ch.undo(); ch.undo(); P.moves.splice(-2); save(); yourTurn(); }), btn('Resign', e => sure(e.currentTarget, { ask: 'Resign this game?', no: 'Keep playing', yes: 'Resign', act: () => finish(P.won ? 'You stopped this game' : `${bot.name} wins`, true) })));
    const speak = (x, extra) => side.replaceChildren(P.coach || hint ? talk(x, null, { extra }) : h('p', { class: 'ask' }, x), row);
    danger ? speak('One of your pieces is in danger. Do you see which one?', h('button', { class: 'link', onclick: () => { b.set(fen, { last: last(), hit: danger, onMove: u => moved(fen, u) }); speak(`Your ${NAME[ch.get(danger[0]).type]} is in danger.`); } }, 'Show me')) : speak(P.won && P.moves.length === base ? 'Now find a better move' : 'Your move');
    if (P.won && P.moves.length === base) side.querySelector('.bubble')?.append(h('p', {}, 'Take your time. I play the other side.'));
    if (!danger && P.coach && P.ask !== false && kind === 'chance') chance(fen, row);
  }
  // Focus on missed chances: before your move, is there something to win?
  async function chance(fen, row) {
    const r = await ref.catch(() => null); if (!r?.pv[0] || !live() || ch.fen() !== fen || side.querySelector('.demo') || !side.contains(row)) return;
    const c = new Chess(fen), takes = c.moves({ verbose: true }).filter(m => m.captured), win = takes.filter(m => seeSquare(new Chess(fen), m.to) >= 2), real = win.some(m => uciOf(m) === r.pv[0]) || r.score.mate === 1; since++;
    if (win.length && !real || !shouldAsk({ real, tense: takes.length > 0, since, log })) return;
    const say = (a, x) => side.replaceChildren(talk(a, x), row);
    side.replaceChildren(talk('Look first: can you win a piece, or give checkmate, with this move?', null), acts(btn('Yes, I can', () => { asked(real); say(real ? 'Correct' : 'Not this time', real ? 'Now play it.' : 'Nothing is free here. Play a good, safe move.'); }), btn('No, I can not', () => { asked(!real); say(real ? 'Look again' : 'Correct', real ? 'There is something here. Can you find it?' : 'Nothing is free here. Play a good, safe move.'); })));
  }
  // Focus on danger: before the move counts, look at it from the other side. x: what is wrong with the move, or null.
  function check(u, san, x, explain) {
    tools(talk(`Before you play ${san}`, 'Look at their checks and captures. Can they win something after this move?'), acts(btn('Yes, they can', once(() => {
      asked(!!x); if (x) return explain('Correct, it is not safe');
      tools(talk(`${san} is safe`, "They can't win anything after it. It is good that you checked."), acts(btn('Continue', once(() => commit(u)), 'main')));
    })), btn('No, it is safe', once(() => { asked(!x); if (x) return explain('Look again. It is not safe'); tools(talk('Correct', `${san} is safe.`, { tone: 'good' })); setTimeout(() => live() && commit(u), 800); }))));
  }
  async function moved(fen, u) {
    const next = after(fen, u); b.set(next, { last: sq2(u) });
    if (P.coach && !new Chess(next).isGameOver()) {
      tools(P.coach ? talk(null, 'Let me check…') : h('p', { class: 'quiet' }, busy));
      try {
        const best = await ref, reply = await eng.eval(next, 80000, true); if (!live()) return;
        const loss = winPct(best.score) - 100 + winPct(reply.score);
        const limit = LIMIT[S.set.strict] || 12, x = loss >= limit && best.pv[0] !== u ? await second(eng, fen, u, limit) : null; if (!live()) return;
        if (x) {
          const ev = Object.assign(x.ev, { ply: P.moves.length }); P.events.push(ev); if (x.clear) flash(b.el, 'bad');
          // Without a clear reason he does not interrupt; the move is kept for the look back after the game.
          if (x.tab.cap === MISSED[ev.pattern]) x.tab.say += ' Take your move back and try to find it.';
          const missed = MISSED[ev.pattern] && x.tab.cap === MISSED[ev.pattern], explain = lead => tools(demo(b, { tabs: [x.tab] }, { live: true, explore: { fen, best: ev.best, engine: () => eng }, lead, buttons: [btn('Keep my move', once(() => commit(u))), btn('↻ Take back', once(() => { ev.back = true; save(); yourTurn(); }), 'main')] }));
          if (x.clear && x.tab.said && !x.tab.soft && !missed && P.ask !== false && kind === 'danger' && P.moves.length >= 4 && shouldAsk({ real: true, since, log })) return check(u, x.tab.label, x, explain);
          if (x.clear) { since++; return explain(missed ? x.tab.cap : `Wait. ${x.tab.label}?`); }
        }
        since++;
        // Only clearly fine moves are asked about, so "it is safe" is never half true.
        if (!x && loss < 5 && P.ask !== false && kind === 'danger' && P.moves.length >= 4) {
          const n = new Chess(next), tense = n.moves({ verbose: true }).some(m => m.captured || /[+#]/.test(m.san));
          if (shouldAsk({ real: false, tense, since, log })) return check(u, play(new Chess(fen), u).san, null);
        }
      } catch { /* engine trouble: just play on without the coach */ }
      if (!live()) return;
    }
    commit(u);
  }
  function commit(u) { play(ch, u); P.moves.push(u); save(); title(); botTurn(); }
  async function botTurn() {
    if (over()) return; b.set(ch.fen(), { last: last() }); tools(P.coach ? talk(null, busy) : h('p', { class: 'quiet' }, busy));
    const wait = new Promise(r => setTimeout(r, 550)); let u;
    try { u = await human(bot, P.moves, ch.fen(), eng).catch(() => botMove(ch.fen(), bot, eng, { book: book?.book })); } catch { return live() && tools(h('div', { class: 'err' }, 'The chess engine stopped. Reload the page; your game is saved.')); }
    await wait; if (!live()) return; play(ch, u); P.moves.push(u); save(); title(); yourTurn();
  }
  title(); ch.turn() === me ? yourTurn() : botTurn();
}
