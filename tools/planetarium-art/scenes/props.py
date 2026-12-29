# общее для сцен: доски, обломки, бумаги, свет, счёт кадров
import bpy, bmesh, os, time, math, random, sys
from kit import *; import kit, oldwood, fast
HERE = os.path.dirname(os.path.abspath(__file__))
def boards(x0, x1, z0, z1, seed=12):
    q = random.Random(seed); bd = [oldwood.make(c, d, i) for i, (c, d) in enumerate((('#5b4630', '#150d07'), ('#4a3826', '#120b06'), ('#665038', '#1a110a'), ('#4f3f30', '#140d08')))]; nl = metal('#3a3632', .9, .5); x = x0
    while x < x1:
        z = z0
        while z < z1: L = q.uniform(.7, 1.6); h = q.uniform(.008, .016); box(x + .002, -.02, z + .002, x + .122, h, min(z1, z + L) - .003, bd[q.randrange(4)], .003); [lathe([(0, .0012), (.0035, .001), (.004, 0)], nl, (x + a, h, z + .03), (0, 1, 0), 10) for a in (.03, .095)]; z += L
        x += .125
def chips(n, at, seed=5, size=.03):
    q = random.Random(seed); pls = [plain(c, .95, 0, .9, .75, 0., 60.) for c in ('#57544c', '#484b4c', '#3c3a35')]
    for i in range(n):
        x, z = at(q); k = .004 + size * q.random() ** 3; bm = bmesh.new(); [bm.verts.new((q.uniform(-1, 1) * k, q.uniform(-1, 1) * k * q.uniform(.5, 1), q.uniform(-.45, .45) * k)) for _ in range(9)]; bmesh.ops.convex_hull(bm, input=bm.verts); [bm.verts.remove(v) for v in list(bm.verts) if not v.link_faces]; me = D.meshes.new('chip'); bm.to_mesh(me); bm.free(); o = D.objects.new('chip', me); reg(o, pls[i % 3]); o.location = (x, z, .014 + k * .3); o.rotation_euler = (q.uniform(-.3, .3), q.uniform(-.3, .3), q.random() * 6)
def sheets(L):
    for x, z, a in L: c, s = cos(a), sin(a); quad([(x + u * c - v * s, .018 + h, z + u * s + v * c) for u, v, h in ((-.1, -.15, .0), (.1, -.15, .014), (.1, .15, .002), (-.1, .15, .024))], paper())
def Lt(kind, at, col, w, size, to=None, spot=None):  # at и to — в координатах Blender
    l = D.lights.new('l', kind); l.color = lin(col); l.energy = w; S0 = bpy.context.scene
    if kind == 'AREA': l.size = size
    else: l.shadow_soft_size = size
    if spot: l.spot_size = spot; l.spot_blend = .7
    o = D.objects.new('l', l); S0.collection.objects.link(o); o.location = at; o.visible_camera = False
    if to is not None: o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    return o
def key(o, f, *props): [o.keyframe_insert(p, frame=f) for p in props]
def bring(name, extra=()):  # модель со скелетом
    with D.libraries.load(f'{HERE}/models/{name}.blend') as (a, b): b.collections = [c for c in a.collections if c.startswith(name) and not c.endswith('_lights')]; b.objects = [o for o in a.objects if o.startswith(name) and ('glow' in o or 'light' in o)]
    S0 = bpy.context.scene; [S0.collection.children.link(c) for c in b.collections]; [S0.collection.objects.link(o) for o in b.objects if o.name not in S0.objects]; return D.objects[name + '_rig'], b.objects
def camera(lens, clip=.01):
    S0 = bpy.context.scene; cd = D.cameras.new('cam'); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; cd.lens = lens; cd.clip_start = clip; cam = D.objects.new('cam', cd); S0.collection.objects.link(cam); cam.rotation_mode = 'QUATERNION'; S0.camera = cam; return cam
def straight(skip=()):  # между кадрами ровно
    for A in D.actions:
        for cv in [c for l in A.layers for st in l.strips for bag in st.channelbags for c in bag.fcurves]:
            for kp in cv.keyframe_points: kp.interpolation = 'CONSTANT' if cv.data_path == 'hide_render' else 'LINEAR'
def shoot(FR, PX, SPP, tag, fps=24, exposure=.6, small=lambda f: False, shutter=.45, t0=0., pre=None):
    S0 = bpy.context.scene; straight(); fast.lighten(float(os.environ.get('DET', '4'))); fast.quality(S0, SPP); r = S0.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = PX, round(PX * 16 / 9 / 2) * 2, 100; r.film_transparent = False; S0.view_settings.exposure = exposure; r.fps = fps; r.use_motion_blur = os.environ.get('MB', '1') == '1'; r.motion_blur_shutter = shutter; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB'; r.use_border = False
    if os.environ.get('SAVE'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE'], compress=True)
    print(f'сцена за {time.time() - t0:.0f} с', flush=True); d = f'{HERE}/out/{tag}'; os.makedirs(d, exist_ok=True)
    for f in [i for q in FR.split(',') for i in (range(int(q.split('-')[0]), int(q.split('-')[1]) + 1) if '-' in q else [int(q)])]:
        p = f'{d}/{f:03d}.png'
        if os.environ.get('SKIP') == '1' and os.path.exists(p): continue
        r.resolution_percentage = 72 if PX > 500 and small(f) else 100; S0.frame_set(f); pre and pre(f); r.filepath = p; t = time.time(); bpy.ops.render.render(write_still=True); print(time.strftime('%X'), f'кадр {f}: {time.time() - t:.1f} с', flush=True)
    print('ГОТОВО', flush=True)
