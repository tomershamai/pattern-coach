// How often each mistake happens at each level, from analysed Lichess games. Writes js/levels.js.
// node tools/level-norms.mjs players.jsonl,... random.jsonl,... [probe.json,...]
import fs from 'node:fs';
import { PATTERNS } from '../js/core.js';
import { nameQuiet } from '../js/quiet.js';
const [,, a, b, c] = process.argv, L = s => s.split(',').flatMap(f => fs.readFileSync(f, 'utf8').trim().split('\n').map(x => JSON.parse(x))).filter(g => g.analysis);
const named = new Map((c || '').split(',').filter(Boolean).flatMap(f => JSON.parse(fs.readFileSync(f))).filter(x => x.id).map(e => [e.id, nameQuiet(e, e.probe.pass)?.pattern || 'drift']));
const many = L(a), one = L(b); for (const g of one) for (const e of g.analysis.events) if (e.pattern === 'drift' && named.has(e.id)) e.pattern = named.get(e.id);
const has = (g, p) => g.analysis.events.some(e => e.pattern === p), out = {}, MID = [750, 1050, 1350, 1650, 1950, 2250];
for (const p of Object.keys(PATTERNS)) {
  if (PATTERNS[p].noFocus) continue;
  const raw = MID.map((_, i) => { const l = [...many, ...one].filter(g => g.band === i); return l.filter(g => has(g, p)).length / l.length; });
  const mu = raw.map((x, i) => { const w = [raw[i - 1], x, raw[i + 1]].map((v, k) => v === undefined ? null : [v, k === 1 ? 2 : 1]).filter(Boolean); return w.reduce((s, [v, k]) => s + v * k, 0) / w.reduce((s, [, k]) => s + k, 0); });
  // How much people of one level really differ: the spread between players, minus what luck alone would give.
  const who = {}; for (const g of many) (who[g.who] ||= [g.band, 0, 0], who[g.who][1] += has(g, p), who[g.who][2]++);
  const v = Object.values(who).map(([i, k, n]) => [(k / n - mu[i]) ** 2 - mu[i] * (1 - mu[i]) / n, mu[i]]), cv2 = v.reduce((s, x) => s + x[0], 0) / v.reduce((s, x) => s + x[1] ** 2, 0);
  out[p] = [...mu.map(x => +x.toFixed(3)), +Math.min(20, 1 / Math.max(.05, cv2)).toFixed(1)];
}
fs.writeFileSync(new URL('../js/levels.js', import.meta.url), `// Made by tools/level-norms.mjs from ${many.length + one.length} rated Lichess games (November 2026, CC0).
// The share of games with each mistake, for players rated ${MID.join(', ')}. The last number: how alike people of one level are (higher = more alike).
export const MID = ${JSON.stringify(MID)};
export const NORMS = {
${Object.entries(out).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}
};
// What is normal for this rating (Lichess scale).
export function norm(pattern, rating) {
  const l = NORMS[pattern]; if (!l) return null; const r = Math.max(MID[0], Math.min(MID.at(-1), rating)), i = Math.min(MID.length - 2, MID.findLastIndex(m => m <= r)), t = (r - MID[i]) / (MID[i + 1] - MID[i]);
  return { mu: l[i] + (l[i + 1] - l[i]) * t, a: l.at(-1) };
}
`);
console.log(fs.readFileSync(new URL('../js/levels.js', import.meta.url), 'utf8'));
