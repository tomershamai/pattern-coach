// The opponents, drawn for this app. Original characters; every drawing fits a 96 x 96 tile.
const INK = '#1f2a24', eye = (x, y, r = 4.6, dx = 1.4, dy = -1.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x + dx}" cy="${y + dy}" r="${r * .36}" fill="#fff"/>`;
const ART = {
  // Crumb: a chick that has not quite left the egg
  pip: ['#7fb7c9', `<path d="M48 17c-3-6 1-10 5-10-1 3 1 4 4 4-1 4-4 6-9 6z" fill="#f0a92e"/>
    <path d="M21 56c0-23 11-40 27-40s27 17 27 40-10 30-27 30-27-7-27-30z" fill="#ffd350"/>
    <path d="M23 47c-9 1-14 8-13 17 6 1 12-1 15-6z" fill="#f5bd33"/><path d="M73 47c9 1 14 8 13 17-6 1-12-1-15-6z" fill="#f5bd33"/>
    <ellipse cx="30" cy="51" rx="5" ry="3.400" fill="#f79a5b" opacity=".75"/><ellipse cx="66" cy="51" rx="5" ry="3.400" fill="#f79a5b" opacity=".75"/>
    ${eye(37, 41, 5.4)}${eye(59, 41, 5.4)}<path d="M41 49q7-5 14 0-2 9-7 9t-7-9z" fill="#ee8226"/><path d="M41 49q7 4 14 0" fill="none" stroke="#b75a12" stroke-width="1.600" stroke-linecap="round"/>
    <path d="M15 64l8 7 8-9 8 9 9-9 9 9 8-9 8 9 8-7c1 18-11 32-33 32S14 82 15 64z" fill="#fbf4e4"/><path d="M19 76c4 11 14 17 29 17 9 0 17-2 23-7-6 7-14 10-23 10C31 96 21 88 19 76z" fill="#e2d5ba"/><g fill="#d9c9a8"><circle cx="36" cy="80" r="2.200"/><circle cx="58" cy="76" r="1.700"/><circle cx="50" cy="87" r="1.500"/></g>`],
  // Waffles: a dog that fetches your pawn and then forgets it
  dana: ['#c98a5e', `<path d="M24 96c1-14 10-20 24-20s23 6 24 20z" fill="#e7b673"/><path d="M34 80q14 9 28 0l-2 8q-12 7-24 0z" fill="#c8473d"/><circle cx="48" cy="90" r="4" fill="#ffd350"/>
    <path d="M22 45c0-19 11-31 26-31s26 12 26 31c0 22-11 37-26 37S22 67 22 45z" fill="#f0c27f"/><path d="M50 14c14 0 24 12 24 31 0 6-1 11-3 16-11 0-19-9-19-23 0-9-1-17-2-24z" fill="#a9683a"/>
    <path d="M27 21C14 17 6 27 7 42c1 13 7 21 13 20 7-1 6-13 8-23 1-7 4-14-1-18z" fill="#8f5530"/><path d="M69 21c13-4 21 6 20 21-1 13-7 21-13 20-7-1-6-13-8-23-1-7-4-14 1-18z" fill="#7d4727"/>
    <ellipse cx="48" cy="61" rx="16" ry="13" fill="#fff3dd"/><path d="M42 66h13v10a6.500 6.500 0 0 1-13 0z" fill="#ef7d84"/><path d="M48.500 68v8" stroke="#cf5a66" stroke-width="1.800" stroke-linecap="round"/>
    <path d="M34 63q7 7 14 2 7 5 14-2" fill="none" stroke="${INK}" stroke-width="2.600" stroke-linecap="round"/><path d="M41 53q7-4 14 0-1 7-7 8-6-1-7-8z" fill="${INK}"/><ellipse cx="46" cy="54.500" rx="2.400" ry="1.200" fill="#fff" opacity=".5"/>
    ${eye(37, 42, 5)}${eye(60, 42, 5)}<path d="M31 32q5-4 10-1" fill="none" stroke="#a9683a" stroke-width="2.600" stroke-linecap="round"/><path d="M56 29q6-2 10 3" fill="none" stroke="#70401f" stroke-width="2.600" stroke-linecap="round"/>`],
  // Moss: a tortoise with a garden on its back, awake most of the time
  omri: ['#dcb765', `<path d="M8 96C8 66 24 46 48 46s40 20 40 50z" fill="#6e5a36"/><path d="M14 96c1-26 14-43 34-43s33 17 34 43z" fill="#8b7344"/><g fill="none" stroke="#6e5a36" stroke-width="3"><path d="M48 53v14M27 65l10 9M69 65l-10 9"/></g>
    <path d="M10 82c1-9 6-19 13-25 2 5 0 9-3 11 1 5-2 9-6 9 0 3-2 5-4 5zM86 82c-1-9-6-19-13-25-2 5 0 9 3 11-1 5 2 9 6 9 0 3 2 5 4 5z" fill="#5f9a4b"/>
    <path d="M34 96c-3-10-3-19 0-28h28c3 9 3 18 0 28z" fill="#8fbf74"/><path d="M22 45c0-16 11-27 26-27s26 11 26 27-11 28-26 28-26-12-26-28z" fill="#a4d186"/>
    <path d="M28 24c2-9 11-15 21-15 9 0 17 5 20 13-6 4-11 1-14 1-5 5-11 1-14 0-4 4-9 4-13 1z" fill="#5f9a4b"/><path d="M60 11c1-6 5-8 9-7 0 5-3 8-8 9z" fill="#77b45f"/><circle cx="38" cy="14" r="3.600" fill="#fff"/><circle cx="38" cy="14" r="1.500" fill="#f0a92e"/>
    <circle cx="37" cy="43" r="7.500" fill="#fff"/><circle cx="59" cy="43" r="7.500" fill="#fff"/><circle cx="38" cy="45" r="3.900" fill="${INK}"/><circle cx="60" cy="45" r="3.900" fill="${INK}"/><path d="M28.500 43a8.500 8.500 0 0 1 17 0zM50.500 43a8.500 8.500 0 0 1 17 0z" fill="#7fb061"/>
    <g fill="#5c8a45"><circle cx="45.500" cy="54" r="1.200"/><circle cx="50.500" cy="54" r="1.200"/></g><path d="M36 61q12 6 24-1" fill="none" stroke="#41662f" stroke-width="2.600" stroke-linecap="round"/><ellipse cx="29" cy="56" rx="3.600" ry="2.400" fill="#7fb061"/><ellipse cx="67" cy="56" rx="3.600" ry="2.400" fill="#7fb061"/>`],
  // Swipe: a raccoon who has already picked up what you left lying around
  noa: ['#8c7bb8', `<path d="M20 96c1-15 11-22 28-22s27 7 28 22z" fill="#5d6470"/><path d="M36 76h24l-12 16z" fill="#cfd4da"/>
    <path d="M20 35C14 20 17 10 23 9c7 0 13 7 16 14zM76 35c6-15 3-25-3-26-7 0-13 7-16 14z" fill="#4a505c"/><path d="M24 29c-3-8-2-13 0-14 4 1 7 5 9 9zM72 29c3-8 2-13 0-14-4 1-7 5-9 9z" fill="#d79aa2"/>
    <path d="M48 17c18 0 31 11 34 30-7 4-9 8-12 14-5 11-13 17-22 17s-17-6-22-17c-3-6-5-10-12-14 3-19 16-30 34-30z" fill="#8a929e"/><path d="M48 17c4 0 7 7 7 18h-14c0-11 3-18 7-18z" fill="#5d6470"/>
    <path d="M17 45c6-9 16-12 26-9 3 1 7 1 10 0 10-3 20 0 26 9-4 4-6 7-8 12-9 2-17-1-20-8h-6c-3 7-11 10-20 8-2-5-4-8-8-12z" fill="#343944"/><path d="M19 42c6-8 15-11 24-8M77 42c-6-8-15-11-24-8" fill="none" stroke="#eef0f2" stroke-width="3.600" stroke-linecap="round"/>
    <path d="M34 62c4-6 9-9 14-9s10 3 14 9c-3 9-8 13-14 13s-11-4-14-13z" fill="#eef0f2"/><circle cx="36" cy="46" r="5.800" fill="#fff"/><circle cx="60" cy="46" r="5.800" fill="#fff"/><circle cx="38.500" cy="46.500" r="3.500" fill="${INK}"/><circle cx="62.500" cy="46.500" r="3.500" fill="${INK}"/>
    <path d="M43 58q5-3 10 0-1 5-5 5.500-4-.5-5-5.500z" fill="${INK}"/><path d="M41 67q9 5 15-3" fill="none" stroke="${INK}" stroke-width="2.400" stroke-linecap="round"/>
    <g transform="translate(66 55) rotate(14)"><path d="M3 29h20l-3-6H6zM8 22c3-4 3-7 2-10h6c-1 3-1 6 2 10z" fill="#f4e9cf"/><circle cx="13" cy="7.500" r="6" fill="#f4e9cf"/><path d="M7 12.500h12" stroke="#cdbb8d" stroke-width="2.400" stroke-linecap="round"/></g><path d="M63 87c-2-6 2-11 8-10 2-3 7-3 9 1 5 0 7 6 5 11-6 5-17 5-22-2z" fill="#4a505c"/>`],
  // Madame Quill: an owl who wrote the opening book and is disappointed in you
  viktor: ['#3f6f73', `<path d="M16 96c0-26 10-38 32-38s32 12 32 38z" fill="#6b4a3a"/><path d="M31 96c0-16 5-25 17-25s17 9 17 25z" fill="#d9b48a"/><g fill="none" stroke="#a87c55" stroke-width="2.200" stroke-linecap="round"><path d="M38 84q3 4 6 0M52 84q3 4 6 0M45 91q3 4 6 0"/></g>
    <path d="M15 14c8 1 14 4 18 9 9-4 21-4 30 0 4-5 10-8 18-9-1 8-3 13-6 17 3 5 4 10 4 15 0 17-13 28-31 28S17 63 17 46c0-5 1-10 4-15-3-4-5-9-6-17z" fill="#855d47"/>
    <path d="M48 36c-4-9-13-13-23-9-6 6-6 32 4 38 9 3 17-3 19-12 2 9 10 15 19 12 10-6 10-32 4-38-10-4-19 0-23 9z" fill="#e8cda6"/>
    <circle cx="34" cy="45" r="10.500" fill="#fff"/><circle cx="62" cy="45" r="10.500" fill="#fff"/><circle cx="34" cy="46" r="6.400" fill="#e9a52b"/><circle cx="62" cy="46" r="6.400" fill="#e9a52b"/>${eye(34, 46, 3.8)}${eye(62, 46, 3.8)}
    <path d="M22 41q12-9 23 0-2-9-11-9t-12 9zM51 41q11-9 23 0-3-9-12-9t-11 9z" fill="#855d47"/><path d="M48 50l5.500 6-5.500 10-5.500-10z" fill="#d9822b"/><path d="M48 50l5.500 6H48z" fill="#f0a54a"/>
    <circle cx="62" cy="45" r="12.500" fill="none" stroke="#f3cf5b" stroke-width="2.800"/><path d="M73 51c4 8 5 16 2 25" fill="none" stroke="#f3cf5b" stroke-width="1.800" stroke-linecap="round"/>
    <path d="M28 16l20-9 20 9-20 8z" fill="#26343a"/><path d="M38 19v5q10 5 20 0v-5l-10 5z" fill="#1a2529"/><path d="M30 17v9" stroke="#f3cf5b" stroke-width="2" stroke-linecap="round"/><circle cx="30" cy="28" r="2.600" fill="#f3cf5b"/>`],
  // Gravel: a mountain that learned chess because it had the time
  stone: ['#36424c', `<path d="M8 96c-2-16 4-27 16-30h48c12 3 18 14 16 30z" fill="#59646e"/><path d="M8 96c-2-16 4-27 16-30l8 12-7 18z" fill="#707c87"/><path d="M72 66l-9 14 8 16h17c2-16-4-27-16-30z" fill="#48525b"/>
    <path d="M20 34l10-19 21-6 21 9 9 21-3 24-13 13-31 1-15-14z" fill="#8a96a1"/><path d="M20 34l10-19 21-6-6 18-12 12z" fill="#a9b4bd"/><path d="M72 18l9 21-3 24-13 13-4-24 6-18z" fill="#68747f"/><path d="M19 63l15 14 31-1-7-13-22-2z" fill="#74808b"/>
    <path d="M20 34l10-19 21-6 14 6c-3 5-8 3-10 6-4 6-9 1-12 6-3 6-7 2-9 7-3 6-8 6-14 0z" fill="#6aa252"/><path d="M41 12c0-6 3-9 7-10 2 5 1 9-3 12z" fill="#8cc46d"/><path d="M47 13c2-5 6-7 10-6-1 5-4 8-9 8z" fill="#5a9145"/>
    <path d="M27 42l17 5-1 7H30zM73 42l-17 5 1 7h13z" fill="#26303a"/><path d="M31 46.500l11 3-1 3.500h-8zM69 46.500l-11 3 1 3.500h8z" fill="#7ff0d2"/><path d="M34 65l6-2 6 3 6-3 6 3 5-2" fill="none" stroke="#26303a" stroke-width="3.400" stroke-linejoin="round" stroke-linecap="round"/><path d="M62 24l4 7-3 5M29 58l-4-4" fill="none" stroke="#4d5963" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>`],
  // Tangle: an octopus who plays eight games at once and is bored in seven of them
  tangle: ['#27506b', `<g fill="none" stroke-linecap="round"><path d="M30 72C14 72 6 82 10 92M36 78c-10 4-15 12-12 20M66 72c16 0 24 10 20 20M60 78c10 4 15 12 12 20" stroke="#c9563f" stroke-width="10"/><path d="M44 78c-3 8-4 14-2 20M53 78c3 8 4 14 2 20" stroke="#e2705a" stroke-width="10"/><path d="M27 66C12 62 8 50 14 44" stroke="#e2705a" stroke-width="8"/><path d="M69 66c15-4 19-16 13-22" stroke="#e2705a" stroke-width="8"/></g>
    <path d="M21 44C21 22 33 9 48 9s27 13 27 35c0 13-4 20-8 27-4 8-11 11-19 11s-15-3-19-11c-4-7-8-14-8-27z" fill="#f08a70"/><path d="M54 10c13 4 21 16 21 34 0 13-4 20-8 27-4 8-11 11-19 11 14-10 20-22 18-40-1-14-6-25-12-32z" fill="#e2705a"/>
    <g fill="#f8b49f"><circle cx="37" cy="21" r="4"/><circle cx="46" cy="15" r="2.400"/><circle cx="31" cy="30" r="2.400"/></g>
    <circle cx="37" cy="47" r="9" fill="#fff"/><circle cx="60" cy="47" r="9" fill="#fff"/>${eye(38, 49, 4.4)}${eye(61, 49, 4.4)}<path d="M27.500 45a9.500 9.500 0 0 1 19 0zM50.500 45a9.500 9.500 0 0 1 19 0z" fill="#cf5f49"/>
    <path d="M42 66q7 3 13-2" fill="none" stroke="#7d2f22" stroke-width="2.600" stroke-linecap="round"/><g fill="#f8c9b8"><circle cx="13" cy="50" r="1.600"/><circle cx="16" cy="57" r="1.600"/><circle cx="84" cy="50" r="1.600"/><circle cx="80" cy="57" r="1.600"/></g>
    <g transform="translate(4 22)"><path d="M3 21h15l-2-5H5zM7 15l1-6h5l1 6z" fill="#f4e9cf"/><circle cx="10.500" cy="6" r="4.200" fill="#f4e9cf"/></g><g transform="translate(74 22)"><path d="M2 21h15l-2-5H4zM5 15V6h2.500v2h2V6h2v2h2V6H16v9z" fill="#2a2f36"/></g>`],
};
let n = 0;
export function portrait(id, size = 64) {
  const a = ART[id]; if (!a) return null; const k = 'pt' + n++, el = document.createElement('span'); el.className = 'face'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="0 0 96 96" width="${size}" height="${size}"><clipPath id="${k}"><rect width="96" height="96" rx="22"/></clipPath><g clip-path="url(#${k})"><rect width="96" height="96" fill="${a[0]}"/><circle cx="48" cy="104" r="62" fill="#fff" opacity=".13"/>${a[1]}</g></svg>`;
  return el;
}
