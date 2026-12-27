# рендеры -> webp для игры + roomdata.js
import json, os, sys, glob, numpy as np; from PIL import Image, ImageFilter, ImageEnhance
S = os.path.dirname(os.path.abspath(__file__)); G = os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/img/'; O = S + '/out/'
for d in ('booth', 'rooms', 'set', 'ui'): os.makedirs(G + d, exist_ok=True)
def save(im, f, q=80): im.save(G + f, 'WEBP', quality=q, method=6, alpha_quality=90); return os.path.getsize(G + f)
def raise_view(im, k):  # кадр выше: проектор над кнопками, под кнопками уходящий в темноту пол
    w, h = im.size; d = round(h * k); o = Image.new('RGB', (w, h)); o.paste(im.crop((0, d, w, h)), (0, 0)); o.paste(im.crop((0, h - d, w, h)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(6)), (0, h - d))
    f = np.ones(h, np.float32); y = np.arange(h) / h; f = 1 - np.clip((y - .68) / .3, 0, 1) * .9; return Image.fromarray((np.asarray(o) * f[:, None, None]).astype(np.uint8))
def only_body(im):  # магнитофон без фона
    from PIL import ImageDraw
    m = Image.new('L', im.size, 0); d = ImageDraw.Draw(m); k = im.width / 960; d.rounded_rectangle([v * k for v in (55, 41, 906, 672)], 11 * k, fill=255); [d.rounded_rectangle([v * k for v in b], 7 * k, fill=255) for b in ((86, 668, 136, 693), (824, 668, 874, 693))]; m = m.filter(ImageFilter.GaussianBlur(1.1)); return Image.composite(im, Image.new('RGB', im.size), m)
def no_glare(im, m):  # прямоугольные блики ламп в стекле: закрываем соседним куском того же стекла
    k = im.width / 2100
    for x, y, w, h, dx, dy in ((1238, 634, 108, 96, -14, -98), (916, 756, 84, 50, 0, -56), (1098, 756, 84, 50, 0, -56)):
        b = [round(v * k) for v in (x, y, x + w, y + h)]; d = [round(v * k) for v in (x + dx, y + dy, x + dx + w, y + dy + h)]; q = Image.new('L', (b[2] - b[0], b[3] - b[1]), 0); e = max(2, round(7 * k)); q.paste(255, (e, e, q.width - e, q.height - (0 if h < 60 else e))); im.paste(im.crop(d), b[:2], q.filter(ImageFilter.GaussianBlur(e * .5)))
    return im
only = sys.argv[1:]; do = lambda n: not only or n in only
L = {}
if do('booth'):
    R = {'wall': (-140, 0, 1400, 1300), 'gapL': (0, 130, 290, 800), 'gapR': (830, 130, 290, 800), 'slabL': (0, 130, 290, 800), 'slabR': (830, 130, 290, 800), 'desk': (-140, 480, 1400, 820), 'handset': (840, 600, 140, 140)}
    for m in ('on', 'off', 'morn'):
        for n, (x, y, w, h) in R.items():
            p = f'{O}L_{m}_{n}.png'
            if not os.path.exists(p) or (m == 'morn' and n == 'handset'): continue
            im = Image.open(p).convert('RGBA'); im = no_glare(im, m) if n == 'wall' else im; bb = im.getbbox(); k = im.width / w; bb = [max(0, bb[0] - 2), max(0, bb[1] - 2), min(im.width, bb[2] + 2), min(im.height, bb[3] + 2)]; im = im.crop(bb); L[f'{m}_{n}'] = [round(x + bb[0] / k, 2), round(y + bb[1] / k, 2), round(im.width / k, 2), round(im.height / k, 2)]; save(im, f'booth/{m}_{n}.webp', 82 if m == 'on' else 72)
        p = f'{O}L_{m}_reel.png'
        if m != 'morn' and os.path.exists(p):
            im = Image.open(p).convert('RGBA'); f = 456.06; z = 1.473
            for i, s in enumerate((-1, 1)): cx, cy, r = (560 + (.5 + s * .103) * f / z - 625) * 1.5, (496 - (.76 + .247 - 1.42) * f / z - 565) * 1.5, .094 * f / z * 1.5; save(im.crop([round(v) for v in (cx - r, cy - r, cx + r, cy + r)]), f'booth/{m}_reel{i}.webp', 82); L[f'{m}_reel{i}'] = [0, 0, 0, 0]
    if os.path.exists(O + 'M_hall.png'): im = Image.open(O + 'M_hall.png').convert('RGB'); save(im, 'booth/hall.webp', 80); y0 = 496 - (2.62 - 1.42) * 142.52; L['hall'] = [0, round(y0, 1), 1120, 231]
    if os.path.exists(O + 'M_fore.png'):
        im = Image.open(O + 'M_fore.png').convert('RGBA'); a = np.asarray(im).astype(np.float32); a[..., :3] *= a[..., 3:] / 255; b = np.dstack([np.asarray(Image.fromarray(a[..., i].astype(np.uint8)).filter(ImageFilter.GaussianBlur(4.5))) for i in range(4)]).astype(np.float32); b[..., :3] = np.clip(b[..., :3] / np.maximum(b[..., 3:] / 255, .01), 0, 255); save(Image.fromarray(b.astype(np.uint8)), 'booth/fore.webp', 60); L['fore'] = [0, 0, 1240, 1240]
    json.dump(L, open(S + '/layers.json', 'w'))
if do('rooms'):
    D, FL = {}, {}
    for p in sorted(glob.glob(O + 'R_*.json')):
        id = os.path.basename(p)[2:-5]; j = json.load(open(p)); D[id] = {k: v for k, v in j.items() if v}; FL[id] = []
        for q in sorted(glob.glob(f'{O}R_{id}_*.png')):
            n = os.path.basename(q)[len(f'R_{id}_'):-4]; im = Image.open(q)
            if im.mode == 'RGBA' and np.asarray(im)[..., 3].min() < 250:
                bb = im.getbbox()
                if bb is None: continue
                if n in ('front', 'boss'): k = im.width / 760; im = im.crop(bb); D[id].setdefault('at', {})[n] = [round(v, 1) for v in (bb[0] / k, bb[1] / k, im.width / k, im.height / k)]
            else: im = im.convert('RGB')
            save(im, f'rooms/{id}_{n}.webp', 90); FL[id].append(n)
    json.dump([D, FL], open(S + '/roomsdata.json', 'w'))
if do('set'):
    for n, q in (('menu', 80), ('end', 74), ('top', 78), ('win_on', 82), ('win_off', 60), ('deck', 82)):
        if not os.path.exists(f'{O}M_{n}.png'): continue
        im = Image.open(f'{O}M_{n}.png').convert('RGB')
        if n == 'menu': im = raise_view(im, .145)
        if n == 'deck': im = only_body(im)
        if n[:3] == 'win':  # края растворяются в темноте
            m = Image.new('L', im.size, 0); e = round(im.width * .055); m.paste(255, (e, e, im.width - e, im.height - e)); im = im.convert('RGBA'); im.putalpha(m.filter(ImageFilter.GaussianBlur(e * .42)))
        save(im, f'set/{n}.webp', q)
    for n, w, q in (('fist', 900, 84), ('claw', 900, 84), ('palm', 900, 84), ('floor', 900, 80)):  # чем бьют и вид с пола
        if not os.path.exists(f'{O}M_{n}.png'): continue
        im = Image.open(f'{O}M_{n}.png')
        if n == 'floor': save(im.convert('RGB'), 'set/floor.webp', q); continue
        im = im.convert('RGBA'); a = np.asarray(im).astype(np.float32); y, x = np.mgrid[0:im.height, 0:im.width] / im.width; e = np.clip(np.minimum.reduce([x, 1 - x, y, 1 - y]) / .09, 0, 1); a[..., 3] *= e * e * (3 - 2 * e); save(Image.fromarray(a.astype(np.uint8)), f'set/{n}.webp', q)  # край листа растворяется
    if os.path.exists(O + 'M_photo.png'):  # старый снимок
        im = Image.open(O + 'M_photo.png').convert('RGB').resize((720, 520), Image.LANCZOS); g = np.asarray(im.convert('L')).astype(np.float32) / 255; g = np.clip(g * 1.35, 0, 1) ** .85; t = np.dstack([g * 236 + 14, g * 212 + 10, g * 168 + 8]); t = t * .8 + np.asarray(im).astype(np.float32) * .28; t += np.random.default_rng(2).normal(0, 9, g.shape)[..., None]; save(Image.fromarray(np.clip(t, 0, 255).astype(np.uint8)), 'set/photo.webp', 76)
    for i in range(3):
        if os.path.exists(f'{O}M_cable_{i}.png'): save(Image.open(f'{O}M_cable_{i}.png'), f'set/cable_{i}.webp', 80)
    if os.path.exists(O + 'M_deck_reel.png'):
        im = Image.open(O + 'M_deck_reel.png').convert('RGBA'); k = 960 / .56
        for i, s in enumerate((-1, 1)): cx, cy, r = 480 + s * .103 * k, im.height / 2 - .052 * k, .094 * k; save(im.crop([round(v) for v in (cx - r, cy - r, cx + r, cy + r)]), f'set/reel{i}.webp', 82)
if do('ui'):
    for n in ('plate', 'plate_main', 'plate_warn', 'key_0', 'key_1', 'bezel', 'title'):
        if os.path.exists(f'{O}M_{n}.png'): im = Image.open(f'{O}M_{n}.png'); im = im.crop(im.getbbox()); im = ImageEnhance.Brightness(im).enhance(1.5 if n == 'plate_main' else 1.45) if n in ('plate_main', 'title') else im; im = im.resize((round(im.width * (.75 if n[:5] == 'plate' else .6 if n[:3] == 'key' else 1)), round(im.height * (.75 if n[:5] == 'plate' else .6 if n[:3] == 'key' else 1))), Image.LANCZOS); print(n, im.size, save(im, f'ui/{n}.webp', 84))
    for n in ('knob_0', 'knob_1'):
        if os.path.exists(f'{O}M_{n}.png'): save(Image.open(f'{O}M_{n}.png'), f'ui/{n}.webp', 84)
    for n, q in (('console', 74), ('paper', 74)):
        if os.path.exists(f'{O}M_{n}.png'): print(n, save(Image.open(f'{O}M_{n}.png').convert('RGB'), f'ui/{n}.webp', q))
if do('scare'):
    C = S + '/../cut/'; [save(Image.open(C + f'{a}.png').convert('RGB'), f'{b}.webp', 84) for a, b in (('scare_zatmenie_1', 'scare_zatmenie_1'), ('scare_zatmenie_2', 'scare_zatmenie_2'), ('scare_sputnik', 'scare_sputnik'))]; save(Image.open(C + 'zatmenie.png'), 'zatmenie.webp', 88)
L = json.load(open(S + '/layers.json')) if os.path.exists(S + '/layers.json') else {}; D, FL = json.load(open(S + '/roomsdata.json')) if os.path.exists(S + '/roomsdata.json') else ({}, {}); c = lambda o: json.dumps(o, ensure_ascii=False, separators=(', ', ': '))
open(G + '../roomdata.js', 'w').write('// Собрано вместе с картинками: где лежит каждый слой и мелочи комнат (в единицах 760×460).\nexport const LAYERS = {\n' + ''.join(f'  {k}: {c(v)},\n' for k, v in L.items()) + '};\nexport const ROOM_FILES = {\n' + ''.join(f'  {k}: {c(v)},\n' for k, v in FL.items()) + '};\nexport const ROOM_INFO = {\n' + ''.join(f'  {k}: {c(v)},\n' for k, v in D.items()) + '};\n')
tot = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(G) for f in fs); print('всего картинок', tot // 1024, 'КБ')
