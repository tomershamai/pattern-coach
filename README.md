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
- Patterns are ranked by winning chances lost per game over your last 30 checked games.
- The top one becomes the focus. It is cleared when, over at least 20 new games, it happens at 60% of its old rate or less and the drop is unlikely (under 10%) to be luck. All these numbers are in `RULES` in `js/focus.js`.
- A cleared pattern can return if it creeps back.

## Changing it
After changing any file, raise the number in `CACHE` at the top of `sw.js` so phones pick up the new engine files. Tests: `node --test tests/core.test.mjs`.
`tools/` holds the scripts that built `data/puzzles.json`; the app does not need them.

Licence: GPL-3.0-or-later. See LICENSES.txt for the parts it includes.
