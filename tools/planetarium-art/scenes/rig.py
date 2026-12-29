# Скелет в чистой математике: позы считаются без пересчёта сцены, ключи пишутся разом
import bpy, math
from mathutils import Vector, Matrix, Quaternion
sin, cos, pi = math.sin, math.cos, math.pi
sm = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, (t - a) / (b - a))))
def tr(K, f):  # плавная кривая по ключам (момент, значение, степень разгона): число или вектор
    if f <= K[0][0]: return K[0][1]
    if f >= K[-1][0]: return K[-1][1]
    i = next(i for i in range(len(K) - 1) if K[i][0] <= f <= K[i + 1][0]); (a, p), (b, q) = K[i][:2], K[i + 1][:2]; u = (f - a) / (b - a); e = K[i + 1][2] if len(K[i + 1]) > 2 else 0; u = u ** e if e else u * u * (3 - 2 * u)
    return p + (q - p) * u if not isinstance(p, tuple) else tuple(x + (y - x) * u for x, y in zip(p, q))
class Rig:
    def __init__(self, o):
        self.o = o; self.bones = [b.name for b in o.data.bones]; self.par = {b.name: b.parent.name if b.parent else None for b in o.data.bones}; self.len = {b.name: b.length for b in o.data.bones}
        self.rest = {b.name: b.matrix_local.copy() for b in o.data.bones}; self.loc = {n: (self.rest[self.par[n]].inverted() @ self.rest[n] if self.par[n] else self.rest[n].copy()) for n in self.bones}; self.iloc = {n: m.inverted() for n, m in self.loc.items()}
        self.keys = {n: [] for n in self.bones}; self.obj = []; self.props = {}; self.W = Matrix(); self.reset()
        if o.animation_data: o.animation_data_clear()
        o.rotation_mode = 'QUATERNION'
        for b in o.pose.bones: b.rotation_mode = 'QUATERNION'; b.matrix_basis.identity()
    def reset(self): self.basis = {n: Matrix() for n in self.bones}; self.c = {}
    def M(self, n):  # поза кости
        m = self.c.get(n)
        if m is None: p = self.par[n]; m = (self.M(p) @ self.loc[n] if p else self.loc[n]) @ self.basis[n]; self.c[n] = m
        return m
    def set(self, n, m): p = self.par[n]; self.basis[n] = self.iloc[n] @ (self.M(p).inverted() @ m if p else m); self.c = {}
    def head(self, n): return self.M(n).to_translation()
    def tail(self, n): return self.M(n) @ Vector((0, self.len[n], 0))
    def spin(self, n, q): h = self.head(n); self.set(n, Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ self.M(n))
    def turn(self, n, ax, deg):  # вокруг оси персонажа
        if abs(deg) > .001: self.spin(n, Quaternion(Vector(ax), math.radians(deg)))
    def local(self, n, deg, ax=(1, 0, 0)): self.basis[n] = self.basis[n] @ Quaternion(Vector(ax), math.radians(deg)).to_matrix().to_4x4(); self.c = {}
    def aim(self, n, d, k=1.): q = (self.tail(n) - self.head(n)).rotation_difference(Vector(d)); self.spin(n, Quaternion().slerp(q, k) if k < 1 else q)
    def face(self, n, front, target, roll=0.):  # повернуть кость так, чтобы её передняя сторона смотрела в точку
        m = self.M(n); mid = m @ Vector((0, self.len[n] / 2, 0)); d = (target - mid).normalized(); cur = (m.to_3x3() @ (self.rest[n].to_3x3().inverted() @ Vector(front))).normalized(); self.spin(n, cur.rotation_difference(d))
        if roll: self.spin(n, Quaternion(d, math.radians(roll)))
    def ik(self, up_, lo, T, pole, reach=.995):
        A = self.head(up_); a, b = self.len[up_], self.len[lo]; v = T - A; L = min(v.length, (a + b) * reach); L = max(L, abs(a - b) + .01); n = v.normalized(); c = max(-1, min(1, (a * a + L * L - b * b) / (2 * a * L))); q = (pole - n * pole.dot(n)).normalized()
        self.aim(up_, A + n * a * c + q * a * math.sqrt(1 - c * c) - A); self.aim(lo, A + n * L - self.head(lo))
    def place(self, m): self.W = m.copy()
    def inv(self, p): return self.W.inverted() @ p
    def key(self, f, **props):
        self.obj.append((f, *self.W.decompose()[:2]))
        for n in self.bones: l, q, _ = self.basis[n].decompose(); self.keys[n].append((f, l, q))
        for k, v in props.items(): self.props.setdefault(k, []).append((f, float(v)))
    def bake(self):
        o = self.o; act = bpy.data.actions.new(o.name + '_сцена'); o.animation_data_create(); o.animation_data.action = act; sl = act.slots.new('OBJECT', o.name); o.animation_data.action_slot = sl; bag = act.layers.new('l').strips.new(type='KEYFRAME').channelbag(sl, ensure=True)
        def curve(path, i, F, vals):
            c = bag.fcurves.new(path, index=i); c.keyframe_points.add(len(F)); c.keyframe_points.foreach_set('co', [x for p in zip(F, vals) for x in p]); c.keyframe_points.foreach_set('interpolation', [1] * len(F)); c.update()
        def quats(L):
            out = []; p = None
            for q in L:
                q = q.copy(); 
                if p and p.dot(q) < 0: q.negate()
                out.append(q); p = q
            return out
        F = [k[0] for k in self.obj]; [curve('location', i, F, [k[1][i] for k in self.obj]) for i in range(3)]; Q = quats([k[2] for k in self.obj]); [curve('rotation_quaternion', i, F, [q[i] for q in Q]) for i in range(4)]
        for n, K in self.keys.items():
            Q = quats([k[2] for k in K]); base = f'pose.bones["{n}"].'
            if any(q.rotation_difference(Quaternion()).angle > 1e-5 for q in Q): [curve(base + 'rotation_quaternion', i, F, [q[i] for q in Q]) for i in range(4)]
            if any(k[1].length > 1e-6 for k in K): [curve(base + 'location', i, F, [k[1][i] for k in K]) for i in range(3)]
        for k, K in self.props.items(): curve(f'["{k}"]', 0, [x[0] for x in K], [x[1] for x in K])
def fan(rig, s, hd, claw, spread, pre='', order=(('index', -.32), ('middle', -.08), ('ring', .14), ('pinky', .36), ('thumb', -.75)), n=3, back=.25):  # пальцы: растопырить и согнуть крючьями
    hd = Vector(hd).normalized(); side = hd.cross(Vector((0, 0, 1)) if abs(hd.z) < .85 else Vector((0, 1, 0))).normalized(); pn = side.cross(hd).normalized() * -1; sg = 1 if s == 'L' else -1
    for f, a in order:
        for j in range(1, n + 1):
            b = f'{f}_{j}.{s}'
            if b in rig.par: g = claw * (j - 1) * .85 - (back if j == 1 else 0) * (1 - claw); rig.aim(b, (hd * cos(g) + pn * sin(g) + side * a * sg * spread * (1 if j == 1 else .6)).normalized())
