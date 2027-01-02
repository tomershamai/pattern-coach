# Draws the app's own piece sets into css/pieces.css.  python3 tools/pieces.py
# Every set keeps the same six outlines, so a rook always reads as a rook; costumes go on top.
import re, urllib.parse as U
src = open('js/scenes.js').read(); MEN = {k: v for k, v in re.findall(r"^  (\w+): '(<path.*?)',$", src, re.M)}
KEY = dict(pawn='p', rook='r', knight='n', bishop='b', queen='q', king='k')
FACE = dict(pawn=(22.5, 14.2, 5.6), rook=(22.5, 17, 7.4), bishop=(22.5, 20, 7.2), queen=(22.5, 24.6, 8), king=(22.5, 24.3, 8), knight=(17.8, 14.8, 5.4))
BODY = dict(white=('#ffffff', '#1b221e'), black=('#2b2f36', '#07090b'))
p = lambda d, f='none', s='none', w=1.2, x='': f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {x}/>'
c = lambda x, y, r, f, s='none', w=1: f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def body(n, col, fill=None, sw=1.7): f, s = BODY[col]; return f'<g fill="{fill or f}" stroke="{s}" stroke-width="{sw}" stroke-linejoin="round">{MEN[n]}</g>'
# ---------- sculpted sets: turned shapes, real materials, thin edges ----------
# stops of a turned surface, left edge to right edge: shade, light, middle, shade, reflected edge
MAT = dict(ivory=('#b7a587', '#fffdf6', '#efe5d0', '#b09c79', '#d2c3a4', '#3b3023'), ebony=('#0d0b0c', '#6f6564', '#2c2626', '#0b090a', '#3a3231', '#000000'),
           brass=('#8a6222', '#fff0b8', '#d9ab4e', '#7d5518', '#c79a45', '#3a2606'), black=('#101317', '#7d8894', '#2f363e', '#0b0d10', '#434c56', '#000000'),
           pearl=('#a3abb8', '#ffffff', '#e6eaf0', '#98a1b0', '#c6cdd8', '#242b38'), night=('#0b1030', '#5f6db5', '#222b5e', '#080c24', '#34408a', '#03040f'),
           steel=('#87929d', '#ffffff', '#d3dae0', '#7c8791', '#b3bdc6', '#20272e'), gun=('#13171b', '#707b86', '#2f373f', '#0d1013', '#444e58', '#000000'),
           bone=('#a49a86', '#fbf7ea', '#ddd4c0', '#968b75', '#c3b9a2', '#2b261d'), iron=('#0e0d11', '#5b5764', '#26242c', '#09080b', '#35323d', '#000000'),
           gold=('#8d6420', '#fff2c0', '#e2b551', '#85591a', '#cfa14a', '#3a2606'), bronze=('#5a3316', '#f0b98a', '#ad6b3c', '#4c290f', '#91552d', '#1d0d03'),
           jade=('#24463d', '#a5cdb9', '#5a8f7b', '#1f3d35', '#4a7a69', '#081511'))
MAT.update(lacquer=('#5e1511', '#f09a86', '#b83a2e', '#4f100d', '#8f2a20', '#1f0504'), sand=('#b39a6b', '#fff6dc', '#ead8ae', '#a98f5f', '#cdb582', '#3a2b10'), lapis=('#10245e', '#8aa8f2', '#2f55b8', '#0c1c4c', '#24449a', '#050b22'),
           basalt=('#0f1416', '#6b7d80', '#273234', '#0a0e10', '#39474a', '#000000'), abyss=('#05211f', '#6fb8ae', '#13534f', '#041a19', '#1d6a64', '#010807'), copper=('#6b2f14', '#ffcfa8', '#c9764a', '#5a2610', '#a75c36', '#1f0c03'))
def grad(i, m, sphere=False):
    a, h, d, b, e, _ = MAT[m]
    if sphere: return f'<radialGradient id="{i}" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="{h}"/><stop offset=".42" stop-color="{d}"/><stop offset="1" stop-color="{b}"/></radialGradient>'
    return f'<linearGradient id="{i}"><stop offset="0" stop-color="{a}"/><stop offset=".27" stop-color="{h}"/><stop offset=".52" stop-color="{d}"/><stop offset=".86" stop-color="{b}"/><stop offset="1" stop-color="{e}"/></linearGradient>'
M, G, S, GS = 'url(#m)', 'url(#g)', 'url(#s)', 'url(#t)'
def piece(main, trim, inner): return f'<defs>{grad("m", main)}{grad("g", trim)}{grad("s", main, 1)}{grad("t", trim, 1)}</defs>{inner}'
X = 22.5
def lathe(pts, f=M, s='#000', w=.9):   # the right-hand outline, mirrored
    n = lambda *v: ' '.join(f'{q:.2f}' for q in v); d = f'M{n(X + pts[0][0], pts[0][1])}'
    for q in pts[1:]: d += ('L' if len(q) == 2 else 'C') + n(*[X + v if i % 2 == 0 else v for i, v in enumerate(q)])
    d += f'L{n(X - pts[-1][-2], pts[-1][-1])}'
    for a, b in zip(pts[-2::-1], pts[:0:-1]):
        e = (X - a[-2], a[-1]); d += 'L' + n(*e) if len(b) == 2 else 'C' + n(X - b[2], b[3], X - b[0], b[1], *e)
    return p(d + 'z', f, s, w)
def slab(r, y, h, f=M, s='#000', rx=None, w=.9): return f'<rect x="{X - r:.2f}" y="{y}" width="{2 * r:.2f}" height="{h}" rx="{h / 2 if rx is None else rx}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def foot(r, s): return slab(r - 1.9, 33, 2.9, s=s) + slab(r - 1.3, 35.7, 1.5, G, s, .5, .7) + slab(r, 37, 3.900, s=s, rx=1.400)
def ball(y, r, s, f=S, x=X): return c(x, y, r, f, s, .9)
def stem(a, y, r, s, waist=None): return lathe([(a, y), (waist or a, y + (33 - y) * .5, r * .62, 31, r - 2.6, 33.400)], s=s)
def cross(y, k, f, s): a = 1.25 * k; b = 3.4 * k; return p(f'M{X - a} {y}h{2 * a}v{b - a}h{b - a}v{2 * a}h{a - b}v{b * 1.250}h{-2 * a}v{-b * 1.250}h{a - b}v{-2 * a}h{b - a}z', f, s, .9)
HORSE = 'M31.800 33.400C33.400 24 33.300 14.500 26 9.400L25.500 4.800 22.300 7.900C18.500 8.600 15.900 11 14.600 14.400L9.700 20.900C8.600 22.500 8.800 24.400 10.300 25.500 11.500 26.400 13 26.200 14.100 25.100L15.600 23.800C17.800 23.800 19.700 23 21.200 21.500 21.200 25.600 13.900 27.200 13.300 33.400z'
MANE = 'M26 9.400C33.300 14.500 33.400 24 31.800 33.400L28.200 33.400C29.600 25 29.400 16.500 24 11.300z'
def horse(s, line, mane=M): return p(HORSE, M, s, .95) + p(MANE, mane, s, .7) + p('M29.900 14.300l-3.200.5M31.800 18.400l-3.300.2M32.500 22.900l-3.300-.2M32.400 27.600l-3.400-.6', s=s, w=.7) + p('M21.200 21.500c1.700-1.700 2.400-3.800 2.200-6.200M12 21.900l1.500-.7M10.600 24.200l3.300-1.200', s=line, w=.8)
def eye(f, s='none'): return p('M16.300 14.500q1.700-1.900 3.700-.9-1.300 1.900-3.700.9z', f, s, .5)

# --- ivory and ebony: the classic club set, turned and carved
def carved(n, col):
    w = col == 'white'; m = 'ivory' if w else 'ebony'; s = MAT[m][5]; ln = '#6b5a3f' if w else '#a3938c'; r = dict(pawn=10.6, rook=12, knight=12.200, bishop=11.600).get(n, 12.600); o = foot(r, s)
    if n == 'pawn': o += stem(3, 20, r, s) + slab(5.6, 18.600, 2.200, s=s) + ball(13.800, 5.500, s)
    if n == 'rook': o += lathe([(6.200, 16), (5.200, 22, 6, 30, 9.400, 33.400)], s=s) + slab(7.300, 15.300, 1.900, G, s, .8, .7) + lathe([(8.700, 8), (8.700, 13), (7.600, 15.600)], s=s) + p(f'M{X - 5.200} 7.300h2.900v2.900h-2.900zM{X + 2.300} 7.300h2.900v2.900h-2.900z', '#8d7a58' if w else '#000', s, .7)
    if n == 'knight': o += horse(s, ln) + eye(s if w else '#d9b25a')
    if n == 'bishop': o += stem(3, 24, r, s) + slab(4.400, 23.400, 1.700, G, s, .7, .7) + slab(6.300, 21.300, 2.300, s=s) + lathe([(0, 6.500), (3.800, 9, 6.600, 13.200, 6.300, 16.500), (6, 19, 4.600, 20.500, 3.600, 21.400)], s=s) + ball(5.300, 1.800, s, GS) + p('M26.300 11.800l-3.300 4.300', s='#4a3c27' if w else '#000', w=1.700)
    if n == 'queen': o += stem(3.500, 23, r, s) + slab(5, 22.400, 1.700, G, s, .7, .7) + slab(7, 20.200, 2.400, s=s) + ball(5.400, 2.200, s, GS) + lathe([(1, 7.200), (4, 7.300, 5.600, 9, 6, 11)], s=s) + p(f'M{X - 8.600} 9.200q2.200 2.900 4.300.6 2.200 2.900 4.300.500 2.100 2.400 4.300-.5 2.100 2.300 4.300-.6Q{X + 5} 14.800 {X + 4.600} 20.600h-9.200Q{X - 5} 14.800 {X - 8.600} 9.200z', M, s, .95)
    if n == 'king': o += stem(3.500, 23, r, s) + slab(5, 22.400, 1.700, G, s, .7, .7) + slab(7, 20.200, 2.400, s=s) + cross(1.800, 1, G, s) + lathe([(1, 8.700), (4.600, 8.900, 6, 10, 6.600, 12)], s=s) + lathe([(7.900, 11.600), (6.400, 14, 5.200, 17, 4.700, 20.600)], s=s) + slab(8.100, 10.800, 1.800, s=s)
    return piece(m, 'gold' if w else 'gold', o)
# --- brass and black steel: plain geometry, machined
def modern(n, col):
    w = col == 'white'; m = 'brass' if w else 'black'; s = MAT[m][5]; T = 'pearl' if w else 'brass'; r = dict(pawn=9, knight=10.600).get(n, 10.600); o = slab(r, 37.200, 3.500, s=s, rx=.5)
    ring = lambda q, y: slab(q, y, 1.500, G, s, .3, .7)
    if n == 'pawn': o += lathe([(2, 19), (7.400, 37.200)], s=s) + ball(14.600, 5.600, s)
    if n == 'rook': o += lathe([(8, 9), (8, 37.200)], s=s) + ring(8, 18) + p(f'M{X - 1.800} 8.500h3.600v5.600h-3.600z', '#4d3408' if w else '#000', s, .7)
    if n == 'knight': o += p('M31.500 37.200V17L25.800 5.500l-3.600 4.700L9.800 20.800l3.200 6.300 8.700-3.300L13.600 37.200z', M, s, .95) + p('M31.500 37.200V17L25.800 5.500l-1.300 12.300 1.500 19.400z', '#000', 'none', 0, 'opacity=".28"') + p('M22.200 10.200l2.300 7.600-2.800 6M24.500 17.800L31.500 17', s=s, w=.7) + c(19.400, 15.800, 1.100, G, s, .6)
    if n == 'bishop': o += lathe([(0, 4), (4.600, 10, 7.200, 22, 7.900, 37.200)], s=s) + p('M27.200 15.600l-6 5.200', s='#4d3408' if w else '#000', w=2) + ring(7.700, 30.500)
    if n == 'queen': o += lathe([(2.700, 20), (8.600, 37.200)], s=s) + lathe([(8.700, 10), (2.700, 20.500)], s=s) + ring(3.700, 19.600) + slab(8.700, 9, 1.700, s=s, rx=.3) + ball(6.200, 2.900, s, GS)
    if n == 'king': o += lathe([(3.300, 20), (8.600, 37.200)], s=s) + lathe([(8.200, 10.500), (8.200, 14), (3.300, 20.500)], s=s) + ring(4.300, 19.600) + cross(1.900, 1.150, G, s)
    return piece(m, T, o)
# --- cosmos: pearl against midnight enamel, both with gold. The sun is the king, the moon the queen.
def space(n, col):
    w = col == 'white'; m = 'pearl' if w else 'night'; s = MAT[m][5]; r = dict(pawn=10.600, bishop=11).get(n, 12); o = foot(r, s)
    if n == 'pawn':
        o += lathe([(4.500, 21), (8.600, 22, 9, 27, 8.800, 33.400)], s=s) + p(f'M{X - 5} 25.500v7.500M{X + 5} 25.500v7.500', s=s, w=.7) + slab(5.700, 19.800, 2, G, s, .9, .7)
        if w: return piece(m, 'gold', o + ball(12.900, 7.500, s) + p('M17 12.600q0-4 5.500-4t5.500 4q0 4.600-5.500 4.600t-5.500-4.600z', '#141b2b', G, 1.100) + p('M18.900 11.700q.6-1.700 2.600-2', s='#8fa9cf', w=.9))
        a = piece(m, 'gold', o); return a.replace('</defs>', grad('j', 'jade', 1) + '</defs>', 1) + p('M22.500 20.800C17.500 18.500 14.600 14.600 14.800 10.800 15 6.800 18.200 4.500 22.500 4.500s7.500 2.300 7.700 6.300C30.400 14.600 27.500 18.500 22.500 20.800z', 'url(#j)', '#081511', .95) + p('M21.200 14.900Q17.300 14.600 16.500 10.500 20.300 11.100 21.200 14.900zM23.800 14.900Q27.700 14.600 28.500 10.500 24.700 11.100 23.800 14.900z', '#050a09')
    if n == 'knight':
        back = p('M31.500 21.500Q41.500 17 40.200 14.600 38.800 12.400 30.500 15.500', s=s, w=2.300) + p('M31.500 21.500Q41.500 17 40.200 14.600 38.800 12.400 30.500 15.500', s=G, w=1.200)
        fr = 'M31.800 21.300Q21 26.500 13 28.300 5 30 4.600 27.800 4.300 26.300 8.500 23.700'
        return piece(m, 'gold', o + back + horse(s, '#7d889b' if w else '#8d9ae0') + eye('#141b2b' if w else '#f2cf73') + p(fr, s=s, w=2.300) + p(fr, s='#d9ab4e', w=1.200) + ball(27.300, 2, s, GS, 6))
    if n == 'bishop': return piece(m, 'gold', o + p('M18.500 24Q12.500 27 12.300 34.400L18.800 31.500zM26.500 24Q32.500 27 32.700 34.400L26.200 31.500z', G, s, .9) + lathe([(0, 3), (3.900, 8, 5.300, 14, 5.300, 20), (5.300, 26, 4.300, 30, 3.400, 33.400)], s=s) + lathe([(0, 3), (2.100, 5.700, 3.300, 8.300, 4.100, 11)], G, s) + p(f'M{X} 22v11', s=s, w=1.300) + c(X, 16.300, 2.100, '#141b2b', '#d9ab4e', .9))
    if n == 'rook':
        o += lathe([(6.200, 18), (5.600, 24, 6.300, 30, 9.400, 33.400)], s=s) + lathe([(5.200, 10), (5, 4.500, 2, 3.600, 0, 3.600)], G, s) + p('M24 4.200Q26.300 6.300 26.300 10', s=s, w=1.500) + lathe([(8.700, 9.500), (8.700, 15.500), (7, 18.500)], s=s) + p(f'M{X - 5.300} 9h2.900v3h-2.900zM{X + 2.400} 9h2.900v3h-2.900z', '#8b94a5' if w else '#03040f', s, .7) + slab(7.200, 17.600, 1.500, G, s, .7, .7)
        return piece(m, 'gold', o + p(f'M{X - 1.300} 28.500v-3.400q0-1.500 1.300-1.500t1.300 1.500v3.400z', '#141b2b' if w else '#f2cf73', s, .6))
    o += stem(2.300, 27, r, s)
    if n == 'queen': return piece(m, 'gold', o + slab(4.200, 27.300, 1.900, G, s, .9, .7) + p('M27.600 3A12.900 12.900 0 1 0 35.200 20.200 10.300 10.300 0 1 1 27.600 3z', S, s, 1) + p('M26.300 3.900A11.700 11.700 0 1 0 33.600 21.200', s='#d9ab4e', w=.8) + p('M28.300 7.800l1.100 3.900 3.900 1.100-3.900 1.100-1.100 3.900-1.100-3.900-3.900-1.100 3.900-1.100z', G, s, .7))
    import math as h; ray = ''
    for i in range(16):
        a = i * h.pi / 8; R = 14 if i % 2 == 0 else 11.400; t = .135; q = lambda z, b: f'{X + z * h.sin(b):.2f} {15.800 - z * h.cos(b):.2f}'; ray += f'M{q(8, a - t)}L{q(R, a)}L{q(8, a + t)}z'
    return piece(m, 'gold', o + slab(4.200, 29, 1.700, G, s, .8, .7) + p(ray, '#dba94a', s, .7) + c(X, 15.800, 8.600, GS, s, .95) + (c(X, 15.800, 6.300, S, s, .7) + c(X, 15.800, 2.200, GS, s, .6) if w else c(X, 15.800, 7, '#070a1c', s, .6) + p('M17.200 12.900a6 6 0 0 1 7.500-2.700', s='#5f6db5', w=.9)))
# --- automatons: brushed steel against gunmetal, one thin line of light
def robots(n, col):
    w = col == 'white'; m = 'steel' if w else 'gun'; s = MAT[m][5]; T = 'black' if w else 'bronze'; lit = '#3fa9d6' if w else '#ff9a3c'; r = dict(pawn=10.400, bishop=11.400).get(n, 12.200); o = foot(r, s)
    slit = lambda y, q, h=1.900: slab(q + .9, y - .8, h + 1.600, '#0a0d10', s, 1.200, .6) + slab(q, y, h, lit, 'none', .8, 0)
    flute = lambda y, q: p(''.join(f'M{X + i * q:.2f} {y}V32.600' for i in (-2, -1, 0, 1, 2)), s=s, w=.7)
    if n == 'pawn': o += lathe([(3.800, 20), (4.200, 26, 5.500, 31, 8, 33.400)], s=s) + flute(23, 1.500) + slab(5.800, 18.700, 1.900, G, s, .5, .7) + lathe([(0, 7.200), (4.500, 7.200, 6.300, 10, 6.300, 13), (6, 18.700)], s=s) + slit(12.800, 4)
    if n == 'rook': o += lathe([(6.600, 17), (6.600, 27), (7.500, 31, 8.500, 32.500, 9.600, 33.400)], s=s) + flute(20.500, 2.200) + lathe([(9, 7.500), (9, 15), (7, 17.500)], s=s) + p(f'M{X - 5.500} 7h3v3h-3zM{X + 2.500} 7h3v3h-3z', '#59636c' if w else '#000', s, .7) + slit(12.300, 5.300, 1.500) + slab(7.200, 17.200, 1.500, G, s, .4, .7)
    if n == 'knight': o += horse(s, '#5b6670' if w else '#8c98a4', G) + p('M22.300 7.900Q18.500 12 14.600 14.400M24.500 15.500Q25 26 17.500 33', s=s, w=.8) + c(24.200, 18.200, .8, s) + c(23.300, 25, .8, s) + p('M15.800 15.400l4.600-2.200', s='#0a0d10', w=2.800) + p('M16.200 15.200l3.800-1.800', s=lit, w=1.300)
    if n == 'bishop': o += lathe([(3.200, 24), (3.600, 29, 5.500, 32, 8.800, 33.400)], s=s) + slab(5.600, 21.900, 2.300, G, s, .5, .7) + lathe([(0, 4), (4.800, 8.500, 6.600, 13, 6.500, 17), (5, 22)], s=s) + f'<rect x="{X - 1.700}" y="9" width="3.400" height="10.600" rx="1.500" fill="#0a0d10" stroke="{s}" stroke-width=".6"/><rect x="{X - .8}" y="9.900" width="1.600" height="8.800" rx=".8" fill="{lit}"/>'
    if n in ('queen', 'king'):
        o += lathe([(4.200, 24), (4.600, 29, 6, 32, 9.800, 33.400)], s=s) + flute(26.500, 1.700)
        if n == 'queen': o += p(''.join(f'M{X + a} 14L{X + a * 1.720:.2f} {y}L{X + a + 2.200 * (1 if a >= 0 else -1) * (a != 0) + (1.100 if a == 0 else 0):.2f} 14L{X + a - 1.200:.2f} 14z' for a, y in ((-5, 6), (5, 6), (-2.700, 3.600), (2.700, 3.600), (0, 2.400))), G, s, .8)
        else: o += slab(5.400, 8.200, 5, G, s, .4, .8) + slab(3.300, 6.200, 2.600, G, s, .4, .8) + cross(.9, .82, G, s)
        o += lathe([(6.800, 12.500), (7, 17.500), (4.800, 22.800)], s=s) + slab(7.300, 11.700, 1.700, s=s, rx=.4) + slit(16, 4.700) + slab(5.600, 22.500, 2, G, s, .5, .7)
    return piece(m, T, o)
# --- gothic: carved bone against black iron, hooded figures and lancet windows
def spooky(n, col):
    w = col == 'white'; m = 'bone' if w else 'iron'; s = MAT[m][5]; void = '#1a1712' if w else '#050406'; lit = '#4a4437' if w else '#ff8b2b'; r = dict(pawn=10.600, bishop=11.200).get(n, 12.200); o = foot(r, s); fold = '#7d725c' if w else '#6a6575'
    robe = lambda a, y, b: lathe([(a, y), (a + 1.200, y + 5, b - .5, 28, b, 33.400)], s=s) + p(f'M{X - a * .5:.2f} {y + 3.500}Q{X - b * .35:.2f} 27 {X - b * .55:.2f} 33M{X + a * .5:.2f} {y + 3.500}Q{X + b * .35:.2f} 27 {X + b * .55:.2f} 33M{X} {y + 5}V33', s=fold, w=.8)
    lancet = lambda y, h, q, f, x=X: p(f'M{x - q} {y + h}V{y + q * 1.700:.2f}Q{x - q} {y + q * .6:.2f} {x} {y}Q{x + q} {y + q * .6:.2f} {x + q} {y + q * 1.700:.2f}V{y + h}z', f, s, .7)
    eyes = lambda y: '' if w else c(X - 1.700, y + .3, .75, lit) + c(X + 1.700, y + .3, .75, lit)
    def hood(top, y, q): return lathe([(0, top), (q * .7, top + 2.500, q * 1.050, y - 2, q, y + 3), (q * .8, y + 7)], s=s) + p(f'M{X} {top + 4}Q{X + q * .72:.2f} {y - 1} {X + q * .5:.2f} {y + 4.500}Q{X} {y + 7} {X - q * .5:.2f} {y + 4.500}Q{X - q * .72:.2f} {y - 1} {X} {top + 4}z', void, s, .7)
    if n == 'pawn': o += robe(4.500, 19, 8.400) + hood(6.800, 13.500, 6.300) + eyes(14.900)
    if n == 'pawn': o = f'<g transform="translate(2.930 5.300) scale(.870)">{o}</g>'
    if n == 'bishop':                                                     # a cathedral spire with a cut across it, on a slim column
        o += lathe([(3, 21), (2.800, 26, 3.600, 30, 8.400, 33.400)], s=s) + p(f'M{X - 1} 24V31M{X + 1} 24V31', s=fold, w=.8) + slab(4.600, 21.600, 1.700, G, s, .7, .8) + slab(6.700, 19.300, 2.300, s=s)
        for t in (-1, 1): o += ''.join(c(X + t * x, y, 1.350, GS, s, .8) for x, y in ((3.500, 7.300), (6, 11.300), (7.100, 15.700)))
        o += lathe([(0, 1.800), (1.500, 6, 6.500, 9, 6.500, 15.500), (6.300, 17.500, 5.500, 18.700, 4.600, 19.500)], s=s) + p('M26.200 10l-6.600 6.600', s=s, w=2.900) + p('M26 10.200l-6.200 6.200', s=lit if not w else '#1a1712', w=1.300)
    if n == 'rook': o += lathe([(6.800, 16.500), (6.600, 26), (7.500, 31, 8.500, 32.600, 9.600, 33.400)], s=s) + p(f'M{X - 9} 17V9.500l2-3.700 2 3.700v2.700h3V9.500l2-3.700 2 3.700v2.700h3V9.500l2-3.700 2 3.700V17z', M, s, .95) + slab(7.800, 16.200, 1.600, G, s, .5, .7) + lancet(20.500, 9, 2.300, void if w else lit) + p(f'M{X} 21v8.500', s=s, w=.8)
    if n == 'knight': o += horse(s, fold) + p('M15.700 15.300q1.300-3 4.700-2.300 0 3.200-3 3.500z', void, s, .5) + ('' if w else c(18.200, 14.500, .95, lit)) + p('M17.500 20.500q3.200-.8 4.600-3.900M20 27q3-2.300 4.200-5.500M18.300 30.500q4.500-3 6-7.500', s=fold, w=.8)
    if n == 'queen':                                                      # narrow waist, bare shoulders, a tall ring of blades
        import math as h
        for A in (-72, -36, 0, 36, 72):
            q = h.radians(A); g = lambda R, d: f'{X + R * h.sin(q + d):.2f} {14 - R * h.cos(q + d):.2f}'; o += p(f'M{g(4, -.42)}L{g(9, -.1)} {g(12.300, 0)} {g(9, .1)} {g(4, .42)}z', G, s, .85)
        o += lathe([(4.700, 20), (6.300, 21.500, 3.400, 24, 3.200, 26), (3.800, 30, 7.500, 32, 9.900, 33.400)], s=s) + p(f'M{X - 1.300} 27.500Q{X - 2} 31 {X - 5} 33M{X + 1.300} 27.500Q{X + 2} 31 {X + 5} 33M{X} 28V33', s=fold, w=.8) + slab(3.900, 24.900, 1.900, G, s, .6, .8)
        o += lathe([(0, 7.800), (4.500, 7.800, 5.800, 11, 5.300, 15), (5, 18, 4, 20, 2.500, 21)], s=s) + lathe([(0, 10.500), (3, 10.800, 3.500, 13, 3.200, 15), (2.700, 17.500, 1.300, 18.800, 0, 19.200)], void, s, .7) + eyes(14.200)
    if n == 'king':                                                       # a heavy mantle, a closed crown and the cross
        o += lathe([(5, 20.500), (10.500, 21.500, 12, 25, 11.300, 33.400)], G, s) + lathe([(3.500, 21), (5, 26, 5.500, 30, 5.800, 33.400)], s=s) + p(f'M{X - 2} 24.500V33M{X + 2} 24.500V33', s=fold, w=.8) + p(f'M{X - 5.500} 19.800Q{X - 11.500} 20.500 {X - 11.800} 24.300 {X - 6} 26 {X} 23.600 {X + 6} 26 {X + 11.800} 24.300 {X + 11.500} 20.500 {X + 5.500} 19.800z', M, s, .9)
        o += lathe([(5.700, 12), (6.300, 16, 6, 19, 4.700, 22)], s=s) + p(f'M{X - 3.700} 14h7.400q.5 3.700-3.700 6.700-4.200-3-3.700-6.700z', void, s, .7) + eyes(15.900)
        o += p(f'M{X - 6.300} 12L{X - 7} 7.300q3 .3 4.700-1h4.600q1.700 1.300 4.700 1L{X + 6.300} 12z', G, s, .9) + slab(6.700, 10.800, 1.900, G, s, .5, .8) + cross(.7, .98, G, s)
    return piece(m, 'gold' if w else 'bronze', o)
# --- samurai: ivory with red lacquer against black lacquer with gold
def samurai(n, col):
    import math as h
    w = col == 'white'; m = 'ivory' if w else 'black'; T = 'lacquer' if w else 'gold'; s = MAT[m][5]; void = '#1c1512' if w else '#040506'; r = dict(pawn=10.600, bishop=11.200).get(n, 12.200); o = foot(r, s); ln = '#7a6848' if w else '#6b7683'
    robe = lambda a, y, b: lathe([(a, y), (a + 2, y + 5, b - .5, 28, b, 33.400)], s=s) + p(f'M{X - a * .8:.2f} {y + .8}L{X + 1.500} {y + 7.500}M{X + a * .8:.2f} {y + .8}L{X - 1.500} {y + 7.500}', s=s, w=1.100)
    if n == 'pawn': o += robe(4.600, 18.500, 8.400) + slab(7.300, 26.400, 2.200, G, s, .5, .7) + lathe([(4.200, 13), (4.200, 17, 3, 19.500, 0, 19.500)], void, s) + lathe([(0, 6.300), (2.500, 8.500, 6, 11.500, 10, 14.300), (9.200, 16)], s=s) + p(f'M{X} 6.500V15.500M{X - 1.500} 8L{X - 5} 15.500M{X + 1.500} 8L{X + 5} 15.500', s=ln, w=.7) + ball(6.400, 1.300, s, GS)
    if n == 'pawn': o = f'<g transform="translate(2.930 5.300) scale(.870)">{o}</g>'
    if n == 'rook':
        roof = lambda y, a, b, H: p(f'M{X - b} {y}H{X + b}Q{X + b + .8:.2f} {y + H * .62:.2f} {X + a} {y + H * .72:.2f}Q{X + a - .2:.2f} {y + H} {X + a - 1.700:.2f} {y + H}H{X - a + 1.700:.2f}Q{X - a + .2:.2f} {y + H} {X - a} {y + H * .72:.2f}Q{X - b - .8:.2f} {y + H * .62:.2f} {X - b} {y}z', G, s, .9) + p(''.join(f'M{X + i * b / 2.500:.2f} {y + 1}L{X + i * a / 3.300:.2f} {y + H - .6}' for i in (-2, -1, 0, 1, 2)), s=s, w=.6)
        o += lathe([(7.200, 24), (7.800, 28, 8.600, 31, 9.800, 33.400)], s=s) + p(f'M{X - 7.500} 28.600h15M{X - 3} 25v3.600M{X + 3} 25v3.600M{X} 28.600v4.500M{X - 5.500} 28.600v4.500M{X + 5.500} 28.600v4.500', s=ln, w=.7) + slab(6, 9, 11.500, s=s, rx=.3) + roof(19.300, 11, 6.400, 5) + roof(4.600, 9.600, 4.400, 5.600) + ''.join(slab_at(x, 13.300, 1.900, 3.300, void, s) for x in (X - 3.500, X, X + 3.500)) + p(f'M{X - 4.400} 4.800q-1.700-.6-1.400-2.800M{X + 4.400} 4.800q1.700-.6 1.400-2.800', s=s, w=2) + p(f'M{X - 4.400} 4.800q-1.700-.6-1.400-2.800M{X + 4.400} 4.800q1.700-.6 1.400-2.800', s='#e2b551', w=.9)
    if n == 'knight': o += horse(s, ln, G) + p('M23.200 8.600L19.500 9 15 14.400 11.300 19.800 14.300 21.300 18 17.600 21.500 15.200z', G, s, .8) + eye(void) + p('M20.200 8.700Q17 6.500 17.200 2.600 20.500 4 22.500 7.900z', '#e2b551', s, .8) + p('M20.500 26.500q4.500-1.500 8.300.500M17.800 29.700q5.500-1.700 10.600.300M22 23q3-1.300 6.800.300', s=s, w=.8)
    if n == 'bishop':                                                     # a bridge-post bud with a sword cut, on a wrapped sword handle
        o += lathe([(3.700, 20), (3.300, 25, 3.700, 29, 8.600, 33.400)], G, s) + ''.join(p(f'M{X} {y}l1.900 1.800-1.900 1.800-1.900-1.800z', M, s, .7) for y in (21, 24.700, 28.400))
        o += slab(5, 20.300, 1.500, s=s, rx=.5, w=.8) + slab(7.400, 18.300, 2.300, G, s, 1.100) + lathe([(0, 2.300), (.9, 5.300, 7, 7.300, 6.900, 12.600), (6.800, 15.700, 5, 17.300, 4, 18.300)], s=s) + p('M26.700 9.200l-4.900 5.800', s=s, w=1.800)
    if n == 'queen':                                                      # hairpins fan out like the points of a crown
        o += lathe([(4.200, 19.500), (6.500, 21, 4.300, 24, 4.200, 26), (5, 30, 8, 32, 9.900, 33.400)], s=s) + p(f'M{X - 2.500} 19.700L{X + .8} 23.300M{X + 2.500} 19.700L{X - .8} 23.300M{X - 1.500} 28Q{X - 2} 31 {X - 4.500} 33M{X + 1.500} 28Q{X + 2} 31 {X + 4.500} 33', s=s, w=.8) + slab(5.400, 23.300, 4, G, s, .8, .8)
        for A in (-68, -34, 0, 34, 68):
            q = h.radians(A); x, y = X + 11.300 * h.sin(q), 13.300 - 10.800 * h.cos(q); o += p(f'M{X} 13L{x:.2f} {y:.2f}', s=s, w=2.900) + p(f'M{X} 13L{x:.2f} {y:.2f}', s='#e2b551', w=1.400) + c(x, y, 1.750, GS if not w else '#c8453a', s, .9)
        o += lathe([(1.400, 16), (1.500, 20)], s=s, w=.7) + p(f'M{X} 6.800C{X + 4} 6.800 {X + 4} 9 {X + 6.600} 10.500 {X + 8} 13.500 {X + 5.500} 16.500 {X + 3.500} 16.500H{X - 3.500}C{X - 5.500} 16.500 {X - 8} 13.500 {X - 6.600} 10.500 {X - 4} 9 {X - 4} 6.800 {X} 6.800z', '#231a18' if w else '#1b2026', s, .9) + lathe([(2.600, 11.300), (3.900, 12.500, 3.500, 17.800, 0, 18.800)], s=s, w=.7)
    if n == 'king':                                                       # broad armour, and a cross-shaped spear head where a king wears his cross
        o += lathe([(5.500, 21), (6.500, 25, 7.500, 30, 9.700, 33.400)], s=s) + p(f'M{X - 5} 27.300q5 1.500 10 0M{X - 6.500} 30.300q6.500 1.700 13 0', s='#b83a2e' if w else '#cfa14a', w=1.200)
        for t in (-1, 1): o += p(f'M{X + t * 4.300} 20.500L{X + t * 9.500} 21.300 {X + t * 12.600} 29.500 {X + t * 6.600} 30.300z', G, s, .95) + p(f'M{X + t * 5.200} 23.700L{X + t * 10.300} 24M{X + t * 6} 27L{X + t * 11.500} 26.800', s=s, w=.8)
        o += p(f'M{X} .900L{X + 1.700} 3.300V4.700H{X + 4}L{X + 6} 5.800 {X + 4} 6.900H{X + 1.700}V11H{X - 1.700}V6.900H{X - 4}L{X - 6} 5.800 {X - 4} 4.700H{X - 1.700}V3.300z', '#e2b551', '#3a2606', .9)
        o += lathe([(4.600, 15), (4.400, 20, 3, 22.500, 0, 22.500)], void, s) + p(f'M{X - 6} 15L{X - 8.700} 20.300 {X - 5} 21 {X - 4} 16.500zM{X + 6} 15L{X + 8.700} 20.300 {X + 5} 21 {X + 4} 16.500z', G, s, .9) + p(f'M{X - 3.600} 19.300q3.600 1.600 7.200 0l-1.200 2.800q-2.400 1.200-4.800 0z', G, s, .7) + lathe([(0, 9.300), (4.300, 9.300, 6.200, 12, 6.300, 15.300)], s=s) + slab(6.900, 14.400, 2, G, s, .8, .8)
    return piece(m, T, o)
def slab_at(x, y, w, h, f, s): return f'<rect x="{x - w / 2:.2f}" y="{y}" width="{w}" height="{h}" fill="{f}" stroke="{s}" stroke-width=".5"/>'
# --- egypt: limestone and lapis against basalt and gold
def egypt(n, col):
    w = col == 'white'; m = 'sand' if w else 'basalt'; T = 'lapis' if w else 'gold'; s = MAT[m][5]; ln = '#8a7442' if w else '#7f9194'; au = '#e2b551'; r = dict(pawn=10, bishop=10.400).get(n, 12); o = foot(r, s)
    if n == 'pawn': o += lathe([(6, 19.500), (7.500, 23, 6.500, 28, 5.800, 33.400)], s=s) + p(f'M{X - 5.800} 23.500L{X + 3} 26.800M{X + 5.800} 23.500L{X - 3} 26.800M{X - 5.600} 29.500h11.200M{X - 5.500} 31.500h11', s=ln, w=.8) + lathe([(0, 6.500), (5.300, 6.500, 6.600, 10.500, 6.500, 20.500), (3.500, 21.300), (3.300, 16)], G, s) + lathe([(0, 9), (3.200, 9, 3.700, 12, 3.500, 14.500), (3, 17.700, 1.500, 18.600, 0, 18.600)], s=s, w=.7)
    if n == 'rook': o += p(f'M{X - 10} 33.400L{X - 8.200} 10h6v3.500h4.400V10h6L{X + 10} 33.400z', M, s, .95) + ''.join(p(f'M{x - 4.200} 6.500h8.400q-.8 1.500-1 3.700h-6.400q-.2-2.200-1-3.700z', G, s, .85) for x in (X - 5.200, X + 5.200)) + p(f'M{X - 2.300} 33.400V24.500h4.600v8.900z', '#1c1408' if w else '#040606', s, .7) + slab(3.700, 22.300, 1.900, G, s, .3, .7) + p(f'M{X} 18.200q-3.500-2.200-6.500-.9 2 2.600 6.500 2.400 4.500.200 6.500-2.400-3-1.300-6.500.9z', G, s, .6) + c(X, 18.300, 1.500, au, s, .6)
    if n == 'knight': o += p('M23 7.500C19.500 5 19.500 2 21.500.900 23 3 24.500 5 24.800 7.800zM24.800 7.800C24 4 25.500 1.500 28 1.200 28.300 4 27.500 6.500 26.300 9.300z', G, s, .8) + horse(s, ln) + eye('#1c1408' if w else au) + p('M20.400 24.300Q26 23.300 30.500 26L32 32.500Q22 30 14 32 15.300 27.500 20.400 24.300z', G, s, .8) + p('M18 28.300Q25 26.300 31.300 29.300', s=au if w else s, w=1) + p('M20.300 9.300Q22 14 21.200 21.400M12.500 18.500l4.200 4.700', s=au if w else '#cfa14a', w=1.100)
    if n == 'bishop': o += slab(7.300, 31, 2.600, s=s, rx=.4) + lathe([(3.700, 9), (5.600, 31)], s=s) + lathe([(0, 2.600), (3.900, 9.300)], G, s) + p(f'M{X - 1.800} 13h3.600M{X} 13v3M{X - 1.900} 19q1.900-2 3.800 0-1.900 2-3.800 0zM{X - 2} 23.500l1.300-1.300 1.300 1.300 1.300-1.300M{X - 1.900} 27.500h3.800M{X - .9} 26v3M{X + 1} 26v3', s=ln, w=.9)
    if n == 'queen': o += lathe([(2.300, 19), (2.400, 23, 5, 24, 8.300, 25.500), (9, 28, 9.300, 31, 9.700, 33.400)], s=s) + p(f'M{X - 2.600} 23Q{X - 7} 24 {X - 8.300} 25.500 {X} 32 {X + 8.300} 25.500 {X + 7} 24 {X + 2.600} 23 {X} 25.300 {X - 2.600} 23z', G, s, .8) + p(f'M{X - 5} 25q5 3.200 10 0', s=au if w else s, w=.9) + lathe([(4.300, 13), (4.500, 18, 2.500, 21, 0, 21)], s=s, w=.8) + lathe([(8, 2.300), (7.200, 6, 5.600, 10, 4.700, 14.500)], G, s) + lathe([(8, 2.300), (6, 1.300, 3, 1.100, 0, 1.100)], s=s, w=.8) + p(f'M{X - 5.700} 9.300q5.700 1.700 11.400 0l-.6 2.700q-5.100 1.500-10.200 0z', au if w else M, s, .7)
    if n == 'king':
        o += lathe([(6, 23), (8.500, 24.500, 9.500, 29, 9.700, 33.400)], s=s) + lathe([(0, .9), (2, .9, 2.200, 2.500, 1.700, 3.700), (3.900, 5.300, 4.800, 8, 4.800, 11)], s=s) + p(f'M{X - 6.500} 10.300Q{X} 6.800 {X + 6.500} 10.300C{X + 8.300} 14 {X + 9.300} 19 {X + 10} 23.500L{X + 5.500} 27.500 {X + 3.700} 21H{X - 3.700}L{X - 5.500} 27.500 {X - 10} 23.500C{X - 9.300} 19 {X - 8.300} 14 {X - 6.500} 10.300z', G, s, .95)
        o += p(''.join(f'M{X + q * 5} {14.500 + i * 3}l{q * (3 + i * .5):.1f} .8' for q in (-1, 1) for i in range(4)), s=au if w else s, w=1) + lathe([(4.600, 11.500), (4.700, 17, 3, 21, 0, 21.200)], s=s, w=.8) + slab(5.700, 10.300, 1.900, '#e2b551' if w else M, s, .5, .7) + lathe([(1.100, 21), (1.300, 26.300)], '#e2b551' if not w else G, s, .7) + p(f'M{X} 11.800q-1.700-2 0-4 1.700 2 0 4z', '#e2b551', s, .7)
    return piece(m, T, o)
# --- the deep: pearl and brass against green abyss and copper. The knight is a seahorse, the king carries the trident.
def deep(n, col):
    import math as h
    w = col == 'white'; m = 'pearl' if w else 'abyss'; T = 'brass' if w else 'copper'; s = MAT[m][5]; ln = '#7d889b' if w else '#6fb8ae'; r = dict(pawn=10.200, bishop=11.400).get(n, 12); o = foot(r, s)
    if n == 'pawn':
        q = lambda R, a: f'{X + R * h.sin(a):.2f} {20 - R * h.cos(a):.2f}'; e = 1.250; N = 7; d = f'M{X} 21.500L{q(11.500, -e)}'
        for i in range(N): a0 = -e + i * 2 * e / N; a1 = a0 + 2 * e / N; d += f'Q{q(14.300, (a0 + a1) / 2)} {q(11.700, a1)}'
        o += stem(2.600, 21, r, s) + p(d + 'z', S, s, .95) + p(''.join(f'M{X} 21L{q(11.300, -e + i * 2 * e / N)}' for i in range(1, N)), s=ln, w=.8) + slab(4.400, 19.700, 2.600, G, s, .9, .8)
    if n == 'rook': o += lathe([(5.200, 15), (7.900, 33.400)], s=s) + p(f'M{X - 5.700} 19.200L{X + 5.700} 19.200 {X + 6.300} 23.700 {X - 6.300} 23.700zM{X - 7} 28.200H{X + 7}L{X + 7.700} 32.400H{X - 7.700}z', G, s, .6) + slab(3.700, 7, 6.500, '#ffe9a8' if w else '#ffb45e', s, .3, .8) + p(f'M{X - 1.300} 7v6.500M{X + 1.300} 7v6.500', s=s, w=.7) + lathe([(0, 2.300), (3, 2.800, 4.600, 5, 4.900, 7.300)], G, s) + ball(2.300, 1.100, s, GS) + p(f'M{X - 8} 9.800h2.200v2.200h2.800V13H{X + 3}v-1h2.800V9.800h2.200V14.500q-1.300 1.500-3 1.800H{X - 5}q-1.700-.3-3-1.800z', M, s, .9)
    if n == 'knight':
        o += p('M27.500 11C33.500 13 35.500 17.500 33 23 31.500 21.500 30 21.300 28.700 21.800z', G, s, .85) + p('M28.500 14.300l4.600 1.700M29 17.500l4.900.8M29 20l4.300 1.300', s=s, w=.6)
        o += p('M24.700 4.500L23.200 7C19.600 7.200 17.300 9.200 16.500 11.700L8.800 14.200C7.600 14.700 7.700 16.900 9.200 17.200L17.500 17.300C18.500 18.700 19.500 19.300 20.300 19.800 16.300 23 15.500 28.500 18.500 31.200 21 33.500 25.300 33.500 27 31.300 28.300 29.500 27.300 27 25.200 27 23.500 27 22.800 28.600 23.700 29.700 21.700 30 20.800 27.300 22.700 25.300 26.500 22.300 30 18 29.300 12.800 28.900 9.700 27.600 8 26.600 7.300L27.600 4.300 25.800 5.600z', M, s, .95)
        o += p('M20.300 19.800q3.700.700 7.200-1.200M18.200 22.500q3 1.300 6.300.9M17 25.500q2.500.9 4.800.8M17.500 28.600q2-.2 3.700-.9M22 16.700q4 .3 7.300-1.500', s=ln, w=.85) + p('M23.200 7.200l1.300-4 1.600 2.400 2.500-1.700-1.300 4.200z', G, s, .8) + c(20.500, 11.900, 1.350, '#141b2b' if w else '#f2b98a', s, .5)
    if n == 'bishop': o += p(f'M{X - 9.500} 28.300H{X + 9.500}Q{X + 8} 33.800 {X + 4.500} 33.800H{X - 5}Q{X - 8.500} 33.500 {X - 9.500} 28.300z', G, s, .95) + p(f'M{X} 3v25.500', s=s, w=2.200) + p(f'M{X} 3v25.500', s='#d9ab4e' if w else '#c9764a', w=1) + p(f'M{X + 1.300} 3.500C{X + 7} 10 {X + 9.300} 18.500 {X + 8.500} 26H{X + 1.300}z', M, s, .95) + p(f'M{X - 1.300} 7.500C{X - 5} 13 {X - 7.500} 20 {X - 8} 26H{X - 1.300}z', M, s, .95) + p(f'M{X + 1.500} 11q2.800-.3 4.300.7M{X + 1.500} 18.500q4-.4 6.500.7M{X - 1.500} 14.500q-2-.3-3 .5M{X - 1.500} 20.500q-3-.3-4.700.6', s=ln, w=.8)
    if n == 'queen': o += stem(3.500, 24, r, s) + slab(5.200, 23.200, 1.800, G, s, .7, .7) + slab(7, 21, 2.400, s=s) + p(f'M{X - 5} 21.300C{X - 8} 18 {X - 9.500} 13 {X - 10.300} 7.700 {X - 7.500} 9 {X - 6.300} 11 {X - 5.700} 13.300 {X - 5.500} 11 {X - 4.500} 9.300 {X - 3} 8 {X - 1.500} 10 {X} 11 {X} 11 {X} 11 {X + 1.500} 10 {X + 3} 8 {X + 4.500} 9.300 {X + 5.500} 11 {X + 5.700} 13.300 {X + 6.300} 11 {X + 7.500} 9 {X + 10.300} 7.700 {X + 9.500} 13 {X + 8} 18 {X + 5} 21.300z', G, s, .95) + p(f'M{X - 3.800} 20.500Q{X - 6} 17 {X - 6.300} 14.500M{X + 3.800} 20.500Q{X + 6} 17 {X + 6.300} 14.500M{X} 20.500V15', s=s, w=.7) + (ball(6.700, 4.300, s) if w else c(X, 6.700, 4.300, '#e9eef2', s, .9) + p(f'M{X - 2.300} 6q.5-1.900 2.300-2.200', s='#fff', w=1.100) + p(f'M{X - 2.500} 9q3.300 2 5.300-1.500', s='#8fa9ad', w=1))
    if n == 'king':
        tri = f'M{X - .95} 14V9.700H{X - 4.300}Q{X - 6.900} 9.700 {X - 6.900} 7V3.800L{X - 8.300} 4.300 {X - 5.900} .800 {X - 3.700} 4.300 {X - 5} 3.800V6.700Q{X - 5} 7.700 {X - 4} 7.700H{X - .95}V3.300L{X - 2.300} 3.800 {X} -.200 {X + 2.300} 3.800 {X + .95} 3.300V7.700H{X + 4}Q{X + 5} 7.700 {X + 5} 6.700V3.800L{X + 3.700} 4.300 {X + 5.900} .800 {X + 8.300} 4.300 {X + 6.900} 3.800V7Q{X + 6.900} 9.700 {X + 4.300} 9.700H{X + .95}V14z'
        o += stem(3.700, 25, r, s) + slab(5.400, 24.300, 1.800, G, s, .7, .7) + f'<g transform="translate(0 1.200)">{p(tri, G, s, .85)}</g>' + lathe([(1.200, 11.500), (4.600, 11.700, 6, 12.800, 6.600, 15)], s=s) + lathe([(7.900, 14.700), (6.300, 17, 5.200, 20, 4.700, 23)], s=s) + slab(8.100, 13.800, 1.900, G, s, .8, .8) + slab(7, 22.300, 2.300, s=s)
    return piece(m, T, o)
# --- medieval: sculpted in 3D by tools/medieval.cpp and medieval.py, stored as pictures in img/medieval
# --- cats
def cats(n, col):
    w = col == 'white'; x, y, g = FACE[n]; f, s = BODY[col]; f = '#fffaf2' if w else '#2c2a30'; ear, eye, wh = ('#ff9fb2', '#3f9b5a', '#4a4038') if w else ('#a0617a', '#ffd23f', '#c9c4d2'); k = .82 if n == 'pawn' else 1; o = ''
    tail = dict(pawn='M33 36.500q8-1 6.500-8.500-1-3.500-4-2.500', rook='M33.500 35.500q8.500-2 6.500-11-1-3.500-4-2.300', bishop='M33 36q8.500-1 7-9-1-3.500-4-2.500', queen='M35 36.500q7.500-1.500 6.500-8.500-.8-3-3.500-2.300', king='M34.500 36.500q8-1.500 7-8.500-.8-3-3.500-2.300', knight='M35 35q8-2 6-11-1-3.500-4-2')[n]
    o += p(tail, s=s, w=5.2) + p(tail, s=f, w=2.6)
    E = dict(pawn=(5, 10.4, 4.2), rook=(9.6, 8.6, 5), bishop=(5.6, 14.6, 5), king=(10.5, 18.600, 5.2), queen=(9.5, 19.5, 4.6)).get(n)
    if E: dx, Y, h = E; o += ''.join(p(f'M{22.5 + q * (dx + 2.7):.2f} {Y + 2.6:.2f}l{q * .6:.2f} {-h - 3.2:.2f} {-q * 5.600:.2f} {h * .55 + 1:.2f}z', f, s, 1.5) + p(f'M{22.5 + q * (dx + 1.5):.2f} {Y + .8:.2f}l{q * .7:.2f} {-h:.2f} {-q * 3:.2f} {h * .5:.2f}z', ear) for q in (-1, 1))
    o += body(n, col, f)
    if n == 'knight': return o + p('M20.500 8.600l2-3.600 1.700 3.400z', ear) + f'<ellipse cx="17.800" cy="14.800" rx="2" ry="2.300" fill="{eye}" stroke="{s}" stroke-width=".8"/><ellipse cx="17.500" cy="14.800" rx=".7" ry="1.900" fill="#12100f"/>' + p('M7.600 22.300l1.700-.9.3 1.700z', '#ff8fa6') + p('M12 22.700l7 .3M12 24.500l6.500 1.900', s=wh, w=.9) + p('M27 13q3 3 3.600 6M30 21.500q1 3 1 6', s=wh, w=1.300, x='opacity=".5"')
    for q in (-1, 1): o += f'<ellipse cx="{x + q * g * .43:.2f}" cy="{y:.2f}" rx="{2 * k:.2f}" ry="{2.3 * k:.2f}" fill="{eye}" stroke="{s}" stroke-width=".8"/><ellipse cx="{x + q * g * .43:.2f}" cy="{y:.2f}" rx="{.65 * k:.2f}" ry="{1.9 * k:.2f}" fill="#12100f"/>' + p(f'M{x + q * 3.200 * k:.2f} {y + 3.600 * k:.2f}l{q * 5 * k:.2f} {-.7 * k:.2f}M{x + q * 3.200 * k:.2f} {y + 4.700 * k:.2f}l{q * 4.800 * k:.2f} {1 * k:.2f}', s=wh, w=.8)
    return o + p(f'M{x - 1.1 * k:.2f} {y + 2.700 * k:.2f}h{2.200 * k:.2f}l{-1.100 * k:.2f} {1.300 * k:.2f}z', '#ff8fa6') + p(f'M{x} {y + 4 * k:.2f}q{-.3} {1.500 * k:.2f} {-1.800 * k:.2f} {1.300 * k:.2f}M{x} {y + 4 * k:.2f}q.3 {1.500 * k:.2f} {1.800 * k:.2f} {1.300 * k:.2f}', s=wh, w=1)
SETS = dict(carved=carved, modern=modern, space=space, robots=robots, gothic=spooky, samurai=samurai, medieval=None, egypt=egypt, deep=deep, cats=cats)
def url(svg, box='0 0 45 45'): return 'url("data:image/svg+xml,' + U.quote(re.sub(r'(\.\d*?[1-9])0+(?=\D)', r'\1', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">{svg}</svg>'), safe="/:=' ,.()").replace("'", '%27') + '")'
cb = open('css/chessground.cburnett.css').read(); pics = []; out = "/* Made by tools/pieces.py. The picture sits on ::before, so a piece can lean and swing without moving off its square. */\n.cg-wrap piece { background-image: none !important; }\n.cg-wrap piece::before { content: ''; position: absolute; inset: 0; background: var(--pc) center / cover no-repeat; }\n"
for n in KEY:
    for col, t in (('white', 'lite'), ('black', 'dark')):
        base = re.search(r'piece\.%s\.%s\s*\{\s*background-image:\s*(url\((["\']?).*?\2\))' % (n, col), cb, re.S)[1]; k = KEY[n] + col[0]
        pics.append(f'--classic-{k}: {base};'); out += f'.cg-wrap piece.{n}.{col} {{ --pc: var(--classic-{k}); }} [data-set=classic] .tk.{KEY[n]}.{t}, .swatch .tk.{KEY[n]}.{t}:where(*), .mb .tk.{KEY[n]}.{t} {{ background-image: var(--classic-{k}); }}\n'
        for sid, fn in SETS.items():
            pics.append(f'--{sid}-{k}: {url(fn(n, col), "0 0 45 45" if sid == "cats" else "1.5 .4 42 42")};' if fn else f'--{sid}-{k}: url(../img/{sid}/{k}.webp);')
            out += f'[data-pieces={sid}] .cg-wrap piece.{n}.{col} {{ --pc: var(--{sid}-{k}); }} [data-set={sid}] .tk.{KEY[n]}.{t}, [data-pieces={sid}] .tk.{KEY[n]}.{t}:not([data-set] *) {{ background-image: var(--{sid}-{k}); }}\n'
out += ':root {\n' + '\n'.join(pics) + '\n}\n'; open('css/pieces.css', 'w').write(out); print(len(out) // 1024, 'KB')
