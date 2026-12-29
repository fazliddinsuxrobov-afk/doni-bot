# Скример Затмения «Сгоревшая плёнка». Blender -b -P eclipse.py -- кадры ширина сэмплы;  «still» вместо кадров — снимок для плёнки
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../render')
import numpy as np, booth; from props import *; from rig import *; from mathutils import Quaternion
AV = sys.argv[sys.argv.index('--') + 1:]; FR, PX, SPP = AV[0], int(AV[1]), int(AV[2]); t0 = time.time(); N = 103; T30 = 1.25; G = lambda x, y, z: Vector((x, z, y)); EYE = 1.42
if FR == 'still':  # комната с лампой, и он уже стоит у стола
    ROOM = HERE + '/room_e.blend'
    if not os.path.exists(ROOM):
        booth.build(True); S0 = bpy.context.scene; [D.objects.remove(o) for o in list(S0.objects) if o.type == 'CAMERA']; [setattr(o, 'hide_render', True) for n in ('slabL', 'slabR') for o in Set.all.get(n, [])]; layer(None); bpy.ops.wm.save_as_mainfile(filepath=ROOM)
    kit.reset(); bpy.ops.wm.open_mainfile(filepath=ROOM, load_ui=False); S0 = bpy.context.scene; R, own = bring('Eclipse'); g = Rig(R); g.place(Matrix.Translation(G(.12, -.03, 2.35))); g.turn('spine_2', (1, 0, 0), 7); g.turn('spine_4', (1, 0, 0), 8); g.face('head', (0, -1, 0), g.inv(G(0, EYE, 0)), 16)
    for s, x in (('L', 1), ('R', -1)): g.ik('upper_arm.' + s, 'forearm.' + s, Vector((x * .5, -.42, .84)), Vector((x, .5, -.2))); g.aim('hand.' + s, (x * .15, -.8, -.55)); fan(g, s, (x * .15, -.85, -.5), .5, .9)
    g.key(0, stars=1.4, eyes=2., embers=1.6); g.bake(); cam = camera(23); cam.location = G(0, EYE, -.35); cam.rotation_quaternion = Quaternion((1, 0, 0), math.radians(86)); Lt('AREA', G(2.0, 2.6, 2.9), '#a9c4ff', 60, .5, G(.1, 1.4, 2.3)); Lt('AREA', G(-2.0, 2.4, 2.9), '#a9c4ff', 45, .5, G(.1, 1.3, 2.3))
    os.environ['MB'] = '0'; shoot('0', PX, SPP, 'e_still', exposure=.55, t0=t0); sys.exit()
kit.reset(); S0 = bpy.context.scene; R, own = bring('Eclipse'); g = Rig(R); HEAD = D.objects['Eclipse_head']; FO = HEAD.data.shape_keys.key_blocks['face_open']; DF = 1.0; HW, HH = .52, .78  # плёнка в метре от глаз
cam = camera(30, .02); cam.location = (0, 0, EYE); cam.rotation_quaternion = Quaternion((1, 0, 0), pi / 2)
# ---------- плёнка: сетка, край дыры считаем каждый кадр ----------
NX, NY = 150, 224; xs, ys = np.meshgrid(np.linspace(-HW, HW, NX), np.linspace(-HH, HH, NY)); P0 = np.stack([xs.ravel(), ys.ravel()], 1); idx = np.arange(NX * NY).reshape(NY, NX)
me = D.meshes.new('film'); me.from_pydata([(x, DF, EYE + y) for x, y in P0], [], np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4).tolist()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); film = D.objects.new('film', me); S0.collection.objects.link(film)
uv = me.uv_layers.new(name='u'); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); vw = .6 * 720 / 1280 * 2 / 2  # полширины экрана на расстоянии плёнки
UV0 = np.stack([P0[:, 0] / (2 * HW) + .5, P0[:, 1] / (2 * HH) + .5], 1); ed = me.attributes.new('edge', 'FLOAT', 'POINT')
m = D.materials.new('film'); m.use_nodes = True; t = m.node_tree; Nn = t.nodes.new; lk = t.links.new; [t.nodes.remove(n) for n in list(t.nodes) if n.type == 'BSDF_PRINCIPLED']; out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL')
def ma(op, a, b=None, c=None, cl=False):
    n = Nn('ShaderNodeMath'); n.operation = op; n.use_clamp = cl
    for i, v in enumerate((a, b, c)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: lk(v, n.inputs[i])
    return n.outputs[0]
def noise(v, sc, d=3.): n = Nn('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = d; lk(v, n.inputs['Vector']); return n.outputs[0]
at = Nn('ShaderNodeAttribute'); at.attribute_name = 'edge'; uvn = Nn('ShaderNodeUVMap'); uvn.uv_map = 'u'; im = Nn('ShaderNodeTexImage'); im.image = D.images.load(HERE + '/film.png'); im.extension = 'EXTEND'; lk(uvn.outputs[0], im.inputs[0]); geo = Nn('ShaderNodeNewGeometry'); rest = Nn('ShaderNodeUVMap'); rest.uv_map = 'u'
e = ma('ADD', at.outputs['Fac'], ma('ADD', ma('MULTIPLY', ma('SUBTRACT', noise(rest.outputs[0], 22, 5), .5), .06), ma('MULTIPLY', ma('SUBTRACT', noise(rest.outputs[0], 110, 3), .5), .018)))
hole = ma('GREATER_THAN', e, 0.); glowk = ma('MULTIPLY', ma('EXPONENT', ma('MULTIPLY', ma('MAXIMUM', e, 0.), -170.)), ma('ADD', .35, ma('MULTIPLY', noise(rest.outputs[0], 60, 2), 1.3))); char = ma('DIVIDE', ma('SUBTRACT', e, .012), .05, cl=True); toast = ma('DIVIDE', e, .2, cl=True)
cr = Nn('ShaderNodeValToRGB'); el = cr.color_ramp.elements; el[0].position, el[0].color = 0., (.05, .012, .003, 1); el[1].position, el[1].color = 1., (1, 1, 1, 1); x = el.new(.35); x.color = (.42, .17, .05, 1); x = el.new(.7); x.color = (1, .72, .42, 1); lk(toast, cr.inputs[0])
mu = Nn('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1; lk(im.outputs[0], mu.inputs[6]); lk(cr.outputs[0], mu.inputs[7]); expo = Nn('ShaderNodeValue'); expo.outputs[0].default_value = 1.
em = Nn('ShaderNodeEmission'); lk(mu.outputs[2], em.inputs[0]); lk(ma('MULTIPLY', ma('MULTIPLY', char, expo.outputs[0]), 1.25), em.inputs[1]); eg = Nn('ShaderNodeEmission'); eg.inputs[0].default_value = (1, .23, .035, 1); lk(ma('MULTIPLY', glowk, 16.), eg.inputs[1])
gl = Nn('ShaderNodeBsdfPrincipled'); gl.inputs['Base Color'].default_value = (.012, .01, .009, 1); gl.inputs['Roughness'].default_value = .35; a1, a2, a3 = Nn('ShaderNodeAddShader'), Nn('ShaderNodeAddShader'), Nn('ShaderNodeMixShader'); lk(em.outputs[0], a1.inputs[0]); lk(eg.outputs[0], a1.inputs[1]); lk(a1.outputs[0], a2.inputs[0]); lk(gl.outputs[0], a2.inputs[1])
bk = Nn('ShaderNodeBsdfDiffuse'); bk.inputs[0].default_value = (.01, .009, .008, 1); mb = Nn('ShaderNodeMixShader'); lk(geo.outputs['Backfacing'], mb.inputs[0]); tp = Nn('ShaderNodeBsdfTransparent'); lk(a2.outputs[0], mb.inputs[2]); lk(a2.outputs[0], mb.inputs[1]); lk(hole, a3.inputs[0]); lk(tp.outputs[0], a3.inputs[1]); lk(mb.outputs[0], a3.inputs[2]); lk(a3.outputs[0], out.inputs[0]); me.materials.append(m)
RB = [(0, -.32), (13, -.24), (17, -.02, 1.6), (30, .08), (46, .11), (72, .14), (90, .2), (106, .66, 1.8)]; WX = [(0, 1.), (46, .9), (74, 1.4), (90, 1.6), (106, 1.3)]; CY = .02
def radius(th, f): return 1 + .16 * np.sin(th * 3 + 1.2) + .11 * np.sin(th * 5 + 4. + f * .01) + .06 * np.sin(th * 11 + 2.) + .035 * np.sin(th * 23 + 5.)
def slip(f):  # кадр дёргается в аппарате и застревает
    if f < 4: return .004 * sin(f * 2.6), 0
    if f < 7: return .13 * sm(4, 7, f), .004 * sin(f * 3)
    if f < 10: return .13 * (1 - sm(7, 9.5, f)) - .012, .003 * sin(f * 3)
    return -.006 + .0016 * sin(f * 2.9) * (f < 22), 0
def shape(F_):
    f = F_ * T30; r = tr(RB, f); wx = tr(WX, f); x, y = P0[:, 0], P0[:, 1] - CY; th = np.arctan2(y, x / wx); rho = np.hypot(x / wx, y / (1.15 if f > 40 else 1.)); R_ = r * radius(th, f) if r > 0 else np.full_like(rho, r); e = rho - R_
    # пальцы тянут края: складки от точек, где держат
    pull = sm(40, 74, f); k = np.exp(-np.maximum(e, 0) / .06); z = -.045 * k * (r > 0) * (1 + .5 * np.sin(th * 9 + 1)) - .02 * pull * np.exp(-np.maximum(e, 0) / .16) * np.sin(th * 14); wr = .006 * pull * np.sin(np.abs(y) * 60 + np.abs(x) * 25) * np.exp(-np.maximum(e, 0) / .22); shx = np.sign(x) * .05 * pull * np.exp(-np.maximum(e, 0) / .25) * np.exp(-(y / .22) ** 2)
    co = np.stack([x + shx, np.full_like(x, DF) + z + wr, EYE + y + CY], 1).astype(np.float32); me.vertices.foreach_set('co', co.ravel()); ed.data.foreach_set('value', e.astype(np.float32)); dy, dx = slip(f); u = UV0.copy(); u[:, 1] += dy; u[:, 0] += dx; uv.data.foreach_set('uv', u[vi].astype(np.float32).ravel()); expo.outputs[0].default_value = (1 + .07 * sin(f * 1.9) * (f < 14)) * (1 - .55 * sm(20, 80, f)); me.update()
# ---------- он: за плёнкой, в пустоте ----------
DEP = [(0, 2.6), (30, 2.35), (60, 2.05), (84, 1.78), (98, 1.45), (112, .44, 1.7), (129, .34)]; OPEN = [(0, .15), (60, .3), (84, .7), (100, 1.), (129, 1.)]; STAR = [(0, .35), (60, .5), (96, .9), (108, 1.6), (119, 0.), (129, 0)]; EYES = [(0, 0), (24, 0), (32, 3.), (119, 3.), (123, 0.), (129, 0)]
REACH = {'L': [(0, 0), (36, 0), (44, 1.), (96, 1.), (106, 1.)], 'R': [(0, 0), (43, 0), (51, 1.), (96, 1.), (106, 1.)]}
for F_ in range(N):
    f = F_ * T30; d = tr(DEP, f); g.reset(); g.place(Matrix.Translation(Vector((.0, d, EYE - 1.965 + .02 * sin(f * .1))))); g.turn('spine_3', (1, 0, 0), 5); g.turn('spine_5', (0, 0, 1), 3 * sin(f * .13)); hd_ = g.head('head'); g.face('head', (0, -1, 0), g.inv(Vector((0, 0, EYE))), 11 * sin(f * .07 + .6) * (1 - sm(96, 108, f)))
    r = max(.0, tr(RB, f)); wx = tr(WX, f)
    for s, x in (('L', 1), ('R', -1)):
        k = tr(REACH[s], f); ex = x * max(.03, r * wx + .05 * sm(40, 74, f) - .07); hz = EYE + (.03 if x > 0 else -.035) + .006 * sin(f * .9 + x); T = Vector((ex, DF + .055, hz - .05)).lerp(Vector((x * .22, d - .3, EYE - .5)), 1 - k); g.ik('upper_arm.' + s, 'forearm.' + s, g.inv(T), Vector((x, .35, -.7))); g.aim('hand.' + s, Vector((x * .5, -.8, .3)))
        c = k * (.75 + .25 * sm(48, 70, f)); tw = .05 * sin(f * 1.3 + x)
        for i, (n, v) in enumerate((('index', .42), ('middle', .13), ('ring', -.16), ('pinky', -.46), ('thumb', .9))):
            w = tw * (1 if i % 2 else -1)
            for j, D_ in enumerate(((x * .72, -.68, v * .85 + w), (x * (.55 + .4 * c), -.75 + .62 * c, v * .75 + w), (x * (.6 + .25 * c), -.6 + 1.2 * c, v * .5))): g.aim(f'{n}_{j + 1}.{s}', Vector(D_).normalized())
    for i in range(1, 6): [g.local(f'hair_{i:02d}_{j}', 5 * sin(f * .12 + i - j * .7)) for j in range(1, 5)]
    g.key(F_, stars=tr(STAR, f), eyes=tr(EYES, f), embers=1.6 * (1 - sm(100, 114, f))); FO.value = tr(OPEN, f); FO.keyframe_insert('value', frame=F_)
g.bake()
# ---------- звёзды вокруг, свет ----------
q = random.Random(4); st = kit.glow('#dfe8ff', 6.); vs, fs = [], []
for i in range(420):
    d = q.uniform(1.6, 5.); x, y = q.uniform(-.75, .75) * d * .6, q.uniform(-.8, .8) * d * .7; k = d * .0011 * (1 + 2.2 * q.random() ** 5); b = len(vs); c = Vector((x, d, EYE + y)); vs += [c + Vector(v) * k for v in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0), (0, 1, 0))]; fs += [(b + a, b + c_, b + e_) for a in (0, 1) for c_ in (2, 3) for e_ in (4, 5)]
sm_ = D.meshes.new('stars'); sm_.from_pydata(vs, [], fs); so = D.objects.new('stars', sm_); S0.collection.objects.link(so); sm_.materials.append(st); sp = next(n for n in st.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength']
fire = Lt('POINT', (0, DF + .06, EYE), '#ff7a2a', 0, .05); kL, kR = Lt('AREA', (.75, .35, EYE + .55), '#bcd0ff', 0, .3, (0, 1.05, EYE)), Lt('AREA', (-.8, .4, EYE - .2), '#ffc79a', 0, .3, (0, 1.05, EYE)); rim, rm2 = Lt('AREA', (1.0, 2.9, EYE + .7), '#9dbcff', 0, .5, (0, 1.9, EYE)), Lt('AREA', (-1.0, 2.8, EYE + .3), '#9dbcff', 0, .5, (0, 1.9, EYE))
for F_ in range(N):
    f = F_ * T30; o = 1 - sm(104, 116, f); sp.default_value = 3.2 * (1 - .5 * sm(96, 108, f)) * sm(14, 24, f) * (1 - sm(100, 112, f)); sp.keyframe_insert('default_value', frame=F_)
    for l, e in ((fire, 1.6 * sm(15, 26, f) * (1 - .6 * sm(60, 90, f)) * (.85 + .15 * sin(f * 1.7))), (kL, 2.6 * sm(34, 48, f)), (kR, 3.4 * sm(34, 48, f)), (rim, 34 * sm(20, 40, f)), (rm2, 26 * sm(20, 40, f))): l.data.energy = e * o; key(l.data, F_, 'energy')
kit.world('#060b1c', .02); shoot(FR, PX, SPP, os.environ.get('TAG', 'ecl_d'), exposure=.35, t0=t0, pre=shape)
