# Гость в левом проёме, живой: подход за 5 секунд и петля у окошка закрытой двери. door.py L|K on|off номера масштаб сэмплы
import sys, os, time, math; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, HERE + '/../render')
import bpy, booth, kit, fast; from kit import *; from rig import *; from props import *
AV = sys.argv[sys.argv.index('--') + 1:]; ID, MODE, FR, SC, SPP = AV[0], AV[1], AV[2], float(AV[3]), int(AV[4]); lamp = MODE == 'on'; t0 = time.time(); FPS = 25
# моменты кадров, секунды: где резко — часто, где медленно — редко; дальше 8 кадров петли у окошка
TIMES = {'L': [0, .25, .5, .57, .64, .71, .78, .86, .95, 1.1, 1.3, 1.5, 1.7, 1.9, 2.0, 2.07, 2.14, 2.21, 2.28, 2.36, 2.5, 2.75, 3.0, 3.25, 3.5, 3.6, 3.66, 3.72, 3.78, 3.85, 3.93, 4.05, 4.2, 4.35, 4.5, 4.6, 4.7, 4.8, 4.9, 5.0]}
TIMES['K'] = TIMES['L']; T1 = 8.0; LOOP = 2.4; MOM = TIMES[ID] + [T1 + LOOP * i / 8 for i in range(8)]
ROOM = f'{HERE}/room_d_{MODE}.blend'
if not os.path.exists(ROOM):
    booth.build(lamp); [setattr(o, 'visible_camera', n == 'gap') for n, L in Set.all.items() for o in L]; bpy.ops.wm.save_as_mainfile(filepath=ROOM)
kit.reset(); bpy.ops.wm.open_mainfile(filepath=ROOM, load_ui=False); S0 = bpy.context.scene; [D.objects.remove(o) for o in list(S0.objects) if o.type == 'CAMERA']; booth.cam(SC); cam = S0.camera; print(f'комната {time.time() - t0:.0f} с', flush=True)
AX = Vector((-2.24, 2.465, 0)); U = Vector((-2.24, 2.465, 0)).normalized(); WR_ = Vector((U.y, -U.x, 0)); YAW = math.atan2(2.24, 2.465); EYE = Vector((0, 0, 1.42))
P = lambda d, s, h: AX + U * d + WR_ * s + Vector((0, 0, h))  # от порога вглубь, вправо по экрану, вверх
JR, JL_ = Vector((-2.27, 2.93, 0)), Vector((-2.27, 2.0, 0))  # косяки
name = {'L': 'Lunokhod', 'K': 'Comet'}[ID]; R, glows = bring(name); g = Rig(R); K_ = {'L': 1.12, 'K': 1.0}[ID]
guest = D.collections.new('guest'); 
for c in [c for c in D.collections if c.name.startswith(name)]: [guest.objects.link(o) for o in c.objects if o.name not in guest.objects]
[guest.objects.link(o) for o in glows if o.name not in guest.objects]
nz = lambda t, k, s=0: sin(t * k + s) * .6 + sin(t * k * 1.73 + s * 2.1) * .4
def frames(): return [i / FPS for i in range(int(5.2 * FPS) + 1)] + [T1 - .2 + i / FPS for i in range(int((LOOP + .4) * FPS) + 1)]
if ID == 'L':
    DI = [(0, 1.62), (.5, 1.32), (1, 1.28), (2.0, 1.05), (2.4, 1.0), (3.6, .84), (4.0, .8), (5, .7)]; SI = [(0, .34), (.6, .16), (2.4, .06), (5, 0)]; YW = [(0, -34), (.6, -10), (2.4, -4), (5, 0)]
    WA = [(0, 4), (.5, -3), (1, 0), (2, 6), (2.4, 10), (3.6, 20), (3.9, 14), (4.4, 26), (5, 34, 1.6)]; CH = [(0, 4), (.5, -2), (2, 8), (3.6, 14), (3.9, 8), (5, 20)]; TW = [(0, -18), (.55, -12), (.9, 4), (2.4, -10), (3.6, -4), (5, 8)]
    LOOK = [(0, 0.), (.5, 0.), (.86, 1.), (5, 1.)]; TI = [(0, 6), (.5, 4), (.9, -12), (1.9, 20), (2.1, 22), (3.5, -16), (3.66, -30), (3.8, 14), (4.2, 18), (5, 32)]
    GR = [(1.92, 0.), (2.3, 1., 1.6), (5, 1.)]; RE = [(3.9, 0.), (4.5, .45), (5, 1.)]; LA = [(0, .35), (.4, .25), (.6, .9), (.66, .3), (.74, 1.1), (2, .9), (3.5, 1.), (3.62, .2), (3.68, 1.2), (3.74, .4), (3.84, 1.2), (5, 1.6)]
    pd = None; roll = 0.
    for t in frames():
        w = t > 6; a = (t - T1) / LOOP * 2 * pi; f = t * FPS; g.reset()
        d, s, yw = (.74, .02, -2) if w else (tr(DI, t), tr(SI, t), tr(YW, t)); n_ = (lambda k, q=0: sin(a * k + q)) if w else (lambda k, q=0: nz(t, k * 2.2, q))
        g.place(Matrix.Translation(P(d, s, 0)) @ Matrix.Rotation(YAW + math.radians(yw), 4, 'Z') @ Matrix.Scale(K_, 4))
        wa, ch, tw, lk, ti, gr, re = (16 + 2.2 * n_(1), 6 + 1.6 * n_(1, .8), 5 * n_(1, 1.9), 1., 12 * n_(1, .5) + 5, 1., .12) if w else (tr(WA, t), tr(CH, t) + 1.4 * n_(1), tr(TW, t), tr(LOOK, t), tr(TI, t) + 1.5 * n_(1.4, 1), tr(GR, t), tr(RE, t))
        g.turn('waist', (0, 0, 1), tw * .5); g.turn('waist', (1, 0, 0), wa); g.turn('chest', (0, 0, 1), tw * .5); g.turn('chest', (1, 0, 0), ch); g.turn('chest', (0, 1, 0), 2.5 * n_(1, 2)); g.turn('neck', (1, 0, 0), -.35 * (wa + ch))
        away = P(d - .3, 1.5, 1.2); g.face('helmet', (0, -1, 0), g.inv(away.lerp(EYE, lk)), ti)
        # левая хватается за косяк, правая висит, потом тянется
        free = g.inv(P(d - .28, s + .52, .86 + .03 * n_(1.1))); grip = g.inv(JR + Vector((.015, -.02, 1.36 + (.02 * n_(1) if w else 0)))); TL = free.lerp(grip, gr) + Vector((0, 0, .22 * sin(pi * gr) * (gr < 1)))
        hang = P(d - .3, s - .5, .74 + .02 * n_(1, 2)); out = P(-.42, -.2, 1.3); TR = g.inv(hang.lerp(out, re) + Vector((0, 0, .12 * sin(pi * re))))
        g.ik('upper_arm.L', 'forearm.L', TL, Vector((.8, .25, -.5))); hl = Vector((.0, -.35, -.93)).lerp(Vector((-.75, -.6, .3)), gr).normalized(); g.aim('hand.L', hl); fan(g, 'L', hl, .35 + .75 * gr + .06 * n_(1.6), 1.05 - .45 * gr)
        g.ik('upper_arm.R', 'forearm.R', TR, Vector((-.8, .3, -.6))); hr = Vector((.05, -.35, -.93)).lerp(Vector((.12, -.95, .28)), sm(0, .8, re)).normalized(); g.aim('hand.R', hr); fan(g, 'R', hr, .55 - .35 * re + .1 * n_(1.3, 1), .8 + .4 * re)
        if pd is not None and not w: roll += (pd - d) / (.25 * K_)
        pd = d; [g.turn(f'wheel_{n}.{q}', (1, 0, 0), math.degrees(roll) % 360) for n in (1, 2, 3) for q in 'LR']
        for i, n in enumerate(('rag_front_1.L', 'rag_front_1.R', 'rag_back_1.L', 'rag_back_1.R')): g.turn(n, (1, 0, 0), 6 * n_(1, i) - .4 * (wa + ch))
        g.key(f, lamp=(1.05 + .15 * n_(1) if w else tr(LA, t)) * 1.25)
else:
    DI = [(0, 1.75), (.5, 1.45), (2.0, 1.12), (2.4, 1.02), (3.6, .72), (4, .7), (5, .5)]; SI = [(0, .4), (.7, .12), (2.4, 0), (5, 0)]; UP = [(0, .0), (2.2, .06), (3.5, .5), (3.7, .46), (5, .66)]
    PI_ = [(0, 14), (.6, 4), (2, -8), (2.4, -2), (3.6, -14), (3.8, 2), (5, -8)]; RO = [(0, -10), (.55, 8), (.85, -9), (2, 7), (2.4, -10), (3.6, 10), (3.8, -8), (5, 5)]; YW = [(0, -30), (.7, -8), (5, 0)]
    JO = [(0, 2), (1.9, 4), (2.4, 12), (3.4, 28), (3.62, 32), (3.74, 1, 1.5), (3.95, 6), (5, 34)]; JT = [(0, 0), (2.4, -3), (3.6, -10), (3.74, 0, 1.5), (5, -12)]; GR = [(1.95, 0.), (2.32, 1., 1.6), (5, 1.)]
    E1 = [(.45, 0), (.56, .9), (.62, .3), (.7, 1.), (5, 1.4)]; E2 = [(.62, 0), (.76, 1.), (5, 1.4)]; EM = [(.8, 0), (.93, 1.2), (1.05, .7), (3.6, .9), (3.75, 1.5), (4, .9), (5, 1.4)]; BR = lambda t: -(160 * t + 420 * max(0, t - 2.4) ** 2)
    for t in frames():
        w = t > 6; a = (t - T1) / LOOP * 2 * pi; f = t * FPS; g.reset(); n_ = (lambda k, q=0: sin(a * max(1, round(k)) + q)) if w else (lambda k, q=0: nz(t, k * 2.2, q))
        d, s, up, yw = (.56, 0, .74 + .015 * n_(1), 0) if w else (tr(DI, t), tr(SI, t), tr(UP, t), tr(YW, t)); st = 0 if w else .03 * abs(sin(t * 5.2)) * (1 - sm(2, 2.6, t)); root = P(d, s, up + st)
        g.place(Matrix.Translation(root) @ Matrix.Rotation(YAW + math.radians(yw), 4, 'Z') @ Matrix.Scale(K_, 4)); inv = g.inv
        g.turn('body', (0, 1, 0), (6 * n_(1, 1) if w else tr(RO, t)) + 2 * n_(1.4)); g.turn('body', (1, 0, 0), (-6 + 3 * n_(1)) if w else tr(PI_, t) + 1.5 * n_(1))
        g.local('jaw_upper', (-5 + 2 * n_(1)) if w else tr(JT, t)); g.local('jaw_lower', max(0, (14 + 9 * n_(1, 2)) if w else tr(JO, t) + 1.2 * n_(5) * sm(2.4, 3, t))); g.local('brush', (-360 * (t - T1) / LOOP if w else BR(t)) % 360, (0, 1, 0))
        for i in range(1, 14): [g.local(f'cable_{i:02d}_{j}', 4.5 * n_(1.3, i * 1.7 - j * .6) + (3 if w else 5 * sm(2.4, 4.5, t))) for j in range(1, 6)]
        for i in range(1, 7): [g.local(f'cable_long_{i}_{j}', 6 * n_(1.6, i * 1.3 - j * .7) + (-6 if j < 3 else 0) * sm(2.4, 3.6, 9 if w else t)) for j in range(1, 9)]
        gr = 1. if w else tr(GR, t); step = lambda q: 0 if w or t > 2.2 else max(0, sin(t * 5.2 + q)) * .16
        for q, e in (('L', 1), ('R', -1)):  # локоть над телом, дальше вниз до пола; левая — на косяк
            foot = P(d - .34, s + e * .62, .12 + step(0 if e > 0 else pi)); tgt = inv(foot.lerp(JR + Vector((.03, -.03, 1.12)), gr) if e > 0 else foot.lerp(P(.02, -.4, .5 + (.02 * n_(1) if w else 0)), gr)); A = g.head('upper_arm.' + q); mid = A.lerp(tgt, .42) + Vector((e * .32, .0, .34 * (1 - .5 * gr)))
            g.aim('upper_arm.' + q, mid - A); b = g.head('forearm.' + q); g.aim('forearm.' + q, tgt - b); 
            if 'lower_arm.' + q in g.par: g.aim('lower_arm.' + q, tgt - g.head('lower_arm.' + q))
            g.aim('hand.' + q, (tgt - g.head('hand.' + q)).normalized() + Vector((-e * .5, -.3, 0)) * gr); [g.local(f'claw_{i}_1.{q}', 10 * n_(1.6, i + e) + 16 * gr) for i in range(1, 6) if f'claw_{i}_1.{q}' in g.par]
        g.key(f, eyes_small1=1.2 + .2 * n_(1) if w else tr(E1, t), eyes_small2=1.2 + .2 * n_(1, 2) if w else tr(E2, t), eyes_main=1.1 + .25 * n_(1, 1) if w else tr(EM, t))
g.bake(); print(f'позы {time.time() - t0:.0f} с', flush=True)
# ---------- свет: коридор бьёт в спину и даёт кант, из комнаты достаёт лампа ----------
def only(o, free=False):
    o.light_linking.receiver_collection = guest
    if free: o.light_linking.blocker_collection = guest
    return o
G = lambda x, y, z: Vector((x, z, y)); hk = {'L': 1., 'K': 1.5}[ID]
key_ = only(Lt('AREA', G(-.5, 1.75, .9), '#ffbd7c' if lamp else '#6f95e0', (34 if lamp else 9) * hk, .3, P(.4, 0, 1.2)), True); fill = only(Lt('AREA', G(-.35, 1.1, .25), '#ffc896' if lamp else '#7fa2e4', (12 if lamp else 6) * hk, .4, P(.5, 0, .8)), True)
rA = only(Lt('AREA', G(-3.85, 2.75, 3.2), '#a8cbe0', 30 if lamp else 20, .35, P(.8, 0, 1.2))); rB = only(Lt('AREA', G(-2.6, 2.7, 4.3), '#8fb6d8', 26 if lamp else 18, .35, P(.7, 0, 1.2))); fl = Lt('AREA', G(-3.7, 1.7, 4.1), '#9dbcc6', 9 if lamp else 5, .4, G(-2.9, 0, 3.0))
straight(); fast.lighten(float(os.environ.get('DET', '4'))); fast.quality(S0, SPP); r = S0.render; r.engine = 'CYCLES'; r.fps = FPS; r.use_motion_blur = os.environ.get('MB', '1') == '1'; r.motion_blur_shutter = .7; r.film_transparent = False; S0.view_settings.exposure = .72 if lamp else 1.2
RW, H = booth.RW, booth.H; x0, y0, x1, y1 = 46, 328, 228, 832; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_min_y, r.border_max_x, r.border_max_y = (x0 + 140) / RW, 1 - y1 / H, (x1 + 140) / RW, 1 - y0 / H; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB'
d = f'{HERE}/out/' + os.environ.get('TAG', 'door_d'); os.makedirs(d, exist_ok=True); print(f'сцена за {time.time() - t0:.0f} с, {r.resolution_x}x{r.resolution_y}', flush=True)
for i in [i for q in FR.split(',') for i in (range(int(q.split('-')[0]), int(q.split('-')[1]) + 1) if '-' in q else [int(q)])]:
    p = f'{d}/{ID}_{MODE}_{i:02d}.png'
    if os.environ.get('SKIP') == '1' and os.path.exists(p): continue
    q = MOM[i] * FPS; S0.frame_set(int(q), subframe=q - int(q)); r.filepath = p; t = time.time(); bpy.ops.render.render(write_still=True); print(time.strftime('%X'), f'{ID} {MODE} {i}: {time.time() - t:.1f} с', flush=True)
print('ГОТОВО', flush=True)
