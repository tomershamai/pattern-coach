# Picks long and quiet puzzles for strong players from the CC0 Lichess puzzle database.
# python3 tools/pick-deep.py lichess_db_puzzle.csv.zst data/puzzles-deep.json
import csv, io, json, random, sys, zstandard
random.seed(7)
KEEP = 12; pool, seen = {}, {}
def kind(t, L, rt):
    mate = any(x.startswith('mate') for x in t)
    if L >= 8 and not mate and 'endgame' not in t: return 'calc'
    if 'quietMove' in t and not mate and L >= 4: return 'quiet'
    if 'defensiveMove' in t and L >= 4: return 'defend'
    if 'endgame' in t and not mate and L >= 6 and t & {'pawnEndgame', 'rookEndgame', 'bishopEndgame', 'knightEndgame', 'queenEndgame', 'queenRookEndgame', 'zugzwang'}: return 'ending'
with open(sys.argv[1], 'rb') as f:
    for r in csv.DictReader(io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f), encoding='utf8')):
        rt = int(r['Rating'])
        if not 1500 <= rt < 2700 or int(r['Popularity']) < 92 or int(r['NbPlays']) < 1000 or int(r['RatingDeviation']) > 85: continue
        L = len(r['Moves'].split())
        if L > 14: continue
        k = kind(set(r['Themes'].split()), L, rt)
        if not k: continue
        b = (k, rt // 100); seen[b] = seen.get(b, 0) + 1; l = pool.setdefault(b, []); m = r['Moves'].split(); x = [r['PuzzleId'], k, rt, r['FEN'], m[0], ' '.join(m[1:])]
        if len(l) < KEEP: l.append(x)
        else:
            j = random.randrange(seen[b])
            if j < KEEP: l[j] = x
out = [x for k in sorted(pool) for x in pool[k]]; json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'))
for k in ('calc', 'quiet', 'defend', 'ending'): print(k, [(len(pool.get((k, b), [])), seen.get((k, b), 0)) for b in range(15, 27)])
print(len(out))
