// The "why" behind a move. Every sentence is derived from the board or the engine line; if nothing
// can be proven, it says so instead of guessing.
import { Chess } from '../vendor/chess.js';
import { VAL, NAME, PATTERNS, play, other, uciOf, seeSquare, gainOf, flipTurn, isPassed, isEndgame } from './core.js';

export const CUES = {
  fork: ['Fork', 'One piece hits two targets. Look for it whenever two pieces, or a king and a piece, are loose. Knights and queens do it most, and a check often starts it.', 'Two targets, one attacker.', 'fork'],
  discovered: ['Discovered attack', 'A piece steps aside and the one behind it attacks. Watch for a bishop, rook or queen lined up with a target and one piece in between.', 'Move the front piece, the back one strikes.', 'discovered'],
  skewer: ['Skewer', 'The valuable piece in front has to move, and the one behind it falls. Watch for a king or queen standing on the same line as another piece.', 'Front piece moves, back piece falls.', 'skewer'],
  defender: ['Removing the defender', 'If one piece holds everything together, take it or chase it away first. Ask: what is protecting this, and can I get rid of it?', 'Remove the guard, then take.', 'defender'],
  pinned: ['Pinned defender', 'A pinned piece does not really protect anything. Before you count on a defender, check that it is free to move.', "A pinned guard can't guard.", 'pinned'],
  loose: ['Loose piece', 'Unprotected pieces are what most tactics win. On every turn, scan for pieces with no protector, yours and theirs.', 'No protector? It can be taken.', 'loose'],
  cheap: ['Cheap attacker', 'Being protected is not enough when the attacker is worth less. Ask what attacks the piece, not only what guards it.', 'Small piece takes big piece.', 'cheap'],
  count: ['Counting', 'Count attackers against protectors on the square. If they have more, the piece is not safe.', 'More attackers than protectors.', 'count'],
  backrank: ['Back rank', 'A king shut in behind its own pawns can be mated along the last row. Give it an escape square before it matters.', 'No escape square on the last row.', 'backrank'],
  mate: ['Mating attack', 'Look at the squares around the king: which ones can it still use? When there are none, any safe check is mate.', 'Check, and nowhere to run.', 'mate'],
  chase: ['Winning time', 'A move that attacks something forces a reply. Prefer moves that make a threat, and avoid squares where a pawn can chase you.', 'Attack something, win a move.', 'chase'],
  clear: ['Opening a line', 'When something stands between your piece and its target, look for a capture or check that forces it to move away.', 'Force the blocker away.', 'clear'],
  promo: ['Passed pawn', 'A pawn with nothing in front of it gets stronger with every step. Stop it early, or run with yours.', 'Run it, or stop it early.', 'promo'],
};
const LINES = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] }; LINES.q = [...LINES.b, ...LINES.r];
const xy = s => [s.charCodeAt(0) - 97, Number(s[1]) - 1], sq = (x, y) => (x >= 0 && x < 8 && y >= 0 && y < 8 ? String.fromCharCode(97 + x) + (y + 1) : null);
const between = (a, b) => { const [x, y] = xy(a), [u, v] = xy(b), dx = Math.sign(u - x), dy = Math.sign(v - y), out = []; if (!(x === u || y === v || Math.abs(u - x) === Math.abs(v - y))) return out; for (let i = x + dx, j = y + dy; i !== u || j !== v; i += dx, j += dy) out.push(sq(i, j)); return out; };
const pieces = (ch, c) => ch.board().flat().filter(p => p && p.color === c);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

// Why can the side to move win what stands on `s`? (ch: that side to move, uci: the capture)
export function whyLoose(ch, uci, who) {
  const s = uci.slice(2, 4), v = ch.get(s), a = ch.get(uci.slice(0, 2)), S = ch.turn(), O = other(S);
  if (!v) return { cue: 'loose', text: 'it can be taken en passant', short: 'Taken en passant' };
  const guards = ch.attackers(s, O), hits = ch.attackers(s, S);
  if (!guards.length) return { cue: 'loose', text: `nothing protects it`, short: `Nothing protects the ${NAME[v.type]}` };
  const c = new Chess(ch.fen()); play(c, uci); const back = c.moves({ verbose: true }).filter(m => m.to === s);
  if (!back.length) {
    const g = guards.map(q => [q, ch.get(q).type]), only = g.length === 1;
    if (g.every(x => x[1] === 'k')) return { cue: 'count', text: `only ${who(O)} king protects it, and the king can't take a piece that is itself protected`, short: `Only the king guards it, and it can't take back` };
    if (c.inCheck()) return { cue: 'loose', text: `the capture is check, and it can't be taken back`, short: 'It takes with check' };
    const p = g.find(x => x[1] !== 'k');
    return { cue: 'pinned', text: `${who(O)} ${NAME[p[1]]} on ${p[0]} looks like it protects it, but ${only ? 'it is' : 'the protectors are'} pinned and can't take back`, short: `The ${NAME[p[1]]} is pinned`, extra: p[0] };
  }
  if (VAL[a.type] < VAL[v.type]) return { cue: 'cheap', text: `it is protected, but giving up a ${NAME[a.type]} for a ${NAME[v.type]} is a good deal for ${who(S) === 'your' ? 'you' : 'them'}`, short: `A ${NAME[a.type]} for a ${NAME[v.type]}` };
  if (hits.length > guards.length) return { cue: 'count', text: `it is attacked ${hits.length === 2 ? 'twice' : hits.length + ' times'} and protected only ${guards.length === 1 ? 'once' : guards.length === 2 ? 'twice' : guards.length + ' times'}`, short: `${hits.length} attackers, ${guards.length} protector${guards.length > 1 ? 's' : ''}`, all: hits };
  return { cue: 'count', text: `the trades on that square end in ${who(S)} favour`, short: 'The trades add up' };
}

function mateIdea(fen, uci, who) {
  const b = new Chess(fen), S = b.turn(), O = other(S), c = new Chess(fen), m = play(c, uci); if (!c.isCheckmate()) return null;
  const k = pieces(c, O).find(p => p.type === 'k').square, home = O === 'w' ? '1' : '8', [kx, ky] = xy(k);
  if (k[1] === home && m.to[1] === home && 'rq'.includes(m.piece)) {
    const front = [-1, 0, 1].map(d => sq(kx + d, ky + (O === 'w' ? 1 : -1))).filter(Boolean);
    if (front.every(q => c.get(q)?.color === O)) return { cue: 'backrank', text: `${m.san} is mate because ${who(O)} king on ${k} is shut in by its own pieces and can't leave the last row.`, short: 'Back-rank mate', hit: [k], arrows: [m.from + m.to] };
  }
  const near = Math.max(Math.abs(xy(m.to)[0] - kx), Math.abs(xy(m.to)[1] - ky)) === 1, help = c.attackers(m.to, S).filter(q => q !== m.to);
  if (near && help.length) return { cue: 'mate', text: `${m.san} is mate: ${who(S)} ${NAME[c.get(help[0]).type]} on ${help[0]} protects the ${NAME[c.get(m.to).type]}, so the king can't take it and has nowhere to go.`, short: 'Checkmate', hit: [k], arrows: [m.to + k, help[0] + m.to] };
  return { cue: 'mate', text: `${m.san} is mate: the check can't be blocked or taken, and the king on ${k} has no safe square.`, short: 'Checkmate', hit: [k], arrows: [m.to + k] };
}

// Finds the idea inside an engine line, for the side that moves first in it.
export function findIdea(fen, pv, who) {
  const x = scan(fen, pv, who); if (!x || !x.step) return x;
  const c = new Chess(fen), line = pv.slice(0, x.step).map(u => play(c, u).san);
  return { ...x, text: `The point comes after ${line.join(' ')}. ${x.text}` };
}
function scan(fen, pv, who) {
  const ch = new Chess(fen), S = ch.turn(), O = other(S), mv = [], at = [ch.fen()];
  for (const u of pv) { try { mv.push(play(ch, u)); at.push(ch.fen()); } catch { break; } }
  for (let i = 0; i < mv.length; i += 2) if (mv[i].san.endsWith('#')) { const x = mateIdea(at[i], uciOf(mv[i]), who); if (x) return { ...x, step: i }; }
  const takes = (i, s) => mv[i] && mv[i].captured && mv[i].to === s;
  const first = mv[0], B0 = new Chess(fen);
  if (first?.captured && VAL[first.captured] >= 3 && gainOf(B0, uciOf(first)) >= Math.max(3, VAL[mv[2]?.captured] || 0)) { const w = whyLoose(B0, uciOf(first), who); return { cue: w.cue, step: 0, pre: true, text: `${first.san} wins the ${NAME[first.captured]} on ${first.to}: ${w.text}.`, short: w.short, hit: [first.to], arrows: w.all ? w.all.map(q => q + first.to) : [first.from + first.to] }; }
  for (let i = 0; i < Math.min(mv.length, 5); i += 2) {
    const m = mv[i], b = new Chess(at[i]), a = new Chess(at[i + 1]), me = NAME[a.get(m.to).type], P = who(S), T = who(O), next = mv[i + 2], ans = mv[i + 1];
    const nm = p => `${NAME[p.type]} on ${p.square}`;
    // Discovered attack: a piece behind the one that moved now hits something.
    for (const s of pieces(a, S)) if ('brq'.includes(s.type) && s.square !== m.to) for (const t of pieces(a, O)) {
      if (t.type === 'p' || !between(s.square, t.square).includes(m.from)) continue;
      if (!a.attackers(t.square, S).includes(s.square) || b.attackers(t.square, S).includes(s.square)) continue;
      const wins = [i + 2, i + 4].some(k => mv[k]?.from === s.square && takes(k, t.square));
      if (wins || (t.type === 'k' && [i, i + 2].some(k => mv[k]?.captured && mv[k].captured !== 'p'))) return { cue: 'discovered', step: i, text: `${m.san} uncovers ${P} ${nm(s)}, which now attacks ${T} ${nm(t)}${m.captured ? ` while the ${NAME[m.piece]} takes a ${NAME[m.captured]}` : ''}.`, short: `The ${NAME[s.type]} behind attacks the ${NAME[t.type]}`, hit: [t.square], arrows: [s.square + t.square] };
    }
    // Fork: the piece that moved hits two things, and the line really wins one of them.
    const hit = pieces(a, O).filter(t => t.type !== 'p' && a.attackers(t.square, S).includes(m.to) && (t.type === 'k' || VAL[t.type] > VAL[a.get(m.to).type] || !a.attackers(t.square, O).length));
    if (hit.length >= 2 && next && next.from === m.to && hit.some(t => t.type !== 'k' && takes(i + 2, t.square))) {
      hit.sort((x, y) => VAL[y.type] - VAL[x.type]);
      return { cue: 'fork', step: i, text: `${m.san} is a fork: the ${me} attacks ${T} ${list(hit.map(nm))} at the same time. ${hit[0].type === 'k' ? `The check has to be answered first, so the ${NAME[next.captured]} falls.` : 'Only one can be saved.'}`, short: `Fork: ${hit.slice(0, 3).map(t => NAME[t.type]).join(' + ')}`, hit: hit.map(t => t.square), arrows: hit.map(t => m.to + t.square) };
    }
    // Skewer: the front piece moves away and the one behind it falls.
    if (ans && next && next.captured && next.captured !== 'p' && next.from === m.to && 'brq'.includes(a.get(m.to).type)) {
      const f = a.get(ans.from), path = between(m.to, next.to);
      if (f && path.includes(ans.from) && (f.type === 'k' || VAL[f.type] > VAL[a.get(m.to).type])) return { cue: 'skewer', step: i, text: `${m.san} is a skewer: ${T} ${NAME[f.type]} on ${ans.from} has to move, and then the ${NAME[next.captured]} behind it on ${next.to} falls.`, short: `Skewer: ${NAME[f.type]} moves, ${NAME[next.captured]} falls`, hit: [ans.from, next.to], arrows: [m.to + next.to] };
    }
    // The protector is taken, or dragged away.
    if (next?.captured && next.captured !== 'p' && next.to !== m.to && b.get(next.to)?.color === O) {
      if (m.captured && b.attackers(next.to, O).includes(m.to)) return { cue: 'defender', step: i, text: `${m.san} removes the ${NAME[m.captured]} that was protecting ${T} ${NAME[next.captured]} on ${next.to}, so ${next.san} comes next.`, short: `That ${NAME[m.captured]} was guarding the ${NAME[next.captured]}`, hit: [next.to], arrows: [next.from + next.to] };
      if (ans && a.attackers(next.to, O).includes(ans.from) && !new Chess(at[i + 2]).attackers(next.to, O).includes(ans.to) && a.get(ans.from).type !== 'k') return { cue: 'defender', step: i, text: `${m.san} pulls ${T} ${NAME[ans.piece]} away from protecting the ${NAME[next.captured]} on ${next.to}, so ${next.san} comes next.`, short: `The ${NAME[ans.piece]} must leave the ${NAME[next.captured]}`, hit: [next.to], arrows: [ans.from + next.to] };
    }
    if (ans && next?.captured && next.captured !== 'p' && next.to !== m.to && between(next.from, next.to).includes(ans.from) && b.get(next.from)?.color === S) return { cue: 'clear', step: i, text: `${m.san} pulls ${T} ${NAME[ans.piece]} off ${ans.from}. That opens the line for ${P} ${NAME[next.piece]}, and ${next.san} comes next.`, short: `The line opens for the ${NAME[next.piece]}`, hit: [next.to], arrows: [next.from + next.to] };
    // Plain win of a piece.
    if (m.captured && VAL[m.captured] >= 3 && gainOf(b, uciOf(m)) >= 2 && !(i && mv[i - 1].captured)) { const w = whyLoose(b, uciOf(m), who); return { cue: w.cue, step: i, pre: true, text: `${m.san} wins the ${NAME[m.captured]} on ${m.to}: ${w.text}.`, short: w.short, hit: [m.to], arrows: w.all ? w.all.map(q => q + m.to) : [m.from + m.to] }; }
    if (m.promotion) return { cue: 'promo', step: i, text: `${m.san} makes a new queen.`, short: 'A new queen', hit: [m.to], arrows: [m.from + m.to] };
  }
  return null;
}

// How did this move allow it? Compares what the moved piece was doing before.
function whatChanged(ev, target, who) {
  const b = new Chess(ev.fen), a = new Chess(ev.fen), m = play(a, ev.uci), me = b.turn(), v = a.get(target);
  if (!v || v.color !== me || target === m.to) return null;
  const did = b.attackers(target, me).includes(m.from), does = a.attackers(target, me).includes(m.to);
  if (did && !does) return `Your ${NAME[m.piece]} on ${m.from} was protecting the ${NAME[v.type]} on ${target}. Once it moved, that protection was gone.`;
  const newHit = a.attackers(target, other(me)).find(s => !b.attackers(target, other(me)).includes(s) && between(s, target).includes(m.from));
  if (newHit) return `Moving the ${NAME[m.piece]} opened the line between their ${NAME[a.get(newHit).type]} on ${newHit} and your ${NAME[v.type]} on ${target}.`;
  return null;
}

const play2 = (f, u) => { const c = new Chess(f); play(c, u); return c; };
const who = me => c => (c === me ? 'your' : 'their');

// Nothing with a name happens, but the line still costs something: say what, move by move.
export function outcome(fen, pv, took) {                                        // took: what your own move captured
  const c = new Chess(fen), them = c.turn(), sans = [], got = [], lost = []; let bal = took ? VAL[took] : 0; if (took) got.push([0, took]); const run = [bal];
  for (const u of pv.slice(0, 8)) { let m; try { m = play(c, u); } catch { break; } sans.push(m.san); const v = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? 8 : 0); bal += m.color === them ? -v : v; run.push(bal); if (m.captured) (m.color === them ? lost : got).push([sans.length, m.captured]); }
  // The last capture of theirs after which you never recover inside the line.
  const end = Math.max(...run.slice(-2)); let at = 0; if (end <= -1) for (let i = 1; i < run.length; i++) if (run[i] <= -1 && run[i] < run[i - 1] && i % 2 === 1 && run.slice(i).every(x => x <= -1)) { at = i; break; }
  if (at) {
    while (at + 1 < run.length && run[at + 1] !== run[at]) at++;                    // let the trades on the way finish
    const L = lost.filter(x => x[0] <= at).map(x => x[1]), G = got.filter(x => x[0] <= at).map(x => x[1]); for (const g of [...G]) { const i = L.indexOf(g); if (i >= 0) { L.splice(i, 1); G.splice(G.indexOf(g), 1); } }
    if (L.length && run[at] <= -1) { const nm = a => { const n = {}; a.forEach(x => n[x] = (n[x] || 0) + 1); return list(Object.entries(n).map(([k, v]) => v > 1 ? `${v} ${NAME[k]}s` : `a ${NAME[k]}`)); };
      return { text: `It goes ${sans.slice(0, at).join(' ')}. ${G.length ? `You lost ${nm(L)} for ${nm(G)}.` : `That costs you ${nm(L)}.`}`, cue: null, show: { step: at - 1 - (at - 1) % 2, short: G.length ? 'A bad deal in the end' : `Costs ${nm(L)}`, hit: [], arrows: [] } }; }
  }
  const checks = sans.filter((s, i) => i % 2 === 0 && /[+#]/.test(s));
  if (checks.length >= 2 && /[+#]/.test(sans[0])) return { text: `They keep giving check: ${list(checks.slice(0, 3))}. You have to answer each one.`, cue: null, show: { step: 0, short: 'Check after check', hit: [pieces(new Chess(fen), other(them)).find(p => p.type === 'k').square], arrows: [pv[0]] } };
  return null;
}
// Their check allows one to four replies; the others lose on the spot, and the best one drops material.
export function forced(fen, pv) {
  const c = new Chess(fen), chk = play(c, pv[0]), me = c.turn(); if (!c.inCheck() || !pv[1] || !pv[2]) return null;
  const legal = c.moves({ verbose: true }).filter(m => !m.promotion || m.promotion === 'q'); if (legal.length > 4) return null;
  const at = c.fen(), main = play(c, pv[1]), won = play(new Chess(c.fen()), pv[2]), gain = won.captured ? gainOf(c, pv[2]) : 0; if (gain < 2) return null;
  const why = [];
  for (const m of legal) {
    if (uciOf(m) === pv[1]) continue; const d = new Chess(at); play(d, uciOf(m));
    const mate = d.moves({ verbose: true }).find(x => x.san.endsWith('#')); if (mate) { why.push(`${m.san} runs into ${mate.san.replace('#', '')} checkmate`); continue; }
    const hit = d.moves({ verbose: true }).filter(x => x.captured && gainOf(d, uciOf(x)) >= gain)[0]; if (!hit) return null; why.push(`${m.san} loses the ${NAME[hit.captured]} to ${hit.san}`);
  }
  const only = why.length ? `${list(why)}, and ${main.san} loses the ${NAME[won.captured]} to ${won.san}.` : `${main.san} is the only legal move, and then ${won.san} wins the ${NAME[won.captured]}.`;
  return { text: `${chk.san} is check and leaves you ${legal.length === 1 ? 'one move' : `only ${legal.length} moves`}. ${only}`, cue: 'chase', show: { step: 2, pre: true, short: legal.length === 1 ? 'You have only one move' : 'Every reply loses', hit: [won.to], arrows: [uciOf(won)] } };
}

// Why the played move fails.
export function whyBad(ev) {
  const b = new Chess(ev.fen), me = b.turn(), w = who(me), a = new Chess(ev.fen), m = play(a, ev.uci), r = ev.reply.pv[0]; if (!r) return null;
  if (['missed_capture', 'missed_tactic', 'missed_mate', 'wrong_capture', 'endgame'].includes(ev.pattern) || ev.side === 'you') return null;
  const idea = findIdea(a.fen(), ev.reply.pv, w), rm = play(new Chess(a.fen()), r), out = [];
  if (['hung_piece', 'left_undefended', 'ignored_threat', 'bad_trade'].includes(ev.pattern)) {
    const c = whatChanged(ev, r.slice(2, 4), w), l = whyLoose(a, r, w);
    if (c) out.push(c);
    out.push(`${rm.san} wins the ${NAME[rm.captured]}: ${l.text}.`);
    return { text: out.join(' '), cue: idea?.cue === 'discovered' ? 'discovered' : l.cue, show: { step: 0, pre: true, short: l.short, hit: [r.slice(2, 4)], arrows: l.all ? l.all.map(q => q + r.slice(2, 4)) : [r.slice(0, 4)] } };
  }
  if (ev.pattern === 'passed_pawn') return { text: 'Once a passed pawn gets near the end, one piece has to stand guard full time, and that often decides the game.', cue: 'promo', show: { step: 0, short: 'Their pawn runs', hit: [r.slice(2, 4)], arrows: [r.slice(0, 4)] } };
  if (ev.why === 'chased') return { text: `A pawn attacking a ${NAME[ev.piece]} usually wins time: you have to move it again while they improve their position.`, cue: 'chase', show: { step: 0, short: `The pawn hits your ${NAME[ev.piece]}`, hit: pieces(play2(a.fen(), r), me).filter(p => 'nbrq'.includes(p.type) && play2(a.fen(), r).attackers(p.square, other(me)).includes(r.slice(2, 4))).map(p => p.square), arrows: [r.slice(0, 4)] } };
  if (ev.pattern === 'lost_pawn' && rm.captured === 'p') { const c = whatChanged(ev, rm.to, w), l = whyLoose(a, r, w); if (!idea || idea.step === 0) return { text: [c, `The pawn on ${rm.to} falls because ${l.text}.`].filter(Boolean).join(' '), cue: l.cue, show: { step: 0, pre: true, short: l.short, hit: [rm.to], arrows: l.all ? l.all.map(q => q + rm.to) : [r.slice(0, 4)] } }; }
  // A check that leaves almost no replies: say what is wrong with each of them.
  const f = forced(a.fen(), ev.reply.pv); if (f && (!idea || idea.step > 0)) return f;
  // Pawns that hit the same piece twice in a row.
  if (!idea) {
    const l = new Chess(a.fen()), mv = []; for (const u of ev.reply.pv.slice(0, 3)) { try { mv.push(play(l, u)); } catch { break; } }
    const [p1, away, p2] = mv, hits = (m, s) => m && m.piece === 'p' && !m.captured && Math.abs(m.to.charCodeAt(0) - s.charCodeAt(0)) === 1 && +s[1] - +m.to[1] === (m.color === 'w' ? 1 : -1);
    if (away && 'nbrq'.includes(away.piece) && hits(p1, away.from) && hits(p2, away.to)) return { text: `Their pawns chase your ${NAME[away.piece]}: ${p1.san}, and after ${away.san} comes ${p2.san}. Each hit wins them time.`, cue: 'chase', show: { step: 0, short: `Your ${NAME[away.piece]} gets chased`, hit: [away.from], arrows: [uciOf(p1)] } };
  }
  if (idea) {
    const falls = idea.step === 0 && rm.captured ? rm.to : ev.reply.pv[2]?.slice(2, 4), c = falls && whatChanged(ev, falls, w);
    return { text: [c, idea.text].filter(Boolean).join(' '), cue: idea.cue, show: idea };
  }
  return outcome(a.fen(), ev.reply.pv, m.captured);
}

// What the better move does. Up to two reasons, strongest first.
export function whyGood(ev) {
  const u = ev.best.pv[0]; if (!u) return null;
  const b = new Chess(ev.fen), me = b.turn(), O = other(me), w = who(me), a = new Chess(ev.fen), m = play(a, u), A = a.fen(), out = []; let cue = null;
  const idea = findIdea(ev.fen, ev.best.pv, w); if (idea) { out.push(idea.text); cue = idea.cue; }
  let handled = null; let show = idea || null; const add = (t, c, short, hit = [], arrows = []) => { if (out.length < 2) { out.push(t); cue ||= c; show ||= { step: 0, short, hit, arrows }; } };
  // Deals with something that was hanging?
  const f = flipTurn(ev.fen);
  if (f && !idea?.text.includes('mate')) {
    const F = new Chess(f), risk = pieces(F, me).filter(p => !'pk'.includes(p.type) && seeSquare(F, p.square) >= 2).sort((x, y) => VAL[y.type] - VAL[x.type]);
    for (const p of risk.slice(0, 1)) {
      const n0 = out.length; handled = p.square;
      const att = F.attackers(p.square, O);
      if (p.square === m.from) { if (seeSquare(a, m.to) < 2) add(m.captured ? `It also takes your ${NAME[p.type]} out of danger on ${p.square}.` : `Your ${NAME[p.type]} was under attack on ${p.square}. ${m.san} moves it to a safe square.`, 'loose', `Your ${NAME[p.type]} gets away`, [], [u.slice(0, 4)]); }
      else if (seeSquare(a, p.square) < 2) {
        if (att.includes(m.to)) add(`It removes the ${NAME[m.captured]} that was attacking your ${NAME[p.type]} on ${p.square}.`, 'loose', 'Takes the attacker', [], [u.slice(0, 4)]);
        else if (att.some(s => between(s, p.square).includes(m.to))) add(`It blocks the attack on your ${NAME[p.type]} on ${p.square}.`, 'loose', `Shields your ${NAME[p.type]}`, [], [u.slice(0, 4)]);
        else if (a.attackers(p.square, me).includes(m.to) && !b.attackers(p.square, me).includes(m.from)) add(`It protects your ${NAME[p.type]} on ${p.square}, which was under attack.`, 'loose', `Guards your ${NAME[p.type]}`, [], [m.to + p.square]);
      } else if (a.inCheck()) add(`It gives check first, so they have no time to take your ${NAME[p.type]} on ${p.square}.`, 'chase', 'Check comes first', [], [u.slice(0, 4)]);
      if (out.length === n0) handled = null;
    }
  }
  // Does it stop the punishment that the played move allowed?
  const r = ev.reply?.pv[0];
  if (r && ev.uci && out.length < 2 && !ev.why?.startsWith('chased')) {
    const x = new Chess(ev.fen); play(x, ev.uci); const rm = play(new Chess(x.fen()), r);
    if (rm.captured && b.get(rm.to)?.color === me && rm.to !== uciOf(m).slice(0, 2) && rm.to !== handled) {
      const still = a.moves({ verbose: true }).find(z => z.from === rm.from && z.to === rm.to);
      if (still && gainOf(a, uciOf(still)) <= 0) add(`Now ${rm.san.replace(/[+#]/, '')} doesn't work, because ${rm.to} has enough protection.`, 'loose', `${rm.to} is guarded now`, [], [u.slice(0, 4)]);
      else if (!still && !a.inCheck() && a.get(rm.from)?.color === O) add(`${rm.san.replace(/[+#]/, '')} is no longer possible.`, 'loose', `Stops ${rm.san.replace(/[+#]/, '')}`, [], [u.slice(0, 4)]);
    }
  }
  if (/O-O/.test(m.san)) add('Castling gets your king off the centre files and brings a rook into play.', 'mate', 'King safe, rook out');
  if (out.length < 2 && !idea) {
    if (m.captured && VAL[m.captured] >= 3 && seeSquare(a, m.to) >= VAL[m.captured]) add(`It trades your ${NAME[m.piece]} for their ${NAME[m.captured]} instead of leaving the ${NAME[m.captured]} on the board.`, 'count', 'An even trade', [], [u.slice(0, 4)]);
    else if (m.captured === 'p' && seeSquare(a, m.to) === 0) add(`It takes a pawn that can't be won back at once.`, 'loose', 'A free pawn', [], [u.slice(0, 4)]);
    else if (m.piece === 'p' && isEndgame(b) && isPassed(b, m.from, me)) add('It pushes your passed pawn, which they now have to stop.', 'promo', 'Your pawn runs', [], [u.slice(0, 4)]);
    else if (m.piece === 'k' && isEndgame(b) && ev.pattern === 'endgame') add('In an endgame the king is a strong piece. This brings it closer to the action.', null, 'King joins in', [], [u.slice(0, 4)]);
    else if ('nb'.includes(m.piece) && m.from[1] === (me === 'w' ? '1' : '8') && Number(ev.fen.split(' ')[5]) <= 15) add(`It brings a new piece into the game.`, null, 'A new piece joins', [], [u.slice(0, 4)]);
  }
  // Makes a threat of its own.
  if (out.length < 2 && !idea) {
    const t = pieces(a, O).filter(p => !'pk'.includes(p.type) && a.attackers(p.square, me).includes(m.to) && (VAL[p.type] > VAL[a.get(m.to).type] || !a.attackers(p.square, O).length) && !(b.attackers(p.square, me).includes(m.from))).sort((x, y) => VAL[y.type] - VAL[x.type])[0];
    if (t && seeSquare(a, m.to) < 1) add(`It attacks their ${NAME[t.type]} on ${t.square}, so they have to respond.`, 'chase', `Attacks their ${NAME[t.type]}`, [t.square], [m.to + t.square]);
    else if (a.inCheck() && seeSquare(a, m.to) < 1) add('It is a safe check, so they have to respond to you.', 'chase', 'A safe check', [], [u.slice(0, 4)]);
  }
  return out.length ? { text: out.join(' '), cue, show } : null;
}

// The full lesson for one position.
export function lesson(ev) {
  const bad = ev.reply?.pv.length && ev.uci ? whyBad(ev) : null, good = whyGood(ev);
  const missed = ['missed_capture', 'missed_tactic', 'missed_mate', 'wrong_capture', 'endgame'].includes(ev.pattern) || !bad;
  const cue = CUES[(missed ? good?.cue : bad.cue) || good?.cue] || (PATTERNS[ev.pattern] && !PATTERNS[ev.pattern].noFocus ? ['Habit', PATTERNS[ev.pattern].habit, PATTERNS[ev.pattern].habit, null] : null);
  return { bad: bad?.text || null, good: good?.text || null, badShow: bad?.show || null, goodShow: good?.show || null, cue };
}

// For a fixed puzzle solution.
export function lessonLine(fen, line) {
  const x = findIdea(fen, line, who(new Chess(fen).turn()));
  return { good: x?.text || null, goodShow: x, cue: x ? CUES[x.cue] : null };
}
// For "what can they win?": why each piece is in danger.
export function lessonThreat(fen, squares) {
  const f = flipTurn(fen); if (!f || !squares.length) return {};
  const F = new Chess(f), w = who(other(F.turn())); let cue, short;
  const t = squares.map(s => { const m = F.moves({ verbose: true }).filter(x => x.to === s && x.captured).sort((a, b) => VAL[a.piece] - VAL[b.piece])[0]; if (!m) return null; const l = whyLoose(F, uciOf(m), w); cue ||= l.cue; short ||= l.short; return `Your ${NAME[m.captured]} on ${s} is attacked by their ${NAME[m.piece]} on ${m.from}, and ${l.text}.`; }).filter(Boolean);
  return { bad: t.join(' ') || null, short, cue: cue ? CUES[cue] : null };
}
