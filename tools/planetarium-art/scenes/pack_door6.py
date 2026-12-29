# кадры гостя -> листы: с лампой 8x6, без лампы 5x4. pack_door6.py папка_кадров папка_вывода
import sys, os, numpy as np; from PIL import Image, ImageFilter
SRC, DST = sys.argv[1:3]; OFF = [0, 2, 5, 8, 11, 13, 16, 19, 22, 24, 27, 30, 33, 35, 37, 39, 40, 42, 44, 46]
for ID, n in (('L', 'lunokhod'), ('K', 'comet')):
    for m, I, c, (w, h) in (('on', list(range(48)), 8, (228, 630)), ('off', OFF, 5, (182, 504))):
        F = [f'{SRC}/{ID}_{m}_{i:02d}.png' for i in I]; miss = [i for i, p in zip(I, F) if not os.path.exists(p)]
        if miss: print(n, m, 'не хватает', miss); continue
        o = Image.new('RGB', (w * c, h * (len(I) // c)))
        for j, p in enumerate(F):
            x = np.asarray(Image.open(p).convert('RGB').resize((w, h), 1), np.float32) / 255; hot = np.clip(x - .62, 0, 1); H = Image.fromarray((hot * 255).astype(np.uint8)); gl = sum(k * np.asarray(H.filter(ImageFilter.GaussianBlur(w * s)), np.float32) / 255 for k, s in ((.5, .02), (.75, .07))); o.paste(Image.fromarray((np.clip(x + gl, 0, 1) * 255).astype(np.uint8)), ((j % c) * w, (j // c) * h))
        f = f'{DST}/{n}_go_{m}.webp'; o.save(f, 'WEBP', quality=80, method=6); print(os.path.basename(f), o.size, os.path.getsize(f) // 1024, 'КБ', 'в памяти', o.size[0] * o.size[1] * 4 // 1048576, 'МБ')
