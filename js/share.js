// Two things that leave the device, and only when the player sends them: progress for another device, and an opinion about the app.
// Everything here is plain data, no screen: easy to test.

// ---------- progress as a short text ----------
// Games are not in it: the other device gets those from Chess.com by itself. What you learned is.
export const KEEP = ['log', 'openings', 'ends', 'practice', 'won', 'focus', 'asks', 'today', 'weekSeen'];
const b64 = { to: a => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, from: t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) };
const pipe = async (a, s) => new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(s)).arrayBuffer());
export async function pack(x) {
  const raw = new TextEncoder().encode(JSON.stringify(x)); if (!globalThis.CompressionStream) return `PC0-${b64.to(raw)}.`;
  return `PC1-${b64.to(await pipe(raw, new CompressionStream('deflate-raw')))}.`;      // the full stop shows that nothing is missing
}
export async function unpack(text) {
  if (!/PC[01]-/.test(text)) throw new Error('This is not a progress code from this app.');
  const m = String(text).replace(/\s+/g, '').match(/PC([01])-([\w-]+)\./);
  try { const a = b64.from(m[2]), x = JSON.parse(new TextDecoder().decode(m[1] === '1' ? await pipe(a, new DecompressionStream('deflate-raw')) : a)); if (x?.app !== 'pattern-coach' || !x.user || !Array.isArray(x.items)) throw 0; return x; }
  catch { throw new Error('This code is not complete. Copy all of it, then try again.'); }
}
const union = (a, b, f) => { const o = { ...a }; for (const k of Object.keys(b || {})) o[k] = k in o ? f(o[k], b[k]) : b[k]; return o; }, big = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.max(a, b) : a ?? b, both = (a, b) => union(a, b, big);
// Puts two devices together. Nothing is lost, and doing it twice changes nothing.
export function merge(mine, theirs) {
  const byId = new Map(mine.items.map(x => [x.id, x])); let answers = 0;
  for (const x of theirs.items) { const o = byId.get(x.id); if (!o || (x.last || 0) > (o.last || 0)) { byId.set(x.id, x); answers++; } }
  const a = mine.kv, b = theirs.kv || {}, kv = { ...a };
  kv.log = union(a.log || {}, b.log, both); kv.openings = union(a.openings || {}, b.openings, both); kv.ends = both(a.ends || {}, b.ends); kv.won = both(a.won || {}, b.won);
  kv.practice = union(a.practice || {}, b.practice, (x, y) => ({ ...both(x, y), seen: { ...(x.n >= y.n ? y.seen : x.seen), ...(x.n >= y.n ? x.seen : y.seen) } }));
  if ((b.asks?.length || 0) > (a.asks?.length || 0)) kv.asks = b.asks; if ((b.weekSeen || 0) > (a.weekSeen || 0)) kv.weekSeen = b.weekSeen;
  if (b.today && (!a.today || a.today.day === b.today.day)) kv.today = both(a.today || {}, b.today);
  // The mistake in training: the newer choice counts; the older start date if it is the same one, because the training began there.
  const f = a.focus?.focus, g = b.focus?.focus;
  if (g && (!f || (f.pattern === g.pattern ? g.since < f.since : g.since > f.since))) kv.focus = b.focus;
  if (kv.focus) { const c = [...(a.focus?.cleared || []), ...(b.focus?.cleared || [])], seen = new Set(); kv.focus = { ...kv.focus, cleared: c.sort((x, y) => y.at - x.at).filter(x => !seen.has(x.pattern) && seen.add(x.pattern) && x.pattern !== kv.focus.focus?.pattern) }; }
  const level = theirs.items.length > mine.items.length ? theirs.level : null, n = o => Object.keys(o || {}).length;
  return { items: [...byId.values()], kv, level, news: { answers, openings: n(kv.openings) - n(a.openings), ends: n(kv.ends) - n(a.ends), days: n(kv.log) - n(a.log) } };
}

// ---------- an opinion ----------
// With a Google Form the message goes straight to the maker of the app: { url: '.../formResponse', text: 'entry.123' }.
// Without one, the player sends the text in any messenger.
export const FORM = null;
export const ASK = [['useful', 'Does the app help you?', ['Yes', 'A little', 'No']], ['miss', 'If the app were gone tomorrow, would you miss it?', ['Yes', 'A little', 'No']]];
// Exactly what is sent. The player sees this text before it leaves the device.
export const letter = ({ answers = {}, text = '', facts }) => ['Pattern Coach feedback', ...ASK.filter(([k]) => answers[k]).map(([k, q]) => `${q} ${answers[k]}`), text.trim() && `"${text.trim()}"`, facts && `(${facts})`].filter(Boolean).join('\n');
export const facts = ({ log = {}, rating, version, phone }) => { const d = Object.values(log), sum = k => d.reduce((n, x) => n + (x[k] || 0), 0); return [rating && `rating about ${Math.round(rating / 50) * 50}`, `used on ${d.length} day${d.length === 1 ? '' : 's'}`, `${sum('train')} questions, ${sum('right')} right`, `${sum('game')} bot games`, phone ? 'phone' : 'computer', `version ${version}`].filter(Boolean).join(', '); };
export async function post(text, form = FORM) { if (!form) return false; await fetch(form.url, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ [form.text]: text }) }); return true; }
