# таблички, полосы, царапины, листки и карта неба для аппаратной
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, random, os, numpy as np
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex'); SUP = '/System/Library/Fonts/Supplemental/'; F = lambda n, s: ImageFont.truetype(SUP + n, s)
def wear(im, seed, k=.5, hole=False):  # потёртости: краска сошла пятнами и царапинами
    r = np.random.default_rng(seed); h, w = im.height, im.width; n = sum(np.asarray(Image.fromarray((r.random((max(2, h // s), max(2, w // s))) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(float) * a for s, a in ((90, .5), (30, .3), (9, .2))) / 255; m = np.clip((n - (1 - k) * .75) * 14, 0, 1); a = np.asarray(im).astype(float).copy()
    if hole: a[..., 3] *= 1 - m
    else: a[..., :3] = a[..., :3] * (1 - m[..., None]) + np.array([92, 88, 78]) * m[..., None]
    return Image.fromarray(a.astype(np.uint8))
def label(name, s, bg, fg, w=640, h=150, font='Arial Narrow Bold.ttf', size=104, border=True, k=.12, seed=1):
    im = Image.new('RGBA', (w, h), (*bg, 255)); d = ImageDraw.Draw(im); f = F(font, size)
    while d.textlength(s, font=f) > w * .84: size -= 3; f = F(font, size)
    if border: d.rounded_rectangle([9, 9, w - 10, h - 10], 12, outline=(*fg, 255), width=5)
    d.text((w / 2, h / 2 + 2), s, font=f, fill=(*fg, 255), anchor='mm'); wear(im, seed, k).save(f'{O}/{name}.png')
def hazard():
    W, H = 1400, 300; im = Image.new('RGBA', (W, H), (176, 128, 34, 255)); d = ImageDraw.Draw(im)
    for i in range(-3, 14): x = i * 150; d.polygon([(x, H), (x + 75, H), (x + 75 + 170, 0), (x + 170, 0)], fill=(18, 17, 16, 255))
    wear(im, 5, .3, True).save(f'{O}/hazard.png')
def claw():
    S = 900; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = random.Random(8)
    for g in range(3):
        x0, y0, a = r.uniform(120, 520), r.uniform(60, 420), r.uniform(.9, 1.35)
        for i in range(4):
            L = r.uniform(260, 430); X = x0 + i * 52; pts = [(X + math.cos(a) * t * L + math.sin(t * 3 + g) * 16, y0 + i * 12 + math.sin(a) * t * L) for t in [k / 24 for k in range(25)]]
            for k in range(24): w = max(1, round(8 * math.sin(math.pi * (k + 1) / 26))); d.line([pts[k], pts[k + 1]], fill=(12, 10, 9, 235), width=w + 5); d.line([pts[k], pts[k + 1]], fill=(168, 164, 152, 235), width=w)
    im.filter(ImageFilter.GaussianBlur(.8)).save(f'{O}/claw.png')
def stars():
    S = 1000; im = Image.new('RGBA', (S, S), (20, 34, 58, 255)); d = ImageDraw.Draw(im); r = random.Random(12); c = S / 2
    for q in range(1, 6): d.ellipse([c - q * 84, c - q * 84, c + q * 84, c + q * 84], outline=(150, 168, 190, 130), width=3)
    for i in range(12): t = i * math.pi / 6; d.line([(c, c), (c + math.cos(t) * 420, c + math.sin(t) * 420)], fill=(150, 168, 190, 100), width=2)
    P = []
    for i in range(150): t, q = r.random() * 6.283, 420 * math.sqrt(r.random()); s = 2 + r.random() ** 3 * 9; p = (c + math.cos(t) * q, c + math.sin(t) * q); d.ellipse([p[0] - s, p[1] - s, p[0] + s, p[1] + s], fill=(226, 220, 190, 255)); P.append((s, p))
    P = [p for s, p in sorted(P, reverse=True)[:46]]
    for i, p in enumerate(P): q = min((x for x in P if x != p), key=lambda x: (x[0] - p[0]) ** 2 + (x[1] - p[1]) ** 2); d.line([p, q], fill=(190, 180, 140, 170), width=3)
    d.text((c, 964), 'КАРТА ЗВЁЗДНОГО НЕБА', font=F('Arial Narrow Bold.ttf', 50), fill=(200, 192, 160, 255), anchor='mm'); wear(im, 9, .1).save(f'{O}/stars.png')
def notes():
    f = ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../../..', 'x'), 10) if False else None
    s = Image.open(f'{O}/sheet.png'); r = random.Random(3)
    for i in range(4): x, y = r.randint(130, 700), r.randint(110, 520); n = s.crop((x, y, x + 520, y + 400)); a = np.asarray(n).astype(float).copy(); t = np.array([(1.06, .98, .62), (.98, .98, .94), (1.04, .9, .72), (.9, .97, .98)][i]); a[..., :3] = np.clip(a[..., :3] * t, 0, 255); Image.fromarray(a.astype(np.uint8)).save(f'{O}/note{i}.png')
def dots():  # перфорация динамика
    S = 600; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = S / 2
    for i in range(-12, 13):
        for j in range(-14, 15):
            x, y = c + (i + (j % 2) * .5) * 24, c + j * 20.8
            if math.hypot(x - c, y - c) < 280: d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=(3, 3, 4, 255))
    im.save(f'{O}/dots.png')
def ring():
    S = 400; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); r = np.random.default_rng(3); y, x = np.mgrid[0:S, 0:S]; q = np.hypot(x - S / 2, y - S / 2); a = np.arctan2(y - S / 2, x - S / 2); k = np.exp(-((q - 172 - 3 * np.sin(a * 3)) / 7) ** 2) * (.45 + .55 * np.clip(np.sin(a * 1.3 + 1) + .4 * np.sin(a * 5), 0, 1)); o = np.zeros((S, S, 4), np.uint8); o[..., 0] = 24; o[..., 1] = 12; o[..., 2] = 5; o[..., 3] = (np.clip(k, 0, 1) * 215).astype(np.uint8); Image.fromarray(o).save(f'{O}/ring.png')
if __name__ == '__main__':
    W, B = (196, 188, 160), (24, 23, 21)
    label('l_door', 'ДВЕРЬ', W, B, seed=1); label('l_cams', 'КАМЕРЫ', W, B, seed=2); label('l_mic', 'МИКРОФОН', B, W, seed=3, k=.1)
    for i, s in enumerate(('СЕТЬ', 'НАКАЛ', 'ЗАЛ', 'КУПОЛ', 'ЗВУК', 'РЕЗЕРВ', 'ФОН', 'ТОК, А')): label(f'd{i}', s, *(((120, 34, 26), (226, 214, 190)) if i % 3 == 0 else ((26, 40, 58), (214, 208, 190)) if i % 3 == 1 else ((28, 28, 28), (220, 212, 190))), w=420, h=92, size=66, border=False, k=.07, seed=20 + i)
    hazard(); claw(); stars(); notes(); dots(); ring(); print('ok')
