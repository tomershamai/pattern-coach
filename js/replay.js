// A whole game, move by move. Works for games from Chess.com and for games against the bots.
import { Chess } from '../vendor/chess.js';
import { cleanPgn } from './core.js';
import { MARKS, kindOf } from './marks.js';
import { h, board, showFit, acts, plural } from './ui.js';

// g: { pgn, color, opponent, result, analysis }. o: { ply, back, explain(eventIndex) }
export function replay(g, { ply = 0, back, label = 'Back', explain, marks } = {}) {
  const c = new Chess(); try { c.loadPgn(cleanPgn(g.pgn)); } catch { return back(); }
  const mv = c.history({ verbose: true }); if (!mv.length) return back();
  const clock = [...g.pgn.matchAll(/\[%clk\s+([\d:.]+)\]/g)].map(m => m[1].replace(/^0:0?/, '').replace(/\.\d+$/, '')), timed = clock.length === mv.length;
  const wrong = new Map((g.analysis?.events || []).filter(e => e.ply !== undefined && !e.back).map((e, i) => [e.ply, i])); (g.analysis?.events || []).forEach((e, i) => wrong.has(e.ply) && wrong.set(e.ply, i));
  let k = Math.max(0, Math.min(mv.length, ply)), auto = 0;                       // k: how many moves have been played
  const at = n => n ? mv[n - 1].after : mv[0].before, b = board(at(k), { color: g.color, last: k ? [mv[k - 1].from, mv[k - 1].to] : undefined, label: 'Game replay' });
  const cells = mv.map((m, i) => h('button', { class: 'mv' + (wrong.has(i) && !marks ? ' bad' : ''), 'aria-label': `Move ${Math.floor(i / 2) + 1}, ${m.color === 'w' ? 'White' : 'Black'}: ${m.san}${marks ? `. ${MARKS[kindOf(marks, i)].name}` : wrong.has(i) ? '. Big mistake' : ''}`, onclick: () => go(i + 1) }, m.san, marks ? h('i', { class: `mk mk-${kindOf(marks, i)}`, 'aria-hidden': 'true' }, MARKS[kindOf(marks, i)].sign) : wrong.has(i) ? h('i', { 'aria-hidden': 'true' }, '✕') : null));
  const rows = []; for (let i = 0; i < mv.length; i += 2) rows.push(h('span', { class: 'n num' }, `${i / 2 + 1}.`), cells[i], cells[i + 1] || h('span'));
  const list = h('div', { class: 'moves', role: 'group', 'aria-label': 'Moves' }, rows), note = h('p', { class: 'meta', role: 'status' }), why = h('div', { class: 'tabs' });
  const btn = (t, name, f, cls) => h('button', { class: 'ic ' + (cls || ''), 'aria-label': name, title: name, onclick: f }, t);
  const first = btn('|‹', 'First position', () => go(0)), prev = btn('‹', 'One move back', () => go(k - 1)), next = btn('›', 'One move forward', () => go(k + 1), 'main'), end = btn('›|', 'Last position', () => go(mv.length)), bad = h('button', { onclick: () => { const l = [...wrong.keys()].sort((x, y) => x - y); go((l.find(x => x + 1 > k) ?? l[0]) + 1); } }, 'Next mistake');
  function go(n) {
    n = Math.max(0, Math.min(mv.length, n)); if (n === k && auto++) return; k = n; const m = mv[k - 1]; const mk = m && marks && kindOf(marks, k - 1); b.set(at(k), { last: m && [m.from, m.to], badge: mk ? [m.to, mk] : null });
    cells.forEach((x, i) => { x.classList.toggle('on', i === k - 1); i === k - 1 ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'); });
    const x = cells[k - 1]; if (x) list.scrollTop = x.offsetTop - list.offsetTop - list.clientHeight / 2 + x.offsetHeight / 2; else list.scrollTop = 0;
    const e = m && wrong.get(k - 1); note.textContent = !m ? `Start. ${plural(Math.ceil(mv.length / 2), 'move')}` : `${Math.floor((k - 1) / 2) + 1}${m.color === 'w' ? '.' : '...'} ${m.san}${mk ? `  ${MARKS[mk].name}` : e !== undefined ? '  Big mistake' : ''}${mk ? `   ${marks.line[k]}% to win` : timed ? `   Clock ${clock[k - 1]}` : ''}${k === mv.length && c.isCheckmate() ? '   Checkmate' : ''}`; note.classList.toggle('mark', e !== undefined && !mk);
    why.replaceChildren(...(e !== undefined && explain ? [h('button', { onclick: () => explain(e, k) }, marks ? 'Find the better move' : 'Why is this a mistake?')] : []));
    first.disabled = prev.disabled = !k; next.disabled = end.disabled = k === mv.length;
  }
  const keys = e => { if (!b.el.isConnected) return removeEventListener('keydown', keys); if (document.querySelector('dialog[open]')) return; const d = { ArrowLeft: k - 1, ArrowRight: k + 1, Home: 0, End: mv.length }[e.key]; if (d !== undefined) { e.preventDefault(); go(d); } }; addEventListener('keydown', keys);
  const res = { win: 'You won', loss: 'You lost', draw: 'Draw' }[g.result];
  showFit(h('div', { class: 'top' }, h('button', { class: 'link', onclick: back }, label), h('span', { class: 'mid' }, g.opponent, g.oppRating ? h('small', { class: 'quiet' }, ` ${g.oppRating}`) : null), res ? h('span', { class: 'res ' + g.result }, res) : null),
    h('div', { class: 'split replay' }, b.el, h('div', { class: 'under' }, list, note, why, acts(first, prev, next, end, wrong.size ? bad : null))));
  auto = 0; go(k); auto = 1;
}
