# Ролики скримеров: один непрерывный кадр. python clip.py comet|eclipse кадры ширина сэмплы   (кадры: 0-149 или 5,24,60)
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, booth, blows, numpy as np
from kit import *
from mathutils import Quaternion, Euler
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); WHO, FR, PX, SPP = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
X, Z, YAW = 1.0, 1.22, 30 * pi / 180; F = lambda d, s: (X + sin(YAW) * d + cos(YAW) * s, Z + cos(YAW) * d - sin(YAW) * s)
def W(d, s, y): x, z = F(d, s); return V(x, y, z)       # вперёд от камеры, вбок, вверх
BASE = Matrix.Rotation(-YAW, 4, 'Z'); HIT, LAND, CUT = 24, 54, 128; Y0 = 1.4
sm = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, (t - a) / (b - a)))); lerp = lambda a, b, t: a + (b - a) * t
rnd = random.Random(7); COMET = WHO == 'comet'
def clump(name, origin=(0, 0, 0)):  # весь слой в один предмет: быстрее считать и легко двигать
    dg = bpy.context.evaluated_depsgraph_get(); vs, loops, sizes, mats, mi, sh, n = [], [], [], [], [], [], 0
    for o in Set.all[name]:
        e = o.evaluated_get(dg); me = e.to_mesh(); k = len(me.vertices)
        if not k: continue
        co = np.empty(k * 3, np.float32); me.vertices.foreach_get('co', co); M = np.array(o.matrix_world); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); ls = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', ls); pm = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', pm); s = np.empty(len(me.polygons), bool); me.polygons.foreach_get('use_smooth', s)
        ms = [x.material for x in o.material_slots] or [None]; idx = []
        for m in ms:
            if m not in mats: mats.append(m)
            idx.append(mats.index(m))
        vs.append(co); loops.append(li + n); sizes.append(ls); mi.append(np.array(idx)[np.clip(pm, 0, len(idx) - 1)]); sh.append(s); n += k; e.to_mesh_clear()
    vs, loops, sizes, mi, sh = map(np.concatenate, (vs, loops, sizes, mi, sh)); me = D.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', vs.ravel()); me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', loops); me.polygons.add(len(sizes)); me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(sizes)[:-1]])); me.polygons.foreach_set('loop_total', sizes); [me.materials.append(m) for m in mats]; me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', sh); me.update(calc_edges=True)
    for o in Set.all[name]: D.objects.remove(o)
    o = D.objects.new(name, me); bpy.context.scene.collection.objects.link(o); Set.all[name] = [o]; o.rotation_mode = 'QUATERNION'; print(name, n, 'вершин', flush=True); return o
def key(o, f, M, sc=None):
    M = M if sc is None else M @ Matrix.Scale(sc, 4); l, q, s = M.decompose(); 
    if getattr(o, '_q', None): pass
    p = PREV.get(o.name); q = -q if p and p.dot(q) < 0 else q; PREV[o.name] = q.copy(); o.location, o.rotation_quaternion, o.scale = l, q, s; [o.keyframe_insert(c, frame=f) for c in ('location', 'rotation_quaternion', 'scale')]
PREV = {}
def gaussian_filter(a, sg):  # размытие по строкам и столбцам
    r = int(sg * 3 + .5); k = np.exp(-.5 * (np.arange(-r, r + 1) / sg) ** 2); k /= k.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), ax, a)
    return a
def anim(owner, prop, fn, step=1):
    for f in range(0, 150, step): setattr(owner, prop, fn(f)); owner.keyframe_insert(prop, frame=f)
def figure(img, dep, width, relief, cx, cy, eyes):  # рисунок персонажа как рельеф: настоящая глубина, светится то, что горит
    im = Image.open(img).convert('RGBA'); w, h = im.size; a = np.asarray(im, np.float32) / 255; d = np.load(dep); nx = 220; ny = int(nx * h / w); k = width / w; vs, uv = [], []
    d = gaussian_filter(np.asarray(d, np.float32), 2.2)
    for j in range(ny + 1):
        for i in range(nx + 1): u, v = i / nx, j / ny; z = d[min(h - 1, int(v * h)), min(w - 1, int(u * w))]; vs.append(V((u * w - cx) * k, (cy - v * h) * k, -(z - .5) * relief)); uv.append((u, 1 - v))
    fs = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx) if a[int(j / ny * h):int((j + 1) / ny * h) + 1, int(i / nx * w):int((i + 1) / nx * w) + 1, 3].max() > .03]
    R, G, B = a[..., 0], a[..., 1], a[..., 2]; g = eyes(R, G, B) * a[..., 3]; g = gaussian_filter(g, 1.0); mk = f'{HERE}/clip/{WHO}_eyes.png'; Image.fromarray((np.clip(g, 0, 1) * 255).astype(np.uint8)).save(mk)
    m = D.materials.new('fig'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = lambda k: t.nodes.new(k); ti, te = N('ShaderNodeTexImage'), N('ShaderNodeTexImage'); ti.image = D.images.load(img); te.image = D.images.load(mk); te.image.colorspace_settings.name = 'Non-Color'; lk = t.links.new
    val, ey = N('ShaderNodeValue'), N('ShaderNodeValue'); mul = N('ShaderNodeMath'); mul.operation = 'MULTIPLY'; add = N('ShaderNodeMath'); add.operation = 'ADD'; lk(te.outputs[0], mul.inputs[0]); lk(ey.outputs[0], mul.inputs[1]); lk(mul.outputs[0], add.inputs[0]); lk(val.outputs[0], add.inputs[1]); lk(ti.outputs[0], b.inputs['Base Color']); lk(ti.outputs[0], b.inputs['Emission Color']); lk(add.outputs[0], b.inputs['Emission Strength']); lk(ti.outputs[1], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .32; b.inputs['Specular IOR Level'].default_value = .5
    me = D.meshes.new('fig'); me.from_pydata([tuple(v) for v in vs], [], fs); l = me.uv_layers.new(); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); l.data.foreach_set('uv', np.array(uv, np.float32)[vi].ravel()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(m); o = D.objects.new('fig', me); bpy.context.scene.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; return o, val.outputs[0], ey.outputs[0], (k, h, w, cx, cy)
# ---------- комната ----------
t0 = time.time(); booth.build(False); layer('junk'); r = random.Random(4)
for n in ('slabL', 'slabR'): [setattr(o, 'hide_render', True) for o in Set.all.get(n, [])]
for o in Set.all['desk']: o.location.x -= 1.12
blows.ruin(-2.1, 2.1, .9, 3.0, 3., 19, spots=3, wires=2, slabs=0); gl = plain('#1a2a30', .03, 0, .05, .2, 1.)
for i in range(46): x, z = F(.42 + abs(r.gauss(0, .4)), r.gauss(0, .3)); k = r.uniform(.006, .03); a = r.random() * 6; mesh([V(x + cos(a + j * 2.1) * k * r.uniform(.5, 1.3), .005 + r.uniform(0, .014), z + sin(a + j * 2.1) * k * r.uniform(.5, 1.3)) for j in range(3)], [(0, 1, 2)], gl)
for d, s, a in ((1.0, .42, .5), (.7, -.4, 1.9), (1.5, -.32, 2.6)): x, z = F(d, s); c, q = cos(a), sin(a); quad([(x + u * c - v * q, .006 + h, z + u * q + v * c) for u, v, h in ((-.1, -.15, .0), (.1, -.15, .012), (.1, .15, .002), (-.1, .15, .02))], paper())
for d, s, a, b in ((.6, -.12, .13, .09), (.95, .3, .22, .14), (1.4, -.1, .2, .15)): x, z = F(d, s); ball((x, 0, z), a, slime(), (1, .035, b / a), 40)
roomL = [light('AREA', (3.6, 1.9, 2.6), '#a9c4ee', 300, .5, to=(1.2, 0, 2.15), gloss=True), light('AREA', (3.7, 1.0, 3.2), '#8fb0e6', 24, .5, to=(2.3, .5, 2.4)), light('AREA', (.6, 2.7, .6), '#42649c', 34, .6, to=(1.4, 0, 2.)), light('POINT', (1.8, 1.3, 2.86), '#ff4326', 1.3, .03)]
# ---------- чем бьёт, на чём стоит: материалы привязаны к предмету, а не к комнате ----------
MATS.clear(); T.pos = T.obj; real, blows.render, blows.eye, blows.night = blows.render, lambda *a, **k: None, lambda *a, **k: None, lambda *a, **k: None; keepL, blows.light, blows.world = blows.light, lambda *a, **k: None, lambda *a, **k: None; rs, blows.kit.reset = kit.reset, lambda: None
def tatter(Q, R, m, seg=22, sub=8, flat=1., cap=True, _l=blows.loft):
    if not m.name.startswith('rag'): return _l(Q, R, m, seg, sub, flat, cap)
    q = random.Random(len(D.meshes) * 7 + 1); P = blows.curve([Vector(p) for p in Q], 9); n = len(P); NX = 14; vs, fs = [], []; f1, f2, f3 = q.uniform(0, 6), q.uniform(5, 9), q.uniform(0, 6); W0 = R[0] * 1.5; tip = [q.uniform(0, .16) for _ in range(NX + 1)]
    for j, p in enumerate(P):
        v = j / (n - 1); t = (Vector(P[min(n - 1, j + 1)]) - Vector(P[max(0, j - 1)])).normalized(); a = t.cross(Vector((0, 0, 1))).normalized(); b = t.cross(a).normalized()
        for i in range(NX + 1): u = i / NX * 2 - 1; w = W0 * (1 - .35 * v) * (1 + .22 * sin(v * 23 + f1) * (abs(u) > .8)); z = .012 * sin(u * f2 + f1 + v * 3) + .009 * sin(u * 13 + f3 - v * 5) + .006 * sin(v * 31 + u * 4); e = Vector(p) + a * (u * w) + b * z * (.6 + v) + t * (-tip[i] * v ** 4 * 1.4); vs.append(V(*e))
    for j in range(n - 1):
        for i in range(NX):
            if j > n * .35 and q.random() < .035 + .1 * (j / n) ** 3: continue
            fs.append((j * (NX + 1) + i, j * (NX + 1) + i + 1, (j + 1) * (NX + 1) + i + 1, (j + 1) * (NX + 1) + i))
    return mesh(vs, fs, m, smooth=True)
blows.loft = tatter; Set.all.pop('u', None); (blows.claw if COMET else blows.palm)(900, 8); limb = clump('u'); feet = []
for n in (blows.paws if COMET else blows.bare)(): feet.append(clump(n))
S0 = bpy.context.scene
for m in D.materials:  # подол: почти чёрная мокрая ткань, а не картон
    if m.name.startswith('rag'): b = m.node_tree.nodes['Principled BSDF']; [m.node_tree.links.remove(l) for l in list(b.inputs['Base Color'].links)]; b.inputs['Base Color'].default_value = (.0035, .0035, .0045, 1); b.inputs['Coat Weight'].default_value = .5; b.inputs['Coat Roughness'].default_value = .25
if COMET:  # живые кабели перед мордой
    layer('hang'); q = random.Random(3)
    for i in range(34):
        x = q.uniform(-.62, .62); z = q.uniform(-.34, -.12) + abs(x) * .25; L = q.uniform(.5, 1.25); tube([(x * .55, .62, z + .3), (x * .9, .42, z + .05), (x + q.uniform(-.05, .05), .1 - L * .3, z - q.uniform(0, .06)), (x + q.uniform(-.12, .12), .3 - L, z + q.uniform(-.04, .06))], q.uniform(.006, .017), plain(('#050608', '#0b0a0a', '#08090d')[i % 3], .22, 0, .25, .3, .6), 3)
    hang = clump('hang'); fig, amb, eye_, G = figure(HERE + '/../rig/K.png', HERE + '/../depth/K.npy', 2.7, .55, 508, 290, lambda R, G_, B: np.clip((R - .5) * 2.4, 0, 1) * np.clip((R - 1.5 * B) * 2, 0, 1))
else:
    layer('flk'); q = random.Random(3); fm = plain('#050507', .5, 0, .4, .4); hm = glow('#ff5a1a', 5)
    for i in range(60): p = Vector((q.uniform(-.9, .9), q.uniform(-1.2, 1.1), q.uniform(-1.1, .3))); k = q.uniform(.004, .017); e = Euler((q.random() * 6, q.random() * 6, q.random() * 6)).to_matrix(); mesh([V(*(p + e @ Vector(c) * k)) for c in ((-1, -.6, 0), (1, -.8, .2), (.8, .7, 0), (-.7, .9, .25))], [(0, 1, 2, 3)], hm if i % 9 == 0 else fm)
    hang = clump('flk'); fig, amb, eye_, G = figure(HERE + '/../rig/Z.png', HERE + '/../depth/Z.npy', 1.32, .34, 238, 122, lambda R, G_, B: np.clip((np.minimum(R, B) - .72) * 5, 0, 1) + np.clip((R - .45) * 3, 0, 1) * np.clip((R - 1.7 * B) * 3, 0, 1))
if not COMET:
    WHO = 'eclipse2'; near, amb2, eye2, G2 = figure(HERE + '/../face_z.png', HERE + '/../depth/s_zatmenie_1.npy', .92, .3, 360, 560, lambda R, G_, B: np.clip((np.minimum(R, B) - .62) * 3, 0, 1) + np.clip((R - .5) * 3, 0, 1) * np.clip((R - 1.7 * B) * 3, 0, 1)); WHO = 'eclipse'
for m in D.materials:
    if m.name.startswith('fig'): m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .5; m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .3
if COMET:  # пасть раскрывается: низ морды уходит вниз
    fig.shape_key_add(name='b'); K = fig.shape_key_add(name='open'); k, h, w, cx, cy = G
    for i, v in enumerate(fig.data.vertices): px, py = v.co.x / k + cx, cy - v.co.z / k; side = max(0, 1 - ((px - 508) / 215) ** 4) if abs(px - 508) < 215 else 0; u = sm(372, 470, py) * side; up = (1 - sm(300, 372, py)) * side; K.data[i].co = v.co + Vector((0, 0, -.2 * u + .05 * up))
    anim(K, 'value', lambda f: .12 + .1 * sin(f * 1.9) + 1.0 * sm(12, 21, f) - .5 * sm(60, 70, f))
# ---------- свет персонажа ----------
rimA, rimB = light('AREA', (0, 0, 0), '#7f9fe0', 1, .35, to=(0, 0, 1), gloss=True), light('AREA', (0, 0, 0), '#6d8fd6', 1, .35, to=(0, 0, 1), gloss=True); face = light('POINT', (0, 0, 0), '#ff3a18' if COMET else '#cfe0ff', 1, .05); low = light('AREA', (0, 0, 0), '#cfc4b4', 1, .4, to=(0, 0, 1), gloss=True); low2 = light('AREA', (0, 0, 0), '#86a6e6', 1, .3, to=(0, 0, 1), gloss=True)
def aim(o, a, b): o.rotation_mode = 'QUATERNION'; o.location = a; o.rotation_quaternion = (b - a).to_track_quat('-Z', 'Y')
aim(rimA, W(1.7, 1.15, 1.9), W(.9, 0, 1.3)); aim(rimB, W(1.6, -1.2, 1.6), W(.9, 0, 1.3)); aim(low, W(-.2, .35, .8), W(.8, 0, .1)); aim(low2, W(.4, -1.2, .6), W(.8, 0, .15))
hitL, hitR = light('AREA', (0, 0, 0), '#ffd9b8' if COMET else '#dfe8ff', 1, .3, to=(0, 0, 1), gloss=True), light('AREA', (0, 0, 0), '#7fa2ff', 1, .25, to=(0, 0, 1), gloss=True)  # свет на то, чем бьёт
aim(hitL, W(-.12, -.5, Y0 + .42), W(.42, 0, Y0)); aim(hitR, W(.1, .55, Y0 - .1), W(.42, 0, Y0))
flick = lambda f: (0 if f < 3 else (.25 + .75 * (.5 + .5 * sin(f * 2.3) * sin(f * 1.1 + 1))) * sm(2, 16, f)); ONE = lambda f: sm(HIT + 2, HIT + 12, f)
for L, k in zip(roomL, (300, 24, 34, 1.3)): anim(L.data, 'energy', lambda f, k=k: k * ONE(f))
HL = (7, 5) if COMET else (5, 4); R0 = (9, 7) if COMET else (26, 20); anim(rimA.data, 'energy', lambda f: R0[0] * flick(f) * (1 - .7 * ONE(f))); anim(rimB.data, 'energy', lambda f: R0[1] * flick(f + 5) * (1 - .7 * ONE(f))); anim(low.data, 'energy', lambda f: (16 if COMET else 8) * ONE(f)); anim(low2.data, 'energy', lambda f: 12 * ONE(f)); anim(face.data, 'energy', lambda f: (2.4 if COMET else 1.2) * (.35 + .65 * flick(f)) * sm(0, 5, f) + (0 if f < LAND else .8))
anim(hitL.data, 'energy', lambda f: HL[0] * sm(14, 21, f) * (1 - sm(HIT + 4, HIT + 12, f))); anim(hitR.data, 'energy', lambda f: HL[1] * sm(14, 21, f) * (1 - sm(HIT + 4, HIT + 12, f)))
anim(eye_, 'default_value', lambda f: (5.5 if COMET else 9.) * sm(0, 4, f) * (.75 + .25 * sin(f * 1.7))); anim(amb, 'default_value', lambda f: (.03 + (.5 if COMET else 1.1) * flick(f)) * (1 - .75 * ONE(f)))
if not COMET: anim(eye2, 'default_value', lambda f: 7. * sm(0, 6, f) * (.8 + .2 * sin(f * 1.3))); anim(amb2, 'default_value', lambda f: .06 + .75 * flick(f))
# ---------- движение персонажа ----------
fy = 1.4 if COMET else 1.62
for f in range(150):
    u = sm(8, HIT, f); a = sm(LAND - 12, LAND, f); go = sm(LAND + 4, CUT - 4, f)
    if COMET: d = lerp(lerp(1.5, 1.02, u ** 1.6), lerp(2.35, .95, go), a); y = lerp(fy - .1 + .1 * u, 1.75 - .25 * go, a); roll = .1 * sin(f * .55) * (1 - u) + .22 * sm(3, 9, f) * (1 - sm(10, 15, f)) * sin(f * 1.4) + a * .08 * sin(f * .4); pitch = lerp(.12, -.16, u) * (1 - a) + a * .35
    else: d = lerp(lerp(1.75, 1.0, u ** 2), lerp(2.4, 1.0, go), a); y = lerp(lerp(fy, 1.52, u), 1.86, a) + .01 * sin(f * .2); roll = .34 * sm(5, 19, f) * (1 - a); pitch = a * .12
    p = W(d, lerp(.03, .02, a) + (.05 * sin(f * .9) * (1 - u) if COMET else 0), y); M = Matrix.Translation(p) @ BASE @ Matrix.Rotation(roll, 4, 'Y') @ Matrix.Rotation(pitch, 4, 'X'); key(fig, f, M); face.location = W(d - .42, 0, y - .02); face.keyframe_insert('location', frame=f)
    key(hang, f, M @ (Matrix.Rotation(.1 * sin(f * .62) + .3 * sm(18, 25, f) * (1 - sm(26, 40, f)), 4, 'Y') if COMET else Matrix.Translation(V(.02 * sin(f * .1), f * .0035, 0)) @ Matrix.Rotation(f * .004, 4, 'Z')))
    if not COMET: key(near, f, Matrix.Translation(W(lerp(1.7, .92, u ** 2), lerp(.0, .03, u), lerp(1.36, 1.42, u))) @ BASE @ Matrix.Rotation(.3 * sm(5, 19, f), 4, 'Y') @ Matrix.Rotation(-.12 * u, 4, 'X'))
    # удар
    h = max(0., min(1., (f - 13) / (HIT - 1 - 13))); o = max(0., (f - HIT - 1) / 8.)
    if COMET: e = h ** 2.3; s, yy, dd, ro = lerp(.95, .02, e), lerp(.75, .0, e), lerp(1.15, .43, e), lerp(-1.5, -.1, e); s, yy, dd, ro = s - 1.0 * o ** 1.2, yy - .7 * o ** 1.2, dd + .1 * o, ro + 1.1 * o; sc = .31; tl = -.35 * (1 - e)
    else: e = h ** 3; g = sm(HIT, HIT + 7, f); q = sm(HIT + 7, HIT + 13, f); s, yy, dd, ro = lerp(.2, .0, e), lerp(-.85, -.05, e), lerp(1.3, .3, e) - .1 * g + 1.0 * q, lerp(.5, .06, e); yy -= .5 * q; sc = .25; tl = lerp(.9, .0, e)
    key(limb, f, Matrix.Translation(W(dd, s, Y0 + yy)) @ BASE @ Matrix.Rotation(ro, 4, 'Y') @ Matrix.Rotation(tl, 4, 'X'), sc)
limb.hide_render = False
if not COMET: [(setattr(ob, 'hide_render', v), ob.keyframe_insert('hide_render', frame=f)) for ob, L in ((near, ((0, False), (HIT + 9, True))), (fig, ((0, True), (HIT + 9, False)))) for f, v in L]
for ob, a, b in ((limb, 12, HIT + 14),): [(setattr(ob, 'hide_render', v), ob.keyframe_insert('hide_render', frame=f)) for f, v in ((0, True), (a, False), (b, True))]
# ---------- шаги: d — где нога, поднялась и встала; последний шаг прямо в объектив ----------
STEP = {'comet': [(58, 64, 0, 1.55), (62, 68, 1, 1.35), (74, 79, 0, 1.12), (78, 85, 1, .9), (92, 96, 0, .7), (96, 103, 1, .52), (116, 128, 1, .02)], 'eclipse': [(60, 73, 1, 1.5), (74, 87, 0, 1.12), (88, 101, 1, .8), (101, 113, 0, .5), (115, 128, 1, .02)]}[WHO]
OFF = ((-.12, -.52), (.02, -.2)) if COMET else ((-.07, -.5), (.04, -.22)); START = 2.0
for i, o in enumerate(feet):
    for f in range(150):
        d = START + (.18 if i else 0); y = 0; tw = 0
        for a, b, k, to in STEP:
            if k != i: continue
            if f >= b: d = to
            elif f > a: u = (f - a) / (b - a); d = lerp(d, to, sm(0, 1, u)); y = (.13 if COMET else .1) * sin(pi * u) ** .8 + (.1 * sin(pi * u) if to < .1 else 0); tw = -.35 * sin(pi * u)
        key(o, f, Matrix.Translation(W(d + OFF[i][1], OFF[i][0], y)) @ BASE @ Matrix.Rotation(tw, 4, 'X'))
    [(setattr(o, 'hide_render', v), o.keyframe_insert('hide_render', frame=f)) for f, v in ((0, True), (HIT + 12, False))]
# ---------- камера ----------
cd = D.cameras.new('c'); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; cd.lens = 21; cd.clip_start = .012; cam = D.objects.new('c', cd); S0.collection.objects.link(cam); cam.rotation_mode = 'QUATERNION'; S0.camera = cam; cd.dof.use_dof = True; cd.dof.aperture_fstop = 5.6; FW = (W(1, 0, 0) - W(0, 0, 0)).normalized(); TILT = -27 * pi / 180 * (1 if COMET else -1)
anim(cd.dof, 'focus_distance', lambda f: lerp(1.05 if COMET else 1.6, .8, sm(HIT, LAND, f)) - .35 * sm(90, 124, f))
for f in range(150):
    fall = max(0., min(1., (f - HIT - 2) / (LAND - HIT - 2))); g = fall ** 1.9; kick = sm(HIT + 1, HIT + 3, f) * (1 - fall); sh = .0025 if f < HIT else 0; t = f - LAND; b = 0 if t < 0 else .075 * math.exp(-t * .2) * abs(sin(t * .42)); jolt = 0 if t < 0 else math.exp(-t * .22) * sin(t * 1.5)
    p = W(-.1 * kick - .16 * sin(pi * fall), .05 * sin(f * .7) * sh * 20 + .12 * sin(pi * fall), lerp(Y0, .088, g) + b + sh * sin(f * 1.3)); pitch = .02 * sin(f * .31) * (1 if f < HIT else 0) + .22 * kick + 2 * pi * 0 + 1.05 * sin(pi * min(1, fall * 1.08)) * (1 if COMET else -1) + lerp(0, .16, g) + jolt * .03
    roll = lerp(0, TILT + (2 * pi if COMET else -2 * pi), fall ** 1.25) + jolt * .06 + .01 * sin(f * .5) * (1 if f < HIT else 0); q = FW.to_track_quat('-Z', 'Y'); key(cam, f, Matrix.Translation(p) @ (q @ Quaternion((1, 0, 0), pitch) @ Quaternion((0, 0, 1), roll)).to_matrix().to_4x4())
for A in D.actions:  # между кадрами ровно
    for cv in (A.fcurves if hasattr(A, 'fcurves') else [c for l in A.layers for st in l.strips for bag in st.channelbags for c in bag.fcurves]):
        for kp in cv.keyframe_points: kp.interpolation = 'CONSTANT' if cv.data_path == 'hide_render' else 'LINEAR'
# ---------- счёт ----------
world('#1a2540', .012); S0.render.resolution_x, S0.render.resolution_y, S0.render.resolution_percentage = PX, round(PX * 16 / 9), 100; S0.render.film_transparent = False; c = S0.cycles; c.samples = SPP; c.adaptive_threshold = .05; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 2; c.transparent_max_bounces = 24; c.use_auto_tile = False; S0.view_settings.exposure = .9; S0.render.use_motion_blur = True; S0.render.motion_blur_shutter = .55
c.denoising_use_gpu = os.environ.get('DG', '1') == '1'; S0.render.image_settings.file_format = 'PNG'; S0.render.image_settings.color_mode = 'RGB'; print(f'сцена за {time.time() - t0:.0f} с', flush=True)
fr = [i for q in FR.split(',') for i in (range(int(q.split('-')[0]), int(q.split('-')[1]) + 1, int(os.environ.get('EVERY', 1))) if '-' in q else [int(q)])]; tag = os.environ.get('TAG', WHO); os.makedirs(f'{HERE}/clip/{tag}', exist_ok=True)
for f in fr:
    p = f'{HERE}/clip/{tag}/{f:03d}.png'
    if os.path.exists(p) and os.environ.get('SKIP') == '1': continue
    S0.frame_set(f); S0.render.filepath = p; t = time.time(); bpy.ops.render.render(write_still=True); print(f'кадр {f}: {time.time() - t:.1f} с', flush=True)
print('ГОТОВО', flush=True)
