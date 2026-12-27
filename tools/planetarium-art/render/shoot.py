import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rooms import *
def shoot(id, test=True, scale=1.5, spp=40):
    s, ex = ROOMS[id](); s.cam(.8 if test else scale); O = HERE + '/out/' + ('T_' if test else 'R_') + id; keep = getattr(s, 'keep', []) + [(f'tele{i}a', 'base') for i in range(3) if f'tele{i}a' in Set.all]; kn = [k for k, _ in keep]; hide = [k for k in Set.all if k and k not in ('base', 'front', 'open', 'shut', 'bossShut') and k not in kn]; KB, KF = {k for k, l in keep if l == 'base'}, {k for k, l in keep if l == 'front'}
    show(['shut', 'bossShut'], False); show(hide, False)
    if test: show(['coatB', 'puddle'], True); render(O + ".png", 20, None, None, ex, False); return
    base = {'base', 'open', 'shut'} | KB; full = lambda n, v: render(f'{O}_{n}.png', spp, v, None, ex, False); full('open', base)
    show(['open'], False); show(['shut'], True); full('shut', base); show(['shut'], False); show(['open'], True); render(f'{O}_front.png', spp, {'front'} | KF, None, ex, True); H = lambda on: hold(['base'], on)
    if 'bossShut' in Set.all: show(['bossShut'], True); H(True); render(f'{O}_boss.png', spp, {'base', 'bossShut'}, None, ex, True); H(False); show(['bossShut'], False)
    s.extra and s.extra(O, spp, ex) if hasattr(s, 'extra') else None
    json.dump({'lamps': s.lamps, 'stars': s.stars, 'rects': s.rects, 'tea': getattr(s, 'tea', None), 'coat': getattr(s, 'coat', None)}, open(f'{O}.json', 'w'))
if __name__ == '__main__':
    for id in sys.argv[2].split(','): shoot(id, sys.argv[1] == 'test')
