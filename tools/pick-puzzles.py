# Picks well-tested puzzles for every level from the CC0 Lichess puzzle database.
# python3 tools/pick-puzzles.py lichess_db_puzzle.csv.zst out.csv
import csv, io, random, sys, zstandard
random.seed(11)
MAP = [('missed_mate', {'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4'}), ('their_plan', {'defensiveMove'}), ('initiative', {'quietMove'}), ('endgame', {'pawnEndgame', 'rookEndgame', 'bishopEndgame', 'knightEndgame'}),
       ('passed_pawn', {'advancedPawn', 'promotion'}), ('missed_capture', {'hangingPiece'}), ('missed_tactic', {'fork', 'pin', 'skewer', 'discoveredAttack', 'deflection', 'attraction', 'interference', 'trappedPiece', 'intermezzo', 'clearance', 'capturingDefender'}), ('initiative', {'kingsideAttack', 'exposedKing'})]
KEEP = 90; pool, seen, n = {}, {}, 0
with open(sys.argv[1], 'rb') as f:
    for r in csv.DictReader(io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f), encoding='utf8')):
        n += 1; rt = int(r['Rating'])
        if not 900 <= rt < 2700 or int(r['Popularity']) < 90 or int(r['NbPlays']) < 800 or int(r['RatingDeviation']) > 85: continue
        t = set(r['Themes'].split()); p = next((k for k, s in MAP if s & t), None); L = len(r['Moves'].split())
        if not p or L > (8 if p != 'endgame' else 10): continue
        k = (p, rt // 100); seen[k] = seen.get(k, 0) + 1; row = [r['PuzzleId'], r['FEN'], r['Moves'], rt, p]; b = pool.setdefault(k, [])
        if len(b) < KEEP: b.append(row)
        else:
            j = random.randrange(seen[k]); 
            if j < KEEP: b[j] = row
w = csv.writer(open(sys.argv[2], 'w')); [w.writerow(x) for k in sorted(pool) for x in pool[k]]
print(n, 'read;', sum(map(len, pool.values())), 'kept'); 
for p in dict(MAP): print(p, [len(pool.get((p, b), [])) for b in range(9, 27)])
