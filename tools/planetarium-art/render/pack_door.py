# кадры гостя в проёме -> листы 5x2. python pack_door.py папка_рендера папка_вывода
import sys, os, numpy as np; from PIL import Image, ImageFilter
SRC, DST = sys.argv[1], sys.argv[2]; os.makedirs(DST, exist_ok=True)
for ID in 'LK':
    for m in ('on', 'off'):
        F = [f'{SRC}/{ID}_{m}_{i}.png' for i in range(10)]
        if not all(map(os.path.exists, F)): print(ID, m, 'не хватает', [i for i, p in enumerate(F) if not os.path.exists(p)]); continue
        a = [Image.open(p).convert('RGB') for p in F]; w, h = a[0].size; w, h = round(w * float(os.environ.get('K', '1'))), round(h * float(os.environ.get('K', '1'))); o = Image.new('RGB', (w * 5, h * 2))
        for i, im in enumerate(a):
            im = im.resize((w, h), 1) if im.size != (w, h) else im; x = np.asarray(im, np.float32) / 255; hot = np.clip((x[..., 0] - .72) * 4, 0, 1) * np.clip((x[..., 0] - x[..., 2]) * 5 + (x.min(2) > .9), 0, 1); hot[:round(h * .2), :round(w * .55)] = 0  # лампа в коридоре светит сама
            H = Image.fromarray((np.clip(x * hot[..., None], 0, 1) * 255).astype(np.uint8)); gl = sum(k * np.asarray(H.filter(ImageFilter.GaussianBlur(w * s)), np.float32) / 255 for k, s in ((.5, .02), (.75, .07)))
            keep = np.asarray(Image.fromarray((hot * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w * .012)), np.float32)[..., None] / 255; d = 1. if m == 'on' else .62; x = x * (d + (1 - d) * keep) + gl * (.8 if m == 'on' else 1.); o.paste(Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)), ((i // 2) * w, (i % 2) * h))
        f = f'{DST}/{"lunokhod" if ID == "L" else "comet"}_{m}.webp'; o.save(f, 'WEBP', quality=80, method=6); print(os.path.basename(f), o.size, os.path.getsize(f) // 1024, 'КБ')
