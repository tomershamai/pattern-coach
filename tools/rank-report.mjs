// Research script, kept as a record: the paths point to the machine where the games were stored.
import fs from 'fs';const R='../';const I=await import(R+'js/ideas.js');const Q=await import(R+'js/quiet.js');const C=await import(R+'js/core.js');const {Chess}=await import(R+'vendor/chess.js');const D='/home/claude/ext/';
const rd=d=>[0,1].flatMap(p=>fs.readFileSync(D+d+`/done${p}.jsonl`,'utf8').trim().split('\n').map(l=>JSON.parse(l))).filter(g=>g.analysis);const A=rd('players');
const lib=['puzzles','puzzles-2'].flatMap(f=>JSON.parse(fs.readFileSync(R+`data/${f}.json`)));const M=['missed_capture','missed_tactic','missed_mate','wrong_capture'];const pc=(a,b)=>(100*a/b).toFixed(0)+'%';
const row=(n,f)=>console.log(n.padEnd(34),[0,1,2,3,4,5].map(i=>String(f(A.filter(g=>g.band===i).flatMap(g=>g.analysis.events),i)).padStart(7)).join(''));const L=new Map(),les=e=>{if(!L.has(e))L.set(e,I.lesson(e));return L.get(e)};
console.log('1500 games of 30 players, new version');row('no pattern name',e=>pc(e.filter(x=>x.pattern==='drift').length,e.length));row('only a general reason',e=>{const x=e.filter(e=>!M.includes(e.pattern));return pc(x.filter(e=>les(e).soft).length,x.length)});row('better move not explained',e=>pc(e.filter(e=>!les(e).good).length,e.length));row('no reason at all',e=>e.filter(e=>!les(e).bad&&!les(e).good).length);
const mid=[750,1050,1350,1650,1950,2250];row('library questions within 200',(e,i)=>lib.filter(q=>!q.calm&&Math.abs((q.rating||800)-mid[i])<200).length);
const bad=A.flatMap(g=>g.analysis.events).filter(e=>/undefined|NaN|null/.test([les(e).bad||'',les(e).good||'',C.explain(e)].join()));console.log('broken texts',bad.length);
const long=A.flatMap(g=>g.analysis.events).filter(e=>(les(e).bad||'').length>300).length;console.log('very long texts',long);
