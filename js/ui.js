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
export const show = (...kids) => { main.classList.remove('solo'); main.replaceChildren(...kids.flat(9).filter(Boolean)); };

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
export function lineTab(kind, label, fen, moves, show, fallback) {
  const fens = [fen], sans = [], c = new Chess(fen), mv = [];
  for (const u of moves.slice(0, 8)) { try { sans.push(play(c, u).san); fens.push(c.fen()); mv.push(u); } catch { break; } }
  const lead = kind === 'bad' ? 1 : 0;
  if (!show && mv.length > lead) {              // nothing named: still mark the reply and what falls later in the line
    const t = new Chess(fen), falls = []; mv.forEach((u, i) => { const x = play(t, u); if (x.captured && x.captured !== 'p' && i % 2 === lead && i > lead) falls.push(i); });
    show = { step: 0, pre: true, short: fallback, arrows: [mv[lead]], hit: [] };
    if (falls.length) { const i = falls[0]; show = { step: i - lead, pre: true, short: fallback, arrows: [mv[i]], hit: [mv[i].slice(2, 4)] }; }
  }
  const key = Math.min(show ? lead + show.step + (show.pre ? 0 : 1) : Math.min(lead + 1, mv.length), mv.length);
  return { kind, label, fens, sans, mv, key, show, cap: show?.short || fallback };
}
export function fromEvent(ev, { reveal = true } = {}) {
  const l = lesson(ev), san = u => play(new Chess(ev.fen), u).san, tabs = [];
  const lost = { walked_into_tactic: `Costs about ${ev.lost} points`, allowed_mate: 'Allows checkmate', king_exposed: 'Check after check', lost_pawn: 'Costs a pawn', passed_pawn: 'Their pawn runs' }[ev.pattern] || 'Play it through';
  if (reveal && ev.uci && ev.reply?.pv.length) tabs.push(lineTab('bad', san(ev.uci), ev.fen, [ev.uci, ...ev.reply.pv], l.badShow, lost));
  if (ev.best.pv.length) tabs.push(lineTab('good', san(ev.best.pv[0]), ev.fen, ev.best.pv, l.goodShow, 'Best move'));
  return { tabs, cue: l.cue, cueFor: l.badShow && tabs[0]?.kind === 'bad' && l.badShow.cue !== null && l.bad ? 'bad' : 'good', words: [tabs[0]?.kind === 'bad' && l.bad && [`Why ${tabs[0].label} fails`, l.bad], l.good && [`Why ${tabs.at(-1).label} works`, l.good], l.cue && [l.cue[0], l.cue[1]]].filter(Boolean) };
}
// What happens after any move here? Used when trying things out.
export async function judge(eng, fen, u, best) {
  best ||= await eng.eval(fen, 100000, true); const f = after(fen, u), mate = new Chess(f).isCheckmate(), reply = await eng.eval(f, 100000, true);
  const loss = winPct(best.score) - 100 + winPct(reply.score), ok = mate || u === best.pv[0] || (best.score.mate > 0 && best.score.mate <= 3 ? reply.score.mate < 0 : loss < 6);
  if (ok) { const d = fromEvent({ fen, uci: null, reply: null, best: { score: best.score, pv: [u, ...reply.pv] }, pattern: 'drift' }, { reveal: false }), tab = d.tabs[0]; if (mate) tab.cap = 'Checkmate'; else if (tab.cap === 'Best move' && u !== best.pv[0]) tab.cap = 'Works too'; return { ok, tab: Object.assign(tab, { cue: d.cue?.[0] === 'Habit' ? null : d.cue, words: d.words }) }; }
  const d = fromEvent({ fen, uci: u, loss, best, reply, ...classify(fen, u, best, reply) });
return { ok, tab: Object.assign(d.tabs[0], { cue: d.cueFor === 'bad' ? d.cue : null, words: d.words.filter(w => / fails$/.test(w[0]) || (d.cueFor === 'bad' && w[0] === d.cue?.[0])) }) };
}
// explore: { fen, best, engine } lets you try other moves. hidden: the answer, kept back until asked for.
export function demo(b, spec, { auto = true, more, explore, hidden, onFound } = {}) {
  spec = { ...spec, tabs: [...spec.tabs] };
  const box = h('div', { class: 'demo' }); let t = spec.tabs[0], k = 0, timer = 0;
  const stop = () => { clearTimeout(timer); timer = 0; };
  const paint = () => {
    if (!box.isConnected && box.dataset.on) return stop(); box.dataset.on = 1;
    const at = k === t.key && t.show;
    b.set(t.fens[k], { last: k ? sq2(t.mv[k - 1]) : undefined, hit: at ? t.show.hit : [], arrows: at ? (t.show.arrows || []).map(a => [a, t.kind === 'bad' ? 'red' : 'green']) : [] });
    if (b.el.getBoundingClientRect().top < 0) b.el.scrollIntoView({ block: 'start' });
    const btn = (label, path, on, off) => { const x = h('button', { class: 'ic', 'aria-label': label, disabled: off, onclick: on }); x.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`; return x; };
    box.replaceChildren(
      spec.tabs.length > 1 ? h('div', { class: 'tabs', role: 'group', 'aria-label': 'Which move to show' }, spec.tabs.map(x => h('button', { class: x.kind, 'aria-pressed': String(x === t), onclick: () => run(x) }, x.kind === 'bad' ? '✕ ' : '✓ ', x.label))) : null || '',
      h('div', { class: 'cap ' + t.kind, 'aria-live': 'polite' }, h('span', {}, k >= t.key ? (k === t.key ? t.cap : t.sans[k - 1]) : k ? t.sans[k - 1] : '…'), h('span', { class: 'ctl' }, btn('Back', 'M15 5l-7 7 7 7', () => { stop(); k--; paint(); }, k === 0), btn('Forward', 'M9 5l7 7-7 7', () => { stop(); k++; paint(); }, k === t.mv.length), btn('Replay', 'M5 12a7 7 0 1 0 2.5-5.4M5 4v4h4', () => run(t)))),
      t.cue || (spec.cue && t.cue !== null) && (!spec.cueFor || spec.tabs.length < 2 || spec.cueFor === t.kind) ? spot(t.cue || spec.cue) : '',
      explore ? h('div', { class: 'row try' }, h('button', { onclick: tryMove }, 'Try another move'), hidden && h('button', { onclick: reveal }, 'Show answer')) : '',
      t.words ? (t.words.length ? words(t.words) : '') : hidden || !more ? '' : more);
  };
  const spot = c => h('div', { class: 'spot' }, pic(c[3]), h('div', {}, h('strong', {}, c[0] === 'Habit' ? 'Remember' : c[0]), h('span', {}, c[2])));
  const reveal = () => { const a = hidden; hidden = null; more = a.more; Object.assign(spec, { cue: a.cue, cueFor: a.cueFor }); for (const x of a.tabs) if (!spec.tabs.some(y => y.label === x.label)) spec.tabs.push(x); run(spec.tabs.find(x => x.kind === 'good') || spec.tabs.at(-1)); };
  const tryMove = () => {
    stop(); if (b.el.getBoundingClientRect().top < 0) b.el.scrollIntoView({ block: 'start' });
    const wait = msg => box.replaceChildren(h('div', { class: 'cap' }, h('span', {}, msg), h('button', { onclick: () => run(t) }, 'Cancel')));
    const want = () => b.set(explore.fen, { last: explore.last, onMove: async u => {
      box.replaceChildren(h('div', { class: 'cap' }, h('span', { class: 'quiet' }, 'Checking…'))); b.set(after(explore.fen, u), { last: sq2(u) });
      let r; try { r = await judge(explore.engine(), explore.fen, u, explore.best); } catch { wait("The engine didn't answer. Try again."); return want(); }
      if (!box.isConnected) return;
      const x = r.tab, same = spec.tabs.find(y => y.label === x.label);
      if (!same) spec.tabs = [...spec.tabs.filter(y => !y.extra), Object.assign(x, { extra: true })];   // keep the row short: one extra try at a time
      if (r.ok) { hidden = null; onFound?.(); } run(same || x);
    } });
    wait('Your move'); want();
  };
  const run = x => { stop(); t = x; k = calmMotion() ? t.key : 0; paint(); const go = () => { if (k >= t.key || !box.isConnected) return; k++; paint(); timer = setTimeout(go, 900); }; if (k < t.key) timer = setTimeout(go, 500); };
  if (auto) setTimeout(() => run(t), 30); else { k = 0; const paint0 = paint; paint0(); b.set(t.fens[0], { arrows: spec.tabs.map(x => [x.mv[0], x.kind === 'bad' ? 'red' : 'green']) }); box.querySelector('.cap span').textContent = t.cap; }
  return box;
}
export const words = (list, first) => h('details', { class: 'words' }, h('summary', {}, 'In words'), first && h('p', {}, first), list.map(([t, x]) => [h('h3', {}, t), h('p', {}, x)]));
// Winning chances before and after, as two bars.
export const swing = (before, now) => h('div', { class: 'swing', role: 'img', 'aria-label': `Winning chances went from ${before}% to ${now}%` }, [before, now].map((v, i) => h('div', {}, h('b', { class: i ? 'dn' : '', style: `width:${Math.max(3, v)}%` }), h('span', { class: 'num' }, v + '%'))));
