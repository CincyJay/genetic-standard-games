"""Cuts Lucky Lanterns' reel symbols out of the painted machine (lanterns-source.jpg), so
the reels match the cabinet. Most are lifted off their dark red cell into a 320x320 PNG;
the koi and the geisha are painted on their own backgrounds, so they keep them as
rounded tiles. The dragon gets a WILD plate. Files go to games/casino/public/art/slots/lanterns/.

    python -I art/casino/machines/lanterns_symbols.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'games/casino/public/art/slots/lanterns'
BOLD = 'C:/Windows/Fonts/arialbd.ttf'
# the painted reel window's cell edges
XS = [212, 358, 510, 658, 806, 952]
YS = [325, 452, 579, 707, 836, 968]
# symbol id -> (row, column) of the painted cell, and whether it keeps its background
CELLS = {
    'ten': ((1, 4), False),      # bamboo
    'jack': ((0, 2), False),     # lotus
    'queen': ((1, 3), False),    # fan
    'king': ((1, 2), False),     # jade lion
    'ace': ((3, 3), False),      # lucky cat
    'koi': ((2, 0), True),       # koi
    'coin': ((0, 1), False),     # coins
    'ingot': ((1, 0), True),     # geisha
    'wild': ((0, 3), False),     # gold dragon
    'scatter': ((2, 1), False),  # red lantern
}

src = Image.open(HERE / 'lanterns-source.jpg').convert('RGB')
for name, ((r, c), tile) in CELLS.items():
    pad = 5 if tile else 8
    cell = src.crop((XS[c] + pad, YS[r] + pad, XS[c + 1] - pad, YS[r + 1] - pad))
    k = 320 / max(cell.size)
    cell = cell.resize((round(cell.width * k), round(cell.height * k)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2, percent=50, threshold=2))
    a = np.asarray(cell).astype(np.float32)
    hh, ww = a.shape[:2]
    yy, xx = np.mgrid[0:hh, 0:ww]
    if tile:
        # a rounded tile with a soft edge
        rr = 26
        dx = np.maximum(np.maximum(rr - xx, xx - (ww - 1 - rr)), 0)
        dy = np.maximum(np.maximum(rr - yy, yy - (hh - 1 - rr)), 0)
        alpha = np.clip(rr - np.hypot(dx, dy), 0, 1.5) / 1.5
    else:
        # the background is the cell's own dark red: its colour from the border pixels
        border = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
        bg = np.median(border, axis=0)
        diff = np.abs(a - bg).max(axis=2)
        lum = a.mean(axis=2)
        alpha = np.clip((diff - 20) / 45, 0, 1) * np.clip((lum - 22) / 30, 0, 1)
        edge = np.minimum.reduce([xx, yy, ww - 1 - xx, hh - 1 - yy]).astype(np.float32)
        alpha *= np.clip(edge / 12, 0, 1)
    rgba = Image.fromarray(np.dstack([a, alpha * 255]).astype(np.uint8), 'RGBA')
    sq = Image.new('RGBA', (320, 320))
    sq.paste(rgba, ((320 - ww) // 2, (320 - hh) // 2))
    if name == 'wild':
        g = ImageDraw.Draw(sq)
        f = ImageFont.truetype(BOLD, 64)
        g.rounded_rectangle((70, 238, 250, 304), radius=18, fill=(120, 10, 16, 235), outline=(255, 210, 110, 255), width=4)
        g.text((160, 272), 'WILD', font=f, fill=(255, 222, 120), anchor='mm', stroke_width=3, stroke_fill=(70, 20, 0))
    sq.save(OUT / f'{name}.png')
    print('wrote', name)
