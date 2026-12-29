// Проигрыш: свет гаснет, в темноте кто-то подходит вплотную, бьёт по экрану, и камера падает на пол. Бьют все по-разному, у каждого три своих удара.
// Сцена — список шагов: d секунд, start один раз, run и draw каждый кадр, tap — что делает касание.
import { A } from './assets.js';
import { clamp, ease, lerp, glow, rng } from './paint.js';
import { VOICE } from './story.js';
import { hasFile } from './sound.js';
import { lost } from './after.js';
import { actor, stand } from './actors.js';
import { Figure, paint, turn } from './alive.js';
import { hasFilm, filmStep, cue } from './films.js';

const R = Math.random, between = (a, b) => a + R() * (b - a), SX = s => (s === 'left' ? -1 : 1), { sin, cos, abs, max, min, PI } = Math;

export class Scene {
  constructor(env, steps, { skip = false, kind = '' } = {}) { Object.assign(this, { env, steps, skip, kind, i: -1, t: 0, over: false }); this.next(); }
  next(rest = 0) { this.i++; this.t = rest; const s = this.steps[this.i]; if (!s) { this.finish(); return; } s.start?.(); }
  finish() { if (this.over) return; this.over = true; this.done = true; }
  get step() { return this.steps[this.i]; }
  update(dt) { if (this.over) return; this.t += dt; const s = this.step; s.run?.(clamp(this.t / s.d), this.t, dt); if (!this.over && this.t >= s.d) this.next(this.t - s.d); }
  draw() { this.step?.draw?.(clamp(this.t / this.step.d), this.t); }
  tap() { const s = this.step; if (!s || this.over) return; if (s.tap) s.tap(); else if (this.skip) { this.env.sound.stopAll(); this.finish(); } }
}
const black = (env, a = 1) => { const { g, pw, ph } = env; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(0, 0, pw, ph); };
// картинка на весь экран без сетки: обрезаем по краям, не сжимаем; f — какая точка рисунка в центре
function full(env, img, { zoom = 1, f = [0.5, 0.5], dx = 0, dy = 0, rot = 0, a = 1 } = {}) { const { g, pw, ph } = env, w = 720, h = 1280, k = max(pw / w, ph / h) * zoom; g.save(); g.globalAlpha = a; g.translate(pw / 2 + dx * pw, ph / 2 + dy * ph); g.rotate(rot); g.scale(k, k); g.drawImage(img, -w * f[0], -h * f[1], w, h); g.restore(); }
// пока записи нет, фразу показываем и текстом
const speak = (env, name, o) => { env.sound.gate = true; env.sound.play(name, { vary: false, ...o }); env.caption('[шёпот]'); if (!hasFile(name)) env.line(VOICE[name]); };

// ---------- трещины на экране ----------
function crack(sheet, x, y, size, seed) {
  const g = sheet.getContext('2d'), r = rng(seed), W = sheet.width, H = sheet.height, L = max(W, H) * size, n = 11 + Math.floor(r() * 5), rays = []; g.lineJoin = 'round';
  for (let i = 0; i < n; i++) { let a = (i / n) * 6.283 + (r() - 0.5) * 0.4, px = x, py = y; const pts = [[x, y]], far = L * (0.25 + r() ** 1.6 * 0.95); for (let d = 0; d < far;) { const s = L * (0.02 + r() * 0.06); a += (r() - 0.5) * 0.42; px += cos(a) * s; py += sin(a) * s; d += s; pts.push([px, py]); } rays.push(pts); }
  const line = (pts, w, a) => { for (const [o, c, k] of [[1.6, `rgba(0,0,0,${a * 0.8})`, 1.7], [-0.8, `rgba(190,215,235,${a})`, 1]]) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); pts.forEach(([a0, b0], i) => (i ? g.lineTo(a0 + o, b0 + o) : g.moveTo(a0 + o, b0 + o))); g.stroke(); } }, u = W / 390;
  for (const p of rays) for (let i = 1; i < p.length; i++) line([p[i - 1], p[i]], u * (1.5 * (1 - i / p.length) + 0.35), 0.75 * (1 - (i / p.length) * 0.6));
  for (let q = 1; q < 5; q++) for (let i = 0; i < n; i++) { if (r() < 0.32) continue; const a = rays[i][q + (r() < 0.3 ? 1 : 0)], b = rays[(i + 1) % n][q]; if (a && b) line([a, [(a[0] + b[0]) / 2 + (r() - 0.5) * 9 * u, (a[1] + b[1]) / 2 + (r() - 0.5) * 9 * u], b], u * 0.7, 0.5); } // кольца вокруг удара
  g.fillStyle = 'rgba(205,225,240,.10)'; for (let i = 0; i < n; i++) if (r() < 0.45) { const a = rays[i], b = rays[(i + 1) % n], q = 1 + Math.floor(r() * 3); if (a[q + 1] && b[q + 1]) { g.beginPath(); for (const [px, py] of [a[q], a[q + 1], b[q + 1], b[q]]) g.lineTo(px, py); g.fill(); } } // осколки ловят свет
  const c = g.createRadialGradient(x, y, 0, x, y, L * 0.05); c.addColorStop(0, 'rgba(235,245,250,.75)'); c.addColorStop(1, 'rgba(200,220,235,0)'); g.fillStyle = c; g.fillRect(x - L * 0.05, y - L * 0.05, L * 0.1, L * 0.1);
}

// ---------- общая сцена удара ----------
// где стоит гость, когда он уже вплотную: высота рисунка и верх, в долях экрана
const CLOSE = { lunokhod: (w, h) => [h * 1.62, -h * 0.12], comet: (w, h) => { const k = w / 470; return [720 * k, h * 0.4 - 320 * k]; }, eclipse: (w, h) => [h * 1.75, -h * 0.02] };
const FACES = { lunokhod: 'lunokhod', comet: 'kometa', eclipse: 'zatmenie' };
class Attack {
  constructor(env, who, side, calm) { Object.assign(this, { env, who, sx: SX(side), calm, art: actor(who), face: new Figure(FACES[who]), t: 0, shake: 0, push: [0, 0], lit: 0, sheet: null, snap: null, seed: Math.floor(R() * 900) }); this.art.mode = 'rush'; this.art.side = -this.sx; this.art.reduce = calm; this.art.update(0.016); }
  tick(dt) { this.t += dt; this.art.update(dt); this.face.t += dt; this.shake = max(0, this.shake - dt * 3.4); }
  // удар пришёлся: трещины, толчок, грохот
  hit(x, y, k = 1, glass = true) {
    const { env } = this, { pw, ph, sound } = env; this.shake = 1; this.push = [(x - 0.5) * -0.12, (y - 0.4) * -0.08 + 0.05 * k]; sound.slam(k, glass); env.buzz('heavy'); if (!glass) return;
    if (!this.sheet) { this.sheet = document.createElement('canvas'); this.sheet.width = pw; this.sheet.height = ph; } crack(this.sheet, x * pw, y * ph, 0.55 + 0.25 * k, (this.seed += 37));
  }
  begin() { const { env } = this, s = this.shake ** 2 * (this.calm ? 0.15 : 1); black(env); const { g, pw, ph } = env; g.save(); g.translate(pw / 2 + (this.push[0] * s + sin(this.t * 91) * 0.018 * s) * pw, ph / 2 + (this.push[1] * s + cos(this.t * 77) * 0.014 * s) * ph); g.rotate(sin(this.t * 63) * 0.03 * s); g.translate(-pw / 2, -ph / 2); }
  end() { const { g } = this.env; g.restore(); this.glass(); }
  glass(a = 1) { if (!this.sheet) return; const { g } = this.env; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.drawImage(this.sheet, 0, 0); g.globalAlpha = 1; }
  // гость во весь экран; k — сколько на него света, go — как далеко потянулся
  body(k, { go = 0, zoom = 1, dx = 0, dy = 0 } = {}) {
    const { g, pw, ph } = this.env, [h, y] = CLOSE[this.who](pw, ph), a = this.art; a.go = go; g.save(); g.translate(pw / 2 + dx * pw, ph * 0.42 + dy * ph); g.scale(zoom, zoom); g.translate(-pw / 2, -ph * 0.42);
    if (k > 0.05) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, pw / 2, ph * 0.4, max(pw, ph) * 0.6, '#2c3f55', 0.3 * k); g.restore(); }
    stand(g, a, pw / 2, y, h, { light: { amb: [0.34 * k, 0.31 * k, 0.3 * k], key: [1.25 * k, 0.86 * k, 0.5 * k], dir: [this.sx * 0.35, 0.55, 0.62], rim: [0.1 + 0.12 * k, 0.14 + 0.17 * k, 0.2 + 0.24 * k].map(v => v * min(1, 0.12 + k)), hot: 0.35 + 1.1 * k, edge: 1 }, fine: 0.8 }); g.restore();
  }
  // крупный план на живой сетке; o — раскрыт, k — дрожь
  near(name, { o = 0, k = 1, zoom = 1.18, dx = 0, dy = 0, rx = 0, ry = 0, rz = 0, a = 1, light = 1, split = 0, under = null } = {}) {
    const { env, face: F } = this, { g, pw, ph } = env, q = max(pw / 720, ph / 1280) * zoom, t = this.t, j = this.calm ? 0 : k; F.o = o; F.k = j; turn(F, { rx: rx + sin(t * 37) * 0.05 * j, ry: ry + sin(t * 43 + 1) * 0.07 * j, rz: rz + sin(t * 31 + 2) * 0.035 * j, x: sin(t * 53) * 9 * j, y: cos(t * 47) * 11 * j });
    g.save(); g.globalAlpha *= a; g.translate(pw / 2 + dx * pw, ph / 2 + dy * ph); g.scale(q, q); g.translate(-360, -640); const L = { amb: [0.95 * light, 0.95 * light, 0.95 * light], key: [0.5 * light, 0.46 * light, 0.4 * light], dir: [0.2, 0.3, 0.9], rim: [0, 0, 0], hot: 0.3 };
    if (!paint(g, F, [...(under ? [[under]] : []), [name, 1]], [360 - pw / q / 2 - (dx * pw) / q, 640 - ph / q / 2 - (dy * ph) / q, pw / q, ph / q], { light: L, face: FACES[this.who], cam: { x: 360, y: 640, d: 1150 }, split: this.calm ? 0 : split, mess: this.who === 'lunokhod' ? 0.5 : 0 })) { g.restore(); full(env, A.scare[name], { zoom: zoom * (1 + o * 0.15), dx: dx + sin(t * 53) * 0.012 * j, dy: dy + cos(t * 47) * 0.01 * j, rot: rz, a }); return; }
    g.restore();
  }
  // кулак, лапа или ладонь летит в экран: p 0..1 от замаха до стекла
  limb(name, p, { from, to, s = [0.2, 1.7], rot = [0, 0], flip = 1, k = 1, blur = 4 }) {
    const { g, pw, ph } = this.env, im = A.set[name]; if (!im) return; const at = q => { const e = q ** 2.4; return [lerp(from[0], to[0], q ** 1.3) * pw, lerp(from[1], to[1], q ** 1.3) * ph, lerp(s[0], s[1], e) * pw * 1.05, lerp(rot[0], rot[1], q)]; };
    for (let i = p < 1 && !this.calm ? blur : 0; i >= 0; i--) { const q = clamp(p - i * 0.045), [x, y, w, r] = at(q); g.save(); g.globalAlpha *= (i ? 0.26 : 1) * clamp(p * 5); g.translate(x, y); g.rotate(r); g.scale(flip, 1); g.drawImage(im, -w / 2, -w / 2, w, w); g.restore(); }
    if (k < 1) { g.save(); g.fillStyle = `rgba(0,0,0,${1 - k})`; g.fillRect(-pw, -ph, pw * 3, ph * 3); g.restore(); }
  }
  // камера летит на пол: комната заваливается набок, за ней поднимается вид с пола
  fall(p, spin) {
    const { env, sx } = this, { g, pw, ph } = env, full81 = (81 * PI) / 180, n = this.calm ? 0 : 3; black(env);
    for (let i = n; i >= 0; i--) {
      const u = clamp(p - i * 0.035), e = ease(u) ** 1.2, r = sx * e * (full81 + spin * 2 * PI), mix = clamp((u - 0.42) / 0.26); g.save(); g.globalAlpha = i ? 0.34 : 1; g.translate(pw / 2, ph / 2);
      if (mix < 1 && this.snap) { g.save(); g.rotate(r); const z = 1.25 + e * 0.9; g.scale(z, z); g.translate(0, -u * u * ph * 0.75); g.drawImage(this.snap, -pw / 2, -ph / 2, pw, ph); g.restore(); }
      if (mix > 0) { g.globalAlpha *= mix; const f = r - sx * (full81 + spin * 2 * PI), dy = (1 - e) * 0.22, k0 = max(pw / 9, ph / 16), C = abs(Math.cos(f)), Q = abs(sin(f)); g.rotate(f); this.ground(dy, max(1.5 - 0.42 * e, (pw * C + ph * Q) / (9 * k0), (pw * Q + ph * C + 2 * dy * ph) / (16 * k0)) * 1.02); } // пол закрывает экран при любом повороте
      g.restore();
    }
    this.glass();
  }
  // вид с пола, начало координат в центре экрана
  ground(dy, zoom, dx = 0) { const { g, pw, ph } = this.env, im = A.set.floor; if (!im) return; const k = max(pw / 9, ph / 16) * zoom, w = 9 * k, h = 16 * k; g.save(); g.scale(this.sx, 1); g.drawImage(im, -w / 2 + dx * pw, -h / 2 + dy * ph, w, h); g.restore(); }
}

// удары: какой замах, куда приходится, чем закончится. sx — с какой стороны пришёл
const LIMB = (name, o) => ({ limb: name, ...o });
const BLOWS = {
  lunokhod: [
    sx => ({ blows: [LIMB('fist', { from: [0.5 - sx * 0.42, 0.95], to: [0.5, 0.44], s: [0.3, 1.75], rot: [sx * 0.9, sx * 0.08], flip: sx })] }), // прямой кулаком
    sx => ({ blows: [LIMB('fist', { from: [0.18, -0.35], to: [0.34, 0.36], s: [0.5, 1.45], rot: [-1.1, -0.25] }), LIMB('fist', { from: [0.9, -0.4], to: [0.66, 0.54], s: [0.5, 1.7], rot: [1.1, 0.22], flip: -1 })], spin: 0 }), // молотит сверху двумя
    sx => ({ blows: [{ head: 1, at: [0.44, 0.4] }, { head: 1, at: [0.56, 0.5] }] }), // бьёт шлемом
  ],
  comet: [
    sx => ({ blows: [LIMB('claw', { from: [0.5 + sx * 1.05, 0.12], to: [0.46, 0.5], s: [0.7, 1.7], rot: [sx * 1.4, -sx * 0.35], flip: sx })], spin: 1 }), // лапой наотмашь, камера кувыркается
    sx => ({ blows: [{ bite: 1, at: [0.5, 0.3], d: 0.34 }, { bite: 1, at: [0.42, 0.72], d: 0.3 }] }), // кусает и треплет
    sx => ({ cables: 0.42, blows: [LIMB('claw', { from: [0.5, -0.6], to: [0.52, 0.4], s: [0.6, 2.0], rot: [0.7, 0.1] })], drag: 1 }), // опутывает кабелями, придавливает и тащит
  ],
  eclipse: [
    sx => ({ blows: [LIMB('palm', { from: [0.5 - sx * 0.12, 0.72], to: [0.5, 0.47], s: [0.12, 2.5], rot: [sx * 0.3, 0], d: 0.3, grip: 0.34 })] }), // накрывает ладонью и сжимает
    sx => ({ face: 0.62, blows: [LIMB('palm', { from: [0.5, 1.5], to: [0.5, 0.55], s: [1.2, 2.2], rot: [0.2, 0] })] }), // раскрывает лицо и толкает
    sx => ({ blows: [LIMB('palm', { from: [0.5 - sx * 1.1, 0.4], to: [0.5 + sx * 0.12, 0.45], s: [1.1, 1.75], rot: [-sx * 1.3, sx * 0.25], flip: sx }), LIMB('palm', { from: [0.5 + sx * 1.1, 0.7], to: [0.44, 0.56], s: [1.1, 1.75], rot: [sx * 1.3, -sx * 0.25], flip: -sx })], fake: true }), // пощёчины с двух сторон
  ],
};
// что слышно в темноте, пока он идёт
const COME = {
  lunokhod(env, sx) { env.sound.play('wheel_creak', { side: sx, gain: 0.8, rate: 1.35 }); env.sound.play('wheel_creak', { side: sx * 0.3, gain: 1, delay: 0.32, rate: 1.5 }); env.caption(`[колёса ${sx < 0 ? 'слева' : 'справа'}]`); },
  comet(env, sx) { env.sound.play('cable_drag', { side: sx, gain: 0.9, rate: 1.5 }); env.sound.play('cable_drag', { side: 0, gain: 1, delay: 0.34, rate: 1.9 }); env.caption(`[кабели ${sx < 0 ? 'слева' : 'справа'}]`); },
  eclipse(env, sx) { env.sound.play('bare_step', { side: sx, gain: 0.7 }); env.sound.play('bare_step', { side: sx * 0.4, gain: 0.9, delay: 0.3 }); speak(env, 'move_over', { side: -sx, back: 0.5, gain: 0.8 }); },
};
// кабель вползает вдоль себя: конец с медью идёт от края экрана к цели, хвост тянется за ним
const TIP = 62, LONG = 1083;
function cable(g, c, p, t) {
  const im = A.set[`cable_${c.k}`]; if (!im || p <= 0) return; const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], far = Math.hypot(dx, dy), s = max(c.s, (far + 60) / (LONG - TIP)), q = lerp(0.04, 1, 1 - (1 - p) ** 2.2);
  g.save(); g.translate(c.a[0] + dx * q, c.a[1] + dy * q); g.rotate(Math.atan2(dy, dx) + PI / 2 + sin(t * c.v + c.f) * 0.05); g.scale(c.m * s, s); g.drawImage(im, -im.width / 2, -TIP); g.restore();
}
function wraps(w, h) { return Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * 6.283 + between(-0.2, 0.2), far = Math.hypot(w, h) * 0.62, b = a + PI + between(-0.7, 0.7); return { a: [w / 2 + cos(a) * far, h / 2 + sin(a) * far], b: [w / 2 + cos(b) * w * between(0.1, 0.42), h / 2 + sin(b) * h * between(0.08, 0.34)], t0: i * 0.014, s: (w / 390) * between(0.3, 0.6), k: i % 3, m: i % 2 ? -1 : 1, v: between(8, 15), f: R() * 6 }; }); }

// без ролика (выключены вспышки или он не пошёл): три его кадра плавно сменяют друг друга, камера еле заметно подъезжает
const SHOTS = {
  lunokhod: { at: [0, 1.35, 2.9], end: 4.3, cues: [[0.75, 'cry'], [1.35, 'blow'], [1.8, 'land'], [2.1, 'follow'], [2.6, 'wheel', 0.8], [3.4, 'wheel', 1.1]] },
  comet: { at: [0, 1.2, 2.8], end: 4.1, cues: [[0.2, 'drag', 0.7], [0.8, 'cry'], [1.1, 'yank'], [1.6, 'land'], [2, 'drag', 1], [2.5, 'brush', 0.9, 1.1], [2.8, 'growl'], [3.6, 'bite']] },
  eclipse: { at: [0, 1.3, 2.9], end: 4.3, cues: [[0.2, 'jam'], [0.45, 'wind'], [0.9, 'burn', 0.7], [1.9, 'nail', 0.5], [2.6, 'tear', 0.8], [3.3, 'breath', 1], [3.7, 'low']] },
};
const shots = who => { const l = [0, 1, 2].map(i => A.set[`shot_${who}_${i}`]); return l.every(im => im?.width > 1) ? l : null; };
function shotStep(env, who, pics, quick, calm) {
  const { at, end, cues } = SHOTS[who], from = quick ? at[1] - 0.35 : 0, soft = calm ? 0.6 : 0.14; let i = cues.findIndex(c => c[0] >= from);
  return { d: end - from, run(p, t) { while (i < cues.length && from + t >= cues[i][0]) cue(env, who, cues[i++], { quick, speak: (n, o) => speak(env, n, o) }); },
    draw(p, t) { const T = from + t; black(env); pics.forEach((im, n) => { const a = clamp((T - at[n]) / (n ? soft : 0.35)); if (a > 0 && !(T > at[n + 1] + soft)) full(env, im, { a, zoom: 1.02 + 0.035 * (T - at[n]) }); }); const o = clamp((T - end + 0.45) / 0.4); if (o > 0) black(env, o); } };
}
function attack(env, who, { side = 'left', variant = 0, quick = false, seen = false }) {
  const { st, sound } = env, calm = env.reduce, K = new Attack(env, who, side, calm), sx = K.sx, plan = BLOWS[who][variant](sx), steps = [], dark = quick ? 0.42 : who === 'eclipse' ? 0.95 : 0.72, slow = calm ? 1.5 : 1;
  const step = o => { const { run } = o; steps.push({ ...o, run(p, t, dt) { K.tick(dt); run?.(p, t, dt); } }); };
  // 1. свет гаснет: сначала не видно ничего, потом совсем близко загорается то, что горит у него самого
  step({ d: dark, start() { sound.silence(); sound.gate = true; sound.play('lamp_click', { gain: 0.9, vary: false }); sound.play('relay_click', { gain: 0.6, delay: 0.05 }); st.lamp = 0; st.who = { left: [], right: [] }; env.quiet = true; env.live(); env.hud(false); env.bare(true); env.buzz('light'); COME[who](env, sx); },
    draw(p) { K.begin(); const c = clamp((p - 0.45) / 0.55); if (c > 0) K.body(0.06 * c, { zoom: lerp(0.45, 0.8, c * c), dx: sx * 0.22 * (1 - c), dy: 0.05 }); env.g.restore(); } });
  // 2. он уже здесь
  const look = who === 'lunokhod' ? 0.2 : 0.17;
  step({ d: look * slow, start() { sound.hit(who); env.buzz('medium'); }, draw(p) { K.begin(); K.body(calm ? p : 0.35 + 0.65 * abs(cos(p * 4.4)), { go: p, zoom: lerp(0.86, 1.12, ease(p)), dx: sin(K.t * 61) * 0.008 }); K.end(); } });
  if (plan.cables) { let list = null; const all = t => { const { g, pw, ph } = env; list ||= wraps(pw, ph); for (const c of list) cable(g, c, clamp((t - c.t0) / 0.2), K.t); }; plan.over = all; step({ d: plan.cables * slow, start() { sound.play('cable_drag', { gain: 1.1, rate: 2.2 }); }, draw(p, t) { K.begin(); K.body(1, { go: 1, zoom: 1.12 + p * 0.2 }); all(t); K.end(); } }); }
  if (plan.face) step({ d: plan.face * slow, draw(p) { K.begin(); K.near('zatmenie_1', { o: ease(p) * 1.7, k: 0.5 + p, zoom: lerp(1.02, 1.5, p ** 3), split: 0.0016 * p, rz: sin(p * 9) * 0.04 }); K.end(); } });
  // 3. удары
  plan.blows.forEach((B, n) => {
    const reach = (B.head ? 0.16 : B.bite ? B.d * 0.5 : B.d || 0.14) * slow, hold = B.grip || (B.head ? 0.14 : B.bite ? B.d * 0.5 : 0.1), at = B.to || B.at; let done = false;
    step({ d: reach + hold, start() { done = false; if (n) sound.play('metal_scream', { gain: 0.9 }); }, run(p, t) { if (!done && t >= reach) { done = true; K.hit(at[0], at[1], n || plan.blows.length === 1 ? 1.15 : 0.8); } },
      draw(p, t) {
        const q = clamp(t / reach), z = clamp((t - reach) / hold); K.begin();
        if (B.head) { const u = q ** 2.2; K.near('lunokhod_on', { under: 'lunokhod_off', o: 0.4 + u * 0.8, k: 0.6 + z, zoom: lerp(0.62, 1.75, u) - z * 0.42, dy: lerp(-0.12, 0.02, u), rz: sx * (n ? -0.2 : 0.2) * (1 - u), rx: -0.25 * (1 - u), split: z < 1 ? 0.0035 * (1 - z) : 0 }); }
        else if (B.bite) { const open = q < 1 ? 0.2 + 1.15 * sin(min(1, q * 1.25) * PI * 0.5) : max(-0.3, 1.35 - z * 7); K.near(t % 0.16 < 0.08 && !calm ? 'kometa_1' : 'kometa_3', { o: open, k: 0.8 + z, zoom: q < 1 ? lerp(1.06, 0.84, clamp(open / 1.35)) : lerp(0.84, 1.34, ease(clamp(z * 5))), light: 1.25, rz: sin(K.t * 26) * 0.12 * (n ? 1 : 0.4) * (calm ? 0 : 1), dx: n ? sin(K.t * 26) * 0.05 * (calm ? 0 : 1) : 0, split: 0.003 }); }
        else { if (plan.face) K.near('zatmenie_1', { o: 1.7, k: 1, zoom: 1.5 }); else K.body(1, { go: 1, zoom: 1.12 + q * 0.14 }); plan.over?.(9); const s = B.grip ? 1 + z * 0.5 : 1 - z * 0.05; env.g.save(); env.g.translate(at[0] * env.pw, at[1] * env.ph); env.g.scale(s, s); env.g.translate(-at[0] * env.pw, -at[1] * env.ph); K.limb(B.limb, q, { ...B, k: B.grip ? 1 - z * 0.92 : 1 }); env.g.restore(); }
        K.end();
      } });
  });
  // 4. камера летит вниз и бьётся об пол
  step({ d: (plan.spin ? 0.62 : 0.46) * slow, start() { const { g, pw, ph } = env, lamp = st.lamp; st.doors[side] = 0; st.lamp = 0.16; env.booth.draw(g, st); st.lamp = lamp; const c = (K.snap = document.createElement('canvas')); c.width = pw / 2; c.height = ph / 2; c.getContext('2d').drawImage(g.canvas, 0, 0, c.width, c.height); sound.play('wall_scratch', { gain: 0.7, rate: 1.6 }); }, draw(p) { K.fall(p, plan.spin || 0); } });
  // 5. лежим на полу, он наклоняется над нами
  const lie = quick ? 0.75 : who === 'lunokhod' ? 1.5 : 1.25;
  step({ d: lie, start() { K.shake = 1; K.push = [0, 0.1]; sound.slam(0.8, false); sound.thud(); env.buzz('heavy'); K.art.mode = 'door'; K.art.side = sx; if (who === 'lunokhod' && !quick) speak(env, 'follow', { gain: 0.55, delay: 0.15 }); if (plan.drag) sound.play('cable_drag', { gain: 0.9, delay: 0.3 }); },
    draw(p, t) {
      black(env); const { g, pw, ph } = env, b = calm ? 0 : Math.exp(-t * 7) * abs(sin(t * 21)), r = calm ? 0 : Math.exp(-t * 6) * sin(t * 26) * 0.07, pull = plan.drag ? ease(clamp((p - 0.25) / 0.75)) : 0; g.save(); g.translate(pw / 2, ph / 2); g.rotate(r * sx + (plan.drag ? sin(t * 9) * 0.03 * pull : 0)); K.ground(-b * 0.07 + pull * 0.03, 1.08 + pull * 0.35, pull * 0.05); K.over(p, pull); g.restore(); K.glass();
    } });
  // 6. картинка обрывается
  step({ d: calm ? 0.2 : 0.3, start() { sound.play('relay_click', { gain: 0.5 }); }, draw: p => lost(env, p) });
  // есть ролик — всё от удара до обрыва играет он
  let scene = null; const film = !calm && hasFilm(who), pics = shots(who); if (pics) { const s = shotStep(env, who, pics, quick, calm); steps.splice(1, steps.length); step(s); step({ d: 0.2, draw: () => black(env) }); steps[0].draw = () => black(env); steps[0].d = 0.3; }
  if (film) { const rest = steps.splice(1); steps.push(filmStep(env, who, { quick, rest, speak: (n, o) => speak(env, n, o), scene: () => scene })); steps[0].d = who === 'eclipse' ? 0.01 : 0.3; /* у Затмения застывает сама комната, темнота ни к чему */ }
  // пощёчины Затмения: «Сеанс продолжается» оказывается обманом
  if (plan.fake && !quick && !film && !pics) { const last = BLOWS.eclipse[0](sx).blows[0]; let said = false; step({ d: 1.15, start() { K.sheet = null; env.fake(true); }, run(p) { env.letters(clamp((p - 0.6) / 0.4)); }, draw: () => env.sky(1) }); step({ d: 0.42, start() { env.fake(false); sound.hit('eclipse'); }, run(p, t) { if (!said && t > 0.2) { said = true; K.hit(0.5, 0.45, 1.2); } }, draw(p, t) { K.begin(); K.near('zatmenie_1', { o: 0.4 + p * 1.6, k: 1.2, zoom: 1 + p, split: 0.002 }); K.limb('palm', clamp(t / 0.2), { ...last, k: 1 - clamp((t - 0.25) / 0.17) }); K.end(); } }); step({ d: 0.2, draw: () => black(env) }); }
  return (scene = new Scene(env, steps, { skip: seen, kind: who }));
}
// кто стоит над упавшей камерой: фигура лежит на экране боком, как и весь вид
const FEET = { lunokhod: 0.9, comet: 0.83, eclipse: 0.98 };
Attack.prototype.over = function over(p, pull) { // мир лежит на боку: верх справа, дверь внизу. Стоит в дверях, потом подходит и наклоняется к нам
  const { g, pw, ph } = this.env, c = ease(clamp(p * 1.15)), a = this.art, h = ph * lerp(0.27, 0.45, c * c) * (this.who === 'comet' ? 0.86 : 1), feet = pw * lerp(0.07, this.who === 'comet' ? 0.34 : 0.45, c * c); a.near = c; a.side = 1; g.save(); g.scale(this.sx, 1); g.rotate((81 * PI) / 180); g.globalAlpha = clamp(p * 6);
  stand(g, a, ph * lerp(0.17, 0.07, c), feet - h * FEET[this.who], h, { light: { amb: [0.02, 0.022, 0.03], key: [0.1, 0.12, 0.18], dir: [0.6, -0.2, 0.6], rim: [0.2, 0.28, 0.42], hot: 1 + pull, edge: 1.1 } }); g.restore();
};
export const SCARES = { lunokhod: (e, o) => attack(e, 'lunokhod', o), comet: (e, o) => attack(e, 'comet', o), eclipse: (e, o) => attack(e, 'eclipse', o) };

// ---------- «Снимок»: линза в упор, щелчок, вспышка ----------
export function snap(env) {
  const [S0, S1, S2] = [0, 1, 2].map(i => A.set[`snap_${i}`]), real = [S0, S1, S2].every(i => i?.width > 1), f = real ? [0.5, 0.49] : [0.465, 0.51], S = real ? S0 : A.scare.sputnik;
  return new Scene(env, [
    { d: 0.3, start() { env.bare(true); env.sound.stopAll(); env.sound.play('vent_knock', { up: 1, gain: 0.5 }); }, draw(p, t) { black(env); full(env, real && t > 0.25 ? S2 : real && t > 0.2 ? S1 : S, { f, zoom: lerp(1.02, 1.32, ease(clamp(p * 1.3))), dx: env.reduce ? 0 : sin(t * 60) * 0.004 }); } },
    { d: 0.35, start() { env.sound.play('shutter', { gain: 0.9 }); env.buzz('medium'); }, draw(p) { black(env); full(env, real ? S2 : S, { f, zoom: 1.36 }); const { g, pw, ph } = env; g.fillStyle = `rgba(255,250,238,${(env.reduce ? 0.3 : 0.95) * (1 - p)})`; g.fillRect(0, 0, pw, ph); } },
  ], { kind: 'snap' });
}
