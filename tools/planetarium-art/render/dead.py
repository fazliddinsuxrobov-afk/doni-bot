# Экран после проигрыша: лежим на полу, над нами стоит тот, кто пришёл. python dead.py L|K|Z кадры ширина сэмплы
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, blows, numpy as np
from kit import *
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ID = sys.argv[1]; WHO = 'dead' + ID; PX, SPP = int(sys.argv[3]), int(sys.argv[4])
src = open(HERE + '/clip.py').read().split('\n'); take = []; on = False
for l in src:
    if l.startswith(('def gaussian_filter', 'def figure')): on = True
    elif l and not l.startswith(' '): on = False
    if on: take.append(l)
exec('\n'.join(take).replace('nx = 220', 'nx = 300'))
kit.reset(); kit.MESS = 1.8; r = random.Random({'L': 5, 'K': 9, 'Z': 14}[ID]); layer('base')
XW, ZW, YC = 1.55, 3.6, 2.75
wl = lambda s: wall('#5b6058', '#39413c', 1.12, .8, 1., s, '#4b3a26', YC)
quad([(-XW, 0, ZW), (XW, 0, ZW), (XW, YC, ZW), (-XW, YC, ZW)], wl(4.)); quad([(-XW, 0, -.6), (-XW, 0, ZW), (-XW, YC, ZW), (-XW, YC, -.6)], wl(7.)); quad([(XW, 0, ZW), (XW, 0, -.6), (XW, YC, -.6), (XW, YC, ZW)], wl(11.))
quad([(-XW, YC, ZW), (XW, YC, ZW), (XW, YC, -.6), (-XW, YC, -.6)], ceiling('#565c58', 5.)); quad([(-XW, 0, -.6), (XW, 0, -.6), (XW, 0, ZW), (-XW, 0, ZW)], floor('tile', '#45443d', '#282b2a', .3, .9, 2.))
# потолок: трубы, балки, лампа на проводах
mt = metal('#3a3f3c', .9, .5, seed=3.); bk = plain('#08090a', .5, 0, .2, .6)
for x, k in ((-1.28, .06), (-1.1, .035), (1.3, .05)): cyl((x, YC - .12, -.5), (x, YC - .12, ZW), k, mt); [torus((x, YC - .12, z), k * 1.25, k * .3, mt) for z in (.4, 1.3, 2.4)]
for z in (.9, 2.3): box(-XW, YC - .1, z, XW, YC, z + .12, mt, .01)
for i in range(16): x, z = r.uniform(-1.4, 1.4), r.uniform(.5, 3.); L = r.uniform(.2, .9); tube([(x, YC, z), (x + r.uniform(-.1, .1), YC - L * .5, z), (x + r.uniform(-.25, .25), YC - L, z + r.uniform(-.1, .1))], r.uniform(.006, .014), bk, 2)
layer('goo')
for i in range(150): a = r.random(); x, z = (r.choice((-1, 1)) * r.uniform(.95, 1.5), r.uniform(.5, 3.3)) if a < .7 else (r.uniform(-1.4, 1.4), r.uniform(2.6, 3.4)); strand(x, YC - .02, z, r.choice((.12, .25, .5, .9, 1.3)) * r.uniform(.6, 1.2), r.uniform(.005, .018))
for i in range(12): blob((r.choice((-1, 1)) * r.uniform(1., 1.5), YC - .02, r.uniform(.6, 3.2)), r.uniform(.08, .17), 9, i, (1.4, .35, 1.2))
# у самого объектива: осколки и лужа
gl = plain('#1a2a30', .03, 0, .05, .2, 1.)
for i in range(60): x, z = r.gauss(0, .28), r.uniform(.2, .8); k = r.uniform(.006, .034); a = r.random() * 6; mesh([V(x + cos(a + j * 2.1) * k * r.uniform(.5, 1.3), .004 + r.uniform(0, .018), z + sin(a + j * 2.1) * k * r.uniform(.5, 1.3)) for j in range(3)], [(0, 1, 2)], gl)
for x, z, k in ((-.2, .75, .2), (.32, 1.0, .26), (.0, .42, .12)): ball((x, 0, z), k, slime(), (1, .03, .7), 40)
# персонаж
hot = lambda R, G_, B: np.clip((np.minimum(R, G_) - .62) * 3.4, 0, 1)
CONF = {'L': ('L', 1.34, .46, 338, 291, hot, V(.03, .98, .66), 104, .3), 'K': ('K', 2.5, .5, 508, 290, lambda R, G_, B: np.clip((R - .5) * 2.4, 0, 1) * np.clip((R - 1.5 * B) * 2, 0, 1), V(0, .8, .74), 150, .2),
        'Z': ('Z', 1.12, .3, 238, 122, lambda R, G_, B: np.clip((np.minimum(R, B) - .72) * 5, 0, 1) + np.clip((R - .45) * 3, 0, 1) * np.clip((R - 1.7 * B) * 3, 0, 1), V(0, 1.0, .68), 74, .34)}[ID]
fig, amb, ey, G = figure(f'{HERE}/../rig/{CONF[0]}.png', f'{HERE}/../depth/{CONF[0]}.npy', *CONF[1:6]); k, _, _, CX, CY = G; HR, TA = CONF[7], CONF[8]
fig.shape_key_add(name='b'); K = fig.shape_key_add(name='tilt'); NX, NY = CX, CY + HR * .97  # голова клонится от шеи
for i, v in enumerate(fig.data.vertices):
    px, py = v.co.x / k + CX, CY - v.co.z / k; d = ((px - CX) ** 2 + (py - CY) ** 2) ** .5; w = 1 if d < HR else max(0, 1 - (d - HR) / (HR * .45)); w = w * w * (3 - 2 * w); dx, dy = px - NX, py - NY
    K.data[i].co = v.co + Vector((((dx * cos(TA * w) - dy * sin(TA * w)) - dx) * k, -.09 * w, -((dx * sin(TA * w) + dy * cos(TA * w)) - dy) * k))
P = CONF[6]; LEAN = {'L': .5, 'K': .42, 'Z': .5}[ID]; fig.rotation_mode = 'XYZ'
for m in D.materials:
    if m.name.startswith('fig'): b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .42; b.inputs['Specular IOR Level'].default_value = .4
# свет: холодный из-за спины, слабый тёплый от пола, нить накала горит сама
HX = V(P.x, P.z, P.y); light('AREA', (.5, 2.45, 3.2), '#9db9d8', 60, .7, to=(0, 1.2, .8), gloss=True); light('AREA', (-1.2, 2.3, 2.6), '#6f93b8', 26, .5, to=(.2, 1.7, 1.2), gloss=True)
light('AREA', (.95, 1.0, .35), '#a9c0d0', 5, .25, to=(P.x, P.z, P.y), gloss=True); light('AREA', (-.9, .3, .3), '#8aa0a8', 2.2, .3, to=(P.x, P.z, P.y), gloss=True); warm = light('POINT', (P.x, P.z - .12, P.y - .4), '#ff9a48' if ID != 'K' else '#ff4a20', 1., .05)
world('#18222a', .02); S = bpy.context.scene; c = D.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.lens = 21; o = D.objects.new('c', c); S.collection.objects.link(o); o.location = V(.02, .1, 0); LOOK = {'L': (0, .78, .74), 'K': (0, .6, .8), 'Z': (0, .8, .74)}[ID]
q = (V(*LOOK) - o.location).to_track_quat('-Z', 'Y'); from mathutils import Quaternion; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q @ Quaternion((0, 0, 1), {'L': -.09, 'K': .12, 'Z': .07}[ID]); S.camera = o
c.dof.use_dof = True; c.dof.focus_distance = (P - o.location).length; c.dof.aperture_fstop = 4.5; S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = PX, round(PX * 16 / 9), 100; S.cycles.transparent_max_bounces = 24
E1 = {'L': 5, 'K': 4, 'Z': 7}[ID]; STATE = {0: (.12, .24, E1, .4, 0), 1: (1, .42, E1 * 1.9, .9, .06), 2: (.12, .02, 0, 0, 0)}  # наклон головы, видимость, жар, тёплый свет, ближе
for n in map(int, sys.argv[2].split(',')):
    t, a, e, w, d = STATE[n]; K.value = t; amb.default_value = a; ey.default_value = e; warm.data.energy = w; fig.location = P + V(0, -d * .6, -d); fig.rotation_euler = (LEAN + d * .6, 0, 0)
    render(f'{HERE}/clip/dead_{ID}_{n}.png', SPP, None, None, .7, False); print('кадр', n, flush=True)
print('ГОТОВО', flush=True)
