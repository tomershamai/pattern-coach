// Shared building blocks: elements, the board, and the visual explanations.
import { Chess } from '../vendor/chess.js';
import { Chessground } from '../vendor/chessground.js';
import { classifyDeep } from './quiet.js';
import { MARKS } from './marks.js';
import { cleanPgn, play, uciOf, winPct, NAME } from './core.js';
import { lesson } from './ideas.js';
import { coachFace } from './faces.js';
import { brief } from './says.js';
import { arrive, hold, drop as letGo, settle } from './motion.js';

const $ = s => document.querySelector(s), main = $('#main');
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'class') el.className = v; else if (k === 'style') el.style.cssText = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false)); return el;
}
// ---------- motion ----------
// On unless the device asks for less; the switch in Settings wins over both.
export const moving = () => document.documentElement.dataset.motion !== 'off';
// 'on' is lively, 'calm' keeps the slides and fades only, 'off' is still.
export const fewer = () => matchMedia('(prefers-reduced-motion: reduce)').matches;      // the device asks every app for fewer animations
export const setMotion = v => { document.documentElement.dataset.motion = (v ?? (fewer() ? 'off' : 'on')); };
setMotion();
export const flash = (el, kind) => { if (!moving() || !el) return; el.classList.remove('f-good', 'f-bad'); void el.offsetWidth; el.classList.add('f-' + kind); setTimeout(() => el.classList.remove('f-' + kind), 900); };
// A small burst of board squares, for a set well done or a mate.
export function cheer() {
  if (!moving()) return; const box = h('div', { class: 'cheer', 'aria-hidden': 'true' }), hue = ['var(--good)', 'var(--sq-light)', 'var(--sq-dark)', 'var(--clock)'];
  for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 190; box.append(h('i', { style: `background:${hue[i % 4]};--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d - 60)}px;--r:${Math.round(Math.random() * 540 - 270)}deg;animation-delay:${Math.round(Math.random() * 90)}ms` })); }
  document.body.append(box); setTimeout(() => box.remove(), 1500);
}
// Icons, one stroke style everywhere.
const GLYPH = {
  home: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><path d="M12 1.500v4M12 18.500v4M1.500 12h4M18.500 12h4"/>',
  train: '<path d="M7 7.500v9M3.500 9.500v5M17 7.500v9M20.500 9.500v5M7 12h10"/>',
  openings: '<path d="M12 6.500C9.500 4.800 6.500 4.500 3 5v13c3.500-.5 6.500-.2 9 1.500 2.500-1.700 5.500-2 9-1.500V5c-3.500-.5-6.500-.2-9 1.500zM12 6.500v13"/>',
  play: '<circle cx="12" cy="6.500" r="3.200"/><path d="M8.500 11h7M10.200 11c0 3-1 5-3 7h9.600c-2-2-3-4-3-7M6 21h12"/>',
  games: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.6-4.200 3.500-6.500 7.500-6.500s6.900 2.300 7.500 6.500"/>',
  settings: '<path d="M4 7h9m5 0h2M4 17h3m5 0h8"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="9.500" cy="17" r="2.500"/>',
};
export const glyph = (k, size = 24) => { const s = h('span', { class: 'glyph', 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round">${GLYPH[k]}</svg>`; return s; };
// The side you play, as a pawn on its square.
export const pawn = color => { const s = h('span', { class: 'side ' + color, role: 'img', 'aria-label': color === 'w' ? 'As White' : 'As Black' }); s.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 3.200a3.700 3.700 0 0 0-2.300 6.600c-1 .3-1.700.9-1.700 1.700h2c0 3-1 4.700-3.400 6.300-.7.500-1.100 1.300-1.100 3h13c0-1.700-.4-2.500-1.100-3C15 16.200 14 14.500 14 11.500h2c0-.8-.7-1.400-1.700-1.700A3.700 3.700 0 0 0 12 3.200z" stroke-width="1.200" stroke-linejoin="round"/></svg>'; return s; };
// What has been captured so far, seen from your side.
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9 };
export function taken(fen, me) {
  const n = { w: { p: 8, n: 2, b: 2, r: 2, q: 1 }, b: { p: 8, n: 2, b: 2, r: 2, q: 1 } }; let sum = 0;
  for (const c of fen.split(' ')[0]) if (/[a-z]/i.test(c) && c.toLowerCase() !== 'k') { const o = c === c.toLowerCase() ? 'b' : 'w'; n[o][c.toLowerCase()]--; sum += (o === me ? 1 : -1) * WORTH[c.toLowerCase()]; }
  const side = o => Object.entries(n[o]).flatMap(([t, k]) => Array.from({ length: Math.max(0, k) }, () => h('i', { class: `tk ${o === 'b' ? 'dark' : 'lite'} ${t}` })));
  const them = me === 'w' ? 'b' : 'w', mine = side(them), lost = side(me);
  return h('p', { class: 'meta took', role: 'img', 'aria-label': `Material: ${sum === 0 ? 'even' : sum > 0 ? 'you are ' + sum + ' ahead' : 'you are ' + -sum + ' behind'}` }, h('span', { class: 'grp' }, mine), sum ? h('b', { class: sum > 0 ? 'up' : 'dn' }, (sum > 0 ? '+' : '−') + Math.abs(sum)) : null, h('span', { class: 'grp far' }, lost));
}
// Opens a window without marking its first button: iPhones would draw a frame around it.
// A double tap opens it only once; then the answer is false.
export const openModal = d => {
  const name = d.getAttribute('aria-label') || d.className; if ([...document.querySelectorAll('dialog[open]')].some(x => x !== d && (x.getAttribute('aria-label') || x.className) === name)) { d.remove(); return false; }
  d.tabIndex = -1; d.showModal(); d.focus({ preventScroll: true }); return d; };
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const date = t => t ? new Date(t * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No date';
// A button that decides something works once, however fast it is tapped.
export const once = f => { let done = false; return (...a) => { if (done) return; done = true; return f(...a); }; };
// The one message box. It moves into whichever window is on top, so it is kept here and never looked up again.
export const note = $('#toast');
let toastT; export function toast(m) { const t = note; t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3500); }
export const show = (...kids) => { main.classList.remove('solo', 'fit'); main.replaceChildren(...kids.flat(9).filter(Boolean)); };

// Same, but everything stays on one screen: the board shrinks if needed and the buttons never move away.
export const showFit = (...kids) => { show(...kids); main.classList.add('fit'); scrollTo(0, 0); };

// ---------- the coach ----------
// He looks at the board while he thinks; otherwise his face follows the answer.
const mood = (tone, body) => tone || (/^(Let me (check|look|think)|They are thinking)|is thinking…$/.test(body || '') ? 'think' : '');
let full = false; export const setWords = v => { full = v === 'full'; };             // Settings: short or complete explanations
// head: a few words, body: what the coach says, small: a side note, more: the complete text behind a short one
export const talk = (head, body, { tone = '', small, extra, long, big } = {}) => {
  const short = long && !full ? brief(body) : body, less = short === `${head}.` ? body : short, p = body && h('p', {}, less), more = less !== body && h('button', { class: 'link more', onclick: () => { p.textContent = body; } }, 'Tell me more'); if (more) p.append(' ', more);
  return h('div', { class: 'talk ' + tone + (big ? ' large' : '') }, coachFace(mood(tone, body), big ? 0 : 60), h('div', { class: 'bubble', 'aria-live': 'polite' }, head && h('p', { class: 'ask' }, head), p, small && h('p', { class: 'small quiet' }, small), extra));
};
export const acts = (...b) => h('div', { class: 'acts' }, b);

// A knight's arrow turns the corner like the knight does: two squares, then one.
const INKS = { green: '#0f9d3a', red: '#f0402c', blue: '#1f5fd0' };
const BRUSHES = Object.fromEntries(Object.entries(INKS).map(([k, color]) => [k, { key: k, color, opacity: 1, lineWidth: 10 }]));
function arrow([u, brush], color) {
  const orig = u.slice(0, 2), dest = u.slice(2, 4), s = color === 'w' ? 1 : -1, dx = (dest.charCodeAt(0) - orig.charCodeAt(0)) * s, dy = (orig[1] - dest[1]) * s;
  if (Math.abs(dx * dy) !== 2) return { orig, dest, brush };
  const wide = Math.abs(dx) === 2, X = 50 + dx * 100, Y = 50 + dy * 100, cx = wide ? X : 50, cy = wide ? 50 : Y, ux = wide ? 0 : Math.sign(dx), uy = wide ? Math.sign(dy) : 0, bx = X - ux * 46, by = Y - uy * 46, c = INKS[brush];
  return { orig, customSvg: { html: `<g class="hop"><path d="M50 50L${cx} ${cy}L${bx} ${by}" fill="none" stroke="${c}" stroke-width="15.600" stroke-linejoin="round" stroke-linecap="round"/><path d="M${X - ux * 6} ${Y - uy * 6}L${bx - uy * 29 - ux * 2} ${by + ux * 29 - uy * 2}L${bx + uy * 29 - ux * 2} ${by - ux * 29 - uy * 2}z" fill="${c}"/></g>` } };
}
// A pawn on the last row: the player chooses the new piece. Tapping next to the choices puts the pawn back.
function promote(box, to, turn, side, done) {
  const x = to.charCodeAt(0) - 97, col = side === 'w' ? x : 7 - x, top = (to[1] === '8') === (side === 'w');
  const end = k => { cover.remove(); removeEventListener('keydown', key, true); done(k); }, key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(null); } };
  const cover = h('div', { class: 'promo cg-wrap', role: 'dialog', 'aria-label': 'Choose the new piece', onclick: e => { e.stopPropagation(); if (e.target === cover) end(null); } },
    h('div', { class: top ? '' : 'low', style: `left:${col * 12.5}%` }, ['q', 'n', 'r', 'b'].map(k => h('button', { 'aria-label': cap1(NAME[k]), title: cap1(NAME[k]), onclick: () => end(k) }, h('piece', { class: `${NAME[k]} ${turn === 'w' ? 'white' : 'black'}` })))));
  box.append(cover); addEventListener('keydown', key, true); cover.querySelector('button').focus({ preventScroll: true });
}
const cap1 = t => t[0].toUpperCase() + t.slice(1);
export function board(fen, { color = 'w', onMove, onTap, last, arrows = [], hit = [], label, live = false } = {}) {
  const box = h('div', { class: 'board' + (onMove || onTap ? ' play' : ''), role: 'img', 'aria-label': label || 'Chess position' }), inner = h('div'); box.append(inner);
  const api = { el: box }; let grip = null;
  const matedKing = f => { const c = new Chess(f); return c.isCheckmate() ? c.board().flat().find(p => p && p.type === 'k' && p.color === c.turn())?.square : null; };
  const conf = (f, o = {}) => {
    const ch = new Chess(f), turn = ch.turn() === 'w' ? 'white' : 'black', dests = new Map();
    if (o.onMove) for (const m of ch.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
    return { fen: f, orientation: color === 'w' ? 'white' : 'black', turnColor: turn, check: ch.inCheck(), lastMove: o.last, coordinates: true, viewOnly: !live, // fixed at creation: the board only listens for taps if it starts live
     
      animation: { enabled: moving(), duration: 220 }, highlight: { lastMove: true, check: true, custom: new Map((o.hit || []).map(s => [s, 'hit'])) },
      movable: { free: false, color: o.onMove ? turn : undefined, dests, showDests: true, events: { after: (a, b, meta) => { letGo(api.cg, grip, a, b, !!meta?.captured); const l = ch.moves({ verbose: true }).filter(x => x.from === a && x.to === b); l[0].promotion ? promote(box, b, ch.turn(), color, k => k ? o.onMove(a + b + k) : api.set(f, o)) : o.onMove(uciOf(l[0])); } } },
      premovable: { enabled: false }, draggable: { enabled: !!o.onMove, showGhost: true }, selectable: { enabled: true }, events: { select: s => o.onTap?.(s) },
      drawable: { enabled: false, visible: true, brushes: BRUSHES, autoShapes: (o.arrows || []).filter(a => a[0]).map(a => arrow(a, color)) } };
  };
  requestAnimationFrame(() => { if (!box.isConnected) return; api.cg = Chessground(inner, conf(fen, { onMove, onTap, last, arrows, hit })); grip = hold(api.cg, box); if (api.next) { api.cg.set(api.next); } });
  const fixed = live;                           // boards made live stay live; others wake only while a move is wanted
  const badge = o => { box.querySelector('.badge')?.remove(); if (!o.badge) return; const [s, k] = o.badge, x = s.charCodeAt(0) - 97, y = 8 - +s[1], f = color === 'w'; box.append(h('i', { class: `badge mk mk-${k}`, 'aria-hidden': 'true', style: `left:${12.5 * ((f ? x : 7 - x) + 1)}%;top:${12.5 * (f ? y : 7 - y)}%` }, MARKS[k].sign)); };
  api.set = (f, o = {}) => { queueMicrotask(() => badge(o)); box.classList.toggle('play', !!(o.onMove || o.onTap)); const want = fixed || !!(o.onMove || o.onTap);
    if (want !== live && api.cg) { live = want; api.cg.destroy(); const n = h('div'); box.replaceChildren(n); api.cg = Chessground(n, conf(f, o)); api.fen = f; return; }
    live = want; const c = conf(f, o); if (api.cg) { const was = new Map(api.cg.state.pieces), old = api.fen; api.fen = f; api.cg.cancelMove(); if (old !== f) settle(api.cg); api.cg.set(c); if (old !== f) arrive(api.cg, was, o.last, matedKing(f)); } else { api.next = c; api.fen = f; } };
  return api;
}
export const after = (fen, uci) => { const c = new Chess(fen); play(c, uci); return c.fen(); };
// A drop-down: the button shows what you have now, tapping it opens the others underneath.
// list: [id, name, a few words]. art(id): the picture. host: what listens for a tap elsewhere.
export function drop({ label, list, art, now, pick, host = document }) {
  const words = ([, name, about, lv]) => [h('span', about ? { class: 'who' } : {}, about ? [h('strong', {}, name), h('span', {}, about)] : name), lv ? h('b', { class: 'lv num' }, lv) : null].filter(Boolean), cur = h('button', { class: 'cur', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', onclick: () => toggle() }), menu = h('div', { class: 'menu', role: 'listbox', 'aria-label': label, hidden: true }), box = h('div', { class: 'drop' }, cur, menu);
  const draw = () => { const x = list.find(x => x[0] === now()); cur.replaceChildren(art(x[0]), ...words(x), h('i', { class: 'chev', 'aria-hidden': 'true' })); cur.setAttribute('aria-label', `${label}: ${x[1]}. Change`); for (const b of menu.children) b.setAttribute('aria-selected', String(b.dataset.id === x[0])); };
  const out = e => { if (!box.isConnected || !box.contains(e.target)) toggle(false); };
  const toggle = (open = menu.hidden) => {
    if (open && !menu.childElementCount) menu.append(...list.map(x => h('button', { role: 'option', 'data-id': x[0], onclick: () => { pick(x[0]); toggle(false); cur.focus({ preventScroll: true }); } }, art(x[0]), words(x))));
    menu.hidden = !open; cur.setAttribute('aria-expanded', String(open)); draw(); host[open ? 'addEventListener' : 'removeEventListener']('pointerdown', out);
    if (open) { box.scrollIntoView({ block: 'start', behavior: moving() ? 'smooth' : 'auto' }); menu.querySelector('[aria-selected=true]')?.focus({ preventScroll: true }); }
  };
  box.addEventListener('keydown', e => { if (menu.hidden) return; const all = [...menu.children], k = all.indexOf(document.activeElement), to = { ArrowDown: k + 1, ArrowUp: k < 0 ? all.length - 1 : k - 1, Home: 0, End: all.length - 1 }[e.key]; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); toggle(false); cur.focus(); } else if (to !== undefined) { e.preventDefault(); all[(to + all.length) % all.length].focus(); } });
  draw(); return box;
}
// "Are you sure?" in a small window above the button itself, never the phone's own pop-up. Tapping somewhere else means no.
export function sure(btn, { ask, yes, no, act }) {
  const old = btn.parentElement.querySelector('.sure'); if (old) return old.shut();
  const out = e => { if (!box.isConnected || !box.contains(e.target) && !btn.contains(e.target)) shut(); }, key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); btn.focus({ preventScroll: true }); } };
  const shut = () => { box.remove(); btn.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', out, true); removeEventListener('keydown', key, true); };
  const box = h('div', { class: 'sure', role: 'alertdialog', 'aria-label': ask }, h('p', {}, ask), h('div', {}, h('button', { onclick: () => { shut(); btn.focus({ preventScroll: true }); } }, no), h('button', { class: 'yes', onclick: once(() => { shut(); act(); }) }, yes)));
  box.shut = shut; btn.parentElement.classList.add('asks'); btn.parentElement.append(box); btn.setAttribute('aria-expanded', 'true'); addEventListener('pointerdown', out, true); addEventListener('keydown', key, true); box.querySelector('button').focus({ preventScroll: true });
}
// The opponent's last move in one of your own games, just before a given ply.
const played = new WeakMap();
export function lastMove(g, ply) {
  if (!played.has(g)) { const c = new Chess(); try { c.loadPgn(cleanPgn(g.pgn)); } catch { /* no moves to show */ } played.set(g, c.history({ verbose: true })); }
  const m = played.get(g)[ply - 1]; return m ? [m.from, m.to] : undefined;
}
// From here on the board marks their last move whenever it shows this position.
export function marks(b, fen, last) { if (!last) return b; const set = b.set; b.set = (f, o = {}) => set(f, f === fen ? { ...o, last: o.last || last } : o); return b; }
// The board as it looked before that move, only to let it slide (what was taken is not known here).
export function undone(fen, [from, to]) {
  const c = new Chess(fen), p = c.get(to); if (!p || p.type === 'k' && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) return null;
  c.remove(to); c.put(p, from); return c.fen();
}
// A small still board for lists. hit: squares to mark, move: the move that was played.
export function mini(fen, { color = 'w', move, hit = [] } = {}) {
  const c = new Chess(fen), on = move ? sq2(move) : [], cells = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const R = color === 'w' ? 7 - r : r, F = color === 'w' ? f : 7 - f, sq = 'abcdefgh'[F] + (R + 1), p = c.get(sq); cells.push(h('i', { class: ((R + F) % 2 ? 'l' : 'd') + (on.includes(sq) ? ' on' : '') + (hit.includes(sq) ? ' hit' : '') }, p ? h('b', { class: `tk ${p.type} ${p.color === 'w' ? 'lite' : 'dark'}` }) : null)); }
  return h('span', { class: 'mb', 'aria-hidden': 'true' }, cells);
}
// Counts up, and rests while the app is in the background.
export function stopwatch(visible) {
  let sum = 0, from = 0, tick = 0; const el = h('span', { class: 'clock num', role: 'timer', 'aria-hidden': 'true' }), sec = () => sum + (from ? (performance.now() - from) / 1000 : 0), paint = () => { const s = Math.floor(sec()); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const vis = () => { if (document.hidden && from) { sum = sec(); from = 0; } else if (!document.hidden && tick && !from) from = performance.now(); };
  const w = { el: visible ? el : null, start() { if (tick || sum) return; from = performance.now(); document.addEventListener('visibilitychange', vis); tick = setInterval(() => (el.isConnected || !visible ? paint() : w.stop()), 250); }, stop() { if (tick) { sum = sec(); from = 0; clearInterval(tick); tick = 0; document.removeEventListener('visibilitychange', vis); paint(); } return sum; } };
  paint(); return w;
}
export const sq2 = u => [u.slice(0, 2), u.slice(2, 4)];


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
  return { kind, label, fens, sans, mv, key, show, said: !!say, cap: show?.short || fallback, say: say || (kind === 'bad' ? (fallback === 'No clear reason' ? 'Your position gets a little worse. Look at the next moves to see how.' : 'The problem comes a few moves later. Look at the next moves to see it.') : 'Look at the next moves to see what happens.') };
}
export const MISSED = { missed_capture: 'You missed a free piece', missed_tactic: 'You missed a tactic', missed_mate: 'You missed checkmate', wrong_capture: 'You missed the best capture', endgame: 'Too slow' };
export function fromEvent(ev, { reveal = true } = {}) {
  const l = lesson(ev), san = u => play(new Chess(ev.fen), u).san, tabs = [];
  const missed = !l.bad && (ev.pattern === 'missed_capture' && ev.piece === 'p' ? 'You missed a free pawn' : MISSED[ev.pattern]);
  const lost = { walked_into_tactic: `Loses about ${ev.lost} points`, allowed_mate: 'Allows checkmate', king_exposed: 'Many checks', lost_pawn: 'Loses a pawn', passed_pawn: 'Their pawn is hard to stop' }[ev.pattern] || 'No clear reason';
  if (reveal && ev.uci && ev.reply?.pv.length) tabs.push(missed ? lineTab('bad', san(ev.uci), ev.fen, [ev.uci], { step: 0, pre: true, short: missed }, missed, `${san(ev.uci)} misses this chance.`) : lineTab('bad', san(ev.uci), ev.fen, [ev.uci, ...ev.reply.pv], l.badShow, lost, l.bad)); if (l.soft && tabs[0]) tabs[0].soft = true;
  if (ev.best.pv.length) tabs.push(lineTab('good', san(ev.best.pv[0]), ev.fen, ev.best.pv, l.goodShow, 'Best move', l.good));
  return { tabs, cue: l.cue, cueFor: l.badShow && tabs[0]?.kind === 'bad' && l.badShow.cue !== null && l.bad ? 'bad' : 'good' };
}
// What happens after any move here? Used when trying things out.
export async function judge(eng, fen, u, best) {
  best ||= await eng.eval(fen, 100000, true); const f = after(fen, u), mate = new Chess(f).isCheckmate(), reply = await eng.eval(f, 100000, true);
  const loss = winPct(best.score) - 100 + winPct(reply.score), ok = mate || u === best.pv[0] || (best.score.mate > 0 && best.score.mate <= 3 ? reply.score.mate < 0 : loss < 6);
  if (ok) { const d = fromEvent({ fen, uci: null, reply: null, best: { score: best.score, pv: [u, ...reply.pv] }, pattern: 'drift' }, { reveal: false }), tab = d.tabs[0]; if (!mate && !tab.said) Object.assign(tab, { said: true, say: `After ${tab.label}, your chance to win is about ${Math.round(100 - winPct(reply.score))}%.${u !== best.pv[0] ? ` That is as good as the best move, or almost.` : ''}` }); if (mate) tab.cap = 'Checkmate'; else if (tab.cap === 'Best move' && u !== best.pv[0]) tab.cap = 'Also a good move'; return { ok, tab: Object.assign(tab, { cue: d.cue?.[0] === 'Remember' ? null : d.cue }) }; }
  const d = fromEvent({ fen, uci: u, loss, best, reply, ...await classifyDeep(fen, u, best, reply, eng, true) });
return { ok, tab: Object.assign(d.tabs[0], { cue: d.cueFor === 'bad' ? d.cue : null }) };
}
// The bubble never changes size. If the coach has more to say than fits, the text gets a little smaller.
const fitTalk = () => { const t = main.matches('.fit') && main.querySelector('.bubble'); if (!t) return; const box = t.parentElement.parentElement; box.classList.remove('t1', 't2', 't3', 't4'); for (const c of ['t1', 't2', 't3', 't4']) if (t.scrollHeight - t.clientHeight > 2) box.classList.add(c);
  const fade = () => t.classList.toggle('fade', t.scrollHeight - t.clientHeight - t.scrollTop > 3); fade(); t.onscroll = fade; };
new MutationObserver(fitTalk).observe(main, { childList: true, subtree: true }); addEventListener('resize', fitTalk); document.fonts?.ready.then(fitTalk);
const ICON = { back: 'M15 5l-7 7 7 7', fwd: 'M9 5l7 7-7 7', again: 'M5 12a7 7 0 1 0 2.5-5.4M5 4v4h4' };
export const iconBtn = (label, icon, onclick, disabled, cls = '') => { const x = h('button', { class: 'ic ' + cls, 'aria-label': label, title: label, disabled, onclick }); x.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${ICON[icon]}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`; return x; };
// The coach replays a line and explains it at the moment that matters.
//   lead     first words, e.g. "Not quite"
//   explore  { fen, best, engine }: the circular arrow lets you try any other move from there
//   quest    asks for a better move before moving on (until found, or the answer is shown)
//   aside    an extra remark while the line starts
//   hidden   the answer, kept back until asked for
//   only     no circular arrow: trying again has its own button
//   live     you are in the middle of a game: the board stays where you are, and what could follow is only shown on request
//   buttons  shown at the end of the button row
//   from     how many moves of the first line are on the board already, because you just played them: they are not taken back
export function demo(b, spec, { auto = true, lead, explore, hidden, onFound, buttons = [], note, aside, quest, live, only, from = 0 } = {}) {
  spec = { ...spec, tabs: [...spec.tabs] };
  const box = h('div', { class: 'demo' }); const start = (explore?.fen || spec.tabs[0].fens[0]).split(' ')[1]; let t = spec.tabs[0], k = 0, timer = 0, intro = lead, tried = false, preview = false, main0 = null, found = 0;      // found: the move you just played yourself. main0: where to return to after trying your own reply
  // The explanation waits until the moves you played are on the board; marks that belong to an earlier position are left out.
  const made = (x, n = 1) => { if (x.key < n) Object.assign(x, { key: n, show: null }); return x; };
  if (from) made(spec.tabs[0] = { ...spec.tabs[0] }, from);
  const me = () => t.fens[0].split(' ')[1], stop = () => { clearTimeout(timer); timer = 0; };
  // In a replay it is sometimes your turn. Play something else there and see what they would do about it.
  const canTry = () => !!explore?.engine && k > 0 && k < t.fens.length && t.fens[k].split(' ')[1] === start && !new Chess(t.fens[k]).isGameOver();
  const branch = async u => {
    stop(); if (u === t.mv[k]) return follow(); const F = t.fens[k], san = play(new Chess(F), u).san, from = main0 || { t, k }, eng = explore.engine();
    b.set(after(F, u), { last: sq2(u) }); box.replaceChildren(talk(null, `${san}? Let me check…`), acts(h('button', { class: 'main', onclick: () => back(from) }, 'Go back')));
    let first, best, rep; try { first = explore.best || await eng.eval(explore.fen, 100000, true); best = await eng.eval(F, 100000, true); rep = await eng.eval(after(F, u), 100000, true); } catch { return back(from); }
    if (!box.isConnected || t.fens[k] !== F) return;
    const named = await classifyDeep(F, u, best, rep, eng, true).catch(() => ({ pattern: 'drift' })); if (!box.isConnected || t.fens[k] !== F) return;
    const now = Math.round(100 - winPct(rep.score)), was = Math.round(winPct(first.score)), holds = was - now < 8 || now >= 60, over = new Chess(after(F, u)).isGameOver();
    const x = over ? lineTab(holds ? 'good' : 'bad', san, F, [u], null, 'The game ends here') : holds ? lineTab('good', san, F, [u, ...rep.pv], null, 'This move works', `After ${san}, your chance to win is still about ${now}%.`)
      : fromEvent({ fen: F, uci: u, loss: Math.max(0, winPct(best.score) - now), best, reply: rep, ...named }).tabs[0];
    if (!holds && !over && (!x.said || winPct(best.score) - now < 6)) Object.assign(x, { said: true, cap: 'Your position is still worse', say: `Your chance to win is about ${now}%. Before the mistake, it was ${was}%.` });
    if (holds || over || !x.key) Object.assign(x, { key: 1, show: null });      // the board stays at your move: the reason may be about the position before it
    main0 = from; intro = holds ? `${san} works` : `${san}?`; run(x, 1);
  };
  // You played the move of the line yourself: go on from there, with their reply, so you can keep playing.
  const follow = () => {
    k++; found = k; paint(); const go = () => { if (!box.isConnected || k >= t.mv.length) return; if (document.querySelector('dialog[open]')) { timer = setTimeout(go, 600); return; } k++; paint(); if (k < t.key) timer = setTimeout(go, canTry() ? 2200 : 1000); };
    if (k !== t.key) timer = setTimeout(go, 1500);
  };
  const back = o => { stop(); main0 = null; t = o.t; k = o.k; intro = null; paint(); };
  const told = () => {                              // what the coach says at this point of the line
    const yours = (k - 1) % 2 === 0, san = t.sans[k - 1], tone = t.kind;
    if (k === t.key) return tone === 'good' && intro && !preview && !main0 ? talk(intro, t.said ? t.say : `${t.cap}.`, { tone, long: true }) : talk(t.cap, t.say, { tone, long: true });
    if (!k) return talk(preview ? 'What can happen next' : intro || (t.kind === 'bad' ? `Let's look at ${t.label}` : `Try ${t.label}`), aside && intro ? aside : quest && hidden && t.said && t.kind === 'bad' ? `${t.cap}. Watch the board.` : 'Watch the board.', { tone });
    if (found === k) return talk('Correct', `${san} is the best move here.`, { tone: 'good' });
    return talk(preview ? 'What can happen next' : k === 1 && k < t.key && intro ? intro : null, k === 1 ? (yours && intro?.includes(san) ? 'Now watch the next moves.' : `${yours ? 'You' : 'They'} play ${san}.`) : yours ? `Your best reply is ${san}.` : `They could play ${san}${san.endsWith('#') ? '. Checkmate' : ''}.`, { tone, small: canTry() ? 'You can play your own move here.' : null });
  };
  // In a game: your move on the board, an arrow for the danger, and the reason in words.
  const row = () => quest && hidden ? [h('button', { onclick: reveal }, 'Show answer'), h('button', { class: 'main', onclick: tryMove }, tried ? 'Try again' : 'Try a move')] : buttons;
  const still = () => {
    stop(); preview = false; main0 = null; b.el.classList.remove('whatif'); const bad = t.kind === 'bad', here = Math.min(1, t.mv.length), now = t.show && t.key === 1, next = t.mv[1];
    b.set(t.fens[here], { last: here ? sq2(t.mv[0]) : undefined, hit: now || (t.show && !t.show.step) ? t.show.hit : [], arrows: !bad ? [] : now && t.show.arrows?.length ? t.show.arrows.map(a => [a, 'red']) : next ? [[next, 'red']] : [] });
    box.replaceChildren(talk(intro || (bad ? `${t.label}?` : t.label), t.said ? `${t.say}` : bad ? 'This is a mistake, but the problem comes a few moves later.' : t.cap, { tone: t.kind, long: true }), note || '',
      acts(t.mv.length > 1 ? h('button', { onclick: () => { preview = true; b.el.classList.add('whatif'); run(t); } }, 'Show why') : null, row()));
  };
  const more = () => !live && !(quest && hidden && !tried) && buttons.length > 0;      // going on is always possible, also while you try something
  const paint = () => {
    const at = k === t.key && t.show;
    b.set(t.fens[k], { onMove: canTry() ? branch : undefined, last: k ? sq2(t.mv[k - 1]) : undefined, hit: at ? t.show.hit : [], arrows: at ? (t.show.arrows || []).map(a => [a, t.kind === 'bad' ? 'red' : 'green']) : !k && t.mv.length ? [[t.mv[0], t.kind === 'bad' ? 'red' : 'green']] : [] });
    box.replaceChildren(told(), note || '',
      !live && !main0 && !preview && (spec.tabs.length > 1 || hidden) ? h('div', { class: 'tabs', role: 'group', 'aria-label': 'Which move to look at' }, (spec.tabs.length > 1 ? spec.tabs : []).map(x => h('button', { class: x.kind, 'aria-pressed': String(x === t), onclick: () => { intro = null; run(x); } }, x.kind === 'bad' ? '✕ ' : '✓ ', x.label)), hidden ? h('button', { onclick: reveal }, 'Show answer') : null) : '',
      acts(iconBtn('Back', 'back', () => { stop(); found = 0; k--; paint(); }, k === 0), iconBtn('Forward', 'fwd', () => { stop(); found = 0; k++; paint(); }, k === t.mv.length),
        main0 ? [h('button', { class: more() ? '' : 'main', onclick: () => back(main0) }, 'Go back'), more() && buttons] : preview ? h('button', { class: 'main', onclick: still }, 'Back to the game') : hidden && !live ? [h('button', { class: quest && !tried ? 'main' : 'again', onclick: tryMove }, quest && !tried ? 'Try a move' : 'Try again'), quest && !tried ? null : buttons]
          : quest && hidden ? [h('button', { onclick: reveal }, 'Show answer'), h('button', { class: 'main', onclick: tryMove }, tried ? 'Try again' : 'Try a move')]
          : [explore && !only ? iconBtn('Try again', 'again', tryMove, false, 'again') : null, buttons]));
  };
  const reveal = () => { main0 = null; const a = hidden; hidden = null; intro = null; Object.assign(spec, { cue: a.cue, cueFor: a.cueFor }); for (const x of a.tabs) if (!spec.tabs.some(y => y.label === x.label)) spec.tabs.push(x); t = spec.tabs.find(x => x.kind === 'good') || spec.tabs.at(-1); if (live) { intro = `${t.label} was the best move`; still(); } else run(t); };
  const tryMove = () => {
    stop(); main0 = null;
    const wait = (head, body) => box.replaceChildren(talk(head, body), acts(hidden && !live ? null : h('button', { onclick: () => live ? still() : run(t) }, 'Back'), hidden ? h('button', { onclick: reveal }, 'Show answer') : null, live ? null : buttons));
    const want = () => b.set(explore.fen, { last: explore.last, onMove: async u => {
      box.replaceChildren(talk(null, 'Let me check…')); b.set(after(explore.fen, u), { last: sq2(u) });
      let r; try { r = await judge(explore.engine(), explore.fen, u, explore.best); } catch { wait('I could not check this move', 'Please try again.'); return want(); }
      if (!box.isConnected) return;
      tried = true; const x = r.tab, same = spec.tabs.find(y => y.label === x.label) || hidden?.tabs.find(y => y.label === x.label); if (same) r.ok = same.kind === 'good';      // a move keeps its first verdict
      if (!spec.tabs.includes(same)) spec.tabs = [...spec.tabs.filter(y => !y.extra), Object.assign(same || x, { extra: true })];   // keep the row short: one extra try at a time
      intro = r.ok ? 'Yes, this move works' : 'This move has a problem too';
      if (r.ok) { hidden = null; onFound?.(u); } if (live) { t = same || x; still(); } else run(made(same || x), 1);
    } });
    quest && hidden ? wait(quest, 'Play it on the board.') : hidden ? wait('Try again', 'Find a better move. You can try as often as you want.') : wait('Try another move', 'Play any move. I will show you what happens.'); want();
  };
  // Always from the first position, also when the device has animations switched off: pieces then jump instead of glide.
  const run = (x, from = 0) => { stop(); found = 0; t = x; k = Math.min(from, x.key); paint(); const go = () => { if (k >= t.key || !box.isConnected) return; if (document.querySelector('dialog[open]')) { timer = setTimeout(go, 600); return; } k++; paint(); timer = setTimeout(go, canTry() ? 2200 : 1000); }; if (k < t.key) timer = setTimeout(go, from ? 1000 : 1600); };
  if (live) still(); else if (auto) run(t, from);                               // straight away, so nothing flickers between moves
  else { paint(); b.set(t.fens[0], { arrows: spec.tabs.map(x => [x.mv[0], x.kind === 'bad' ? 'red' : 'green']) }); box.querySelector('.talk').replaceWith(talk(t.cap, t.say, { tone: t.kind, long: true })); }
  return box;
}
