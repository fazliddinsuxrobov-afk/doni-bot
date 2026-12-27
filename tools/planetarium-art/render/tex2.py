# плоские картинки для комнат: часы, план, афиша, календарь, чертёж, номерки, старые зарубки
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, random, os
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex'); SUP = '/System/Library/Fonts/Supplemental/'
F = lambda n, s: ImageFont.truetype(SUP + n, s)
def T(d, xy, s, f, c, a='mm'): d.text(xy, s, font=f, fill=c, anchor=a)
def fit(d, s, name, size, w):
    f = F(name, size)
    while d.textlength(s, font=f) > w: size -= 2; f = F(name, size)
    return f
def clock():
    S = 512; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = S / 2; d.ellipse([2, 2, S - 2, S - 2], fill=(188, 180, 154, 255))
    for i in range(60): t = math.radians(i * 6); L = 200 if i % 5 else 178; d.line([(c + math.sin(t) * L, c - math.cos(t) * L), (c + math.sin(t) * 224, c - math.cos(t) * 224)], fill=(24, 22, 20, 255), width=13 if i % 5 == 0 else 5)
    for i in range(1, 13): t = math.radians(i * 30); T(d, (c + math.sin(t) * 146, c - math.cos(t) * 146), str(i), F('Arial Bold.ttf', 46), (24, 22, 20, 255))
    for deg, L, w in (((7 + 47 / 60) * 30, 112, 20), (47 * 6, 186, 13)): t = math.radians(deg); d.line([(c - math.sin(t) * 30, c + math.cos(t) * 30), (c + math.sin(t) * L, c - math.cos(t) * L)], fill=(14, 12, 12, 255), width=w)
    d.ellipse([c - 20, c - 20, c + 20, c + 20], fill=(14, 12, 12, 255)); im.save(f'{O}/clock.png')
def plan():
    W, H = 1050, 950; im = Image.new('RGBA', (W, H), (190, 182, 154, 255)); d = ImageDraw.Draw(im); T(d, (W / 2, 78), 'ПЛАН ЭВАКУАЦИИ', F('Arial Bold.ttf', 78), (122, 36, 28, 255)); k = 2.75; X, Y = 62, 150; f = F('Arial.ttf', 23)
    R = [('Вестибюль', 12, 20, 172, 48), ('Обсерватория', 184, 20, 164, 48), ('Зал планет', 12, 68, 108, 124), ('Звёздный зал', 120, 70, 120, 120), ('Лекторская', 240, 68, 108, 68), ('Мастерская', 240, 136, 108, 56), ('Гардероб', 12, 192, 68, 120), ('Коридор', 80, 192, 56, 120), ('Коридор', 224, 192, 56, 120), ('Архив', 280, 192, 68, 120)]
    for n, a, b, w, h in R: q = [X + (a - 12) * k, Y + (b - 20) * k, X + (a - 12 + w) * k, Y + (b - 20 + h) * k]; d.rectangle(q, outline=(44, 54, 62, 255), width=7); T(d, ((q[0] + q[2]) / 2, (q[1] + q[3]) / 2), n, f, (44, 54, 62, 255))
    cx, cy = X + 168 * k, Y + 226 * k; blot = Image.new('RGBA', (W, H), (0, 0, 0, 0)); b = ImageDraw.Draw(blot); r = random.Random(3); b.rectangle([X + 124 * k + 8, Y + 172 * k + 8, X + 212 * k - 8, Y + 292 * k], fill=(203, 196, 170, 255)); im.alpha_composite(blot.filter(ImageFilter.GaussianBlur(5)))
    for p in ([(X + 96 * k, Y + 260 * k), (X + 96 * k, Y + 70 * k), (X + 60 * k, Y + 24 * k), (X + 60 * k, Y + 4 * k)], [(X + 240 * k, Y + 260 * k), (X + 240 * k, Y + 172 * k), (X + 200 * k, Y + 60 * k), (X + 80 * k, Y + 24 * k)]):
        d.line(p, fill=(176, 58, 40, 255), width=9, joint='curve'); a, e = p[-2], p[-1]; t = math.atan2(e[1] - a[1], e[0] - a[0]); d.polygon([e, (e[0] - 34 * math.cos(t - .5), e[1] - 34 * math.sin(t - .5)), (e[0] - 34 * math.cos(t + .5), e[1] - 34 * math.sin(t + .5))], fill=(176, 58, 40, 255))
    im.save(f'{O}/plan.png')
def poster():
    W, H = 1080, 1400; im = Image.new('RGBA', (W, H), (190, 170, 122, 255)); d = ImageDraw.Draw(im); d.rectangle([40, 40, W - 40, 690], fill=(20, 34, 66, 255)); r = random.Random(4)
    for i in range(160): x, y, s = r.uniform(60, W - 60), r.uniform(60, 670), r.choice((2, 2, 3, 5)); d.ellipse([x - s, y - s, x + s, y + s], fill=(228, 232, 240, 255))
    d.ellipse([370, 190, 710, 530], fill=(196, 152, 74, 255)); d.arc([250, 300, 830, 430], -20, 200, fill=(226, 206, 160, 255), width=16)
    T(d, (W / 2, 775), 'Сегодня в 19:00', F('Georgia Bold.ttf', 92), (124, 38, 28, 255)); T(d, (W / 2, 930), 'Свет далёких', fit(d, 'Свет далёких', 'Georgia Bold.ttf', 130, W - 120), (26, 32, 52, 255)); T(d, (W / 2, 1070), 'звёзд', F('Georgia Bold.ttf', 130), (26, 32, 52, 255)); d.line([(200, 1165), (W - 200, 1165)], fill=(26, 32, 52, 255), width=5); im.save(f'{O}/poster.png')
def calendar():
    W, H = 500, 680; im = Image.new('RGBA', (W, H), (196, 188, 164, 255)); d = ImageDraw.Draw(im); d.rectangle([0, 0, W, 108], fill=(128, 40, 30, 255)); T(d, (W / 2, 180), 'НОЯБРЬ', F('Georgia Bold.ttf', 82), (92, 30, 24, 255)); T(d, (W / 2, 395), '14', F('Georgia Bold.ttf', 320), (26, 22, 20, 255)); T(d, (W / 2, 605), '1983', F('Georgia Bold.ttf', 92), (92, 30, 24, 255)); im.save(f'{O}/calendar.png')
def blueprint():
    W, H = 1050, 770; im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = random.Random(8); e = [(0, 0), (W - 70, 0)] + [(W - 60 - r.uniform(0, 80), y) for y in range(50, H, 46)] + [(W - 90, H), (0, H)]; d.polygon(e, fill=(32, 66, 104, 255)); c = (196, 214, 232, 235)
    for x in range(0, W, 42): d.line([(x, 0), (x, H)], fill=(60, 98, 138, 60), width=1)
    for x0 in (90, 700): d.rectangle([x0, 210, x0 + 150, 580], outline=c, width=5); d.ellipse([x0 + 45, 270, x0 + 105, 330], outline=c, width=4)
    d.line([(240, 580), (700, 580)], fill=c, width=5); d.line([(360, 580), (360, 380), (330, 330)], fill=c, width=5); d.polygon([(270, 370), (300, 300), (370, 300), (420, 370)], outline=c); d.line([(270, 370), (300, 300), (370, 300), (420, 370), (270, 370)], fill=c, width=5)
    d.line([(560, 580), (535, 500), (555, 440)], fill=c, width=5); d.ellipse([530, 380, 585, 445], outline=c, width=5)
    for y in (640, ): d.line([(90, y), (850, y)], fill=c, width=2); [d.line([(x, y - 14), (x, y + 14)], fill=c, width=2) for x in (90, 240, 360, 560, 700, 850)]
    for _ in range(3): x = r.uniform(80, 800); d.line([(x, 0), (x + r.uniform(-60, 60), H)], fill=(20, 40, 66, 120), width=6)
    im.save(f'{O}/blueprint.png')
def number(n, name, bg, fg): im = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.ellipse([4, 4, 252, 252], fill=bg); T(d, (128, 132), str(n), F('Arial Bold.ttf', 130), fg); im.save(f'{O}/{name}.png')
def label(n): im = Image.new('RGBA', (200, 200), (186, 174, 140, 255)); d = ImageDraw.Draw(im); T(d, (100, 104), str(n), F('Courier New Bold.ttf', 170), (30, 26, 24, 255)); im.save(f'{O}/tape{n}.png')
def notches():  # старые, тусклые, сплошным фоном
    W, H = 1500, 1150; im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = random.Random(77)
    for row in range(10):
        x = 10
        while x < W - 120:
            y = 20 + row * 112 + r.uniform(-8, 8); a = r.randint(90, 175)
            for i in range(4): xx = x + i * 22 + r.uniform(-3, 3); d.line([(xx, y + r.uniform(-6, 6)), (xx + r.uniform(-6, 6), y + 82 + r.uniform(-8, 8))], fill=(18, 14, 12, a), width=r.choice((4, 5, 6)))
            d.line([(x - 12, y + 62), (x + 84, y + 18)], fill=(18, 14, 12, a), width=5); x += r.uniform(118, 132)
    im.save(f'{O}/notches.png')
if __name__ == '__main__':
    clock(); plan(); poster(); calendar(); blueprint(); [number(n, f'tag{i}', (150, 112, 44, 255), (30, 20, 10, 255)) for i, n in enumerate((7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77, 84))]; [label(i) for i in range(1, 6)]; notches(); print('ok')
