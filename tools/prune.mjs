// Drops library puzzles that fail the audit: verdicts that a deep search does not confirm, and "not safe" moves
// the coach cannot explain. node tools/prune.mjs <drop.json>  (a list of puzzle ids that failed)
import fs from 'node:fs'; import { lesson } from '../js/ideas.js';
const F = new URL('../data/puzzles.json', import.meta.url), L = JSON.parse(fs.readFileSync(F)), drop = new Set(JSON.parse(fs.readFileSync(process.argv[2]))); let v = 0, x = 0;
const keep = L.filter(q => { if (drop.has(q.id)) { v++; return false; } if (q.kind === 'safe' && !q.calm && !lesson(q).bad) { x++; return false; } return true; });
fs.writeFileSync(F, JSON.stringify(keep)); console.log({ before: L.length, verdict: v, unexplained: x, after: keep.length });
