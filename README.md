# Pattern Coach

Finds the mistake that costs you the most chess games, trains it, checks your new games to see if it is fading, then moves to the next one. Runs entirely in the browser, on phone and desktop. No accounts, no server, no tracking: games and progress stay on the device.

## Put it online (GitHub Pages)
1. Create a public repository on GitHub.
2. Choose "uploading an existing file" and drag in everything inside this folder (not the folder itself). Commit.
3. Settings > Pages > Source: "Deploy from a branch", branch `main`, folder `/ (root)`. Save.
4. After a minute or two the link appears on that page: `https://YOUR-NAME.github.io/YOUR-REPO/`.

## Try it on a computer first
In this folder run `python serve.py`, then open http://localhost:8000. Opening index.html directly will not work.

## How it decides
- A move is costly when it drops your winning chances by 10 points or more, confirmed by a deeper second look from Stockfish.
- Each costly move gets one pattern name from fixed rules in `js/core.js`.
- Patterns are ranked by winning chances lost over your last 30 checked games. Each game counts once per pattern, by its worst case, so one messy game can't decide the ranking.
- A category needs its own evidence. If nothing fits, the move is "unsorted" and never becomes the focus.
- The top one becomes the focus. It is cleared when, over at least 20 new games, it shows up in 60% as many games as before or fewer, and the drop is unlikely (under 15%) to be luck. All these numbers are in `RULES` in `js/focus.js`.
- A cleared pattern can return if it creeps back.
- The "why" texts in `js/ideas.js` are worked out from the board and the engine line. When nothing can be proven, the app says so.

## Bots, coach and openings
- Opponents choose among the moves that people of their rating play (Maia networks). From 1950 up a very short look by Stockfish removes the worst ones. Their levels are fitted to real players, see docs/FINDINGS.md, 21. `js/bot.js` also holds the older way, used when a network file is missing.
- The coach steps in when a move costs 12 or more points of winning chances.
- Opening lines are in `js/openings.js`. `tools/check-openings.mjs` checks every taught move with Stockfish.
- The bars in the Openings tab compare each opening's results below a 1000 rating with the average for that side: LWSED (3.06M Lichess games, September 2026), Chessigma (Chess.com games, October 2025 to October 2026) and Chessbook. The numbers are in `EDGE` in `js/openings.js`.
- Opening names and the bots' opening moves come from github.com/lichess-org/chess-openings (CC0).

## Changing it
After changing any file, raise the number in `CACHE` at the top of `sw.js` so phones pick up the new engine files. Tests: `node --test tests/core.test.mjs`.
`tools/` holds the scripts that built `data/puzzles.json`; the app does not need them.

Licence: GPL-3.0-or-later. See LICENSES.txt for the parts it includes.

Practice (Openings tab): the opponent's moves come from the Maia networks (data/human-*.bin), chosen by the rating of the player's recent opponents, plus replies met in their own games. Stockfish only judges the player's moves.
