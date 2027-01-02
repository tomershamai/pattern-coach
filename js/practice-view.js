// The Practice screen: the opening against someone who leaves the script, with the coach reading each move.
import { Chess } from '../vendor/chess.js';
import { classifyDeep } from './quiet.js';
import { play, winPct, NAME, seeSquare } from './core.js';
import { h, plural, showFit, board, sq2, demo, MISSED, once, after, talk, acts, taken, cheer, flash } from './ui.js';
import { guess, loadNet } from './human.js';
import { key, level, tree, met, entries, careful, blend, reply, tells, todo } from './practice.js';
import { partner, OPEN_LIMIT, second } from './play.js';
import { drawWhy } from './core.js';
import { BOTS, botMove } from './bot.js';
import { portrait } from './faces.js';

const AFTER = 5;                              // your moves after they leave the script
const lower = s => s[0].toLowerCase() + s.slice(1), pause = ms => new Promise(r => setTimeout(r, ms));

export async function practise(ctx, course, back) {
  const { S } = ctx, eng = ctx.engine(), me = course.color, games = ctx.scoped(), lv = level(games, S.set.partner), foe = lv.pick && BOTS.find(b => b.id === lv.pick), STOP = OPEN_LIMIT[S.set.strictOpen] || 25, strict = S.set.strictOpen === 'strict', T = tree(course), real = met(games, me);
  const all = (await S.store.get('practice')) || {}, rec = { n: 0, clean: 0, seen: {}, ...all[course.id] }, guided = rec.n < 2;
  // Which start: the ones you meet most in your own games come up more often.
  const starts = entries(course), weight = starts.map(s => 1 + 3 * games.filter(g => g.color === me && firstMoves(g, s.length) === s.join(' ')).length / Math.max(1, games.length));
  let r = Math.random() * weight.reduce((a, b) => a + b, 0), si = 0; while (si < starts.length - 1 && (r -= weight[si]) > 0) si++;
  const start = line(starts[si]), stay = Math.floor(Math.random() * 3);          // replies they still play by the book after the opening is on the board
  const ch = new Chess(), moves = [], events = [], small = [], b = board(ch.fen(), { color: me, live: true }), side = h('div', { class: 'under' }), mat = h('div', { class: 'matbox' }), count = () => mat.replaceChildren(taken(ch.fen(), me));
  let helped = false, noted = false, booked = 0, off = null, mineAfter = 0, ref = null, prev = null, net = null;
  const on = () => b.el.isConnected, last = () => moves.length ? sq2(moves.at(-1)) : undefined, said = (...x) => side.replaceChildren(...x.filter(Boolean));
  const btn = (t, f, c) => h('button', { onclick: f, class: c }, t), inStart = () => moves.length < start.length;
  showFit(h('div', { class: 'top' }, h('button', { class: 'link', onclick: back }, 'Back'), h('span', { class: 'mid' }, course.name), foe ? h('span', { class: 'vs small', title: foe.name }, portrait(foe.id, 28), foe.name, h('span', { class: 'lv num' }, foe.level)) : h('span', { class: 'quiet small' }, lv.rating ? `Plays like ${lv.rating}` : '')), h('div', { class: 'split' }, h('div', { class: 'left' }, b.el, mat), side)); count();
  const getting = loadNet(lv.net).then(n => { net = n; }, () => {});

  // ---------- them ----------
  async function theirs() {
    if (over()) return; const fen = ch.fen(), begun = Date.now(), book = (T.get(key(fen)) || []).filter(s => !s.mine); let u, m = null;
    const before = prev || eng.eval(fen, 80000, true); before.catch?.(() => {});
    if (inStart()) u = start[moves.length];
    else {
      if (!net) await getting; if (!on()) return;
      const mode = off ? 'free' : book.length && booked < stay ? 'book' : 'leave';
      if (net && lv.strong && mode !== 'book') { u = await blend(guess(net, moves), fen, eng, lv.strong); if (!on()) return; }
      else if (net) { let ps = guess(net, moves); if (mode !== 'book' && lv.care && Math.random() < lv.care) ps = await careful(ps, fen, eng, lv.tol, lv.nodes); if (!on()) return; m = reply({ fen, people: ps, own: real.get(key(fen)), book, mode, temp: lv.temp, seen: rec.seen }); u = m.uci; }
      else u = mode === 'book' ? book[Math.floor(Math.random() * book.length)].uci : await botMove(fen, partner(ctx), eng).catch(() => null);
      if (!u) return broken();
    }
    const scripted = inStart() || book.some(s => s.uci === u), next = after(fen, u);
    let cost = 0; ref = null; prev = null;
    if (!new Chess(next).isGameOver()) { ref = eng.eval(next, 80000, true); try { const [x, y] = await Promise.all([before, ref]); cost = winPct(x.score) - 100 + winPct(y.score); } catch { return broken(); } }
    await pause(Math.max(0, (moves.length ? (guided ? 1500 : 2400) : 500) - (Date.now() - begun))); if (!on()) return;
    const san = play(ch, u).san, t = tells(fen, u, false), left = !scripted && !off; moves.push(u); count(); if (scripted && !inStart()) booked++;
    if (left) off = { k: key(fen) + ' ' + u, san, n: Math.ceil(moves.length / 2), met: m?.met || 0 };
    yours({ san, t, cost, scripted, left });
  }
  // What the coach makes of their move. The first rounds come with help, later ones only name the move.
  function read({ san, t, cost, scripted, left }) {
    const does = t.slow && cost < 3 ? '' : t.text, c = new Chess(ch.fen()), to = moves.at(-1).slice(2, 4), mine = (T.get(key(ch.fen())) || []).find(s => s.mine);
    const met = left && off.met ? ` You saw this in ${plural(off.met, 'real game')}.` : '';
    if (!guided) return [left ? `${san} is not in your lesson` : `They played ${san}`, (left ? met.trim() : '') || 'What do you play now?'];
    let then;
    if (cost >= 8) then = 'It is also a mistake. Can you use it?';
    else if (t.took && seeSquare(c, to) >= 1) then = 'Can you take back?';
    else if (scripted && mine) then = `Your next idea: ${lower(mine.why)}.`;
    else if (t.threat) then = /^Check/.test(does) ? '' : 'Answer this first.';
    else { const jobs = todo(ch.fen(), me); then = left && !['scandi', 'attack'].includes(course.id) ? `Your plan is the same: ${lower(course.idea)}` : jobs.length ? `You still need to ${jobs.join(' and ')}.` : 'Which of your pieces can do more?'; }
    return [left ? `${san} is not in your lesson` : `They played ${san}`, `${does || (scripted ? '' : 'It does not attack anything new.')}${met} ${cost >= 8 && !does ? then.replace('also ', '') : then}`.trim()];
  }

  // ---------- you ----------
  function yours(x) {
    if (over()) return; const fen = ch.fen(); ref ||= eng.eval(fen, 80000, true); ref.catch(() => {}); let hint = 0;
    const put = (o = {}) => b.set(fen, { last: last(), onMove: u => moved(fen, u, x), ...o });
    const [head, body] = x ? read(x) : [rec.n ? 'Same opening, new game' : 'Now play a real game', guided ? `Soon they will play a move that is not in your lesson. Start with ${starts[si][0]}.` : 'Play your opening.'];
    const row = acts(btn('Hint', async () => {
      const r = await ref.catch(() => null); if (!r?.pv[0] || !on() || ch.fen() !== fen) return; hint++; helped = true;
      const book = inStart() ? start[moves.length] : (T.get(key(fen)) || []).find(s => s.mine)?.uci, u = book || r.pv[0], piece = NAME[ch.get(u.slice(0, 2)).type];
      put({ arrows: [[hint === 1 ? u.slice(0, 2).repeat(2) : u, 'green']] });
      side.querySelector('.talk').replaceWith(hint === 1 ? talk(`Look at your ${piece}`, body) : talk(play(new Chess(fen), u).san, tells(fen, u, true).text || 'This is the strongest move here.'));
    }));
    put({ hit: guided && x?.t.threat ? x.t.hit : [] }); said(talk(head, body), row);
  }
  async function moved(fen, u, x) {
    const next = after(fen, u), san = play(new Chess(fen), u).san, book = (T.get(key(fen)) || []).filter(s => s.mine), hit = book.find(s => s.uci === u);
    if (inStart() && u !== start[moves.length]) {
      const want = play(new Chess(fen), start[moves.length]).san; b.set(fen, { last: last(), arrows: [[start[moves.length], 'green']], onMove: v => moved(fen, v, x) });
      return side.querySelector('.talk').replaceWith(talk(`${san} starts another opening`, `In this opening, play ${want} here.`));
    }
    b.set(next, { last: sq2(u) });
    if (new Chess(next).isGameOver()) return commit(u);
    if (inStart() || hit) { said(talk(san, hit?.why ? hit.why + '.' : null, { tone: 'good' })); return commit(u); }
    said(talk(null, 'Let me check…'));
    let best, rep; try { best = await ref; prev = eng.eval(next, 80000, true); rep = await prev; } catch { return broken(); } if (!on()) return;
    const loss = u === best.pv[0] ? 0 : winPct(best.score) - 100 + winPct(rep.score), bestSan = play(new Chess(fen), best.pv[0]).san;
    const again = loss >= STOP ? await second(eng, fen, u, STOP).catch(() => null) : null; if (!on()) return;
    if (again?.clear) return stop(fen, again);
    const why = tells(fen, u, true), does = why.slow ? '' : why.text;
    // Without help beforehand, their move is explained afterwards.
    const theirs = !guided && x && !x.scripted && x.t.text && !(x.t.slow && x.cost < 3) ? ` Now look at their ${x.san}: ${lower(x.t.text)}` : '';
    // Smaller mistakes are kept for the end of the round instead of being pointed out move by move.
    if (loss >= 12) small.push({ fen, uci: u, ply: moves.length, loss: Math.round(loss), best: { score: best.score, pv: best.pv }, reply: { score: rep.score, pv: rep.pv }, ...await classifyDeep(fen, u, best, rep, eng, true) }); if (!on()) return;
    if (loss >= 6) said(strict ? talk(`${san} is OK`, `${bestSan} was better.${theirs}`) : talk(san, `${does}${theirs}`.trim() || null));
    else said(talk(x?.cost >= 8 && loss < 3 ? `Good, you used their mistake` : book.length ? `${san} is also good` : `${san} is good`, `${does || 'It is a safe move.'}${book.length ? ` In your lesson, you played ${book[0].san}.` : ''}${theirs}`, { tone: 'good' }));
    commit(u);
  }
  // A costly move: see why it fails, then find something better and carry on from there.
  // Saved as soon as something goes wrong, so leaving the round does not erase it.
  async function record(end) {
    if (!noted) { rec.n++; noted = true; } if (end && !events.length && !helped) rec.clean++;
    if (off) { const v = events.length ? 'bad' : helped ? null : 'ok'; if (v) { delete rec.seen[off.k]; rec.seen[off.k] = v; } const ks = Object.keys(rec.seen); if (ks.length > 200) delete rec.seen[ks[0]]; }
    all[course.id] = rec; await S.store.set('practice', all);
  }
  function stop(fen, { ev, d, tab }) {
    ev.ply = moves.length; if (!events.some(e => e.fen === fen)) events.push(ev); record(false); flash(b.el, 'bad'); let go = ev.best.pv[0]; prev = null; const good = d.tabs.filter(t => t.kind === 'good');
    said(demo(b, { tabs: [tab] }, { live: true, lead: tab.cap === MISSED[ev.pattern] ? tab.cap : `Wait. ${tab.label}?`, quest: `Find something better than ${tab.label}`, hidden: { ...d, tabs: good }, explore: { fen, best: ev.best, last: last(), engine: () => eng },
      onFound: v => { go = v; }, buttons: [btn('Continue', once(() => { b.set(after(fen, go), { last: sq2(go) }); said(talk(play(new Chess(fen), go).san, tells(fen, go, true).text || null, { tone: 'good' })); commit(go); }), 'main')] }));
  }
  function commit(u) { play(ch, u); count(); moves.push(u); if (off) mineAfter++; if (over()) return; if (mineAfter >= AFTER || moves.length >= 30) return setTimeout(() => on() && finish(), 1300); theirs(); }
  function over() { if (!ch.isGameOver()) return false; finish(); return true; }
  const broken = () => { if (on()) said(h('div', { class: 'err' }, 'The chess engine stopped. Reload the page and start again.')); };

  async function finish() {
    const mate = ch.isCheckmate(), won = mate && ch.turn() !== me; let win = null;
    if (!ch.isGameOver()) { const r = await eng.eval(ch.fen(), 80000, true).catch(() => null); if (r) win = ch.turn() === me ? winPct(r.score) : 100 - winPct(r.score); }
await record(true); if (!events.length && !helped && off) cheer(); if (!on()) return;
    const stand = ch.isDraw() || ch.isThreefoldRepetition() ? drawWhy(ch, me) : mate ? (won ? 'You won by checkmate.' : 'You lost by checkmate.') : win === null ? '' : win >= 62 ? 'Your position is better now.' : win >= 38 ? 'The position is about equal.' : events.length ? 'Your position is worse now. Look at what went wrong.' : small.length ? 'Smaller mistakes made your position worse.' : 'Your position is a little worse now.';
    b.set(ch.fen(), { last: last() });
    said(talk(events.length ? plural(events.length, 'big mistake') : won ? 'Checkmate!' : helped ? 'No big mistakes, with some help' : 'No big mistakes', `${off ? `New move: ${off.san} on move ${off.n}. ` : ''}${stand}`, { tone: events.length ? '' : 'good', small: small.length ? `You can ${events.length ? 'also ' : ''}look at ${plural(small.length, 'smaller mistake')}.` : events.length ? 'Play again to practise it.' : 'Next time, they will play something different.' }),
      acts(events.length + small.length ? btn('See my mistakes', () => ctx.review({ opponent: course.name, color: me, analysis: { events: [...events, ...small].sort((x, y) => x.ply - y.ply) }, back })) : null, ch.isGameOver() ? null : btn('Keep playing', () => ctx.playFrom({ bot: partner(ctx).id, color: me, coach: true, moves, events: [] })), btn('Again', () => practise(ctx, course, back), 'main')));
  }
  me === 'w' ? yours(null) : (said(talk('They play first', guided ? 'Soon they will play a move that is not in your lesson. I will help you.' : 'Play your opening.')), theirs());
}
const firstMoves = (g, n) => (g.pgn.split(/\n\n/).pop().replace(/\{[^}]*\}/g, '').replace(/\d+\.+/g, ' ').trim().split(/\s+/).slice(0, n).join(' '));
const line = sans => { const c = new Chess(); return sans.map(s => { const m = c.move(s); return m.from + m.to + (m.promotion || ''); }); };
