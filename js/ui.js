// Shared building blocks: elements, the board, and the visual explanations.
import { Chess } from '../vendor/chess.js';
import { Chessground } from '../vendor/chessground.js';
import { play, uciOf, winPct, classify } from './core.js';
import { lesson } from './ideas.js';

const $ = s => document.querySelector(s), main = $('#main');
export const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'class') el.className = v; else if (k === 'style') el.style.cssText = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false)); return el;
}
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const date = t => t ? new Date(t * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No date';
let toastT; export function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3500); }
export const show = (...kids) => { main.classList.remove('solo', 'fit'); main.replaceChildren(...kids.flat(9).filter(Boolean)); };

// Same, but everything stays on one screen: the board shrinks if needed and the buttons never move away.
export const showFit = (...kids) => { show(...kids); main.classList.add('fit'); scrollTo(0, 0); };

// ---------- the coach ----------
const MOUTH = { good: 'M20 36q8 7 16 0', bad: 'M21 38q7-4 14 0', '': 'M21 36.500h14' };
const face = tone => { const w = h('span', { class: 'coach', 'aria-hidden': 'true' }); w.innerHTML = `<svg viewBox="0 0 56 56" width="52" height="52"><rect width="56" height="56" rx="28" fill="#2f5a41"/><path d="M10 56c1-9 9-12 18-12s17 3 18 12z" fill="#d3d8bf"/><circle cx="28" cy="28" r="15" fill="#e9c4a0"/><path d="M12 25c0-11 7-16 16-16s16 5 16 16c-5-5-10-6-16-6s-11 1-16 6z" fill="#3a2a20"/><g fill="none" stroke="#1b2a21" stroke-width="1.8" stroke-linecap="round"><circle cx="22" cy="28" r="4.200"/><circle cx="34" cy="28" r="4.200"/><path d="M26.200 28h3.600"/><path d="${MOUTH[tone] || MOUTH['']}"/></g><circle cx="22" cy="28" r="1.300" fill="#1b2a21"/><circle cx="34" cy="28" r="1.300" fill="#1b2a21"/></svg>`; return w; };
// head: a few words, body: what the coach says, small: a side note
export const talk = (head, body, { tone = '', small, extra } = {}) => h('div', { class: 'talk ' + tone }, face(tone), h('div', { class: 'bubble', 'aria-live': 'polite' }, head && h('p', { class: 'ask' }, head), body && h('p', {}, body), small && h('p', { class: 'small quiet' }, small), extra));
export const acts = (...b) => h('div', { class: 'acts' }, b);

export function board(fen, { color = 'w', onMove, onTap, last, arrows = [], hit = [], label, live = false } = {}) {
  const box = h('div', { class: 'board' + (onMove || onTap ? ' play' : ''), role: 'img', 'aria-label': label || 'Chess position' }), inner = h('div'); box.append(inner);
  const api = { el: box };
  const conf = (f, o = {}) => {
    const ch = new Chess(f), turn = ch.turn() === 'w' ? 'white' : 'black', dests = new Map();
    if (o.onMove) for (const m of ch.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
    return { fen: f, orientation: color === 'w' ? 'white' : 'black', turnColor: turn, check: ch.inCheck(), lastMove: o.last, coordinates: true, viewOnly: !live, // fixed at creation: the board only listens for taps if it starts live
     
      animation: { enabled: !matchMedia('(prefers-reduced-motion: reduce)').matches, duration: 220 }, highlight: { lastMove: true, check: true, custom: new Map((o.hit || []).map(s => [s, 'hit'])) },
      movable: { free: false, color: o.onMove ? turn : undefined, dests, showDests: true, events: { after: (a, b) => { const m = ch.moves({ verbose: true }).find(x => x.from === a && x.to === b && (!x.promotion || x.promotion === 'q')); o.onMove(uciOf(m)); } } },
      premovable: { enabled: false }, draggable: { enabled: !!o.onMove, showGhost: true }, selectable: { enabled: true }, events: { select: s => o.onTap?.(s) },
      drawable: { enabled: false, visible: true, autoShapes: (o.arrows || []).filter(a => a[0]).map(([u, brush]) => ({ orig: u.slice(0, 2), dest: u.slice(2, 4), brush })) } };
  };
  requestAnimationFrame(() => { if (!box.isConnected) return; api.cg = Chessground(inner, conf(fen, { onMove, onTap, last, arrows, hit })); if (api.next) { api.cg.set(api.next); } });
  const fixed = live;                           // boards made live stay live; others wake only while a move is wanted
  api.set = (f, o = {}) => { box.classList.toggle('play', !!(o.onMove || o.onTap)); const want = fixed || !!(o.onMove || o.onTap);
    if (want !== live && api.cg) { live = want; api.cg.destroy(); const n = h('div'); box.replaceChildren(n); api.cg = Chessground(n, conf(f, o)); return; }
    live = want; const c = conf(f, o); if (api.cg) { api.cg.cancelMove(); api.cg.set(c); } else api.next = c; };
  return api;
}
export const after = (fen, uci) => { const c = new Chess(fen); play(c, uci); return c.fen(); };
export const sq2 = u => [u.slice(0, 2), u.slice(2, 4)];


// ---------- pattern pictures ----------
// Tiny diagrams: green = attacker, red = target, grey = in between. Coordinates on a 4x4 board.
const PIC = {
  fork: { a: [[1, 2]], t: [[0, 0], [3, 1]], l: [[1, 2, 0, 0], [1, 2, 3, 1]] },
  discovered: { a: [[0, 3], [2, 3]], m: [[1, 2]], t: [[3, 0]], l: [[0, 3, 3, 0]], d: [[1, 2, 2, 3]] },
  skewer: { a: [[0, 1]], t: [[2, 1], [3, 1]], l: [[0, 1, 3, 1]] },
  defender: { a: [[0, 3]], t: [[3, 0]], m: [[2, 1]], x: [[2, 1]], l: [[0, 3, 2, 1]] },
  pinned: { a: [[0, 2]], m: [[2, 2]], t: [[3, 2]], l: [[0, 2, 3, 2]] },
  loose: { a: [[0, 3]], t: [[3, 0]], l: [[0, 3, 3, 0]], ring: [[3, 0]] },
  cheap: { s: [[1, 2]], t: [[2, 1]], big: true, l: [[1, 2, 2, 1]] },
  count: { a: [[0, 3], [0, 1]], t: [[2, 1]], m: [[3, 0]], l: [[0, 3, 2, 1], [0, 1, 2, 1]] },
  backrank: { a: [[0, 0]], t: [[2, 0]], m: [[1, 1], [2, 1], [3, 1]], l: [[0, 0, 2, 0]] },
  mate: { a: [[1, 1], [0, 3]], t: [[2, 0]], l: [[1, 1, 2, 0], [0, 3, 1, 1]] },
  chase: { s: [[1, 3]], t: [[2, 2]], l: [[1, 3, 2, 2]], d: [[2, 2, 3, 0]] },
  clear: { a: [[1, 3]], m: [[2, 1]], t: [[1, 0]], l: [[1, 3, 1, 0]], d: [[1, 1, 2, 1]] },
  promo: { a: [[1, 2]], l: [[1, 2, 1, 0]], ring: [[1, 0]] },
};
export function pic(id, size = 64) {
  const p = PIC[id]; if (!p) return null; const c = v => v * 16 + 8, S = [];
  for (let i = 0; i < 16; i++) S.push(`<rect x="${(i % 4) * 16}" y="${(i >> 2) * 16}" width="16" height="16" fill="var(--sq-${(i % 4 + (i >> 2)) % 2 ? 'dark' : 'light'})"/>`);
  const line = (l, dash) => { const [x, y, u, v] = l.map(c), n = Math.hypot(u - x, v - y), e = [u - (u - x) / n * 6, v - (v - y) / n * 6]; return `<line x1="${x}" y1="${y}" x2="${e[0]}" y2="${e[1]}" stroke="#14532d" stroke-width="2.6" ${dash ? 'stroke-dasharray="3 3"' : 'marker-end="url(#ah)"'}/>`; };
  (p.l || []).forEach(l => S.push(line(l))); (p.d || []).forEach(l => S.push(line(l, true)));
  const dot = (cl, r, f) => (p[cl] || []).forEach(([x, y]) => S.push(`<circle cx="${c(x)}" cy="${c(y)}" r="${r}" fill="${f}" stroke="#fff" stroke-width="1.2"/>`));
  dot('a', 5, '#1f7a44'); dot('s', 3.6, '#1f7a44'); dot('m', 4.4, '#7b857e'); dot('t', p.big ? 6.6 : 5, '#c0322b');
  (p.ring || []).forEach(([x, y]) => S.push(`<circle cx="${c(x)}" cy="${c(y)}" r="7.4" fill="none" stroke="#c0322b" stroke-width="1.6" stroke-dasharray="3 2"/>`));
  (p.x || []).forEach(([x, y]) => S.push(`<path d="M${c(x) - 4} ${c(y) - 4}l8 8m0-8l-8 8" stroke="#c0322b" stroke-width="2.4"/>`));
  const w = h('span', { class: 'pic', 'aria-hidden': 'true' }); w.innerHTML = `<svg viewBox="0 0 64 64" width="${size}" height="${size}"><defs><marker id="ah" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="3.6" markerHeight="3.6" orient="auto"><path d="M0 0L6 3L0 6z" fill="#14532d"/></marker></defs>${S.join('')}</svg>`; return w;
}

// ---------- visual explanation ----------
// Plays a line on the board up to the moment that matters, and marks it there.
export function lineTab(kind, label, fen, moves, show, fallback, say) {
  const fens = [fen], sans = [], c = new Chess(fen), mv = [];
  for (const u of moves.slice(0, 8)) { try { sans.push(play(c, u).san); fens.push(c.fen()); mv.push(u); } catch { break; } }
  const lead = kind === 'bad' ? 1 : 0;
  if (!show && mv.length > lead) {              // nothing named: still mark the reply and what falls later in the line
    const t = new Chess(fen), falls = []; mv.forEach((u, i) => { const x = play(t, u); if (x.captured && x.captured !== 'p' && i % 2 === lead && i > lead) falls.push(i); });
    show = { step: 0, pre: true, short: fallback, arrows: [mv[lead]], hit: [] };
    if (falls.length) { const i = falls[0]; show = { step: i - lead, pre: true, short: fallback, arrows: [mv[i]], hit: [mv[i].slice(2, 4)] }; }
  }
  const key = Math.min(show ? lead + show.step + (show.pre ? 0 : 1) : Math.min(lead + 1, mv.length), mv.length);
  return { kind, label, fens, sans, mv, key, show, cap: show?.short || fallback, say: say || (kind === 'bad' ? (fallback === 'No single reason' ? 'Your position just got a little worse. Step through and you will feel it.' : 'It happens a few moves later. Step through and watch.') : 'Step through to see where it leads.') };
}
export function fromEvent(ev, { reveal = true } = {}) {
  const l = lesson(ev), san = u => play(new Chess(ev.fen), u).san, tabs = [];
  const lost = { walked_into_tactic: `Costs about ${ev.lost} points`, allowed_mate: 'Allows checkmate', king_exposed: 'Check after check', lost_pawn: 'Costs a pawn', passed_pawn: 'Their pawn runs' }[ev.pattern] || 'No single reason';
  if (reveal && ev.uci && ev.reply?.pv.length) tabs.push(lineTab('bad', san(ev.uci), ev.fen, [ev.uci, ...ev.reply.pv], l.badShow, lost, l.bad));
  if (ev.best.pv.length) tabs.push(lineTab('good', san(ev.best.pv[0]), ev.fen, ev.best.pv, l.goodShow, 'Best move', l.good));
  return { tabs, cue: l.cue, cueFor: l.badShow && tabs[0]?.kind === 'bad' && l.badShow.cue !== null && l.bad ? 'bad' : 'good' };
}
// What happens after any move here? Used when trying things out.
export async function judge(eng, fen, u, best) {
  best ||= await eng.eval(fen, 100000, true); const f = after(fen, u), mate = new Chess(f).isCheckmate(), reply = await eng.eval(f, 100000, true);
  const loss = winPct(best.score) - 100 + winPct(reply.score), ok = mate || u === best.pv[0] || (best.score.mate > 0 && best.score.mate <= 3 ? reply.score.mate < 0 : loss < 6);
  if (ok) { const d = fromEvent({ fen, uci: null, reply: null, best: { score: best.score, pv: [u, ...reply.pv] }, pattern: 'drift' }, { reveal: false }), tab = d.tabs[0]; if (mate) tab.cap = 'Checkmate'; else if (tab.cap === 'Best move' && u !== best.pv[0]) tab.cap = 'Works too'; return { ok, tab: Object.assign(tab, { cue: d.cue?.[0] === 'Habit' ? null : d.cue }) }; }
  const d = fromEvent({ fen, uci: u, loss, best, reply, ...classify(fen, u, best, reply) });
return { ok, tab: Object.assign(d.tabs[0], { cue: d.cueFor === 'bad' ? d.cue : null }) };
}
// If the coach has more to say than fits, tighten the text first, then drop the side notes.
const fitTalk = () => { const t = main.matches('.fit') && main.querySelector('.talk'); if (!t) return; const box = t.parentElement; box.classList.remove('t1', 't2'); for (const c of ['t1', 't2']) if (t.scrollHeight - t.clientHeight > 2) box.classList.add(c); };
new MutationObserver(fitTalk).observe(main, { childList: true, subtree: true }); addEventListener('resize', fitTalk); document.fonts?.ready.then(fitTalk);
const ICON = { back: 'M15 5l-7 7 7 7', fwd: 'M9 5l7 7-7 7', again: 'M5 12a7 7 0 1 0 2.5-5.4M5 4v4h4' };
export const iconBtn = (label, icon, onclick, disabled, cls = '') => { const x = h('button', { class: 'ic ' + cls, 'aria-label': label, title: label, disabled, onclick }); x.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${ICON[icon]}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`; return x; };
// The coach replays a line and explains it at the moment that matters.
//   lead     first words, e.g. "Not quite"
//   explore  { fen, best, engine }: the circular arrow lets you try any other move from there
//   quest    asks for a better move before moving on (until found, or the answer is shown)
//   aside    an extra remark while the line starts
//   hidden   the answer, kept back until asked for
//   buttons  shown at the end of the button row
export function demo(b, spec, { auto = true, lead, explore, hidden, onFound, buttons = [], note, aside, quest } = {}) {
  spec = { ...spec, tabs: [...spec.tabs] };
  const box = h('div', { class: 'demo' }); let t = spec.tabs[0], k = 0, timer = 0, intro = lead, tried = false;
  const me = () => t.fens[0].split(' ')[1], stop = () => { clearTimeout(timer); timer = 0; };
  const told = () => {                              // what the coach says at this point of the line
    const yours = (k - 1) % 2 === 0, san = t.sans[k - 1], tone = t.kind;
    if (k === t.key) { const cue = t.cue || (t.cue !== null && spec.cue && (!spec.cueFor || spec.tabs.length < 2 || spec.cueFor === t.kind) ? spec.cue : null); return talk(t.cap, t.say, { tone, extra: cue ? h('div', { class: 'spot' }, pic(cue[3], 44), h('span', {}, cue[2])) : null }); }
    if (!k) return talk(intro || (t.kind === 'bad' ? `Let's look at ${t.label}` : `Try ${t.label}`), aside && intro ? aside : 'Watch the board.', { tone });
    const takes = san.includes('x'), who = yours ? 'You' : 'They';
    return talk(k < t.key && intro ? intro : null, san.endsWith('#') ? `${san}. Checkmate.` : `${who} ${takes ? 'take' : 'play'} ${san}.`, { tone });
  };
  const paint = () => {
    const at = k === t.key && t.show;
    b.set(t.fens[k], { last: k ? sq2(t.mv[k - 1]) : undefined, hit: at ? t.show.hit : [], arrows: at ? (t.show.arrows || []).map(a => [a, t.kind === 'bad' ? 'red' : 'green']) : [] });
    box.replaceChildren(told(), note || '',
      spec.tabs.length > 1 ? h('div', { class: 'tabs', role: 'group', 'aria-label': 'Which move to look at' }, spec.tabs.map(x => h('button', { class: x.kind, 'aria-pressed': String(x === t), onclick: () => { intro = null; run(x); } }, x.kind === 'bad' ? '✕ ' : '✓ ', x.label))) : '',
      acts(iconBtn('Back', 'back', () => { stop(); k--; paint(); }, k === 0), iconBtn('Forward', 'fwd', () => { stop(); k++; paint(); }, k === t.mv.length),
        quest && hidden ? [h('button', { onclick: reveal }, 'Answer'), h('button', { class: 'main', onclick: tryMove }, tried ? 'Try again' : 'Find better')]
          : [explore ? iconBtn('Try again', 'again', tryMove, false, 'again') : null, hidden ? h('button', { onclick: reveal }, 'Answer') : null, buttons]));
  };
  const reveal = () => { const a = hidden; hidden = null; intro = null; Object.assign(spec, { cue: a.cue, cueFor: a.cueFor }); for (const x of a.tabs) if (!spec.tabs.some(y => y.label === x.label)) spec.tabs.push(x); run(spec.tabs.find(x => x.kind === 'good') || spec.tabs.at(-1)); };
  const tryMove = () => {
    stop();
    const wait = (head, body) => box.replaceChildren(talk(head, body), acts(h('button', { onclick: () => run(t) }, 'Never mind'), quest && hidden ? h('button', { onclick: reveal }, 'Answer') : buttons));
    const want = () => b.set(explore.fen, { last: explore.last, onMove: async u => {
      box.replaceChildren(talk(null, 'Let me look at that…')); b.set(after(explore.fen, u), { last: sq2(u) });
      let r; try { r = await judge(explore.engine(), explore.fen, u, explore.best); } catch { wait("I couldn't check that one", 'Try it again.'); return want(); }
      if (!box.isConnected) return;
      tried = true; const x = r.tab, same = spec.tabs.find(y => y.label === x.label);
      if (!same) spec.tabs = [...spec.tabs.filter(y => !y.extra), Object.assign(x, { extra: true })];   // keep the row short: one extra try at a time
      intro = r.ok ? 'Yes, that works' : 'That has a problem too';
      if (r.ok) { hidden = null; onFound?.(); } run(same || x);
    } });
    quest && hidden ? wait(quest, 'Play it on the board.') : wait('Go on, try another move', 'Play anything. I will show you where it leads.'); want();
  };
  const run = x => { stop(); t = x; k = calmMotion() ? t.key : 0; paint(); const go = () => { if (k >= t.key || !box.isConnected) return; k++; paint(); timer = setTimeout(go, 1000); }; if (k < t.key) timer = setTimeout(go, 700); };
  if (auto) run(t);                               // straight away, so nothing flickers between moves
  else { paint(); b.set(t.fens[0], { arrows: spec.tabs.map(x => [x.mv[0], x.kind === 'bad' ? 'red' : 'green']) }); box.querySelector('.talk').replaceWith(talk(t.cap, t.say, { tone: t.kind })); }
  return box;
}
