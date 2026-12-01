"""Builds the slot machines painted as full phone screens (<id>-source.jpg) into the game's
cabinets (games/casino/public/art/cabinets/<id>.jpg, 1080x2340) and cuts their reel symbols
(games/casino/public/art/slots/<id>/<symbol>.png).

Each painting loses its own top bar (the game has one), is scaled to fit the screen's
height, and has the band holding its reel window stretched taller so the cells are square
(the game's reels are). The painted amounts (jackpots, bet, win, balance) are wiped for
the game to draw live ones, and panels that promise features a machine doesn't have are
reworded to describe the one it does. Odds are not touched.

Run it to print each machine's game coordinates for PAINTED in SlotsScene.ts.

    python -I art/casino/machines/screens.py [id ...]
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2] / 'games/casino/public/art'
W, H = 1080, 2340
FONTS = {'serif': 'C:/Windows/Fonts/georgiab.ttf', 'sans': 'C:/Windows/Fonts/arialbd.ttf'}
CREAM, GOLD, WHITE = (255, 240, 210), (255, 214, 110), (250, 250, 255)

# ops: ('wipe', box) blanks a painted panel with its own shading; ('text', (x, y), s, size, fill,
# stroke) writes centred text (size in source px); boxes and points are in source px
M = {
    'ocean': dict(
        T=98, B=1880, Y0=120, win=(25, 655, 797, 1362), font='serif',
        ops=[
            ('wipe', (350, 468, 470, 503)), ('text', (410, 486), 'GRAND', 28, GOLD, (90, 10, 10)),
            ('wipe', (250, 505, 570, 550)), ('wipe', (85, 590, 265, 622)), ('wipe', (345, 590, 495, 622)), ('wipe', (580, 590, 735, 622)),
            # PEARL COLLECTION -> the WIN meter; TREASURE RESPIN -> the expanding wilds
            ('wipe', (318, 1492, 502, 1562)), ('text', (410, 1506), 'WIN', 18, CREAM, (40, 10, 70)),
            ('wipe', (565, 1493, 772, 1562)), ('text', (667, 1515), 'WILDS EXPAND', 22, CREAM, (50, 25, 10)), ('text', (667, 1543), 'ON REELS 2 - 4', 15, GOLD, (50, 25, 10)),
            ('wipe', (150, 1791, 256, 1826)),
        ],
        pts=dict(spin=(412, 1749), max=(585, 1792), auto=(735, 1792), betDown=(121, 1792), betUp=(287, 1792),
                 bet=(203, 1811), win=(410, 1541), fs=(410, 1397),
                 jp_grand=(410, 527), jp_major=(175, 606), jp_minor=(420, 606), jp_mini=(657, 606)),
        sizes=dict(key=(119, 75), small=(34, 40), spinR=100, bet=(106, 30), win=(170, 38), jp=(300, 165, 140, 140)),
        sym={'shell': (1, 4), 'starfish': (0, 1), 'fish': (0, 3), 'turtle': (0, 0), 'octopus': (1, 2), 'shark': (2, 3),
             'pearl': (2, 2), 'wild': (0, 2, 'key', 'WILD'), 'scatter': (4, 2, 'tile', 'BONUS')},
    ),
    'dragon': dict(
        T=88, B=1900, Y0=120, win=(20, 620, 802, 1332), font='serif',
        ops=[
            ('wipe', (240, 450, 585, 505)), ('wipe', (60, 556, 265, 594)), ('wipe', (325, 556, 515, 594)), ('wipe', (575, 556, 760, 594)),
            # FREE SPINS / COLLECT 5 TO TRIGGER -> Hold & Spin with 7+ coins
            ('wipe', (187, 1443, 387, 1477)), ('text', (287, 1460), 'HOLD & SPIN', 26, GOLD, (90, 20, 10)),
            ('wipe', (583, 1403, 703, 1435)), ('text', (643, 1419), 'LAND', 18, WHITE, (60, 10, 10)),
            ('wipe', (650, 1436, 712, 1496)), ('text', (680, 1466), '7+', 40, GOLD, (80, 20, 0)),
            ('wipe', (576, 1494, 717, 1521)), ('text', (647, 1508), 'FOR HOLD & SPIN', 15, WHITE, (60, 10, 10)),
            ('wipe', (220, 1622, 348, 1652)), ('wipe', (520, 1620, 750, 1655)),
            ('wipe', (40, 1746, 106, 1822)), ('text', (73, 1788), 'LINES', 15, CREAM, (60, 10, 10)),
        ],
        pts=dict(lines=(73, 1787), auto=(207, 1770), spin=(416, 1770), max=(616, 1777), betDown=(167, 1634), betUp=(400, 1634),
                 bet=(283, 1637), win=(632, 1637), fs=(410, 1362),
                 jp_grand=(411, 477), jp_major=(163, 575), jp_minor=(420, 575), jp_mini=(667, 575)),
        sizes=dict(key=(105, 105), small=(46, 46), spinR=115, bet=(128, 30), win=(260, 32), jp=(330, 190, 180, 170)),
        sym={'ten': (0, 1), 'jack': (2, 1), 'queen': (1, 4), 'king': (2, 0), 'ace': (0, 4), 'chalice': (0, 3), 'crown': (0, 2),
             'chest': (2, 2), 'wild': (1, 1, 'tile', 'WILD'), 'scatter': (0, 0)},
    ),
    'empire': dict(
        T=110, B=1900, Y0=120, win=(40, 645, 782, 1320), font='serif',
        ops=[
            ('wipe', (270, 518, 555, 570)), ('wipe', (40, 553, 235, 592)), ('wipe', (558, 558, 688, 592)), ('wipe', (700, 558, 808, 592)),
            # DIAMOND COLLECTION -> the free spins' climbing multiplier
            ('wipe', (65, 1428, 222, 1484)), ('text', (143, 1443), 'RISING', 20, WHITE, (40, 10, 60)), ('text', (143, 1469), 'MULTIPLIER', 20, WHITE, (40, 10, 60)),
            ('wipe', (55, 1490, 255, 1522)), ('text', (155, 1506), 'x2  x3  x4 ...', 18, GOLD, (40, 10, 60)),
            # TURBO -> MAX BET
            ('wipe', (698, 1625, 776, 1710)), ('text', (737, 1653), 'MAX', 22, WHITE, (40, 10, 60)), ('text', (737, 1683), 'BET', 22, WHITE, (40, 10, 60)),
            ('wipe', (147, 1675, 240, 1707)), ('wipe', (60, 1790, 280, 1824)), ('wipe', (560, 1790, 735, 1824)),
        ],
        pts=dict(spin=(407, 1667), auto=(596, 1673), max=(737, 1667), betDown=(113, 1691), betUp=(271, 1691),
                 credits=(167, 1808), bet=(193, 1692), win=(647, 1808), fs=(410, 1362),
                 jp_grand=(412, 545), jp_major=(140, 572), jp_minor=(623, 575), jp_mini=(755, 575)),
        sizes=dict(key=(115, 110), small=(30, 34), spinR=93, credits=(240, 34), bet=(90, 30), win=(240, 34), jp=(270, 180, 125, 100)),
        sym={'ten': (4, 2), 'jack': (2, 1), 'queen': (1, 4), 'king': (0, 2), 'ace': (1, 0), 'ring': (0, 3), 'goldbars': (0, 0),
             'diamond': (0, 1), 'wild': (1, 2), 'scatter': (2, 2, 'tile', 'BONUS')},
    ),
    'thunder': dict(
        T=62, B=1790, Y0=120, win=(55, 607, 792, 1282), font='sans',
        ops=[
            ('wipe', (275, 424, 570, 478)), ('wipe', (75, 523, 300, 561)), ('wipe', (345, 523, 535, 561)), ('wipe', (585, 523, 775, 561)),
            # STORM MULTIPLIER x2 x3 x5 -> what wilds really do
            ('wipe', (622, 1338, 785, 1398)), ('text', (703, 1362), 'WILD MULTIPLIER', 18, WHITE, (10, 30, 80)),
            ('wipe', (585, 1400, 790, 1435)), ('text', (688, 1418), 'x2   x4   x8', 22, WHITE, (10, 30, 80)),
            ('wipe', (105, 1518, 250, 1552)), ('wipe', (440, 1505, 700, 1563)),
        ],
        pts=dict(bet_key=(203, 1667), spin=(417, 1681), max=(613, 1670), auto=(760, 1670), betDown=(76, 1534), betUp=(280, 1534),
                 bet=(177, 1535), win=(571, 1535), fs=(422, 1300),
                 jp_grand=(422, 451), jp_major=(188, 542), jp_minor=(439, 542), jp_mini=(678, 542)),
        sizes=dict(key=(118, 88), small=(36, 36), spinR=113, bet=(140, 34), win=(400, 60), jp=(280, 200, 170, 170)),
        sym={'ten': (3, 4), 'jack': (1, 3), 'queen': (0, 4), 'king': (0, 2), 'ace': (1, 0), 'horn': (1, 1, 'tile'), 'hammer': (1, 4, 'tile'),
             'bolt': (1, 2, 'tile'), 'wild': (0, 0, 'tile', 'WILD'), 'scatter': (2, 2, 'tile')},
    ),
    'tiger': dict(
        T=62, B=1860, Y0=120, win=(28, 632, 815, 1340), font='serif',
        ops=[
            ('wipe', (28, 561, 145, 590)), ('wipe', (175, 563, 315, 593)), ('wipe', (325, 548, 510, 585)), ('wipe', (535, 563, 685, 593)),
            # the fifth (MEGA) meter names the pick bonus instead
            ('wipe', (718, 534, 802, 561)), ('text', (760, 547), 'BONUS', 18, WHITE, (70, 20, 10)),
            ('wipe', (690, 563, 822, 593)), ('text', (756, 578), 'UP TO 100x', 17, WHITE, (70, 20, 10)),
            # FREE SPINS -> the WIN meter; TIGER MULTIPLIER -> the pick prizes
            ('wipe', (100, 1378, 232, 1500)), ('text', (166, 1399), 'WIN', 24, CREAM, (80, 10, 0)),
            ('wipe', (333, 1378, 513, 1434)), ('text', (423, 1393), 'PICK PRIZES', 20, CREAM, (80, 10, 0)), ('text', (423, 1419), 'UP TO', 20, CREAM, (80, 10, 0)),
            ('wipe', (326, 1451, 372, 1483)), ('text', (349, 1467), 'x25', 17, CREAM, (80, 10, 0)),
            ('wipe', (401, 1451, 447, 1483)), ('text', (424, 1467), 'x40', 17, CREAM, (80, 10, 0)),
            ('wipe', (474, 1451, 520, 1483)), ('text', (497, 1467), 'x100', 15, CREAM, (80, 10, 0)),
            ('wipe', (140, 1728, 252, 1752)),
        ],
        pts=dict(spin=(420, 1680), max=(624, 1727), auto=(767, 1727), betDown=(117, 1727), betUp=(273, 1727),
                 bet=(195, 1740), win=(166, 1452), fs=(420, 1356),
                 jp_grand=(418, 566), jp_major=(610, 578), jp_minor=(245, 578), jp_mini=(85, 574)),
        sizes=dict(key=(125, 80), small=(36, 36), spinR=120, bet=(110, 28), win=(140, 48), jp=(180, 140, 130, 110)),
        sym={'ten': (3, 2), 'jack': (2, 3), 'queen': (1, 0), 'king': (1, 2), 'ace': (1, 4), 'emerald': (0, 4), 'idol': (1, 1, 'tile'),
             'tiger': (0, 3, 'tile'), 'wild': (0, 0, 'key', 'WILD'), 'scatter': (3, 3, 'key', 'BONUS')},
    ),
    'cosmic': dict(
        T=95, B=1880, Y0=120, win=(22, 600, 795, 1312), font='sans',
        ops=[
            # COLLECT 5 STARS -> 3 scatters; the star row -> the GRAND meter
            ('wipe', (262, 478, 548, 500)), ('text', (405, 489), '3 SCATTERS LAUNCH', 18, WHITE, (40, 10, 70)),
            ('wipe', (215, 530, 605, 580)), ('text', (285, 555), 'GRAND', 20, GOLD, (40, 10, 70)),
            ('wipe', (75, 1386, 235, 1414)), ('wipe', (300, 1384, 510, 1415)), ('wipe', (590, 1386, 750, 1414)),
            # SPIN FOR MEGA PRIZES, FREE SPINS & MORE! -> the WIN meter
            ('wipe', (220, 1484, 490, 1543)), ('text', (258, 1513), 'WIN', 18, GOLD, (40, 10, 70)),
            ('wipe', (148, 1672, 240, 1698)),
        ],
        pts=dict(spin=(407, 1680), max=(591, 1693), auto=(737, 1693), betDown=(113, 1693), betUp=(267, 1693),
                 bet=(193, 1686), win=(385, 1513), fs=(410, 1350),
                 jp_grand=(455, 555), jp_major=(403, 1399), jp_minor=(155, 1399), jp_mini=(670, 1399)),
        sizes=dict(key=(120, 80), small=(34, 38), spinR=100, bet=(90, 26), win=(180, 40), jp=(240, 190, 150, 150)),
        sym={'ten': (4, 0), 'jack': (1, 3), 'queen': (1, 0), 'king': (0, 4), 'ace': (0, 1), 'rocket': (0, 2), 'planet': (0, 3),
             'star': (1, 1, 'tile'), 'wild': (2, 2), 'scatter': (4, 4, 'tile')},
    ),
    'goldrush': dict(
        T=0, B=1672, Y0=150, win=(30, 478, 915, 1248), font='serif',
        ops=[
            ('wipe', (300, 322, 640, 375)), ('wipe', (40, 363, 262, 398)), ('wipe', (540, 411, 705, 445)), ('wipe', (740, 362, 895, 398)),
            ('wipe', (240, 1352, 375, 1396)), ('wipe', (560, 1350, 770, 1398)),
            # TURBO -> MAX BET
            ('wipe', (70, 1488, 212, 1526)), ('text', (140, 1507), 'MAX BET', 22, CREAM, (50, 20, 5)),
        ],
        pts=dict(spin=(467, 1507), max=(140, 1507), auto=(787, 1507), betDown=(167, 1360), betUp=(447, 1360),
                 bet=(307, 1375), win=(663, 1375), fs=(470, 1290),
                 jp_grand=(471, 348), jp_major=(153, 380), jp_minor=(623, 428), jp_mini=(815, 380)),
        sizes=dict(key=(167, 73), small=(60, 60), spinR=95, bet=(130, 42), win=(260, 46), jp=(300, 200, 150, 140)),
        sym={'pick': (0, 2, 'tile'), 'lantern': (0, 1, 'tile'), 'pan': (1, 2, 'tile'), 'cart': (2, 1, 'tile'), 'dynamite': (1, 3, 'tile'),
             'nugget': (0, 3, 'tile'), 'bar': (4, 2, 'tile'), 'wild': (1, 0, 'tile', 'WILD'), 'scatter': (2, 2, 'tile')},
    ),
}


def build(mid, c):
    src = Image.open(HERE / f'{mid}-source.jpg').convert('RGB')
    T, B, Y0 = c['T'], c['B'], c['Y0']
    wx0, wy0, wx1, wy1 = c['win']
    ww, wh = wx1 - wx0, wy1 - wy0
    S = min(W / src.width, (H - Y0) / (B - T - wh + ww))
    cell = round(ww * S / 5)
    S = cell * 5 / ww
    V = cell * 5 / wh
    sw = round(src.width * S)
    pad = (W - sw) // 2

    def oy(y):
        if y <= wy0:
            return Y0 + (y - T) * S
        if y <= wy1:
            return Y0 + (wy0 - T) * S + (y - wy0) * V
        return Y0 + (wy0 - T) * S + cell * 5 + (y - wy1) * S

    def o(x, y):
        return round(x * S) + pad, round(oy(y))

    def bx(b):
        return (*o(b[0], b[1]), *o(b[2], b[3]))

    bands = [
        src.crop((0, T, src.width, wy0)).resize((sw, round(oy(wy0) - Y0)), Image.LANCZOS),
        src.crop((0, wy0, src.width, wy1)).resize((sw, cell * 5), Image.LANCZOS),
        src.crop((0, wy1, src.width, B)).resize((sw, round(oy(B) - oy(wy1))), Image.LANCZOS),
    ]
    mach = Image.new('RGB', (sw, sum(b.height for b in bands)))
    y = 0
    for b in bands:
        mach.paste(b, (0, y))
        y += b.height
    mach = mach.filter(ImageFilter.UnsharpMask(radius=1.3, percent=45, threshold=2))
    # wider than the painting: its own edges, stretched and blurred, darkening outward
    full = Image.new('RGB', (W, mach.height))
    full.paste(mach, (pad, 0))
    if pad > 0:
        for side, strip in ((0, mach.crop((0, 0, 6, mach.height))), (pad + sw, mach.crop((sw - 6, 0, sw, mach.height)))):
            wpx = W - pad - sw if side else pad
            ext = strip.resize((wpx, mach.height)).filter(ImageFilter.GaussianBlur(10))
            ramp = Image.linear_gradient('L').rotate(90 if side else -90, expand=True).resize((wpx, mach.height)).point(lambda v: int(80 + v * 0.65))
            full.paste(Image.composite(ext, Image.new('RGB', ext.size), ramp), (side, 0))
    out = Image.new('RGB', (W, H))
    bg = tuple(int(v) for v in np.asarray(full.crop((0, 0, W, 12))).reshape(-1, 3).mean(axis=0) * 0.35)
    top = full.crop((0, 0, W, 24)).resize((W, Y0 + 40)).filter(ImageFilter.GaussianBlur(22))
    fade = Image.linear_gradient('L').resize((W, Y0 + 40)).point(lambda v: int(v * 0.85))
    out.paste(Image.composite(top, Image.new('RGB', top.size, bg), fade), (0, 0))
    out.paste(full, (0, Y0))
    base = Y0 + full.height
    if base < H:
        h = H - base
        refl = full.crop((0, full.height - h, W, full.height)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(3))
        fall = Image.linear_gradient('L').resize((W, h)).point(lambda v: int((255 - v * 0.85) * 0.5))
        out.paste(Image.composite(refl, Image.new('RGB', refl.size, bg), fall), (0, base))
    g = ImageDraw.Draw(out)

    # the reel window: the cells' own dark tone, lit a little in the middle, with thin rails
    x0, y0 = o(wx0, wy0)
    x1, y1 = x0 + cell * 5, y0 + cell * 5
    px = np.asarray(out.crop((x0, y0, x1, y1))).reshape(-1, 3).astype(np.float32)
    lum = px.mean(axis=1)
    dark = px[lum <= np.percentile(lum, 30)].mean(axis=0)
    lit = np.clip(dark * 1.9 + 8, 0, 255)
    glow = Image.radial_gradient('L').resize((x1 - x0, y1 - y0))
    out.paste(Image.composite(Image.new('RGB', glow.size, tuple(int(v * 0.7) for v in dark)), Image.new('RGB', glow.size, tuple(int(v) for v in lit)), glow), (x0, y0))
    for k in range(1, 5):
        x = x0 + k * cell
        g.rectangle((x - 2, y0 + 8, x + 1, y1 - 8), fill=tuple(int(v * 0.5) for v in dark))
        g.rectangle((x - 1, y0 + 8, x, y1 - 8), fill=(190, 150, 80))

    font = FONTS[c['font']]
    for op in c['ops']:
        if op[0] == 'wipe':
            a, b, cc, d = bx(op[1])
            WIPED.append((mid, (a - 30, b - 30, cc + 30, d + 30)))
            for yy in range(b, d):
                g.line((a, yy, cc, yy), fill=out.getpixel((a, yy)))
        else:
            _, (x, y), s, size, fill, stroke = op
            f = ImageFont.truetype(font, round(size * S))
            g.text(o(x, y), s.replace('x', '\u00d7') if s.startswith('x') or ' x' in s or s.endswith('x') else s, font=f, fill=fill, anchor='mm', stroke_width=max(2, round(S * 2)), stroke_fill=stroke)
    (ROOT / 'cabinets').mkdir(parents=True, exist_ok=True)
    out.save(ROOT / f'cabinets/{mid}.jpg', quality=90)

    # coordinates for SlotsScene's PAINTED
    def gp(p):
        X, Y = o(*p)
        return f'[{X}, {Y - 210}]'
    P, Z = c['pts'], c['sizes']
    sc = lambda v: round(v * S)
    print(f'{mid}: S={S:.4f} cell={cell} left={x0} top={y0 - 210} window=[{x0}, {y0 - 210}, {x1}, {y1 - 210}] bottom={base - 210}')
    for k, v in P.items():
        print(f'  {k}: {gp(v)}')
    for k, v in Z.items():
        print(f'  {k}: {[sc(n) for n in v] if isinstance(v, tuple) else sc(v)}')
    cut(mid, src, c, f)


def cut(mid, src, c, font):
    wx0, wy0, wx1, wy1 = c['win']
    xs = [wx0 + (wx1 - wx0) * i / 5 for i in range(6)]
    ys = [wy0 + (wy1 - wy0) * i / 5 for i in range(6)]
    out = ROOT / f'slots/{mid}'
    out.mkdir(parents=True, exist_ok=True)
    for name, spec in c['sym'].items():
        r, col = spec[0], spec[1]
        tile = len(spec) > 2 and spec[2] == 'tile'
        plate = spec[3] if len(spec) > 3 else None
        pad = 6 if tile else 9
        cellim = src.crop((round(xs[col]) + pad, round(ys[r]) + pad, round(xs[col + 1]) - pad, round(ys[r + 1]) - pad))
        k = 320 / max(cellim.size)
        cellim = cellim.resize((round(cellim.width * k), round(cellim.height * k)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2, percent=50, threshold=2))
        a = np.asarray(cellim).astype(np.float32)
        hh, ww = a.shape[:2]
        yy, xx = np.mgrid[0:hh, 0:ww]
        if tile:
            rr = 24
            dx = np.maximum(np.maximum(rr - xx, xx - (ww - 1 - rr)), 0)
            dy = np.maximum(np.maximum(rr - yy, yy - (hh - 1 - rr)), 0)
            alpha = np.clip(rr - np.hypot(dx, dy), 0, 1.5) / 1.5
        else:
            border = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
            bgc = np.median(border, axis=0)
            diff = np.abs(a - bgc).max(axis=2)
            lum = a.mean(axis=2)
            alpha = np.clip((diff - 24) / 45, 0, 1) * np.clip((lum - 26) / 30, 0, 1)
            edge = np.minimum.reduce([xx, yy, ww - 1 - xx, hh - 1 - yy]).astype(np.float32)
            alpha *= np.clip(edge / 12, 0, 1)
        rgba = Image.fromarray(np.dstack([a, alpha * 255]).astype(np.uint8), 'RGBA')
        sq = Image.new('RGBA', (320, 320))
        sq.paste(rgba, ((320 - ww) // 2, (320 - hh) // 2))
        if plate:
            g = ImageDraw.Draw(sq)
            f = ImageFont.truetype(FONTS['sans'], 56 if len(plate) <= 4 else 46)
            g.rounded_rectangle((60, 244, 260, 306), radius=18, fill=(70, 10, 20, 235), outline=(255, 210, 110, 255), width=4)
            g.text((160, 275), plate, font=f, fill=(255, 222, 120), anchor='mm', stroke_width=3, stroke_fill=(60, 20, 0))
        sq.save(out / f'{name}.png')


WIPED = []
SHEET = '--sheet' in sys.argv
for mid in ([a for a in sys.argv[1:] if a in M] or M):
    build(mid, M[mid])
if SHEET:
    # every wiped panel, to check nothing painted shows through
    tiles = [Image.open(ROOT / f'cabinets/{m}.jpg').crop(b) for m, b in WIPED]
    cols, tw, th = 6, 300, 110
    sheet = Image.new('RGB', (cols * tw, -(-len(tiles) // cols) * th))
    for i, t in enumerate(tiles):
        t.thumbnail((tw - 4, th - 4))
        sheet.paste(t, ((i % cols) * tw, (i // cols) * th))
    sheet.save(sys.argv[sys.argv.index('--sheet') + 1])
