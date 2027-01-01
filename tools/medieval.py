# Renders tools/medieval.cpp into img/medieval/*.webp.
# g++ -O3 -ffast-math -fopenmp tools/medieval.cpp -o medieval && python3 tools/medieval.py ./medieval
import os, subprocess, sys
from PIL import Image, ImageFilter
N, OUT = 960, 'img/medieval'; os.makedirs(OUT, exist_ok=True)
for name, k in dict(king='k', queen='q', bishop='b', knight='n', rook='r', pawn='p').items():
    for dark in (0, 1):
        raw = f'{OUT}/raw'; subprocess.run([sys.argv[1], name, str(dark), raw, str(N)], check=True)
        pic = Image.frombytes('RGBA', (N, N), open(raw, 'rb').read()); os.remove(raw)
        rim = pic.split()[3].filter(ImageFilter.MaxFilter(11 if dark else 19)).filter(ImageFilter.GaussianBlur(N * .0015))      # a thin dark edge, so light pieces stand out on light squares
        o = Image.new('RGBA', (N, N), (8, 3, 2, 0) if dark else (44, 24, 6, 0)); o.putalpha(rim); o.alpha_composite(pic)
        o.resize((256, 256), Image.LANCZOS).save(f'{OUT}/{k}{"wb"[dark]}.webp', quality=86, alpha_quality=95, method=6)
