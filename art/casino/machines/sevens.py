"""Turns the painted Lucky Sevens machine (sevens-source.jpg, 928x1152) into the game's
full-screen cabinet (games/casino/public/art/cabinets/sevens.jpg, 1080x2340).

The painting is scaled by 1.65 and shifted so the machine fills the width: output
x = source x * 1.65 - 252, output y = source y * 1.65 + 230 (game y = output y - 210).
The game draws its own reels (147 px cells from x 161, y 684), jackpot values, and the
CREDITS / BET / WIN meters, which go on a display added across the machine's base. The
INFO and MENU keys are relabelled LINES and BET.

    python -I art/casino/machines/sevens.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'games/casino/public/art/cabinets/sevens.jpg'
W, H = 1080, 2340
S = 1.65
OX, OY = 252, 230
BG = (6, 3, 8)
BOLD = 'C:/Windows/Fonts/arialbd.ttf'


def o(x, y):
    """Source pixel to output pixel."""
    return round(x * S) - OX, round(y * S) + OY


def box(x0, y0, x1, y1):
    return (*o(x0, y0), *o(x1, y1))


src = Image.open(HERE / 'sevens-source.jpg').convert('RGB')
mach = src.resize((round(src.width * S), round(src.height * S)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.6, percent=60, threshold=2))
mach = mach.crop((OX, 0, OX + W, mach.height))

out = Image.new('RGB', (W, H), BG)
# above the machine: its own top edge, stretched and blurred into the dark
top = mach.crop((0, 0, W, 24)).resize((W, OY + 40)).filter(ImageFilter.GaussianBlur(18))
fade = Image.linear_gradient('L').resize((W, OY + 40))
out.paste(Image.composite(top, Image.new('RGB', top.size, BG), fade), (0, 0))
out.paste(mach, (0, OY))
# below the machine: its base mirrored in a dark polished floor, fading out
base_y = OY + mach.height
if base_y < H:
    h = H - base_y
    refl = mach.crop((0, mach.height - h, W, mach.height)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(3))
    fall = Image.linear_gradient('L').resize((W, h)).point(lambda v: int((255 - v * 0.85) * 0.5))
    out.paste(Image.composite(refl, Image.new('RGB', refl.size, BG), fall), (0, base_y))
g = ImageDraw.Draw(out)

# the reel window: deep violet glass, lit a little in the middle
x0, y0, x1, y1 = box(250, 402, 695, 850)
glass = Image.radial_gradient('L').resize((x1 - x0, y1 - y0))
violet = Image.composite(Image.new('RGB', glass.size, (8, 3, 18)), Image.new('RGB', glass.size, (40, 16, 66)), glass)
out.paste(violet, (x0, y0))
# thin rails between the game's reel columns
for k in range(1, 5):
    x = 161 + k * 147
    g.rectangle((x - 2, y0 + 6, x + 1, y1 - 6), fill=(50, 20, 60))
    g.rectangle((x - 1, y0 + 6, x, y1 - 6), fill=(214, 150, 200))

# jackpot meters: blank the painted amounts, keep the coloured frames and labels
for sx0, sx1 in ((243, 349), (361, 466), (481, 584), (599, 702)):
    g.rounded_rectangle(box(sx0, 136, sx1, 161), radius=6, fill=(10, 5, 14))


def relabel(sx0, sy0, sx1, sy1, label):
    """Repaints a green key's face (its own top-to-bottom shading) under a new label."""
    a, b, c, d = box(sx0, sy0, sx1, sy1)
    for y in range(b, d):
        col = out.getpixel((a, y))
        g.line((a, y, c, y), fill=col)
    f = ImageFont.truetype(BOLD, 30)
    cx, cy = (a + c) / 2, (b + d) / 2 + 1
    g.text((cx + 2, cy + 3), label, font=f, fill=(10, 30, 16), anchor='mm')
    g.text((cx, cy), label, font=f, fill=(244, 232, 190), anchor='mm', stroke_width=2, stroke_fill=(20, 60, 30))


relabel(568, 942, 626, 969, 'LINES')
relabel(646, 942, 706, 969, 'BET')

# a meter display across the base: CREDITS, BET and WIN windows
px0, py0, px1, py1 = 96, 1948, 984, 2094
g.rounded_rectangle((px0 - 4, py0 + 6, px1 + 4, py1 + 10), radius=26, fill=(0, 0, 0))
g.rounded_rectangle((px0, py0, px1, py1), radius=24, fill=(140, 96, 40))
g.rounded_rectangle((px0 + 4, py0 + 4, px1 - 4, py1 - 4), radius=21, fill=(236, 196, 110))
g.rounded_rectangle((px0 + 8, py0 + 8, px1 - 8, py1 - 8), radius=18, fill=(12, 6, 18))
g.rounded_rectangle((px0 + 12, py0 + 12, px1 - 12, py1 - 12), radius=15, outline=(220, 60, 170), width=2)
lab = ImageFont.truetype(BOLD, 22)
for cx, w, name in ((300, 320, 'CREDITS'), (540, 140, 'BET'), (780, 320, 'WIN')):
    g.text((cx, py0 + 30), name, font=lab, fill=(255, 214, 120), anchor='mm')
    g.rounded_rectangle((cx - w / 2, py0 + 48, cx + w / 2, py1 - 18), radius=12, fill=(4, 2, 8), outline=(110, 70, 120), width=2)

OUT.parent.mkdir(parents=True, exist_ok=True)
out.save(OUT, quality=90)
print('wrote', OUT)
