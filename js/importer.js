// Loads games from Chess.com's public data, or from an uploaded PGN file.
const API = 'https://api.chess.com/pub/player/';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getJson(url) {
  for (let i = 0; ; i++) {
    let res; try { res = await fetch(url); } catch { res = null; }
    if (res?.ok) return res.json();
    if (res?.status === 404 || res?.status === 410) throw Object.assign(new Error('not found'), { code: 404 });
    if (i >= 3) throw new Error(res ? `Chess.com has a problem now (error ${res.status}). Try again in a minute.` : "The app can't reach Chess.com. Check your internet connection, or add a PGN file in Settings.");
    await sleep(1000 * 2 ** i);
  }
}

// Name, picture and current ratings for the Profile page. Nice to have, so a problem is not an error: null means "not known now".
export async function fetchPlayer(user) {
  const get = async tail => { try { const r = await fetch(API + encodeURIComponent(user.toLowerCase()) + tail); return r.ok ? await r.json() : null; } catch { return null; } };
  const [j, st] = await Promise.all([get(''), get('/stats')]); if (!j && !st) return null;
  return { ...(j && { name: j.name || '', avatar: /^https:\/\//.test(j.avatar || '') ? j.avatar : '' }), ...(st && { ratings: readStats(st) }) };
}
export function readStats(st) {
  return Object.fromEntries(['rapid', 'blitz', 'bullet', 'daily'].map(c => [c, st['chess_' + c]?.last]).filter(x => x[1]?.rating).map(([c, l]) => [c, { rating: l.rating, at: l.date || 0 }]));
}
// The newest rating we know for each kind of game: from Chess.com itself, or from a loaded game when that is newer (or there is no connection).
export function ratingsOf(games, known = {}) {
  return ['blitz', 'rapid', 'bullet', 'daily'].map(c => {
    const g = games.filter(g => g.timeClass === c && g.rating).sort((a, b) => b.endTime - a.endTime)[0], k = known[c]; return [c, g && (!k || g.endTime > k.at) ? g.rating : k?.rating];
  }).filter(x => x[1]);
}

export function fromApi(g, user) {
  const u = user.toLowerCase(), color = g.white.username.toLowerCase() === u ? 'w' : 'b';
  const me = color === 'w' ? g.white : g.black, opp = color === 'w' ? g.black : g.white;
  const draw = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];
  return { id: g.url.split('/').pop(), url: g.url, pgn: g.pgn, color, timeControl: g.time_control, timeClass: g.time_class, endTime: g.end_time,
    rating: me.rating, opponent: opp.username, oppRating: opp.rating, result: me.result === 'win' ? 'win' : draw.includes(me.result) ? 'draw' : 'loss', how: me.result === 'win' ? opp.result : me.result, ...(g.accuracies && { theirs: color === 'w' ? [g.accuracies.white, g.accuracies.black] : [g.accuracies.black, g.accuracies.white] }) };
}

// Newest first, one month at a time, until we have `want` games and have caught up with `newest`.
export async function fetchGames(user, { want, classes, newest = 0, known = new Set(), onProgress, onKnown }) {
  let list; try { list = (await getJson(API + encodeURIComponent(user.toLowerCase()) + '/games/archives')).archives; }
  catch (e) { if (e.code === 404) throw new Error(`Chess.com has no player called "${user}". Check the spelling.`); throw e; }
  const out = []; let have = 0;
  for (const url of list.reverse()) {
    onProgress?.(out.length);
    const { games } = await getJson(url.replace('http:', 'https:'));
    let oldest = Infinity;
    for (const g of games) {
      oldest = Math.min(oldest, g.end_time);
      if (g.rules !== 'chess' || !g.pgn || !classes.includes(g.time_class) || !/\n1\. /.test(g.pgn)) continue;
      have++; const x = fromApi(g, user); if (!known.has(x.id)) out.push(x); else onKnown?.(x);
    }
    if (have >= want && oldest <= newest) break;
    if (have >= want && !newest) break;
  }
  return out;
}

export function parsePgnFile(text, user) {
  const head = (p, k) => (p.match(new RegExp(`\\[${k} "([^"]*)"`)) || [])[1];
  const out = []; let skipped = 0;
  for (const pgn of text.replace(/\r/g, '').split(/\n(?=\[Event )/)) {
    const w = head(pgn, 'White'), b = head(pgn, 'Black'); if (!w || !b) continue;
    const u = user.toLowerCase(), color = w.toLowerCase() === u ? 'w' : b.toLowerCase() === u ? 'b' : null;
    if (!color || head(pgn, 'Variant') || head(pgn, 'SetUp') === '1') { skipped++; continue; }
    const url = head(pgn, 'Link') || head(pgn, 'Site') || '', date = head(pgn, 'EndDate') || head(pgn, 'UTCDate') || head(pgn, 'Date') || '';
    const time = (head(pgn, 'EndTime') || head(pgn, 'UTCTime') || '00:00:00').slice(0, 8);
    const endTime = Date.parse(date.replace(/\./g, '-') + 'T' + time + 'Z') / 1000 || 0;
    const tc = head(pgn, 'TimeControl') || '', [base, inc = 0] = tc.split('+').map(Number), est = base + 40 * inc;
    const r = head(pgn, 'Result');
    const id = /\d$/.test(url) || /lichess/.test(url) ? url.split('/').pop() : `${w}-${b}-${endTime}`;
    out.push({ id, url, pgn, color, timeControl: tc, timeClass: tc.includes('/') ? 'daily' : est < 180 ? 'bullet' : est < 600 ? 'blitz' : 'rapid', endTime,
      rating: +head(pgn, color === 'w' ? 'WhiteElo' : 'BlackElo') || null, oppRating: +head(pgn, color === 'w' ? 'BlackElo' : 'WhiteElo') || null, opponent: color === 'w' ? b : w,
      result: r === '1/2-1/2' ? 'draw' : (r === '1-0') === (color === 'w') ? 'win' : 'loss', how: '' });
  }
  return { games: out, skipped };
}
