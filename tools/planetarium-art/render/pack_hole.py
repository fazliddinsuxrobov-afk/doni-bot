# вставка окошка и косяка в готовые слои, рассветная комната. python pack_hole.py исходники вывод [проверка]
import sys, os, numpy as np; from PIL import Image, ImageFilter
SRC, DST = sys.argv[1], sys.argv[2]; ME = os.path.dirname(os.path.abspath(__file__)); os.makedirs(DST, exist_ok=True)
soft = lambda m, s: np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), np.float32) / 255
for m, q in (('on', 82), ('off', 72)):
    for n, x0, rx, ry in (('slabL', 40, 0., 298.), ('slabR', 920, 886.67, 297.33)):
        old = np.asarray(Image.open(f'{SRC}/{m}_{n}.webp').convert('RGBA'), np.float32); new = np.asarray(Image.open(f'{ME}/hole/{m}_{n}.png').convert('RGBA'), np.float32); X, Y = round((x0 - rx) * 1.5), round((420 - ry) * 1.5); w = min(new.shape[1], old.shape[1] - X); h = new.shape[0]; new = new[:h, :w]; o = old[Y:Y + h, X:X + w].copy()
        yy, xx = np.mgrid[0:h, 0:w]; hole = (new[..., 3] < 128) & (xx > 6) & (xx < w - 6); cy, cx = [np.median(np.nonzero(hole)[i]) for i in (0, 1)]; ry_, rx_ = [(np.percentile(np.nonzero(hole)[i], 99) - np.percentile(np.nonzero(hole)[i], 1)) / 2 + 9 for i in (0, 1)]; ell = ((xx - cx) / rx_) ** 2 + ((yy - cy) / ry_) ** 2 < 1; k = soft(ell, 1.5)[..., None]; print(m, n, 'окошко', round(cx), round(cy), round(rx_), round(ry_))
        a = new[..., 3:] / 255; g = .2 * (1 - a); al = a + g; rgb = (new[..., :3] * a + o[..., :3] * g) / np.maximum(al, .01); mix = np.dstack([rgb, al * 255]); old[Y:Y + h, X:X + w] = o * (1 - k) + mix * k  # грязь на стекле остаётся на пятую часть
        Image.fromarray(np.clip(old, 0, 255).astype(np.uint8)).save(f'{DST}/{m}_{n}.webp', 'WEBP', quality=q, method=6, alpha_quality=95)
    old = np.asarray(Image.open(f'{SRC}/{m}_wall.webp').convert('RGBA'), np.float32)
    for s, x0 in (('L', 150), ('R', 880)):
        new = np.asarray(Image.open(f'{ME}/hole/{m}_jamb{s}.png').convert('RGBA'), np.float32); X, Y = (x0 + 140) * 3 // 2, 480; h, w = new.shape[:2]; o = old[Y:Y + h, X:X + w]; yy, xx = np.mgrid[0:h, 0:w]; xs = xx if s == 'L' else w - 1 - xx; e = (xs > 53) * (xs < 108) * (yy > 84) * (yy < 590) * (o[..., :3].max(2) < 12) * (o[..., 3] > 250) * (new[..., 3] > 250); o[..., :3] += (np.maximum(o[..., :3], new[..., :3]) - o[..., :3]) * soft(e, 1.2)[..., None]
    Image.fromarray(np.clip(old, 0, 255).astype(np.uint8)).save(f'{DST}/{m}_wall.webp', 'WEBP', quality=q, method=6, alpha_quality=90)
for n in ('wall', 'desk'):
    p = f'{ME}/morn/L_morn_{n}.png'
    if os.path.exists(p): im = Image.open(p).convert('RGBA'); bb = im.getbbox(); y0 = 0 if n == 'wall' else 480; im = im.crop(bb); im.save(f'{DST}/morn_{n}.webp', 'WEBP', quality=80, method=6, alpha_quality=90); print(f'morn_{n}', [bb[0] - 140, bb[1] + y0, im.width, im.height], os.path.getsize(f'{DST}/morn_{n}.webp') // 1024, 'КБ')
