# пост-обработка ролика: трещины с удара, зерно, помехи в конце, сборка mp4. python post.py кто папка выход
import sys, os, subprocess, random, numpy as np; from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
who, src, out = sys.argv[1:4]; W, H, N = 720, 1280, 140; HIT, LAND = 24, 54; r = random.Random(5 if who == 'comet' else 11); rng = np.random.default_rng(3)
cx, cy = (W * .5, H * .47) if who == 'comet' else (W * .5, H * .52)
def crack(seed, x, y, n, far, k=1.):  # трещины на объективе: тёмная кромка, светлый скол, матовые осколки
    q = random.Random(seed); im = Image.new('RGBA', (W * 2, H * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im); x, y = x * 2, y * 2; rays = []
    for i in range(n):
        a = i / n * 6.283 + q.uniform(-.2, .2); px, py = x, y; P = [(px, py)]; L = far * 2 * (.3 + q.random() ** 1.4 * .9); s = 0
        while s < L: st = q.uniform(18, 74); a += q.gauss(0, .06) + (q.random() < .18) * q.uniform(-.4, .4); px += np.cos(a) * st; py += np.sin(a) * st; s += st; P.append((px, py))
        rays.append(P)
        if q.random() < .7 and len(P) > 4:
            j = q.randrange(2, len(P) - 1); b = a + q.choice((-1, 1)) * q.uniform(.5, 1.1); px, py = P[j]; Q = [(px, py)]
            for _ in range(q.randint(2, 6)): st = q.uniform(16, 50); b += q.gauss(0, .07); px += np.cos(b) * st; py += np.sin(b) * st; Q.append((px, py))
            rays.append(Q)
    for i in range(n * 2):
        A, C = rays[q.randrange(len(rays))], rays[q.randrange(len(rays))]; j = q.randrange(1, 4)
        if len(A) > j + 1 and len(C) > j + 1 and (A[j][0] - C[j][0]) ** 2 + (A[j][1] - C[j][1]) ** 2 < 190 ** 2: d.polygon([A[j], A[j + 1], C[j + 1], C[j]], fill=(200, 218, 230, q.randint(8, 30))); rays.append([A[j], C[j]])
    for P in rays:
        for j in range(len(P) - 1): t = 1 - j / len(P); w = max(1, round(5 * t * k)); d.line([(P[j][0] + 3, P[j][1] + 3), (P[j + 1][0] + 3, P[j + 1][1] + 3)], fill=(0, 0, 0, int(200 * t + 30)), width=w + 2); d.line([P[j], P[j + 1]], fill=(205, 224, 238, int(190 * t + 40)), width=w)
    for _ in range(26): a = q.random() * 6.3; R = q.random() ** 2 * 60; s = q.uniform(4, 15); px, py = x + np.cos(a) * R, y + np.sin(a) * R; d.polygon([(px + q.uniform(-s, s), py + q.uniform(-s, s)) for _ in range(3)], fill=(225, 238, 246, q.randint(60, 170)))
    return im.resize((W, H), 1)
c1 = crack(3 if who == 'comet' else 8, cx, cy, 15, 520); c2 = crack(21, W * (.2 if who == 'comet' else .8), H * .86, 9, 420, .8)
yy, xx = np.mgrid[0:H, 0:W]; vig = 1 - .5 * np.clip(((xx / W - .5) / .78) ** 2 + ((yy / H - .5) / .74) ** 2, 0, 1)[..., None]
G = [np.asarray(Image.fromarray((rng.random((H // 2, W // 2)) * 255).astype(np.uint8)).resize((W, H), 2), np.float32)[..., None] / 255 - .5 for _ in range(6)]
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-', '-an', '-c:v', 'libx264', '-profile:v', 'high', '-level', '3.1', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '27', '-g', '30', '-threads', '2', '-movflags', '+faststart', out], stdin=subprocess.PIPE); last = None
for f in range(N + 1):
    q = f'{src}/{f:03d}.png'; q = q if os.path.exists(q) else last; last = q; im = Image.open(q).convert('RGB').resize((W, H), 1); im = im.filter(ImageFilter.UnsharpMask(1.6, 70, 2)); fl = 0
    if f >= HIT: im.paste(c1, (0, 0), c1)
    if f >= LAND: im.paste(c2, (0, 0), c2)
    a = np.asarray(im, np.float32) / 255
    if HIT <= f < HIT + 4: k = (HIT + 4 - f) * 2; a = np.stack([np.roll(a[..., 0], k, 1), a[..., 1], np.roll(a[..., 2], -k, 1)], 2)  # цвета разъехались от удара
    if LAND <= f < LAND + 3 or f in (92, 93): k = 5; a = np.stack([np.roll(a[..., 0], k, 1), a[..., 1], np.roll(a[..., 2], -k, 1)], 2); [a.__setitem__(slice(y0, y0 + h0), np.roll(a[y0:y0 + h0], r.randint(-40, 40), 1)) for y0, h0 in ((r.randint(0, H - 90), r.randint(10, 80)) for _ in range(5))]
    if f >= 129: u = min(1, (f - 128) / 5); s = np.asarray(Image.fromarray((rng.random((H // 3, W // 5)) * 255).astype(np.uint8)).resize((W, H), 0), np.float32)[..., None] / 255; a = a * (1 - .75 * u) + s * .34 * u * (.65 + .35 * np.sin(yy * .05 + f * 2))[..., None]
    a = a * vig + G[f % 6] * (.05 + .05 * a.mean(2, keepdims=True)); a = np.zeros_like(a) if f >= N else a; p.stdin.write((np.clip(a, 0, 1) * 255).astype(np.uint8).tobytes())
    if os.environ.get('SHOT') and str(f) in os.environ['SHOT'].split(','): Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f'{os.path.dirname(src)}/post_{who}_{f:03d}.png')
p.stdin.close(); p.wait(); print(out, os.path.getsize(out))
