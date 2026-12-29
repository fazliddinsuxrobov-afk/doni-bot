# обработка скримера: свечение, зерно, края темнее, конец в черноту; у Лунохода от удара трескается стекло, картинка ломается, в конце рвётся сигнал. post6.py кто папка выход   SHOT=номера — снимки
import sys, os, subprocess, random, numpy as np; from PIL import Image, ImageDraw, ImageFilter
who, src, out = sys.argv[1:4]; W, H, FPS = 720, 1280, 24; rng = np.random.default_rng(3); r = random.Random(11)
N = {'lunokhod': 113, 'comet': 100, 'eclipse': 103}[who]  # у Кометы в конце чернота под звук
HIT, LAND = (19, 43) if who == 'lunokhod' else (999, 999)
old = open(os.path.dirname(os.path.abspath(__file__)) + '/../render/post.py').read(); exec(old[old.index('def crack'):old.index('c1 = crack')])
c1, c2 = (crack(8, W * .5, H * .49, 19, 640, 1.35), crack(21, W * .8, H * .86, 11, 460, 1.)) if who == 'lunokhod' else (None, None)
yy, xx = np.mgrid[0:H, 0:W]; vig = 1 - .45 * np.clip(((xx / W - .5) / .78) ** 2 + ((yy / H - .5) / .74) ** 2, 0, 1)[..., None]
G = [np.asarray(Image.fromarray((rng.random((H // 2, W // 2)) * 255).astype(np.uint8)).resize((W, H), 2), np.float32)[..., None] / 255 - .5 for _ in range(6)]
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-profile:v', 'high', '-level', '3.1', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '25', '-g', '24', '-threads', '2', '-movflags', '+faststart', out], stdin=subprocess.PIPE); miss = []; last = None
def blur(a, k): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(k)), np.float32) / 255
def tear(a, n, k):  # строки разъезжаются
    a = a.copy()
    for _ in range(n): y = r.randint(0, H - 100); h = r.randint(8, 90); a[y:y + h] = np.roll(a[y:y + h], r.randint(-k, k), 1)
    return a
shift = lambda a, k: np.stack([np.roll(a[..., 0], k, 1), a[..., 1], np.roll(a[..., 2], -k, 1)], 2)
for f in range(N):
    q = f'{src}/{f:03d}.png'
    if os.path.exists(q): im = Image.open(q).convert('RGB').resize((W, H), 1).filter(ImageFilter.UnsharpMask(1.5, 60, 2)); last = im.copy()
    elif who == 'comet' and f >= 88: im = Image.new('RGB', (W, H))
    else: miss.append(f); im = last.copy()
    if c1 and f >= HIT: im.paste(c1, (0, 0), c1)
    if c2 and f >= LAND: im.paste(c2, (0, 0), c2)
    a = np.asarray(im, np.float32) / 255
    hi = np.clip(a - .6, 0, 1); a = a + blur(hi, 5) * .5 + blur(hi, 22) * .6
    if HIT <= f < HIT + 7: k = HIT + 7 - f; a = tear(shift(a, k * 3), k, 14 * k) * (.55 if f == HIT + 1 else 1)  # от удара картинка ломается
    if LAND <= f < LAND + 4: a = tear(shift(a, 7), 5, 50)
    if who == 'lunokhod' and f in (62, 63, 81, 82, 83): a = tear(shift(a, 5), 4, 30)
    if who == 'lunokhod' and f >= 103:  # сигнал рвётся
        u = min(1, (f - 102) / 5); st = np.asarray(Image.fromarray((rng.random((H // 3, W // 5)) * 255).astype(np.uint8)).resize((W, H), 0), np.float32)[..., None] / 255; a = tear(a, 14, 160) * (1 - .8 * u) + st * .32 * u * (.6 + .4 * np.sin(yy * .05 + f * 2))[..., None] * (1 - .8 * max(0, (f - 107) / 5))
    a = a * vig + G[f % 6] * (.035 + .06 * a.mean(2, keepdims=True)) * (1 if a.max() > .02 else .25); a = np.zeros_like(a) if f >= N - 2 else a; b = (np.clip(a, 0, 1) * 255).astype(np.uint8); p.stdin.write(b.tobytes())
    if str(f) in os.environ.get('SHOT', '').split(','): Image.fromarray(b).save(f'{src}/../post_{who}_{f:03d}.png')
p.stdin.close(); p.wait(); print(out, os.path.getsize(out) // 1024, 'КБ', 'нет кадров:', miss)
