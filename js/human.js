// What a person of a given rating would play here. Runs the Maia networks (github.com/CSSLab/maia-chess, GPL-3.0),
// trained on millions of rated Lichess games to predict human moves, not good ones. Plain JS, no dependencies.
import { Chess } from '../vendor/chess.js';

// ---- reading the network file (lc0 protobuf, 16-bit packed weights) ----
function fields(b) {
  const out = []; let i = 0; const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const vi = () => { let r = 0, m = 1, x; do { x = b[i++]; r += (x & 127) * m; m *= 128; } while (x & 128); return r; };
  while (i < b.length) {
    const t = vi(), w = t & 7, f = Math.floor(t / 8); let v;
    if (w === 0) v = vi(); else if (w === 5) { v = dv.getFloat32(i, true); i += 4; } else if (w === 1) { v = 0; i += 8; } else { const n = vi(); v = b.subarray(i, i + n); i += n; }
    out.push([f, v]);
  }
  return out;
}
const get = (fs, n) => fs.find(f => f[0] === n)?.[1];
function layer(b) {
  if (!b) return null; const fs = fields(b), lo = get(fs, 1) ?? 0, hi = get(fs, 2) ?? 0, p = get(fs, 3); if (!p) return null;
  const n = p.length >> 1, o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = lo + (p[2 * i] | p[2 * i + 1] << 8) / 65535 * (hi - lo);
  return o;
}
// Batch normalisation is folded into the weights, so running the net is only convolutions.
function conv(b) {
  const fs = fields(b), w = layer(get(fs, 1)), bias = layer(get(fs, 2)), mean = layer(get(fs, 3)), sd = layer(get(fs, 4)), g = layer(get(fs, 5)), be = layer(get(fs, 6));
  const out = (mean || bias).length, per = w.length / out, k = new Float32Array(out);
  for (let o = 0; o < out; o++) {
    if (!mean) { k[o] = bias[o]; continue; }
    const s = (g ? g[o] : 1) / Math.sqrt(sd[o] + 1e-5); for (let j = 0; j < per; j++) w[o * per + j] *= s;
    k[o] = ((bias ? bias[o] : 0) - mean[o]) * s + (be ? be[o] : 0);
  }
  return { w, b: k, out };
}
export function parseNet(bytes) {
  const W = fields(get(fields(bytes), 10));
  return { input: conv(get(W, 1)), p1: conv(get(W, 11)), p2: conv(get(W, 3)),
    blocks: W.filter(f => f[0] === 2).map(([, r]) => { const f = fields(r), se = fields(get(f, 3)); return { a: conv(get(f, 1)), b: conv(get(f, 2)), w1: layer(get(se, 1)), b1: layer(get(se, 2)), w2: layer(get(se, 3)), b2: layer(get(se, 4)) }; }) };
}

// ---- running it ----
function conv3(x, inC, c) {                                                       // 3x3, padded 8x8 board
  const y = new Float32Array(c.out * 64), live = []; for (let i = 0; i < inC; i++) { for (let s = 0; s < 64; s++) if (x[i * 64 + s] !== 0) { live.push(i); break; } }
  for (let o = 0; o < c.out; o++) {
    const O = o * 64; y.fill(c.b[o], O, O + 64);
    for (const i of live) for (let k = 0, K = (o * inC + i) * 9; k < 9; k++) {
      const w = c.w[K + k], dr = (k / 3 | 0) - 1, dc = k % 3 - 1, r0 = dr < 0 ? 1 : 0, r1 = dr > 0 ? 7 : 8, c0 = dc < 0 ? 1 : 0, c1 = dc > 0 ? 7 : 8;
      for (let r = r0; r < r1; r++) for (let q = O + r * 8 + c0, e = O + r * 8 + c1, p = i * 64 + (r + dr) * 8 + c0 + dc; q < e; q++, p++) y[q] += w * x[p];
    }
  }
  return y;
}
const relu = x => { for (let i = 0; i < x.length; i++) if (x[i] < 0) x[i] = 0; return x; };
function fc(x, w, b) { const y = new Float32Array(b.length), n = x.length; for (let o = 0; o < y.length; o++) { let s = b[o]; for (let i = 0; i < n; i++) s += w[o * n + i] * x[i]; y[o] = s; } return y; }
export function run(net, planes) {
  let x = relu(conv3(planes, 112, net.input)); const C = net.input.out;
  for (const B of net.blocks) {
    const y = conv3(relu(conv3(x, C, B.a)), C, B.b), avg = new Float32Array(C);
    for (let c = 0; c < C; c++) { let s = 0; for (let i = 0; i < 64; i++) s += y[c * 64 + i]; avg[c] = s / 64; }
    const z = fc(relu(fc(avg, B.w1, B.b1)), B.w2, B.b2);
    for (let c = 0; c < C; c++) { const g = 1 / (1 + Math.exp(-z[c])), b = z[C + c]; for (let i = c * 64; i < c * 64 + 64; i++) y[i] = Math.max(0, y[i] * g + b + x[i]); }
    x = y;
  }
  return conv3(relu(conv3(x, C, net.p1)), C, net.p2);
}

// ---- the position, as the network wants it: last eight boards seen from the side to move ----
export function encode(moves) {                                                   // moves: uci list from the starting position
  const c = new Chess(), boards = [c.board()], keys = [], key = () => c.fen().split(' ').slice(0, 4).join(' '), reps = [0]; keys.push(key());
  for (const u of moves) { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); const k = key(); reps.push(keys.includes(k) ? 1 : 0); keys.push(k); boards.push(c.board()); }
  const me = c.turn(), x = new Float32Array(112 * 64), at = (r, f) => (me === 'w' ? 7 - r : r) * 8 + f, all = p => x.fill(1, p * 64, p * 64 + 64);
  for (let h = 0; h < 8 && h < boards.length; h++) {
    const b = boards[boards.length - 1 - h];
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const p = b[r][f]; if (p) x[(h * 13 + (p.color === me ? 0 : 6) + 'pnbrqk'.indexOf(p.type)) * 64 + at(r, f)] = 1; }
    if (reps[boards.length - 1 - h]) all(h * 13 + 12);
  }
  const [, , cr, , half] = c.fen().split(' '), [K, Q, k, q] = me === 'w' ? 'KQkq' : 'kqKQ';
  if (cr.includes(Q)) all(104); if (cr.includes(K)) all(105); if (cr.includes(q)) all(106); if (cr.includes(k)) all(107);
  if (me === 'b') all(108); x.fill(+half, 109 * 64, 110 * 64); all(111);
  return { x, c, me };
}
const DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], KN = [[2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2], [1, -2], [2, -1]];
function slot(u, me) {                                                            // which output belongs to this move
  const R = s => me === 'w' ? +s - 1 : 8 - +s, f = u.charCodeAt(0) - 97, r = R(u[1]), df = u.charCodeAt(2) - 97 - f, dr = R(u[3]) - r, n = Math.max(Math.abs(df), Math.abs(dr));
  const k = KN.findIndex(d => d[0] === dr && d[1] === df); if (k >= 0) return (56 + k) * 64 + r * 8 + f;
  return (DIR.findIndex(d => d[0] === Math.sign(dr) && d[1] === Math.sign(df)) * 7 + n - 1) * 64 + r * 8 + f;
}
// [{ uci, san, p }] most likely first.
export function guess(net, moves) {
  const { x, c, me } = encode(moves), y = run(net, x), legal = c.moves({ verbose: true }).filter(m => !m.promotion || m.promotion === 'q');
  const goes = m => m.flags.includes('k') ? 'h' + m.to[1] : m.flags.includes('q') ? 'a' + m.to[1] : m.to;   // the network writes castling as the king going to its rook's square
  const s = legal.map(m => y[slot(m.from + goes(m), me)]), top = Math.max(...s), e = s.map(v => Math.exp(v - top)), sum = e.reduce((a, b) => a + b, 0);
  return legal.map((m, i) => ({ uci: m.from + m.to + (m.promotion || ''), san: m.san, p: e[i] / sum })).sort((a, b) => b.p - a.p);
}

const nets = {};
export const loadNet = n => nets[n] ||= fetch(new URL(`../data/human-${n}.bin`, import.meta.url)).then(r => { if (!r.ok) throw new Error('net'); return r.arrayBuffer(); }).then(b => parseNet(new Uint8Array(b))).catch(e => { delete nets[n]; throw e; });
