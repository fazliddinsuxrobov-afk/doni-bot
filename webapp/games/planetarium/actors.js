// Как ведут себя персонажи: куда смотрят, чем шевелят, как стоят у двери и как бросаются. Рисунки готовые, их только двигаем (alive.js).
import { A, SIZE, PIVOT } from './assets.js';
import { C, glow, rng, clamp } from './paint.js';
import { S } from './rooms.js';
import { Figure, paint, spring, alive, where } from './alive.js';

const R = Math.random, between = (a, b) => a + R() * (b - a), rad = d => (d * Math.PI) / 180, { sin, abs, max, min } = Math, KEY = { lunokhod: 'lunokhod', comet: 'kometa', kometa: 'kometa', eclipse: 'zatmenie', zatmenie: 'zatmenie' };
// слой рисунка без сетки: запасной способ, если телефон не умеет WebGL
function part(g, who, name, { deg = 0, dx = 0, dy = 0, a = 1, k = 1, at } = {}) {
  const img = A[who][name], [W, H] = SIZE[who]; if (!img || a <= 0) return;
  const p = PIVOT[who][at || name] || [W / 2, H / 2];
  g.save(); g.globalAlpha *= a; g.translate(p[0] + dx, p[1] + dy); g.rotate(rad(deg)); g.scale(k, k); g.drawImage(img, -p[0], -p[1], W, H); g.restore();
}
// медленное живое блуждание без повторов
const drift = (t, k) => sin(t * 0.73 + k) * 0.5 + sin(t * 1.31 + k * 2.3) * 0.32 + sin(t * 2.17 + k * 4.1) * 0.18;
const soft = v => { const t = clamp(v); return t * t * (3 - 2 * t); };

// mode: cam — на камере, door — у двери, rush — бросок. near 0..1 — сколько осталось до входа, side -1 | 1 — с какой стороны дверь, go 0..1 — ход броска
class Actor {
  constructor(kind) { this.F = new Figure(kind); Object.assign(this, { kind, t: 0, mode: 'cam', near: 0, side: 0, go: 0, act: '', actT: 0, actD: 1, next: between(0.8, 2), reduce: false, sp: {} }); }
  // пружина по имени: у каждого сустава своя
  to(n, v, k = 60, c = 9) { return spring((this.sp[n] ||= { p: v, v: 0 }), v, k, c, this.dt); }
  kick(n, v) { if (this.sp[n]) this.sp[n].v += v; }
  // камера только что открылась на нём: он это чувствует
  meet() { this.met = between(0.18, 0.45); this.act = ''; this.next = between(1.2, 2.4); }
  tick(dt, acts) {
    this.dt = Math.min(dt, 0.05); this.t += dt; this.F.t += dt * (this.reduce ? 0.6 : 1); if (this.met != null && (this.met -= dt) <= 0) { this.met = null; this.notice?.(); }
    if (this.act) { if ((this.actT += dt) >= this.actD) { this.act = ''; this.next = between(...(this.mode === 'door' ? [0.15, 0.7] : [0.3, 1.5])); } }
    else if (this.met == null && (this.next -= dt) <= 0) { const n = acts[Math.floor(R() * acts.length)]; this.act = n[0]; this.actD = between(n[1], n[2]); this.actT = 0; this.start?.(n[0]); }
    return this.act ? clamp(this.actT / this.actD) : 0;
  }
}

export class LunokhodArt extends Actor {
  constructor() { super('lunokhod'); Object.assign(this, { yaw: 0.2, pitch: 0, roll: 0, lit: 1, flick: 2, off: 0, morse: null }); }
  // точки и тире: шлем горит и гаснет; последний элемент — когда закончилось
  say(code) { this.morse = { code, t: 0 }; }
  notice() { this.yaw = 0; this.pitch = -0.04; this.roll = between(-0.12, 0.12); this.kick('yaw', 3); this.stare = between(1.6, 3); }
  start(n) {
    const s = this.side; if (n === 'look') { this.yaw = this.mode === 'door' ? -s * between(0.1, 0.45) : (R() < 0.4 ? 0 : (R() < 0.5 ? -1 : 1) * between(0.3, 0.6)); this.pitch = between(-0.24, 0.2); this.roll = between(-0.28, 0.28); }
    if (n === 'tilt') this.roll = (R() < 0.5 ? -1 : 1) * between(0.4, 0.62); if (n === 'twitch') { this.kick('yaw', between(-9, 9)); this.kick('roll', between(-7, 7)); this.kick('chest', between(-2, 2)); }
  }
  update(dt) {
    const F = this.F, b = F.b, p = this.tick(dt, this.mode === 'door' ? [['look', 0.3, 0.7], ['tilt', 0.8, 1.5], ['twitch', 0.3, 0.45]] : [['look', 0.5, 1], ['look', 0.5, 1], ['tilt', 1.2, 2.2], ['twitch', 0.35, 0.6], ['lean', 1.8, 2.8], ['point', 1.6, 2.4]]), t = this.t, calm = this.reduce ? 0.4 : 1, door = this.mode === 'door', rush = this.mode === 'rush';
    if (this.stare > 0) { this.stare -= dt; this.yaw *= 0.9; }
    const shiver = (this.act === 'twitch' ? 0.11 * sin(t * 83) * (1 - p) : 0.006 * sin(t * 61)) * calm + (rush ? 0.09 * sin(t * 71) * calm : 0), lean = (this.act === 'lean' ? soft(p * 2) * soft((1 - p) * 5) : 0) + (door ? this.near * 0.9 : 0), aim = this.act === 'point' ? soft(p * 3) * soft((1 - p) * 4) : 0;
    b.head.ry = this.to('yaw', rush ? 0 : this.yaw, 190, 11) + shiver; b.head.rx = this.to('pitch', rush ? -0.1 : this.pitch - lean * 0.14, 150, 11) + shiver * 0.6; b.head.rz = this.to('roll', rush ? -0.24 * (this.side || 1) : this.roll, 90, 9) + shiver * 0.5; b.head.z = lean * 26 + this.go * 60;
    // корпус качается на пружинах тележки, голова тянет его за собой
    F.breath = 0.5 + 0.5 * sin(t * 1.9); b.root.x = this.to('x', drift(t, 1) * 14 * calm, 40, 6); b.spine.rz = this.to('spine', drift(t * 1.3, 2) * 0.1 + b.head.ry * 0.07, 45, 5); b.chest.rz = this.to('chest', drift(t * 1.6, 5) * 0.1 - b.head.rz * 0.2, 60, 6); b.chest.ry = this.to('twist', b.head.ry * 0.34 + drift(t, 8) * 0.07, 40, 7); b.spine.rx = this.to('bow', 0.02 - lean * 0.2 - this.go * 0.3, 50, 8); b.chest.z = lean * 40; b.cart.rz = sin(t * 27) * 0.002 + this.to('cart', 0, 90, 5); b.root.z = this.to('z', lean * 150, 30, 8);
    F.sway.p = this.to('sway', (this.sp.yaw?.v || 0) * -3.2 + (this.sp.chest?.v || 0) * -16, 34, 3.4);
    // левая рука висит и перебирает пальцами, правая водит указкой; у двери обе тянутся внутрь
    const reach = rush ? soft(this.go * 1.6) : door ? soft((this.near - 0.35) * 1.8) : 0, finger = sin(t * 5.1) * sin(t * 1.3);
    b.armL.rz = this.to('aL', drift(t, 11) * 0.2 + F.sway.p * 0.008 + reach * 0.55, 50, 6); b.armL.rx = this.to('aLx', reach * 0.9, 60, 9); b.foreL.rz = this.to('fL', drift(t * 1.4, 13) * 0.34 + reach * 0.75, 45, 5); b.foreL.rx = this.to('fLx', reach * 0.75, 60, 9); b.handL.rz = this.to('hL', finger * 0.24, 90, 8); b.handL.rx = 0.2 * finger + reach * 0.4;
    b.armR.rz = this.to('aR', drift(t * 0.9, 17) * 0.13 + aim * 0.12 - reach * 0.2, 50, 6); b.armR.rx = this.to('aRx', reach * 0.8, 60, 9); b.foreR.rz = this.to('fR', drift(t * 1.2, 19) * 0.26 - aim * 0.34 - reach * 0.5, 55, 5); b.foreR.rx = this.to('fRx', -aim * 0.95 - reach * 1.05, 50, 8); b.handR.rz = this.to('hR', drift(t * 2, 23) * 0.15 + (abs(sin(t * 0.8)) > 0.93 ? 0.2 : 0), 120, 7); b.armR.s = b.armL.s = 1 + reach * 0.16;
    let on = 1; // нить накала
    if (this.morse) { const M = this.morse; M.t += dt * 1000; const s = M.code.find(([a, b]) => M.t >= a && M.t < b); on = s ? 1 : 0; if (M.t > M.code.at(-1)[1] + 600) this.morse = null; }
    else if ((this.flick -= dt) <= 0) { this.off = this.reduce ? 1 : between(0.034, 0.07); this.flick = this.reduce ? between(4, 8) : between(1.2, 5); }
    if (!this.morse && this.off > 0) { this.off -= dt; on = this.reduce ? 0.55 : 0; }
    this.lit = this.reduce && !this.morse ? this.lit + clamp(on - this.lit, -dt, dt) : on; this.heat = 0.55 + 0.25 * drift(t * 3, 3) + (this.act === 'twitch' ? 0.5 : 0) + lean * 0.4;
  }
  // back — стоит спиной: шлем не горит в камеру; only: 'head' — один шлем
  draw(g, { back = false, only = '', view = [-190, 20, 1100, 1000], ...o } = {}) {
    const lit = back ? 0 : this.lit, head = [...(lit < 1 ? [['head_off']] : []), ...(lit > 0 ? [['head_on', lit, this.heat]] : [])], arms = [['arm_left'], ['arm_right']], front = this.mode === 'rush' || (this.mode === 'door' && this.near > 0.45);
    if (paint(g, this.F, only === 'head' ? head : front ? [['base'], ...head, ...arms] : [['base'], ...arms, ...head], view, { mess: 0.85, ...o })) return;
    const y = (this.F.b.head.rz * 180) / Math.PI; if (only !== 'head') { part(g, 'lunokhod', 'base'); part(g, 'lunokhod', 'arm_left', { deg: this.F.b.armL.rz * 30 }); part(g, 'lunokhod', 'arm_right', { deg: this.F.b.foreR.rz * 20 }); }
    if (lit < 1) part(g, 'lunokhod', 'head_off', { deg: y, at: 'head' }); if (lit > 0) part(g, 'lunokhod', 'head_on', { deg: y, at: 'head', a: lit });
  }
  onlyHead(g) { this.draw(g, { only: 'head' }); }
}

export class CometArt extends Actor {
  constructor() { super('kometa'); Object.assign(this, { face: 'face_a', was: 'face_a', mixT: 1, eye: 0.6, jaw: 0.1, bite: between(0.6, 2), yaw: 0, roll: 0, step: 0, pace: 0.5 }); }
  notice() { this.yaw = 0; this.roll = between(-0.1, 0.1); this.kick('ball', -160); this.bite = 0.05; this.eye = 0; this.wide = 0.5; }
  start(n) { if (n === 'look') { this.yaw = this.mode === 'door' ? -this.side * between(0.15, 0.6) : between(-0.6, 0.6); this.roll = between(-0.22, 0.22); } if (n === 'shudder') { this.kick('roll', between(-3, 3)); this.kick('yaw', between(-5, 5)); } if (n === 'lurch') { this.wide = 0.5; this.bite = 0.25; } }
  update(dt) {
    const F = this.F, b = F.b, p = this.tick(dt, [['look', 0.4, 0.9], ['shudder', 0.3, 0.6], ['lurch', 0.8, 1.3], ['step', 0.7, 1.2]]), t = this.t, calm = this.reduce ? 0.4 : 1, door = this.mode === 'door', rush = this.mode === 'rush'; this.mixT = min(1, this.mixT + (this.reduce ? dt : 1)); this.wide = max(0, (this.wide || 0) - dt);
    if ((this.eye -= dt) <= 0) {
      this.was = this.face;
      if (this.reduce) { this.eye = between(1.2, 2.6); this.mixT = 0; this.face = this.face === 'face_a' ? 'face_b' : 'face_a'; }
      else if (this.face !== 'face_off' && R() < 0.12 && !rush) { this.face = 'face_off'; this.eye = 0.1; } else { this.face = this.wide > 0 || rush ? 'face_all' : R() < 0.5 ? 'face_a' : 'face_b'; this.eye = between(0.2, 1.3); }
    }
    // пасть приоткрывается, дрожит и захлопывается
    if ((this.bite -= dt) <= 0) { this.bite = between(door ? 0.35 : 0.9, door ? 1 : 2.6); this.chew = 0; } if (this.chew != null && (this.chew += dt) > 0.62) this.chew = null; const c = this.chew, open = rush ? 1.3 : c == null ? 0.12 + 0.1 * abs(sin(t * 1.1)) + (door ? this.near * 0.35 : 0) : c < 0.4 ? soft(c / 0.4) * 1.05 + 0.05 * sin(t * 50) : 0; this.jaw = F.jaw = max(-0.1, this.to('jaw', open, c != null && c >= 0.4 ? 900 : 160, c >= 0.4 ? 34 : 16)); b.jaw.y = this.jaw * 26; b.jaw.rx = -this.jaw * 0.16; b.jaw.z = this.jaw * 16;
    const lurch = this.act === 'lurch' ? soft(p * 4) * soft((1 - p) * 2.2) : 0, sh = ((this.act === 'shudder' ? 0.05 * sin(t * 71) : 0) + (rush ? 0.05 * sin(t * 67) : 0)) * calm, near = door ? this.near : 0;
    F.breath = 0.5 + 0.5 * sin(t * 2.6) + (rush ? 1 : 0); b.ball.ry = this.to('yaw', rush ? 0 : this.yaw, 90, 8) + sh; b.ball.rz = this.to('roll', rush ? 0.12 * (this.side || 1) : this.roll + drift(t, 3) * 0.05, 60, 6) + sh * 0.6; b.ball.rx = this.to('pitch', drift(t, 7) * 0.08 + lurch * 0.18 + near * 0.12, 60, 8); b.ball.y = this.to('ball', drift(t * 1.4, 5) * 9 - lurch * 34 - near * 26, 70, 7); b.ball.x = this.to('bx', drift(t * 0.9, 9) * 14 + this.yaw * 30, 40, 7); b.ball.z = this.to('bz', lurch * 170 + near * 150, 70, 10);
    // лапы переступают по очереди: подняла, вынесла, поставила
    this.step += dt * (this.act === 'step' ? 2.6 : this.pace) * (door ? 1.5 : 1); for (const [n, o, s] of [['footL', 0, -1], ['footR', 0.5, 1]]) { const u = (this.step + o) % 1, up = u < 0.4 ? sin((u / 0.4) * Math.PI) : 0, f = u < 0.4 ? soft(u / 0.4) * 2 - 1 : 1 - ((u - 0.4) / 0.6) * 2, q = b[n]; q.y = -up * 62 - near * 40 - this.go * 150; q.x = f * 20 - s * near * 24 + s * this.go * 70; q.z = f * 46 + near * 150 + this.go * 330; q.rz = up * 0.2 * -s; q.s = 1 + this.go * 0.25; }
    F.sway.p = this.to('sway', (this.sp.yaw.v || 0) * 7 + (this.sp.bx.v || 0) * 0.16, 30, 3.2); F.lift.p = this.to('lift', (this.sp.ball.v || 0) * 0.16, 40, 4);
  }
  eyes(a = 1) { const h = 0.7 + 0.3 * sin(this.t * 6) + (this.wide > 0 || this.mode === 'rush' ? 0.7 : 0); return [...(this.mixT < 1 ? [[this.was, a, h]] : []), [this.face, a * this.mixT, h]]; }
  // only: 'faces' — одни глаза, 'hair' — одни кабели, 'arm' — одна лапа; dark — глаза погашены
  draw(g, { dark = false, only = '', a = 1, view = [-170, 40, 1420, 640], ...o } = {}) {
    const brush = `brush_${1 + (Math.floor(this.t / 0.07) % 3)}`, legs = [['arm_left'], ['arm_right']], list = only === 'faces' ? this.eyes(a) : only === 'hair' ? [['hair']] : only === 'arm' ? [['arm_left']] : [['body'], ...(dark ? [['face_off']] : this.eyes()), [brush], ['jaw_down'], ['jaw_up'], ['hair'], ...legs];
    if (paint(g, this.F, list, view, { mess: 0.5, ...o })) return;
    const s = sin(this.t * 1.7), faces = () => { if (this.mixT < 1) part(g, 'kometa', this.was, { a }); part(g, 'kometa', this.face, { a: a * this.mixT }); }; if (only === 'faces') { faces(); return; } if (only === 'hair') { part(g, 'kometa', 'hair', { deg: s }); return; } if (only === 'arm') { part(g, 'kometa', 'arm_left', { deg: max(0, s) * 2.6 }); return; }
    part(g, 'kometa', 'body'); if (dark) part(g, 'kometa', 'face_off'); else faces(); part(g, 'kometa', brush); part(g, 'kometa', 'jaw_down', { dy: this.jaw * 18 }); part(g, 'kometa', 'jaw_up', { dy: -this.jaw * 14 }); part(g, 'kometa', 'hair', { deg: s }); part(g, 'kometa', 'arm_left', { deg: max(0, s) * 2.6 }); part(g, 'kometa', 'arm_right', { deg: -max(0, -s) * 2.6 });
  }
}

// голова медленно клонится и вдруг выпрямляется, пальцы перебирают воздух, полосы внизу колышутся, клочки летят вверх
const bits = (() => { const r = rng(47); return Array.from({ length: 26 }, () => ({ x: r() * 1.3 - 0.15, y: r(), w: 3 + r() * 13, h: 3 + r() * 8, a: r() * 6.3, v: 0.018 + r() * 0.03, s: r() - 0.5, c: r() < 0.2 })); })();
export class EclipseArt extends Actor {
  constructor() { super('zatmenie'); this.gone = 4; this.hide = false; this.roll = 0.06; this.yaw = 0; }
  start(n) { if (n === 'tilt') { this.roll = (this.roll > 0 ? -1 : 1) * between(0.12, 0.34); this.yaw = between(-0.4, 0.4); } if (n === 'snap') { this.roll = 0; this.yaw = 0; this.quick = 1; } }
  update(dt) {
    const F = this.F, b = F.b; this.tick(dt, [['tilt', 2, 3.4], ['tilt', 2, 3.4], ['snap', 0.4, 0.8]]); const t = this.t, rush = this.mode === 'rush', g = soft(this.go * 1.4), sit = this.reduce ? 0.35 : 1; this.quick = max(0, (this.quick || 0) - dt * 2); this.hide = false; if ((this.gone -= dt) <= 0) { this.gone = between(3, 6); this.hide = !this.reduce && !rush; }
    F.breath = 0.5 + 0.5 * sin(t * 1.2); b.head.rz = this.to('roll', (rush ? 0.3 * (this.side || 1) : this.roll) * sit, this.quick ? 300 : 7, this.quick ? 24 : 5); b.head.ry = this.to('yaw', this.yaw * sit, 9, 5); b.head.y = -4 * F.breath; b.chest.rz = this.to('chest', drift(t * 0.6, 3) * 0.05 - b.head.rz * 0.14, 14, 5); b.hips.rz = drift(t * 0.5, 6) * 0.03; b.root.x = drift(t * 0.4, 1) * 6; b.chest.rx = -g * 0.2; b.chest.z = g * 40;
    const hang = [drift(t * 0.7, 11), drift(t * 0.6, 14)], fl = sin(t * 3.7) * sin(t * 0.9), fr = sin(t * 3.1 + 2) * sin(t * 0.7 + 1); // руки у броска раскрываются и тянутся вперёд
    F.torn = g > 0.1; b.armL.rz = hang[0] * 0.05 + g * 0.75; b.armR.rz = hang[1] * 0.05 - g * 0.75; b.armL.rx = b.armR.rx = g * 0.5; b.foreL.rz = hang[0] * 0.09 + g * 0.35; b.foreR.rz = hang[1] * 0.09 - g * 0.35; b.foreL.rx = b.foreR.rx = 0.05 + g * 1.0; b.handL.rz = fl * 0.16; b.handR.rz = fr * 0.16; b.handL.rx = 0.12 * fl; b.handR.rx = 0.12 * fr; F.sway.p = this.to('sway', (this.sp.chest.v || 0) * 40, 12, 3);
  }
  draw(g, { haze = true, view = [-150, -40, 755, 940], ...o } = {}) {
    if (this.hide || !A.zatmenie.body) return; const [W, H] = SIZE.zatmenie, t = this.t;
    if (haze) { g.save(); g.translate(W * 0.52, H * 0.46); g.scale(0.62, 1.15); glow(g, 0, 0, H * 0.46, '#020308', 0.75, 1.7); g.restore(); }
    if (!paint(g, this.F, [['body']], view, { mess: 0.38, ...o })) { const im = A.zatmenie.body, tilt = Math.tan(this.F.b.head.rz * 0.3), row = 7, k = im.width / W; for (let y = 0; y < H; y += row) { const h = min(row, H - y), low = clamp((y - 480) / 380), dx = y < 215 ? (215 - y) * tilt : sin(t * 0.9 + y * 0.012) * 7 * low * low; g.drawImage(im, 0, y * k, W * k, h * k, dx, y, W, h + 0.6); } }
    if (o.light && alive()) { g.save(); g.globalCompositeOperation = 'lighter'; for (const [x, y] of [[228, 112], [249, 117]]) { const [X, Y, f] = where(this.F, 'head', x, y, 40, 1500, view[0] + view[2] / 2, view[1] + view[3] / 2), k = o.light.hot; glow(g, X, Y, 15 * f, '#cfe2ff', min(1, 0.5 * k)); glow(g, X, Y, 4 * f, '#ffffff', min(1, k)); } g.restore(); } // две звезды вместо глаз
    if (haze) for (const b of bits) { const p = (((b.y - t * b.v) % 1) + 1) % 1; g.save(); g.globalAlpha *= sin(p * Math.PI); g.translate(b.x * W + sin(t * 0.5 + b.a) * 9, p * H); g.rotate(b.a + t * b.s); g.fillStyle = '#040508'; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); if (b.c) { g.fillStyle = 'rgba(190,205,225,.7)'; g.fillRect(-b.w / 2, -b.h / 2, b.w * 0.8, 1.2); } g.restore(); }
  }
}
export const actor = who => (KEY[who] === 'kometa' ? new CometArt() : KEY[who] === 'lunokhod' ? new LunokhodArt() : new EclipseArt());

// ---------- фигура в темноте ----------
// у двери, на стекле, на небе: чёрное тело, по краям чужой свет, видно то, что горит у него самого
export const DIM = { back: { amb: [0.012, 0.014, 0.02], key: [0, 0, 0], dir: [0, 0, 1], rim: [0.3, 0.4, 0.55], hot: 0.9 }, dead: { amb: [0, 0, 0], key: [0, 0, 0], dir: [0, 0, 1], rim: [0.1, 0.15, 0.26], hot: 0.55 } };
// ставит живую фигуру: x — середина, y — верх рисунка, h — высота рисунка на экране
export function stand(g, art, x, y, h, o = {}) {
  const [W, H] = SIZE[art.kind], k = h / H; g.save(); g.translate(x - (W * k) / 2, y); g.scale(k, k);
  if (alive()) art.draw(g, { haze: false, ...o }); else { const w = art.kind === 'kometa' ? 'comet' : art.kind; g.globalCompositeOperation = 'source-over'; g.drawImage(silhouette(w), 0, 0, W, H); if (o.light?.hot && w !== 'zatmenie') { g.globalCompositeOperation = 'lighter'; g.globalAlpha *= 0.4; g.drawImage(portrait(w), 0, 0, W, H); } }
  g.restore();
}

// ---------- места на камерах ----------
// ставим рисунок в комнату: x, y, z — точка пола в метрах, h — рост в метрах
const FOOT = { lunokhod: [345, 960, 820], kometa: [540, 590, 420] };
function put(g, P, who, x, y, z, h, draw, { flip = false, sy = 1 } = {}) {
  const [fx, fy, fh] = FOOT[who], [X, Y] = P.p(x, y, z), k = (h * P.scale(z)) / fh;
  g.save(); g.translate(X, Y); g.scale(flip ? -k : k, k * sy); g.translate(-fx, -fy); draw(g); g.restore(); return { X, Y, k };
}
// тень на рисунке: уходит от a0 у точки (x0,y0) к a1 у (x1,y1), соседние предметы не трогает
function veil(g, x0, y0, x1, y1, a0, a1) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, `rgba(3,3,4,${a0})`); q.addColorStop(1, `rgba(3,3,4,${a1})`); g.save(); g.setTransform(S, 0, 0, S, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore(); }
const headAt = (o, flip) => [o.X + (flip ? -1 : 1) * (338 - 345) * o.k, o.Y + (290 - 960) * o.k];

// возвращает: где свет шлема и на каком слое рисовать ('mid' — за передним планом, 'top' — перед ним)
function lunokhodAt(room, g, P, art) {
  const stand = (x, z, h, bottom = 0.96, o = {}) => { const q = put(g, P, 'lunokhod', x, 0, z, h, c => art.draw(c, o), o), [hx, hy] = headAt(q, o.flip); veil(g, 0, hy - 60 * q.k, 0, o.only ? hy + 130 * q.k : q.Y - 200 * q.k, o.top ?? 0.44, bottom); return { light: o.back ? null : [hx, hy, 300 * q.k], layer: 'mid', foot: [x, z, h * 0.4, 0.85] }; };
  switch (room) {
    case 'workshop': { const r = stand(0.62, 3.75, 2.0, 0.93, { back: true, top: 0.6 }); return { ...r, layer: 'top', back: P.p(0.62, 1.75, 4.6) }; }
    case 'lecturer': return { ...stand(1.7, 4.35, 2.0, 0.9), mirror: true };
    case 'star_hall': return stand(0.05, 9.6, 2.1, 0.97, { top: 0.5 });
    case 'planets': return stand(1.78, 4.7, 2.6, 0.99, { top: 0.3, only: true });
    case 'vestibule': return stand(0.72, 4.9, 2.05);
    case 'observatory': return stand(3.42, 5.2, 2.55, 0.97, { flip: true });
    case 'archive': return stand(0.72, 5.3, 2.05);
    case 'cloakroom': return stand(-0.95, 5.65, 2.1, 0.985, { top: 0.55 });
    default: return stand(room === 'corridor_left' ? -0.12 : 0.1, 7.7, 2.05, 0.95, { top: 0.42 }); // коридоры
  }
}
function cometAt(room, g, P, art) {
  const low = (x, z, h, a0, a1, o = {}) => { const q = put(g, P, 'kometa', x, 0, z, h, c => art.draw(c, o), o); veil(g, q.X - 420 * q.k, 0, q.X + 420 * q.k, 0, a0, a1); return { layer: 'mid', light: null, foot: [x, z, h * 1.05, 0.9] }; };
  const eyes = (x, y, z, h) => { put(g, P, 'kometa', x, y, z, h, c => { c.globalCompositeOperation = 'lighter'; art.draw(c, { only: 'faces', a: 0.85 }); }); return { layer: 'top', light: null }; };
  const cables = (x, y, z, h, sy, a) => { const q = put(g, P, 'kometa', x, y, z, h, c => art.draw(c, { only: 'hair' }), { sy }); veil(g, 0, q.Y - 420 * q.k * sy, 0, q.Y, a, a - 0.12); return { layer: 'top', light: null }; };
  switch (room) {
    case 'workshop': { const r = low(1.5, 4.3, 0.86, 0.5, 0.3, { dark: true }); veil(g, 0, P.p(0, 0.95, 4.55)[1], 0, P.p(0, 0.25, 4.55)[1], 0.9, 0); return r; }
    case 'lecturer': return low(-0.75, 3.95, 0.95, 0.94, 0.42);
    case 'star_hall': return eyes(-2.5, -0.58, 8.5, 1.05);
    case 'planets': return low(0.85, 4.5, 1.05, 0.42, 0.95);
    case 'vestibule': { const q = put(g, P, 'kometa', 1.86, 0, 4.0, 1.55, c => art.draw(c, { only: 'arm' })); veil(g, 0, q.Y - 420 * q.k, 0, q.Y, 0.12, 0.5); return { layer: 'mid', light: null }; }
    case 'observatory': return cables(-1.05, 0.0, 4.42, 1.2, 1, 0.5);
    case 'archive': return eyes(1.5, 0.12, 5.6, 0.9);
    case 'cloakroom': return cables(0.05, 0.62, 5.0, 1.3, 1.25, 0.52);
    default: { const s = room === 'corridor_left' ? -1 : 1, z = 6.6 + Math.sin(art.t * 0.25) * 0.8, q = put(g, P, 'kometa', s * 0.92, 0, z, 0.8, c => art.draw(c)); veil(g, 0, q.Y - 500 * q.k, 0, q.Y, 0.25, 0.8); veil(g, q.X - s * 60 * q.k, 0, q.X + s * 380 * q.k, 0, 0, 0.9); put(g, P, 'kometa', s * 0.92, 0, z, 0.8, c => { c.globalCompositeOperation = 'lighter'; art.draw(c, { only: 'faces', a: 0.7 }); }); return { layer: 'mid', light: null, foot: [s * 0.92, z, 0.85, 0.9] }; } // коридоры
  }
}
export const PLACE = { lunokhod: lunokhodAt, comet: cometAt };

// вплотную к объективу: голова во весь кадр, дрожит и смотрит прямо в него
const LENS = { amb: [0.5, 0.52, 0.55], key: [1, 0.95, 0.85], dir: [0.1, -0.2, 0.9], rim: [0.05, 0.08, 0.1], hot: 0.8 };
export function nose(g, who, art, W, H, left = 0) {
  const im = A.set[`lens_${who}_${left > 0.55 ? 0 : left > 0.25 ? 1 : 2}`]; // всё ближе к стеклу
  if (im?.width > 1) { const t = art.t, q = art.reduce ? 0 : 1, k = Math.max(W / im.width, H / im.height) * (1.06 + (0.8 - left) * 0.05), w = im.width * k, h = im.height * k; g.drawImage(im, (W - w) / 2 + q * Math.sin(t * 53) * W * 0.008, (H - h) / 2 + q * Math.sin(t * 41) * H * 0.01, w, h); return; }
  g.save(); g.fillStyle = 'rgba(3,5,10,.82)'; g.fillRect(0, 0, W, H); const t = art.t, q = art.reduce ? 0 : 1, jx = q * Math.sin(t * 53) * 5, jy = q * Math.sin(t * 41) * 4;
  if (who === 'lunokhod') { const k = H / 215; g.translate(W / 2 - 335 * k + jx, H * 0.56 - 292 * k + jy); g.scale(k, k); art.draw(g, { only: 'head', light: LENS, view: [150, 170, 370, 250], cam: { x: 335, y: 292, d: 420 } }); } else { const k = W / 420; g.translate(W / 2 - 512 * k + jx, H * 0.42 - 268 * k + jy); g.scale(k, k); art.draw(g, { light: LENS, view: [300, 130, 430, 330], cam: { x: 520, y: 300, d: 620 } }); }
  g.restore();
}
// неподвижный силуэт и огни на нём: запасной вариант без WebGL
const cut = new Map();
function silhouette(who) {
  if (!cut.has(who)) { const [W, H] = SIZE[who === 'comet' ? 'kometa' : who], c = document.createElement('canvas'); const K = who === 'eclipse' || who === 'zatmenie' ? 0.8 : 0.6; c.width = W * K; c.height = H * K; const g = c.getContext('2d'); g.scale(K, K); (who === 'comet' ? new CometArt() : who === 'lunokhod' ? new LunokhodArt() : new EclipseArt()).draw(g, { haze: false }); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(2,3,7,.93)'; g.fillRect(0, 0, c.width, c.height); cut.set(who, c); }
  return cut.get(who);
}
// от гостя в темноте видно только то, что горит: нить в шлеме, глаза
const lit = new Map();
function portrait(who) {
  if (!lit.has(who)) { const s = silhouette(who), c = document.createElement('canvas'); c.width = s.width; c.height = s.height; const g = c.getContext('2d', { willReadFrequently: true }), K = c.width / SIZE[who === 'comet' ? 'kometa' : who][0]; g.scale(K, K); (who === 'comet' ? new CometArt() : new LunokhodArt()).draw(g, { haze: false }); const d = g.getImageData(0, 0, c.width, c.height), q = d.data; for (let i = 0; i < q.length; i += 4) { const v = q[i] / 255, k = clamp((v - 0.42) / 0.4), warm = clamp((q[i] - q[i + 2] - 40) / 70); q[i + 3] *= k * k * (0.12 + 0.88 * warm); } g.putImageData(d, 0, 0); lit.set(who, c); }
  return lit.get(who);
}
export const headGlow = (g, x, y, r, lit) => { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, r, C.lamp, 0.5 * lit); g.restore(); };
