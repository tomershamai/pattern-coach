import { Chess } from '../vendor/chess.js';
import { cleanPgn, PATTERNS, NAME, explain, play, sanLine, resort, RULES_VERSION, uciOf, threatened, flipTurn } from './core.js';
import { lesson, lessonLine, lessonThreat } from './ideas.js';
import { h, sure, openModal, plural, date, toast, show, board, after, sq2, demo, judge, lineTab, fromEvent, showFit, talk, acts, mini, stopwatch, lastMove, marks, undone, drop, MISSED, glyph, moving, setMotion, setWords, fewer, flash, cheer, note as msgBox } from './ui.js';
import { recall, remember, report } from './remember.js';
import { loadBook, playHome, playFrom, leavePlay, wonGames, playWon } from './play.js';
import { BOTS } from './bot.js';
import { portrait } from './faces.js';
import { hello, react } from './says.js';
import { KEEP, pack, unpack, merge, ASK, letter, facts, post, FORM } from './share.js';
import { THEMES, PIECES, applyLook, pieceSet, swatch } from './look.js';
applyLook((() => { try { const [, theme, pieces] = JSON.parse(localStorage.getItem('pc-look')); return { theme, pieces }; } catch { return {}; } })());
import { openingsHome, nextOpening } from './openings-view.js';
import { slowDown, paceNote } from './pace.js';
import { browserEngine } from './engine.js';
import { analyseGame } from './analyse.js';
import { advance, chooseFocus, rebase, progress, queue, ranking, speedInsight, analysed, ratesFor, RULES } from './focus.js';
import { fetchGames, parsePgnFile } from './importer.js';
import { Store } from './store.js';
import { countGame, POOL, SKILLS, VERSION as SKILLS_VERSION } from './skills.js';
import { deepen } from './quiet.js';
import { toLichess, fromLichess, NETS } from './practice.js';
import { guess, loadNet } from './human.js';
import { norm } from './levels.js';
import { profileHome } from './profile.js';
import { reviewGame, results } from './review.js';
import { MARKS, markGame, VERSION as MARKS_VERSION } from './marks.js';
import { replay } from './replay.js';
import { endgameList, nextEndgame } from './endgames-view.js';
import { PLANS_OF_DAY, weakest, report as gameReport, proof, logDay, week, monday, ownHabit, answers } from './coach.js';
import { loadLibrary, loadDeep, deepSession, DEEP, buildSession, grade, fetchLichess, trainable, JUDGED } from './puzzles.js';

const $ = s => document.querySelector(s), main = $('#main'), nav = $('#nav');
const S = { store: null, user: '', games: [], items: [], library: [], focus: {}, set: {}, news: [], job: null, error: '', view: 'home' };
const VERSION = 48;
const DEFAULTS = { words: 'short', classes: ['rapid', 'blitz', 'daily'], target: 30, level: 700, partner: 'auto', strict: 'normal', strictOpen: 'calm', plan: 'short', pause: true, fast: false };

// ---------- small helpers ----------

let _engine; const engine = () => (_engine && !_engine.dead ? _engine : (_engine = browserEngine()));

// ---------- games: import and analysis ----------
const inScope = g => S.set.classes.includes(g.timeClass);
const scoped = () => S.games.filter(inScope);
function pending() {
  const s = scoped().sort((a, b) => b.endTime - a.endTime), since = S.focus.focus?.since ?? Infinity;
  const l = s.filter((g, i) => !g.analysis && !g.failed && (i < S.set.target || g.endTime > since));
  if (l.length && !s.some(g => g.analysis)) { const len = g => (g.pgn?.match(/\d+\. /g) || []).length, x = l.slice(0, 12).filter(g => g.result === 'loss' && len(g) >= 10).sort((a, b) => len(a) - len(b))[0]; if (x) return [x, ...l.filter(g => g !== x)]; }
  return l;
}
async function sync(quiet) {
  if (S.job) return; S.error = ''; S.job = { kind: 'import', n: 0 }; refresh();
  try {
    const late = [], known = new Set(S.games.map(g => g.id)), newest = Math.max(0, ...S.games.map(g => g.endTime));
    const got = await fetchGames(S.user, { want: S.set.target, classes: S.set.classes, newest, known, onKnown: x => { const g = x.theirs && S.games.find(g => g.id === x.id); if (g && g.theirs?.join() !== x.theirs.join()) { g.theirs = x.theirs; late.push(g); } }, onProgress: n => { S.job.n = n; refresh(); } });
    await S.store.putMany('games', [...got, ...late]); S.games.push(...got); await S.store.set('synced', Date.now()); S.synced = true;
    if (!got.length && !quiet) toast(late.length ? `No new games. Added the Chess.com accuracy for ${plural(late.length, 'game')}.` : S.games.length ? 'No new games since last time.' : 'No games of these types found.');
  } catch (e) {
    S.error = e.message;
    if (!S.games.length && /no player called/.test(e.message)) { const u = S.user; S.job = null; S.store = null; await remember(null); return welcome(e.message, u); }      // a typing mistake: ask again
  }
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
        if (!a) break; const { skills, ...rest } = a; g.analysis = rest; g.skills = skills;
      } catch (e) { if (_engine?.dead) throw e; g.failed = true; }
      await store.put('games', g); done++; Object.assign(S.job, { done, part: 0, total: Math.max(total, done + pending().length) }); refresh();
    }
  } catch (e) { S.error = 'The chess computer stopped working. Open the app again to continue. The games it already checked are saved.'; console.error(e); }
  document.removeEventListener('visibilitychange', vis); lock?.release?.().catch(() => {});
  const stopped = S.job.stop; S.job = null; if (!stopped) await settle(); refresh();
}
async function settle() {
  const r = advance(S.focus, scoped(), undefined, myLevel()); S.focus = r.state;
  if (S.focus.focus && S.looked === undefined) { S.looked = S.focus.focus.since; await S.store.set('looked', S.looked); }
  if (r.news.some(n => n.type !== 'focus')) { S.news = r.news; await S.store.set('news', r.news); }
  await S.store.set('focus', S.focus); compareGames();
}
// Quietly, one game at a time: your opponents' moves in the games you already have, for the Profile page.
let comparing = null, naming = null;
// Games checked by an older version: the mistakes without a name get a second look, once.
async function nameOld() {
  const store = S.store; if (!store || naming === store || S.job) return; naming = store; let n = 0;
  try {
    for (const g of scoped().filter(g => g.analysis?.events.some(e => e.pattern === 'drift' && !e.quiet)).sort((a, b) => b.endTime - a.endTime)) {
      for (const e of g.analysis.events) if (e.pattern === 'drift' && !e.quiet) { const x = await deepen(e, engine()); if (S.store !== store || S.job) return; Object.assign(e, x); n++; }
      await store.put('games', g);
    }
  } catch { /* the engine stopped: next time */ } finally { naming = null; if (n && S.store === store && !S.job) { S.focus = advance(S.focus, scoped(), undefined, myLevel()).state; await store.set('focus', S.focus); } }
}
async function compareGames() {
  await nameOld();
  const store = S.store; if (!store || comparing === store || S.job) return; comparing = store;
  const off = () => S.store !== store || !!S.job, next = () => scoped().filter(g => g.pgn && !g.uncountable).sort((a, b) => b.endTime - a.endTime).slice(0, POOL).find(g => g.skills?.v !== SKILLS_VERSION);
  try {
    let g; while (!off() && (g = next())) {
      if (document.hidden) { await new Promise(r => document.addEventListener('visibilitychange', r, { once: true })); continue; }
      try { g.skills = await countGame(g, engine(), off); } catch (e) { if (off() || _engine?.dead) break; g.uncountable = true; }
      if (S.store !== store || !S.games.includes(g)) break;
      await store.put('games', g); ctx.onCompare?.();
    }
  } finally { if (comparing === store) comparing = null; ctx.onCompare?.(); }
  markNew(store);
}
// The newest games get their marks in the background, so a brilliant move is waiting for you on the Profile page.
let marking = null;
async function markNew(store) {
  if (marking === store || S.store !== store) return; marking = store; const off = () => S.store !== store || !!S.job || !!comparing;
  try {
    const nm = await openingNames();
    for (const g of scoped().filter(g => g.analysis && g.pgn).sort((a, b) => b.endTime - a.endTime).slice(0, 10)) {
      if (g.marks?.v === MARKS_VERSION) continue; if (off()) break;
      const m = await markGame(g, engine(), nm, { people: await peopleFor(g), stopped: off }); if (!m) break; g.marks = m; await store.put('games', g); ctx.onMarks?.();
    }
  } catch { /* next time */ } finally { if (marking === store) marking = null; }
}

// ---------- navigation ----------
const VIEWS = { home: ['Focus', home], train: ['Train', trainHome], openings: ['Openings', () => openingsHome(ctx)], play: ['Play', () => playHome(ctx)], games: ['Profile', gamesView] };
// ---------- the plan of the day ----------
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const plan = () => (S.today?.day === today() ? S.today : (S.today = { day: today(), train: 0, opening: 0, game: 0 }));
function did(k) { const p = plan(); p[k] = (p[k] || 0) + 1; S.store.set('today', S.today); S.log = logDay(S.log, k); S.store.set('log', S.log); }
// What each weak skill asks for. The plan follows your own games, not a list that is the same for everybody.
const WEAK = { endgame: 'Your weakest skill: endgames', finish: 'Your weakest skill: winning won positions', opening: 'Your weakest skill: openings', attack: 'Your weakest skill: attacking', defence: 'Your weakest skill: defending', safe: 'Your weakest skill: careful moves' };
// The coach opens the day: one line that fits the moment, then the rule for the mistake in training.
function greet(rule) {
  const f = S.focus.focus, fresh = f && S.looked !== undefined && !S.job ? gameReport(scoped(), f.pattern, Math.max(S.looked, f.since)) : null, w = week(S.log, scoped(), f?.pattern), p = plan(), want = PLANS_OF_DAY[S.set.plan] || 10;
  const o = { first: !S.met, fresh, done: p.train >= want && p.game > 0 && (p.opening || p.ends || p.skill), trained: w.trained, goal: GOAL[S.set.plan] || 4, hour: new Date().getHours() }; if (!S.met && !S.job) S.store.set('met', 1);
  return h('div', { class: 'hello' }, talk(hello(o), o.first ? `Your most important rule: ${rule[0].toLowerCase()}${rule.slice(1)}` : rule, { tone: o.done || fresh?.n && fresh.clean === fresh.n ? 'good' : '' }));
}
function dayCard(pattern) {
  const box = h('section', { class: 'day' }), store = S.store, want = PLANS_OF_DAY[S.set.plan] || 10, long = want > 10, weak = weakest(S.skillset?.now);
  const lesson = (x, k, title) => x && [(plan()[k] || 0) > 0, title, x.name, () => { S.view = k === 'opening' ? 'openings' : 'train'; drawNav(); x.start(); }];
  const draw = (op, end, won) => {
    const p = plan(), two = ['attack', 'defence', 'safe'].includes(weak) && ranking(scoped()).find(r => SKILLS[weak].train?.includes(r.pattern) && r.pattern !== pattern && trainable.includes(r.pattern))?.pattern;
    const E = t => lesson(end, 'ends', t || 'One endgame'), O = t => lesson(op, 'opening', t || 'One opening variation'), novice = (myRating() || 400) < 1000 && end?.basic;
    const second = pattern === 'opening' && op ? O('Your main mistake is in the opening') : weak === 'endgame' && end ? E(WEAK.endgame) : weak === 'opening' && op ? O(WEAK.opening) : two ? [(p.skill || 0) > 0, WEAK[weak], PATTERNS[two].title, () => { did('skill'); S.view = 'train'; drawNav(); startSession(two); }] : null;
    const other = novice || !op || (end && Math.floor(Date.now() / 864e5) % 2) ? E() || O() : O();
    const rows = [
      [p.train >= want, `${want} questions about this mistake`, p.train && p.train < want ? `${p.train} of ${want} done` : long ? 'About 10 minutes' : 'About 5 minutes', () => { S.view = 'train'; drawNav(); startSession(pattern); }],
      second || other, long && (second ? other : [E(), O()].find(x => x && x[1] !== other?.[1])),
      [p.game > 0, won ? (weak === 'finish' ? WEAK.finish : 'Win a game you were winning') : 'One game with the coach', won ? `Look at your game against ${won.g.opponent} again` : 'The coach helps you check your moves', () => won ? playWon(ctx, won) : go('play')]].filter(Boolean), first = rows.findIndex(r => !r[0]);
    box.replaceChildren(h('h2', {}, first < 0 ? 'Today: all done' : 'Today'), h('ol', {}, rows.map(([ok, t, s, f], i) => h('li', {}, h('button', { class: ok ? 'did' : i === first ? 'main' : '', onclick: f }, h('i', { class: 'tick', 'aria-hidden': 'true' }, ok ? '✓' : String(i + 1)), h('span', { class: 'who' }, h('strong', {}, t), h('span', {}, ok ? 'Done' : s)))))), p.train < want ? h('button', { class: 'link quick', onclick: () => { S.view = 'train'; drawNav(); startSession(pattern, { size: 3 }); } }, 'Only 2 minutes? Do 3 questions') : '', first < 0 ? h('p', { class: 'small quiet' }, 'Well done. Now play a real game, then tap "Get new games". I will look if the mistake came back.') : '');
  };
  draw({ name: '…', start: () => go('openings') }, null, null);
  Promise.all([nextOpening(ctx), wonGames(ctx), nextEndgame(ctx)]).then(([op, won, end]) => { if (S.store === store && box.isConnected) draw(op, end, won.find(w => !w.done)); }).catch(() => {});
  return box;
}
// This week: which days you trained, and last week in a few numbers.
const GOAL = { short: 4, long: 5 };
function weekCard() {
  const f = S.focus.focus, w = week(S.log, scoped(), f?.pattern), goal = GOAL[S.set.plan] || 4, D = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], now = (new Date().getDay() + 6) % 7;
  return h('section', { class: 'week' }, h('h2', {}, 'This week'), h('ol', { class: 'days', 'aria-label': `You trained on ${plural(w.trained, 'day')} this week.` }, w.days.map((x, i) => h('li', { class: (x ? 'y' : '') + (i === now ? ' now' : '') }, h('i', { 'aria-hidden': 'true' }, x ? '✓' : ''), D[i]))), h('p', { class: 'num tell' }, w.trained >= goal ? `You trained on ${plural(w.trained, 'day')}. That was your goal for the week.` : `Goal: train on ${goal} days. You have ${w.trained}.`));
}
function lastWeek() {
  const f = S.focus.focus; if (!f) return null; const at = monday() - 36e5, from = monday(at), w = week(S.log, scoped(), f.pattern, at); if (S.weekSeen === from || (!w.trained && w.games < 3) || (!w.trained && !Object.keys(S.log || {}).length)) return null;
  const close = () => { S.weekSeen = from; S.store.set('weekSeen', from); home(); }, was = f.baseline;
  return h('section', { class: 'news weekly' }, h('h2', {}, 'Your last week'), h('ul', {}, [`You trained on ${plural(w.trained, 'day')}${w.questions ? ` and answered ${plural(w.questions, 'question')}, ${Math.round(100 * w.right / w.questions)}% of them correctly` : ''}.`, w.games && `You played ${plural(w.games, 'game')} and won ${w.won}.`, w.games && `"${PATTERNS[f.pattern].title}" happened in ${w.hit} of ${plural(w.games, 'game')}. Before training, it was ${was.inGames} of ${was.games}.`].filter(Boolean).map(t => h('li', { class: 'num' }, t))), h('button', { class: 'link', onclick: close }, 'Got it'));
}
// After new games: did it happen again? One tap shows the moment.
function reportCard() {
  const f = S.focus.focus; if (!f || S.looked === undefined || S.job) return null; const r = gameReport(scoped(), f.pattern, Math.max(S.looked, f.since)); if (!r) return null;
  const close = () => { S.looked = Math.max(...r.rows.map(x => x.g.endTime)); S.store.set('looked', S.looked); home(); }, T = PATTERNS[f.pattern].title.toLowerCase();
  const head = r.n === 1 ? (r.clean ? 'You did it! No such mistake in your new game' : 'It happened again in your new game') : r.clean === r.n ? `You did it! No such mistake in ${r.n} new games` : `${r.clean} of ${r.n} new games without this mistake`;
  return h('section', { class: 'news fresh' + (r.clean * 2 >= r.n ? '' : ' again') }, h('p', { class: 'quiet' }, `Your new games: ${T}`), h('h2', {}, head), h('ul', { class: 'fresh' }, r.rows.slice(0, 5).map(({ g, e }) => h('li', {}, h('i', { class: e ? 'bad' : 'ok', 'aria-hidden': 'true' }, e ? '✕' : '✓'), h('span', {}, `Against ${g.opponent}`), e ? h('button', { class: 'link', onclick: () => { S.view = 'games'; drawNav(); puzzle(e, 0, 1, [], () => go('home'), null, g, () => go('home')); } }, 'Show me') : h('span', { class: 'quiet' }, 'clean')))), h('button', { class: 'link', onclick: close }, 'Got it'));
}
// ---------- an opinion about the app ----------
const version = () => facts({ log: S.log, rating: myRating(), version: VERSION, phone: matchMedia('(pointer: coarse)').matches });
async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const x = h('textarea', { style: 'position:fixed;opacity:0' }); x.value = t; (document.querySelector('dialog[open]') || document.body).append(x); x.select(); const ok = document.execCommand('copy'); x.remove(); return ok; } }
// Sends a text in the way the device offers: the share menu, or a copy to paste anywhere.
async function hand(t, said) { if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ text: t }); return true; } catch (e) { if (e.name === 'AbortError') return false; } } const ok = await copy(t); toast(ok ? said : 'The app could not copy it. Select the text and copy it yourself.'); return ok; }
function dialog(title, ...kids) { const d = h('dialog', { class: 'breathe sheet', 'aria-label': title, onclose: () => { if (msgBox.parentElement === d) (panel.open ? panel : document.body).append(msgBox); d.remove(); } }, h('h2', {}, title), ...kids, h('button', { class: 'link', onclick: () => d.close() }, 'Close')); document.body.append(d); if (openModal(d)) d.append(msgBox); return d; }
function opinion() {
  const answers = {}, box = h('textarea', { rows: 4, maxlength: 1500, 'aria-label': 'Your opinion', placeholder: 'What was good? What was confusing or boring?', oninput: () => draw() }), use = h('input', { type: 'checkbox', checked: true, onchange: () => draw() }), pre = h('pre', { class: 'letter' }), send = h('button', { class: 'main wide', disabled: true }, FORM ? 'Send' : 'Send or copy');
  const text = () => letter({ answers, text: box.value, facts: use.checked && version() }), draw = () => { pre.textContent = text(); send.disabled = !box.value.trim() && !Object.keys(answers).length; };
  const rows = ASK.map(([k, q, l]) => { const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': q }), paint = () => seg.replaceChildren(...l.map(t => h('button', { role: 'radio', 'aria-checked': String(answers[k] === t), onclick: () => { answers[k] = t; paint(); draw(); } }, t))); paint(); return [h('p', { class: 'q' }, q), seg]; });
  const d = dialog('Tell us what you think', rows, h('p', { class: 'q' }, 'Anything else?'), box, h('label', { class: 'check' }, use, 'Add how much I used the app'), h('details', {}, h('summary', {}, 'See exactly what you send'), pre), send, FORM ? null : h('p', { class: 'small quiet' }, 'Send it to the person who gave you this app.'));
  send.onclick = async () => { let ok; if (FORM) { try { ok = await post(text()); toast('Thank you! Your message is on its way.'); } catch { toast('No connection. Please try again later.'); } } else ok = await hand(text(), 'Copied. Now paste it in a message.'); if (ok) { S.asked = Date.now(); S.store.set('asked', S.asked); setTimeout(() => { d.close(); if (S.view === 'home') home(); }, 900); } }; draw();
}
// After three days of training, once.
function askCard() {
  if (S.asked || Object.keys(S.log || {}).length < 3) return null;
  return h('section', { class: 'news' }, talk('May I ask you two short questions?', 'Your answers help to make this app better.'), h('div', { class: 'row' }, h('button', { class: 'main', onclick: opinion }, 'Yes'), h('button', { class: 'link', onclick: () => { S.asked = 1; S.store.set('asked', 1); home(); } }, 'No, thanks')));
}

// ---------- the same progress on two devices ----------
async function moveOut() { const kv = {}; for (const k of KEEP) kv[k] = await S.store.get(k); return pack({ app: 'pattern-coach', user: S.user, items: S.items, level: S.set.level, kv }); }
async function moveCode(t) {
  const x = await unpack(t); if (S.job) throw new Error('Wait until your games are checked, then try again.'); if (S.user && S.store && x.user.toLowerCase() !== S.user.toLowerCase()) throw new Error(`This code belongs to ${x.user}. Here you play as ${S.user}.`);
  const fresh = !S.store; if (fresh) await openUser(x.user); const kv = {}; for (const k of KEEP) kv[k] = await S.store.get(k);
  const m = merge({ items: S.items, kv }, x); await S.store.putMany('items', m.items); for (const k of KEEP) if (m.kv[k] !== undefined) await S.store.set(k, m.kv[k]); if (m.level) await S.store.set('settings', { ...S.set, level: m.level }); await S.store.set('met', 1);
  await openUser(S.user); go('home'); const n = m.news; toast(n.answers || n.openings || n.ends || n.days ? `Your progress is here now: ${[n.answers && plural(n.answers, 'question'), n.openings && plural(n.openings, 'opening variation'), n.ends && plural(n.ends, 'endgame')].filter(Boolean).join(', ') || plural(n.days, 'day')}.` : 'Both devices already have the same progress.'); if (fresh) sync();
}
function moveIn() {
  const box = h('textarea', { rows: 4, 'aria-label': 'Progress code', placeholder: 'Paste the code here' }), err = h('p', { class: 'small bad', role: 'alert' });
  const d = dialog('Get your progress', h('p', {}, 'On the other device, open Settings and tap "Copy my progress". Send that text to yourself, then paste it here.'), box, err, h('button', { class: 'main wide', onclick: async () => { err.textContent = ''; try { await moveCode(box.value); d.close(); } catch (e) { err.textContent = e.message; } } }, 'Add this progress'));
}
// Before and after, in two bars.
// One screen that says what this app does for you: your mistake, and how often it happens now.
function story() {
  const f = S.focus.focus; if (!f) return; const P = PATTERNS[f.pattern], was = f.baseline, now = ratesFor(analysed(scoped()).filter(g => g.endTime > f.since).slice(-RULES.window), f.pattern), q = answers(S.log), pc = ([k, n]) => Math.round(100 * k / n), enough = now.games >= 5;
  const bar = (t, [k, n], c, unit) => [h('dt', {}, t), h('dd', {}, h('span', { class: 'meter' }, h('i', { class: c, style: `width:${Math.max(2, pc([k, n]))}%` })), h('b', { class: 'num' }, unit ? `${pc([k, n])}%` : `${k} of ${n}`))], all = S.games.filter(g => g.analysis).length;
  dialog('Your progress', h('p', { class: 'habit' }, P.title), h('section', { class: 'proof flat' }, h('h3', {}, 'Games with this mistake'), h('dl', {}, bar('Before', [was.inGames, was.games], 'them'), enough ? bar('Now', [now.inGames, now.games], 'you') : null), enough ? null : h('p', { class: 'small quiet' }, `Play ${plural(5 - now.games, 'more new game')}, and you will see your first result here.`)),
    q && h('section', { class: 'proof flat' }, h('h3', {}, 'Correct answers in training'), h('dl', {}, bar('At first', q.was, 'them', 1), bar('Now', q.now, 'you', 1)), h('p', { class: 'small quiet' }, 'The questions also get harder when you answer well.')),
    S.focus.cleared?.length ? h('p', {}, `Mistakes you beat: ${S.focus.cleared.map(c => PATTERNS[c.pattern].title.toLowerCase()).join(', ')}.`) : null,
    h('h3', {}, 'Why this works'), h('p', {}, `A review of one game shows what went wrong in that game. I looked at ${plural(all, 'game')} of yours together, so you see the mistake that keeps coming back. You train that one until it is gone.`));
}
function proofCard(f, games) {
  const p = proof(f.baseline, games, f.pattern, f.since, myLevel()); if (!p) return null; const pc = x => Math.round(100 * x), bar = (t, [k, n, x], c) => [h('dt', {}, t), h('dd', {}, h('span', { class: 'meter' }, h('i', { class: c, style: `width:${Math.max(2, pc(x))}%` })), h('b', { class: 'num' }, `${k} of ${n}`))];
  return h('section', { class: 'proof' }, h('h2', {}, p.sure ? 'It is working' : p.better ? 'Fewer so far' : 'Is it working? Not yet'), h('dl', {}, bar('Before', p.was, 'them'), bar('Now', p.now, 'you')), h('p', { class: 'small quiet' }, p.sure ? 'You make this mistake much less often now. This is probably not luck.' : p.better ? 'That is a good sign, but a mistake also gets rarer by itself sometimes. I will tell you when I am sure.' : 'Keep training. It usually takes more than a few games.'));
}
// What the other screens need from here.
const myRating = () => { const r = scoped().filter(g => g.rating > 0).sort((a, b) => b.endTime - a.endTime).slice(0, 20).map(g => /lichess/.test(g.url) ? fromLichess(g.rating) : g.rating).sort((a, b) => a - b); return r.length ? r[r.length >> 1] : null; };
const ctx = { did, rating: () => myRating(), comparing: () => !!comparing, train: p => { S.view = 'train'; drawNav(); startSession(p); scrollTo(0, 0); }, older: async () => { S.set.target += 30; await S.store.set('settings', S.set); go('home'); await sync(); }, focus: () => S.focus.focus?.pattern, S, engine, go: (...a) => go(...a), setView: v => { S.view = v; drawNav(); }, scoped, analysed, review: (...a) => gameView(...a), replay: (g, ply) => replay(g, { ply, back: g.back, explain: x => gameView(g, x) }), playFrom: o => { leavePlay(); S.view = 'play'; drawNav(); playFrom(ctx, o); } };
let enterT; function enter() { if (!moving()) return; main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); clearTimeout(enterT); enterT = setTimeout(() => main.classList.remove('enter'), 700); }
// Settings open over the page you are on, so nothing is lost.
const panel = h('dialog', { id: 'panel', 'aria-label': 'Settings' }); document.body.append(panel);
const gear = h('button', { id: 'gear', 'aria-label': 'Settings', title: 'Settings', onclick: () => openSettings() }, glyph('settings', 23)); document.body.append(gear); addEventListener('scroll', () => gear.classList.toggle('over', scrollY > 24), { passive: true });
let partnerThen;
panel.addEventListener('close', () => { document.body.append(msgBox); panel.replaceChildren(); if (S.store && S.set.partner !== partnerThen && !main.matches('.fit')) ctx.redraw?.(); });
panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
function openSettings() { if (!S.store) return; partnerThen = S.set.partner; settings(); if (!panel.open) openModal(panel); panel.append(msgBox); panel.scrollTop = 0; }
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
function refresh() { if (S.view === 'home' && S.store) home(); else if (panel.open && S.store && !S.job) { const y = panel.scrollTop; settings(); panel.append(msgBox); panel.scrollTop = y; } else paintBar(); }
function paintBar() { const b = $('#jobbar'); if (b && S.job?.kind === 'analyse') b.style.width = (100 * (S.job.done + (S.job.part || 0)) / S.job.total) + '%'; }

function statusLine() {
  const j = S.job;
  if (j?.kind === 'import') return h('div', { class: 'status' }, h('span', { class: 'quiet' }, `Getting your games… ${j.n || ''}`));
  if (j) return h('div', {}, h('div', { class: 'status', style: 'margin-bottom:0' }, h('span', { class: 'num' }, `Checking ${Math.min(j.done + 1, j.total)} of ${j.total}`), h('button', { class: 'link', onclick: () => { j.stop = true; toast('Stopping. The games already checked are saved.'); } }, 'Stop')), h('div', { class: 'bar' }, h('b', { id: 'jobbar', style: `width:${100 * (j.done + (j.part || 0)) / j.total}%` })), h('p', { class: 'small quiet keep' }, 'Keep the app open while it works.'));
  const n = pending().length;
  return h('div', { class: 'status' }, h('span', { class: 'quiet num' }, n ? `${plural(n, 'game')} to check` : `${plural(analysed(scoped()).length, 'game')} checked`), h('button', { onclick: () => n ? analysePending() : sync() }, n ? 'Continue' : 'Get new games'));
}

// ---------- first run ----------
function welcome(msg, typed = '') {
  if (panel.open) panel.close(); nav.hidden = gear.hidden = true; const inp = h('input', { type: 'text', id: 'u', value: typed || null, autocapitalize: 'none', autocomplete: 'username', spellcheck: 'false', required: true });
  show(h('h1', {}, 'Find the mistake that makes you lose games'), h('div', { class: 'hello' }, talk('Hi, I am your coach', 'I show you one mistake from your games in less than a minute.', { big: true })), msg && h('div', { class: 'err' }, msg),
    h('form', { onsubmit: async e => { e.preventDefault(); const u = inp.value.trim(); if (!/^[\w-]{2,40}$/.test(u)) return toast('Enter your Chess.com username: letters, numbers, - or _.'); navigator.storage?.persist?.().catch?.(() => {}); await openUser(u); go('home'); sync(); } },
      h('label', { for: 'u' }, 'Your Chess.com username'), inp, h('button', { class: 'main wide' }, 'Show me my first mistake')), h('p', { class: 'small quiet' }, 'No password. The app only reads your public games.'), h('p', {}, h('button', { class: 'link', onclick: () => moveIn() }, 'I use this app on another device')));
  main.classList.add('solo');
}
async function openUser(u) {
  S.store = await Store.open(u); S.user = u; await remember(u);
  [S.games, S.items] = await Promise.all([S.store.all('games'), S.store.all('items')]);
  S.today = await S.store.get('today'); S.set = { ...DEFAULTS, ...(await S.store.get('settings')) }; setMotion(S.set.motion); setWords(S.set.words); applyLook(S.set); S.focus = (await S.store.get('focus')) || {}; S.news = (await S.store.get('news')) || []; S.skillset = (await S.store.get('skillset')) || null; S.error = ''; S.log = (await S.store.get('log')) || {}; S.weekSeen = await S.store.get('weekSeen'); S.looked = S.focus.focus ? (await S.store.get('looked')) ?? Math.max(S.focus.focus.since, ...S.games.filter(g => g.analysis).map(g => g.endTime)) : undefined; if (S.looked !== undefined) await S.store.set('looked', S.looked); S.first = null; S.met = await S.store.get('met'); S.asked = await S.store.get('asked'); S.synced = !!(await S.store.get('synced'));
  if ((await S.store.get('rules')) !== RULES_VERSION) {       // sorting rules improved: re-sort saved games, no engine needed
    const done = S.games.filter(g => g.analysis);
    for (const g of done) g.analysis.events = g.analysis.events.map(resort);
    if (done.length) { await S.store.putMany('games', done); const r = advance(rebase(S.focus, scoped()), scoped(), undefined, myLevel()); S.focus = r.state; await S.store.set('focus', S.focus); S.news = [{ type: 'resorted' }, ...r.news]; await S.store.set('news', S.news); }
    await S.store.set('rules', RULES_VERSION);
  }
  if (!S.set.motion && fewer() && !(await S.store.get('motionTold'))) { S.news = [...S.news, { type: 'still' }]; await S.store.set('news', S.news); await S.store.set('motionTold', 1); }
}

// ---------- focus screen ----------
function newsBox() {
  if (!S.news.length) return null; const by = t => S.news.filter(n => n.type === t && n.pattern).map(n => PATTERNS[n.pattern].title);
  const lines = [S.news.some(n => n.type === 'still') && 'Animations are off, because this device asks all apps to use fewer animations. You can turn them on in Settings.', S.news.some(n => n.type === 'resorted') && 'The app now names your mistakes more exactly. You do not need to check your games again.', by('cleared').length && `Well done! You now make this mistake much less often: ${by('cleared').join(', ')}.`, by('returned').length && `You make this mistake often again, so it is back in your list: ${by('returned').join(', ')}.`, by('focus').length && `Now you train this mistake: ${by('focus')[0]}.`].filter(Boolean);
  return h('div', { class: 'news' }, lines.map(l => h('p', {}, l)), h('button', { class: 'link', onclick: () => { S.news = []; S.store.set('news', []); home(); } }, 'Got it'));
}
// The clearest one of your latest games: a reason with a name that shows within a move or two.
function example(pattern, k) {
  let best = null; analysed(scoped()).slice(-RULES.window).reverse().forEach((g, i) => { for (const e of g.analysis.events) if (e.pattern === pattern) { const l = lesson(e), s = l.bad ? l.badShow : l.goodShow, v = e.loss + (s?.cue ? 40 : 0) + (s?.cue && !s.step ? 30 : 0) + (k && s?.cue === k ? 60 : 0) - (l.soft ? 40 : 0) - 2 * i; if (!best || v > best.v) best = { g, e, v }; } }); return best;
}
function patternList(rows) {
  const max = Math.max(...rows.map(r => r.costPerGame), 1);
  return h('ul', { class: 'list' }, rows.map(r => h('li', {}, h('button', { class: 'item', onclick: () => patternView(r.pattern) }, h('strong', {}, PATTERNS[r.pattern].title), h('span', { class: 'r num' }, `in ${r.inGames} of ${r.games} games`), h('div', { class: 'cost', style: `width:${100 * r.costPerGame / max}%` })))));
}
// The part that is only about you: a mistake you make more often than your level does.
function habitCard(x) {
  const P = PATTERNS[x.pattern], usual = Math.max(1, Math.round(x.normal));
  return h('section', { class: 'habitcard' }, h('p', { class: 'quiet' }, 'Your own habit'), h('h2', {}, P.title), h('p', { class: 'num' }, `You did this in ${x.inGames} of ${x.games} games. For other players of your level, it is about ${usual} of ${x.games}.`), h('div', { class: 'row' }, h('button', { onclick: () => ctx.train(x.pattern) }, 'Train this'), h('button', { class: 'link', onclick: () => patternView(x.pattern) }, 'See my examples')));
}
// What exactly goes wrong inside a big group of mistakes. Only said when one kind clearly leads.
const HEAD = { walked_into_tactic: { fork: 'Allowing forks', discovered: 'Allowing discovered attacks', defender: 'Losing your protectors', loose: 'Leaving pieces without protection', cheap: 'Letting small pieces attack big ones', skewer: 'Allowing skewers' }, missed_tactic: { fork: 'Missing forks', discovered: 'Missing discovered attacks', defender: 'Missing a weak protector', loose: 'Missing unprotected pieces', cheap: 'Missing attacks with small pieces', skewer: 'Missing skewers' } };
const KIND = { fork: 'a fork (one piece attacks two)', discovered: 'a discovered attack (a piece moves away, and the piece behind it attacks)', defender: 'a protector that was taken or pushed away', loose: 'a piece without protection', cheap: 'a small piece that attacked a bigger one', skewer: 'a skewer (two pieces on one line)' };
function closer(pattern, games) {
  if (!['walked_into_tactic', 'missed_tactic'].includes(pattern)) return null;
  const ev = analysed(games).slice(-RULES.window).flatMap(g => g.analysis.events.filter(e => e.pattern === pattern)), n = {}; for (const e of ev) { const l = lesson(e), k = (pattern === 'missed_tactic' ? l.goodShow : l.badShow)?.cue; if (KIND[k]) n[k] = (n[k] || 0) + 1; }
  const [k, c] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] || []; return c >= 4 && c / ev.length >= .25 ? { k, text: `In ${c} of your last ${ev.length} mistakes of this kind, it was ${KIND[k]}.` } : null;
}
function home() {
  S.view = 'home'; const games = scoped(), a = analysed(games), f = S.focus.focus;
  const top = [h('div', { class: 'head' }, statusLine()), S.error && h('div', { class: 'err' }, S.error), newsBox()];
  if (!f) {
    if (S.synced && !games.length && !S.job && !S.error) return show(top, noGames());
    const rows = ranking(games), need = RULES.minGames - a.length, one = firstMoment(a);
    return show(top, h('h1', {}, one ? 'Your first mistake is ready' : a.length || S.job ? 'Looking for your first mistake' : 'No games checked yet'),
      one ? firstCard(one) : h('p', { class: 'quiet' }, !a.length ? (S.job ? 'This takes a few seconds.' : 'Get your games from Chess.com, or add a PGN file in Settings.') : S.job ? '' : need > 0 ? `The app chooses your training after ${RULES.minGames} games.` : 'You do not repeat one big mistake now. That is good! Play more games, then check again.'),
      rows.length > 1 && a.length > 2 ? [h('h2', {}, 'Your mistakes so far'), patternList(rows.slice(0, 4))] : null);
  }
  const P = PATTERNS[f.pattern], pr = progress(f, games, undefined, myLevel()), since = a.filter(g => g.endTime > f.since), was = f.baseline;
  const cells = Array.from({ length: Math.max(pr.need, Math.min(40, since.length)) }, (_, i) => { const g = since.slice(-40)[i]; if (!g) return h('i'); const bad = g.analysis.events.some(e => e.pattern === f.pattern); return h('i', { class: bad ? 'bad' : 'ok' }, bad ? '✕' : '✓'); });
  const lv = myLevel(), habit1 = ownHabit(games, lv, (S.focus.cleared || []).map(c => c.pattern)), mine = habit1?.pattern === f.pattern, norm1 = lv && norm(f.pattern, lv), kinds = closer(f.pattern, games), ex = example(f.pattern, kinds?.k), usual = norm1 && Math.round(norm1.mu * was.games), more = usual && was.inGames >= usual * 1.3, less = usual && was.inGames < usual * .85;
  // What the number means for you. Honest when the mistake is simply the normal one for your level.
  const means = usual == null || !was.games ? null : `It happened in ${was.inGames} of ${plural(was.games, 'game')}. ${mine ? `For players of your level, about ${usual} is normal, so this one is really yours.` : more ? `That is more than normal for your level (about ${usual}).` : less ? `For players of your level, about ${usual} is normal. You are already better at it, and it still costs you the most.` : 'That is normal for your level. It decides most games there, so if you fix it, you move up.'}`;
  const say = `${plural(pr.games, 'new game')}, ${pr.now.inGames} with this mistake.`, next = queue(games, S.focus).filter(r => r.pattern !== habit1?.pattern), sp = speedInsight(games), rep = reportCard();
  const b = ex && board(ex.e.fen, { color: ex.g.color, label: 'Example from your own game' }); if (b) marks(b, ex.e.fen, lastMove(ex.g, ex.e.ply));
  show(top, lastWeek(), rep, askCard(), h('div', { class: 'split' },
    h('div', {}, h('p', { class: 'quiet', style: 'margin:0' }, mine ? 'Your own habit' : 'This costs you the most games'), h('h1', {}, kinds ? HEAD[f.pattern][kinds.k] : P.title), kinds && h('p', { class: 'quiet', style: 'margin:-6px 0 10px' }, `Part of: ${P.title.toLowerCase()}`), greet(P.habit), !kinds && P.what && !strong() && h('p', { class: 'small quiet what' }, P.what), kinds && h('p', { class: 'tell num' }, kinds.text), means && h('p', { class: 'tell num' }, kinds ? means.replace(/^It happened/, 'All of them together: it happened') : means), dayCard(f.pattern), h('button', { class: 'wide story', onclick: story }, 'See your progress'), habit1 && !mine && habitCard(habit1), b && [h('h2', {}, 'An example from your games'), h('div', { class: 'stack' }, b.el, h('div', { class: 'under' }, demo(b, fromEvent(ex.e), { auto: false }))), h('button', { class: 'link', onclick: () => patternView(f.pattern) }, `See all ${was.count} times you made this mistake`)]),
    h('div', { class: 'under' }, weekCard(), proofCard(f, games),
      h('h2', {}, 'Your new games'), h('div', { class: 'rank', role: 'img', 'aria-label': say }, cells), h('p', { class: 'small quiet key' }, h('i', { class: 'ok' }, '✓'), 'without this mistake', h('i', { class: 'bad' }, '✕'), 'with it'), h('p', { class: 'num tell' }, !pr.games ? 'Play new games. Then tap "Get new games" at the top, and I will look if it happened again.' : pr.enough ? 'You still make this mistake too often, so keep training it.' : `${plural(pr.need - pr.games, 'more game')} until the app checks if you are ready for the next mistake.`),
      insights(sp), next.length ? [h('h2', {}, 'The next mistakes to train'), patternList(next.slice(0, 4))] : null,
      S.focus.cleared?.length ? [h('h2', {}, 'Mistakes you beat'), h('ul', { class: 'beat' }, S.focus.cleared.map(c => { const n = ratesFor(a.filter(g => g.endTime <= c.at).slice(-RULES.checkGames), c.pattern); return h('li', {}, h('strong', {}, PATTERNS[c.pattern].title), h('span', { class: 'num' }, `Before: ${c.baseline.inGames} of ${c.baseline.games} games. At the end: ${n.inGames} of ${n.games}.`)); }))] : null)));
}
// Chess.com answered, but there is nothing to check: say why, and what you can do now.
function noGames() {
  const bullet = !S.set.classes.includes('bullet'), to = (t, v, c) => h('button', { class: c, onclick: () => go(v) }, t);
  return h('div', { class: 'narrow' }, h('h1', {}, 'I found no games to check'), h('p', {}, `${S.user} has no ${bullet ? 'rapid, blitz or daily' : 'normal chess'} games on Chess.com yet. ${bullet ? 'Do you play bullet? I can check those games too.' : 'Play a few games there, then tap "Get new games".'}`),
    bullet ? h('button', { class: 'main wide', onclick: async () => { S.set.classes = [...S.set.classes, 'bullet']; await S.store.set('settings', S.set); sync(); } }, 'Check my bullet games') : null,
    h('h2', {}, 'You can start without games'), h('div', { class: 'row' }, to('Learn an opening', 'openings'), to('Play a game', 'play')));
}
// The first minute: one clear mistake to solve, while the other games are still being checked.
function firstMoment(a) { let best = null; for (const g of a) for (const e of g.analysis.events) { const l = lesson(e), v = e.loss + (l.good && !l.soft ? 30 : 0) + (['hung_piece', 'missed_capture', 'allowed_mate', 'missed_mate', 'left_undefended', 'ignored_threat'].includes(e.pattern) ? 30 : 0); if (!S.items.some(i => i.id === 'own:' + e.id) && (!best || v > best.v)) best = { g, e, v }; } return S.first ? (best && { ...S.first }) : (S.first = best); }
function firstCard({ g, e }) {
  const b = board(e.fen, { color: g.color, label: 'Your position' }), go1 = () => { S.view = 'games'; drawNav(); puzzle(e, 0, 1, [], () => { S.first = null; go('home'); }, null, g, () => go('home')); }; marks(b, e.fen, lastMove(g, e.ply));
  return h('section', { class: 'first' }, h('p', {}, `You played ${play(new Chess(e.fen), e.uci).san} against ${g.opponent}. Can you find something better?`), h('div', { class: 'peek' }, b.el), h('button', { class: 'main wide', onclick: go1 }, 'Try it'), h('p', { class: 'small quiet' }, S.job ? 'I am still checking your other games. You can play this one now.' : ''));
}
function insights(s) {
  const out = [];
  if (s.badFast >= 5 && s.fastRate > s.slowRate * 1.3) out.push(`When you move in less than 3 seconds, ${Math.round(s.fastRate * 100)}% of your moves are mistakes. When you take more time, it is ${Math.round(s.slowRate * 100)}%.`);
  if (s.low >= 5 && s.low / s.events > .2) out.push(`${Math.round(100 * s.low / s.events)}% of your big mistakes happen when you have almost no time left.`);
  if (s.threw >= 3) out.push(`${plural(s.threw, 'time')} in your latest games, you were winning, but one bad move changed that.`);
  return out.length ? [h('h2', {}, 'When your mistakes happen'), out.map(t => h('p', {}, t))] : null;
}
// One mistake in a list: a small board and the reason in a few words.
function mistakeRow(g, e) {
  const t = fromEvent(e).tabs[0]; return h('span', { class: 'mrow' }, mini(e.fen, { color: g.color, move: e.uci, hit: t.show && t.key <= 1 ? t.show.hit : [] }), h('span', { class: 'who' }, h('strong', {}, t.cap), h('span', {}, `You played ${play(new Chess(e.fen), e.uci).san}.`), h('span', {}, `Against ${g.opponent}, ${date(g.endTime)}`)));
}
function patternView(p) {
  ctx.redraw = null;
  S.view = 'pattern'; drawNav();
  const games = analysed(scoped()).slice(-RULES.window), P = PATTERNS[p], ev = games.flatMap(g => g.analysis.events.filter(e => e.pattern === p).map(e => ({ g, e }))).reverse();
  show(h('button', { class: 'link', onclick: () => go('home') }, 'Back'), h('div', { class: 'narrow' }, h('h1', {}, P.title), h('p', { class: 'habit' }, P.habit),
    !P.noFocus && h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => { S.view = 'train'; drawNav(); startSession(p); } }, 'Train this'), S.focus.focus && S.focus.focus.pattern !== p && h('button', { onclick: async () => { S.focus = chooseFocus(S.focus, p, scoped()); await S.store.set('focus', S.focus); toast('You now train this mistake.'); go('home'); } }, 'Train this mistake first')),
    h('h2', {}, `In your last ${games.length} games`), ev.length ? h('ul', { class: 'list' }, ev.map(({ g, e }) => h('li', {}, h('button', { class: 'item withmini', onclick: () => { S.view = 'games'; drawNav(); gameView(g, g.analysis.events.indexOf(e)); } }, mistakeRow(g, e))))) : h('p', {}, 'You did not make this mistake.')));
  scrollTo(0, 0);
}

// ---------- games ----------
function gamesView() { show(profileHome(ctx)); compareGames(); }
// The moves people of about this level play, for the mark "Tricky". Without the file the review still works.
async function peopleFor(g) {
  const r = g.rating || 1200, l = /lichess/.test(g.url || '') ? r : toLichess(r), n = NETS.reduce((a, b) => (Math.abs(b - l) < Math.abs(a - l) ? b : a)), net = await loadNet(n).catch(() => null); if (!net) return null;
  const c = new Chess(); c.loadPgn(cleanPgn(g.pgn)); const u = c.history({ verbose: true }).map(uciOf), seen = {}; return i => seen[i] ||= guess(net, u.slice(0, i));
}
let names; const openingNames = async () => names ||= (await loadBook()).names;
// Every game can be reviewed: a mark for each move, and each mistake as a puzzle.
function gameView(g, i) {
  ctx.redraw = null; const back = g.back || gamesView, label = g.back ? 'Back' : 'Profile';
  const marksFor = async (progress, stopped) => {
    if (!g.analysis.stats && g.pgn) { const a = await analyseGame({ id: null, timeControl: '', ...g }, engine(), { cancelled: stopped, onProgress: x => progress(x / 2) }); if (!a) return null; g.analysis = { ...a, events: a.events.map(e => ({ ...e, id: null })) }; }      // a bot game: the coach may not have looked at every move
    const m = await markGame(g, engine(), await openingNames(), { people: await peopleFor(g), onProgress: x => progress(g.back ? .5 + x / 2 : x), stopped }); if (m && S.games.includes(g)) { g.marks = m; await S.store.put('games', g); } return m;
  };
  const o = { back, label, marks: marksFor, ask: puzzle };
  if (g.pgn) return i === undefined ? reviewGame(g, o) : puzzle(g.analysis.events[i], 0, 1, [], () => reviewGame(g, o), null, g, () => reviewGame(g, o));
  // Opening practice: only its mistakes, one after the other, then the same result page.
  const run = ev => { const res = [], step = k => (k < ev.length ? puzzle(ev[k], k, ev.length, res, () => step(k + 1), null, g, back) : results(ev.map(e => ({ e })), res, { retry: l => run(l.map(x => x.e)), first: [label, back] })); step(0); }; run(i === undefined ? g.analysis.events : [g.analysis.events[i]]);
}
function puzzle(e, i, n, res, next, kind, g, quit) {
  const q = { id: 'own:' + e.id, source: 'yours', pattern: e.pattern, kind: 'fix', fen: e.fen, uci: e.uci, ev: e, game: g, last: g.pgn ? lastMove(g, e.ply) : undefined }, old = S.items.find(x => x.id === q.id);
  question(q, i, n, res, e.pattern, next, { pace: [], redo: !e.id || (old && old.due > Date.now()), review: kind || (e.loss >= 20 ? 'blunder' : 'mistake'), quit });
}

// ---------- training ----------
function trainHome() {
  const f = S.focus.focus?.pattern, r = ranking(scoped()), n = p => r.find(x => x.pattern === p)?.inGames || 0;
  const rest = trainable.filter(p => p !== f).sort((a, b) => n(b) - n(a)), most = Math.max(1, ...rest.map(n));
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Train'), f ? [h('p', {}, `10 questions about your biggest mistake: ${PATTERNS[f].title.toLowerCase()}. Positions from your own games come first.`), h('button', { class: 'main wide', onclick: () => startSession(f) }, 'Start')] : h('p', { class: 'quiet' }, 'The app chooses your training after it checks enough games. Until then, choose any mistake below.'),
    f && h('button', { class: 'wide', style: 'margin-top:8px', onclick: () => startSession(f, { size: 3 }) }, '2 minutes: 3 questions'), fastRow(), strong() ? [h('h2', {}, 'Harder training'), h('ul', { class: 'list' }, Object.entries(DEEP).map(([k, [t, s]]) => h('li', {}, h('button', { class: 'item', onclick: () => startDeep(k) }, h('strong', {}, t), h('span', { class: 'r' }, '6 puzzles'), h('span', { class: 'aka' }, s)))))] : null,
    endgameList(ctx), h('h2', {}, 'Train another mistake'), h('ul', { class: 'list' }, rest.map(p => h('li', {}, h('button', { class: 'item', onclick: () => startSession(p) }, h('strong', {}, PATTERNS[p].title), h('span', { class: 'r' }, n(p) ? `in ${n(p)} of your games` : ''), h('div', { class: 'cost thin', style: `width:${100 * n(p) / most}%` })))))));
}
// Fast: no clock card, no repeats, the next question comes by itself after a right answer. The explanation waits behind "Why?".
function fastRow() {
  const box = h('div', { class: 'fastrow' }), draw = () => box.replaceChildren(h('span', {}, h('strong', { id: 'fl' }, 'Fast mode'), h('span', { class: 'small quiet' }, 'The next question comes at once. Tap "Why?" to see the reason.')), h('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!S.set.fast), 'aria-labelledby': 'fl', onclick: () => { S.set.fast = !S.set.fast; S.store.set('settings', S.set); draw(); box.querySelector('button').focus({ preventScroll: true }); } }, h('i')));
  draw(); return box;
}
const strong = () => (myRating() || 0) >= 1400;
async function startDeep(type) {
  const again = () => startDeep(type), store = S.store; if (!S.items.length) S.set.level = firstLevel(); show(h('p', { class: 'quiet' }, 'Preparing your questions…'));
  let l; try { l = await loadDeep(); } catch { return show(h('div', { class: 'err' }, 'The puzzles did not load. Check your internet connection and try again.'), h('button', { onclick: again }, 'Try again')); }
  if (S.view !== 'train' || S.store !== store) return; runSet(DEEP[type][2], deepSession(type, { items: S.items, deep: l, level: Math.max(S.set.level, firstLevel()) }), false, { title: DEEP[type][0], again });
}
// The player's rating on the Lichess scale, from the newest games.
function myLevel() {
  const r = scoped().filter(g => g.rating > 0).sort((a, b) => b.endTime - a.endTime).slice(0, 20).map(g => /lichess/.test(g.url) ? g.rating : toLichess(g.rating)).sort((a, b) => a - b);
  return r.length ? r[r.length >> 1] : null;
}
// The first questions fit the player's rating. After that, the answers decide.
const firstLevel = () => { const r = myLevel(); return r ? Math.max(600, Math.min(2400, r - 150)) : DEFAULTS.level; };
// Questions of the kind that you get wrong most come first: forks for the player who allows forks.
function sameKind(pattern) { const x = closer(pattern, scoped()); return x && (q => { const l = q.line ? lessonLine(q.fen, q.line).goodShow : lesson(q)[pattern === 'missed_tactic' ? 'goodShow' : 'badShow']; return l?.cue === x.k; }); }
async function startSession(pattern, { size = 10 } = {}) {
  if (!S.items.length) S.set.level = firstLevel();
  show(h('p', { class: 'quiet' }, 'Preparing your questions…'));
  try { if (!S.library.length) S.library = await loadLibrary(); } catch { return show(h('div', { class: 'err' }, "The puzzles did not load. Check your internet connection and try again."), h('button', { onclick: () => startSession(pattern, { size }) }, 'Try again')); }
  const hard = strong(), deep = hard ? await loadDeep().catch(() => []) : [], extra = await fetchLichess(pattern, S.set.level); if (S.view !== 'train') return;
  const qs = buildSession(pattern, { games: scoped(), items: S.items, library: S.library, extra, level: S.set.level, size, strong: hard, deep, prefer: pattern === S.focus.focus?.pattern ? sameKind(pattern) : null });
  if (!qs.length) return show(h('h1', {}, PATTERNS[pattern].title), h('p', {}, 'You finished all the questions here for today. Come back tomorrow, or choose another mistake.'), h('button', { onclick: () => go('train') }, 'Choose another'));
  runSet(pattern, qs, false, { size });
}
// One set of questions. redo: the wrong ones once more, which does not change the schedule.
function runSet(pattern, qs, redo, kind = {}) {
  const res = [], pace = []; let look = false; engine();
  const step = i => {
    if (i >= qs.length) return done(pattern, res, qs, pace, redo, kind);
    const slow = S.set.pause !== false && !S.set.fast && !S.paused && i && slowDown(pace); if (!slow) return ask(i);      // once, until the app is opened again
    S.paused = true; look = true; breathe(slow, () => ask(i));
  };
  const ask = i => { const l = look; look = false; question(qs[i], i, qs.length, res, pattern, () => step(i + 1), { pace, look: l, redo }); }; step(0);
}
const LOOK = ['Which checks can they give?', 'Which of my pieces can they take?', 'What does my move leave without protection?'];
// Quick and wrong a few times in a row: a friendly stop, not a telling-off.
function breathe({ wrong, of, sec }, go) {
  const d = h('dialog', { class: 'breathe', 'aria-labelledby': 'brh' }, talk(null, null), h('h2', { id: 'brh' }, 'Take your time'), h('p', {}, `${wrong} of your last ${of} answers were wrong, and each took only about ${plural(sec, 'second')}. You can see more than that. Look at the whole board before you answer:`), h('ol', {}, LOOK.map(t => h('li', {}, t))), h('button', { class: 'main wide', onclick: () => d.close() }, 'I will look first'), h('button', { class: 'link', onclick: () => { S.set.pause = false; S.store.set('settings', S.set); d.close(); } }, 'Do not show this again'));
  d.querySelector('.talk').replaceWith(h('div', { class: 'brf' }, talk(null, null).firstChild)); d.addEventListener('close', () => { d.remove(); if (S.view === 'train') go(); }); document.body.append(d); openModal(d);
}
function done(pattern, res, qs, pace, redo, kind = {}) {
  ctx.redraw = null;
  const ok = res.filter(Boolean).length, wrong = qs.filter((_, i) => !res[i]), note = S.set.clock !== false && !S.set.fast && paceNote(pace);
  if (ok >= Math.ceil(res.length * .8)) cheer();
  show(h('div', { class: 'narrow' }, h('div', { class: 'score', 'aria-hidden': 'true' }, res.map((x, i) => h('i', { class: x ? 'y' : 'n', style: `--i:${i}` }, x ? '✓' : '✕'))), h('h1', {}, `${ok} of ${res.length} correct`), h('p', { class: 'habit' }, PATTERNS[pattern].habit), note ? h('p', { class: 'pace' }, `When you answered in less than ${note.lim} seconds: ${note.quick[0]} of ${note.quick[1]} correct. When you took more time: ${note.slow[0]} of ${note.slow[1]} correct.`) : null, h('p', {}, wrong.length ? (redo ? 'Good that you tried again. Tomorrow you will see them once more.' : 'Try the wrong ones again now. Tomorrow you will see them once more.') : redo ? 'Now you got them all.' : 'The next questions will be a little harder.'), h('div', { class: 'row' }, wrong.length ? h('button', { class: 'main', onclick: () => runSet(pattern, wrong, true, kind) }, `Try ${wrong.length === 1 ? 'the wrong one' : `the ${wrong.length} wrong ones`} again`) : null, h('button', { class: wrong.length ? '' : 'main', onclick: kind.again || (() => startSession(pattern, { size: kind.size })) }, kind.again ? 'More puzzles' : `${kind.size || 10} more questions`), h('button', { onclick: () => go('home') }, 'Back to the start'))));
}
function question(q, i, n, res, pattern, next, o) {
  const { pace, look, redo } = o, fast = S.set.fast && !o.review, watch = stopwatch(S.set.clock !== false && !fast);
  const color = new Chess(q.fen).turn(), side = color === 'w' ? 'White' : 'Black', out = h('div', { class: 'under', 'aria-live': 'polite' });
  if (!q.last && q.game) q.last = lastMove(q.game, q.ev.ply);
  const b = marks(board(q.fen, { color, last: q.last, live: true }), q.fen, q.last); const dots = h('div', { class: 'dots', role: 'img', 'aria-label': `Question ${i + 1} of ${n}` });
  const drawDots = fresh => dots.replaceChildren(...Array.from({ length: n }, (_, k) => h('i', { class: k < res.length ? (res[k] ? 'y' : 'n') + (fresh && k === res.length - 1 ? ' new' : '') : k === i ? 'now' : '' })), watch.el || ''); drawDots(); const quit = o.quit && h('button', { class: 'link quit', onclick: o.quit }, 'Stop');
  const from = q.source === 'yours' ? o.review ? `You played ${play(new Chess(q.fen), q.uci).san} here.` : `From your game against ${q.game.opponent}, ${date(q.game.endTime)}.` : `You play ${side}.`, theirs = q.last ? ` Their last move: ${q.last[0]} to ${q.last[1]}.` : '';
  showFit(h('div', { class: 'split' }, h('div', { class: 'left' }, quit ? h('div', { class: 'qtop' }, quit, dots) : dots, b.el), out));
  if (o.review) { const set = b.set, own = after(q.fen, q.uci); b.set = (f, x = {}) => set(f, f === own ? { ...x, badge: [q.uci.slice(2, 4), o.review] } : x); }
  let closed = false;
  const say = (ask, ...x) => out.replaceChildren(talk(ask, null, { small: from + theirs }), acts(x.flat()));
  const finish = async (right, text, view, learn, shown = false) => {
    if (closed) return; closed = true; res.push(right); const row = res.length - 1 - res.lastIndexOf(!right), hi = shown && learn?.tabs[0] ? `The best move is ${learn.tabs[0].label}` : react(right, { run: right ? row : 0, miss: right ? 0 : row, own: q.source === 'yours' && q.kind === 'fix', n: i }); pace.push({ t: watch.stop(), right, shown }); if (!o.review) { did('train'); if (right) { S.log = logDay(S.log, 'right'); S.store.set('log', S.log); } } drawDots(true); view?.(); flash(b.el, right ? 'good' : 'bad');
    const old = S.items.find(x => x.id === q.id), it = redo ? null : grade(old, q.id, right); if (it) S.items = S.items.filter(x => x !== old).concat(it);
    if (!old && it) S.set.level = Math.max(400, Math.min(2700, S.set.level + (right ? 15 : -20)));
    const nb = h('button', { class: 'main next', onclick: next }, i + 1 < n ? 'Next' : 'Finish'); out.dataset.result = right ? 'good' : 'bad';
    const whole = () => out.replaceChildren(...explained());
    const explained = () => [learn?.tabs.length ? demo(b, learn, { quest: fast ? null : learn.quest, lead: learn.quest ? `${right ? 'Correct' : 'Wrong'}, it is not ${JUDGED.includes(pattern) ? 'a good move' : 'safe'}${right && row >= 3 ? `. ${row} in a row!` : ''}` : hi, buttons: [nb], from: learn.from, onFound: () => { if (!right) out.dataset.result = 'found'; }, explore: { fen: learn.at || q.fen, best: learn.at && learn.at !== q.fen ? null : (q.ev || q).best, last: q.last, engine }, hidden: learn.hidden }) : [talk(right ? hi : 'Not correct', text, { tone: right ? 'good' : 'bad' }), acts(nb)]].flat();
    // Fast mode: right or wrong, the best move, and on to the next one. A right answer moves on by itself.
    if (fast && (learn || text)) {
      const goal = learn && [...learn.tabs, ...(learn.hidden?.tabs || [])].find(x => x.kind === 'good'), go = right ? setTimeout(() => nb.isConnected && !document.querySelector('dialog[open]') && next(), 900) : 0;
      out.replaceChildren(talk(hi, right || shown && learn ? null : goal ? `The best move was ${goal.label}.` : text, { tone: right ? 'good' : 'bad' }), acts(h('button', { onclick: () => { clearTimeout(go); whole(); } }, 'Why?'), nb));
      if (!right && goal) b.set(goal.fens[0], { arrows: [[goal.mv[0], 'green']] });
    } else whole();
    out.classList.add('told'); if (it) await S.store.put('items', it); await S.store.set('settings', S.set);
  };
  const giveUp = f => h('button', { onclick: f }, 'Show best move');
  // You asked for the answer: the best move comes first. What you played stays one tap away.
  const bestFirst = l => ({ ...l, cueFor: 'good', tabs: [...l.tabs.filter(x => x.kind === 'good'), ...l.tabs.filter(x => x.kind !== 'good')] });
  // After the pop-up: five seconds in which there is only the board to look at.
  if (look) {
    let s = 5; const go5 = h('button', { class: 'main', disabled: true, onclick: () => question(q, i, n, res, pattern, next, { ...o, look: false, shown: false }) }, 'Look at the board… 5'), t = setInterval(() => { if (!go5.isConnected) return clearInterval(t); go5.textContent = --s > 0 ? `Look at the board… ${s}` : 'I looked. Ask me'; if (s <= 0) { clearInterval(t); go5.disabled = false; } }, 1000);
    b.set(q.fen, { last: q.last }); return out.replaceChildren(talk('Look first', LOOK.join(' '), { small: `You play ${side}.` }), acts(go5));
  }

  const begin = () => {
  if (q.kind === 'safe') {                      // Is this move safe?
    const san = play(new Chess(q.fen), q.uci).san, aF = after(q.fen, q.uci); b.set(q.fen, { arrows: [[q.uci, 'blue']] });
    const bad = !q.calm, J = JUDGED.includes(pattern), truth = () => bad ? explain(q) : J ? `${san} is a good move. It keeps your chance to win.` : `${san} is a safe move. Your opponent can't win anything after it.`;
    const all = bad ? fromEvent(q) : null, good = bad && all.tabs.filter(x => x.kind === 'good').map(x => ({ ...x, cue: all.cueFor === 'good' ? all.cue : null }));
    // The answer to "is it safe?" is what counts. Then the coach shows the punishment, and you go back and find something better.
    const learn = bad ? { tabs: all.tabs.filter(x => x.kind === 'bad').map(x => ({ ...x, cue: all.cueFor === 'bad' ? all.cue : null })), hidden: { ...all, tabs: good }, quest: `Find a better move than ${san}` } : null;
    const calmly = () => b.set(aF, { last: sq2(q.uci) });
    watch.start(); say(J ? `Is ${san} a good move?` : `Is ${san} safe?`, [h('button', { onclick: () => finish(!bad, truth(), calmly, learn) }, J ? 'Good' : 'Safe'), h('button', { onclick: () => finish(bad, truth(), calmly, learn) }, J ? 'Not good' : 'Not safe')]);
  } else if (q.kind === 'threat') {              // What can they win?
    const t = q.squares || threatened(q.fen) || [];
    const reveal = () => { const f = new Chess(flipTurn(q.fen)); const caps = t.map(s => f.moves({ verbose: true }).filter(m => m.to === s && m.captured)[0]).filter(Boolean); b.set(q.fen, { hit: t, arrows: caps.map(m => [uciOf(m), 'red']) }); };
    const names = t.map(s => `your ${NAME[new Chess(q.fen).get(s).type]} on ${s}`).join(' and '), truth = (t.length ? `They can win ${names}.` : 'They can not win anything. All your pieces are safe.') + (q.ev ? ' ' + explain(q.ev) : ''), learn = t.length ? threatDemo(q, t) : null;
    if (!t.length && q.ev) return question({ ...q, kind: 'fix' }, i, n, res, pattern, next, o);
    watch.start(); say('Can they win one of your pieces? Tap that piece.', h('button', { onclick: () => finish(!t.length, truth, reveal, learn) }, 'No, all are safe'));
    b.set(q.fen, { onTap: s => { if (closed) return; const p = new Chess(q.fen).get(s); if (!p || p.color !== color) return; finish(t.includes(s), t.includes(s) ? truth : `The ${NAME[p.type]} on ${s} is safe. ${truth}`, reveal, learn); } });
  } else if (q.kind === 'line') {                // Lichess puzzle with a fixed solution
    let k = 0, fen = q.fen; const L = lessonLine(q.fen, q.line), learn = { tabs: [lineTab('good', play(new Chess(q.fen), q.line[0]).san, q.fen, q.line, L.goodShow, 'The solution', L.good)], cue: L.cue };
    const reveal = () => { const l = q.line.slice(k); b.set(fen, { arrows: [[l[0], 'green']] }); };
    const answer = () => { const l = sanLine(fen, q.line.slice(k), 9), end = l.at(-1).endsWith('#') ? ' This is checkmate.' : ''; return `The best move was ${l[0]}.${l.length > 1 ? ` The next moves are ${l.slice(1).join(' ')}.` : ''}${end}`; };
    const ask = () => { say(k ? 'Good. Now find the next move.' : `Find the best move for ${side}.`, giveUp(() => { finish(false, answer(), reveal, learn, true); }));
      b.set(fen, { last: k ? sq2(q.line[k - 1]) : q.last, onMove: async u => {
        const c = new Chess(fen); const m = play(c, u);
        if (u !== q.line[k] && !c.isCheckmate()) {
          watch.stop();           out.replaceChildren(talk(null, 'Let me check…')); const at = fen, j = await judge(engine(), at, u, null).catch(() => null); if (closed) return;
          if (!j) return finish(false, `${m.san} is not the best move here. ${answer()}`, reveal, learn);
          if (j.ok) return finish(true, `${m.san} is also a good move.`, null, { tabs: [j.tab, ...learn.tabs], cue: learn.cue, at, from: 1 });
          return finish(false, `${m.san} is not the best move here.`, null, { tabs: [j.tab], at, from: 1, hidden: { ...learn, text: answer(), tabs: [lineTab('good', play(new Chess(at), q.line[k]).san, at, q.line.slice(k), k ? null : L.goodShow, 'The solution', k ? null : L.good)] } });
        }
        fen = c.fen(); k++; if (c.isCheckmate() || k >= q.line.length) return finish(true, c.isCheckmate() ? `${m.san} is checkmate.` : `${m.san} is the last move. You found them all.`, null, { ...learn, from: k });
        setTimeout(() => { if (closed) return; fen = after(fen, q.line[k]); k++; ask(); }, 350);
      } }); };
    watch.start(); ask();
  } else {                                       // Your own mistake, or a position to solve: any good move counts
    const e = q.ev || q, played = q.ev && play(new Chess(q.fen), q.uci).san, best = play(new Chess(q.fen), e.best.pv[0]).san;
    const truth = q.ev ? explain(q.ev) : ['missed_capture', 'missed_tactic', 'missed_mate', 'wrong_capture', 'endgame'].includes(q.pattern) || q.side === 'you' ? explain(q) : q.trap ? `${best} was the strongest move. ${play(new Chess(q.fen), q.uci).san} looks normal, but it has a problem.` : `${best} was the strongest move.`;
    const learn = fromEvent(q.ev || q, { reveal: !!q.ev || !!q.trap });
    const reveal = () => b.set(q.fen, { arrows: [[e.best.pv[0], 'green'], q.ev ? [q.uci, 'red'] : ['', '']] });
    const ask = remind => {
      watch.start();       say(q.ev ? `Find a better move than ${played}.` : `Find a strong move for ${side}.`, [giveUp(() => finish(false, truth, reveal, bestFirst(learn), true)), remind && h('button', { onclick: intro }, 'Show my mistake')]);
      b.set(q.fen, { onMove: async u => {
        watch.stop(); const san = play(new Chess(q.fen), u).san; b.set(after(q.fen, u), { last: sq2(u) }); out.replaceChildren(talk(null, 'Let me check…'));
        const j = await judge(engine(), q.fen, u, e.best).catch(() => null); if (closed) return;
        if (!j) return finish(false, truth, reveal, learn);
        // Only the move just chosen is explained here; the one from the game was covered first.
        const avoided = learn.cueFor === 'bad' && { fork: 'It stops the fork', skewer: 'It stops the skewer', discovered: 'It stops the discovered attack', backrank: 'It stops the checkmate' }[learn.cue?.[3]];
        const best1 = learn.tabs.filter(x => x.kind === 'good').map(x => ({ ...x, cap: x.cap === 'Best move' && avoided ? avoided : x.cap, cue: learn.cueFor === 'good' ? learn.cue : null }));
        if (j.ok) return finish(true, san === best ? `${san} is the best move here.` : `${san} is also a good move. The best move was ${best}.`, null, { ...learn, from: 1, cueFor: 'good', tabs: san === best ? best1 : [j.tab, ...best1] });
        finish(false, truth, null, { tabs: [j.tab], from: 1, hidden: { ...learn, tabs: best1, text: truth } });
      } });
    };
    // First visit to one of your own mistakes: see what went wrong, then solve it. Later visits ask straight away.
    const intro = () => {
      const x = q.ev, missed = MISSED[x.pattern];
      const tab = missed ? lineTab('bad', played, q.fen, [q.uci], { step: 0, pre: true, short: missed }) : learn.tabs[0];
      out.replaceChildren(demo(b, { tabs: [{ ...tab, say: missed ? 'Can you find the better move now?' : tab.say, cue: !missed && learn.cueFor === 'bad' ? learn.cue : null }] }, { lead: o.review ? `${MARKS[o.review].name}: you played ${played}` : `You played ${played} against ${q.game.opponent}`, explore: { fen: q.fen, best: x.best, engine }, only: true, buttons: [h('button', { class: 'main', onclick: () => ask(true) }, 'Try a move')] }));
    };
    q.ev && !fast && (o.review || !S.items.some(x => x.id === q.id)) ? intro() : ask(!!q.ev);
  }
  };
  // First their last move, then the question: some answers depend on it (en passant).
  const before = q.last && !o.shown && !fast && moving() && undone(q.fen, q.last); o = { ...o, shown: true }; if (!before) return begin();
  b.set(before); out.replaceChildren(talk('Watch their last move', `${q.last[0]} to ${q.last[1]}`)); setTimeout(() => b.el.isConnected && b.set(q.fen), 420); setTimeout(() => b.el.isConnected && begin(), 1350);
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
  const keep = (k, v, t) => { S.set[k] = v; S.store.set('settings', S.set); toast(t); };
  const pick = (key, list, cls, said) => { const box = h('div', { class: cls, role: 'radiogroup' }), draw = () => box.replaceChildren(...list.map(([v, ...x]) => h('button', { role: 'radio', 'aria-checked': String(S.set[key] === v), onclick: () => { keep(key, v, said(v)); draw(); } }, x))); draw(); return box; };
  const look = (key, label, list, art) => drop({ label, list, art, host: panel, now: () => key === 'pieces' ? pieceSet(S.set.pieces) : list.some(x => x[0] === S.set[key]) ? S.set[key] : list[0][0], pick: id => { S.set[key] = id; S.store.set('settings', S.set); applyLook(S.set); } });
  const men = id => h('span', { class: 'strip', 'data-set': id, 'aria-hidden': 'true' }, ['k lite', 'q lite', 'n lite', 'b dark', 'r dark', 'p dark'].map(c => h('i', {}, h('b', { class: `tk ${c}` }))));
  const auto = h('span', { class: 'face autoface', 'aria-hidden': 'true' }); auto.innerHTML = '<svg viewBox="0 0 96 96" width="48" height="48"><rect width="96" height="96" rx="22" fill="var(--green-wash)"/><path d="M24 34h48M24 34l11-11M24 34l11 11M72 62H24M72 62L61 51M72 62L61 73" fill="none" stroke="var(--green)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const foes = [['auto', 'Your level', 'Plays like your real opponents'], ...BOTS.map(b => [b.id, b.name, b.about, b.level])];
  panel.replaceChildren(h('div', { class: 'phead' }, h('h1', {}, 'Settings'), h('button', { class: 'main', onclick: () => panel.close() }, 'Done')), h('div', { class: 'pbody' },
    h('section', { class: 'set' }, h('h2', {}, 'What do you think of this app?'), h('p', { class: 'small quiet' }, 'Tell us what is good, what is confusing and what is missing.'), h('button', { onclick: opinion }, 'Give your opinion')),
    h('section', { class: 'set' }, h('h2', {}, 'Phone and computer'), h('p', { class: 'small quiet' }, 'Your progress is saved only on this device. To continue on another one, copy your progress here, send the text to yourself, and paste it there. Nothing is lost on either device.'), h('div', { class: 'row' }, h('button', { disabled: !!S.job, onclick: async () => hand(await moveOut(), 'Copied. Send it to yourself, then paste it on the other device.') }, 'Copy my progress'), h('button', { disabled: !!S.job, onclick: moveIn }, 'Paste my progress'))),
    h('section', { class: 'set' }, h('h2', {}, 'Your opponent'), h('p', { class: 'small quiet' }, 'You play against this opponent when you practise openings. The number is about the Chess.com rating of each one.'), drop({ label: 'Your opponent', list: foes, host: panel, art: id => id === 'auto' ? auto.cloneNode(true) : portrait(id, 48), now: () => foes.some(f => f[0] === S.set.partner) ? S.set.partner : 'auto', pick: v => keep('partner', v, v === 'auto' ? 'Your opponent now plays at your level.' : `Your opponent is now ${BOTS.find(b => b.id === v).name}.`) })),
    h('section', { class: 'set' }, h('h2', {}, 'Theme'), look('theme', 'Theme', THEMES.map(t => [t.id, t.name]), id => swatch(THEMES.find(t => t.id === id))), h('h2', { style: 'margin-top:1.4rem' }, 'Pieces'), look('pieces', 'Pieces', PIECES, men)),
    h('section', { class: 'set' }, h('h2', {}, 'Animations'), (() => { const box = h('div', { class: 'seg', role: 'radiogroup' }), draw = () => box.replaceChildren(...[['on', 'Lively'], ['calm', 'Calm'], ['off', 'Off']].map(([v, t]) => h('button', { role: 'radio', 'aria-checked': String(document.documentElement.dataset.motion === v), onclick: () => { S.set.motion = v; S.store.set('settings', S.set); setMotion(v); draw(); toast({ on: 'Lively animations are on.', calm: 'Calm animations are on.', off: 'Animations are off.' }[v]); } }, t))); draw(); return box; })(), h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'Lively: pieces swing when you move them, and a captured piece breaks apart. Calm: pieces only slide. Off: no animations. When you watch a game, you still see every move.'), fewer() && h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'This device asks all apps to use fewer animations, so they start as Off here. Your choice above always wins.')),
    h('section', { class: 'set' }, h('h2', {}, 'How much the coach explains'), pick('words', [['short', 'Short'], ['full', 'Everything']], 'seg', v => { setWords(v); return v === 'full' ? 'You now see the complete explanations.' : 'You now see short explanations.'; }), h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'Short: one or two sentences. Tap "Tell me more" to see the rest.')),
    h('section', { class: 'set' }, h('h2', {}, 'Your daily plan'), pick('plan', [['short', 'Short'], ['long', 'Long']], 'seg', v => v === 'long' ? 'Your plan is longer now.' : 'Your plan is shorter now.'), h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'Short: 10 questions, one lesson and one game, on 4 days a week. Long: 20 questions, two lessons and one game, on 5 days a week.')),
    h('section', { class: 'set' }, h('h2', {}, 'Clock in training'), (() => { const box = h('div', { class: 'seg', role: 'radiogroup' }), draw = () => box.replaceChildren(...[[true, 'On'], [false, 'Off']].map(([v, t]) => h('button', { role: 'radio', 'aria-checked': String((S.set.clock !== false) === v), onclick: () => { keep('clock', v, v ? 'The clock is on.' : 'The clock is off.'); draw(); } }, t))); draw(); return box; })(), h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'The clock shows how long you think. There is no time limit.')),
    h('section', { class: 'set' }, h('h2', {}, '"Take your time" reminder'), pick('pause', [[true, 'On'], [false, 'Off']], 'seg', v => v ? 'The reminder is on.' : 'The reminder is off.'), h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'If you answer very quickly and get it wrong a few times, the coach asks you to look at the board first. He does this once each time you open the app, and never in fast mode.')),
    h('section', { class: 'set' }, h('h2', {}, 'Fast mode in training'), pick('fast', [[true, 'On'], [false, 'Off']], 'seg', v => v ? 'Fast mode is on.' : 'Fast mode is off.'), h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'After a correct answer, the next question comes by itself. Tap "Why?" to see the reason. There is no clock.')),
    h('section', { class: 'set' }, h('h2', {}, 'When the coach stops you'), h('span', { class: 'lab' }, 'In opening practice'), pick('strictOpen', [['calm', 'Big mistakes'], ['normal', 'Mistakes'], ['strict', 'Small ones too']], 'seg', () => 'Saved.'), h('span', { class: 'lab', style: 'margin-top:14px' }, 'In bot games'), pick('strict', [['calm', 'Big mistakes'], ['normal', 'Mistakes'], ['strict', 'Small ones too']], 'seg', () => 'Saved.'), h('p', { class: 'small quiet', style: 'margin-top:8px' }, 'The coach shows you the other mistakes after the game. To play bot games without the coach, turn him off in the Play tab.')),
    h('section', { class: 'set' }, h('h2', {}, 'Player'), h('p', {}, S.user), h('button', { disabled: !!S.job, onclick: async () => { await remember(null); S.store = null; welcome(); } }, 'Switch player'), h('p', { class: 'small quiet', style: 'margin-top:8px' }, "The app saves the progress of each player separately on this device.")),
    h('section', { class: 'set' }, h('h2', {}, 'About'), h('p', { class: 'small quiet' }, 'Pattern Coach is not affiliated with Chess.com or Lichess, and they do not endorse it. It reads the public game data of Chess.com.')),
    h('section', { class: 'set' }, h('h2', {}, 'Which games to use'), Object.entries(names).map(([k, t]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: S.set.classes.includes(k), disabled: !!S.job, onchange: async e => { const c = new Set(S.set.classes); e.target.checked ? c.add(k) : c.delete(k); if (!c.size) { e.target.checked = true; return toast('Keep at least one type.'); } S.set.classes = [...c]; await S.store.set('settings', S.set); toast('Saved. Get new games from the Focus tab.'); } }), t)), h('p', { class: 'small quiet' }, 'Bullet games are off at first, because many mistakes there happen only because you must play fast.')),
    h('section', { class: 'set' }, h('h2', {}, 'Add games from a file'), h('p', { class: 'small quiet' }, "Use this if the app can't reach Chess.com. Download your games from Chess.com as a PGN file, then choose that file here."), pgn, h('button', { disabled: !!S.job, onclick: () => pgn.click() }, 'Choose PGN file')),
    h('section', { class: 'set' }, h('h2', {}, 'Backup'), h('p', { class: 'small quiet' }, 'A backup file holds everything, also your checked games. If you restore it, it replaces all progress on that device.'), bak, h('div', { class: 'row' }, h('button', { onclick: async () => { const u = URL.createObjectURL(new Blob([JSON.stringify(await S.store.backup())], { type: 'application/json' })); h('a', { href: u, download: `pattern-coach-${S.user}.json` }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); } }, 'Save backup'), h('button', { onclick: () => bak.click() }, 'Restore backup'))),
    h('section', { class: 'set' }, h('h2', {}, 'Start over'), h('button', { class: 'danger', disabled: !!S.job, onclick: e => sure(e.currentTarget, { ask: `Delete all games and progress for ${S.user} on this device? You cannot undo this.`, no: 'Keep everything', yes: 'Delete', act: async () => { await S.store.clear(); await openUser(S.user); go('home'); } }) }, 'Delete everything on this device')),
    h('section', { class: 'set small quiet' }, h('p', {}, 'The chess computer Stockfish finds your mistakes. The app names them with fixed rules, so sometimes a name can be wrong. The puzzles come from the public Lichess database. This app does not belong to Chess.com or Lichess.'), h('p', {}, `Saved-data check: ${report()}`), h('p', {}, h('a', { href: 'LICENSES.txt' }, 'Licences')))));
}

// ---------- start ----------
(async () => {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch?.(() => {});
  try { const u = await recall(); if (!u) return welcome(); await openUser(u); go('home'); setTimeout(compareGames, 4000); const last = await S.store.get('synced'); if (!last || Date.now() - last > 6 * 3600e3) sync(true); else if (pending().length) analysePending(); }
  catch (e) { console.error(e); show(h('h1', {}, "The app couldn't start"), h('p', {}, 'Your browser may not let the app save data. This often happens in private browsing. Try a normal window.')); }
})();
