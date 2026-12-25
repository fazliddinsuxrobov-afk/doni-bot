// Физика «Подарка на нитке»: нитки на верле, вентиляторы, сосульки, крючки, барабаны, пузыри. Без DOM, чтобы проверять уровни в node.
export const W = 360, H = 620, DT = 1 / 120, GR = 20;
const GRAV = 1000, DAMP = 0.9992, ITER = 18, HEAVY = 0.07;

function makeRope(x, y, len, g) {
  const n = Math.max(2, Math.round(len / 13)), pts = [];
  for (let i = 0; i < n; i++) { const q = i / n, px = x + (g.x - x) * q, py = y + (g.y - y) * q; pts.push({ x: px, y: py, ox: px, oy: py }); }
  return { x, y, len, seg: len / n, pts, cut: false, fade: 1 };
}
export function create(L) {
  const gift = { x: L.gift[0], y: L.gift[1], ox: L.gift[0], oy: L.gift[1], rot: 0 };
  return { L, gift, ropes: L.pegs.map(([x, y, len]) => makeRope(x, y, len, gift)), hooks: (L.hooks || []).map(([x, y, r]) => ({ x, y, r, used: false })), stars: (L.stars || []).map(([x, y]) => ({ x, y, got: false })), got: 0, t: 0, state: 'play',
    pads: (L.pads || []).map(([x, y, w, deg, pow]) => ({ x, y, w, a: (deg * Math.PI) / 180, pow, hit: 0 })), bubs: (L.bubs || []).map(([x, y]) => ({ x, y, used: false })), bubble: false, idle: 0, sway: null };
}
// сосульки и мешок могут ездить: [x, y, ширина, размах по x, размах по y, период], [x, y, размах, период]
const wave = (t, T) => (T ? Math.sin((t * 2 * Math.PI) / T) : 0);
export const iceAt = (i, t) => { const k = wave(t, i[5]); return [i[0] + (i[3] || 0) * k, i[1] + (i[4] || 0) * k, i[2]]; };
export const sackAt = (L, t) => [L.sack[0] + (L.sack[2] || 0) * wave(t, L.sack[3]), L.sack[1]];
export function pop(s) { if (!s.bubble) return false; s.bubble = false; return true; }
export const inFan = (f, x, y) => { const [fx, fy, dx, dy, len] = f, a = (x - fx) * dx + (y - fy) * dy, b = Math.abs((x - fx) * -dy + (y - fy) * dx); return a > -8 && a < len && b < 38 ? 1 - (a / len) * 0.6 : 0; };
const fanPower = f => f[5] || 1500;

export function step(s, ev = {}) {
  if (s.state !== 'play') { ropesOnly(s); return; }
  s.t += DT;
  const g = s.gift; let ax = 0, ay = GRAV;
  for (const f of s.L.fans || []) { const k = inFan(f, g.x, g.y); ax += f[2] * fanPower(f) * k; ay += f[3] * fanPower(f) * k; }
  const vx = (g.x - g.ox) * DAMP, vy = (g.y - g.oy) * DAMP;
  // в пузыре подарок лёгкий: плавно всплывает, ветер его сносит
  if (s.bubble) { ax = (ax * 0.3) - (vx / DT) * 1.6; ay = (ay - GRAV) * 0.3 + (-105 - vy / DT) * 4; }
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
  for (const st of s.stars) if (!st.got && Math.hypot(st.x - g.x, st.y - g.y) < GR + 14) { st.got = true; s.got++; ev.star?.(st); }
  for (const it of s.L.ice || []) { const [x, y, w] = iceAt(it, s.t); const nx = Math.max(x - w / 2, Math.min(g.x, x + w / 2)), ny = Math.max(y - 9, Math.min(g.y, y + 9)); if (Math.hypot(nx - g.x, ny - g.y) < GR - 5) { s.state = 'broke'; ev.broke?.(); return; } }
  const [sx, sy] = sackAt(s.L, s.t);
  if (!s.bubble && Math.abs(g.x - sx) < 42 && g.y > sy - 44 && g.y < sy - 14 && g.y > g.oy) { s.state = 'win'; ev.win?.(); return; }
  // подарок свободен, но никуда не летит (завис над вентилятором): ждать нечего
  s.idle = s.bubble || s.ropes.some(r => !r.cut) ? 0 : s.idle + DT;
  // мимо мешка: подарок остаётся лежать на полу
  if (g.y > 588) { g.y = 588; s.state = 'lost'; ev.lost?.(); return; }
  // пузырь без нитки, улетевший за верхний край, уже не вернуть: не заставляем ждать
  const gone = s.bubble && g.y < -40 && s.ropes.every(r => r.cut);
  if (gone || g.x < -60 || g.x > W + 60 || g.y < -160 || s.idle > 7) { s.state = 'lost'; ev.lost?.(); }
}
// Пока подарок висит на одной нитке, он качается без остановки: сколько ни думай над уровнем, момент для разреза повторится
function keepSwing(s) {
  const g = s.gift, live = s.ropes.filter(r => !r.cut), r = live[0];
  if (live.length !== 1 || s.bubble) { s.sway = null; return; }
  if (s.sway?.r !== r) s.sway = { r, t: s.t, e: null };
  const dx = g.x - r.x, dy = g.y - r.y; if (Math.hypot(dx, dy) < r.len * 0.99 || (s.L.fans || []).some(f => inFan(f, g.x, g.y))) return;
  const vx = (g.x - g.ox) / DT, vy = (g.y - g.oy) / DT, v2 = vx * vx + vy * vy, e = v2 / 2 - GRAV * g.y;
  if (s.sway.e === null) { if (s.t - s.sway.t > 0.12) s.sway.e = e; return; }
  const want = 2 * (s.sway.e + GRAV * g.y); if (v2 < 400 || want <= v2) return;
  const k = Math.min(1.01, Math.sqrt(want / v2)); g.ox = g.x - (g.x - g.ox) * k; g.oy = g.y - (g.y - g.oy) * k;
}
function ropesOnly(s) {
  const g = s.gift, live = s.state === 'play';
  for (const r of s.ropes) {
    if (r.cut) r.fade -= DT * 1.6;
    for (let i = 1; i < r.pts.length; i++) { const p = r.pts[i], vx = (p.x - p.ox) * 0.985, vy = (p.y - p.oy) * 0.985; p.ox = p.x; p.oy = p.y; p.x += vx; p.y += vy + GRAV * DT * DT; }
  }
  s.ropes = s.ropes.filter(r => r.fade > 0);
  for (let k = 0; k < ITER; k++) for (const r of s.ropes) {
    const p = r.pts; p[0].x = r.x; p[0].y = r.y;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], last = i === p.length - 1, b = last ? g : p[i + 1];
      if (last && (r.cut || !live)) break;
      if (r.cut && i + 1 === r.at) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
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
