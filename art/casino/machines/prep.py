"""Turns a painted machine (pharaoh-source.jpg, 768x1376) into the game's full-screen
cabinet (games/casino/public/art/cabinets/pharaoh.jpg, 1080x2340).

The machine is scaled to the full 1080 width and placed 230 px down, so game y = source
y * 1.40625 + 20. The painted reels and meter numbers are blanked: the game draws its own
reels on 120 px columns (x 240..840, y 792..1392) and its own meter values.

    python -I art/casino/machines/prep.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'games/casino/public/art/cabinets/pharaoh.jpg'
W, H = 1080, 2340
S = W / 768
OY = 230


def o(x, y):
    """Source pixel to output pixel."""
    return round(x * S), round(y * S) + OY


src = Image.open(HERE / 'pharaoh-source.jpg').convert('RGB')
mach = src.resize((W, round(src.height * S)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.6, percent=60, threshold=2))

out = Image.new('RGB', (W, H), (4, 3, 2))
# above the machine: its own top edge, stretched and blurred into the dark
top = mach.crop((0, 0, W, 24)).resize((W, OY + 40)).filter(ImageFilter.GaussianBlur(18))
fade = Image.linear_gradient('L').resize((W, OY + 40))
out.paste(Image.composite(top, Image.new('RGB', top.size, (4, 3, 2)), fade), (0, 0))
out.paste(mach, (0, OY))
# below the machine: its base mirrored in a dark polished floor, fading out
base_y = OY + mach.height
if base_y < H:
    h = H - base_y
    refl = mach.crop((0, mach.height - h, W, mach.height)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(3))
    fall = Image.linear_gradient('L').resize((W, h)).point(lambda v: int(255 - v * 0.85))
    fall = fall.point(lambda v: int(v * 0.55))
    out.paste(Image.composite(refl, Image.new('RGB', refl.size, (4, 3, 2)), fall), (0, base_y))
g = ImageDraw.Draw(out)

# the reel window: a deep navy glass, lit a little in the middle
x0, y0 = o(174, 523)
x1, y1 = o(595, 1003)
glass = Image.radial_gradient('L').resize((x1 - x0, y1 - y0))
navy = Image.composite(Image.new('RGB', glass.size, (5, 6, 16)), Image.new('RGB', glass.size, (18, 24, 62)), glass)
out.paste(navy, (x0, y0))
# the painted reel dividers poke out below the window onto the ledge: cover each
# stub with the plain ledge just beside it
for sx in (347, 475, 605, 733):
    out.paste(out.crop((sx + 10, y1 - 2, sx + 24, y1 + 13)), (sx - 7, y1 - 2))
# thin gold rails between the game's reel columns
for x in (360, 480, 600, 720):
    g.rectangle((x - 2, y0 + 6, x + 1, y1 - 6), fill=(60, 40, 10))
    g.rectangle((x - 1, y0 + 6, x, y1 - 6), fill=(214, 168, 72))

# meter windows: blank the painted numbers, keep the frames and labels
for sx0, sx1 in ((140, 320), (344, 424), (447, 629)):
    a, b = o(sx0, 1121)
    c, d = o(sx1, 1157)
    g.rounded_rectangle((a, b, c, d), radius=10, fill=(16, 7, 3))

OUT.parent.mkdir(parents=True, exist_ok=True)
out.save(OUT, quality=90)
print('wrote', OUT)
