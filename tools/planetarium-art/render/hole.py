# окошко без стекла (решётка остаётся) и подсвеченная внутренность косяка. python hole.py on|off
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import booth; from booth import *
MODE = sys.argv[1]; lamp = MODE == 'on'; ME = os.path.dirname(os.path.abspath(__file__)); OUT = ME + '/hole'; os.makedirs(OUT, exist_ok=True); booth.build(lamp); booth.cam(1.5); S = bpy.context.scene
F = lambda x0, y0, x1, y1: ((x0 + 140) / RW, 1 - y1 / H, (x1 + 140) / RW, 1 - y0 / H); ex = .72 if lamp else 1.2; n = 0
for s in ('slabL', 'slabR'):
    for o in Set.all[s]:
        if any(m and m.name.startswith('glass') for m in o.data.materials): o.hide_render = True; n += 1
print('стёкол убрано', n, [m.name for s in ('slabL',) for o in Set.all[s] for m in o.data.materials][-6:], flush=True)
for s, x in (('slabL', 40), ('slabR', 1120 - 200)) if len(sys.argv) < 3 else (): render(f'{OUT}/{MODE}_{s}.png', 32, {s}, F(x, 420, x + 160, 560), ex)
for s in ('slabL', 'slabR'): [setattr(o, 'hide_render', True) for o in Set.all[s]]
for s in (-1, 1):  # свет из коридора ложится на торец косяка
    light('AREA', (s * 3.3, 1.9, 2.0), '#a9c8d6', 9 if lamp else 6, .5, to=(s * 2.3, 1.1, 2.86), gloss=True); light('POINT', (s * 2.75, 2.0, 2.2), '#9dbcc6', 1.5 if lamp else 1, .1, gloss=True)
for s, x in (('L', 150), ('R', 1120 - 240)): render(f'{OUT}/{MODE}_jamb{s}.png', 32, {'wall'}, F(x, 320, x + 90, 840), ex)
print('ГОТОВО', flush=True)
