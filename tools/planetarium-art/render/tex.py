# текстуры-картинки: лист с почерком, шкалы приборов, диск телефона
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import random, math, os
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex')
def sheet():  # почерк: слоги вразнобой, прочитать нельзя
    r = random.Random(4); im = Image.new('RGBA', (1400, 1064), (196, 183, 146, 255)); d = ImageDraw.Draw(im); f = ImageFont.truetype(os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/fonts/badscript-cyr.woff2', 58)
    for y in range(120, 1064, 62): d.line([(0, y), (1400, y)], fill=(120, 128, 140, 70), width=2)
    d.line([(120, 0), (120, 1064)], fill=(150, 60, 50, 90), width=3); S = 'про на ле ми ко ва сту ре да гло тень ни ше ра бу ток лам зво сте мо'.split()
    for row, y in enumerate(range(112, 960, 62)):
        x = 140 + r.random() * 26; end = 1340 - r.random() * (560 if row % 4 == 3 else 90); ink = (26, 32, 74, 240)
        while x < end:
            w = ''.join(r.choice(S) for _ in range(r.randint(1, 4))); t = Image.new('RGBA', (460, 130), (0, 0, 0, 0)); td = ImageDraw.Draw(t); td.text((20, 86), w, font=f, fill=ink, anchor='ls', stroke_width=1, stroke_fill=ink); im.alpha_composite(t.rotate(r.uniform(-1.6, 1.6)), (int(x) - 20, y - 86 + r.randint(-3, 3))) if x + 460 < 1400 or x < 940 else None; x += td.textlength(w, font=f) + 24
    d.line([(230, 890), (590, 880)], fill=(120, 24, 20, 220), width=7); im.save(f'{O}/sheet.png')
def vu():
    W, H = 570, 330; im = Image.new('RGBA', (W, H), (214, 178, 112, 255)); d = ImageDraw.Draw(im); c = (W / 2, H + 70)
    for i in range(21): t = math.radians(-46 + i * 4.6); L = 300 if i % 5 else 285; d.line([(c[0] + math.sin(t) * L, c[1] - math.cos(t) * L), (c[0] + math.sin(t) * 325, c[1] - math.cos(t) * 325)], fill=(28, 22, 16, 255) if i < 15 else (140, 30, 20, 255), width=7 if i % 5 == 0 else 4)
    d.arc([c[0] - 280, c[1] - 280, c[0] + 280, c[1] + 280], 224, 316, fill=(28, 22, 16, 255), width=5); t = math.radians(-38); d.line([c, (c[0] + math.sin(t) * 320, c[1] - math.cos(t) * 320)], fill=(20, 14, 10, 255), width=6); im.save(f'{O}/vu.png')
def gauge(name, seed, a, red=False):
    r = random.Random(seed); S = 512; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.ellipse([4, 4, S - 4, S - 4], fill=(186, 176, 146, 255)); c = S / 2
    for i in range(41):
        t = math.radians(150 + i * 6); L = 190 if i % 5 else 170; d.line([(c + math.cos(t) * L, c + math.sin(t) * L), (c + math.cos(t) * 212, c + math.sin(t) * 212)], fill=(24, 22, 18, 255), width=8 if i % 5 == 0 else 4)
    d.arc([60, 60, S - 60, S - 60], 330, 390, fill=(140, 34, 22, 255), width=16); t = math.radians(150 + a * 240); d.line([(c - math.cos(t) * 40, c - math.sin(t) * 40), (c + math.cos(t) * 176, c + math.sin(t) * 176)], fill=(20, 16, 14, 255), width=11); d.ellipse([c - 24, c - 24, c + 24, c + 24], fill=(30, 26, 22, 255)); im.save(f'{O}/{name}.png')
def dial():
    S = 512; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.ellipse([2, 2, S - 2, S - 2], fill=(190, 180, 150, 255)); f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 58)
    for i, ch in enumerate('1234567890'): t = math.radians(-62 - i * 29.5); d.text((256 + math.cos(t) * 196, 256 + math.sin(t) * 196), ch, font=f, fill=(28, 26, 24, 255), anchor='mm')
    im.save(f'{O}/dial.png')
if __name__ == '__main__': sheet(); vu(); [gauge(f'g{i}', i, v) for i, v in enumerate((.18, .42, .07, .63))]; dial(); print('ok')
