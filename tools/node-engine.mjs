import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Engine } from '../js/engine.js';
export function nodeEngine() {
  const p = spawn(process.execPath, [process.env.SF], { stdio: ['pipe', 'pipe', 'ignore'] });
  const port = { post: l => p.stdin.write(l + '\n') };
  createInterface({ input: p.stdout }).on('line', l => port.onLine(l));
  const e = new Engine(port); e.close = () => p.kill(); return e;
}
