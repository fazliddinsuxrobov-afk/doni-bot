# Концовка 2: зал, трое стоят спиной, загораются звёзды. python end2.py кадры ширина сэмплы   (24 к/с, 0-431)
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rooms; from rooms import *; import kit, figs; from figs import *
FR, PX, SPP = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); t0 = time.time(); N = 432; FPS = 24
_h = rooms.hall; rooms.hall = lambda *a, **k: _h(sky=False); s, _ = rooms.star_hall()
[setattr(o, 'hide_render', True) for n, L in Set.all.items() if n == 'shut' or (n and n.startswith('seat') and n.endswith('d')) for o in L]; print(f'зал {time.time() - t0:.0f} с', flush=True)
for o in list(D.objects):
    if o.type == 'LIGHT': D.objects.remove(o)
S = bpy.context.scene; DOME = [o for o in D.objects if o.type == 'MESH' and any(m and m.name.startswith('dome') for m in o.data.materials)]; print('купол:', len(DOME)); MATS.clear(); T.pos = T.obj; LX, KX, ZX = .36, 1.5, -.84
Lb, Lh, Lc, Ln = lunokhod((LX, 3.1)); Kb, Kc, Kn = comet((KX, 3.95)); Zb, Zh, Zc, Zn = eclipse((ZX, 2.55))
# ---------- звёзды ----------
H = 0
import inspect, re; H = eval(re.search(r'\bH ?= ?([\d.]+)', inspect.getsource(rooms.hall) if False else open(HERE + '/rooms.py').read()[open(HERE + '/rooms.py').read().index('def hall'):] ) .group(1)) if re.search(r'\bH ?= ?([\d.]+)', open(HERE + '/rooms.py').read()[open(HERE + '/rooms.py').read().index('def hall'):]) else kit.H if hasattr(kit, 'H') else 4.
print('купол', H); dome = lambda a, e, q=.975: (RW_ * q * cos(e) * cos(a), 2.95 + H * q * sin(e), CZ + RW_ * q * cos(e) * sin(a))
r = random.Random(61); layer('stars'); ST = []; gl = [glow(c, k) for c, k in (('#dce6ff', 34), ('#c4d6ff', 26), ('#fff0dc', 28))]
for i in range(190): a = r.uniform(.12, pi - .12); e = math.asin(r.uniform(.05, .97)); R = r.choice((.009, .01, .012, .015, .022)); o = ball((0, 0, 0), R, gl[i % 3], seg=10); o.location = V(*dome(a, e)); at = 24 * (1.0 + 7.4 * r.random() ** .75); [(setattr(o, 'scale', (v,) * 3), o.keyframe_insert('scale', frame=f)) for f, v in ((0, 0), (at, 0), (at + 7, 1.5), (at + 16, 1))]
lone = ball((0, 0, 0), .04, glow('#ffb765', 60), seg=16); lone.location = V(*dome(pi / 2 + .02, .62, .96)); LO = 8.6 * 24
for f in range(0, int(LO) + 30, 3): v = (1 + .1 * sin(f * .7)) if f < LO else (1.5 * (1 - (f - LO) / 5) if f < LO + 3 else (.45 if f < LO + 14 else 0.)); lone.scale = (max(0, v),) * 3; lone.keyframe_insert('scale', frame=f)
# ---------- свет ----------
def anim(o, fn, step=3):
    for f in range(0, N + step, step): o.data.energy = fn(f); o.data.keyframe_insert('energy', frame=f)
up = lambda f: sm(20, 200, f); out = lambda f: sm(LO, LO + 26, f)
top = light('AREA', (0, 5.9, 7.2), '#8fa8e0', 1, 3.4, to=(0, .4, 3.4), gloss=True); anim(top, lambda f: 14 + 230 * up(f) * (1 - .45 * out(f)))
rim = light('AREA', (-3.0, 3.6, 7.0), '#aec4f4', 1, .9, to=(0, 1.2, 3), gloss=True); anim(rim, lambda f: 10 + 80 * up(f) * (1 - .4 * out(f)))
rim2 = light('AREA', (3.6, 3.0, 6.4), '#8fa6e6', 1, .8, to=(.5, 1.0, 3.2), gloss=True); anim(rim2, lambda f: 6 + 52 * up(f) * (1 - .4 * out(f)))
back_ = light('AREA', (.4, 2.6, -.7), '#6a86c8', 1, 1.6, to=(0, .7, 3), gloss=True); anim(back_, lambda f: 9 + 30 * up(f) * (1 - .5 * out(f)))
warm = light('POINT', (LX, 1.34, 3.6), '#ff9a48', 1, .06); anim(warm, lambda f: (9 + 1.6 * sin(f * .9) * sin(f * .37)) * (1 - out(f)))   # нить накала светит вперёд, на проектор
red = light('POINT', (KX - .1, .7, 4.75), '#ff3414', 1, .1); anim(red, lambda f: (22 + 3 * sin(f * .5)) * (1 - .55 * out(f)))
lamp = light('POINT', dome(pi / 2 + .02, .62, .93), '#ffb765', 1, .05); anim(lamp, lambda f: 24 * (1 - sm(LO, LO + 4, f)))
world('#22345a', .035)
col = D.collections.new('nodome'); [col.objects.link(o) for o in D.objects if o.type in ('MESH', 'CURVE') and o not in DOME]
for L in (top, rim, rim2, back_): L.light_linking.receiver_collection = col   # на сам купол светят только звёзды
low = light('POINT', (0, 3.2, 5.6), '#5f7cc4', 1, .8, gloss=False); anim(low, lambda f: 5 + 42 * up(f) * (1 - .55 * out(f)))
# ---------- движение ----------
RX, RY, RZ = (lambda a: Matrix.Rotation(a, 4, 'X')), (lambda a: Matrix.Rotation(a, 4, 'Y')), (lambda a: Matrix.Rotation(a, 4, 'Z'))
fl = lambda x, z: Vector(V(x, 0, z)); KU, KT = bend(Zh, 'up', Zn, RX(-.17), Zn.z - .3, Zn.z + .02), bend(Zh, 'turn', Zn, RY(-.4) @ RZ(.6), Zn.z - .45, Zn.z + .04)
for f in range(0, N + 4, 4):
    t = f / 24; g = sm(1, 6, t); w = sm(10.4, 13.2, t)
    M = about(fl(LX, 3.1), RY(.012 * sin(t * .9)) @ RX(.01 * sin(t * .63))); key(Lb, f, M); key(Lc, f, M); key(Lh, f, M @ about(Ln, RX(-.26 * g + .02 * sin(t * 1.1)) @ RY(.05 * sin(t * .5) + .12 * w)))
    q = 1 + .012 * sin(t * 1.5); M = about(fl(KX, 3.95), Matrix.Diagonal((q, 1, 1.0 + .02 * sin(t * 1.5), 1)) @ RY(.012 * sin(t * .7))); key(Kb, f, M); key(Kc, f, M)
    M = about(fl(ZX, 2.55), RY(.014 * sin(t * .55 + 1)) @ RX(.008 * sin(t * .8))); key(Zb, f, M); key(Zc, f, M); key(Zh, f, M); KU.value, KT.value = g, w + .06 * sin(t * .4); [k.keyframe_insert('value', frame=f) for k in (KU, KT)]
cd = D.cameras.new('c'); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; cd.lens = 23; cam = D.objects.new('cm', cd); S.collection.objects.link(cam); cam.rotation_mode = 'QUATERNION'; S.camera = cam; cd.dof.use_dof = True; cd.dof.aperture_fstop = 4; cd.dof.focus_distance = 3.6
for f in range(0, N + 4, 4): t = f / N; e = sm(0, 1, t); p = V(.02 + .05 * sin(f * .011), lerp(1.36, 1.5, e) + .006 * sin(f * .05), lerp(-.86, -.2, e)); to = V(lerp(.1, -.05, e), lerp(2.55, 2.3, e), 4.6); key(cam, f, Matrix.Translation(p) @ (to - p).to_track_quat('-Z', 'Y').to_matrix().to_4x4())
linear()
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = PX, round(PX * 16 / 9), 100; S.render.film_transparent = False; c = S.cycles; c.samples = SPP; c.adaptive_threshold = .05; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 2; c.use_auto_tile = False; c.denoising_use_gpu = True; S.view_settings.exposure = 1.4; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGB'; print(f'сцена за {time.time() - t0:.0f} с', flush=True)
fr = [i for q in FR.split(',') for i in (range(int(q.split('-')[0]), int(q.split('-')[1]) + 1, int(os.environ.get('EVERY', 4))) if '-' in q else [int(q)])]; tag = os.environ.get('TAG', 'end2'); O = f'{HERE}/../bl/clip/{tag}'; os.makedirs(O, exist_ok=True)
for f in fr:
    p = f'{O}/{f:04d}.png'
    if os.path.exists(p) and os.environ.get('SKIP') == '1': continue
    S.frame_set(f); S.render.filepath = p; t = time.time(); bpy.ops.render.render(write_still=True); print(f'кадр {f}: {time.time() - t:.1f} с', flush=True)
print('ГОТОВО', flush=True)
