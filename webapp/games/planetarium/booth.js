// Аппаратная: готовые слои со светом, без света и утренние. Комната шире экрана, слои сдвигаются с разной скоростью.
// Единицы комнаты: 1120 в ширину и по 140 запаса с боков, 1300 в высоту, линия глаз на 496. Геометрия та же, по которой сделаны картинки.
import { A, idle, pinBooth } from './assets.js';
import { Box, glow, grad, grain, clamp, once } from './paint.js';
import { actor, stand } from './actors.js';
import { Guest, loadDoor } from './doorway.js';

const RW = 1120, SIDE = 140, FULL = 1300, EYE = 496, F = { hall: 0.2, wall: 0.9, desk: 1, fore: 1.2 }, DESK = 0.76, SIDES = ['left', 'right'], TYPE = "'PT Mono', monospace";
const DOOR = { z0: 2.95, z1: 1.98, h: 2.12, edge: 0.12, plane: 2.24 }, SX = { left: -1, right: 1 };
// створка падает с разгоном и чуть подпрыгивает, вверх идёт ровно
const fall = p => (p < 0.66 ? (p / 0.66) ** 2.2 : 1 - 0.035 * Math.sin(((p - 0.66) / 0.34) * Math.PI)), rise = p => p * p * (3 - 2 * p);
export class Booth {
  constructor() { this.t = 0; this.dust = Array.from({ length: 34 }, () => [Math.random() * RW, Math.random(), Math.random() * 6.3, 0.3 + Math.random() * 0.8]); this.was = { left: 0, right: 0 }; this.down = { left: true, right: true }; this.slam = { left: 9, right: 9 }; this.seen = {}; this.guests = {}; this.comers = {}; this.push = {}; this.shake = 0; }
  // узкий экран видит половину комнаты, широкий — больше, вместо того чтобы всё увеличивать
  resize(w, h, dpr) {
    const k = Math.max(Math.min(w / 590, h / 790), h / FULL, w / (RW + SIDE * 2)), vw = w / k, H = h / k;
    Object.assign(this, { w, h, k, dpr, vw, H, oy: -clamp(Math.max(EYE - H * 0.4, 1100 - H), 0, FULL - H), span: vw < RW ? (RW - vw) / 2 + Math.min(90, (RW - vw) * 0.4) : 0, vig: null });
    const P = (this.P = new Box(RW, FULL, { w: 4.4, h: 3, d: 3.2, eye: 1.42, back: 0.56, hy: EYE / FULL }));
    this.gap = {}; for (const s of SIDES) { const x = SX[s] * 2.2, q = [P.p(x, 0, DOOR.z0), P.p(x, DOOR.h, DOOR.z0), P.p(x, DOOR.h, DOOR.z1), P.p(x, 0, DOOR.z1)], xs = q.map(p => p[0]), z = (DOOR.z0 + DOOR.z1) / 2; this.gap[s] = { q, x0: Math.min(...xs), x1: Math.max(...xs), hole: P.p(SX[s] * DOOR.plane, 1.5, z), bulb: P.p(SX[s] * 1.95, DOOR.h + 0.45, z), btn: P.p(SX[s] * 1.845, 1.655, 3.05) }; }
    const [x0, y0] = P.p(-1.5, 2.46, 3.2), [x1, y1] = P.p(1.5, 1.11, 3.2); this.win = [x0, y0, x1, y1]; const a = P.p(-0.2, 0.7, 0.78), b = P.p(0.2, 0.4, 0.78); this.crt = [a[0], a[1], b[0] - a[0], b[1] - a[1]];
    this.lampAt = P.p(-0.17, 1.1, 1.42); this.led = P.p(0.175, 0.777, 1.09); this.micAt = P.p(0.17, 1.03, 1.12); this.phone = [...P.p(0.98, DESK, 1.3), P.scale(1.3)]; this.hold = P.p(0.98, DESK + 0.165, 1.3); this.reelAt = [-1, 1].map(s => P.p(0.5 + s * 0.103, DESK + 0.247, 1.473)); this.reelR = 0.094 * P.scale(1.473); this.digits = [-2, -1, 0, 1, 2].map(i => P.p(-0.68 + i * 0.054, DESK + 0.088, 1.568)); this.digitK = P.scale(1.568);
    // куда нажимать: центр, половина ширины и высоты, скорость слоя
    const L = this.lampAt, C = this.crt, M = this.micAt; this.spots = { left: [...this.gap.left.btn, 44, 62, F.wall], right: [...this.gap.right.btn, 44, 62, F.wall], lamp: [L[0], L[1] + 42, 72, 92, F.desk], cams: [C[0] + C[2] / 2, C[1] + C[3] / 2 + 8, C[2] / 2 + 26, C[3] / 2 + 30, F.desk], mic: [M[0], M[1] + 32, 52, 84, F.desk] };
  }
  // прямоугольник предмета на экране, в пикселях страницы
  spot(n, pan) { const [x, y, a, b, f] = this.spots[n], X = this.shift(f, pan), k = this.k, aw = Math.max(a * k, 26), bh = Math.max(b * k, 32); return [(X + x) * k - aw, (this.oy + y) * k - bh, aw * 2, bh * 2]; }
  eyeOf(n) { return (this.oy + this.spots[n][1]) * this.k; }
  shift(f, pan) { return this.vw / 2 - RW / 2 - pan * this.span * f; }
  // на сколько повернуть взгляд, если палец прошёл dx пикселей экрана
  turn(dx) { return this.span > 1 ? dx / (this.k * this.span) : 0; }
  update(dt) { this.t += dt; for (const s of SIDES) this.slam[s] += dt; for (const k in this.push) this.push[k] = Math.max(0, this.push[k] - dt * 6); this.shake = Math.max(0, this.shake - dt); for (const k in this.seen) { this.seen[k] += dt; this.guests[k]?.update(dt); } for (const k in this.comers) this.comers[k].update(dt); }
  // первый показ каждой картинки: видеокарта забирает её заранее, без рывка посреди ночи
  // по одной и в настоящем размере, иначе она приготовит только уменьшенную
  async warm(g, on) {
    const step = f => { g.save(); g.globalAlpha = 0.004; const K = this.k * this.dpr; g.setTransform(K, 0, 0, K, 0, 0); f(); g.restore(); }; await pinBooth(this.h > this.w ? this.k * Math.min(2, devicePixelRatio || 1) : 9);
    for (const im of Object.values(A.booth)) { await idle(); if (!on()) return; step(() => g.drawImage(im.img, 0, 0, im.w, im.h)); }
    for (const id of ['lunokhod', 'comet', 'eclipse']) { await idle(); if (!on()) return; const a = actor(id); a.update(0.01); step(() => { g.scale(0.4, 0.4); a.draw(g, { haze: false }); }); }
    loadDoor(this.h > this.w ? this.k * Math.min(2, devicePixelRatio || 1) : 1.5, im => { if (on()) step(() => g.drawImage(im, 0, 0, im.width / 1.5, im.height / 1.5)); }); // гости у двери догоняют: ночь их не ждёт
  }
  // st: pan -1..1, lamp 0..1, doors {left,right} 0..1 (закрыта), who {left:[],right:[]}, clock, mic, reels, ring, morning 0..1, dust, flat (без сдвига слоёв), jam, dead {}
  draw(g, st) {
    const { k, dpr, H, oy, vw } = this, K = k * dpr, B = A.booth, L = clamp(st.lamp), D = clamp(st.morning || 0), pan = st.pan, X = f => this.shift(st.flat ? 1 : f, pan), calm = st.calm;
    const put = (im, x, a = 1) => { if (!im || a <= 0.004) return; g.globalAlpha = a; g.drawImage(im.img, x + im.x, im.y, im.w, im.h); g.globalAlpha = 1; }, both = (n, x) => { if (L < 1) put(B[`off_${n}`], x); put(B[`on_${n}`], x, L); if (D > 0) put(B[`morn_${n}`], x, D); };
    for (const s of SIDES) { const v = st.doors[s]; if (v !== this.was[s]) { this.down[s] = v > this.was[s]; if (this.down[s] && this.was[s] < 0.66 && v >= 0.66) { this.slam[s] = 0; this.shake = 0.22; } this.was[s] = v; } }
    const q = this.shake > 0 && !calm ? this.shake * 16 : 0, qx = q * Math.sin(this.t * 91), qy = q * Math.cos(this.t * 77);
    g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'medium'; g.fillStyle = '#04060b'; g.fillRect(0, 0, vw, H); if (!B.on_wall) return;
    g.setTransform(K, 0, 0, K, qx * K, (oy + qy) * K);
    const wx = X(F.wall), dx = X(F.desk), [x0, y0, x1, y1] = this.win;
    // зал за стеклом, на рассвете — солнце через пролом купола
    g.save(); g.beginPath(); g.rect(wx + x0, y0, x1 - x0, y1 - y0); g.clip(); put(B.hall, X(F.hall)); if (D > 0) put(B.hall_morn, X(F.hall), D); g.restore();
    for (const s of SIDES) this.doorway(g, s, wx, L, st);
    both('wall', wx);
    // без лампы остаются контуры дверей
    if (L < 1 && !D) { g.save(); g.globalAlpha = (1 - L) * 0.62; g.fillStyle = '#03050a'; g.fillRect(0, -oy, vw, H); g.globalAlpha = (1 - L) * 0.4; g.strokeStyle = '#7f97c4'; g.lineWidth = 1.6; for (const s of SIDES) { const { q, hole } = this.gap[s]; g.beginPath(); q.forEach(([a, b], i) => (i ? g.lineTo(wx + a, b) : g.moveTo(wx + a, b))); g.stroke(); if (st.doors[s] > 0.98) { g.beginPath(); g.ellipse(wx + hole[0], hole[1], 25, 34, 0, 0, 7); g.stroke(); } } g.restore(); }
    this.lights(g, wx, st, L);
    both('desk', dx); if (L < 1 && !D) { g.fillStyle = `rgba(3,5,10,${0.55 * (1 - L)})`; g.fillRect(0, 640, vw, FULL - 640); }
    this.live(g, dx, L, st, D); this.monitor(g, dx, L, st);
    // воздух вокруг лампы
    if (L > 0) { const [a, b] = this.lampAt; g.save(); g.globalCompositeOperation = 'lighter'; glow(g, dx + a, b + 30, 400, '#ff9a42', 0.1 * L); glow(g, dx + a, b + 14, 120, '#ffc987', 0.26 * L); g.restore(); }
    if (st.dust && L > 0) { g.save(); g.globalCompositeOperation = 'lighter'; const fx = X(1.08), [a, b] = this.lampAt; for (const d of this.dust) { const y = -oy + (d[1] * H + this.t * 4 * d[3]) % H, x = d[0] + Math.sin(this.t * 0.25 * d[3] + d[2]) * 30, near = 1 - Math.min(1, Math.hypot(x - a, y - b) / 420); if (near <= 0) continue; g.fillStyle = `rgba(255,214,150,${0.42 * near * near * L})`; g.beginPath(); g.arc(fx + x, y, d[3] * 1.3, 0, 7); g.fill(); } g.restore(); }
    if (B.fore && Math.abs(pan) < 0.97) { g.globalAlpha = (1 - Math.abs(pan)) ** 0.7; /* у дверей кабели уходят с глаз */ g.drawImage(B.fore.img, vw / 2 - RW / 2 - 60 - pan * this.span * (st.flat ? 1 : F.fore), -oy + H / 2 - 620, RW + 120, RW + 120); g.globalAlpha = 1; }
    g.setTransform(K, 0, 0, K, 0, 0);
    if (D > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = grad(g, 0, 0, 0, H, `rgba(120,130,150,${0.07 * D})`, `rgba(150,125,90,${0.05 * D})`); g.fillRect(0, 0, vw, H); g.restore(); }
    // края темнее, в кадре лёгкое зерно
    if (!this.vig) { const v = (this.vig = g.createRadialGradient(vw / 2, H * 0.48, Math.min(vw, H) * 0.34, vw / 2, H * 0.48, Math.max(vw, H) * 0.64)); v.addColorStop(0, 'rgba(1,2,5,0)'); v.addColorStop(1, 'rgba(1,2,5,.7)'); }
    g.globalAlpha = 1 - 0.6 * D; g.fillStyle = this.vig; g.fillRect(0, 0, vw, H); g.globalAlpha = 1;
    if (st.dust) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const n = once('boothgrain', () => g.createPattern(grain(), 'repeat')), a = Math.random() * 256 | 0, b = Math.random() * 256 | 0; g.globalAlpha = 0.05; g.fillStyle = n; g.translate(-a, -b); g.fillRect(a, b, vw * K, H * K); g.restore(); }
  }
  doorway(g, side, wx, L, st) {
    const { q, x0, x1, hole } = this.gap[side], p = st.doors[side], shut = p <= 0 ? 0 : p >= 1 ? 1 : this.down[side] ? fall(p) : rise(p), w = x1 - x0, who = st.who?.[side] || [], B = A.booth, n = side === 'left' ? 'L' : 'R', yb = Math.max(...q.map(a => a[1])), yt = Math.min(...q.map(a => a[1])), mid = wx + (x0 + x1) / 2, sx = SX[side];
    const put = (im, a) => { if (!im || a <= 0) return; g.globalAlpha = a; g.drawImage(im.img, wx + im.x, im.y, im.w, im.h); g.globalAlpha = 1; };
    g.save(); g.beginPath(); q.forEach(([a, b], i) => (i ? g.lineTo(wx + a, b) : g.moveTo(wx + a, b))); g.closePath(); g.clip(); g.fillStyle = '#030409'; g.fillRect(wx + x0, yt, w, yb - yt); put(B[`off_gap${n}`], 0.55 * (1 - L)); put(B[`on_gap${n}`], L);
    const come = who.find(id => Guest.ready(id) && !(side + id in this.seen)); /* кадры догрузились, пока он уже стоит: до ухода не подменяем */ let c = this.comers[side]; if (come && c?.id !== come) c = this.comers[side] = new Guest(come);
    if (c) { if (come) c.aim(st.near?.[side] || 0, shut, !!st.calm); else c.leave(!!st.calm); if (c.gone) delete this.comers[side]; else c.draw(g, side, wx, L); }
    for (const id of who) { if (id === come) continue; // пока готовых кадров нет: тёмная фигура против света коридора, видно то, что горит у него самого. Чем ближе к входу, тем больше он в проёме
      const key = side + id, art = (this.guests[key] ||= Object.assign(actor(id), { mode: 'door', side: sx })), near = st.near?.[side] || 0; if (!(key in this.seen)) this.seen[key] = 0; art.near = near; art.reduce = !!st.calm; const e = 1 - (1 - clamp(this.seen[key] / 0.7)) ** 3, H0 = yb - yt, h = (id === 'comet' ? 0.92 : 0.86) * H0 * (0.88 + 0.12 * e + 0.2 * near), cx = mid + sx * (1 - e) * w * 0.7 - sx * near * w * 0.1, y = id === 'comet' ? hole[1] - h * (0.36 - near * 0.05) : yb - h * (1.03 - near * 0.1) - H0 * 0.05;
      if (L > 0) { g.globalCompositeOperation = 'lighter'; glow(g, mid, yt + H0 * 0.36, w * 1.15, '#7d9fb4', 0.42 * L * e, 1.5); g.globalCompositeOperation = 'source-over'; }
      const f = 0.2 + 0.8 * L; g.globalAlpha = e; stand(g, art, cx, y, h, { light: { amb: [0.02 + 0.05 * L, 0.02 + 0.045 * L, 0.026 + 0.04 * L], key: [0.62 * L * (0.4 + near), 0.4 * L * (0.4 + near), 0.2 * L * (0.4 + near)], dir: [-sx * 0.7, 0.05, 0.6], rim: [0.36 * f, 0.5 * f, 0.62 * f], hot: 0.75 + 0.6 * L, edge: 1.3 } }); g.globalAlpha = 1;
    }
    for (const key in this.seen) if (key.startsWith(side) && !who.includes(key.slice(side.length))) { delete this.seen[key]; delete this.guests[key]; }
    // плоскость створки уходит в глубину, поэтому подъём на экране — наклон по горизонтали
    const up = (1 - shut) * (DOOR.h - DOOR.edge), b = (sx * up) / DOOR.plane; g.transform(1, -b, 0, 1, 0, b * (wx + RW / 2)); if (L < 1) put(B[`off_slab${n}`], 1); put(B[`on_slab${n}`], L); g.restore();
    // удар об порог: пыль снизу
    const t = this.slam[side]; if (t < 0.7 && (L > 0.2 || st.morning)) { g.save(); const r = t / 0.7; for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7, a = q[0], c = q[3], X = wx + a[0] + (c[0] - a[0]) * u, Y = a[1] + (c[1] - a[1]) * u; glow(g, X - sx * r * (14 + i * 3), Y - r * (10 + ((i * 37) % 23)), 16 + r * 34, '#b9a88a', 0.2 * (1 - r) ** 1.4, 1.2); } g.restore(); }
  }
  // лампочки над дверями и сами кнопки: горят, когда дверь закрыта
  lights(g, wx, st, L) {
    g.save(); g.globalCompositeOperation = 'lighter'; const dead = st.dead || {};
    for (const s of SIDES) { const { bulb, btn } = this.gap[s], on = st.doors[s] > 0.6, x = wx + btn[0], y = btn[1]; if (dead[s]) continue; if (on) { glow(g, wx + bulb[0], bulb[1], 58, '#ff8a3a', 0.6); glow(g, wx + bulb[0], bulb[1], 14, '#ffd9a0', 0.95); glow(g, x, y, 62, '#ff4a24', 0.62); glow(g, x, y, 15, '#ffb08a', 0.95); } else glow(g, x, y, 26, '#ff5a30', 0.2 + 0.12 * (1 - L)); if (this.push[s]) glow(g, x, y, 40, '#ffd0a8', 0.6 * this.push[s]); }
    g.restore();
  }
  // экран камер на пульте: пока на него не смотришь, там бегут помехи
  monitor(g, dx, L, st) {
    const [x, y, w, h] = this.crt; if (st.dead?.cams || st.noCrt) return; const t = this.t, X = dx + x, snow = once('snow', () => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), d = q.createImageData(128, 128); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() ** 2.4 * 255; d.data[i] = v * 0.62; d.data[i + 1] = v; d.data[i + 2] = v * 0.86; d.data[i + 3] = 255; } q.putImageData(d, 0, 0); return c; });
    g.save(); g.beginPath(); g.roundRect ? g.roundRect(X + 3, y + 3, w - 6, h - 6, 20) : g.rect(X + 3, y + 3, w - 6, h - 6); g.clip(); g.globalCompositeOperation = 'lighter'; const f = st.calm ? 0 : Math.floor(t * 14), a = (f * 53) % 60, b = (f * 97) % 60; g.globalAlpha = st.jam ? 0.5 : 0.3; g.drawImage(snow, a, b, 68, 51, X, y, w, h); g.globalAlpha = 1; glow(g, X + w / 2, y + h / 2, w * 0.7, '#5f9c86', st.jam ? 0.34 : 0.26); const r = ((t * 0.23) % 1.3) - 0.15; g.fillStyle = grad(g, 0, y + (r - 0.12) * h, 0, y + (r + 0.12) * h, 'rgba(150,220,195,0)', 'rgba(150,220,195,.16)'); g.fillRect(X, y + (r - 0.12) * h, w, h * 0.24);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.3; g.fillStyle = '#000'; for (let i = 0; i < h; i += 4) g.fillRect(X, y + i, w, 1.6); g.globalAlpha = 1; const v = g.createRadialGradient(X + w / 2, y + h / 2, h * 0.3, X + w / 2, y + h / 2, w * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = v; g.fillRect(X, y, w, h); g.restore();
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, X + w / 2, y + h / 2, w * 0.95, '#4f8a78', 0.12 + 0.06 * (1 - L)); if (this.push.cams) glow(g, X + w / 2, y + h / 2, w * 0.6, '#bfffe4', 0.4 * this.push.cams); g.restore();
  }
  // то, что на столе двигается: катушки, цифры часов, трубка, красная лампочка
  live(g, dx, L, st, D) {
    const B = A.booth, R = this.reelR, on = Math.max(L, D * 0.8); g.save(); g.translate(dx, 0);
    this.reelAt.forEach(([x, y], i) => { g.save(); g.translate(x, y); g.rotate(st.reels ? this.t * (i ? 2.9 : 2.3) : 0.4 + i); for (const [m, a] of [['off', 1], ['on', on]]) { const im = B[`${m}_reel${i}`]; if (im && a > 0) { g.globalAlpha = a; g.drawImage(im.img, -R, -R, R * 2, R * 2); } } g.restore(); });
    g.textAlign = 'center'; g.textBaseline = 'middle'; const k = this.digitK; g.font = `400 ${k * 0.088}px ${TYPE}`; [...st.clock].forEach((c, i) => { const [x, y] = this.digits[i]; g.fillStyle = on > 0.5 ? '#e2c994' : '#6f7f9e'; g.globalAlpha = on > 0.5 ? 0.92 : 0.6; g.fillText(c, x, y + 1); if (c !== ':') { g.globalAlpha = 0.85; g.fillStyle = '#050608'; g.fillRect(x - k * 0.0255, y - 0.7, k * 0.051, 1.5); } });
    { const r = st.ring ? Math.sin(this.t * 70) : 0, [x, y] = this.hold; g.save(); g.translate(x + (st.off ? 40 : 0), y + (st.off ? 60 : st.ring ? -3 - Math.abs(r) * 3 : 0)); g.rotate(st.off ? 0.5 : r * 0.05); for (const [m, a] of [['off', 1], ['on', on]]) { const im = B[`${m}_handset`]; if (im && a > 0) { g.globalAlpha = a; g.drawImage(im.img, im.x - x, im.y - y, im.w, im.h); } } g.restore(); }
    g.globalAlpha = 1; if (st.mic) { const [x, y] = this.led, [mx, my] = this.micAt; g.save(); g.globalCompositeOperation = 'lighter'; const beat = st.micOff ? 0.35 : 0.75 + 0.25 * Math.sin(this.t * 3); glow(g, x, y, st.micOn ? 96 : 52, '#ff3b25', (st.micOn ? 0.8 : 0.6) * beat); glow(g, x, y, 9, '#ff9a80', beat); glow(g, mx, my, st.micOn ? 60 : 38, '#ff5a3a', (st.micOn ? 0.6 : 0.3) * beat); g.restore(); if (st.micHold > 0) { g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(mx, my, 40, 0, 7); g.stroke(); g.lineWidth = 4.5; g.strokeStyle = '#ff7a52'; g.beginPath(); g.arc(mx, my, 40, -Math.PI / 2, -Math.PI / 2 + st.micHold * 6.283); g.stroke(); } }
    g.restore();
  }
  // попали ли пальцем в телефон; координаты экрана
  onPhone(x, y, pan) { const X = x / this.k - this.shift(1, pan), Y = y / this.k - this.oy, [a, b, k] = this.phone; return Math.abs(X - a) < k * 0.22 && Y > b - k * 0.26 && Y < b + k * 0.1; }
}
