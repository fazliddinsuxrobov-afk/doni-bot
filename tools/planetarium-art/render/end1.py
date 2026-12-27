# Концовка 1: рассвет в аппаратной, часы, потом снова полночь. python end1.py кадры ширина сэмплы   (24 к/с, 0-215)
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import booth, figs; from booth import *; from figs import *; from PIL import ImageDraw, ImageFont
FR, PX, SPP = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); t0 = time.time(); N = 216; ME = os.path.dirname(os.path.abspath(__file__)); BL = os.path.realpath(ME + '/../bl')
booth.build(True); S = bpy.context.scene; SL = [o for n in ('slabL', 'slabR') for o in Set.all.get(n, [])]; [setattr(o, 'hide_render', True) for o in SL]
LAMP = [o for o in D.objects if o.type == 'LIGHT']; E0 = {o.name: o.data.energy for o in LAMP}; WARM = [o for o in LAMP if o.data.color[0] > o.data.color[2] * 1.15]; COLD = [o for o in LAMP if o not in WARM]
def anim(owner, prop, fn, step=2):
    for f in range(0, N + step, step): setattr(owner, prop, fn(f)); owner.keyframe_insert(prop, frame=f)
DIE, SET = 144, 166; day = lambda f: sm(4, 92, f) * (1 - sm(DIE, DIE + 9, f)); lit = lambda f: (1 - sm(3, 5, f)) + sm(SET, SET + 5, f); eyes_ = lambda f: sm(SET + 6, SET + 34, f)
for o in WARM: anim(o.data, 'energy', lambda f, e=E0[o.name]: e * lit(f) * (1 if f < 20 else .62))
for o in COLD: anim(o.data, 'energy', lambda f, e=E0[o.name]: e * (.55 + .5 * day(f)) * (1 - .55 * sm(SET, SET + 6, f)))
for m in D.materials:  # нить лампы гаснет вместе со светом
    if m.use_nodes and m.name.startswith('glow'): b = m.node_tree.nodes.get('Principled BSDF')
sun = light('SPOT', (1.7, 4.6, 8.2), '#ffc48c', 1, .12, to=(-.55, 1.0, 1.7), spot=.62, blend=.3, gloss=True); anim(sun.data, 'energy', lambda f: 5200 * day(f))
sky = light('AREA', (0, 2.6, 5.4), '#cfdcf2', 1, 3.2, to=(0, 1.1, 1.0), gloss=True); anim(sky.data, 'energy', lambda f: 330 * day(f))
fill = light('AREA', (0, 2.5, .2), '#d8c6b0', 1, 2.2, to=(-.3, .8, 1.8), gloss=False); anim(fill.data, 'energy', lambda f: 26 * day(f))
# зал за стеклом
layer('hall'); hw, hh = Image.open(BL + '/out/M_hall.png').size; hy = 14 * hh / hw / 2; hp = quad([(-7, 2.4 - hy, 7.4), (7, 2.4 - hy, 7.4), (7, 2.4 + hy, 7.4), (-7, 2.4 + hy, 7.4)], None or picture(BL + '/out/M_hall.png', .9, .1, 1.)); hp.visible_shadow = False; hp.visible_diffuse = False
mh = hp.data.materials[0].copy(); hp.data.materials[0] = mh; bh = next(n for n in mh.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); [mh.node_tree.links.remove(l) for l in list(bh.inputs['Emission Strength'].links)]; anim(bh.inputs['Emission Strength'], 'default_value', lambda f: .22 + .3 * day(f) - .14 * sm(SET, SET + 6, f))
fm = D.materials.new('fog'); fm.use_nodes = True; nt = fm.node_tree; nt.nodes.clear(); ou, ad, tr, em = (nt.nodes.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeAddShader', 'ShaderNodeBsdfTransparent', 'ShaderNodeEmission')); em.inputs[0].default_value = (*lin('#ffd2a0'), 1); [nt.links.new(a, b) for a, b in ((tr.outputs[0], ad.inputs[0]), (em.outputs[0], ad.inputs[1]), (ad.outputs[0], ou.inputs[0]))]; anim(em.inputs[1], 'default_value', lambda f: 1.15 * day(f))
dw, dh = 640, 480; yy, xx = np.mgrid[0:dh, 0:dw].astype(np.float32); sx, sy = 470., -30.; ang = np.arctan2(yy - sy, xx - sx); rr = np.hypot(xx - sx, yy - sy); rq = np.random.default_rng(4); ray = np.interp(ang, np.linspace(-.2, 3.4, 90), blur(np.repeat(rq.random(90)[None], 9, 0), 1.1)[4]); q_ = 1.25 * np.exp(-rr / 230) + (.25 + .75 * np.clip((ray - .42) * 3.4, 0, 1)) * np.exp(-rr / 420) * .8 + .1; nz = blur(rq.random((dh, dw)), 14); q_ *= 1 + (nz - nz.mean()) * 9; c0, c1 = np.array([1, .8, .56]), np.array([.62, .55, .52]); k_ = np.clip(rr / 520, 0, 1)[..., None]; Image.fromarray((np.clip(q_[..., None] * (c0 * (1 - k_) + c1 * k_), 0, 1) * 255).astype(np.uint8)).save(ME + '/tex/dawn.png')
ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = D.images.load(ME + '/tex/dawn.png'); nt.links.new(ti.outputs[0], em.inputs[0])  # солнце через пролом купола
fg = quad([(-6, -2, 6.6), (6, -2, 6.6), (6, 6, 6.6), (-6, 6, 6.6)], plain('#000000')); fg.data.materials.clear(); fg.data.materials.append(fm); fg.visible_shadow = fg.visible_diffuse = False  # утренняя дымка в зале
for o in LAMP:
    if o.data.type == 'AREA': o.visible_glossy = False
    if abs(o.location.x) > 2.5: D.objects.remove(o)
for n in ('gap', 'slabL', 'slabR'): [setattr(o, 'hide_render', True) for o in Set.all.get(n, [])]
# ---------- перекидные цифры ----------
DG = ME + '/tex/dg'; os.makedirs(DG, exist_ok=True); FT = ImageFont.truetype(ME + '/../fonts-dl/ptmono-lat.woff2', 300)
for d in range(10):
    im = Image.new('RGB', (204, 368), (17, 19, 22)); q = ImageDraw.Draw(im); q.text((102, 184), str(d), font=FT, fill=(226, 201, 148), anchor='mm'); a = np.asarray(im, np.float32); n = blur(np.random.default_rng(d).random((368, 204)), 1.2); a = a * (.8 + .5 * (n - .3))[..., None]; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); im.crop((0, 0, 204, 183)).save(f'{DG}/u{d}.png'); im.crop((0, 185, 204, 368)).save(f'{DG}/l{d}.png')
X, Z, YC = -.68, 1.58, DESK + .088; cw, ch = .0255, .046; layer('digits'); CARD = {}
for p, i in enumerate((-2, -1, 1, 2)):
    x = X + i * .054
    for d in range(10):
        for k, y0, y1, z in (('U', .0012, ch, Z - .0122), ('L', -ch, -.0012, Z - .0122), ('FU', .0012, ch, 0.), ('FL', -ch, -.0012, 0.)):
            o = quad([(x - cw, YC + y0, z), (x + cw, YC + y0, z), (x + cw, YC + y1, z), (x - cw, YC + y1, z)] if k in 'UL' else [(-cw, y0, 0), (cw, y0, 0), (cw, y1, 0), (-cw, y1, 0)], picture(f'{DG}/{"u" if "U" in k else "l"}{d}.png', .45, .12)); o.hide_render = True; CARD[p, d, k] = o
            if k[0] == 'F': o.location = V(x, YC, Z - .0135)
    cyl((x - cw - .001, Z - .0135, YC), (x + cw + .001, Z - .0135, YC), .0012, brass(.3))
[ball((X, YC + s * .016, Z - .012), .0042, plain('#e2c994', .5), seg=16) for s in (-1, 1)]
R = random.Random(5); SEQ = []; cur = [0, 6, 0, 0]  # (кадр, позиция, было, стало)
for p in range(4):
    f = DIE + 1 + p; c = cur[p]
    while f < SET - 3: n = (c + R.choice((1, 2, 3, 7))) % 10; SEQ.append((f, p, c, n)); c = n; f += 3
    SEQ.append((f, p, c, 0))
for (p, d, k), o in CARD.items(): o['v'] = -1
def show_(o, f, v):
    if o['v'] == int(v): return
    o['v'] = int(v); o.hide_render = not v; o.keyframe_insert('hide_render', frame=f)
for f in range(N):
    st = {p: (cur[p], cur[p], 0.) for p in range(4)}
    for g, p, a, b in SEQ:
        if f >= g + 3: st[p] = (b, b, 0.)
        elif f >= g: st[p] = (a, b, (f - g + 1) / 3.6)
    for p in range(4):
        a, b, u = st[p]; mv = 0 < u < 1; th = u * pi
        for d in range(10):
            show_(CARD[p, d, 'U'], f, d == b); show_(CARD[p, d, 'L'], f, d == a); show_(CARD[p, d, 'FU'], f, mv and th < pi / 2 and d == a); show_(CARD[p, d, 'FL'], f, mv and th >= pi / 2 and d == b)
        if mv: o = CARD[p, a, 'FU'] if th < pi / 2 else CARD[p, b, 'FL']; o.rotation_euler = (th if th < pi / 2 else th - pi, 0, 0); o.keyframe_insert('rotation_euler', frame=f)
# ---------- за стеклом ----------
HERE = BL; WHO = ''; src = open(BL + '/clip.py').read().split('\n'); take = []; on = False
for l in src:
    if l.startswith(('def gaussian_filter', 'def figure')): on = True
    elif l and not l.startswith(' '): on = False
    if on: take.append(l)
exec('\n'.join(take)); MATS.clear(); T.pos = T.obj
hot = lambda R, G_, B: np.clip((np.minimum(R, G_) - .62) * 3.4, 0, 1)
for id, w, rel, cx, cy, ey, at, e1, am in (('L', 1.34, .4, 338, 291, hot, (-.24, 1.62, 3.72), 7, .10), ('K', 2.3, .5, 508, 290, lambda R, G_, B: np.clip((R - .5) * 2.4, 0, 1) * np.clip((R - 1.5 * B) * 2, 0, 1), (.66, 1.44, 3.95), 5, .1), ('Z', 1.2, .3, 238, 122, lambda R, G_, B: np.clip((np.minimum(R, B) - .72) * 5, 0, 1) + np.clip((R - .45) * 3, 0, 1) * np.clip((R - 1.7 * B) * 3, 0, 1), (-1.05, 2.06, 3.62), 9, .20)):
    WHO = 'e1' + id; o, amb, eye_, _ = figure(f'{RIG}{id}.png', f'{RIG}../depth/{id}.npy', w, rel, cx, cy, ey); anim(amb, 'default_value', lambda f, am=am: am * eyes_(f)); anim(eye_, 'default_value', lambda f, e1=e1: e1 * eyes_(f)); o.name = 'fig' + id; q0 = V(*at)
    for f in range(0, N + 4, 4): u = eyes_(f); key(o, f, Matrix.Translation(q0 + V(0, .01 * sin(f * .09), .25 * (1 - u))) @ Matrix.Rotation({'L': .1, 'K': 0, 'Z': -.16}[id] * u, 4, 'Y'))
    [(setattr(o, 'hide_render', v), o.keyframe_insert('hide_render', frame=f)) for f, v in ((0, True), (SET - 2, False))]
rim = light('AREA', (-.4, 2.3, 3.36), '#ffc48a', 1, 1.6, to=(-.4, 1.4, 4.0), gloss=False); anim(rim.data, 'energy', lambda f: 5 * eyes_(f)); rm = light('AREA', (1.6, 2.4, 4.8), '#86a2e6', 1, .8, to=(-.5, 1.6, 3.8), gloss=False); anim(rm.data, 'energy', lambda f: 40 * eyes_(f))
if os.environ.get('VOL'):  # воздух: видны лучи
    vb = box(-2.15, .02, -1.1, 2.15, 2.95, 3.1, None or plain('#000000'), 0); vb.data.materials.clear(); vm = D.materials.new('air'); vm.use_nodes = True; nt = vm.node_tree; nt.nodes.clear(); ou, vs = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = float(os.environ['VOL']); vs.inputs['Anisotropy'].default_value = .55; nt.links.new(vs.outputs[0], ou.inputs['Volume']); vb.data.materials.append(vm)
cd = D.cameras.new('c'); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; cd.lens = 23; cd.clip_start = .03; cam = D.objects.new('cm', cd); S.collection.objects.link(cam); cam.rotation_mode = 'QUATERNION'; S.camera = cam; cd.dof.use_dof = True; cd.dof.aperture_fstop = 5.6
anim(cd.dof, 'focus_distance', lambda f: lerp(2.1, .86, sm(60, 140, f)) + 1.3 * sm(SET + 6, SET + 26, f))
for f in range(0, N + 4, 4): e = sm(0, 150, f); e2 = sm(SET, N, f); p = V(lerp(-.05, -.6, e), lerp(1.4, 1.06, e) + .004 * sin(f * .06), lerp(-.6, .7, e) + .05 * e2); to = V(lerp(-.1, -.56, e), lerp(1.3, 1.36, e) + .05 * e2, 3.2); key(cam, f, Matrix.Translation(p) @ (to - p).to_track_quat('-Z', 'Y').to_matrix().to_4x4())
linear()
for A in D.actions:
    for cv in [c for l in A.layers for st in l.strips for bag in st.channelbags for c in bag.fcurves]:
        if cv.data_path == 'rotation_euler': [setattr(k, 'interpolation', 'CONSTANT') for k in cv.keyframe_points]
world('#1a2947', .1); S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = PX, round(PX * 16 / 9), 100; S.render.film_transparent = False; c = S.cycles; c.samples = SPP; c.adaptive_threshold = .05; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 2; c.transparent_max_bounces = 16; c.volume_bounces = 0; c.use_auto_tile = False; c.denoising_use_gpu = True; S.view_settings.exposure = .8; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGB'; print(f'сцена за {time.time() - t0:.0f} с', flush=True)
fr = [i for q in FR.split(',') for i in (range(int(q.split('-')[0]), int(q.split('-')[1]) + 1, int(os.environ.get('EVERY', 4))) if '-' in q else [int(q)])]; tag = os.environ.get('TAG', 'end1'); O = f'{BL}/clip/{tag}'; os.makedirs(O, exist_ok=True)
for f in fr:
    p = f'{O}/{f:04d}.png'
    if os.path.exists(p) and os.environ.get('SKIP') == '1': continue
    S.frame_set(f); S.render.filepath = p; t = time.time(); bpy.ops.render.render(write_still=True); print(f'кадр {f}: {time.time() - t:.1f} с', flush=True)
print('ГОТОВО', flush=True)
