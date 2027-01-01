// The "why" behind a move. Every sentence is derived from the board or the engine line; if nothing
// can be proven, it says so instead of guessing.
import { Chess } from '../vendor/chess.js';
import { VAL, NAME, PATTERNS, play, other, uciOf, seeSquare, gainOf, flipTurn, isPassed, isEndgame, winPct } from './core.js';
import { quietBad, goodDeed, nextDeed } from './quiet.js';

export const CUES = {
  fork: ['Fork', 'A fork is one piece that attacks two pieces at the same time. Usually only one of them can be saved. Knights and queens do this most often, and many forks start with a check.', 'One piece attacks two pieces.', 'fork'],
  discovered: ['Discovered attack', 'One piece moves away, and now the piece behind it attacks. Look for a bishop, rook or queen that has one piece standing in front of its target.', 'One piece moves away, and the piece behind it attacks.', 'discovered'],
  skewer: ['Skewer', 'Two pieces stand on one line. The front piece must move away, and then the piece behind it can be taken. Be careful when your king or queen stands in front of another piece.', 'The front piece moves, and the back piece is lost.', 'skewer'],
  defender: ['Removing the protector (the defender)', 'First take the piece that protects, or make it move away. Then take the piece it was protecting. Ask: what protects this piece, and can I remove it?', 'Remove the protector, then take.', 'defender'],
  pinned: ['Pinned piece', 'A pinned piece can not move away, because a more important piece stands behind it. So it does not really protect anything. Check that your protector can move.', 'A pinned piece does not protect.', 'pinned'],
  loose: ['Unprotected piece (a hanging piece)', 'A piece that nothing protects can be taken for free. On every turn, look for unprotected pieces, yours and theirs.', 'Nothing protects it, so it can be taken.', 'loose'],
  cheap: ['Attacked by a smaller piece', 'Protection does not help when the attacker is worth less. If a pawn takes your knight, you lose more than you win back. So always ask: what attacks this piece?', 'A small piece can take a bigger one.', 'cheap'],
  count: ['Counting', 'Count the pieces that attack the square, and the pieces that protect it. If more pieces attack it, the piece there is not safe.', 'More attackers than protectors (defenders).', 'count'],
  backrank: ['Checkmate on the last row (back-rank mate)', 'The king can not leave the last row, because its own pawns stand in front of it. Then one check on that row can be checkmate. Move one of these pawns early, so the king has a way out.', 'The king can not leave the last row.', 'backrank'],
  mate: ['Checkmate', 'Look at the squares around the king. Which ones can it still go to? If there are none, one safe check is checkmate.', 'Check, and the king has no safe square.', 'mate'],
  chase: ['Attack to win a free move (a tempo)', 'When you attack a piece, your opponent must answer. That gives you a free move. Choose moves that attack something, and avoid squares where a pawn can attack your piece.', 'Attack something, and they must answer.', 'chase'],
  clear: ['Opening a line', 'Sometimes a piece stands between your piece and its target. Look for a capture or a check that makes that piece move away.', 'Make the blocking piece move away.', 'clear'],
  promo: ['Passed pawn', 'A passed pawn has no enemy pawn that can stop it. It gets stronger with every step. Stop their passed pawn early, and push your own.', 'Push yours, and stop theirs early.', 'promo'],
};
const LINES = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] }; LINES.q = [...LINES.b, ...LINES.r];
const xy = s => [s.charCodeAt(0) - 97, Number(s[1]) - 1], sq = (x, y) => (x >= 0 && x < 8 && y >= 0 && y < 8 ? String.fromCharCode(97 + x) + (y + 1) : null);
const between = (a, b) => { const [x, y] = xy(a), [u, v] = xy(b), dx = Math.sign(u - x), dy = Math.sign(v - y), out = []; if (!(x === u || y === v || Math.abs(u - x) === Math.abs(v - y))) return out; for (let i = x + dx, j = y + dy; i !== u || j !== v; i += dx, j += dy) out.push(sq(i, j)); return out; };
const pieces = (ch, c) => ch.board().flat().filter(p => p && p.color === c);
const cap = t => t[0].toUpperCase() + t.slice(1);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

// Why can the side to move win what stands on `s`? (ch: that side to move, uci: the capture)
export function whyLoose(ch, uci, who) {
  const s = uci.slice(2, 4), v = ch.get(s), a = ch.get(uci.slice(0, 2)), S = ch.turn(), O = other(S);
  if (!v) return { cue: 'loose', text: 'a pawn can take it with the special move called en passant', short: 'Taken en passant' };
  const guards = ch.attackers(s, O), hits = ch.attackers(s, S);
  const c = new Chess(ch.fen()); play(c, uci); const back = c.moves({ verbose: true }).filter(m => m.to === s);
  if (!guards.length && !back.length) return { cue: 'loose', text: `nothing protects it`, short: `Nothing protects the ${NAME[v.type]}` };      // a piece behind the attacker can still take back
  if (!back.length) {
    const g = guards.map(q => [q, ch.get(q).type]), only = g.length === 1;
    if (g.every(x => x[1] === 'k')) return { cue: 'count', text: `only ${who(O)} king protects it, and the king can't take back, because another piece attacks that square`, short: `The king can't take back` };
    if (c.inCheck()) return { cue: 'loose', text: `the capture also gives check, so ${who(O) === 'your' ? 'you' : 'they'} can't take back immediately`, short: 'It takes and gives check' };
    const p = g.find(x => x[1] !== 'k');
    return { cue: 'pinned', text: only ? `${who(O)} ${NAME[p[1]]} on ${p[0]} is pinned, so it can't really protect the ${NAME[v.type]}` : `the pieces that protect it are pinned, so they can't take back`, short: `The ${NAME[p[1]]} is pinned`, extra: p[0] };
  }
  if (VAL[a.type] < VAL[v.type]) return { cue: 'cheap', text: `a ${NAME[a.type]} is worth less than a ${NAME[v.type]}`, short: `${who(S) === 'your' ? 'You' : 'They'} win a ${NAME[v.type]} for a ${NAME[a.type]}` };
  if (guards.length && hits.length > guards.length) return { cue: 'count', text: `${hits.length} pieces attack it, but only ${guards.length} protect${guards.length === 1 ? 's' : ''} it`, short: `${hits.length} attackers, ${guards.length} protector${guards.length > 1 ? 's' : ''}`, all: hits };
  return { cue: 'count', text: `after all the trades on that square, ${who(S) === 'your' ? 'you' : 'they'} win more`, short: `${who(S) === 'your' ? 'You' : 'They'} win more in the trades` };
}

function mateIdea(fen, uci, who) {
  const b = new Chess(fen), S = b.turn(), O = other(S), c = new Chess(fen), m = play(c, uci); if (!c.isCheckmate()) return null;
  const k = pieces(c, O).find(p => p.type === 'k').square, home = O === 'w' ? '1' : '8', [kx, ky] = xy(k);
  if (k[1] === home && m.to[1] === home && 'rq'.includes(m.piece)) {
    const front = [-1, 0, 1].map(d => sq(kx + d, ky + (O === 'w' ? 1 : -1))).filter(Boolean);
    if (front.every(q => c.get(q)?.color === O)) return { cue: 'backrank', text: `${m.san} is checkmate. ${cap(who(O))} king on ${k} can't leave the last row (the back rank), because its own pieces block the way.`, short: 'Checkmate on the last row', hit: [k], arrows: [m.from + m.to] };
  }
  const near = Math.max(Math.abs(xy(m.to)[0] - kx), Math.abs(xy(m.to)[1] - ky)) === 1, help = c.attackers(m.to, S).filter(q => q !== m.to);
  if (near && help.length) return { cue: 'mate', text: `${m.san} is checkmate. The king can't take the ${NAME[c.get(m.to).type]}, because ${who(S)} ${NAME[c.get(help[0]).type]} on ${help[0]} protects it. The king has no safe square.`, short: 'Checkmate', hit: [k], arrows: [m.to + k, help[0] + m.to] };
  return { cue: 'mate', text: `${m.san} is checkmate. Nothing can stop the check, and the king on ${k} has no safe square.`, short: 'Checkmate', hit: [k], arrows: [m.to + k] };
}

// Finds the idea inside an engine line, for the side that moves first in it.
export function findIdea(fen, pv, who) {
  const x = scan(fen, pv, who); if (!x || !x.step) return x;
  const c = new Chess(fen), line = pv.slice(0, x.step).map(u => play(c, u).san);
  return { ...x, text: `The next moves are ${line.join(' ')}. Then ${x.text.replace(/^After /, 'after ')}` };
}
function scan(fen, pv, who) {
  const ch = new Chess(fen), S = ch.turn(), O = other(S), mv = [], at = [ch.fen()];
  for (const u of pv) { try { mv.push(play(ch, u)); at.push(ch.fen()); } catch { break; } }
  for (let i = 0; i < mv.length; i += 2) if (mv[i].san.endsWith('#')) { const x = mateIdea(at[i], uciOf(mv[i]), who); if (x) return { ...x, step: i }; }
  const takes = (i, s) => mv[i] && mv[i].captured && mv[i].to === s;
  // The capture on step k really wins something: the piece that takes is not simply taken back.
  const nets = k => mv[k]?.captured && gainOf(new Chess(at[k]), uciOf(mv[k])) >= 2;
  const first = mv[0], B0 = new Chess(fen);
  if (first?.captured && VAL[first.captured] >= 3 && gainOf(B0, uciOf(first)) >= Math.max(3, VAL[mv[2]?.captured] || 0)) { const w = whyLoose(B0, uciOf(first), who); return { cue: w.cue, step: 0, pre: true, text: `${first.san} wins the ${NAME[first.captured]} on ${first.to}, because ${w.text}.`, short: w.short, hit: [first.to], arrows: w.all ? w.all.map(q => q + first.to) : [first.from + first.to] }; }
  for (let i = 0; i < Math.min(mv.length, 5); i += 2) {
    const m = mv[i], b = new Chess(at[i]), a = new Chess(at[i + 1]), me = NAME[a.get(m.to).type], P = who(S), T = who(O), next = mv[i + 2], ans = mv[i + 1];
    const nm = p => `${NAME[p.type]} on ${p.square}`;
    // Discovered attack: a piece behind the one that moved now hits something.
    for (const s of pieces(a, S)) if ('brq'.includes(s.type) && s.square !== m.to) for (const t of pieces(a, O)) {
      if (t.type === 'p' || !between(s.square, t.square).includes(m.from)) continue;
      if (!a.attackers(t.square, S).includes(s.square) || b.attackers(t.square, S).includes(s.square)) continue;
      const wins = [i + 2, i + 4].some(k => mv[k]?.from === s.square && takes(k, t.square));
      if (wins || (t.type === 'k' && [i, i + 2].some(k => mv[k]?.captured && mv[k].captured !== 'p'))) return { cue: 'discovered', step: i, text: `${m.san} opens a line. Now ${P} ${nm(s)} attacks ${T} ${nm(t)}.${m.captured ? ` The ${NAME[m.piece]} also takes a ${NAME[m.captured]}.` : ''}${t.type === 'k' && next?.captured && next.captured !== 'p' && nets(i + 2) ? ` ${T === 'your' ? 'You' : 'They'} must answer the check first, and then ${next.san} takes the ${NAME[next.captured]}.` : ''}`, short: `Now the ${NAME[s.type]} attacks the ${NAME[t.type]}`, hit: [t.square], arrows: [s.square + t.square] };
    }
    // Fork: the piece that moved hits two things, and the line really wins one of them.
    const hit = pieces(a, O).filter(t => t.type !== 'p' && a.attackers(t.square, S).includes(m.to) && (t.type === 'k' || VAL[t.type] > VAL[a.get(m.to).type] || !a.attackers(t.square, O).length));
    if (hit.length >= 2 && next && next.from === m.to && hit.some(t => t.type !== 'k' && takes(i + 2, t.square))) {
      hit.sort((x, y) => VAL[y.type] - VAL[x.type]);
      return { cue: 'fork', step: i, text: `${m.san} is a fork: the ${me} attacks ${T} ${list(hit.map(nm))} at the same time. ${hit[0].type === 'k' ? `${T === 'your' ? 'You' : 'They'} must answer the check first, so the ${NAME[next.captured]} is lost.` : 'Only one of them can be saved.'}`, short: `Fork: ${hit.slice(0, 3).map(t => NAME[t.type]).join(' + ')}`, hit: hit.map(t => t.square), arrows: hit.map(t => m.to + t.square) };
    }
    // Two targets, and one of them is only a pawn: the loose piece and the pawn can't both be saved.
    const prey = pieces(a, O).filter(t => t.type !== 'k' && t.type !== 'p' && a.attackers(t.square, S).includes(m.to) && !b.attackers(t.square, S).includes(m.from) && !a.attackers(t.square, O).length)[0];
    if (prey && next && next.from === m.to && next.captured === 'p' && next.to !== prey.square && gainOf(new Chess(at[i + 2]), uciOf(next)) >= 1 && seeSquare(a, m.to) < 1)
      return { cue: 'fork', step: i, text: `${m.san} attacks two things at the same time: ${T} ${nm(prey)}, which nothing protects, and the pawn on ${next.to}. Only one of them can be saved.`, short: `Two targets: ${NAME[prey.type]} + pawn`, hit: [prey.square, next.to], arrows: [m.to + prey.square, m.to + next.to] };
    // Skewer: the front piece moves away and the one behind it falls.
    if (ans && next && next.captured && next.captured !== 'p' && next.from === m.to && 'brq'.includes(a.get(m.to).type)) {
      const f = a.get(ans.from), path = between(m.to, next.to);
      if (f && path.includes(ans.from) && (f.type === 'k' || VAL[f.type] > VAL[a.get(m.to).type])) return { cue: 'skewer', step: i, text: `${m.san} is a skewer: ${T} ${NAME[f.type]} on ${ans.from} must move, and then the ${NAME[next.captured]} behind it on ${next.to} can be taken.`, short: `Skewer: the ${NAME[next.captured]} is lost`, hit: [ans.from, next.to], arrows: [m.to + next.to] };
    }
    // The protector is taken, or dragged away.
    if (next?.captured && next.captured !== 'p' && next.to !== m.to && b.get(next.to)?.color === O && nets(i + 2)) {
      if (m.captured && b.attackers(next.to, O).includes(m.to)) return { cue: 'defender', step: i, text: `${m.san} takes the ${NAME[m.captured]} that was protecting ${T} ${NAME[next.captured]} on ${next.to}. Next, ${next.san} takes the ${NAME[next.captured]}.`, short: `The ${NAME[m.captured]} was protecting the ${NAME[next.captured]}`, hit: [next.to], arrows: [next.from + next.to] };
      if (ans && a.attackers(next.to, O).includes(ans.from) && !new Chess(at[i + 2]).attackers(next.to, O).includes(ans.to) && a.get(ans.from).type !== 'k') return { cue: 'defender', step: i, text: `After ${m.san}, ${T} ${NAME[ans.piece]} moves and no longer protects the ${NAME[next.captured]} on ${next.to}. Next, ${next.san} takes the ${NAME[next.captured]}.`, short: `The ${NAME[next.captured]} loses its protector`, hit: [next.to], arrows: [ans.from + next.to] };
    }
    if (ans && next?.captured && next.captured !== 'p' && next.to !== m.to && nets(i + 2) && between(next.from, next.to).includes(ans.from) && b.get(next.from)?.color === S) return { cue: 'clear', step: i, text: `After ${m.san}, ${T} ${NAME[ans.piece]} leaves ${ans.from}. That opens the line for ${P} ${NAME[next.piece]}. Next, ${next.san} takes the ${NAME[next.captured]}.`, short: `The line opens for the ${NAME[next.piece]}`, hit: [next.to], arrows: [next.from + next.to] };
    // Plain win of a piece.
    if (m.captured && VAL[m.captured] >= 3 && gainOf(b, uciOf(m)) >= 2 && !(i && mv[i - 1].captured)) { const w = whyLoose(b, uciOf(m), who); return { cue: w.cue, step: i, pre: true, text: `${m.san} wins the ${NAME[m.captured]} on ${m.to}, because ${w.text}.`, short: w.short, hit: [m.to], arrows: w.all ? w.all.map(q => q + m.to) : [m.from + m.to] }; }
    if (m.promotion) return { cue: 'promo', step: i, text: `${m.san} turns the pawn into a new ${NAME[m.promotion]}.`, short: 'The pawn reaches the last row', hit: [m.to], arrows: [m.from + m.to] };
  }
  return null;
}

// How did this move allow it? Compares what the moved piece was doing before.
function whatChanged(ev, target, who) {
  const b = new Chess(ev.fen), a = new Chess(ev.fen), m = play(a, ev.uci), me = b.turn(), v = a.get(target);
  if (!v || v.color !== me || target === m.to) return null;
  const did = b.attackers(target, me).includes(m.from), does = a.attackers(target, me).includes(m.to);
  if (did && !does) return `Your ${NAME[m.piece]} on ${m.from} was protecting the ${NAME[v.type]} on ${target}. After it moved, the ${NAME[v.type]} lost this protection.`;
  const newHit = a.attackers(target, other(me)).find(s => !b.attackers(target, other(me)).includes(s) && between(s, target).includes(m.from));
  if (newHit) return `When you moved the ${NAME[m.piece]}, you opened the line between their ${NAME[a.get(newHit).type]} on ${newHit} and your ${NAME[v.type]} on ${target}.`;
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
      return { text: `The next move${at > 1 ? 's are' : ' is'} ${sans.slice(0, at).join(' ')}. ${G.length ? `You lose ${nm(L)} and win only ${nm(G)}.` : `You lose ${nm(L)}.`}`, cue: null, show: { step: at - 1 - (at - 1) % 2, short: G.length ? 'You lose more than you win' : `You lose ${nm(L)}`, hit: [], arrows: [] } }; }
  }
  const checks = sans.filter((s, i) => i % 2 === 0 && /[+#]/.test(s));
  if (checks.length >= 2 && /[+#]/.test(sans[0])) return { text: `They give check again and again: ${list(checks.slice(0, 3))}. You must answer every check.`, cue: null, show: { step: 0, short: 'Many checks', hit: [pieces(new Chess(fen), other(them)).find(p => p.type === 'k').square], arrows: [pv[0]] } };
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
    const mate = d.moves({ verbose: true }).find(x => x.san.endsWith('#')); if (mate) { why.push(`after ${m.san}, ${mate.san.replace('#', '')} is checkmate`); continue; }
    const hit = d.moves({ verbose: true }).filter(x => x.captured && gainOf(d, uciOf(x)) >= gain)[0]; if (!hit) return null; why.push(`after ${m.san}, ${hit.san} takes the ${NAME[hit.captured]}`);
  }
  const only = why.length ? cap(`${why.join('; ')}; and after ${main.san}, ${won.san} takes the ${NAME[won.captured]}.`) : `${main.san} is the only legal move, and then ${won.san} takes the ${NAME[won.captured]}.`;
  return { text: `${chk.san} is check, and you have only ${legal.length === 1 ? 'one move' : `${legal.length} moves`}. ${only}`, cue: 'chase', show: { step: 2, pre: true, short: legal.length === 1 ? 'You have only one move' : 'Every answer loses something', hit: [won.to], arrows: [uciOf(won)] } };
}

// Why the played move fails.
export function whyBad(ev) {
  const b = new Chess(ev.fen), me = b.turn(), w = who(me), a = new Chess(ev.fen), m = play(a, ev.uci), r = ev.reply.pv[0]; if (!r) return null;
  if (ev.quiet) { const q = quietBad(ev); if (q) return q; }
  if (ev.pattern === 'wrong_capture' && ev.why === 'piece') {
    const x = whyBad({ ...ev, pattern: 'walked_into_tactic', why: undefined, quiet: undefined, idle: undefined }); if (!x) return null;
    return { ...x, text: `It was right to take on ${m.to}, but not with the ${NAME[m.piece]}. ${x.text}` };
  }
  if (['missed_capture', 'missed_tactic', 'missed_mate', 'wrong_capture', 'endgame'].includes(ev.pattern) ) return null;
  if (ev.side === 'you') return ev.best.pv.some(u => u[4]) ? { text: `Your pawn could reach the last row and become a new piece. After ${m.san} you lose this chance.`, cue: 'promo', show: null } : null;
  const rm = play(new Chess(a.fen()), r), out = [];
  let idea = findIdea(a.fen(), ev.reply.pv, w); if (idea?.step === 0 && m.captured && rm.to === m.to && VAL[m.captured] >= VAL[rm.captured]) idea = null;      // taking back in an equal trade wins nothing
  if (['hung_piece', 'left_undefended', 'ignored_threat', 'bad_trade'].includes(ev.pattern)) {
    const c = whatChanged(ev, r.slice(2, 4), w), l = whyLoose(a, r, w);
    if (c) out.push(c);
    // Both halves of a trade: what you took, and what it costs.
    const less = m.captured && VAL[m.captured] < VAL[rm.captured];
    out.push(m.captured ? `You take a ${NAME[m.captured]}, but then ${rm.san} takes your ${NAME[rm.captured]}, because ${l.text}.${less ? ` A ${NAME[rm.captured]} is worth more than a ${NAME[m.captured]}.` : ''}` : `${rm.san} wins the ${NAME[rm.captured]}, because ${l.text}.`);
    return { text: out.join(' '), cue: idea?.cue === 'discovered' ? 'discovered' : l.cue, show: { step: 0, pre: true, short: l.short, hit: [r.slice(2, 4)], arrows: l.all ? l.all.map(q => q + r.slice(2, 4)) : [r.slice(0, 4)] } };
  }
  if (ev.pattern === 'passed_pawn') return { text: 'A passed pawn close to the last row is very strong. One of your pieces must always stay near to stop it, so it can not help anywhere else.', cue: 'promo', show: { step: 0, short: 'Their pawn is hard to stop', hit: [r.slice(2, 4)], arrows: [r.slice(0, 4)] } };
  if (ev.why === 'chased') return { text: `When a pawn attacks your ${NAME[ev.piece]}, you must move the ${NAME[ev.piece]} again. This gives your opponent a free move.`, cue: 'chase', show: { step: 0, short: `The pawn attacks your ${NAME[ev.piece]}`, hit: pieces(play2(a.fen(), r), me).filter(p => 'nbrq'.includes(p.type) && play2(a.fen(), r).attackers(p.square, other(me)).includes(r.slice(2, 4))).map(p => p.square), arrows: [r.slice(0, 4)] } };
  if (ev.pattern === 'lost_pawn' && rm.captured === 'p') { const c = whatChanged(ev, rm.to, w), l = whyLoose(a, r, w); if (!idea || idea.step === 0) return { text: [c, `You lose the pawn on ${rm.to}, because ${l.text}.`].filter(Boolean).join(' '), cue: l.cue, show: { step: 0, pre: true, short: l.short, hit: [rm.to], arrows: l.all ? l.all.map(q => q + rm.to) : [r.slice(0, 4)] } }; }
  // A check that leaves almost no replies: say what is wrong with each of them.
  const f = forced(a.fen(), ev.reply.pv); if (f && (!idea || idea.step > 0)) return f;
  // Pawns that hit the same piece twice in a row.
  if (!idea) {
    const l = new Chess(a.fen()), mv = []; for (const u of ev.reply.pv.slice(0, 3)) { try { mv.push(play(l, u)); } catch { break; } }
    const [p1, away, p2] = mv, hits = (m, s) => m && m.piece === 'p' && !m.captured && Math.abs(m.to.charCodeAt(0) - s.charCodeAt(0)) === 1 && +s[1] - +m.to[1] === (m.color === 'w' ? 1 : -1);
    if (away && 'nbrq'.includes(away.piece) && hits(p1, away.from) && hits(p2, away.to)) return { text: `Their pawns attack your ${NAME[away.piece]} twice: first ${p1.san}, and after ${away.san}, ${p2.san}. You must move it each time, and they get free moves.`, cue: 'chase', show: { step: 0, short: `Pawns attack your ${NAME[away.piece]} twice`, hit: [away.from], arrows: [uciOf(p1)] } };
  }
  if (idea) {
    const falls = idea.step === 0 && rm.captured ? rm.to : ev.reply.pv[2]?.slice(2, 4), c = falls && whatChanged(ev, falls, w);
    return { text: [c, idea.text].filter(Boolean).join(' '), cue: idea.cue, show: idea };
  }
  return outcome(a.fen(), ev.reply.pv, m.captured) || quiet(ev, a, m, w);
}
// No piece falls by a named trick. Three things can still be shown on the board; the last one only says how much it costs.
function quiet(ev, a, m, w) {
  const me = m.color, L = [], c = new Chess(a.fen()); for (const u of ev.reply.pv.slice(0, 4)) { try { const at = c.fen(), x = play(c, u); L.push({ at, x, after: c.fen() }); } catch { break; } }
  // Their move attacks a piece that must run: they win time.
  for (const i of [0, 2]) {
    const t = L[i], run = L[i + 1]?.x; if (!t || !run || t.x.captured || !'nbrq'.includes(run.piece) || run.captured) continue; const b = new Chess(t.after), was = new Chess(t.at);
    if (b.inCheck() || !b.attackers(run.from, other(me)).includes(t.x.to) || was.attackers(run.from, other(me)).length || seeSquare(b, run.from) < 2 && VAL[t.x.piece] >= VAL[run.piece]) continue;
    return { soft: true, text: `${i ? `The next moves are ${L[0].x.san} ${L[1].x.san}. Then ` : ''}${t.x.san} attacks your ${NAME[run.piece]}, and you must move it. Your opponent gets a free move.`, cue: 'chase', show: { step: i, short: `Their ${NAME[t.x.piece]} attacks your ${NAME[run.piece]}`, hit: [run.from], arrows: [t.x.to + run.from] } };
  }
  // The better move wins material in its line, and this one does not.
  const gain = (fen, pv, took) => { const d = new Chess(fen), s = d.turn(); let v = took || 0; for (const u of pv.slice(0, 8)) { let x; try { x = play(d, u); } catch { break; } v += (x.color === s ? 1 : -1) * ((x.captured ? VAL[x.captured] : 0) + (x.promotion ? 8 : 0)); } return v; };
  const best = gain(ev.fen, ev.best.pv), here = -gain(a.fen(), ev.reply.pv) + (m.captured ? VAL[m.captured] : 0);
  if (best >= 1 && best - here >= 1) return { soft: true, text: `Another move wins about ${best} point${best > 1 ? 's' : ''} in the next moves. After ${m.san} you ${here > 0 ? `win only ${here}` : 'do not win them'}.`, cue: null, show: { step: 0, short: 'You win less this way', hit: [], arrows: [] } };
  const from = Math.round(winPct(ev.best.score)), to = Math.round(100 - winPct(ev.reply.score));
  if (m.captured && L[0].x.to === m.to && VAL[m.captured] === VAL[L[0].x.captured]) return { soft: true, text: `The trade itself is equal: a ${NAME[m.captured]} for a ${NAME[L[0].x.captured]}. But after ${L[0].x.san}, your chance to win goes from ${from}% to ${to}%.`, cue: null, show: { step: 0, short: 'Equal, but not the best moment', hit: [], arrows: [ev.reply.pv[0].slice(0, 4)] } };
  return { soft: true, text: `${L[0].x.captured ? `${L[0].x.san} takes your ${NAME[L[0].x.captured]}, and the moves after it are better for your opponent.` : `You lose no piece immediately, but ${L[0].x.san} is a strong answer.`} Your chance to win goes from ${from}% to ${to}%.`, cue: null, show: { step: 0, short: 'A strong answer', hit: [], arrows: [ev.reply.pv[0].slice(0, 4)] } };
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
      if (p.square === m.from) { if (seeSquare(a, m.to) < 2) add(m.captured ? `It also saves your ${NAME[p.type]}, which was under attack on ${p.square}.` : `Your ${NAME[p.type]} was under attack on ${p.square}. ${m.san} moves it to a safe square.`, 'loose', `Your ${NAME[p.type]} is safe now`, [], [u.slice(0, 4)]); }
      else if (seeSquare(a, p.square) < 2) {
        if (att.includes(m.to)) add(`It removes the ${NAME[m.captured]} that was attacking your ${NAME[p.type]} on ${p.square}.`, 'loose', 'It takes the attacker', [], [u.slice(0, 4)]);
        else if (att.some(s => between(s, p.square).includes(m.to))) add(`It blocks the attack on your ${NAME[p.type]} on ${p.square}.`, 'loose', `It blocks the attack`, [], [u.slice(0, 4)]);
        else if (a.attackers(p.square, me).includes(m.to) && !b.attackers(p.square, me).includes(m.from)) add(`It protects your ${NAME[p.type]} on ${p.square}, which was under attack.`, 'loose', `It protects your ${NAME[p.type]}`, [], [m.to + p.square]);
      } else if (a.inCheck()) add(`It gives check. They must answer the check first, so they can't take your ${NAME[p.type]} on ${p.square} now.`, 'chase', 'They must answer the check', [], [u.slice(0, 4)]);
      if (out.length === n0) handled = null;
    }
  }
  // Does it stop the punishment that the played move allowed?
  const r = ev.reply?.pv[0];
  if (r && ev.uci && out.length < 2 && !ev.why?.startsWith('chased')) {
    const x = new Chess(ev.fen); play(x, ev.uci); const rm = play(new Chess(x.fen()), r);
    if (rm.captured && b.get(rm.to)?.color === me && rm.to !== uciOf(m).slice(0, 2) && rm.to !== handled) {
      const F2 = f && new Chess(f), was = F2 && F2.moves({ verbose: true }).find(z => z.from === rm.from && z.to === rm.to), real = !!was && gainOf(F2, uciOf(was)) > 0, safe = `${b.get(rm.to).type === 'k' ? 'king' : NAME[b.get(rm.to).type]} on ${rm.to}`;
      const still = a.moves({ verbose: true }).find(z => z.from === rm.from && z.to === rm.to);
      if (still && gainOf(a, uciOf(still)) <= 0) add(real ? `Now ${rm.san.replace(/[+#]/, '')} does not win anything, because ${rm.to} is well protected.` : `It also keeps your ${safe} protected.`, 'loose', `${rm.to} is protected now`, [], [u.slice(0, 4)]);
      else if (!still && !a.inCheck() && a.get(rm.from)?.color === O) add(real ? `Now they can't play ${rm.san.replace(/[+#]/, '')}.` : `It also keeps your ${safe} safe.`, 'loose', `It stops ${rm.san.replace(/[+#]/, '')}`, [], [u.slice(0, 4)]);
    }
  }
  if (ev.stops && ev.plan) { const p = play(flipTurn(ev.fen) && new Chess(flipTurn(ev.fen)), ev.plan).san.replace(/[+#]/, ''); if (!out.some(t => t.includes(p))) add(ev.stops === 'cant' ? `It stops their plan: now they can't play ${p}.` : `It stops their plan: now ${p} does not work.`, null, 'It stops their plan', [ev.plan.slice(2, 4)], [u.slice(0, 4)]); }
  if (/O-O/.test(m.san)) add('Castling moves your king to a safer place and brings your rook into the game.', 'mate', 'Your king is safer');
  if (out.length < 2 && !idea) {
    if (m.captured && VAL[m.captured] >= 3 && seeSquare(a, m.to) >= VAL[m.captured]) add(`It trades your ${NAME[m.piece]} for their ${NAME[m.captured]}.`, 'count', 'An equal trade', [], [u.slice(0, 4)]);
    else if (m.captured === 'p' && seeSquare(a, m.to) === 0) add(`It wins a pawn, and they can't win it back immediately.`, 'loose', 'A free pawn', [], [u.slice(0, 4)]);
    else if (m.piece === 'p' && isEndgame(b) && isPassed(b, m.from, me)) add('It pushes your passed pawn. Now they must stop it.', 'promo', 'Your pawn moves forward', [], [u.slice(0, 4)]);
    else if (m.piece === 'k' && isEndgame(b) && ev.pattern === 'endgame') add('When few pieces are left, the king is strong. This move brings your king closer to the other pieces.', null, 'Your king helps', [], [u.slice(0, 4)]);
    else if ('nb'.includes(m.piece) && m.from[1] === (me === 'w' ? '1' : '8') && Number(ev.fen.split(' ')[5]) <= 15) add(`It brings a new piece into the game.`, null, 'A new piece comes out', [], [u.slice(0, 4)]);
  }
  // Makes a threat of its own.
  if (out.length < 2 && !idea) {
    const t = pieces(a, O).filter(p => !'pk'.includes(p.type) && a.attackers(p.square, me).includes(m.to) && (VAL[p.type] > VAL[a.get(m.to).type] || !a.attackers(p.square, O).length) && !(b.attackers(p.square, me).includes(m.from))).sort((x, y) => VAL[y.type] - VAL[x.type])[0];
    if (t && seeSquare(a, m.to) < 1) add(`It attacks their ${NAME[t.type]} on ${t.square}, so they must answer.`, 'chase', `Attacks their ${NAME[t.type]}`, [t.square], [m.to + t.square]);
    else if (a.inCheck() && seeSquare(a, m.to) < 1) add('It is a safe check, and they must answer it.', 'chase', 'A safe check', [], [u.slice(0, 4)]);
  }
  if (!out.length) { const d = goodDeed(ev.fen, u); if (d) add(d.text, null, d.short, d.hit, d.arrows); }
  if (!out.length) {
    const near = pieces(b, me).filter(p => !'pk'.includes(p.type) && p.square !== m.from && b.attackers(p.square, O).length && !b.attackers(p.square, me).includes(m.from) && a.attackers(p.square, me).includes(m.to)).sort((x, y) => VAL[y.type] - VAL[x.type])[0];
    if (near) add(`It gives more protection to your ${NAME[near.type]} on ${near.square}, which is under attack.`, null, `It protects your ${NAME[near.type]}`, [near.square], [m.to + near.square]);
    else { const d = nextDeed(ev.fen, ev.best.pv); if (d) { out.push(d.text); show = d; } }
  }
  // A name like "an equal trade" is not a reason. Say what it leads to: what you win, or how much better it is.
  if (!idea && !/^It wins a pawn/.test(out[0] || '') && !/checkmate/.test(out.join())) {
    const p = payoff(ev.fen, ev.best.pv), t = !p && menace(A, w);
    if (p) { out.length = Math.min(out.length, 1); out.unshift(p.text); show = p.show; }
    else if (t && !out.some(x => x.includes(` on ${t.sq}`))) { out.length = Math.min(out.length, 1); out.push(t.text); show ||= t.show; }
    else if (ev.reply && ev.uci && out.length < 2) out.push(`Your chance to win stays ${Math.round(winPct(ev.best.score))}%. After ${play(new Chess(ev.fen), ev.uci).san}, it is ${Math.round(100 - winPct(ev.reply.score))}%.`);
  }
  return out.length ? { text: out.join(' '), cue, show: show || { step: 0, short: 'Best move', hit: [], arrows: [u.slice(0, 4)] } } : null;
}
// What you have won when the line is over. Silent when it is nothing, or when they win it back.
function payoff(fen, pv) {
  const c = new Chess(fen), S = c.turn(), sans = [], run = [0], got = [], lost = []; let bal = 0;
  for (const u of pv.slice(0, 8)) { let m; try { m = play(c, u); } catch { break; } sans.push(m.san); const v = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0); bal += m.color === S ? v : -v; run.push(bal); if (m.captured) (m.color === S ? got : lost).push([sans.length, m.captured]); }
  const end = Math.min(...run.slice(-2)); if (end < 1 || sans.length < 3) return null;
  let at = run.findIndex((x, i) => i % 2 === 1 && run.slice(i).every(y => y >= 1)); if (at < 1) return null; while (at + 1 < run.length && run[at + 1] !== run[at]) at++; if (run[at] < 1) return null;
  const G = got.filter(x => x[0] <= at).map(x => x[1]), L = lost.filter(x => x[0] <= at).map(x => x[1]); for (const g of [...L]) { const i = G.indexOf(g); if (i >= 0) { G.splice(i, 1); L.splice(L.indexOf(g), 1); } } if (!G.length) return null;
  const nm = a => { const n = {}; a.forEach(x => n[x] = (n[x] || 0) + 1); return list(Object.entries(n).map(([k, v]) => v > 1 ? `${v} ${NAME[k]}s` : `a ${NAME[k]}`)); };
  return { text: `The next move${at > 1 ? 's are' : ' is'} ${sans.slice(0, at).join(' ')}. ${L.length ? `You win ${nm(G)} for ${nm(L)}.` : `You win ${nm(G)}.`}`, show: { step: at - 1 - (at - 1) % 2, short: L.length ? 'You win more than you lose' : `You win ${nm(G)}`, hit: [], arrows: [] } };
}
// What the side that just moved would do next, if the other side did nothing.
function menace(fen, w) {
  const f = flipTurn(fen); if (!f) return null; const c = new Chess(f), S = c.turn(), O = other(S); let best = null;
  for (const m of c.moves({ verbose: true })) {
    if (m.san.endsWith('#')) return { sq: m.to, text: `It threatens ${m.san.replace('#', '')}, and that is checkmate.`, show: { step: 0, short: 'It threatens checkmate', hit: [m.to], arrows: [m.from + m.to] } };
    if (!m.captured || m.captured === 'p') continue; const g = gainOf(c, uciOf(m)); if (g >= 2 && (!best || g > best.g)) best = { g, m };
  }
  if (!best) return null; const { m } = best; return { sq: m.to, text: `It threatens to take ${w(O)} ${NAME[m.captured]} on ${m.to}.`, show: { step: 0, short: `It threatens the ${NAME[m.captured]}`, hit: [m.to], arrows: [m.from + m.to] } };
}

// The full lesson for one position.
export function lesson(ev) {
  const bad = ev.reply?.pv.length && ev.uci ? whyBad(ev) : null, good = whyGood(ev);
  const missed = ['missed_capture', 'missed_tactic', 'missed_mate', 'wrong_capture', 'endgame'].includes(ev.pattern) || !bad;
  const cue = CUES[(missed ? good?.cue : bad.cue) || good?.cue] || (PATTERNS[ev.pattern] && !PATTERNS[ev.pattern].noFocus ? ['Remember', PATTERNS[ev.pattern].habit, PATTERNS[ev.pattern].habit, null] : null);
  return { soft: !!bad?.soft, bad: bad?.text || null, good: good?.text || null, badShow: bad?.show || null, goodShow: good?.show || null, cue };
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
  const t = squares.map(s => { const m = F.moves({ verbose: true }).filter(x => x.to === s && x.captured).sort((a, b) => VAL[a.piece] - VAL[b.piece])[0]; if (!m) return null; const l = whyLoose(F, uciOf(m), w); cue ||= l.cue; short ||= l.short; return `Their ${NAME[m.piece]} on ${m.from} attacks your ${NAME[m.captured]} on ${s}. They can win it, because ${l.text}.`; }).filter(Boolean);
  return { bad: t.join(' ') || null, short, cue: cue ? CUES[cue] : null };
}
