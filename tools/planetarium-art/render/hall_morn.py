# зал за стеклом на рассвете: 3D-рендер зала + солнце через пролом купола
import numpy as np, os; from PIL import Image, ImageFilter
ME = os.path.dirname(os.path.abspath(__file__)); src = next(p for p in (ME + '/out/M_hall.png', ME + '/../bl/out/M_hall.png') if os.path.exists(p)); W, H = 1680, 347
def blur(a, s): return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((a.shape[1] // 8, a.shape[0] // 8), 4).filter(ImageFilter.GaussianBlur(s / 8)).resize((a.shape[1], a.shape[0]), 3), np.float32) / 255
im = np.asarray(Image.open(src).convert('RGB').resize((W, H), 1), np.float32) / 255; lin = im ** 2.2
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); sx, sy = 754 * 1.5, (175 - 325) * 1.5; ang = np.arctan2(yy - sy, xx - sx); rr = np.hypot(xx - sx, yy - sy) / 1.5
rq = np.random.default_rng(4); L = np.linspace(-.2, 3.4, 110); ray = np.interp(ang, L, np.convolve(rq.random(114), [.2, .6, .2], 'same')[2:112]); beam = np.clip((ray - .4) * 3.2, 0, 1)
q = 1.9 * np.exp(-rr / 150) + (.2 + .8 * beam) * np.exp(-rr / 340) * .95 + .015; n = blur(rq.random((H, W)), 22); q *= 1 + (n - n.mean()) * 14
c0, c1 = np.array([1, .66, .3]), np.array([.62, .44, .36]); k = np.clip(rr / 430, 0, 1)[..., None]; add = q[..., None] * (c0 * (1 - k) + c1 * k)
out = lin * (np.array([1.5, 1.35, 1.15]) + 2.2 * add) + add * .62; out = out / (1 + out * .32); out = np.clip(out, 0, 1) ** (1 / 2.2); Image.fromarray((out * 255).astype(np.uint8)).save(ME + '/morn/hall.png')
