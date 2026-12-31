import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Engine } from '../js/engine.js';
export function nodeEngine() {
  const p = spawn(process.execPath, [process.env.SF], { stdio: ['pipe', 'pipe', 'pipe'] });
  const port = { post: l => p.stdin.write(l + '\n') };
  createInterface({ input: p.stdout }).on('line', l => port.onLine(l));
  let err = ''; p.stderr.on('data', d => { err = (err + d).slice(-600); }); p.stdin.on('error', () => {});
  p.on('exit', (code, sig) => port.onFail?.(new Error(`engine stopped: code ${code}, signal ${sig} ${err}`)));
  const e = new Engine(port); e.close = () => p.kill(); return e;
}
