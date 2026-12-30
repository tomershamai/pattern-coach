// Weight and momentum for the pieces. A held piece dangles from your finger; a moving piece stops dead and swings into place.
// Only ::before is turned (the picture), never the piece itself, so squares, taps and drags stay exact.
const lively = () => document.documentElement.dataset.motion === 'on';
const at = (cg, sq) => [...cg.state.dom.elements.board.children].find(e => e.tagName === 'PIECE' && e.cgKey === sq && !e.classList.contains('fading'));
const run = (el, frames, o) => { try { return el.animate(frames, { pseudoElement: '::before', ...o }); } catch { return null; } };
const clamp = (v, m) => Math.max(-m, Math.min(m, v));

// Momentum: vx, vy say which way it was going (screen directions), power how hard it stops.
export function land(cg, sq, vx, vy, { power = 1, wait = 0, from = 0, hit = false, topple } = {}) {
  if (!lively()) return; setTimeout(() => {
    const el = at(cg, sq); if (!el) return; const len = Math.hypot(vx, vy) || 1, x = vx / len, y = vy / len, lean = (x || (y < 0 ? .35 : -.35)) * 10 * power, d = 7 * power;
    const T = (dx, dy, r, sx = 1, sy = 1) => `translate(${(dx).toFixed(1)}%, ${(dy).toFixed(1)}%) rotate(${r.toFixed(1)}deg) scale(${sx}, ${sy})`, o = { transformOrigin: '50% 86%' };
    run(el, [
      { ...o, transform: T(0, 0, from || -lean * .5, 1.04, 1.04), easing: 'cubic-bezier(.1,.7,.3,1)' },
      { ...o, transform: T(x * d, y * d, lean, 1 + Math.abs(x) * .07 * power, 1 - Math.abs(x) * .05 * power), offset: .22, easing: 'ease-in-out' },
      { ...o, transform: T(-x * d * .2, -y * d * .2, -lean * .35, 1.03, .96), offset: .52, easing: 'ease-in-out' },
      { ...o, transform: T(0, 0, lean * .1), offset: .78, easing: 'ease-in-out' }, { ...o, transform: T(0, 0, 0) }], { duration: 620 + 140 * power });
    if (hit) impact(cg, sq, x, y); if (topple) fall(cg, topple);
  }, wait);
}
// A capture: the board takes the knock and the lost piece breaks into chips.
function impact(cg, sq, x, y) {
  const wrap = cg.state.dom.elements.wrap, white = cg.state.orientation === 'white', f = sq.charCodeAt(0) - 97, r = +sq[1] - 1, col = white ? f : 7 - f, row = white ? 7 - r : r;
  wrap.animate([{ transform: 'none' }, { transform: `translate(${x * 5}px, ${y * 5}px)`, offset: .18 }, { transform: `translate(${-x * 3}px, ${-y * 3}px)`, offset: .42 }, { transform: `translate(${x}px, ${y}px)`, offset: .7 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  const box = document.createElement('div'); box.className = 'chips'; box.setAttribute('aria-hidden', 'true'); box.style.cssText = `left:${(col + .5) * 12.5}%;top:${(row + .5) * 12.5}%`;
  box.innerHTML = '<u></u>' + '<i></i>'.repeat(9); wrap.append(box); const w = wrap.clientWidth / 8;
  [...box.querySelectorAll('i')].forEach((c, i) => { const a = i / 9 * Math.PI * 2 + Math.random() * .6, d = w * (.55 + Math.random() * .6), dx = Math.cos(a) * d + x * w * .45, dy = Math.sin(a) * d + y * w * .45; c.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + w * .2}px)) rotate(${Math.random() * 500 - 250}deg) scale(.2)`, opacity: 0 }], { duration: 380 + Math.random() * 200, easing: 'cubic-bezier(.1,.8,.4,1)', fill: 'forwards' }); });
  setTimeout(() => box.remove(), 650);
}
// Checkmate: the king wobbles and goes down.
function fall(cg, sq) {
  setTimeout(() => { const el = at(cg, sq); if (!el || !lively()) return; const o = { transformOrigin: '50% 78%' };
    run(el, [{ ...o, transform: 'rotate(0)' }, { ...o, transform: 'rotate(-9deg)', offset: .16 }, { ...o, transform: 'rotate(7deg)', offset: .34, easing: 'cubic-bezier(.6,0,.9,.5)' }, { ...o, transform: 'rotate(88deg) translateY(22%) scale(.9)', offset: .7 }, { ...o, transform: 'rotate(79deg) translateY(22%) scale(.9)', offset: .82 }, { ...o, transform: 'rotate(86deg) translateY(22%) scale(.9)' }], { duration: 950, fill: 'forwards' }); }, 170);
}
export const settle = cg => { for (const e of cg.state.dom.elements.board.children) if (e.tagName === 'PIECE') e.getAnimations?.({ subtree: true }).forEach(a => a.effect?.getTiming().fill === 'forwards' && a.cancel()); };

// Compares the board before and after a change and lets whatever moved arrive with weight.
export function arrive(cg, before, last, mateKing, ms = 220) {
  if (!lively() || !last) return; const [a, b] = last, now = cg.state.pieces, was = before.get(a), is = now.get(b); if (!is || !was || now.get(a) === was || before.get(b)?.color === is.color) { if (mateKing) fall(cg, mateKing); return; }
  const s = cg.state.orientation === 'white' ? 1 : -1, vx = (b.charCodeAt(0) - a.charCodeAt(0)) * s, vy = (a[1] - b[1]) * s, dist = Math.hypot(vx, vy), took = before.get(b) || (is.role === 'pawn' && vx && !before.get(b));
  land(cg, b, vx, vy, { power: Math.min(1.25, .62 + dist * .11), wait: ms, hit: !!took, topple: mateKing });
}

// ---------- a piece in your hand ----------
export function hold(cg, box) {
  let raf = 0, ang = 0, vel = 0, px = null, el = null, last = 0; const S = { vx: 0, vy: 0, ang: 0, dragged: false };
  const loop = t => {
    const cur = cg.state.draggable.current, dt = Math.min(.034, (t - last) / 1000 || .016); last = t;
    if (cur?.started && typeof cur.element !== 'function') {
      if (el !== cur.element) { el = cur.element; el.getAnimations?.({ subtree: true }).forEach(a => a.cancel()); el.classList.add('held'); S.dragged = true; px = null; }
      const [x, y] = cur.pos, w = box.clientWidth / 8; let v = 0; if (px) { v = (x - px[0]) / dt / w; S.vx = S.vx * .6 + v * .4; S.vy = S.vy * .6 + (y - px[1]) / dt / w * .4; } px = [x, y];
      // a heavy pendulum hung from the fingertip: slow to get going, it trails behind the hand, and swings past the middle when the hand stops
      vel += (-75 * ang - 8 * vel + clamp(S.vx, 11) * 165) * dt; ang = clamp(ang + vel * dt, 32); S.ang = ang;
      el.style.setProperty('--swing', ang.toFixed(2) + 'deg');
    } else if (el) { el.classList.remove('held'); el.style.removeProperty('--swing'); el = null; }
    raf = cur || el ? requestAnimationFrame(loop) : 0;
  };
  const start = () => { if (!lively() || raf) return; ang = vel = 0; S.vx = S.vy = S.ang = 0; S.dragged = false; last = performance.now(); raf = requestAnimationFrame(loop); };
  box.addEventListener('pointerdown', start, true); return S;
}
// You let go: it drops onto the square with whatever swing it still had.
export function drop(cg, S, a, b, took) {
  if (!lively()) return; const s = cg.state.orientation === 'white' ? 1 : -1, vx = (b.charCodeAt(0) - a.charCodeAt(0)) * s, vy = (a[1] - b[1]) * s;
  if (S?.dragged) { S.dragged = false; const fast = Math.min(1, Math.hypot(S.vx, S.vy) / 9); land(cg, b, S.vx || vx, S.vy || vy, { power: .55 + fast * .6, from: S.ang, hit: took }); }
  else land(cg, b, vx, vy, { power: Math.min(1.25, .62 + Math.hypot(vx, vy) * .11), wait: 220, hit: took });
}
