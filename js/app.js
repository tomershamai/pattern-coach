import { Chess } from '../vendor/chess.js';
import { Chessground } from '../vendor/chessground.js';
import { PATTERNS, NAME, explain, play, sanLine, resort, RULES_VERSION, uciOf, winPct, threatened, seeSquare, flipTurn } from './core.js';
import { lesson, lessonLine, lessonThreat } from './ideas.js';
import { browserEngine } from './engine.js';
import { analyseGame } from './analyse.js';
import { advance, chooseFocus, rebase, progress, queue, ranking, speedInsight, analysed, RULES } from './focus.js';
import { fetchGames, parsePgnFile } from './importer.js';
import { Store } from './store.js';
import { loadLibrary, buildSession, grade, fetchLichess, trainable } from './puzzles.js';

const $ = s => document.querySelector(s), main = $('#main'), nav = $('#nav');
const S = { store: null, user: '', games: [], items: [], library: [], focus: {}, set: {}, news: [], job: null, error: '', view: 'home' };
const DEFAULTS = { classes: ['rapid', 'blitz', 'daily'], target: 30, level: 700 };

// ---------- small helpers ----------
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'class') el.className = v; else if (k === 'style') el.style.cssText = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false)); return el;
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const date = t => t ? new Date(t * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No date';
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3500); }
const show = (...kids) => { main.classList.remove('solo'); main.replaceChildren(...kids.flat(9).filter(Boolean)); };
const remember = u => { try { u ? localStorage.setItem('pattern-coach-user', u) : localStorage.removeItem('pattern-coach-user'); } catch {} };
const recall = () => { try { return localStorage.getItem('pattern-coach-user'); } catch { return null; } };

let _engine; const engine = () => (_engine && !_engine.dead ? _engine : (_engine = browserEngine()));

// ---------- board ----------
function board(fen, { color = 'w', onMove, onTap, last, arrows = [], hit = [], label, live = false } = {}) {
  const box = h('div', { class: 'board' + (onMove || onTap ? ' play' : ''), role: 'img', 'aria-label': label || 'Chess position' }), inner = h('div'); box.append(inner);
  const api = { el: box };
  const conf = (f, o = {}) => {
    const ch = new Chess(f), turn = ch.turn() === 'w' ? 'white' : 'black', dests = new Map();
    if (o.onMove) for (const m of ch.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
    return { fen: f, orientation: color === 'w' ? 'white' : 'black', turnColor: turn, check: ch.inCheck(), lastMove: o.last, coordinates: true, viewOnly: !live, // fixed at creation: the board only listens for taps if it starts live
     
      animation: { enabled: !matchMedia('(prefers-reduced-motion: reduce)').matches, duration: 220 }, highlight: { lastMove: true, check: true, custom: new Map((o.hit || []).map(s => [s, 'hit'])) },
      movable: { free: false, color: o.onMove ? turn : undefined, dests, showDests: true, events: { after: (a, b) => { const m = ch.moves({ verbose: true }).find(x => x.from === a && x.to === b && (!x.promotion || x.promotion === 'q')); o.onMove(uciOf(m)); } } },
      premovable: { enabled: false }, draggable: { enabled: !!o.onMove, showGhost: true }, selectable: { enabled: true }, events: { select: s => o.onTap?.(s) },
      drawable: { enabled: false, visible: true, autoShapes: (o.arrows || []).filter(a => a[0]).map(([u, brush]) => ({ orig: u.slice(0, 2), dest: u.slice(2, 4), brush })) } };
  };
  requestAnimationFrame(() => { if (!box.isConnected) return; api.cg = Chessground(inner, conf(fen, { onMove, onTap, last, arrows, hit })); if (api.next) { api.cg.set(api.next); } });
  api.set = (f, o = {}) => { box.classList.toggle('play', !!(o.onMove || o.onTap)); const c = conf(f, o); if (api.cg) { api.cg.cancelMove(); api.cg.set(c); } else api.next = c; };
  return api;
}
const after = (fen, uci) => { const c = new Chess(fen); play(c, uci); return c.fen(); };
const sq2 = u => [u.slice(0, 2), u.slice(2, 4)];

// The why, and the lines to step through on the board.
function whyBox(l) {
  const part = (t, x) => x && [h('h3', {}, t), h('p', {}, x)];
  if (!l.bad && !l.good && l.moved) return h('div', { class: 'why' }, part('Why', 'There is no simple reason here. The difference only shows a few moves later, so step through both lines below.'), l.cue && h('div', { class: 'cue' }, h('h3', {}, 'Remember'), h('p', {}, l.cue[1])));
  return h('div', {}, h('div', { class: 'why' }, part(l.badTitle || 'Why it fails', l.bad), part(l.goodTitle || 'The idea', l.good)), l.cue && h('div', { class: 'cue' }, h('h3', {}, l.cue[0] === 'Habit' ? 'Remember' : `Spot it next time: ${l.cue[0].toLowerCase()}`), h('p', {}, l.cue[1])));
}
function player(b, lines) {
  lines = lines.filter(l => l.moves.length); if (!lines.length) return null;
  const box = h('div', { class: 'player' });
  const menu = () => box.replaceChildren(h('div', { class: 'row' }, lines.map(l => h('button', { onclick: () => run(l) }, l.label))));
  const run = l => {
    const fens = [l.fen], sans = [], c = new Chess(l.fen); for (const u of l.moves.slice(0, 7)) { try { sans.push(play(c, u).san); fens.push(c.fen()); } catch { break; } }
    let k = 1; const paint = () => {
      b.set(fens[k], { last: k ? sq2(l.moves[k - 1]) : undefined });
      if (b.el.getBoundingClientRect().top < 0) b.el.scrollIntoView({ block: 'start' });
      box.replaceChildren(h('div', { class: 'row' }, h('button', { disabled: k === 0, onclick: () => { k--; paint(); } }, 'Back'), h('button', { disabled: k === sans.length, onclick: () => { k++; paint(); } }, 'Forward'), lines.length > 1 && h('button', { onclick: () => { b.set(lines[0].fen); menu(); } }, 'Other line')),
        h('p', { class: 'cap num', 'aria-live': 'polite' }, k ? `${l.label}, move ${k} of ${sans.length}: ${sans[k - 1]}` : 'Starting position'));
    }; paint();
  };
  menu(); return box;
}
const learnFrom = ev => {                       // both lines start from the same position
  const l = lesson(ev), best = play(new Chess(ev.fen), ev.best.pv[0]).san, played = ev.uci && play(new Chess(ev.fen), ev.uci).san;
  return { ...l, moved: true, badTitle: played && `Why ${played} fails`, goodTitle: `Why ${best} works`,
    lines: [ev.reply?.pv.length && ev.uci && ev.reveal !== false && { label: `After ${played}`, fen: ev.fen, moves: [ev.uci, ...ev.reply.pv] }, { label: `After ${best}`, fen: ev.fen, moves: ev.best.pv }].filter(Boolean) };
};

// ---------- games: import and analysis ----------
const inScope = g => S.set.classes.includes(g.timeClass);
const scoped = () => S.games.filter(inScope);
function pending() {
  const s = scoped().sort((a, b) => b.endTime - a.endTime), since = S.focus.focus?.since ?? Infinity;
  return s.filter((g, i) => !g.analysis && !g.failed && (i < S.set.target || g.endTime > since));
}
async function sync(quiet) {
  if (S.job) return; S.error = ''; S.job = { kind: 'import', n: 0 }; refresh();
  try {
    const known = new Set(S.games.map(g => g.id)), newest = Math.max(0, ...S.games.map(g => g.endTime));
    const got = await fetchGames(S.user, { want: S.set.target, classes: S.set.classes, newest, known, onProgress: n => { S.job.n = n; refresh(); } });
    await S.store.putMany('games', got); S.games.push(...got); await S.store.set('synced', Date.now());
    if (!got.length && !quiet) toast(S.games.length ? 'No new games since last time.' : 'No games of these types found.');
  } catch (e) { S.error = e.message; }
  S.job = null; refresh(); await analysePending();
}
async function analysePending() {
  if (S.job || !pending().length) { await settle(); return; }
  let lock; const grab = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
  await grab(); const vis = () => document.visibilityState === 'visible' && grab(); document.addEventListener('visibilitychange', vis);
  const total = pending().length; let done = 0; const store = S.store;
  S.job = { kind: 'analyse', done, total, stop: false }; refresh();
  try {
    let g; while ((g = pending()[0]) && !S.job.stop) {
      try {
        const a = await analyseGame(g, engine(), { cancelled: () => S.job.stop, onProgress: p => { S.job.part = p; paintBar(); } });
        if (!a) break; g.analysis = a;
      } catch (e) { if (_engine?.dead) throw e; g.failed = true; }
      await store.put('games', g); done++; Object.assign(S.job, { done, part: 0, total: Math.max(total, done + pending().length) }); refresh();
    }
  } catch (e) { S.error = 'The chess engine stopped working. Reload the page to continue; finished games are saved.'; console.error(e); }
  document.removeEventListener('visibilitychange', vis); lock?.release?.().catch(() => {});
  const stopped = S.job.stop; S.job = null; if (!stopped) await settle(); refresh();
}
async function settle() {
  const r = advance(S.focus, scoped()); S.focus = r.state;
  if (r.news.some(n => n.type !== 'focus')) { S.news = r.news; await S.store.set('news', r.news); }
  await S.store.set('focus', S.focus);
}

// ---------- navigation ----------
const VIEWS = { home: ['Focus', home], train: ['Train', trainHome], games: ['Games', gamesView], settings: ['Settings', settings] };
function go(view, ...args) { S.view = view; drawNav(); VIEWS[view][1](...args); scrollTo(0, 0); main.focus({ preventScroll: true }); }
function drawNav() { nav.hidden = false; nav.replaceChildren(...Object.entries(VIEWS).map(([k, [t]]) => h('button', { 'aria-current': S.view === k ? 'page' : null, onclick: () => go(k) }, t))); }
function refresh() { if (S.view === 'home' && S.store) home(); else if (S.view === 'settings' && S.store && !S.job) settings(); else paintBar(); }
function paintBar() { const b = $('#jobbar'); if (b && S.job?.kind === 'analyse') b.style.width = (100 * (S.job.done + (S.job.part || 0)) / S.job.total) + '%'; }

function statusLine() {
  const j = S.job;
  if (j?.kind === 'import') return h('p', { class: 'quiet' }, `Getting your games from Chess.com… ${j.n ? j.n + ' so far' : ''}`);
  if (j) return h('div', {}, h('div', { class: 'status', style: 'margin-bottom:0' }, h('span', { class: 'quiet num' }, `Checking game ${Math.min(j.done + 1, j.total)} of ${j.total}. Keep this page open.`), h('button', { class: 'link', onclick: () => { j.stop = true; toast('Stopping. Finished games are saved.'); } }, 'Stop')), h('div', { class: 'bar' }, h('b', { id: 'jobbar', style: `width:${100 * (j.done + (j.part || 0)) / j.total}%` })));
  const n = pending().length;
  return h('div', { class: 'status' }, h('span', { class: 'quiet num' }, n ? `${plural(n, 'game')} waiting to be checked` : `${plural(analysed(scoped()).length, 'game')} checked`), h('button', { onclick: () => n ? analysePending() : sync() }, n ? 'Continue checking' : 'Get new games'));
}

// ---------- first run ----------
function welcome(msg) {
  nav.hidden = true; const inp = h('input', { type: 'text', id: 'u', autocapitalize: 'none', autocomplete: 'username', spellcheck: 'false', required: true });
  show(h('h1', {}, 'Find the mistake that keeps costing you games'), h('p', { class: 'quiet' }, 'Your recent Chess.com games are checked on this device. You then train your costliest mistake until it fades, and move to the next one.'),
    msg && h('div', { class: 'err' }, msg),
    h('form', { onsubmit: async e => { e.preventDefault(); const u = inp.value.trim(); if (!/^[\w-]{2,40}$/.test(u)) return toast('Enter your Chess.com username: letters, numbers, - or _.'); await openUser(u); go('home'); sync(); } },
      h('label', { for: 'u' }, 'Chess.com username'), inp, h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'Only public games are used. No password needed.'), h('button', { class: 'main wide' }, 'Check my games')));
  main.classList.add('solo');
}
async function openUser(u) {
  S.store = await Store.open(u); S.user = u; remember(u);
  [S.games, S.items] = await Promise.all([S.store.all('games'), S.store.all('items')]);
  S.set = { ...DEFAULTS, ...(await S.store.get('settings')) }; S.focus = (await S.store.get('focus')) || {}; S.news = (await S.store.get('news')) || []; S.error = '';
  if ((await S.store.get('rules')) !== RULES_VERSION) {       // sorting rules improved: re-sort saved games, no engine needed
    const done = S.games.filter(g => g.analysis);
    for (const g of done) g.analysis.events = g.analysis.events.map(resort);
    if (done.length) { await S.store.putMany('games', done); const r = advance(rebase(S.focus, scoped()), scoped()); S.focus = r.state; await S.store.set('focus', S.focus); S.news = [{ type: 'resorted' }, ...r.news]; await S.store.set('news', S.news); }
    await S.store.set('rules', RULES_VERSION);
  }
}

// ---------- focus screen ----------
function newsBox() {
  if (!S.news.length) return null; const by = t => S.news.filter(n => n.type === t && n.pattern).map(n => PATTERNS[n.pattern].title);
  const lines = [S.news.some(n => n.type === 'resorted') && 'Your mistakes were sorted again with more precise categories. No need to re-check your games.', by('cleared').length && `Under control: ${by('cleared').join(', ')}. It dropped clearly in your real games.`, by('returned').length && `Back on the list: ${by('returned').join(', ')}. It has crept back into your games.`, by('focus').length && `Your focus is now: ${by('focus')[0]}.`].filter(Boolean);
  return h('div', { class: 'news' }, lines.map(l => h('p', {}, l)), h('button', { class: 'link', onclick: () => { S.news = []; S.store.set('news', []); home(); } }, 'Got it'));
}
function example(pattern) { for (const g of analysed(scoped()).reverse()) { const e = g.analysis.events.filter(e => e.pattern === pattern).sort((a, b) => b.loss - a.loss)[0]; if (e) return { g, e }; } }
function patternList(rows) {
  const max = Math.max(...rows.map(r => r.costPerGame), 1);
  return h('ul', { class: 'list' }, rows.map(r => h('li', {}, h('button', { class: 'item', onclick: () => patternView(r.pattern) }, h('strong', {}, PATTERNS[r.pattern].title), h('span', { class: 'r num' }, `in ${r.inGames} of ${r.games} games`), h('div', { class: 'cost', style: `width:${100 * r.costPerGame / max}%` })))));
}
function home() {
  S.view = 'home'; const games = scoped(), a = analysed(games), f = S.focus.focus;
  const top = [statusLine(), S.error && h('div', { class: 'err' }, S.error), newsBox()];
  if (!f) {
    const rows = ranking(games), need = RULES.minGames - a.length;
    return show(top, h('h1', {}, a.length ? 'Finding your pattern' : 'No games checked yet'),
      h('p', { class: 'quiet' }, !a.length ? (S.job ? 'The first results appear after a few games.' : 'Get your games from Chess.com, or upload a PGN file in Settings.') : need > 0 ? `This is the picture so far. Your focus is chosen after ${RULES.minGames} games.` : S.job ? 'This is the picture so far. Your focus is chosen when all games are checked.' : 'No single mistake stands out right now. That is good news: keep playing and check again.'),
      rows.length ? [h('h2', {}, 'What costs you most so far'), patternList(rows)] : null);
  }
  const P = PATTERNS[f.pattern], pr = progress(f, games), since = a.filter(g => g.endTime > f.since), ex = example(f.pattern);
  const cells = Array.from({ length: Math.max(pr.need, Math.min(40, since.length)) }, (_, i) => { const g = since.slice(-40)[i]; if (!g) return h('i'); const bad = g.analysis.events.some(e => e.pattern === f.pattern); return h('i', { class: bad ? 'bad' : 'ok' }, bad ? '?' : ''); });
  const was = f.baseline, say = !pr.games ? `Before: in ${was.inGames} of ${was.games} games. Play some games, then get them here to see if it changes.`
    : `Before: in ${was.inGames} of ${was.games} games. Now: in ${pr.now.inGames} of ${plural(pr.games, 'new game')}.` + (pr.enough ? ' Not a clear enough drop yet to move on.' : ` ${pr.need - pr.games} more before it can be cleared.`);
  const next = queue(games, S.focus), sp = speedInsight(games);
  const b = ex && board(ex.e.fen, { color: ex.g.color, arrows: [[ex.e.uci, 'red'], [ex.e.best.pv[0], 'green']], label: 'Example from your own game' });
  show(top, h('div', { class: 'split' },
    h('div', {}, h('p', { class: 'quiet', style: 'margin:0' }, 'What to work on now'), h('h1', {}, P.title), h('p', { class: 'habit' }, P.habit), h('button', { class: 'main wide', style: 'margin-bottom:22px', onclick: () => { S.view = 'train'; drawNav(); startSession(f.pattern); } }, 'Train this'), b && [b.el, h('p', { class: 'small', style: 'margin-top:10px' }, `Against ${ex.g.opponent}: ${explain(ex.e)}`), h('button', { class: 'link', onclick: () => patternView(f.pattern) }, 'See every time it happened')]),
    h('div', { class: 'under' },
      h('h2', {}, 'In your real games since'), h('div', { class: 'rank', role: 'img', 'aria-label': say }, cells), h('p', { class: 'small quiet num' }, say),
      next.length ? [h('h2', {}, 'Next in line'), patternList(next.slice(0, 4))] : null, insights(sp),
      S.focus.cleared?.length ? [h('h2', {}, 'Under control'), h('p', {}, S.focus.cleared.map(c => PATTERNS[c.pattern].title).join(', '))] : null)));
}
function insights(s) {
  const out = [];
  if (s.badFast >= 5 && s.fastRate > s.slowRate * 1.3) out.push(`You go wrong on ${Math.round(s.fastRate * 100)}% of moves played in under 3 seconds, against ${Math.round(s.slowRate * 100)}% of slower ones.`);
  if (s.low >= 5 && s.low / s.events > .2) out.push(`${Math.round(100 * s.low / s.events)}% of your costly moves come when you are almost out of time.`);
  if (s.threw >= 3) out.push(`${plural(s.threw, 'time')} recently, one move threw away a winning position.`);
  return out.length ? [h('h2', {}, 'How it happens'), out.map(t => h('p', {}, t))] : null;
}
function patternView(p) {
  S.view = 'pattern'; drawNav();
  const games = analysed(scoped()).slice(-RULES.window), P = PATTERNS[p], ev = games.flatMap(g => g.analysis.events.filter(e => e.pattern === p).map(e => ({ g, e }))).reverse();
  show(h('button', { class: 'link', onclick: () => go('home') }, 'Back'), h('div', { class: 'narrow' }, h('h1', {}, P.title), h('p', { class: 'habit' }, P.habit),
    !P.noFocus && h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => { S.view = 'train'; drawNav(); startSession(p); } }, 'Train this'), S.focus.focus && S.focus.focus.pattern !== p && h('button', { onclick: async () => { S.focus = chooseFocus(S.focus, p, scoped()); await S.store.set('focus', S.focus); toast('Focus changed.'); go('home'); } }, 'Make this my focus')),
    h('h2', {}, `In your last ${games.length} games`), ev.length ? h('ul', { class: 'list' }, ev.map(({ g, e }) => h('li', {}, h('button', { class: 'item', onclick: () => { S.view = 'games'; drawNav(); gameView(g, g.analysis.events.indexOf(e)); } }, h('strong', {}, explain(e)), h('span', { class: 'r' }, date(g.endTime)))))) : h('p', {}, 'It has not come up.')));
  scrollTo(0, 0);
}

// ---------- games ----------
function gamesView() {
  const gs = scoped().sort((a, b) => b.endTime - a.endTime).filter(g => g.analysis);
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Your games'), !gs.length ? h('p', { class: 'quiet' }, 'Checked games appear here. Start from the Focus tab.') : h('ul', { class: 'list' }, gs.map(g => { const n = g.analysis.events.length; return h('li', {}, h('button', { class: 'item', onclick: () => gameView(g) }, h('strong', {}, `${g.opponent}${g.oppRating ? ` (${g.oppRating})` : ''}`), h('span', { class: 'r ' + (g.result === 'win' ? 'win' : '') }, { win: 'Won', loss: 'Lost', draw: 'Draw' }[g.result]), h('span', {}, `${date(g.endTime)}, ${g.timeClass}`), h('span', { class: 'r' }, n ? plural(n, 'costly move') : 'No costly moves'))); })),
    gs.length && !S.job ? h('p', { style: 'margin-top:18px' }, h('button', { onclick: async () => { S.set.target += 30; await S.store.set('settings', S.set); go('home'); await sync(); } }, 'Check 30 older games')) : null));
}
function gameView(g, i = 0) {
  const ev = g.analysis.events; const back = h('button', { class: 'link', onclick: gamesView }, 'All games');
  const title = h('h1', {}, `Against ${g.opponent}`);
  if (!ev.length) return show(back, title, h('p', {}, 'No costly moves in this game. Well played.'));
  const text = h('div', { class: 'under' }), b = board(ev[i].fen, { color: g.color }); let k = i;
  const paint = () => {
    const e = ev[k], l = learnFrom(e), san = play(new Chess(e.fen), e.uci).san, n = Math.floor(e.ply / 2) + 1;
    const start = () => b.set(e.fen, { arrows: [[e.uci, 'red'], [e.best.pv[0], 'green']] }); start();
    text.replaceChildren(player(b, l.lines) || '', h('p', { class: 'quiet num', style: 'margin:0' }, `Costly move ${k + 1} of ${ev.length}`), h('p', { class: 'ask' }, `Move ${n}: ${san}`, h('span', { class: 'mark' }, e.loss >= 20 ? '??' : '?')), h('p', {}, explain(e)),
      h('p', { class: 'small quiet num' }, `Winning chances: ${Math.round(winPct(e.best.score))}% before, ${Math.round(100 - winPct(e.reply.score))}% after.` + (e.fast ? ` Played in ${Math.round(e.spent)} seconds.` : e.low ? ' You were almost out of time.' : '')),
      h('p', { class: 'small' }, 'Pattern: ', h('button', { class: 'link', onclick: () => patternView(e.pattern) }, PATTERNS[e.pattern].title)),
      whyBox(l),
      h('div', { class: 'row' }, h('button', { disabled: k === 0, onclick: () => { k--; paint(); } }, 'Previous'), h('button', { class: 'main', disabled: k === ev.length - 1, onclick: () => { k++; paint(); } }, 'Next costly move')));
  };
  show(back, title, h('div', { class: 'split' }, b.el, text)); paint(); scrollTo(0, 0);
}

// ---------- training ----------
function trainHome() {
  const f = S.focus.focus?.pattern, r = ranking(scoped()), n = p => r.find(x => x.pattern === p)?.inGames || 0;
  const rest = trainable.filter(p => p !== f).sort((a, b) => n(b) - n(a));
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Train'), f ? [h('p', {}, `Ten questions on your focus: ${PATTERNS[f].title.toLowerCase()}. Your own games come first.`), h('button', { class: 'main wide', onclick: () => startSession(f) }, 'Start')] : h('p', { class: 'quiet' }, 'Your focus is chosen once enough games are checked. Until then, pick anything below.'),
    h('h2', {}, 'Or pick something else'), h('ul', { class: 'list' }, rest.map(p => h('li', {}, h('button', { class: 'item', onclick: () => startSession(p) }, h('strong', {}, PATTERNS[p].title), h('span', { class: 'r' }, n(p) ? `in ${n(p)} of your games` : '')))))));
}
async function startSession(pattern) {
  show(h('p', { class: 'quiet' }, 'Setting up your questions…'));
  try { if (!S.library.length) S.library = await loadLibrary(); } catch { return show(h('div', { class: 'err' }, "The puzzle file didn't load. Check your connection and try again."), h('button', { onclick: () => startSession(pattern) }, 'Try again')); }
  const extra = await fetchLichess(pattern, S.set.level); if (S.view !== 'train') return;
  const qs = buildSession(pattern, { games: scoped(), items: S.items, library: S.library, extra, level: S.set.level });
  if (!qs.length) return show(h('h1', {}, PATTERNS[pattern].title), h('p', {}, 'Nothing left to train here today. Come back tomorrow, or pick another pattern.'), h('button', { onclick: () => go('train') }, 'Pick another'));
  const res = []; engine(); const step = i => i < qs.length ? question(qs[i], i, qs.length, res, pattern, () => step(i + 1)) : done(pattern, res); step(0);
}
function done(pattern, res) {
  const ok = res.filter(Boolean).length;
  show(h('div', { class: 'narrow' }, h('h1', {}, `${ok} of ${res.length} right`), h('p', { class: 'habit' }, PATTERNS[pattern].habit), h('p', {}, ok < res.length ? 'The ones you missed come back tomorrow.' : 'The next set will be a little harder.'), h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => startSession(pattern) }, 'Ten more'), h('button', { onclick: () => go('home') }, 'Back to focus'))));
}
function question(q, i, n, res, pattern, next) {
  const color = new Chess(q.fen).turn(), side = color === 'w' ? 'White' : 'Black', out = h('div', { class: 'under', 'aria-live': 'polite' });
  const b = board(q.fen, { color, last: q.last, live: true }); const dots = h('div', { class: 'dots', role: 'img', 'aria-label': `Question ${i + 1} of ${n}` });
  const drawDots = () => dots.replaceChildren(...Array.from({ length: n }, (_, k) => h('i', { class: k < res.length ? (res[k] ? 'y' : 'n') : k === i ? 'now' : '' }))); drawDots();
  const from = q.source === 'yours' ? `From your game against ${q.game.opponent}, ${date(q.game.endTime)}.` : `You play ${side}.`;
  show(h('div', { class: 'split' }, h('div', {}, dots, b.el), out));
  scrollTo(0, 0); let closed = false;
  const say = (ask, ...x) => out.replaceChildren(h('p', { class: 'ask' }, ask), h('p', { class: 'small quiet' }, from), ...x.flat().filter(Boolean));
  const finish = async (right, text, view, learn) => {
    if (closed) return; closed = true; res.push(right); drawDots(); view?.();
    const old = S.items.find(x => x.id === q.id), it = grade(old, q.id, right); S.items = S.items.filter(x => x !== old).concat(it);
    if (!old) S.set.level = Math.max(400, Math.min(2000, S.set.level + (right ? 15 : -20)));
    const nb = h('button', { class: 'main wide next', onclick: next }, i + 1 < n ? 'Next' : 'Finish');
    out.replaceChildren(...(learn ? [player(b, learn.lines || [])].filter(Boolean) : []), h('div', { class: 'say ' + (right ? 'good' : 'bad') }, h('p', {}, h('strong', {}, right ? 'Right. ' : 'Not this time. '), text)), ...(learn ? [whyBox(learn)] : []), nb);
    await S.store.put('items', it); await S.store.set('settings', S.set);
  };
  const giveUp = f => h('button', { class: 'link', onclick: f }, 'Show me');

  if (q.kind === 'safe') {                      // Is this move safe?
    const san = play(new Chess(q.fen), q.uci).san, aF = after(q.fen, q.uci); b.set(q.fen, { arrows: [[q.uci, 'blue']] });
    const bad = !q.calm, truth = () => bad ? explain({ ...q, best: q.best, reply: q.reply }) : `${san} is a sound move. Nothing can be won against it.`;
    const learn = bad ? learnFrom(q) : null;
    const seeBad = () => b.set(aF, { last: sq2(q.uci), arrows: [[q.reply.pv[0], 'red']] });
    say(`You want to play ${san}. Is it safe?`, h('div', { class: 'row' },
      h('button', { onclick: () => finish(!bad, truth(), bad ? seeBad : () => b.set(aF, { last: sq2(q.uci) }), learn) }, 'Safe'),
      h('button', { onclick: () => {
        if (!bad) return finish(false, truth(), () => b.set(aF, { last: sq2(q.uci) }));
        say('Right, it is not. Now show what they play.', giveUp(() => finish(false, truth(), seeBad, learn)));
        b.set(aF, { last: sq2(q.uci), onMove: async u => { const ok = await holds(aF, u, q.reply); finish(ok, ok ? truth() : 'That is not how they punish it. ' + truth(), seeBad, learn); } });
      } }, 'Not safe')));
  } else if (q.kind === 'threat') {              // What can they win?
    const t = q.squares || threatened(q.fen) || [];
    const reveal = () => { const f = new Chess(flipTurn(q.fen)); const caps = t.map(s => f.moves({ verbose: true }).filter(m => m.to === s && m.captured)[0]).filter(Boolean); b.set(q.fen, { hit: t, arrows: caps.map(m => [uciOf(m), 'red']) }); };
    const names = t.map(s => `your ${NAME[new Chess(q.fen).get(s).type]} on ${s}`).join(' and '), truth = (t.length ? `They can win ${names}.` : 'Nothing is hanging: everything they could take is protected.') + (q.ev ? ' ' + explain(q.ev) : ''), ownL = q.ev && learnFrom(q.ev), learn = t.length ? { ...lessonThreat(q.fen, t), badTitle: 'Why it is in danger', ...(ownL ? { good: ownL.good, goodTitle: ownL.goodTitle, lines: ownL.lines } : {}) } : null;
    if (!t.length && q.ev) return question({ ...q, kind: 'fix' }, i, n, res, pattern, next);
    say('If it were their move, which piece could they win? Tap it.', h('div', { class: 'row' }, h('button', { onclick: () => finish(!t.length, truth, reveal, learn) }, 'Nothing is in danger')));
    b.set(q.fen, { onTap: s => { if (closed) return; const p = new Chess(q.fen).get(s); if (!p || p.color !== color) return; finish(t.includes(s), t.includes(s) ? truth : `The ${NAME[p.type]} on ${s} is fine. ${truth}`, reveal, learn); } });
  } else if (q.kind === 'line') {                // Lichess puzzle with a fixed solution
    let k = 0, fen = q.fen; const learn = { ...lessonLine(q.fen, q.line), lines: [{ label: 'Play the solution', fen: q.fen, moves: q.line }] };
    const reveal = () => { const l = q.line.slice(k); b.set(fen, { arrows: [[l[0], 'green']] }); };
    const answer = () => { const l = sanLine(fen, q.line.slice(k), 9), end = l.at(-1).endsWith('#') ? ', which is checkmate' : ''; return l.length > 1 ? `The move was ${l[0]}. It goes ${l.join(' ')}${end}.` : `The move was ${l[0]}${end}.`; };
    const ask = () => { say(k ? 'Good. Keep going.' : `Find the best move for ${side}.`, giveUp(() => { finish(false, answer(), reveal, learn); }));
      b.set(fen, { last: k ? sq2(q.line[k - 1]) : q.last, onMove: u => {
        const c = new Chess(fen); const m = play(c, u);
        if (u !== q.line[k] && !c.isCheckmate()) return finish(false, `${m.san} misses it. ${answer()}`, reveal, learn);
        fen = c.fen(); k++; if (c.isCheckmate() || k >= q.line.length) return finish(true, c.isCheckmate() ? `${m.san} is checkmate.` : `${m.san} finishes it.`, null, learn);
        setTimeout(() => { if (closed) return; fen = after(fen, q.line[k]); k++; ask(); }, 350);
      } }); };
    ask();
  } else {                                       // Your own mistake, or a position to solve: any good move counts
    const e = q.ev || q, played = q.ev && play(new Chess(q.fen), q.uci).san, best = play(new Chess(q.fen), e.best.pv[0]).san;
    const truth = q.ev ? explain(q.ev) : ['missed_capture', 'missed_tactic', 'missed_mate', 'wrong_capture', 'endgame'].includes(q.pattern) || q.side === 'you' ? explain(q) : `${best} was the strongest move.`;
    const learn = learnFrom(q.ev || { ...q, reveal: false }); if (!q.ev) learn.bad = null;
    const reveal = () => b.set(q.fen, { arrows: [[e.best.pv[0], 'green'], q.ev ? [q.uci, 'red'] : ['', '']] });
    say(q.ev ? `You played ${played} here and it cost you. Find something better.` : `Find a strong move for ${side}.`, giveUp(() => finish(false, truth, reveal, learn)));
    b.set(q.fen, { onMove: async u => { const san = play(new Chess(q.fen), u).san; if (q.ev && u === q.uci) return finish(false, 'That is the move from the game. ' + truth, reveal, learn); out.append(h('p', { class: 'quiet' }, 'Checking your move…')); const ok = await holds(q.fen, u, e.best);
      finish(ok, ok ? (san === best ? `${san} is the best move here. ` : `${san} works too. The engine's pick was ${best}. `) + (q.ev ? truth : '') : `${san} doesn't solve it. ${truth}`, reveal, learn); } });
  }
}
// Is this move nearly as good as the engine's?
async function holds(fen, uci, ref) {
  if (uci === ref.pv[0]) return true; const f = after(fen, uci); if (new Chess(f).isCheckmate()) return true;
  try { const r = await engine().eval(f, 80000, true); if (ref.score.mate > 0 && ref.score.mate <= 3) return r.score.mate < 0; return winPct(ref.score) - (100 - winPct(r.score)) < 6; } catch { return false; }
}

// ---------- settings ----------
function settings() {
  const file = (accept, fn) => { const i = h('input', { type: 'file', accept, hidden: true, onchange: async () => { const f = i.files[0]; if (f) try { await fn(await f.text()); } catch (e) { toast(e instanceof SyntaxError ? 'That file could not be read.' : e.message); } i.value = ''; } }); return i; };
  const pgn = file('.pgn,text/plain', async t => { const { games, skipped } = parsePgnFile(t, S.user), known = new Set(S.games.map(g => g.id)), add = games.filter(g => !known.has(g.id)); if (!games.length) throw new Error(`No games by ${S.user} in that file.`); await S.store.putMany('games', add); S.games.push(...add); toast(`${plural(add.length, 'new game')} added${skipped ? `, ${skipped} skipped` : ''}.`); go('home'); analysePending(); });
  const bak = file('.json,application/json', async t => { const j = JSON.parse(t); if (S.job) throw new Error('Wait until your games are checked, then restore.'); if (j.app === 'pattern-coach' && j.user) await openUser(j.user); await S.store.restore(j); await openUser(S.user); toast('Backup restored.'); go('home'); });
  const names = { rapid: 'Rapid', blitz: 'Blitz', bullet: 'Bullet', daily: 'Daily' };
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Settings'),
    h('section', { class: 'set' }, h('h2', {}, 'Player'), h('p', {}, S.user), h('button', { disabled: !!S.job, onclick: () => { remember(null); S.store = null; welcome(); } }, 'Switch player'), h('p', { class: 'small quiet', style: 'margin-top:8px' }, "Each player's progress is kept separately on this device.")),
    h('section', { class: 'set' }, h('h2', {}, 'Which games to use'), Object.entries(names).map(([k, t]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: S.set.classes.includes(k), disabled: !!S.job, onchange: async e => { const c = new Set(S.set.classes); e.target.checked ? c.add(k) : c.delete(k); if (!c.size) { e.target.checked = true; return toast('Keep at least one type.'); } S.set.classes = [...c]; await S.store.set('settings', S.set); toast('Saved. Get new games from the Focus tab.'); } }), t)), h('p', { class: 'small quiet' }, 'Bullet is off to start with: many mistakes there are only about speed.')),
    h('section', { class: 'set' }, h('h2', {}, 'Add games from a file'), h('p', { class: 'small quiet' }, "Use this if Chess.com can't be reached. Download your games there as a PGN file, then choose it here."), pgn, h('button', { disabled: !!S.job, onclick: () => pgn.click() }, 'Choose PGN file')),
    h('section', { class: 'set' }, h('h2', {}, 'Move to another device'), h('p', { class: 'small quiet' }, 'Progress is stored only on this device. Save a backup here and restore it on the other one. Restoring replaces what is there.'), bak, h('div', { class: 'row' }, h('button', { onclick: async () => { const u = URL.createObjectURL(new Blob([JSON.stringify(await S.store.backup())], { type: 'application/json' })); h('a', { href: u, download: `pattern-coach-${S.user}.json` }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); } }, 'Save backup'), h('button', { onclick: () => bak.click() }, 'Restore backup'))),
    h('section', { class: 'set' }, h('h2', {}, 'Start over'), h('button', { class: 'danger', disabled: !!S.job, onclick: async () => { if (!confirm(`Delete all games and progress for ${S.user} on this device?`)) return; await S.store.clear(); await openUser(S.user); go('home'); } }, 'Delete everything on this device')),
    h('section', { class: 'set small quiet' }, h('p', {}, 'Mistakes are found by Stockfish; the pattern names come from fixed rules and can be wrong now and then. Puzzles are built from the public Lichess database. Not affiliated with Chess.com or Lichess.'), h('p', {}, h('a', { href: 'LICENSES.txt' }, 'Licences')))));
}

// ---------- start ----------
(async () => {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch?.(() => {});
  try { const u = recall(); if (!u) return welcome(); await openUser(u); go('home'); const last = await S.store.get('synced'); if (!last || Date.now() - last > 6 * 3600e3) sync(true); else if (pending().length) analysePending(); }
  catch (e) { console.error(e); show(h('h1', {}, "The app couldn't start"), h('p', {}, 'This browser may be blocking storage. Private browsing often does this. Try a normal window.')); }
})();
