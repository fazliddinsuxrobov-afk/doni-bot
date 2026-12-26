// Физика «Подарка на нитке»: нитки на верле и всё, что встречается подарку. Без DOM, чтобы проверять уровни в node.
// Уровень: gift [x, y], sack [x, y, размах, период], stars, bells (мешок завязан, пока не собраны), ropes — в pegs:
//   [x, y, длина]  |  [x, y, длина, 'e', упругость] — резинка  |  [x, y, длина, 'm', размах x, размах y, период] — катушка на рельсе
// hooks [x, y, радиус], pads [x, y, ширина, наклон, сила], bubs [x, y], ice [x, y, ширина, размах x, размах y, период],
// fans [x, y, dx, dy, длина, сила, 1 — с кнопкой и включён | 2 — с кнопкой и выключен], ramps [x, y, ширина, наклон], cracks [x, y, ширина],
// ports [вход x, y, выход x, y, куда вылетает], guns [x, y, наклон, качание, период, сила], mags [x, y, радиус, включён, размах x, размах y, период], flips [x, y]
// Углы — в градусах от «вверх» по часовой стрелке.
export const W = 360, H = 620, DT = 1 / 120, GR = 20;
const RAD = Math.PI / 180, GRAV = 1000, DAMP = 0.9992, ITER = 18, HEAVY = 0.07;
export const CRACK = 0.7; // столько держит хрупкий лёд

function makeRope(x, y, len, g) {
  const n = Math.max(2, Math.round(len / 13)), pts = [];
  for (let i = 0; i < n; i++) { const q = i / n, px = x + (g.x - x) * q, py = y + (g.y - y) * q; pts.push({ x: px, y: py, ox: px, oy: py }); }
  return { x, y, len, seg: len / n, pts, cut: false, fade: 1 };
}
// обычная нитка, резинка или нитка на ездящей катушке
function hang([x, y, len, kind, a, b, T], g) {
  const r = makeRope(x, y, len, g);
  if (kind === 'e') r.el = a;
  if (kind === 'm') r.mv = [x, y, a, b, T];
  return r;
}
export function create(L) {
  const gift = { x: L.gift[0], y: L.gift[1], ox: L.gift[0], oy: L.gift[1], rot: 0 };
  const guns = (L.guns || []).map(([x, y, deg, sway, T, pow]) => ({ x, y, deg, sway, T, pow, shut: false, kick: 0 }));
  return {
    // сторона тяжести: 1 — вниз, -1 — вверх; gun — пушка, в которой лежит подарок; held — магнит, который его держит
    gs: 1, gun: guns.find(q => q.x === gift.x && q.y === gift.y) || null, held: null, still: 0, guns,
    fans: (L.fans || []).map(f => ({ f, on: f[6] !== 2 })), ramps: (L.ramps || []).map(([x, y, w, deg]) => ({ x, y, w, a: deg * RAD, hit: 0 })), cracks: (L.cracks || []).map(([x, y, w]) => ({ x, y, w, a: 0, left: null })),
    ports: (L.ports || []).map(([x, y, x2, y2, deg]) => ({ x, y, x2, y2, deg, hit: 0 })), bells: (L.bells || []).map(([x, y]) => ({ x, y, got: false })), mags: (L.mags || []).map((m, i) => ({ m, i, on: !!m[3] })), flips: (L.flips || []).map(([x, y]) => ({ x, y })),
    L, gift, ropes: L.pegs.map(p => hang(p, gift)), hooks: (L.hooks || []).map(([x, y, r]) => ({ x, y, r, used: false })), stars: (L.stars || []).map(([x, y]) => ({ x, y, got: false })), got: 0, t: 0, state: 'play',
    pads: (L.pads || []).map(([x, y, w, deg, pow]) => ({ x, y, w, a: (deg * Math.PI) / 180, pow, hit: 0 })), bubs: (L.bubs || []).map(([x, y]) => ({ x, y, used: false })), bubble: false, idle: 0, sway: null };
}
// сосульки и мешок могут ездить: [x, y, ширина, размах по x, размах по y, период], [x, y, размах, период]
const wave = (t, T) => (T ? Math.sin((t * 2 * Math.PI) / T) : 0);
export const iceAt = (i, t) => { const k = wave(t, i[5]); return [i[0] + (i[3] || 0) * k, i[1] + (i[4] || 0) * k, i[2]]; };
export const sackAt = (L, t) => [L.sack[0] + (L.sack[2] || 0) * wave(t, L.sack[3]), L.sack[1]];
export const magAt = (m, t) => { const k = wave(t, m[6]); return [m[0] + (m[4] || 0) * k, m[1] + (m[5] || 0) * k]; };
export const gunDeg = (q, t) => q.deg + q.sway * wave(t, q.T);
export const shut = s => s.bells.some(b => !b.got);
const dir = deg => [Math.sin(deg * RAD), -Math.cos(deg * RAD)];
// копия состояния: чтобы бот в проверках мог попробовать много раз с одного места
export function clone(s) {
  const each = a => a.map(o => ({ ...o })), ropes = s.ropes.map(r => ({ ...r, pts: each(r.pts) })), same = (a, b, o) => (o ? b[a.indexOf(o)] : null);
  const c = { ...s, gift: { ...s.gift }, ropes, sway: s.sway && { ...s.sway, r: same(s.ropes, ropes, s.sway.r) } };
  for (const k of ['hooks', 'stars', 'pads', 'bubs', 'guns', 'fans', 'ramps', 'cracks', 'ports', 'bells', 'mags', 'flips']) c[k] = each(s[k]);
  c.gun = same(s.guns, c.guns, s.gun); c.held = same(s.mags, c.mags, s.held); return c;
}

// ---------- что можно нажать ----------
export function taps(s) {
  if (s.state !== 'play') return []; const out = [];
  if (s.bubble) out.push({ k: 'bubble', x: s.gift.x, y: s.gift.y, r: 48 });
  if (s.gun) out.push({ k: 'gun', o: s.gun, x: s.gun.x, y: s.gun.y, r: 58 });
  for (const o of s.fans) if (o.f[6]) out.push({ k: 'fan', o, x: o.f[0], y: o.f[1], r: 42 });
  for (const o of s.mags) { const [x, y] = magAt(o.m, s.t); out.push({ k: 'mag', o, x, y, r: 42 }); }
  for (const o of s.flips) out.push({ k: 'flip', o, x: o.x, y: o.y, r: 38 });
  return out;
}
export function tap(s, a) {
  const g = s.gift;
  if (a.k === 'bubble') return pop(s);
  if (a.k === 'fan' || a.k === 'mag') a.o.on = !a.o.on;
  if (a.k === 'flip') { s.gs = -s.gs; s.sway = null; }
  if (a.k === 'gun') {
    const q = a.o, [dx, dy] = dir(gunDeg(q, s.t)); s.gun = null; q.shut = true; q.kick = 1;
    g.x = q.x + dx * 34; g.y = q.y + dy * 34; g.ox = g.x - dx * q.pow * DT; g.oy = g.y - dy * q.pow * DT;
  }
  return true;
}
export function pop(s) { if (!s.bubble) return false; s.bubble = false; return true; }
export const inFan = (f, x, y) => { const [fx, fy, dx, dy, len] = f, a = (x - fx) * dx + (y - fy) * dy, b = Math.abs((x - fx) * -dy + (y - fy) * dx); return a > -8 && a < len && b < 38 ? 1 - (a / len) * 0.6 : 0; };
const fanPower = f => f[5] || 1500;

export function step(s, ev = {}) {
  if (s.state !== 'play') { ropesOnly(s); return; }
  s.t += DT;
  const g = s.gift, G = GRAV * s.gs; let ax = 0, ay = G, damp = DAMP, springy = false, stiff = false;
  for (const r of s.ropes) if (r.mv) { const k = wave(s.t, r.mv[4]); r.x = r.mv[0] + r.mv[2] * k; r.y = r.mv[1] + r.mv[3] * k; if (!r.cut) damp = 0.9975; }
  for (const q of s.guns) { q.kick = Math.max(0, q.kick - DT * 3); if (q.shut && Math.hypot(q.x - g.x, q.y - g.y) > 62) q.shut = false; }
  // подарок лежит в пушке и ждёт выстрела
  if (s.gun) { g.x = g.ox = s.gun.x; g.y = g.oy = s.gun.y; s.idle = 0; ropesOnly(s); return; }
  for (const { f, on } of s.fans) { if (!on) continue; const k = inFan(f, g.x, g.y); ax += f[2] * fanPower(f) * k; ay += f[3] * fanPower(f) * k; }
  for (const r of s.ropes) {
    if (r.cut) continue; if (!r.el) { stiff = true; continue; }
    springy = true; const dx = r.x - g.x, dy = r.y - g.y, d = Math.hypot(dx, dy); if (d > r.len) { const k = r.el * (d - r.len) / d; ax += dx * k; ay += dy * k; }
  }
  // на резинке подарок прыгает без остановки, чтобы момент для разреза всегда повторялся
  if (springy && !stiff) damp = 1;
  s.held = null;
  for (const o of s.mags) {
    if (!o.on) continue; const [mx, my] = magAt(o.m, s.t), dx = mx - g.x, dy = my - g.y, d = Math.hypot(dx, dy); if (d > o.m[2]) continue;
    // магнит подтягивает к себе и держит: сила у него не бесконечная, быстрый подарок с края может проскочить
    const [px, py] = magAt(o.m, s.t - DT), q = Math.min(6, 420 / (d + 1)), fx = ((mx - px) / DT + dx * q - (g.x - g.ox) / DT) * 14, fy = ((my - py) / DT + dy * q - (g.y - g.oy) / DT) * 14 - ay, f = Math.hypot(fx, fy), k = Math.min(1, 5200 / (f + 1));
    ax += fx * k; ay += fy * k; s.held = o; if (o.near !== true) { o.near = true; ev.mag?.(o); }
  }
  for (const o of s.mags) if (s.held !== o) o.near = false;
  const vx = (g.x - g.ox) * damp, vy = (g.y - g.oy) * damp;
  // в пузыре подарок лёгкий: плавно всплывает, ветер его сносит
  if (s.bubble) { ax = (ax * 0.3) - (vx / DT) * 1.6; ay = (ay - G) * 0.3 + (-105 - vy / DT) * 4; }
  g.ox = g.x; g.oy = g.y; g.x += vx + ax * DT * DT; g.y += vy + ay * DT * DT;
  ropesOnly(s); keepSwing(s);
  g.rot += (Math.max(-0.5, Math.min(0.5, (g.x - g.ox) * 0.09)) - g.rot) * 0.06;
  for (const h of s.hooks) if (!h.used && Math.hypot(h.x - g.x, h.y - g.y) < h.r) { h.used = true; s.ropes.push(makeRope(h.x, h.y, Math.max(40, Math.hypot(h.x - g.x, h.y - g.y)), g)); ev.hook?.(h); }
  for (const b of s.bubs) if (!b.used && !s.bubble && Math.hypot(b.x - g.x, b.y - g.y) < 34) { b.used = true; s.bubble = true; ev.bubble?.(b); }
  for (const p of s.pads) {
    p.hit = Math.max(0, p.hit - DT * 4);
    const nx = Math.sin(p.a), ny = -Math.cos(p.a), rx = g.x - p.x, ry = g.y - p.y, d = rx * nx + ry * ny, along = Math.abs(-rx * ny + ry * nx), wx = g.x - g.ox, wy = g.y - g.oy, vn = wx * nx + wy * ny;
    if (vn < 0 && d < GR && d > -14 && along < p.w / 2 + 8) {
      // скорость вдоль барабана гасится, поперёк — всегда одна и та же, чтобы прыжок был предсказуемым
      const tx = -ny, ty = nx, vt = (wx * tx + wy * ty) * 0.6, k = p.pow * DT * (s.bubble ? 0.4 : 1);
      g.x += nx * (GR - d); g.y += ny * (GR - d); g.ox = g.x - nx * k - tx * vt; g.oy = g.y - ny * k - ty * vt; p.hit = 1; ev.pad?.(p);
    }
  }
  let touch = false;
  for (const q of s.ramps) { q.hit = Math.max(0, q.hit - DT * 5); if (rest(g, q, 0.999)) { touch = true; if (!q.hit) ev.ramp?.(q); q.hit = 1; } }
  for (const q of s.cracks) {
    if (q.left !== null) { q.left -= DT; if (q.left <= 0) { ev.crash?.(q); continue; } }
    if (rest(g, q, 0.85)) { touch = true; if (q.left === null) { q.left = CRACK; ev.crack?.(q); } }
  }
  if (s.cracks.some(q => q.left !== null && q.left <= 0)) s.cracks = s.cracks.filter(q => q.left === null || q.left > 0);
  for (const p of s.ports) {
    p.hit = Math.max(0, p.hit - DT * 2); if (Math.hypot(p.x - g.x, p.y - g.y) > 25) continue;
    const [dx, dy] = dir(p.deg), v = Math.max(260, Math.min(620, Math.hypot(g.x - g.ox, g.y - g.oy) / DT)); tear(s);
    ev.port?.(p); p.hit = 1; g.x = p.x2 + dx * 8; g.y = p.y2 + dy * 8; g.ox = g.x - dx * v * DT; g.oy = g.y - dy * v * DT;
  }
  for (const q of s.guns) if (!q.shut && Math.hypot(q.x - g.x, q.y - g.y) < 28) { tear(s); s.bubble = false; s.gun = q; g.x = g.ox = q.x; g.y = g.oy = q.y; ev.gun?.(q); return; }
  for (const b of s.bells) if (!b.got && Math.hypot(b.x - g.x, b.y - g.y) < GR + 15) { b.got = true; ev.bell?.(b); }
  for (const st of s.stars) if (!st.got && Math.hypot(st.x - g.x, st.y - g.y) < GR + 14) { st.got = true; s.got++; ev.star?.(st); }
  for (const it of s.L.ice || []) { const [x, y, w] = iceAt(it, s.t); const nx = Math.max(x - w / 2, Math.min(g.x, x + w / 2)), ny = Math.max(y - 9, Math.min(g.y, y + 9)); if (Math.hypot(nx - g.x, ny - g.y) < GR - 5) { s.state = 'broke'; ev.broke?.(); return; } }
  const [sx, sy] = sackAt(s.L, s.t);
  if (!s.bubble && Math.abs(g.x - sx) < 42 && g.y > sy - 44 && g.y < sy - 14 && g.y > g.oy) { if (shut(s)) { s.state = 'lost'; s.why = 'shut'; ev.lost?.(); } else { s.state = 'win'; ev.win?.(); } return; }
  // подарок свободен, но никуда не летит (завис над вентилятором): ждать нечего
  const free = !s.bubble && !s.held && s.ropes.every(r => r.cut), knobs = s.mags.length || s.flips.length || s.fans.some(o => o.f[6]);
  s.idle = free ? s.idle + DT : 0;
  // застрял на горке: тоже ждать нечего
  s.still = free && touch && !knobs && Math.hypot(g.x - g.ox, g.y - g.oy) < 0.06 ? s.still + DT : 0;
  // мимо мешка: подарок остаётся лежать на полу
  if (g.y > 588) { g.y = 588; s.state = 'lost'; ev.lost?.(); return; }
  // пузырь без нитки, улетевший за верхний край, уже не вернуть: не заставляем ждать
  const gone = s.bubble && g.y < -40 && s.ropes.every(r => r.cut);
  if (gone || g.x < -60 || g.x > W + 60 || g.y < -160 || s.idle > (knobs ? 14 : 7) || s.still > 1.2) { s.state = 'lost'; ev.lost?.(); }
}
// Пока подарок висит на одной нитке, он качается без остановки: сколько ни думай над уровнем, момент для разреза повторится
function keepSwing(s) {
  const g = s.gift, G = GRAV * s.gs, live = s.ropes.filter(r => !r.cut), r = live[0];
  if (live.length !== 1 || s.bubble || s.held || r.el || r.mv) { s.sway = null; return; }
  if (s.sway?.r !== r) s.sway = { r, t: s.t, e: null };
  const dx = g.x - r.x, dy = g.y - r.y; if (Math.hypot(dx, dy) < r.len * 0.99 || s.fans.some(o => o.on && inFan(o.f, g.x, g.y))) return;
  const vx = (g.x - g.ox) / DT, vy = (g.y - g.oy) / DT, v2 = vx * vx + vy * vy, e = v2 / 2 - G * g.y;
  if (s.sway.e === null) { if (s.t - s.sway.t > 0.12) s.sway.e = e; return; }
  const want = 2 * (s.sway.e + G * g.y); if (v2 < 400 || want <= v2) return;
  const k = Math.min(1.01, Math.sqrt(want / v2)); g.ox = g.x - (g.x - g.ox) * k; g.oy = g.y - (g.y - g.oy) * k;
}
// подарок лежит на дощечке или скользит по ней; slip — сколько скорости вдоль неё остаётся
function rest(g, q, slip) {
  const cx = Math.cos(q.a), cy = Math.sin(q.a), rx = g.x - q.x, ry = g.y - q.y, k = Math.max(-q.w / 2, Math.min(q.w / 2, rx * cx + ry * cy)), nx = rx - cx * k, ny = ry - cy * k, d = Math.hypot(nx, ny);
  if (d >= GR + 3 || d < 1e-6) return false;
  const ux = nx / d, uy = ny / d; let vx = g.x - g.ox, vy = g.y - g.oy; const vn = vx * ux + vy * uy;
  if (vn < 0) { vx -= ux * vn * 1.12; vy -= uy * vn * 1.12; }
  g.x += ux * (GR + 3 - d); g.y += uy * (GR + 3 - d); g.ox = g.x - vx * slip; g.oy = g.y - vy * slip; return true;
}
// портал и пушка обрывают все нитки
const tear = s => { for (const r of s.ropes) if (!r.cut) snip(s, r, r.pts.length - 1); s.sway = null; };
function ropesOnly(s) {
  const g = s.gift, live = s.state === 'play' && !s.gun, G = GRAV * s.gs;
  for (const r of s.ropes) {
    if (r.cut) r.fade -= DT * 1.6;
    for (let i = 1; i < r.pts.length; i++) { const p = r.pts[i], vx = (p.x - p.ox) * 0.985, vy = (p.y - p.oy) * 0.985; p.ox = p.x; p.oy = p.y; p.x += vx; p.y += vy + G * DT * DT; }
  }
  s.ropes = s.ropes.filter(r => r.fade > 0);
  // резинка всегда прямая: тянет сама, а не звеньями
  for (const r of s.ropes) if (r.el && !r.cut) r.pts.forEach((p, i) => { const q = i / r.pts.length; p.ox = p.x; p.oy = p.y; p.x = r.x + (g.x - r.x) * q; p.y = r.y + (g.y - r.y) * q; });
  for (let k = 0; k < ITER; k++) for (const r of s.ropes) {
    if (r.el && !r.cut) continue;
    const p = r.pts; p[0].x = r.x; p[0].y = r.y;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], last = i === p.length - 1, b = last ? g : p[i + 1];
      if (last && (r.cut || !live)) break;
      if (r.cut && i + 1 === r.at) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1e-6; // не hypot: он в разы медленнее, а место самое горячее
      if (d <= r.seg) continue;
      const wa = i === 0 ? 0 : 1, wb = last ? HEAVY : 1, q = (d - r.seg) / d / (wa + wb);
      a.x += dx * q * wa; a.y += dy * q * wa; b.x -= dx * q * wb; b.y -= dy * q * wb;
    }
    // подарок никогда не дальше длины нитки
    if (!r.cut && live) { const dx = g.x - r.x, dy = g.y - r.y, d = Math.hypot(dx, dy); if (d > r.len) { g.x = r.x + (dx / d) * r.len; g.y = r.y + (dy / d) * r.len; } }
  }
}
const cross = (ax, ay, bx, by, cx, cy, dx, dy) => { const o = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px); return o(ax, ay, bx, by, cx, cy) * o(ax, ay, bx, by, dx, dy) <= 0 && o(cx, cy, dx, dy, ax, ay) * o(cx, cy, dx, dy, bx, by) <= 0; };
export function snip(s, r, at = r.pts.length >> 1) { r.cut = true; r.at = at; }
export function swipe(s, x1, y1, x2, y2) {
  let n = 0;
  if (Math.hypot(x2 - x1, y2 - y1) < 0.5) return 0;
  for (const r of s.ropes) {
    if (r.cut) continue;
    for (let i = 0; i < r.pts.length; i++) { const a = r.pts[i], b = r.pts[i + 1] || s.gift; if (cross(x1, y1, x2, y2, a.x, a.y, b.x, b.y)) { snip(s, r, i + 1); n++; break; } }
  }
  return n;
}
