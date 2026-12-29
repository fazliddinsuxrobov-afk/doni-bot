# картинки персонажей -> webp игры. pack_stills.py папка_рендера папка_вывода
import sys, os, numpy as np; from PIL import Image, ImageFilter
SRC, DST = sys.argv[1:3]; NAME = {'L': 'lunokhod', 'K': 'comet', 'Z': 'eclipse'}
JOB = [(f'dead{i}_{n}', f'dead_{NAME[i]}_{n}', (720, 1280)) for i in 'LKZ' for n in range(3)] + [(f'lens{i}_{n}', f'lens_{NAME[i]}_{n}', (640, 480)) for i in 'LK' for n in range(3)] + [(f'behind{i}_0', f'behind_{NAME[i]}', (540, 960)) for i in 'LK'] + [(f'menu_{n}', f'front_{n}', (864, 1536)) for n in range(3)]
rng = np.random.default_rng(3)
for a, b, (w, h) in JOB:
    p = f'{SRC}/{a}.png'
    if not os.path.exists(p): print('нет', a); continue
    im = Image.open(p).convert('RGB'); assert abs(im.width / im.height - w / h) < .02, (a, im.size); x = np.asarray(im.resize((w, h), 1), np.float32) / 255
    hot = Image.fromarray((np.clip(x - .62, 0, 1) * 255).astype(np.uint8)); x = x + sum(k * np.asarray(hot.filter(ImageFilter.GaussianBlur(w * s)), np.float32) / 255 for k, s in ((.5, .008), (.8, .035)))
    m = x.max(2, keepdims=True); x = x * np.where(m > .75, (.75 + .24 * (1 - np.exp(-(m - .75) / .3))) / np.maximum(m, .01), 1)
    x = x + (rng.random((h, w, 1), np.float32) - .5) * .016; f = f'{DST}/{b}.webp'; Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)).save(f, 'WEBP', quality=82, method=6); print(b, (w, h), os.path.getsize(f) // 1024, 'КБ')
