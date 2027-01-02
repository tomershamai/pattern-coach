// Looking back at a game: a summary with a mark for every move, then a walk through the key moments.
import { Chess } from '../vendor/chess.js';
import { cleanPgn } from './core.js';
import { h, show, showFit, board, talk, acts, demo, fromEvent, plural, cheer, moving } from './ui.js';
import { fromLichess } from './practice.js';
import { MARKS, KINDS, VERSION, kindOf, tally, praise, playedLike, known } from './marks.js';
import { replay } from './replay.js';

const ORDER = ['brilliant', 'tricky', 'great'];
export const sign = (k, cls = '') => h('i', { class: `mk mk-${k} ${cls}`, 'aria-hidden': 'true' }, MARKS[k].sign);


// Your chance to win during the game. A dot for each moment; tapping the picture opens the game there.
function graph(line, dots, open) {
  const n = line.length - 1 || 1, X = i => (300 * i / n).toFixed(1), Y = v => (80 - .8 * v).toFixed(1), b = h('button', { class: 'wingraph' + (moving() ? ' draw' : ''), 'aria-label': 'Your chance to win during the game. Tap to open the game at that moment.', onclick: e => { const r = b.getBoundingClientRect(); open(e.clientX ? Math.round(n * (e.clientX - r.left) / r.width) : 0); } });
  b.innerHTML = `<svg viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="M0 80L${line.map((v, i) => `${X(i)} ${Y(v)}`).join('L')}L300 80z"/><path class="mid" d="M0 40H300"/><path class="ln" d="M${line.map((v, i) => `${X(i)} ${Y(v)}`).join('L')}"/></svg>${dots.map(([i, k]) => `<i class="dot mk-${k}" style="left:${100 * i / n}%;top:${100 - line[i]}%"></i>`).join('')}`;
  return b;
}
// w: how many moments come as a puzzle, so the sentence and the puzzles always agree.
const words = (t, res, w, some) => {
  const g = t.brilliant[0], s = t.great[0], bad = t.blunder[0] + t.mistake[0] + t.miss[0];
  if (g) return [`You played ${g === 1 ? 'a brilliant move' : `${g} brilliant moves`}!`, 'You gave up a piece, and it was the right idea. I will show it to you.'];
  if (!w && bad) return ['Almost a clean game', 'The table shows where you lost a little. Nothing here is big enough for a lesson.'];
  if (!w) return ['A clean game', res === 'loss' ? 'You made no big mistakes. Your opponent played well.' : 'You made no big mistakes. Well played.'];
  if (s) return [`You found ${s === 1 ? 'a great move' : `${s} great moves`}`, `There ${w === 1 ? 'is also one moment' : `are also ${w} moments`} where you can do better. Let's look.`];
  if (some) return [res === 'win' ? 'You won, and you can still learn from it' : 'Let’s start with the most important ones', `I chose the ${w} moments that changed the game most. You can look at the others later.`];
  return [res === 'win' ? 'You won, and you can still learn from it' : 'Let’s find the better moves', `There ${w === 1 ? 'is one moment' : `are ${w} moments`} where you had a better move. Can you find ${w === 1 ? 'it' : 'them'}?`];
};

// The game plays on the board while it is checked: the board follows the move that the engine looks at, never faster than you can see.
function playing(g) {
  const c = new Chess(); try { c.loadPgn(cleanPgn(g.pgn)); } catch { return { els: [], to: () => {} }; }
  const mv = c.history({ verbose: true }); if (!mv.length) return { els: [], to: () => {} };
  const b = board(mv[0].before, { color: g.color, label: 'Your game, move by move' }), cap = h('p', { class: 'meta num' }, 'Start'); let k = 0, goal = 0, t = 0;
  const step = () => {
    t = 0; if (k >= goal || k && !b.el.isConnected) return; const m = mv[k++]; b.set(m.after, { last: [m.from, m.to] }); cap.textContent = `${Math.floor((k - 1) / 2) + 1}${m.color === 'w' ? '.' : '...'} ${m.san}`;
    t = setTimeout(step, goal - k > 6 ? 260 : 420);
  };
  return { els: [h('div', { class: 'film' }, b.el, cap)], to: x => { goal = Math.max(goal, Math.min(mv.length, Math.round(x * mv.length))); if (!t) step(); } };
}
// After the last position: what you found, and another try at the ones you missed.
export function results(list, res, { retry, first, then }) {
  const asked = list.filter(x => x.e), missed = list.filter((x, i) => x.e && !res[i]), ok = asked.length - missed.length, one = missed.length === 1;
  show(h('div', { class: 'narrow' }, h('div', { class: 'score', 'aria-hidden': 'true' }, list.map((x, i) => x.t ? sign(x.t.k) : h('i', { class: res[i] ? 'y' : 'n' }, res[i] ? '✓' : '✕'))), h('h1', {}, !asked.length ? 'Review finished' : ok ? `You found ${ok} of ${plural(asked.length, 'better move')}` : asked.length === 1 ? 'That was a hard one' : 'These were hard to find'),
    h('p', {}, !missed.length ? 'Well done. Now play another game with these moves in mind.' : `Try the ${one ? 'one' : missed.length} you missed again now.${missed.some(x => x.e.id) ? ` ${one ? 'It also comes' : 'They also come'} back in your training.` : ''}`),
    missed.length ? h('button', { class: 'main wide', onclick: () => retry(missed) }, `Try ${one ? 'the one' : `the ${missed.length}`} you missed again`) : null,
    h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: missed.length ? '' : 'main', onclick: first[1] }, first[0]), then ? h('button', { onclick: then[1] }, then[0]) : null)));
}
// o: { back, label, marks: async progress => marks, ask: shows one mistake as a puzzle }
export function reviewGame(g, o) {
  const top = () => h('div', { class: 'top' }, h('button', { class: 'link', onclick: o.back }, o.label), h('span', { class: 'mid' }, g.opponent, g.oppRating ? h('small', { class: 'quiet' }, ` ${g.oppRating}`) : null), g.result ? h('span', { class: 'res ' + g.result }, { win: 'You won', loss: 'You lost', draw: 'Draw' }[g.result]) : null);
  const again = () => reviewGame(g, o), whole = (ply = 0) => replay(g, { ply, marks: g.marks, label: 'Review', back: again, explain: i => walk([{ e: g.analysis.events[i] }], again) });
  const moments = () => {
    const good = (g.marks?.top || []).slice().sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k) || b.gap - a.gap).slice(0, 5);
    return [...g.analysis.events.filter(e => !e.back).map(e => ({ ply: e.ply, e })), ...good.map(t => ({ ply: t.ply, t }))].sort((a, b) => a.ply - b.ply);
  };
  // A long list helps nobody: first the moments that matter most, in the order of the game. The others wait behind a second button.
  const FEW = 5, most = L => { if (L.length <= FEW + 1) return L; const good = L.filter(x => x.t).slice(0).sort((a, b) => ORDER.indexOf(a.t.k) - ORDER.indexOf(b.t.k) || b.t.gap - a.t.gap).slice(0, 1), bad = L.filter(x => x.e).sort((a, b) => b.e.loss - a.e.loss).slice(0, FEW - good.length); return [...good, ...bad].sort((a, b) => a.ply - b.ply); };
  // One moment after the other: a mistake is a puzzle, a very good move gets its applause.
  const done = new Set();
  function walk(list, then) {
    list.forEach(x => done.add(x.ply ?? x.e?.ply)); const res = [], step = i => {
      if (i >= list.length) return then === again && list.length === 1 ? again() : end(list, res);
      const { e, t } = list[i], next = () => step(i + 1); if (e) return o.ask(e, i, list.length, res, next, kind(e), g, () => again());
      const c = new Chess(); c.loadPgn(cleanPgn(g.pgn)); const m = c.history({ verbose: true })[t.ply], b = board(m.before, { color: g.color });
      const spec = fromEvent({ fen: m.before, uci: null, reply: null, best: { score: t.score, pv: t.pv }, pattern: 'drift' }, { reveal: false }), tab = spec.tabs[0], own = tab.said ? ` ${tab.say}` : ''; Object.assign(tab, { say: praise(t, m.before) + own, cap: MARKS[t.k].name, said: true }); res.push(true);
      const set = b.set; b.set = (f, x = {}) => set(f, f === m.after ? { ...x, badge: [m.to, t.k] } : x);
      const dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, list.map((x, k) => h('i', { class: k < i ? (res[k] ? 'y' : 'n') : k === i ? 'y new' : '' })));
      showFit(h('div', { class: 'split' }, h('div', { class: 'left' }, h('div', { class: 'qtop' }, h('button', { class: 'link quit', onclick: again }, 'Stop'), dots), b.el), h('div', { class: 'under' }, demo(b, spec, { lead: `${MARKS[t.k].name}! You played ${m.san}`, only: true, buttons: [h('button', { class: 'main', onclick: next }, i + 1 < list.length ? 'Next' : 'Finish')] })))); if (t.k === 'brilliant') cheer();
    }; step(0);
  }
  const kind = e => (g.marks ? kindOf(g.marks, e.ply) : e.loss >= 20 ? 'blunder' : 'mistake');
  const end = (list, res) => { const left = moments().filter(x => !done.has(x.ply)); results(list, res, { retry: l => walk(l, null), first: ['Back to the review', again], then: left.length ? [`Show the other ${left.length}`, () => walk(left, null)] : [o.label, o.back] }); };
  const body = h('div', { class: 'rv' }), page = h('div', { class: 'narrow review' }, top(), body);
  const paint = () => {
    const m = g.marks, t = tally(m, g.color), L = moments(), top5 = most(L), [a, b] = words(t, g.result, top5.filter(x => x.e).length, top5.length < L.length), n = top5.length, sc = /lichess/.test(g.url || '') ? fromLichess : r => r, own = known(g), acc = own || m.acc, like = [playedLike(acc[0], g.rating, g.result, sc, !!own), playedLike(acc[1], g.oppRating, { win: 'loss', loss: 'win' }[g.result] || g.result, sc, !!own)];
    body.replaceChildren(talk(a, b, { tone: t.brilliant[0] || !L.some(x => x.e) ? 'good' : '' }),
      n ? h('button', { class: 'main wide', onclick: () => walk(top5, null) }, n === 1 ? 'Go through the key moment' : n < L.length ? `Go through the ${n} most important moments` : `Go through the ${n} key moments`) : '', n < L.length ? h('button', { class: 'wide', onclick: () => walk(L, null) }, `Go through all ${L.length}`) : '', h('button', { class: 'wide', onclick: () => whole(0) }, 'See the whole game'),
      h('h2', {}, 'Your chance to win'), graph(m.line, L.map(x => [x.ply + 1, x.t ? x.t.k : kind(x.e)]), whole),
      h('table', { class: 'marks' }, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', { scope: 'col' }, 'You'), h('th', {}, ''), h('th', { scope: 'col' }, 'Opponent'))),
        h('tbody', {}, acc[0] !== null && h('tr', { class: 'acc' }, h('th', { scope: 'row' }, 'Accuracy'), h('td', {}, h('b', { class: 'num' }, acc[0].toFixed(1))), h('td', {}, ''), h('td', {}, h('b', { class: 'num' }, acc[1]?.toFixed(1) ?? '–'))),
          like[0] && h('tr', { class: 'acc' }, h('th', { scope: 'row' }, 'Played like'), h('td', {}, h('b', { class: 'num' }, like[0])), h('td', {}, ''), h('td', {}, h('b', { class: 'num' }, like[1] ?? '–'))),
          KINDS.map(k => h('tr', { class: t[k][0] + t[k][1] ? '' : 'none', title: MARKS[k].what }, h('th', { scope: 'row' }, MARKS[k].name), h('td', { class: 'num' }, t[k][0]), h('td', {}, sign(k)), h('td', { class: 'num' }, t[k][1]))))),
      own ? h('p', { class: 'small quiet' }, 'This game was also reviewed on Chess.com. The accuracy here is the number from Chess.com.') : '',
      h('details', {}, h('summary', {}, 'What do the marks mean?'), h('dl', { class: 'what' }, KINDS.flatMap(k => [h('dt', {}, sign(k), MARKS[k].name), h('dd', {}, MARKS[k].what)])), like[0] && h('p', { class: 'small quiet' }, `"Played like" is a rough guess of the rating a player showed in this one game. ${own ? 'It uses the accuracy and the rating.' : 'It uses the accuracy, the rating and the result.'}`), h('p', { class: 'small quiet' }, 'Other apps use their own engine and formula, so their marks and numbers can be a little different.')));
  };
  show(page);
  if (g.marks?.v === VERSION) return paint();
  const bar = h('progress', { max: 1, value: 0, 'aria-label': 'Reviewing the game' }), film = playing(g);
  body.replaceChildren(talk('Let me look at every move', 'You can watch your game while I check it. This is only needed the first time.'), ...film.els, bar);
  o.marks(x => { bar.value = x; film.to(x); }, () => !page.isConnected).then(m => { if (!page.isConnected || !m) return; g.marks = m; paint(); }).catch(() => { if (page.isConnected) body.replaceChildren(h('div', { class: 'err' }, 'The review did not work. Try again.'), h('button', { class: 'main', onclick: again }, 'Try again')); });
}

