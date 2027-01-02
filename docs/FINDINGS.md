# Findings: does the coach work at every level?

Data: CC0 games from database.lichess.org (November 2026, rated blitz and rapid, with clocks). Ratings are Lichess ratings.
Scripts: `tools/ranks.mjs`, `tools/rank-report.mjs`. No player names are kept.

## 1. First check, version 33 (600 games, 100 per level, almost every game from a different player)
| | <900 | 900+ | 1200+ | 1500+ | 1800+ | 2100+ |
|---|---|---|---|---|---|---|
| Big mistakes per game | 5.1 | 4.0 | 4.2 | 4.0 | 3.5 | 3.2 |
| Only a general reason | 26% | 31% | 35% | 38% | 42% | 42% |
| No pattern name | 17% | 22% | 26% | 32% | 33% | 35% |
| Better move not explained | 22% | 31% | 38% | 43% | 43% | 39% |
| Library puzzles within 200 points | 1128 | 249 | 59 | 37 | 0 | 0 |

- Practice opponents stop at 1900.
- Attacking and endgame skills hardly change above 900. "Winning won positions" is noisy.
- 8 of 600 games were skipped: two comments in a row ("White offers draw") broke the game reader.
- Good: 94% of games at 2100+ still have a big mistake to learn from; an opening lesson fits 77-86% of games.
- Not shown by this test: whether the app finds one person's repeated mistakes. That needs many games per player.

## 2. One person, many games (1,500 games, 30 players, 5 per level, 50 games each)
- The main focus was "Allowing your opponent's tactics" for 24 of 30 players. True, but not personal: people of one level share their biggest mistake.
- Personal differences are real for some mistakes: a player's odd and even games agree (r about 0.4 to 0.6 inside a level) for allowed tactics, opening rules, bad trades, missed tactics and unsafe squares. For lost pawns there is no personal difference at all.
- Ranking by "unusual for your level" instead of by cost gives more variety but less stable advice, so the cost ranking stays.
- New: "Your own habit". A mistake clearly above the level's normal rate. Found for 14 of 30 players, 8 different kinds. In games not used to find it, it came 1.4 times as often as normal (above normal in 8 of 11 cases; a small sample).
- Profile skills agree between halves (r 0.41 to 0.71). Endgames are the least certain. After 30 games, 7 more games move a score by 5 or more in 18% of cases, and no clear verdict was lost. So: first result after 30 games, no "better/weaker" before that, and the result on screen stays frozen until a new one is ready.

## 3. Quiet mistakes
- Test: ask the engine what happens if you pass. Three causes: your move did harm, you did not stop their plan, or you missed something good.
- 78% of the unnamed mistakes got a name. On 174 good quiet moves the test gave a name 7 times.
- Names follow the ideas in chess books: prophylaxis, initiative, passive pieces, pawn breaks, weak squares, trade timing.

## 4. New version, same kind of measurement (the 1,500 games above)
| | <900 | 900+ | 1200+ | 1500+ | 1800+ | 2100+ |
|---|---|---|---|---|---|---|
| No pattern name | 2% | 4% | 6% | 6% | 6% | 8% |
| Only a general reason | 12% | 12% | 14% | 15% | 16% | 17% |
| Better move not explained | 4% | 7% | 9% | 10% | 11% | 12% |
| Library questions within 200 points | 1419 | 1346 | 1188 | 931 | 974 | 872 |

## 5. Marks for moves
- Cutoffs published by Chess.com: 2, 5, 10 and 20 points of the chance to win. "Brilliant" is a good sacrifice, "great" is the only good move, "miss" is a mistake of the opponent that was not used.
- Different from Chess.com: the engine, its thinking time, and their chance to win also depends on the rating. So counts and accuracy will not be identical.
- 35 clear sacrifices in 600 games (both players): about one in 17 games.
- The engine's memory is emptied before each review, so the same game always gets the same marks (608 of 608 moves).

## 6. Opponents
Big mistakes per 100 moves when playing itself: Swipe 7.6, Madame Quill 3.1, Gravel 2.0, Tangle 0.6. Tangle scored 8.5 of 12 against Gravel, Gravel 10.5 of 12 against Madame Quill. No real rating has been measured.

## 7. Marks compared with six Chess.com reviews (12 players, 448 moves)
- The dots on their graph show which move got which mark, so single moves could be compared, not only totals.
- Counts agree for about 81% of the moves. Average accuracy difference: 4.9 points (9.9 before). On games left out of the fit: about 7.
- Kept only changes that helped in most games and hurt in none: a big step down in a decided game is a Mistake; Great also for strong captures and with a longer look (24 found, 28 in theirs); a piece left under attack for something stronger can be Brilliant below 1000. A larger fit with many settings was rejected: it did worse on the game it had not seen.
- Tricky: 4 in 186 games. Another site counted 1 in 240 for Chess.com.
- "Played like": rating, accuracy and result (200 points for a win: average difference 70 on ten known ratings, all from players around 400). In 186 games from every level, accuracy and rating were only weakly linked (r = 0.26), so it is shown as a rough guess.
- Each engine question for a mark starts with an empty memory: same game, same marks, also while other work is running (4 of 4 games).
- Chess.com's API guidance: do not copy their mark icons, feature names, board colours or design, and say that the app is not affiliated. So the judging is close to theirs, the look and the names of the screens are our own.

## 8. Marks compared with 30 more reviews, move by move (version 36)
Two public projects on GitHub saved real reviews as test data: the mark of every move in 30 games (2,107 moves, 29 games between players rated 270 to 930, one around 2400), and the accuracy of 796 players. Only used for measuring: none of their code or data is in the app.

| | Version 35 | Version 36 |
|---|---|---|
| Same mark, 2,107 moves | 57.8% | 62.5% |
| Mark counts, difference in total | 794 | 714 |
| Accuracy, 30 players | 6.4 points off | 4.9 |
| Played like, 20 known ratings | 137 off | 122 |
| of these, the ten from section 7 | 70 | 110 |
| of these, the ten others | 205 | 135 |

- With their engine scores, their published cutoffs explain about 80% of the ordinary marks. With our scores: 55%. So the engine is the main difference. They score a clear advantage 1.3 to 1.7 times higher. Moving our scores to that scale helped most (58% to 64% of ordinary marks on games left out).
- A big drop is a Blunder only if it also loses pieces or the game; otherwise it is a Mistake.
- A longer look at every position (90,000 instead of 40,000 nodes) gave 1.8 points more. 150,000 gave only 0.7 more.
- Other limits for Miss and Great were tried (19 changes): none helped.
- Accuracy: decay 0.09 and power 0.37 from the public study. On its 796 players: 4.3 points off, our old way 7.5.
- Played like: the result counts less for stronger players. On 26 ratings with the real accuracy, games left out: 135 off (old: 188). Three opponents got only 100 there with an accuracy of 65 to 80; no simple rule explains that.
- Still different: Best and Excellent are mixed up most (270 of 790 differences), because two engines often like different moves. Players between 950 and 2300 are not covered for single marks.

## 9. Played like, with 14 more known results (version 37)
A third public project on GitHub keeps nine real review summaries as test data (14 with a Game Rating). Only used for measuring. Now 34 known results.
- Correction to section 8: on these 14, version 36 was 200 points off, and 154 on all 34.
- With the exact accuracy, rating and accuracy alone are best: 237 + 0.74 x rating + 32.4 x (accuracy - 70). Games left out: 100 points off on the 14 new ones (old formula: 168), 108 on 31 (old: 144). The result and the opponent's accuracy did not help.
- Three results do not fit: opponents rated 363 to 380 who lost got only 100 with accuracies of 65 to 80. With them, the new formula is 147 off and the old one 141.
- With our own accuracy no formula was clearly better, so those games keep the old one. One accuracy point is worth about 32 rating points, and our accuracy is 4 to 5 points off.
- Chess.com publishes the accuracy of games that were reviewed there. The app now shows that number and uses it.

## 10. Equally good moves (version 38)
- When a move keeps the score but is not the engine's first choice, it is now also Best (before: Excellent). Same mark on 2,107 moves: 62.5% to 63.4%. Count differences on six own games: 163 to 127 of 420. In a long game with many equally good moves: Best 37 to 53 (theirs 53), Excellent 34 to 18 (theirs 8).

## 11. Checked against the official description (1 January 2027, nothing changed)
- Chess.com's help page lists the cutoffs we use (0, 2, 5, 10, 20 points). It says the rating also changes the chance to win, but not how.
- Curve by rating, tested on the marked games: below 500 the best slope is 0.0028 (ours), 500 to 930 0.0031 (one percent point or less better). The only 2400 game fits better with a steeper curve (0.007: 47 of 64 marks, ours 41), but it is one game.
- Real results, 2,069 Lichess games, 11,397 positions: the slope rises from 0.0012 (below 600) to 0.0019 (1400 and up). So the rating matters, but by a factor of about 1.5 and not 2.5. Too little evidence to choose numbers. Needed: marked games from players rated 1000 to 2400.
- Great only when the result changes (losing to equal, equal to winning): 30 to 37 of 82 found, ours finds 45. Miss only from a winning position: 52 to 69 of 107, ours 72. Both kept as they are.

## 12. Other engine versions (1 January 2027, nothing changed)
All 2,137 positions of the 30 marked games, 100,000 nodes each (16: 50,000). For each engine the scale was learned on other games. About 900 ordinary marks, so differences under 3 points are noise.

| Stockfish | Ordinary marks the same | Average gap to their chance to win |
|---|---|---|
| 11 / 14.1 classic | 48% / 57% | 3.3 / 3.0 |
| 14.1 / 15 / 16 (40 to 47 MB) | 64% / 63% / 65% | 1.9 / 1.7 / 1.7 |
| 17.1 lite / 18 lite (7 MB) | 66% / 63% | 1.9 / 2.0 |
| **19 lite (1.8 MB, ours)** | **65%** | **1.8** |
| 17.1 / 18 / 19 large (79 to 113 MB) | 66% / 67% / 66% | 1.7 / 1.6 / 1.5 |
| 18 large, 400,000 nodes | 67% | 1.4 |

No version is clearly theirs. Even the largest one with four times the work gains about 2 points, so a server would not help the marks much. Kept 19 lite.

## 13. The player's rating changes the marks (version 39)
- A public project studied Chess.com reviews of strong players and found a curve where the same advantage is worth less at a low rating. Checked on our 30 games with Chess.com's own engine scores: 81% to 84% of the ordinary marks, and at 2400 16% to 80% (25 marks).
- With our engine: 2400 41 to 46 of 64 marks, all games 63.4% to 63.8%, count differences 718 to 704. Six own games 127 to 129 (no change).
- Between 930 and 2300 we still have no marked game, so the curve is a straight line there.
- A forum user wrote that the opponent's rating changes the Game Rating strongly. On our 36 known ratings that made the formula worse (143 to 161 off or more). Not used.
- Reddit is blocked for us.

## 14. A large outside dataset (version 40)
A public research project (AGPL) holds reviews of 1,005 games of strong players: the mark, the engine score and the best move of Chess.com for 77,700 moves. Another has 16 new games at 400 to 830. Only used for measuring. Tuned on 100 + 16 games and our older 30; then tested on 100 strong games that neither version had seen (7,874 moves):

| | Version 39 | Version 40 |
|---|---|---|
| Same mark | 58.6% | 62.5% |
| Same or the neighbouring mark | 78.2% | 81.9% |
| Brilliant found (of 131) / wrong | 18 / 5 | 73 / 27 |
| Great found (of 373) | 152 | 200 |
| Book found (of 665) | 379 | 663 |
| Count differences | 2884 | 2478 |

- Honest numbers for fresh games are lower than section 8 (62 to 64%), because those 30 games were also used for tuning. 16 fresh games at 400 to 830: 57.0% before and 56.9% now. Six own games: count differences 129 to 137 of 420.
- With Chess.com's own scores, the official limits plus a win-draw-loss curve (120, 70 to 85; scale 1.1 for strong players, about 3 for beginners) explain 88 to 93% of the ordinary marks.
- In uneven games the average rating of both players fits best (87%; own rating 80 to 85%; 213 moves).
- Book ends where the opening link in the game says. Links without moves keep our own list.
- Brilliant: from one point for the moved piece, two for another piece; no longer excluded when another move also wins (only from 9 pawns up).
- Another project that studied the same data found that Chess.com changes about 10% of its own marks when it reviews a game again, and reaches 68.7% with many extra rules.

## 15. Version 41: captures and "great" (January 2027)

Since March 2026 the official review uses its own engine, "Torch Human" (shown in its settings). That engine is not public, so some difference always stays.

One of our own games (153 half-moves) was reviewed there again with both ratings entered as 1500 instead of about 400:

- Accuracy: 46.4 / 44.0 and 46.3 / 43.9. The rating does not change it.
- At least 14 of the 152 marks changed. Great went from 13 to 7. Several of the lost ones simply took something.
- Game Rating: 150 / 100 and 750 / 700.

Checked on games with known marks: our "great" for captures that win something.

| Games | Was best there | Was great there |
|---|---|---|
| Strong players, used to find the rule | 63 | 11 |
| Strong players, fresh | 80 | 15 |
| Below 1000 | 21 | 32 |

So from 1200 up such a capture is now "best". The exact limit between 1000 and 1500 is not known. Fresh games: same mark 62.5% to 63.4%; great 200 right of 396 to 185 right of 300.

Did not help: a small model of human moves, to guess Best or Great (14,000 moves). Nine other formulas for "Played like" (32 known results, whole games left out): none better. At 1200 to 1500 our formula is about 170 to 220 too low (4 results, 2 games).

## 16. Version 42: a personal plan, and an honest "is it working?" (January 2027)

- Accuracy: on 260 known results (130 games, 650 to 2000) the average difference went from 4.3 to 2.7 points, measured on games left out. Losses under 1.8 points of winning chance are noise of the engine. Six own games: 3.6 to 2.5.
- The main mistake is the same for most players, also at 200 and at 1900. That is true, not a fault of the sorting. What can differ honestly: a habit that is clearly above the level (at 85% certainty it came back 1.4 to 1.5 times as often as normal in other games; at 75% it did not hold up), the weakest skill, the kind of tactic, and the lesson that fits the rating.
- A chosen mistake gets rarer by itself. 30 players who never trained, 60 tries: "clearly less often" was said 11 times with the raw number, 3 times after correcting for the choice, and a mistake was called beaten 11 times before and once after.
- Explanations that name a concrete win, loss or threat: 52 to 61% before, 66 to 75% now (five players, 588 mistakes). Another 21 to 30% only say how much the chance to win changes.

## 17. How strong the opponents are (version 43)
Each opponent played 20 to 30 games against the next stronger one. Strength was fitted to all results together.
The scale is fixed at Tomb, whose choices fitted 958 moves of real opponents rated 340 to 430 best, so it is called 400. The other levels follow from the results and are rounded.
Expect an error of about 150 to 200 points: few games per pair, and bots that play each other are not people. Ember, Iron and Gorgon were moved a little after the measurement to close gaps, so their numbers are estimates.
Nobody has a playing habit. They choose among the moves that people of their level play; the stronger ones also check for blunders. The stories are only for fun.

## 18. Shorter explanations (version 43)
On 2377 explanations from real games: the middle one went from 21 words to 10 or 11, and the longest from 52 to 18. The complete text is behind "Tell me more".

## 19. Openings by level (versions 46 to 48)
4.5 million rated Lichess games (December 2026, CC0). How rare the position of a listed mistake is comes from 184,000 of them. Results of the Italian Game used to count every game with e4 e5; now only games that reach it.

## 20. Review with 25 simulated players (version 47)
Five personalities at 300, 700, 1100, 1500 and 2000. What changed after it: search that ignores accents and apostrophes, labels that do not contradict each other, five key moments first, fewer "is it safe?" questions from 1400 up, 576 deep puzzles (Lichess, CC0), fast mode, a short session, a calmer coach.

## 21. Opponents that play like people (version 48)
5,760 positions from rated games, 720 for each of eight levels, scored with Stockfish. Only positions that were not decided yet.

| Players rated about | Best move | Lost chance to win per move | Big mistakes |
|---|---|---|---|
| 400 | 30% | 9.3 | 28% |
| 700 | 33% | 7.4 | 24% |
| 1000 | 33% | 6.1 | 20% |
| 1300 | 34% | 5.8 | 18% |
| 1600 | 38% | 5.1 | 17% |
| 1900 | 41% | 3.9 | 11% |
| 2100 | 39% | 3.9 | 11% |
| 2300 | 45% | 3.3 | 9% |

Before, the opponents from about 850 up looked again for blunders with Stockfish. Void (1950) then played the best move in 67% of the positions and lost 0.8 per move: much more like a computer than a person of 1950. Gravel (1650): 61% and 1.3.
Now the networks choose alone up to 1650, and they fit people of their level closely without any help. Above that there is no network, so a very short look by Stockfish removes the worst moves, and the human choice decides between the rest: Void 41% and 3.9, Tyrant (2100) 40% and 3.5, Splice (2300) 42% and 3.3.
Strength here means: the same quality of moves as people of that rating. Nobody has played them in rated games, so expect an error of 150 to 200 points.
