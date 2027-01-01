// The world behind each theme, drawn for this app. Every scene is a wide picture that stands on the bottom of the screen
// (viewBox 1200 x 420, the middle 400 always shows on a phone) plus, for some, things that move in the air.
const rnd = s => () => (s = s * 16807 % 2147483647) / 2147483647;
export const MEN = {
  pawn: '<path d="M22.500 8.500a5.800 5.800 0 0 1 3.800 10.200c2.200.7 3.200 1.900 3.200 3.600h-3.100c.4 4.500 2.600 7.400 6 9.900 1.700 1.200 2.100 2.600 2.100 5.300H10.500c0-2.700.4-4.100 2.100-5.300 3.400-2.500 5.600-5.400 6-9.900h-3.100c0-1.700 1-2.900 3.200-3.600A5.800 5.800 0 0 1 22.500 8.500z"/>',
  rook: '<path d="M10.500 8h6v4h3.500V8h5v4h3.500V8h6v9.500L31 21l1 10.500 3.500 2.500v4h-26v-4l3.500-2.500L14 21l-3.500-3.500z"/>',
  bishop: '<path d="M22.500 4.800a3 3 0 0 1 2.200 5.100c4.500 3.300 7.300 7.600 7.300 11.900 0 3.700-1.900 6.300-4.600 7.900l1 2.800c3.300.6 5.400 2.400 5.900 5.500H10.700c.5-3.100 2.600-4.900 5.900-5.500l1-2.800C14.900 28.100 13 25.500 13 21.800c0-4.300 2.800-8.600 7.300-11.900a3 3 0 0 1 2.200-5.100z"/>',
  queen: '<path d="M7.500 12.500l6.300 8L15.500 9l6.700 10.500h.6L29.500 9l1.700 11.500 6.300-8-3.300 18.500 1.300 7h-26l1.300-7z"/><circle cx="7" cy="11" r="2.600"/><circle cx="15.300" cy="7.600" r="2.600"/><circle cx="29.700" cy="7.600" r="2.600"/><circle cx="38" cy="11" r="2.600"/>',
  king: '<path d="M20.500 3.500h4v3.200h3.200v4h-3.200v3.800h-4v-3.800h-3.200v-4h3.200z"/><path d="M22.500 13.500c3.200 0 4.600 1.900 4.700 4.100 3.300-2.400 10.800-2 10.800 5 0 4.200-3.600 6.200-4.600 8.700l1.100 6.700h-24l1.100-6.700c-1-2.500-4.600-4.500-4.600-8.700 0-7 7.500-7.400 10.800-5 .1-2.200 1.500-4.100 4.700-4.100z"/>',
  knight: '<path d="M19.500 7.500l2.800-3.300 2 3.600C32.500 10 36 18 35.500 38H13.500c0-6.600 2.800-9.800 6.700-13.400-2.700.2-4.600 1.100-6.400 3-1.200 1.200-3 1.200-4.100.1l-2-2c-1-1-1-2.500 0-3.900 2.100-3.200 3.300-6 6.300-9 1.300-2.600 2.800-4.200 5.500-5.300z"/>',
};
const man = (n, x, foot, size, fill, extra = '') => `<g transform="translate(${x - size / 2} ${foot - size * .845}) scale(${size / 45})" fill="${fill}" ${extra}>${MEN[n]}</g>`;

function club() {                                                                 // the pieces wait in the dark, like a crowd around the table
  const back = [['rook', 60, 170], ['bishop', 190, 190], ['queen', 330, 220], ['knight', 470, 190], ['pawn', 560, 150], ['king', 660, 235], ['bishop', 800, 195], ['rook', 920, 175], ['knight', 1040, 195], ['pawn', 1150, 150]];
  const front = [['pawn', 110, 150], ['knight', 255, 180], ['pawn', 400, 145], ['rook', 520, 170], ['bishop', 610, 180], ['pawn', 735, 150], ['queen', 865, 200], ['pawn', 985, 150], ['king', 1110, 200]];
  return back.map(([n, x, s]) => man(n, x, 350, s, '#1d2c24')).join('') + '<rect y="345" width="1200" height="75" fill="#1a2720"/>' + front.map(([n, x, s]) => man(n, x, 408, s, '#23352b')).join('') + '<rect y="404" width="1200" height="16" fill="#23352b"/>';
}
function walnut() {                                                               // a shelf of old chess books
  const r = rnd(11), C = ['#4a2a20', '#3b3322', '#2f3a30', '#4d3a22', '#3a2833', '#2b3540', '#54331f']; let x = -10, o = '';
  while (x < 1210) { const w = 22 + r() * 26, h = 120 + r() * 80, c = C[Math.floor(r() * C.length)], lean = r() < .1 ? 7 : 0;
    if (r() < .1) { o += man(['knight', 'king', 'rook', 'queen'][Math.floor(r() * 4)], x + 40, 372, 118, '#5a4231'); x += 84; continue; }
    o += `<g transform="rotate(${lean} ${x} 370)"><rect x="${x}" y="${370 - h}" width="${w}" height="${h}" rx="2.500" fill="${c}"/><rect x="${x}" y="${370 - h + 14}" width="${w}" height="4" fill="#8f6b3c" opacity=".55"/><rect x="${x}" y="${370 - h + 24}" width="${w}" height="1.500" fill="#8f6b3c" opacity=".55"/><rect x="${x}" y="346" width="${w}" height="4" fill="#8f6b3c" opacity=".45"/><rect x="${x + w - 3}" y="${370 - h}" width="3" height="${h}" fill="#000" opacity=".18"/></g>`; x += w + 2 + lean * 3; }
  return o + '<rect y="370" width="1200" height="50" fill="#3d2a1d"/><rect y="370" width="1200" height="5" fill="#64462f"/>';
}
function city() {                                                                 // a town at night, some people still up playing
  const r = rnd(23); let o = '<g class="moon"><circle cx="740" cy="58" r="34" fill="#c9d8ec" opacity=".85"/><circle cx="752" cy="50" r="30" fill="#16233a"/></g>';
  for (const [col, base, hi, lit] of [['#16243a', 190, 130, 0], ['#1c2d47', 130, 120, .2], ['#131e30', 60, 90, .3]]) { let x = -20;
    while (x < 1220) { const w = 44 + r() * 58, h = base + r() * hi; o += `<rect x="${x}" y="${420 - h}" width="${w}" height="${h}" fill="${col}"/>`; if (r() < .25) o += `<path d="M${x} ${420 - h}l${w / 2} -${16 + r() * 18} ${w / 2} ${16}z" fill="${col}"/>`; else if (r() < .3) o += `<path d="M${x + w / 2} ${420 - h}v-26" stroke="${col}" stroke-width="3"/>`;
      if (lit) for (let y = 420 - h + 12; y < 405; y += 17) for (let q = x + 8; q < x + w - 10; q += 14) if (r() < lit) o += `<rect x="${q}" y="${y}" width="6" height="8" fill="${r() < .75 ? '#e8bf6a' : '#9cc3ee'}" opacity="${(.35 + r() * .45).toFixed(2)}"${r() < .12 ? ` class="tw" style="animation-delay:${(-r() * 9).toFixed(1)}s"` : ''}/>`; x += w + (r() < .3 ? 10 : 0); } }
  return o;
}
function news() {                                                                 // a printed knight, dot by dot, over columns of type
  const r = rnd(5); let o = '<defs><pattern id="ht" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="3.500" cy="3.500" r="2.300" fill="#a7ada7"/></pattern><linearGradient id="hf" y2="1" x2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#777"/></linearGradient><mask id="hm"><rect width="1200" height="420" fill="url(#hf)"/></mask></defs>';
  for (let c = 0; c < 9; c++) { const x = 20 + c * 132; o += `<path d="M${x - 9} 150V420" stroke="#c3c8c2" stroke-width="1"/>`; for (let y = 160; y < 415; y += 11) if (!(c === 4 && y > 130) && r() > .06) o += `<rect x="${x}" y="${y}" width="${(r() < .14 ? 60 : 108 + r() * 8).toFixed(0)}" height="3.500" fill="#cfd3ce"/>`; }
  return o + `<g mask="url(#hm)"><g transform="translate(395 -20) scale(10.500)" fill="url(#ht)">${MEN.knight.replace('/>', ' style="fill:url(#ht)" />')}</g></g>`.replace(/<g transform="translate\(395[^>]*>.*?<\/g>/, `<path transform="translate(400 0) scale(1)" fill="url(#ht)" d="${big(MEN.knight, 10.2)}"/>`);
}
const big = (m, k) => m.match(/d="([^"]*)"/)[1].replace(/-?\d*\.?\d+/g, (n, i, s) => (/a[^a-zA-Z]*$/.test(s.slice(0, i)) ? n : (n * k).toFixed(1)));
function candy() {                                                                // icing hills, lollipops and gumdrops
  const lolly = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 0h6v130h-6z" fill="#7d5a78"/><circle r="38" fill="${a}"/><path d="M0 0m-30 0a30 30 0 0 1 60 0a22 22 0 0 1-44 0a14 14 0 0 1 28 0a7 7 0 0 1-14 0" fill="none" stroke="${b}" stroke-width="7" stroke-linecap="round"/></g>`;
  const drop = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-28 0c0-34 10-50 28-50s28 16 28 50z" fill="${c}"/><path d="M-14-24q3-14 12-16" stroke="#fff" stroke-opacity=".25" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
  const cane = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke-linecap="round"><path d="M0 0v-90a20 20 0 0 1 40 0v8" stroke="#7f5673" stroke-width="13"/><path d="M0 0v-90a20 20 0 0 1 40 0v8" stroke="#a14a76" stroke-width="13" stroke-dasharray="9 15" stroke-linecap="butt"/></g>`;
  return `<path d="M0 260q150-90 320-30t340-20 300 10 240-40v240H0z" fill="#381c34"/>${lolly(150, 170, 1.05, '#6d2f5b', '#a5588a')}${lolly(455, 190, .95, '#2f5a5a', '#5b9a90')}${lolly(735, 165, 1.1, '#6d3a2f', '#ad7058')}${lolly(1020, 185, 1, '#4d3a78', '#8672bd')}${cane(300, 330, 1.1)}${cane(890, 335, 1.15)}
  <path d="M0 330q120-50 260-12t290-8 300 6 350-22v126H0z" fill="#4a2544"/><path d="M0 330q120-50 260-12t290-8 300 6 350-22v18q-60 20-90 8t-70 14-90-6-80 14-90-4-70 16-90-8-80 14-90-6-70 14-90-4-80 10-90-8-60 6z" fill="#613459"/>${drop(90, 400, 1, '#7a3560')}${drop(395, 405, 1.05, '#2f6259')}${drop(590, 402, .85, '#7a4a35')}${drop(660, 410, 1.1, '#56428a')}${drop(850, 402, .95, '#7a3560')}${drop(1110, 406, 1.1, '#2f6259')}`;
}
function sea() {
  const r = rnd(9), weed = (x, h, c, d) => { let p = `M${x} 420`; for (let i = 0; i < h / 30; i++) p += `q${i % 2 ? -16 : 16} -15 0 -30`; return `<path class="sway" style="animation-delay:-${d}s;transform-origin:${x}px 420px" d="${p}" fill="none" stroke="${c}" stroke-width="${9 + r() * 6}" stroke-linecap="round"/>`; }; let o = '';
  for (let i = 0; i < 26; i++) o += weed(20 + i * 46 + r() * 24, 80 + r() * 190, ['#0f4048', '#11504f', '#0d3742'][i % 3], (r() * 6).toFixed(1));
  const coral = (x, s, c) => `<g transform="translate(${x} 408) scale(${s})" stroke="${c}" stroke-width="11" fill="none" stroke-linecap="round"><path d="M0 0v-60M0-20l-26-26v-22M0-30l28-26v-26M-26-46l-16-10M28-56l18-8"/></g>`;
  return o + coral(120, 1, '#5a3a4c') + coral(445, .85, '#54424a') + coral(700, 1.05, '#5a3a4c') + coral(1010, .95, '#3f4a5c') + man('rook', 600, 412, 130, '#123f49', 'transform-origin="center"') + '<path d="M0 388q110-24 260-4t290-6 310 6 340-10v46H0z" fill="#184852"/><path d="M0 404q160-16 330 0t360-4 510 0v20H0z" fill="#205864"/>';
}
function space() {
  return `<defs><radialGradient id="p1" cx=".35" cy=".3"><stop offset="0" stop-color="#6a56b4"/><stop offset="1" stop-color="#2a2152"/></radialGradient><radialGradient id="p2" cx=".35" cy=".3"><stop offset="0" stop-color="#8b5a7c"/><stop offset="1" stop-color="#3a2246"/></radialGradient></defs>
  <g class="float"><ellipse cx="735" cy="120" rx="98" ry="20" fill="none" stroke="#6a5a9c" stroke-width="7" transform="rotate(-18 735 120)"/><circle cx="735" cy="120" r="52" fill="url(#p2)"/><path d="M642 151a98 20 -18 0 0 186-61" fill="none" stroke="#8a78c2" stroke-width="7"/></g><circle cx="165" cy="90" r="26" fill="#2f2858"/><circle cx="1040" cy="60" r="40" fill="url(#p1)"/>
  <circle cx="600" cy="1290" r="1000" fill="#282148"/><circle cx="600" cy="1302" r="1000" fill="#322a59"/>${[[420, 365, 26, 7], [520, 340, 14, 4], [690, 352, 32, 8], [300, 400, 20, 6], [860, 385, 24, 7], [590, 392, 18, 5], [1000, 410, 18, 5]].map(([x, y, a, b]) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="#231c42"/><path d="M${x - a} ${y}a${a} ${b} 0 0 0 ${a * 2} 0" fill="none" stroke="#4a3f7c" stroke-width="2"/>`).join('')}
  ${man('knight', 470, 338, 84, '#4a3f7c')}<circle cx="467" cy="288" r="42" fill="#cdbfff" opacity=".1"/><circle cx="467" cy="288" r="42" fill="none" stroke="#8f7fd0" stroke-width="2.500" opacity=".7"/>${man('pawn', 770, 330, 66, '#41376f')}<circle cx="770" cy="288" r="22" fill="none" stroke="#8f7fd0" stroke-width="2" opacity=".6"/>`;
}
function pocket() {                                                               // everything sits on a 10-unit pixel grid
  const B = (x, y, w, h, c) => `<rect x="${x * 10}" y="${y * 10}" width="${w * 10}" height="${h * 10}" fill="${c}"/>`; let o = '';
  const hill = (x, w, h, c) => { for (let i = 0; i < h; i++) o += B(x + i * 2, 38 - i, w - i * 4, 1, c); };
  hill(-4, 40, 9, '#242e15'); hill(28, 44, 10, '#242e15'); hill(62, 40, 9, '#242e15'); hill(90, 40, 10, '#242e15'); hill(14, 26, 6, '#2d391a'); hill(50, 24, 5, '#2d391a'); hill(80, 26, 6, '#2d391a');
  for (const [x, y] of [[8, 6], [44, 9], [66, 4], [101, 8]]) o += `<g class="cloud">${B(x + 2, y, 5, 1, '#36441f')}${B(x, y + 1, 10, 2, '#36441f')}</g>`;
  const px = (rows, x, y, c) => rows.forEach((l, j) => [...l].forEach((q, i) => { if (q === '#') o += B(x + i, y + j, 1, 1, c); }));
  px(['..##..', '..##..', '.####.', '..##..', '..##..', '.####.', '######'], 43, 32, '#4a5c26'); px(['#.##.#', '######', '.####.', '.####.', '.####.', '######'], 71, 33, '#4a5c26'); px(['..##..', '..##..', '.####.', '..##..', '.####.', '######'], 14, 33, '#4a5c26');
  for (const x of [54, 57, 60]) o += `<g class="coin">${B(x, 27, 2, 3, '#7d8f33')}${B(x + .5, 27.5, .5, 2, '#a5b94a')}</g>`;
  for (let i = 0; i < 40; i++) o += B(i * 3, 39, 3, 1.5, i % 2 ? '#3a4820' : '#425226') + B(i * 3 - 1.5, 40.5, 3, 1.5, i % 2 ? '#425226' : '#333f1b'); return o;
}
function kyoto() {                                                                // a gate in the hills at dusk, a pagoda, and waves cut in paper
  const hill = (y, c, seed) => { const r = rnd(seed); let p = `M-20 420V${y}`, x = -20; while (x < 1230) { const w = 110 + r() * 120, h = 30 + r() * 60; p += `q${(w / 2).toFixed(0)} ${(-h).toFixed(0)} ${w.toFixed(0)} ${(r() * 16 - 8).toFixed(0)}`; x += w; } return `<path d="${p}V420z" fill="${c}"/>`; };
  const roof = (x, y, a, b) => `<path d="M${x - b} ${y}h${2 * b}q8 10 ${a - b} 15q-2 6-10 6H${x - a + 10}q-8 0-10-6q${a - b - 8} -5 ${a - b} -15z" fill="#4a2524"/>`;
  const pine = (x, y, k, c) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-3 0q4-34-4-62t10-44l5 2q-14 22-8 44t5 60z" fill="#241617"/>${[[-26, -64, 34], [20, -84, 30], [-8, -112, 38], [26, -48, 24]].map(([q, w, e]) => `<ellipse cx="${q}" cy="${w}" rx="${e}" ry="9" fill="${c}"/>`).join('')}</g>`;
  let wave = ''; for (let j = 0; j < 4; j++) for (let i = -1; i < 32; i++) { const x = i * 40 + (j % 2 ? 20 : 0), y = 384 + j * 12; wave += `<circle cx="${x}" cy="${y}" r="21" fill="#2a1b1d" stroke="#5a3a38" stroke-width="1.500"/><circle cx="${x}" cy="${y}" r="14" fill="none" stroke="#5a3a38" stroke-width="1.500"/><circle cx="${x}" cy="${y}" r="7" fill="none" stroke="#5a3a38" stroke-width="1.500"/>`; }
  return `<defs><linearGradient id="k1" x2="0" y2="1"><stop offset="0" stop-color="#a23b30"/><stop offset="1" stop-color="#4b2322"/></linearGradient></defs><circle cx="640" cy="150" r="92" fill="url(#k1)"/>${hill(250, '#33211f', 5)}${hill(305, '#2b1b1b', 14)}
  <g>${[0, 1, 2, 3].map(i => `<rect x="${902 - 24 + i * 2}" y="${336 - i * 42 - 24}" width="${48 - i * 4}" height="28" fill="#33201f"/>` + roof(902, 336 - i * 42 - 40, 52 - i * 5, 30 - i * 4)).join('')}<path d="M902 170v-40" stroke="#4a2524" stroke-width="4"/></g>
  <g fill="#7c2f28"><path d="M476 200q110 16 228 0l4 15q-118 14-236 0z"/><path d="M492 220h196v9H492z" fill="#64261f"/><path d="M486 256h208v11H486z"/><path d="M516 216h15l-5 164h-18zM649 216h15l8 164h-18z"/><path d="M584 228h12v28h-12z"/></g>${pine(395, 384, 1.150, '#2f2a22')}${pine(770, 388, .95, '#2a261f')}${pine(120, 384, 1.300, '#2f2a22')}${pine(1090, 386, 1.250, '#2a261f')}${wave}`;
}
function hall() {                                                                 // a bright museum hall: arches, a marble floor, the pieces on plinths
  let o = '<defs><linearGradient id="m1"><stop offset="0" stop-color="#c3bcae"/><stop offset=".3" stop-color="#f1ede4"/><stop offset="1" stop-color="#b9b1a1"/></linearGradient><linearGradient id="m2" x2="0" y2="1"><stop offset="0" stop-color="#d3e0e4"/><stop offset="1" stop-color="#eef0ea"/></linearGradient></defs><rect y="40" width="1200" height="300" fill="#dcd6c9"/>';
  for (let i = -1; i < 7; i++) { const x = 100 + i * 200; o += `<path d="M${x + 34} 340V150a66 66 0 0 1 132 0V340z" fill="url(#m2)" stroke="#c6beaf" stroke-width="5"/>`; }
  o += '<rect y="26" width="1200" height="18" fill="#cfc8b9"/><rect y="44" width="1200" height="5" fill="#bdb5a4"/>';
  for (let i = 0; i < 7; i++) { const x = 100 + (i - 0) * 200 - 100 + 100; const c = x - 100 + 100 - 0; o += `<g transform="translate(${c - 100 + 0} 0)"><rect x="-17" y="72" width="34" height="262" fill="url(#m1)"/><path d="M-8 78v250M0 78v250M8 78v250" stroke="#aaa18f" stroke-width="1.500" opacity=".6"/><path d="M-27 48h54v9h-54zM-22 57h44l-5 15h-34zM-25 330h50v12h-50z" fill="#d9d2c4" stroke="#b5ac9b" stroke-width="1.500"/></g>`; }
  o += '<rect y="340" width="1200" height="80" fill="#d8d2c5"/>'; for (let j = 0; j < 4; j++) { const y0 = [340, 352, 369, 392][j], y1 = [352, 369, 392, 420][j], k = y => 34 + (y - 340) * .62; for (let i = -22; i < 22; i++) if ((i + j) % 2 === 0) o += `<path d="M${(600 + i * k(y0)).toFixed(1)} ${y0}L${(600 + (i + 1) * k(y0)).toFixed(1)} ${y0} ${(600 + (i + 1) * k(y1)).toFixed(1)} ${y1} ${(600 + i * k(y1)).toFixed(1)} ${y1}z" fill="#b4bdb4"/>`; }
  const plinth = (n, x, k) => `<g transform="translate(${x} 372) scale(${k})"><path d="M-36 0h72v-8h-6v-46h6v-9h-72v9h6v46h-6z" fill="#e9e4d9" stroke="#aea591" stroke-width="2"/></g>` + man(n, x, 372 - 62 * k, 120 * k, '#a59b86', 'stroke="#8d836e" stroke-width=".8"');
  return o + plinth('knight', 500, 1.050) + plinth('queen', 700, 1.050) + plinth('king', 100, 1.150) + plinth('bishop', 300, 1) + plinth('rook', 900, 1) + plinth('knight', 1100, 1.150);
}
const FLOOR = { kyoto, hall, club, walnut, midnight: city, news, candy, sea, space, pocket };
const fish = (c, s) => `<svg viewBox="0 0 60 30" width="${60 * s}" height="${30 * s}"><path d="M8 15C18 3 38 2 48 15 38 28 18 27 8 15z" fill="${c}"/><path d="M12 15L0 5v20z" fill="${c}"/><circle cx="39" cy="12" r="2.200" fill="#06232b"/></svg>`;
const maple = c => `<svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 1l2.200 4.600 3.400-1.700-.8 5 5.200-.9-2.600 4.300 2.900 2.300-6.400 1.900.6 2.700-3.900-.8L12.500 23h-1l-.1-4.600-3.900.8.6-2.700-6.400-1.900 2.900-2.300L2 8l5.200.9-.8-5 3.400 1.700z" fill="${c}"/></svg>`;
const AIR = {
  kyoto: () => '<i class="lamp"></i>' + [[8, 30, 0, 22], [27, 38, 17, 61], [46, 33, 8, 12], [68, 41, 29, 47], [86, 35, 21, 78]].map(([x, t, d, y], i) => `<b class="leaf" style="left:${x}%;--t:${t}s;--d:-${d}s;--y:${y}vh">${maple(['#8c3a2e', '#a8583a', '#74302b'][i % 3])}</b>`).join(''),
  hall: () => '<i class="beams"></i>',
  club: () => '<i class="lamp"></i>', walnut: () => '<i class="lamp"></i>',
  sea: () => `<i class="rays"></i><b class="fish" style="--t:46s;--y:27vh;--d:-8s">${fish('#1b6470', 1.1)}</b><b class="fish" style="--t:62s;--y:58vh;--d:-40s">${fish('#6a4a55', .8)}</b><b class="fish back" style="--t:54s;--y:74vh;--d:-20s">${fish('#1f7078', 1.4)}</b>` + [12, 31, 55, 78, 92].map((x, i) => `<b class="bub" style="left:${x}%;--s:${6 + i * 3 % 11}px;--t:${13 + i * 4}s;--d:-${i * 5}s"></b>`).join(''),
  space: () => { const r = rnd(31); return '<i class="nebula"></i>' + Array.from({ length: 46 }, () => `<b class="star${r() < .3 ? ' tw' : ''}" style="left:${(r() * 100).toFixed(1)}%;top:${(r() * 78).toFixed(1)}%;--s:${(1 + r() * 1.9).toFixed(1)}px;animation-delay:-${(r() * 9).toFixed(1)}s"></b>`).join('') + '<b class="shoot"></b>'; },
  midnight: () => { const r = rnd(17); return Array.from({ length: 26 }, () => `<b class="star" style="left:${(r() * 100).toFixed(1)}%;top:${(r() * 55).toFixed(1)}%;--s:${(1 + r() * 1.1).toFixed(1)}px"></b>`).join(''); },
  candy: () => '<i class="stripes"></i>', pocket: () => '<i class="scan"></i>', news: () => '<i class="fold"></i>',
};
export const floor = id => `<svg class="floor" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true"${id === 'pocket' ? ' shape-rendering="crispEdges"' : ''}>${FLOOR[id]?.() || ''}</svg>`;
export function setScene(id) {
  let el = document.getElementById('scene'); if (!el) { el = document.createElement('div'); el.id = 'scene'; el.setAttribute('aria-hidden', 'true'); document.body.prepend(el); }
  if (el.dataset.id === id) return; el.dataset.id = id; el.innerHTML = (AIR[id]?.() || '') + floor(id);
}
