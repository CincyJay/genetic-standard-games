"""Turns the painted Lucky Lanterns machine (lanterns-source.jpg, 1165x1350) into the game's
full-screen cabinet (games/casino/public/art/cabinets/lanterns.jpg, 1080x2340).

The painting is scaled by S (so its reel window is 5 game cells wide) and cropped to the
screen width. The game's reels are square, but the painted window is wider than tall, so
the band holding the window (with the dragon pillars beside it) is stretched taller to
make it square. Above the machine hangs a sign the game fills with the jackpot ladder.
The game draws its own reels and the CREDITS / BET / WIN amounts; the keys under the
panel are relabelled LINES, BET and MAX BET, and the banner under the reels names the
Hold & Spin feature. Run it to print the game coordinates for PAINTED in SlotsScene.ts.

    python -I art/casino/machines/lanterns.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'games/casino/public/art/cabinets/lanterns.jpg'
W, H = 1080, 2340
BG = (8, 3, 4)
BOLD = 'C:/Windows/Fonts/arialbd.ttf'
# the painted reel window (source px), and the game's square window over it
WX0, WY0, WX1, WY1 = 207, 322, 960, 974
CELL = 162
S = CELL * 5 / (WX1 - WX0)          # horizontal scale, and the scale above / below the window
V = CELL * 5 / (WY1 - WY0)          # the window band's vertical scale
OX = round(WX0 * S) - (W - CELL * 5) // 2
Y0 = 510                            # output y of the painting's top edge (game y 300)
SRC = Image.open(HERE / 'lanterns-source.jpg').convert('RGB')


def oy(y):
    if y <= WY0:
        return Y0 + y * S
    if y <= WY1:
        return Y0 + WY0 * S + (y - WY0) * V
    return Y0 + WY0 * S + CELL * 5 + (y - WY1) * S


def o(x, y):
    """Source pixel to output pixel."""
    return round(x * S) - OX, round(oy(y))


def box(x0, y0, x1, y1):
    return (*o(x0, y0), *o(x1, y1))


def game(x, y):
    X, Y = o(x, y)
    return [X, Y - 210]


# scale the three bands separately, then stack them
sw = round(SRC.width * S)
bands = [
    SRC.crop((0, 0, SRC.width, WY0)).resize((sw, round(WY0 * S)), Image.LANCZOS),
    SRC.crop((0, WY0, SRC.width, WY1)).resize((sw, CELL * 5), Image.LANCZOS),
    SRC.crop((0, WY1, SRC.width, SRC.height)).resize((sw, round((SRC.height - WY1) * S)), Image.LANCZOS),
]
mach = Image.new('RGB', (sw, sum(b.height for b in bands)))
y = 0
for b in bands:
    mach.paste(b, (0, y))
    y += b.height
mach = mach.filter(ImageFilter.UnsharpMask(radius=1.4, percent=50, threshold=2)).crop((OX, 0, OX + W, mach.height))

out = Image.new('RGB', (W, H), BG)
# above the machine: its own top edge, stretched and blurred into the dark
top = mach.crop((0, 0, W, 24)).resize((W, Y0 + 40)).filter(ImageFilter.GaussianBlur(22))
fade = Image.linear_gradient('L').resize((W, Y0 + 40)).point(lambda v: int(v * 0.8))
out.paste(Image.composite(top, Image.new('RGB', top.size, BG), fade), (0, 0))
out.paste(mach, (0, Y0))
# below the machine: its base mirrored in a dark polished floor, fading out
base_y = Y0 + mach.height
if base_y < H:
    h = H - base_y
    refl = mach.crop((0, mach.height - h, W, mach.height)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(3))
    fall = Image.linear_gradient('L').resize((W, h)).point(lambda v: int((255 - v * 0.85) * 0.5))
    out.paste(Image.composite(refl, Image.new('RGB', refl.size, BG), fall), (0, base_y))
g = ImageDraw.Draw(out)

# the reel window: dark red lacquer, lit a little in the middle, thin gold rails
x0, y0 = (W - CELL * 5) // 2, round(oy(WY0))
x1, y1 = x0 + CELL * 5, y0 + CELL * 5
glow = Image.radial_gradient('L').resize((x1 - x0, y1 - y0))
lacquer = Image.composite(Image.new('RGB', glow.size, (16, 3, 6)), Image.new('RGB', glow.size, (62, 12, 18)), glow)
out.paste(lacquer, (x0, y0))
for k in range(1, 5):
    x = x0 + k * CELL
    g.rectangle((x - 2, y0 + 8, x + 1, y1 - 8), fill=(40, 8, 10))
    g.rectangle((x - 1, y0 + 8, x, y1 - 8), fill=(200, 150, 70))


def wipe(sx0, sy0, sx1, sy1):
    """Repaints a painted panel's face with its own left edge's shading, row by row."""
    a, b, c, d = box(sx0, sy0, sx1, sy1)
    for yy in range(b, d):
        g.line((a, yy, c, yy), fill=out.getpixel((a, yy)))
    return a, b, c, d


def label(rect, s, size, fill, stroke):
    a, b, c, d = rect
    f = ImageFont.truetype(BOLD, size)
    while f.getlength(s) > (c - a) - 10:
        size -= 1
        f = ImageFont.truetype(BOLD, size)
    g.text(((a + c) / 2, (b + d) / 2 + 1), s, font=f, fill=fill, anchor='mm', stroke_width=2, stroke_fill=stroke)


# the CREDITS, BET and WIN windows: blank the painted amounts (the game draws them)
wipe(225, 1093, 384, 1133)
wipe(447, 1094, 539, 1133)
wipe(608, 1094, 769, 1134)
# the banner under the reels: blank, for the game's feature line
wipe(345, 1004, 828, 1036)  # the game writes the feature line here
# the keys under the panel: LINES, BET and MAX BET; the last two are dark
for sx, name in ((360, 'LINES'), (487, 'BET'), (627, 'MAX BET')):
    label(wipe(sx - 38, 1203, sx + 38, 1229), name, 20, (255, 240, 255), (60, 20, 90))
for sx in (750, 870):
    a, b, c, d = box(sx - 50, 1192, sx + 50, 1246)
    out.paste(out.crop((a, b, c, d)).point(lambda v: int(v * 0.3)), (a, b))
    g = ImageDraw.Draw(out)

# the jackpot sign above the machine (game ladder 150..930 x 178..288)
sx0, sy0, sx1, sy1 = 130, 210 + 160, 950, 210 + 306
g.rounded_rectangle((sx0 - 4, sy0 + 6, sx1 + 4, sy1 + 10), radius=26, fill=(0, 0, 0))
g.rounded_rectangle((sx0, sy0, sx1, sy1), radius=24, fill=(120, 70, 20))
g.rounded_rectangle((sx0 + 4, sy0 + 4, sx1 - 4, sy1 - 4), radius=21, fill=(232, 186, 90))
g.rounded_rectangle((sx0 + 8, sy0 + 8, sx1 - 8, sy1 - 8), radius=18, fill=(70, 6, 12))
g.rounded_rectangle((sx0 + 12, sy0 + 12, sx1 - 12, sy1 - 12), radius=15, outline=(200, 140, 60), width=2)
for lx in (sx0 + 60, sx1 - 60):
    g.line((lx, 0, lx, sy0), fill=(120, 80, 30), width=6)
    g.line((lx - 1, 0, lx - 1, sy0), fill=(220, 170, 80), width=2)

OUT.parent.mkdir(parents=True, exist_ok=True)
out.save(OUT, quality=90)
print('wrote', OUT)
print('cell', CELL, 'left', x0, 'top', y0 - 210, 'window', [x0, y0 - 210, x1, y1 - 210])
for n, (x, y) in {'credits': (304, 1113), 'bet': (493, 1113), 'win': (688, 1114), 'minus': (426, 1112), 'plus': (560, 1112),
                  'auto': (832, 1113), 'spin': (965, 1097), 'lines': (360, 1216), 'betkey': (487, 1216), 'max': (627, 1216)}.items():
    print(n, game(x, y))
print('meter w', [round(159 * S), round(92 * S), round(161 * S)], 'h', round(40 * S), 'banner', game(586, 1020))
