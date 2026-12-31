// Research script, kept as a record: the paths point to the machine where the games were stored.
import fs from 'fs';const R='../';const {nodeEngine}=await import(R+'tools/node-engine.mjs');const {analyseGame}=await import(R+'js/analyse.js');
const p=+process.argv[2],G=JSON.parse(fs.readFileSync('/home/claude/ext/lichess/sample.json'));const out=`/home/claude/ext/lichess/done${p}.jsonl`;const have=new Set(fs.existsSync(out)?fs.readFileSync(out,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l).id):[]);
const E=await nodeEngine();for(const [i,g] of G.entries()){if(i%2!==p||have.has(g.id))continue;try{const {skills,...a}=await analyseGame(g,E);fs.appendFileSync(out,JSON.stringify({...g,analysis:a,skills})+'\n')}catch(e){fs.appendFileSync(out,JSON.stringify({id:g.id,band:g.band,crash:e.message})+'\n')}}
console.log('finished',p);process.exit()
