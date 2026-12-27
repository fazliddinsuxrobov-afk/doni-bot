# собрать кадр аппаратной из слоёв, как это сделает игра
import sys
from PIL import Image
S = 1.5; m = sys.argv[1] if len(sys.argv) > 1 else 'on'; shut = 'shut' in sys.argv; o = lambda n: Image.open(f'out/L_{m}_{n}.png').convert('RGBA')
c = Image.new('RGBA', (1680, 1860), (8, 14, 30, 255)); P = {'gapL': (0, 130), 'gapR': (850, 130), 'slabL': (0, 130), 'slabR': (850, 130), 'wall': (0, 0), 'desk': (0, 480), 'handset': (840, 600), 'reel': (600, 565)}
for n in ['gapL', 'gapR'] + (['slabL', 'slabR'] if shut else []) + ['wall', 'desk', 'handset', 'reel']: im = o(n); x, y = P[n]; c.alpha_composite(im, (round(x * S), round(y * S)))
c.convert('RGB').save(f'out/C_{m}.png'); c.crop((420, 0, 1260, 1860)).convert('RGB').resize((560, 1240)).save(f'out/C_{m}_phone.png'); c.convert('RGB').crop((420, 700, 1680, 1400)).save(f'out/C_{m}_zoom.png')
