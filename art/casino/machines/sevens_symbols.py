"""Cuts Lucky Sevens' reel symbols out of the painted machine (sevens-source.jpg), so the
reels match the cabinet. Each comes from one painted reel cell, lifted off its violet
background into a 320x320 PNG under games/casino/public/art/slots/sevens/. The scatter
(the BONUS coin) stays the 3D render from art/casino/3d.

    python -I art/casino/machines/sevens_symbols.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'games/casino/public/art/slots/sevens'
# the painted reel window's cell edges
XS = [250, 337.5, 427.5, 515, 602.5, 695]
YS = [402 + i * 89.6 for i in range(6)]
# symbol id -> (row, column) of the painted cell it's taken from
CELLS = {
    'lemon': (3, 2),    # horseshoe
    'cherry': (4, 3),   # cherries
    'plum': (3, 0),     # bell
    'bell': (1, 4),     # BAR BAR
    'bar': (0, 4),      # gold 7
    'seven': (0, 0),    # flaming red 7
    'diamond': (0, 2),  # diamond 7
    'wild': (2, 4),     # flaming WILD
}

src = Image.open(HERE / 'sevens-source.jpg').convert('RGB')
for name, (r, c) in CELLS.items():
    box = (round(XS[c]) + 3, round(YS[r]) + 2, round(XS[c + 1]) - 3, round(YS[r + 1]) - 2)
    cell = src.crop(box)
    side = max(cell.size)
    sq = Image.new('RGB', (side, side))
    sq.paste(cell, ((side - cell.width) // 2, (side - cell.height) // 2))
    big = sq.resize((320, 320), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2, percent=50, threshold=2))
    a = np.asarray(big).astype(np.float32)
    # the background is the cell's own violet: its colour from the border pixels
    border = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    diff = np.abs(a - bg).max(axis=2)
    lum = a.mean(axis=2)
    alpha = np.clip((diff - 22) / 50, 0, 1) * np.clip((lum - 18) / 30, 0, 1)
    # fade out toward the edges, so a neighbour's glow never makes a hard line
    yy, xx = np.mgrid[0:320, 0:320]
    edge = np.minimum.reduce([xx, yy, 319 - xx, 319 - yy]).astype(np.float32)
    alpha *= np.clip(edge / 14, 0, 1)
    rgba = np.dstack([a, alpha * 255]).astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').save(OUT / f'{name}.png')
    print('wrote', name)
