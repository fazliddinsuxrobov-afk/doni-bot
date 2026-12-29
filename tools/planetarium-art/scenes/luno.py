# Скример Лунохода: настоящая модель со скелетом в комнате-пульте. python luno.py кадры ширина сэмплы
import sys, os, time, math, random; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, HERE + '/../render')
import bpy, booth, kit; from kit import *; from mathutils import Quaternion; from rig import *
AV = sys.argv[sys.argv.index('--') + 1:]; FR, PX, SPP = AV[0], int(AV[1]), int(AV[2]); t0 = time.time(); FPS = 24; N = 113; HIT, FLY, LAND, END = 23, 30, 54, 141; T30 = 30 / FPS  # ключи заданы в тридцатых долях секунды
X0, Z0, YAW, Y0 = .2, -.5, math.radians(30), 1.42  # где стоит игрок и куда смотрит
def W(d, s, h): return Vector((X0 + sin(YAW) * d + cos(YAW) * s, Z0 + cos(YAW) * d - sin(YAW) * s, h))  # вперёд, вправо, вверх -> мир
# ---------- комната ----------
ROOM = HERE + '/room.blend'
if not os.path.exists(ROOM):
    booth.build(False); S0 = bpy.context.scene
    for n in ('slabL', 'slabR'): [setattr(o, 'hide_render', True) for o in Set.all.get(n, [])]
    for o in [o for n in ('desk', 'handset', 'reel') for o in Set.all.get(n, [])]: o.location.x -= 1.75
    [D.objects.remove(o) for o in list(S0.objects) if o.type == 'LIGHT' or o.type == 'CAMERA']
    layer('junk'); r = random.Random(4); gl = plain('#1a2a30', .03, 0, .05, .2, 1.); T.pos = T.obj
    for i in range(60): p = W(.3 + abs(r.gauss(0, .45)), r.gauss(0, .35), 0); k = r.uniform(.004, .016); a = r.random() * 6; mesh([V(p.x + cos(a + j * 2.1) * k * r.uniform(.5, 1.3), .015 + r.uniform(0, .01), p.y + sin(a + j * 2.1) * k * r.uniform(.5, 1.3)) for j in range(3)], [(0, 1, 2)], gl)
    # старые доски: каждая своя, со щелями и чуть разной высоты
    q = random.Random(12); import oldwood; bd = [oldwood.make(c, d_, i) for i, (c, d_) in enumerate((('#5b4630', '#150d07'), ('#4a3826', '#120b06'), ('#665038', '#1a110a'), ('#4f3f30', '#140d08')))]
    for i in range(30):
        x = -1.55 + i * .125; z = -1.15
        while z < 3.1: L = q.uniform(.7, 1.6); h = q.uniform(.008, .016); box(x + .002, -.02, z + .002, x + .122, h, min(3.15, z + L) - .003, bd[q.randrange(4)], .003); [lathe([(0, .0012), (.0035, .001), (.004, 0)], metal('#3a3632', .9, .5), (x + a, h, z + .03), (0, 1, 0), 10) for a in (.03, .095)]; z += L
    # куски штукатурки: рубленые, с острыми краями, и пыль
    import bmesh; pls = [plain(c, .95, 0, .9, .75, 0., 60.) for c in ('#57544c', '#484b4c', '#3c3a35')]
    for i in range(420):
        p = W(.3 + abs(q.gauss(0, .9)), q.gauss(0, .6), 0); k = .004 + .03 * q.random() ** 3; bm = bmesh.new(); [bm.verts.new((q.uniform(-1, 1) * k, q.uniform(-1, 1) * k * q.uniform(.5, 1), q.uniform(-.45, .45) * k)) for _ in range(9)]; ch = bmesh.ops.convex_hull(bm, input=bm.verts); [bm.verts.remove(v) for v in list(bm.verts) if not v.link_faces]; me = D.meshes.new('chip'); bm.to_mesh(me); bm.free(); o = D.objects.new('chip', me); reg(o, pls[i % 3]); o.location = (p.x, p.y, .014 + k * .3); o.rotation_euler = (q.uniform(-.3, .3), q.uniform(-.3, .3), q.random() * 6)
    for d, s_, a, b in ((.55, -.3, .16, .1), (.95, .34, .26, .16), (1.5, -.2, .22, .2), (.42, .28, .08, .06)): p = W(d, s_, 0); ball((p.x, .012, p.y), a, slime(), (1, .03, b / a), 40)
    for d, s_, a in ((.8, -.42, .5), (.62, .4, 1.9), (1.35, .3, 2.6), (1.1, -.1, .9)): p = W(d, s_, 0); c_, q_ = cos(a), sin(a); quad([(p.x + u * c_ - v * q_, .018 + h, p.y + u * q_ + v * c_) for u, v, h in ((-.1, -.15, .0), (.1, -.15, .014), (.1, .15, .002), (-.1, .15, .024))], paper())
    layer(None); bpy.ops.wm.save_as_mainfile(filepath=ROOM)
kit.reset(); bpy.ops.wm.open_mainfile(filepath=ROOM, load_ui=False); S0 = bpy.context.scene; print(f'комната {time.time() - t0:.0f} с', flush=True)
# ---------- персонаж ----------
with D.libraries.load(HERE + '/models/Lunokhod.blend') as (a, b): b.collections = ['Lunokhod', 'Lunokhod_goo', 'Lunokhod_rig']; b.objects = ['Lunokhod_lamp_glow']
for c in b.collections: S0.collection.children.link(c)
R = D.objects['Lunokhod_rig']; lamp = b.objects[0]
if lamp.name not in S0.objects: S0.collection.objects.link(lamp)
g = Rig(R)
# ключи движения: кадр, значение, степень разгона
DIST = [(0, 1.42), (9, 1.36), (17, 1.34), (HIT, .9, 2), (FLY, .88), (36, 1.0), (LAND, 2.25), (66, 2.15), (86, 1.72), (106, 1.26), (124, .97), (131, .9), (END, .9)]; SIDE = [(0, 0), (FLY + 2, 0), (LAND - 6, .47), (END, .47)]
WAIST = [(0, 6), (9, 0), (17, -12), (HIT, 17, 2.4), (34, 22), (LAND, 6), (78, 14), (104, 30), (END, 34)]
CHEST = [(0, 10), (9, 2), (17, -12), (HIT, 21, 2.4), (34, 24), (LAND, 8), (78, 14), (104, 28), (END, 32)]
TWIST = [(0, 4), (9, 0), (17, -34), (HIT, 30, 2.2), (34, 36), (LAND, 0), (END, -6)]
NECK = [(0, -8), (16, 14), (HIT, -14), (LAND, 6), (78, 0), (104, -34), (END, -40)]
TILT = [(0, 16), (8, 12), (16, 20), (HIT, -10), (LAND, 14), (76, 22), (104, -16), (END, -24)]
WR = {'L': [(0, (1.25, .5, .8)), (12, (.98, .52, 1.12)), (HIT, (.95, .55, 1.0)), (LAND, (2.0, 1.05, .75)), (80, (1.7, 1.02, .62)), (104, (1.0, .9, .3)), (END, (.8, .85, .22))],
      'R': [(0, (1.15, -.5, .95)), (8, (1.25, -.52, 1.2)), (18, (1.42, -.5, 1.38)), (HIT, (.182, -.042, 1.4), 2.6), (FLY, (.168, -.04, 1.405)), (37, (.5, .25, 1.0)), (LAND, (1.95, -.1, .7)), (80, (1.6, -.12, .6)), (104, (.95, -.1, .5)), (END, (.7, -.1, .45))]}
HD = {'L': [(0, (0, -.4, -.9)), (12, (.1, -.75, .5)), (HIT, (0, -.5, .5)), (LAND, (0, -.4, -.9)), (END, (.1, -.9, -.4))],
      'R': [(0, (.1, -.6, .5)), (18, (0, -.92, .3)), (HIT, (0, -1, 0), 2.6), (FLY, (.03, -1, 0)), (36, (.2, -1, -.2)), (LAND, (0, -.4, -.9)), (END, (0, -.6, -.8))]}
FIST = [(0, .3), (3, .35), (13, 1.), (34, 1.), (LAND, .6), (END, .7)]
CLAW = [(0, .25), (12, .5), (16, .05), (HIT, .5), (LAND, .5), (90, .3), (END, .7)]; ROLL = 0.; pd = None; ON = [(0, .15), (3, 1.), (6, .45), (9, 1.), (HIT, 1.25), (30, .8), (LAND, .75), (96, .9), (112, 1.5), (126, 1.5), (131, 0), (END, 0)]
def key(o, f, *props):
    for p in props: o.keyframe_insert(p, frame=f)
for F_ in range(N):
    f = F_ * T30; d = tr(DIST, f); g.place(Matrix.Translation(W(d, tr(SIDE, f), 0)) @ Matrix.Rotation(-YAW, 4, 'Z')); g.reset(); tw = tr(TWIST, f); nz = lambda k, s: sin(f * k + s)
    g.turn('waist', (0, 0, 1), tw * .5); g.turn('waist', (1, 0, 0), tr(WAIST, f)); g.turn('chest', (0, 0, 1), tw * .5); g.turn('chest', (1, 0, 0), tr(CHEST, f) + 1.2 * nz(.7, 0)); g.turn('chest', (0, 1, 0), 2 * nz(.23, 1)); g.turn('neck', (1, 0, 0), tr(NECK, f))
    cy = Y0 if f < HIT else (Y0 + (.1 - Y0) * sm(HIT, LAND, f)); g.face('helmet', (0, -1, 0), g.inv(W(0, 0, cy)), tr(TILT, f) + (2.5 * nz(1.9, 0) if f < 14 else nz(.4, 2)))
    c = tr(CLAW, f)
    hd = Vector(tr(HD['L'], f)).normalized(); g.ik('upper_arm.L', 'forearm.L', g.inv(W(*tr(WR['L'], f))), Vector((.75, .3, -.6))); g.aim('hand.L', hd); fan(g, 'L', hd, c, 1.1 - .5 * c)
    # правая сжата в кулак: костяшки в ряд, ладонь вниз; у стекла её середина ровно против объектива
    HR = ['upper_arm.R', 'forearm.R', 'hand.R'] + [f'{n}_{k}.R' for n in ('index', 'middle', 'ring', 'pinky', 'thumb') for k in (1, 2, 3) if f'{n}_{k}.R' in g.par]; tg = g.inv(W(*tr(WR['R'], f))); hd = Vector(tr(HD['R'], f)).normalized(); near = sm(17, HIT, f) * (1 - sm(FLY, FLY + 5, f)); fk = tr(FIST, f)
    t0_ = tg
    for it in range(5 if near > 0 else 1):
        if it == 4: tg = t0_.lerp(tg, near)  # точное место нашли, теперь плавно к нему
        for n in HR: g.basis[n] = Matrix()
        g.c = {}; g.ik('upper_arm.R', 'forearm.R', tg, Vector((-.75, .3, -.6))); g.aim('hand.R', hd); z = g.M('middle_1.R').to_3x3().col[2]; z = (z - hd * z.dot(hd)).normalized(); dn = Vector((0, 0, -1)); dn = (dn - hd * dn.dot(hd)).normalized()
        g.spin('hand.R', Quaternion(hd, math.atan2(hd.dot(z.cross(dn)), z.dot(dn)) * sm(8, 18, f) * (1 - sm(FLY, 40, f))))
        for n in ('index', 'middle', 'ring', 'pinky'): [g.local(f'{n}_{k}.R', q * fk) for k, q in ((1, 75), (2, 88), (3, 60))]
        [g.local(f'thumb_{k}.R', q * fk) for k, q in ((1, 35), (2, 45))]
        if near > 0 and it < 4: mid = sum((g.head(n) for n in ('index_1.R', 'pinky_1.R', 'index_2.R', 'pinky_2.R')), Vector()) / 4; tg = tg + (g.inv(W(.094, 0, Y0)) - mid)
    if pd is not None: ROLL += (pd - d) / .25  # колёса крутятся ровно на пройденный путь
    pd = d; [g.turn(f'wheel_{n}.{s}', (1, 0, 0), math.degrees(ROLL) % 360) for n in (1, 2, 3) for s in 'LR']
    for i, n in enumerate(('rag_front_1.L', 'rag_front_1.R', 'rag_back_1.L', 'rag_back_1.R')): g.turn(n, (1, 0, 0), 6 * nz(.5, i) - .4 * tr(CHEST, f))
    if os.environ.get('DBG') and 14 <= F_ <= 26: C_ = W(0, 0, Y0); fw_ = (W(1, 0, 0) - W(0, 0, 0)).normalized(); rt_ = (W(0, 1, 0) - W(0, 0, 0)).normalized(); P_ = lambda n, t=0: (lambda v: '%.2f/%.2f/%.2f' % (v.dot(fw_), v.dot(rt_), v.z))(g.W @ (g.tail(n) if t else g.head(n)) - C_); print(F_, 'плечо', P_('upper_arm.R'), 'запястье', P_('hand.R'), 'кулак', ' '.join(P_(n) for n in ('index_1.R', 'pinky_1.R', 'index_2.R', 'pinky_2.R')), 'шлем', P_('helmet', 1), 'дотянулся', round((g.head('hand.R') - tg).length, 3))
    g.key(F_, lamp=tr(ON, f) * 1.3)
os.environ.get('DBG') and sys.exit()
g.bake(); print(f'позы {time.time() - t0:.0f} с', flush=True)
def key(o, f, *props): [o.keyframe_insert(p, frame=f) for p in props]
# ---------- камера: удар, падение, лежим на полу ----------
cd = D.cameras.new('cam'); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; cd.lens = 22; cd.clip_start = .01; cam = D.objects.new('cam', cd); S0.collection.objects.link(cam); cam.rotation_mode = 'QUATERNION'; S0.camera = cam; pq = None
CH = [(0, Y0), (FLY, Y0), (35, Y0 + .1), (LAND, .1, 2.1)]; CB = [(0, 0), (HIT, 0), (25, -.012), (FLY, 0), (35, -.3), (LAND, -.1)]; CS = [(FLY, 0), (37, -.2), (LAND, -.06)]
CP = [(0, 0), (15, 1), (FLY, 0), (34, 40), (41, -35), (48, 28), (LAND, 9), (80, 11), (108, 15), (END, 15)]; CR = [(0, 0), (FLY, 0), (35, -70), (45, -250), (LAND, -391, 1), (END, -388)]; CY = [(FLY, 0), (35, -40), (46, -210), (LAND, -360, 1), (END, -362)]  # кулак упёрся в стекло, потом сорвало: оборот вокруг себя и через бок
for F_ in range(N):
    f = F_ * T30; t = f - LAND; b = 0 if t < 0 else .06 * math.exp(-t * .23) * abs(sin(t * .45)); j = 0 if t < 0 else math.exp(-t * .25) * sin(t * 1.4); a = 1 if f < HIT else 0; hs = math.exp(-(f - HIT) * .5) if HIT <= f < FLY else 0
    cam.location = W(tr(CB, f), tr(CS, f) + .006 * a * sin(f * .5), tr(CH, f) + b + .004 * a * sin(f * .9)); fw = (W(1, 0, 0) - W(0, 0, 0)).normalized(); q = fw.to_track_quat('-Z', 'Y') @ Quaternion((0, 1, 0), math.radians(tr(CY, f))) @ Quaternion((1, 0, 0), math.radians(tr(CP, f) + j * 3 + 2.6 * hs * sin((f - HIT) * 2.4))) @ Quaternion((0, 0, 1), math.radians(tr(CR, f) + j * 4 + 3 * hs * sin((f - HIT) * 1.9 + 1)))
    if pq and pq.dot(q) < 0: q.negate()
    pq = q.copy(); cam.rotation_quaternion = q; key(cam, F_, 'location', 'rotation_quaternion')
# ---------- свет ----------
def Lt(kind, at, col, w, size, to=None, spot=None):
    l = D.lights.new('l', kind); l.color = lin(col); l.energy = w
    if kind == 'AREA': l.size = size
    else: l.shadow_soft_size = size
    if spot: l.spot_size = spot; l.spot_blend = .7
    o = D.objects.new('l', l); S0.collection.objects.link(o); o.location = at; o.visible_camera = False
    if to is not None: o.rotation_euler = (to - at).to_track_quat('-Z', 'Y').to_euler()
    return o
G = lambda x, y, z: Vector((x, z, y))
hitk = Lt('AREA', W(.1, -.55, 1.95), '#ffd2a0', 0, .3, W(.4, .1, 1.4)); door = Lt('AREA', G(3.7, 2.0, 2.7), '#a9c8ff', 420, .7, G(1.2, .4, 1.6)); back = Lt('AREA', W(2.9, -1.5, 2.6), '#7fa6ee', 130, .8, W(1.3, 0, 1.0)); fill = Lt('AREA', W(-.3, .7, 2.3), '#9fb0cc', 16, .7, W(1.5, 0, .8)); red = Lt('POINT', G(1.9, 1.45, 2.95), '#ff3a1c', 5, .04)
lowk = Lt('AREA', W(.3, 1.3, .5), '#c8b9a2', 0, .5, W(1.3, 0, .3)); beam = Lt('SPOT', Vector((0, 0, 0)), '#ffb066', 0, .06, None, math.radians(95)); beam.parent = R; beam.parent_type = 'BONE'; beam.parent_bone = 'helmet'
rest = R.data.bones['helmet'].matrix_local; tail = rest @ Matrix.Translation((0, R.data.bones['helmet'].length, 0)); beam.matrix_parent_inverse.identity(); want = Matrix.Translation(Vector((-.01, -.3, 1.41))) @ Vector((0, -1, -.12)).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); beam.matrix_basis = tail.inverted() @ want
for F_ in range(N):
    f = F_ * T30; k = tr(ON, f); out = 1 - sm(127, 132, f); beam.data.energy = 26 * k * (1 - .55 * sm(92, 110, f)); key(beam.data, F_, 'energy')
    hitk.data.energy = 9 * sm(12, 20, f) * (1 - sm(FLY, FLY + 5, f)); key(hitk.data, F_, 'energy')
    for o, e in ((door, 420), (back, 130), (red, 5)): o.data.energy = e * out; key(o.data, F_, 'energy')
    fill.data.energy = (16 * (1 - sm(HIT, LAND, f)) + 5 * sm(HIT, LAND, f)) * out; key(fill.data, F_, 'energy'); lowk.data.energy = 42 * sm(HIT + 8, LAND, f) * out; key(lowk.data, F_, 'energy')
for A in D.actions:
    for cv in [c for l in A.layers for st in l.strips for bag in st.channelbags for c in bag.fcurves]:
        for kp in cv.keyframe_points: kp.interpolation = 'LINEAR'
# ---------- счёт ----------
world('#1a2540', .015); import fast; print('срезано', fast.lighten(float(os.environ.get('DET', '4')))); fast.quality(S0, SPP); S0.render.resolution_x, S0.render.resolution_y, S0.render.resolution_percentage = PX, round(PX * 16 / 9), 100; S0.render.film_transparent = False; S0.view_settings.exposure = .6; S0.render.fps = FPS; S0.frame_end = N - 1
S0.render.use_motion_blur = os.environ.get('MB', '1') == '1'; S0.render.motion_blur_shutter = .45; S0.render.image_settings.file_format = 'PNG'; S0.render.image_settings.color_mode = 'RGB'; print(f'движение и свет готовы',end=' '); print(f'сцена за {time.time() - t0:.0f} с', flush=True)
if os.environ.get('SAVE'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE'], compress=True)
tag = os.environ.get('TAG', 'draft'); os.makedirs(f'{HERE}/out/{tag}', exist_ok=True)
SKIP = os.environ.get('SKIP') == '1'
for f in [i for q in FR.split(',') for i in (range(int(q.split('-')[0]), int(q.split('-')[1]) + 1) if '-' in q else [int(q)])]:
    if SKIP and os.path.exists(f'{HERE}/out/{tag}/{f:03d}.png'): continue
    S0.render.resolution_percentage = 72 if PX > 500 and FLY < f * T30 < LAND - 4 else 100; S0.render.motion_blur_shutter = 1. if FLY <= f * T30 < LAND else .4; S0.frame_set(f); S0.render.filepath = f'{HERE}/out/{tag}/{f:03d}.png'; t = time.time(); bpy.ops.render.render(write_still=True); print(time.strftime('%X'), f'кадр {f}: {time.time() - t:.1f} с', flush=True)
