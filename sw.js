// Keeps a copy of the app on the device so it opens without a connection.
const CACHE = 'pattern-coach-48';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/pieces.css', 'css/chessground.base.css', 'css/chessground.cburnett.css', 'css/familjen.woff2',
  'js/app.js', 'js/coach.js', 'js/says.js', 'js/share.js', 'js/core.js', 'js/ideas.js', 'js/ui.js', 'js/remember.js', 'js/bot.js', 'js/faces.js', 'js/look.js', 'js/scenes.js', 'js/motion.js', 'css/fredoka.woff2', 'css/pixelify.woff2', 'css/playfair.woff2', 'img/felt.webp', 'img/medieval/kw.webp', 'img/medieval/kb.webp', 'img/medieval/qw.webp', 'img/medieval/qb.webp', 'img/medieval/bw.webp', 'img/medieval/bb.webp', 'img/medieval/nw.webp', 'img/medieval/nb.webp', 'img/medieval/rw.webp', 'img/medieval/rb.webp', 'img/medieval/pw.webp', 'img/medieval/pb.webp', 'img/wood.webp', 'img/marble.webp', 'img/paper.webp', 'img/water.webp', 'js/play.js', 'js/pace.js', 'js/skills.js', 'js/profile.js', 'js/quiet.js', 'js/levels.js', 'js/marks.js', 'js/review.js', 'js/replay.js', 'js/endgames.js', 'js/endgames-view.js', 'js/openings.js', 'js/openings-more.js', 'js/plans.js', 'js/openings-view.js', 'js/opening-facts.js', 'js/opening-stats.js', 'js/human.js', 'js/practice.js', 'js/practice-view.js', 'js/engine.js', 'js/analyse.js', 'js/focus.js', 'js/importer.js', 'js/puzzles.js', 'js/store.js',
  'vendor/chess.js', 'vendor/chessground.js', 'engine/stockfish-19-lite-single.js', 'engine/stockfish-19-lite-single.wasm', 'data/puzzles.json', 'data/puzzles-2.json', 'data/puzzles-deep.json', 'data/book.json', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pattern-coach-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/engine/')) { e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); return; }
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
