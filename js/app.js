import { Chess } from '../vendor/chess.js';
import { PATTERNS, NAME, explain, play, sanLine, resort, RULES_VERSION, uciOf, winPct, threatened, seeSquare, flipTurn } from './core.js';
import { lessonLine, lessonThreat } from './ideas.js';
import { h, plural, date, toast, show, board, after, sq2, demo, judge, lineTab, fromEvent, showFit, talk, acts, MISSED, glyph, pawn, moving, setMotion, flash, cheer } from './ui.js';
import { recall, remember, report } from './remember.js';
import { playHome, playFrom, leavePlay, closest } from './play.js';
import { BOTS } from './bot.js';
import { portrait } from './faces.js';
import { THEMES, PIECES, applyLook, pieceSet, swatch } from './look.js';
applyLook((() => { try { const [, theme, pieces] = JSON.parse(localStorage.getItem('pc-look')); return { theme, pieces }; } catch { return {}; } })());
import { openingsHome } from './openings-view.js';
import { browserEngine } from './engine.js';
import { analyseGame } from './analyse.js';
import { advance, chooseFocus, rebase, progress, queue, ranking, speedInsight, analysed, RULES } from './focus.js';
import { fetchGames, parsePgnFile } from './importer.js';
import { Store } from './store.js';
import { loadLibrary, buildSession, grade, fetchLichess, trainable } from './puzzles.js';

const $ = s => document.querySelector(s), main = $('#main'), nav = $('#nav');
const S = { store: null, user: '', games: [], items: [], library: [], focus: {}, set: {}, news: [], job: null, error: '', view: 'home' };
const DEFAULTS = { classes: ['rapid', 'blitz', 'daily'], target: 30, level: 700, partner: 'auto', strict: 'normal', strictOpen: 'calm' };

// ---------- small helpers ----------

let _engine; const engine = () => (_engine && !_engine.dead ? _engine : (_engine = browserEngine()));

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
  } catch (e) { S.error = 'The chess computer stopped working. Open the app again to continue. The games it already checked are saved.'; console.error(e); }
  document.removeEventListener('visibilitychange', vis); lock?.release?.().catch(() => {});
  const stopped = S.job.stop; S.job = null; if (!stopped) await settle(); refresh();
}
async function settle() {
  const r = advance(S.focus, scoped()); S.focus = r.state;
  if (r.news.some(n => n.type !== 'focus')) { S.news = r.news; await S.store.set('news', r.news); }
  await S.store.set('focus', S.focus);
}

// ---------- navigation ----------
const VIEWS = { home: ['Focus', home], train: ['Train', trainHome], openings: ['Openings', () => openingsHome(ctx)], play: ['Play', () => playHome(ctx)], games: ['Games', gamesView] };
// What the other screens need from here.
const ctx = { S, engine, go: (...a) => go(...a), setView: v => { S.view = v; drawNav(); }, scoped, analysed, review: (...a) => gameView(...a), playFrom: o => { leavePlay(); S.view = 'play'; drawNav(); playFrom(ctx, o); } };
let enterT; function enter() { if (!moving()) return; main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); clearTimeout(enterT); enterT = setTimeout(() => main.classList.remove('enter'), 700); }
// Settings open over the page you are on, so nothing is lost.
const panel = h('dialog', { id: 'panel', 'aria-label': 'Settings' }); document.body.append(panel);
const gear = h('button', { id: 'gear', 'aria-label': 'Settings', title: 'Settings', onclick: () => openSettings() }, glyph('settings', 23)); document.body.append(gear); addEventListener('scroll', () => gear.classList.toggle('over', scrollY > 24), { passive: true });
let partnerThen;
panel.addEventListener('close', () => { document.body.append($('#toast')); panel.replaceChildren(); if (S.store && S.set.partner !== partnerThen && !main.matches('.fit')) ctx.redraw?.(); });
panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
function openSettings() { if (!S.store) return; partnerThen = S.set.partner; settings(); if (!panel.open) { panel.showModal(); panel.append($('#toast')); } panel.scrollTop = 0; }
function go(view, ...args) { if (view === 'settings') return openSettings(); if (panel.open) panel.close(); ctx.redraw = VIEWS[view] ? () => VIEWS[view][1](...args) : null; leavePlay(); S.view = view; drawNav(); VIEWS[view][1](...args); enter(); scrollTo(0, 0); main.focus({ preventScroll: true }); }
const inkBar = h('span', { class: 'ink', 'aria-hidden': 'true' });
function drawNav() {
  nav.hidden = gear.hidden = false;
  if (!nav.childElementCount) nav.replaceChildren(inkBar, ...[...Object.entries(VIEWS).map(([k, [t]]) => [k, t]), ['settings', 'Settings']].map(([k, t]) => h('button', { 'data-v': k, class: k === 'settings' ? 'wideonly' : null, onclick: () => k === 'settings' ? openSettings() : go(k) }, glyph(k), h('span', {}, t))));
  for (const b of nav.querySelectorAll('button')) b.dataset.v === S.view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  moveInk();
}
// The marker slides to the open tab.
function moveInk() { const b = nav.querySelector('[aria-current]'); inkBar.style.opacity = b?.offsetWidth ? 1 : 0; if (b?.offsetWidth) { inkBar.style.setProperty('--x', b.offsetLeft + 'px'); inkBar.style.setProperty('--y', b.offsetTop + 'px'); inkBar.style.setProperty('--w', b.offsetWidth + 'px'); inkBar.style.setProperty('--h', b.offsetHeight + 'px'); } }
addEventListener('resize', moveInk); document.fonts?.ready.then(moveInk);
function refresh() { if (S.view === 'home' && S.store) home(); else if (panel.open && S.store && !S.job) { const y = panel.scrollTop; settings(); panel.append($('#toast')); panel.scrollTop = y; } else paintBar(); }
function paintBar() { const b = $('#jobbar'); if (b && S.job?.kind === 'analyse') b.style.width = (100 * (S.job.done + (S.job.part || 0)) / S.job.total) + '%'; }

function statusLine() {
  const j = S.job;
  if (j?.kind === 'import') return h('div', { class: 'status' }, h('span', { class: 'quiet' }, `Getting your games… ${j.n || ''}`));
  if (j) return h('div', {}, h('div', { class: 'status', style: 'margin-bottom:0' }, h('span', { class: 'num' }, `Checking ${Math.min(j.done + 1, j.total)} of ${j.total}`), h('button', { class: 'link', onclick: () => { j.stop = true; toast('Stopping. The games already checked are saved.'); } }, 'Stop')), h('div', { class: 'bar' }, h('b', { id: 'jobbar', style: `width:${100 * (j.done + (j.part || 0)) / j.total}%` })), h('p', { class: 'small quiet keep' }, 'Keep the app open while it works.'));
  const n = pending().length;
  return h('div', { class: 'status' }, h('span', { class: 'quiet num' }, n ? `${plural(n, 'game')} to check` : `${plural(analysed(scoped()).length, 'game')} checked`), h('button', { onclick: () => n ? analysePending() : sync() }, n ? 'Continue' : 'Get new games'));
}

// ---------- first run ----------
function welcome(msg) {
  if (panel.open) panel.close(); nav.hidden = gear.hidden = true; const inp = h('input', { type: 'text', id: 'u', autocapitalize: 'none', autocomplete: 'username', spellcheck: 'false', required: true });
  show(h('h1', {}, 'Find the mistake that makes you lose games'), h('p', { class: 'quiet' }, 'The app checks your latest Chess.com games on this device. You train your biggest mistake until you make it less often. Then you train the next one.'),
    msg && h('div', { class: 'err' }, msg),
    h('form', { onsubmit: async e => { e.preventDefault(); const u = inp.value.trim(); if (!/^[\w-]{2,40}$/.test(u)) return toast('Enter your Chess.com username: letters, numbers, - or _.'); navigator.storage?.persist?.().catch?.(() => {}); await openUser(u); go('home'); sync(); } },
      h('label', { for: 'u' }, 'Chess.com username'), inp, h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'The app only reads your public games. You do not need a password.'), h('button', { class: 'main wide' }, 'Check my games')), h('p', { class: 'small quiet', style: 'margin-top:40px' }, `Saved-data check: ${report()}`));
  main.classList.add('solo');
}
async function openUser(u) {
  S.store = await Store.open(u); S.user = u; await remember(u);
  [S.games, S.items] = await Promise.all([S.store.all('games'), S.store.all('items')]);
  S.set = { ...DEFAULTS, ...(await S.store.get('settings')) }; setMotion(S.set.motion); applyLook(S.set); S.focus = (await S.store.get('focus')) || {}; S.news = (await S.store.get('news')) || []; S.error = '';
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
  const lines = [S.news.some(n => n.type === 'resorted') && 'The app now names your mistakes more exactly. You do not need to check your games again.', by('cleared').length && `Well done! You now make this mistake much less often: ${by('cleared').join(', ')}.`, by('returned').length && `You make this mistake often again, so it is back in your list: ${by('returned').join(', ')}.`, by('focus').length && `Now you train this mistake: ${by('focus')[0]}.`].filter(Boolean);
  return h('div', { class: 'news' }, lines.map(l => h('p', {}, l)), h('button', { class: 'link', onclick: () => { S.news = []; S.store.set('news', []); home(); } }, 'Got it'));
}
function example(pattern) { for (const g of analysed(scoped()).reverse()) { const e = g.analysis.events.filter(e => e.pattern === pattern).sort((a, b) => b.loss - a.loss)[0]; if (e) return { g, e }; } }
function patternList(rows) {
  const max = Math.max(...rows.map(r => r.costPerGame), 1);
  return h('ul', { class: 'list' }, rows.map(r => h('li', {}, h('button', { class: 'item', onclick: () => patternView(r.pattern) }, h('strong', {}, PATTERNS[r.pattern].title), h('span', { class: 'r num' }, `in ${r.inGames} of ${r.games} games`), h('div', { class: 'cost', style: `width:${100 * r.costPerGame / max}%` })))));
}
function home() {
  S.view = 'home'; const games = scoped(), a = analysed(games), f = S.focus.focus;
  const top = [h('div', { class: 'head' }, statusLine()), S.error && h('div', { class: 'err' }, S.error), newsBox()];
  if (!f) {
    const rows = ranking(games), need = RULES.minGames - a.length;
    return show(top, h('h1', {}, a.length ? 'Looking for your biggest mistake' : 'No games checked yet'),
      h('p', { class: 'quiet' }, !a.length ? (S.job ? 'The first results appear after a few games.' : 'Get your games from Chess.com, or add a PGN file in Settings.') : need > 0 ? `These are the results so far. The app chooses your training after ${RULES.minGames} games.` : S.job ? 'These are the results so far. The app chooses your training when all games are checked.' : 'You do not repeat one big mistake now. That is good! Play more games, then check again.'),
      rows.length ? [h('h2', {}, 'Your biggest mistakes so far'), patternList(rows)] : null);
  }
  const P = PATTERNS[f.pattern], pr = progress(f, games), since = a.filter(g => g.endTime > f.since), ex = example(f.pattern);
  const cells = Array.from({ length: Math.max(pr.need, Math.min(40, since.length)) }, (_, i) => { const g = since.slice(-40)[i]; if (!g) return h('i'); const bad = g.analysis.events.some(e => e.pattern === f.pattern); return h('i', { class: bad ? 'bad' : 'ok' }, bad ? '✕' : '✓'); });
  const was = f.baseline, says = [`Before training, you made this mistake in ${was.inGames} of ${plural(was.games, 'game')}.`, pr.games ? `Since then, you made it in ${pr.now.inGames} of ${plural(pr.games, 'new game')}.` : 'Now play new games. Then tap "Get new games" at the top.', !pr.games ? '' : pr.enough ? 'You still make this mistake too often, so keep training it.' : `Play ${plural(pr.need - pr.games, 'more game')}. Then the app checks if you are ready for the next mistake.`].filter(Boolean), say = says.join(' ');
  const next = queue(games, S.focus), sp = speedInsight(games);
  const b = ex && board(ex.e.fen, { color: ex.g.color, label: 'Example from your own game' });
  show(top, h('div', { class: 'split' },
    h('div', {}, h('p', { class: 'quiet', style: 'margin:0' }, 'Your biggest mistake now'), h('h1', {}, P.title), h('p', { class: 'habit' }, P.habit), P.what && h('p', { class: 'small quiet what' }, P.what), h('button', { class: 'main wide', style: 'margin-bottom:22px', onclick: () => { S.view = 'train'; drawNav(); startSession(f.pattern); } }, 'Train this'), b && [h('div', { class: 'stack' }, b.el, h('div', { class: 'under' }, demo(b, fromEvent(ex.e), { auto: false }))), h('button', { class: 'link', onclick: () => patternView(f.pattern) }, `See all ${was.count} times you made this mistake`)]),
    h('div', { class: 'under' },
      h('h2', {}, 'Your new games'), h('div', { class: 'rank', role: 'img', 'aria-label': say }, cells), h('p', { class: 'small quiet key' }, h('i', { class: 'ok' }, '✓'), 'game without this mistake', h('i', { class: 'bad' }, '✕'), 'game with this mistake'), says.map(t => h('p', { class: 'num tell' }, t)),
      next.length ? [h('h2', {}, 'The next mistakes to train'), patternList(next.slice(0, 4))] : null, insights(sp),
      S.focus.cleared?.length ? [h('h2', {}, 'Mistakes you make less often now'), h('p', {}, S.focus.cleared.map(c => PATTERNS[c.pattern].title).join(', '))] : null)));
}
function insights(s) {
  const out = [];
  if (s.badFast >= 5 && s.fastRate > s.slowRate * 1.3) out.push(`When you move in less than 3 seconds, ${Math.round(s.fastRate * 100)}% of your moves are mistakes. When you take more time, it is ${Math.round(s.slowRate * 100)}%.`);
  if (s.low >= 5 && s.low / s.events > .2) out.push(`${Math.round(100 * s.low / s.events)}% of your big mistakes happen when you have almost no time left.`);
  if (s.threw >= 3) out.push(`${plural(s.threw, 'time')} in your latest games, you were winning, but one bad move changed that.`);
  return out.length ? [h('h2', {}, 'When your mistakes happen'), out.map(t => h('p', {}, t))] : null;
}
function patternView(p) {
  ctx.redraw = null;
  S.view = 'pattern'; drawNav();
  const games = analysed(scoped()).slice(-RULES.window), P = PATTERNS[p], ev = games.flatMap(g => g.analysis.events.filter(e => e.pattern === p).map(e => ({ g, e }))).reverse();
  show(h('button', { class: 'link', onclick: () => go('home') }, 'Back'), h('div', { class: 'narrow' }, h('h1', {}, P.title), h('p', { class: 'habit' }, P.habit),
    !P.noFocus && h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => { S.view = 'train'; drawNav(); startSession(p); } }, 'Train this'), S.focus.focus && S.focus.focus.pattern !== p && h('button', { onclick: async () => { S.focus = chooseFocus(S.focus, p, scoped()); await S.store.set('focus', S.focus); toast('You now train this mistake.'); go('home'); } }, 'Train this mistake first')),
    h('h2', {}, `In your last ${games.length} games`), ev.length ? h('ul', { class: 'list' }, ev.map(({ g, e }) => h('li', {}, h('button', { class: 'item', onclick: () => { S.view = 'games'; drawNav(); gameView(g, g.analysis.events.indexOf(e)); } }, h('strong', {}, explain(e)), h('span', { class: 'r' }, date(g.endTime)))))) : h('p', {}, 'You did not make this mistake.')));
  scrollTo(0, 0);
}

// ---------- games ----------
function gamesView() {
  const gs = scoped().sort((a, b) => b.endTime - a.endTime).filter(g => g.analysis);
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Your games'), !gs.length ? h('p', { class: 'quiet' }, 'Checked games appear here. Start from the Focus tab.') : h('ul', { class: 'list' }, gs.map(g => { const n = g.analysis.events.length; return h('li', {}, h('button', { class: 'item op game', onclick: () => gameView(g) }, pawn(g.color), h('span', { class: 'who' }, h('strong', {}, g.opponent, g.oppRating ? h('small', {}, g.oppRating) : null), h('span', {}, `${date(g.endTime)}, ${g.timeClass}`)), h('span', { class: 'r' }, h('span', { class: 'res ' + g.result }, { win: 'Won', loss: 'Lost', draw: 'Draw' }[g.result]), h('span', { class: 'cost-n' }, n ? plural(n, 'big mistake') : 'No big mistakes')))); })),
    gs.length && !S.job ? h('p', { style: 'margin-top:18px' }, h('button', { onclick: async () => { S.set.target += 30; await S.store.set('settings', S.set); go('home'); await sync(); } }, 'Check 30 older games')) : null));
}
function gameView(g, i = 0) {
  ctx.redraw = null;
  const ev = g.analysis.events, back = h('button', { class: 'link', onclick: g.back || gamesView }, g.back ? 'Back' : 'All games');
  if (!ev.length) return show(back, h('h1', {}, `Against ${g.opponent}`), talk('Well played', 'I found no big mistakes in this game.', { tone: 'good' }));
  const text = h('div', { class: 'under' }), top = h('div', { class: 'top' }), b = board(ev[i].fen, { color: g.color }); let k = i;
  const paint = () => {
    const e = ev[k], san = play(new Chess(e.fen), e.uci).san, n = Math.floor(e.ply / 2) + 1, how = e.fast ? `You played this move in ${plural(Math.round(e.spent), 'second')}.` : e.low ? 'You had almost no time left.' : '';
    top.replaceChildren(back, h('span', { class: 'mid' }, g.opponent), h('span', { class: 'quiet num' }, `${k + 1} of ${ev.length}`));
    text.replaceChildren(demo(b, fromEvent(e), { lead: `Move ${n}: ${san}${e.loss >= 20 ? '??' : '?'}`, explore: { fen: e.fen, best: e.best, engine },
      note: h('p', { class: 'meta num' }, `Your chance to win: ${Math.round(winPct(e.best.score))}% before, ${Math.round(100 - winPct(e.reply.score))}% after`), aside: how,
      buttons: [k > 0 && h('button', { onclick: () => { k--; paint(); } }, 'Previous'), k < ev.length - 1 && h('button', { class: 'main', onclick: () => { k++; paint(); } }, 'Next')] }));
  };
  showFit(top, h('div', { class: 'split' }, b.el, text)); paint();
}

// ---------- training ----------
function trainHome() {
  const f = S.focus.focus?.pattern, r = ranking(scoped()), n = p => r.find(x => x.pattern === p)?.inGames || 0;
  const rest = trainable.filter(p => p !== f).sort((a, b) => n(b) - n(a)), most = Math.max(1, ...rest.map(n));
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Train'), f ? [h('p', {}, `10 questions about your biggest mistake: ${PATTERNS[f].title.toLowerCase()}. Positions from your own games come first.`), h('button', { class: 'main wide', onclick: () => startSession(f) }, 'Start')] : h('p', { class: 'quiet' }, 'The app chooses your training after it checks enough games. Until then, choose any mistake below.'),
    h('h2', {}, 'Or choose another mistake'), h('ul', { class: 'list' }, rest.map(p => h('li', {}, h('button', { class: 'item', onclick: () => startSession(p) }, h('strong', {}, PATTERNS[p].title), h('span', { class: 'r' }, n(p) ? `in ${n(p)} of your games` : ''), h('div', { class: 'cost thin', style: `width:${100 * n(p) / most}%` })))))));
}
async function startSession(pattern) {
  show(h('p', { class: 'quiet' }, 'Preparing your questions…'));
  try { if (!S.library.length) S.library = await loadLibrary(); } catch { return show(h('div', { class: 'err' }, "The puzzles did not load. Check your internet connection and try again."), h('button', { onclick: () => startSession(pattern) }, 'Try again')); }
  const extra = await fetchLichess(pattern, S.set.level); if (S.view !== 'train') return;
  const qs = buildSession(pattern, { games: scoped(), items: S.items, library: S.library, extra, level: S.set.level });
  if (!qs.length) return show(h('h1', {}, PATTERNS[pattern].title), h('p', {}, 'You finished all the questions here for today. Come back tomorrow, or choose another mistake.'), h('button', { onclick: () => go('train') }, 'Choose another'));
  const res = []; engine(); const step = i => i < qs.length ? question(qs[i], i, qs.length, res, pattern, () => step(i + 1)) : done(pattern, res); step(0);
}
function done(pattern, res) {
  ctx.redraw = null;
  const ok = res.filter(Boolean).length;
  if (ok >= Math.ceil(res.length * .8)) cheer();
  show(h('div', { class: 'narrow' }, h('div', { class: 'score', 'aria-hidden': 'true' }, res.map((x, i) => h('i', { class: x ? 'y' : 'n', style: `--i:${i}` }, x ? '✓' : '✕'))), h('h1', {}, `${ok} of ${res.length} correct`), h('p', { class: 'habit' }, PATTERNS[pattern].habit), h('p', {}, ok < res.length ? 'Tomorrow you will see the questions you got wrong again.' : 'The next questions will be a little harder.'), h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => startSession(pattern) }, '10 more questions'), h('button', { onclick: () => go('home') }, 'Back to the start'))));
}
function question(q, i, n, res, pattern, next) {
  const color = new Chess(q.fen).turn(), side = color === 'w' ? 'White' : 'Black', out = h('div', { class: 'under', 'aria-live': 'polite' });
  const b = board(q.fen, { color, last: q.last, live: true }); const dots = h('div', { class: 'dots', role: 'img', 'aria-label': `Question ${i + 1} of ${n}` });
  const drawDots = fresh => dots.replaceChildren(...Array.from({ length: n }, (_, k) => h('i', { class: k < res.length ? (res[k] ? 'y' : 'n') + (fresh && k === res.length - 1 ? ' new' : '') : k === i ? 'now' : '' }))); drawDots();
  const from = q.source === 'yours' ? `From your game against ${q.game.opponent}, ${date(q.game.endTime)}.` : `You play ${side}.`;
  showFit(h('div', { class: 'split' }, h('div', { class: 'left' }, dots, b.el), out));
  let closed = false;
  const say = (ask, ...x) => out.replaceChildren(talk(ask, null, { small: from }), acts(x.flat()));
  const finish = async (right, text, view, learn) => {
    if (closed) return; closed = true; res.push(right); drawDots(true); view?.(); flash(b.el, right ? 'good' : 'bad');
    const old = S.items.find(x => x.id === q.id), it = grade(old, q.id, right); S.items = S.items.filter(x => x !== old).concat(it);
    if (!old) S.set.level = Math.max(400, Math.min(2000, S.set.level + (right ? 15 : -20)));
    const nb = h('button', { class: 'main next', onclick: next }, i + 1 < n ? 'Next' : 'Finish'); out.dataset.result = right ? 'good' : 'bad';
    out.replaceChildren(...[learn?.tabs.length ? demo(b, learn, { quest: learn.quest, lead: learn.quest ? (right ? 'Correct, it is not safe' : 'Wrong, it is not safe') : right ? 'Correct' : 'Not correct', buttons: [nb], onFound: () => { if (!right) out.dataset.result = 'found'; }, explore: { fen: learn.at || q.fen, best: learn.at && learn.at !== q.fen ? null : (q.ev || q).best, last: q.last, engine }, hidden: learn.hidden }) : [talk(right ? 'Correct' : 'Not correct', text, { tone: right ? 'good' : 'bad' }), acts(nb)]].flat());
    out.classList.add('told'); await S.store.put('items', it); await S.store.set('settings', S.set);
  };
  const giveUp = f => h('button', { onclick: f }, 'Show me');

  if (q.kind === 'safe') {                      // Is this move safe?
    const san = play(new Chess(q.fen), q.uci).san, aF = after(q.fen, q.uci); b.set(q.fen, { arrows: [[q.uci, 'blue']] });
    const bad = !q.calm, truth = () => bad ? explain(q) : `${san} is a safe move. Your opponent can't win anything after it.`;
    const all = bad ? fromEvent(q) : null, good = bad && all.tabs.filter(x => x.kind === 'good').map(x => ({ ...x, cue: all.cueFor === 'good' ? all.cue : null }));
    // The answer to "is it safe?" is what counts. Then the coach shows the punishment, and you go back and find something better.
    const learn = bad ? { tabs: all.tabs.filter(x => x.kind === 'bad').map(x => ({ ...x, cue: all.cueFor === 'bad' ? all.cue : null })), hidden: { ...all, tabs: good }, quest: `Find a better move than ${san}` } : null;
    const calmly = () => b.set(aF, { last: sq2(q.uci) });
    say(`Is ${san} safe?`, [h('button', { onclick: () => finish(!bad, truth(), calmly, learn) }, 'Safe'), h('button', { onclick: () => finish(bad, truth(), calmly, learn) }, 'Not safe')]);
  } else if (q.kind === 'threat') {              // What can they win?
    const t = q.squares || threatened(q.fen) || [];
    const reveal = () => { const f = new Chess(flipTurn(q.fen)); const caps = t.map(s => f.moves({ verbose: true }).filter(m => m.to === s && m.captured)[0]).filter(Boolean); b.set(q.fen, { hit: t, arrows: caps.map(m => [uciOf(m), 'red']) }); };
    const names = t.map(s => `your ${NAME[new Chess(q.fen).get(s).type]} on ${s}`).join(' and '), truth = (t.length ? `They can win ${names}.` : 'They can not win anything. All your pieces are safe.') + (q.ev ? ' ' + explain(q.ev) : ''), learn = t.length ? threatDemo(q, t) : null;
    if (!t.length && q.ev) return question({ ...q, kind: 'fix' }, i, n, res, pattern, next);
    say('Can they win one of your pieces? Tap that piece.', h('button', { onclick: () => finish(!t.length, truth, reveal, learn) }, 'No, all are safe'));
    b.set(q.fen, { onTap: s => { if (closed) return; const p = new Chess(q.fen).get(s); if (!p || p.color !== color) return; finish(t.includes(s), t.includes(s) ? truth : `The ${NAME[p.type]} on ${s} is safe. ${truth}`, reveal, learn); } });
  } else if (q.kind === 'line') {                // Lichess puzzle with a fixed solution
    let k = 0, fen = q.fen; const L = lessonLine(q.fen, q.line), learn = { tabs: [lineTab('good', play(new Chess(q.fen), q.line[0]).san, q.fen, q.line, L.goodShow, 'The solution', L.good)], cue: L.cue };
    const reveal = () => { const l = q.line.slice(k); b.set(fen, { arrows: [[l[0], 'green']] }); };
    const answer = () => { const l = sanLine(fen, q.line.slice(k), 9), end = l.at(-1).endsWith('#') ? ' This is checkmate.' : ''; return `The best move was ${l[0]}.${l.length > 1 ? ` The next moves are ${l.slice(1).join(' ')}.` : ''}${end}`; };
    const ask = () => { say(k ? 'Good. Now find the next move.' : `Find the best move for ${side}.`, giveUp(() => { finish(false, answer(), reveal, learn); }));
      b.set(fen, { last: k ? sq2(q.line[k - 1]) : q.last, onMove: async u => {
        const c = new Chess(fen); const m = play(c, u);
        if (u !== q.line[k] && !c.isCheckmate()) {
          out.replaceChildren(talk(null, 'Let me check…')); const at = fen, j = await judge(engine(), at, u, null).catch(() => null); if (closed) return;
          if (!j) return finish(false, `${m.san} is not the best move here. ${answer()}`, reveal, learn);
          if (j.ok) return finish(true, `${m.san} is also a good move.`, null, { tabs: [j.tab, ...learn.tabs], cue: learn.cue, at });
          return finish(false, `${m.san} is not the best move here.`, null, { tabs: [j.tab], at, hidden: { ...learn, text: answer(), tabs: [lineTab('good', play(new Chess(at), q.line[k]).san, at, q.line.slice(k), k ? null : L.goodShow, 'The solution', k ? null : L.good)] } });
        }
        fen = c.fen(); k++; if (c.isCheckmate() || k >= q.line.length) return finish(true, c.isCheckmate() ? `${m.san} is checkmate.` : `${m.san} is the last move. You found them all.`, null, learn);
        setTimeout(() => { if (closed) return; fen = after(fen, q.line[k]); k++; ask(); }, 350);
      } }); };
    ask();
  } else {                                       // Your own mistake, or a position to solve: any good move counts
    const e = q.ev || q, played = q.ev && play(new Chess(q.fen), q.uci).san, best = play(new Chess(q.fen), e.best.pv[0]).san;
    const truth = q.ev ? explain(q.ev) : ['missed_capture', 'missed_tactic', 'missed_mate', 'wrong_capture', 'endgame'].includes(q.pattern) || q.side === 'you' ? explain(q) : `${best} was the strongest move.`;
    const learn = fromEvent(q.ev || q, { reveal: !!q.ev });
    const reveal = () => b.set(q.fen, { arrows: [[e.best.pv[0], 'green'], q.ev ? [q.uci, 'red'] : ['', '']] });
    const ask = remind => {
      say(q.ev ? `Find a better move than ${played}.` : `Find a strong move for ${side}.`, [giveUp(() => finish(false, truth, reveal, learn)), remind && h('button', { onclick: intro }, 'Show my mistake')]);
      b.set(q.fen, { onMove: async u => {
        const san = play(new Chess(q.fen), u).san; b.set(after(q.fen, u), { last: sq2(u) }); out.replaceChildren(talk(null, 'Let me check…'));
        const j = await judge(engine(), q.fen, u, e.best).catch(() => null); if (closed) return;
        if (!j) return finish(false, truth, reveal, learn);
        // Only the move just chosen is explained here; the one from the game was covered first.
        const avoided = learn.cueFor === 'bad' && { fork: 'It stops the fork', skewer: 'It stops the skewer', discovered: 'It stops the discovered attack', backrank: 'It stops the checkmate' }[learn.cue?.[3]];
        const best1 = learn.tabs.filter(x => x.kind === 'good').map(x => ({ ...x, cap: x.cap === 'Best move' && avoided ? avoided : x.cap, cue: learn.cueFor === 'good' ? learn.cue : null }));
        if (j.ok) return finish(true, san === best ? `${san} is the best move here.` : `${san} is also a good move. The best move was ${best}.`, null, { ...learn, cueFor: 'good', tabs: san === best ? best1 : [j.tab, ...best1] });
        finish(false, truth, null, { tabs: [j.tab], hidden: { ...learn, tabs: best1, text: truth } });
      } });
    };
    // First visit to one of your own mistakes: see what went wrong, then solve it. Later visits ask straight away.
    const intro = () => {
      const x = q.ev, missed = MISSED[x.pattern];
      const tab = missed ? lineTab('bad', played, q.fen, [q.uci], { step: 0, pre: true, short: missed }) : learn.tabs[0];
      out.replaceChildren(demo(b, { tabs: [{ ...tab, say: missed ? 'Can you find the better move now?' : tab.say, cue: !missed && learn.cueFor === 'bad' ? learn.cue : null }] }, { lead: `You played ${played} against ${q.game.opponent}`, explore: { fen: q.fen, best: x.best, engine }, only: true, buttons: [h('button', { class: 'main', onclick: () => ask(true) }, 'Try a move')] }));
    };
    q.ev && !S.items.some(x => x.id === q.id) ? intro() : ask(!!q.ev);
  }
}
// "What can they take?": show the capture, then (in your own games) what to do about it.
function threatDemo(q, t) {
  const l = lessonThreat(q.fen, t), F = flipTurn(q.fen), caps = t.map(s => new Chess(F).moves({ verbose: true }).filter(m => m.to === s && m.captured)[0]).filter(Boolean);
  const own = q.ev && fromEvent(q.ev), tab = lineTab('good', 'x', F, [], null, l.short); Object.assign(tab, { kind: 'bad', label: 'The threat', cap: l.short, say: l.bad, key: 0, show: { hit: t, arrows: caps.map(uciOf) } });
  return { tabs: [tab, ...(own ? own.tabs.slice(-1) : [])], cue: l.cue };
}

// ---------- settings ----------
function settings() {
  const file = (accept, fn) => { const i = h('input', { type: 'file', accept, hidden: true, onchange: async () => { const f = i.files[0]; if (f) try { await fn(await f.text()); } catch (e) { toast(e instanceof SyntaxError ? 'That file could not be read.' : e.message); } i.value = ''; } }); return i; };
  const pgn = file('.pgn,text/plain', async t => { const { games, skipped } = parsePgnFile(t, S.user), known = new Set(S.games.map(g => g.id)), add = games.filter(g => !known.has(g.id)); if (!games.length) throw new Error(`No games by ${S.user} in that file.`); await S.store.putMany('games', add); S.games.push(...add); toast(`${plural(add.length, 'new game')} added${skipped ? `, ${skipped} skipped` : ''}.`); go('home'); analysePending(); });
  const bak = file('.json,application/json', async t => { const j = JSON.parse(t); if (S.job) throw new Error('Wait until your games are checked, then restore.'); if (j.app === 'pattern-coach' && j.user) await openUser(j.user); await S.store.restore(j); await openUser(S.user); toast('Backup restored.'); go('home'); });
  const names = { rapid: 'Rapid', blitz: 'Blitz', bullet: 'Bullet', daily: 'Daily' };
  const near = closest(analysed(scoped()).slice(-30)), keep = (k, v, t) => { S.set[k] = v; S.store.set('settings', S.set); toast(t); };
  const pick = (key, list, cls, said) => { const box = h('div', { class: cls, role: 'radiogroup' }), draw = () => box.replaceChildren(...list.map(([v, ...x]) => h('button', { role: 'radio', 'aria-checked': String(S.set[key] === v), onclick: () => { keep(key, v, said(v)); draw(); } }, x))); draw(); return box; };
  // a drop-down: the button shows what you have now, tapping it opens the others underneath
  const drop = (key, label, list, art) => {
    const now = () => key === 'pieces' ? pieceSet(S.set.pieces) : list.some(x => x[0] === S.set[key]) ? S.set[key] : list[0][0], cur = h('button', { class: 'cur', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', onclick: () => toggle() }), menu = h('div', { class: 'menu', role: 'listbox', 'aria-label': label, hidden: true }), box = h('div', { class: 'drop' }, cur, menu);
    const draw = () => { const [id, name] = list.find(x => x[0] === now()); cur.replaceChildren(art(id), h('span', {}, name), h('i', { class: 'chev', 'aria-hidden': 'true' })); cur.setAttribute('aria-label', `${label}: ${name}. Change`); for (const b of menu.children) b.setAttribute('aria-selected', String(b.dataset.id === id)); };
    const out = e => { if (!box.contains(e.target)) toggle(false); };
    const toggle = (open = menu.hidden) => { if (open && !menu.childElementCount) menu.append(...list.map(([id, name]) => h('button', { role: 'option', 'data-id': id, onclick: () => { S.set[key] = id; S.store.set('settings', S.set); applyLook(S.set); toggle(false); draw(); cur.focus({ preventScroll: true }); } }, art(id), h('span', {}, name)))); menu.hidden = !open; cur.setAttribute('aria-expanded', String(open)); draw();
      panel[open ? 'addEventListener' : 'removeEventListener']('pointerdown', out); if (open) { box.scrollIntoView({ block: 'start', behavior: document.documentElement.dataset.motion === 'off' ? 'auto' : 'smooth' }); menu.querySelector('[aria-selected=true]')?.focus({ preventScroll: true }); } };
    box.addEventListener('keydown', e => { if (menu.hidden) return; const all = [...menu.children], k = all.indexOf(document.activeElement), to = { ArrowDown: k + 1, ArrowUp: k < 0 ? all.length - 1 : k - 1, Home: 0, End: all.length - 1 }[e.key]; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); toggle(false); cur.focus(); } else if (to !== undefined) { e.preventDefault(); all[(to + all.length) % all.length].focus(); } });
    draw(); return box;
  };
  const men = id => h('span', { class: 'strip', 'data-set': id, 'aria-hidden': 'true' }, ['k lite', 'q lite', 'n lite', 'b dark', 'r dark', 'p dark'].map(c => h('i', {}, h('b', { class: `tk ${c}` }))));
  const auto = h('span', { class: 'face autoface', 'aria-hidden': 'true' }); auto.innerHTML = '<svg viewBox="0 0 96 96" width="56" height="56"><rect width="96" height="96" rx="22" fill="var(--green-wash)"/><path d="M24 34h48M24 34l11-11M24 34l11 11M72 62H24M72 62L61 51M72 62L61 73" fill="none" stroke="var(--green)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const foes = [['auto', auto, h('span', { class: 'who' }, h('strong', {}, 'Your level'), h('span', {}, 'Plays like your real opponents'))], ...BOTS.map(b => [b.id, portrait(b.id, 56), h('span', { class: 'who' }, h('strong', {}, b.name), h('span', {}, b.about))])];
  panel.replaceChildren(h('div', { class: 'phead' }, h('h1', {}, 'Settings'), h('button', { class: 'main', onclick: () => panel.close() }, 'Done')), h('div', { class: 'pbody' },
    h('section', { class: 'set' }, h('h2', {}, 'Your opponent'), h('p', { class: 'small quiet' }, 'You play against this opponent when you practise openings. If it is too easy, choose one lower in the list. If it is too hard, choose one higher.'), pick('partner', foes, 'foes', v => v === 'auto' ? 'Your opponent now plays at your level.' : `Your opponent is now ${BOTS.find(b => b.id === v).name}.`)),
    h('section', { class: 'set' }, h('h2', {}, 'Theme'), drop('theme', 'Theme', THEMES.map(t => [t.id, t.name]), id => swatch(THEMES.find(t => t.id === id))), h('h2', { style: 'margin-top:1.4rem' }, 'Pieces'), drop('pieces', 'Pieces', PIECES, men)),
    h('section', { class: 'set' }, h('h2', {}, 'Animations'), (() => { const box = h('div', { class: 'seg', role: 'radiogroup' }), draw = () => box.replaceChildren(...[['on', 'Lively'], ['calm', 'Calm'], ['off', 'Off']].map(([v, t]) => h('button', { role: 'radio', 'aria-checked': String(document.documentElement.dataset.motion === v), onclick: () => { S.set.motion = v; S.store.set('settings', S.set); setMotion(v); draw(); toast({ on: 'Lively animations are on.', calm: 'Calm animations are on.', off: 'Animations are off.' }[v]); } }, t))); draw(); return box; })(), h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'Lively: pieces swing when you move them, and a captured piece breaks apart. Calm: pieces only slide. Off: no animations. When you watch a game, you still see every move.')),
    h('section', { class: 'set' }, h('h2', {}, 'When the coach stops you'), h('span', { class: 'lab' }, 'In opening practice'), pick('strictOpen', [['calm', 'Big mistakes'], ['normal', 'Mistakes'], ['strict', 'Small ones too']], 'seg', () => 'Saved.'), h('span', { class: 'lab', style: 'margin-top:14px' }, 'In bot games'), pick('strict', [['calm', 'Big mistakes'], ['normal', 'Mistakes'], ['strict', 'Small ones too']], 'seg', () => 'Saved.'), h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'The coach shows you the other mistakes after the game. To play bot games without the coach, turn him off in the Play tab.')),
    h('section', { class: 'set' }, h('h2', {}, 'Player'), h('p', {}, S.user), h('button', { disabled: !!S.job, onclick: async () => { await remember(null); S.store = null; welcome(); } }, 'Switch player'), h('p', { class: 'small quiet', style: 'margin-top:8px' }, "The app saves the progress of each player separately on this device.")),
    h('section', { class: 'set' }, h('h2', {}, 'Which games to use'), Object.entries(names).map(([k, t]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: S.set.classes.includes(k), disabled: !!S.job, onchange: async e => { const c = new Set(S.set.classes); e.target.checked ? c.add(k) : c.delete(k); if (!c.size) { e.target.checked = true; return toast('Keep at least one type.'); } S.set.classes = [...c]; await S.store.set('settings', S.set); toast('Saved. Get new games from the Focus tab.'); } }), t)), h('p', { class: 'small quiet' }, 'Bullet games are off at first, because many mistakes there happen only because you must play fast.')),
    h('section', { class: 'set' }, h('h2', {}, 'Add games from a file'), h('p', { class: 'small quiet' }, "Use this if the app can't reach Chess.com. Download your games from Chess.com as a PGN file, then choose that file here."), pgn, h('button', { disabled: !!S.job, onclick: () => pgn.click() }, 'Choose PGN file')),
    h('section', { class: 'set' }, h('h2', {}, 'Move to another device'), h('p', { class: 'small quiet' }, 'Your progress is saved only on this device. Save a backup here, then restore it on the other device. This replaces all progress on the other device.'), bak, h('div', { class: 'row' }, h('button', { onclick: async () => { const u = URL.createObjectURL(new Blob([JSON.stringify(await S.store.backup())], { type: 'application/json' })); h('a', { href: u, download: `pattern-coach-${S.user}.json` }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); } }, 'Save backup'), h('button', { onclick: () => bak.click() }, 'Restore backup'))),
    h('section', { class: 'set' }, h('h2', {}, 'Start over'), h('button', { class: 'danger', disabled: !!S.job, onclick: async () => { if (!confirm(`Delete all games and progress for ${S.user} on this device?`)) return; await S.store.clear(); await openUser(S.user); go('home'); } }, 'Delete everything on this device')),
    h('section', { class: 'set small quiet' }, h('p', {}, 'The chess computer Stockfish finds your mistakes. The app names them with fixed rules, so sometimes a name can be wrong. The puzzles come from the public Lichess database. This app does not belong to Chess.com or Lichess.'), h('p', {}, `Saved-data check: ${report()}`), h('p', {}, h('a', { href: 'LICENSES.txt' }, 'Licences')))));
}

// ---------- start ----------
(async () => {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch?.(() => {});
  try { const u = await recall(); if (!u) return welcome(); await openUser(u); go('home'); const last = await S.store.get('synced'); if (!last || Date.now() - last > 6 * 3600e3) sync(true); else if (pending().length) analysePending(); }
  catch (e) { console.error(e); show(h('h1', {}, "The app couldn't start"), h('p', {}, 'Your browser may not let the app save data. This often happens in private browsing. Try a normal window.')); }
})();
