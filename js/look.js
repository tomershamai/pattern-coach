// Themes and piece sets. Colours are set as CSS variables on the page, so every screen follows.
// "good" and "bad" are separate from the theme's own colour: right and wrong must read the same everywhere.
import { setScene, floor } from './scenes.js';
const T = (id, name, v, fun) => ({ id, name, fun, v });
export const THEMES = [
  T('classic', 'Classic', { ground: '#16211b', sheet: '#1f2d25', ink: '#edf2e9', soft: '#a5b5a9', rule: '#34463b', green: '#8ccb9c', 'on-green': '#10201a', 'green-wash': '#274233', edge: '#5d9a6e', light: '#d3d8bf', dark: '#64856a' }),      // the plain look from before the themes: no texture, no drawing behind the page
  T('club', 'Club green', { ground: '#16211b', sheet: '#1f2d25', ink: '#edf2e9', soft: '#a5b5a9', rule: '#34463b', green: '#8ccb9c', 'on-green': '#10201a', 'green-wash': '#274233', edge: '#5d9a6e', light: '#d3d8bf', dark: '#64856a' }),
  T('walnut', 'Walnut', { ground: '#1f1712', sheet: '#2c211a', ink: '#f5ede2', soft: '#c0ad99', rule: '#4b3a2e', green: '#e3b26c', 'on-green': '#2a1a08', 'green-wash': '#4d381f', edge: '#ab7d3f', light: '#ecd5ae', dark: '#b17c4d' }),
  T('midnight', 'Night city', { ground: '#111a28', sheet: '#1a2637', ink: '#e9eff7', soft: '#a2b3c9', rule: '#2f4058', green: '#82b8f2', 'on-green': '#0b1a2c', 'green-wash': '#1f3a5c', edge: '#4e83bd', light: '#dbe4ee', dark: '#6b8cb3' }),
  T('news', 'Newsprint', { ground: '#e7e8e4', sheet: '#f6f6f3', ink: '#1a1c1b', soft: '#4b514d', rule: '#c2c6c0', green: '#22303c', 'on-green': '#ffffff', 'green-wash': '#d2d9de', edge: '#0c141b', light: '#f1f1ec', dark: '#a9afa9', good: '#1d6b3a', 'on-good': '#ffffff', 'good-wash': '#cfe6d5', red: '#9f231a', 'red-wash': '#f3d5d1', clock: '#8a5a00', scheme: 'light', dot: '30, 40, 35' }),
  T('candy', 'Candy shop', { ground: '#2b1528', sheet: '#3b2037', ink: '#fdeff8', soft: '#d9b3cd', rule: '#5d3857', green: '#ff9fd0', 'on-green': '#3b0f2a', 'green-wash': '#642c52', edge: '#c9659b', light: '#ffe6f1', dark: '#e58db4', good: '#7fe0b0', 'on-good': '#0c2b1d', 'good-wash': '#1f4c42' }, true),
  T('sea', 'Deep sea', { ground: '#07232c', sheet: '#0e323d', ink: '#e6f7f7', soft: '#a9cdd3', rule: '#1f4f5c', green: '#5edbd0', 'on-green': '#042722', 'green-wash': '#125054', edge: '#2f9a92', light: '#d3efe9', dark: '#4a9aa3', good: '#a5e07a', 'on-good': '#15280a', 'good-wash': '#2c5236' }, true),
  T('space', 'Outer space', { ground: '#100e20', sheet: '#1c1934', ink: '#efedfb', soft: '#b0a9d4', rule: '#373160', green: '#bda6ff', 'on-green': '#1a0f3a', 'green-wash': '#3a2f6b', edge: '#8068cc', light: '#d9d3f1', dark: '#7f71b8', good: '#7be3b4', 'on-good': '#0c2a1e', 'good-wash': '#1f4a4a' }, true),
  T('pocket', 'Pocket console', { ground: '#1a2110', sheet: '#262f17', ink: '#eef5d3', soft: '#b3c088', rule: '#445228', green: '#c4d94f', 'on-green': '#1d2608', 'green-wash': '#43521a', edge: '#8c9d2d', light: '#cfdc83', dark: '#87a03f', good: '#8fe39a', 'on-good': '#0f2a14', 'good-wash': '#24502f' }, true),
  T('kyoto', 'Kyoto', { ground: '#1b1314', sheet: '#291c1d', ink: '#f8ede4', soft: '#c9b1a6', rule: '#4d3734', green: '#f0dcc0', 'on-green': '#2b1712', 'green-wash': '#55342c', edge: '#b28d68', light: '#eedfc6', dark: '#947264' }, true),
  T('hall', 'Marble hall', { ground: '#ece9e2', sheet: '#f9f7f2', ink: '#23201b', soft: '#565145', rule: '#cbc4b5', green: '#5a4212', 'on-green': '#fff9ea', 'green-wash': '#e9dfc4', edge: '#2e2107', light: '#f5f3ee', dark: '#93a79e', good: '#1d6b3a', 'on-good': '#ffffff', 'good-wash': '#cfe6d5', red: '#9f231a', 'red-wash': '#f3d5d1', clock: '#855700', scheme: 'light', dot: '30, 40, 35' }),
];
const BASE = { good: '#8ccb9c', 'on-good': '#10201a', 'good-wash': '#274233', red: '#ff9185', 'red-wash': '#4a2623', clock: '#eab755', scheme: 'dark', dot: '211, 216, 191' };
export const PIECES = [['classic', 'Classic'], ['carved', 'Ivory and ebony'], ['modern', 'Brass and steel'], ['space', 'Cosmos'], ['robots', 'Automatons'], ['gothic', 'Gothic'], ['samurai', 'Samurai'], ['medieval', 'Medieval'], ['egypt', 'Egypt'], ['deep', 'The deep'], ['cats', 'Cats']];
export const pieceSet = id => ({ bold: 'carved', googly: 'modern' })[id] || (PIECES.some(x => x[0] === id) ? id : 'classic');   // two early sets were replaced
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join(', ');
export function cssOf(t) {
  const v = { ...BASE, ...t.v }; return Object.entries(v).filter(([k]) => !['light', 'dark', 'scheme'].includes(k)).map(([k, x]) => `--${k}:${x}`).join(';') + `;--sq-light:${v.light};--sq-dark:${v.dark};--good-rgb:${rgb(v.good)};--bad-rgb:${rgb(v.red)};--rule-rgb:${rgb(v.rule)};--panel:rgba(${rgb(v.sheet)}, .9);--ground-rgb:${rgb(v.ground)};color-scheme:${v.scheme}`;
}
export function applyLook({ theme, pieces } = {}) {
  const t = THEMES.find(x => x.id === theme) || THEMES.find(x => x.id === 'club'), el = document.documentElement, p = pieceSet(pieces);
  el.style.cssText = cssOf(t); el.dataset.theme = t.id; el.dataset.pieces = p; setScene(t.id); document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.v.ground);
  try { localStorage.setItem('pc-look', JSON.stringify([el.style.cssText, t.id, p])); } catch {}   // so the next start does not flash green
}
// A corner of the board in the theme's own colours.
export function swatch(t) {
  const s = document.createElement('span'); s.className = 'swatch'; s.setAttribute('aria-hidden', 'true'); s.style.cssText = `--sq-light:${t.v.light};--sq-dark:${t.v.dark};--g:${t.v.ground};--a:${t.v.green}`;
  s.dataset.theme = t.id; s.innerHTML = `<span class="mini">${floor(t.id).replace(/id="(ht|hf|hm|p1|p2|k1|m1|m2)"/g, 'id="s$1"').replace(/url\(#(\w+)\)/g, 'url(#s$1)')}</span><span class="brd">` + ['q dark', '', 'n lite', '', 'p lite', ''].map(c => `<i>${c && `<b class="tk ${c}"></b>`}</i>`).join('') + '</span>'; return s;
}
