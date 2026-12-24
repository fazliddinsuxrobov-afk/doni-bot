// Физика «Подарка на нитке»: нитки на верле, вентиляторы, сосульки, крючки. Без DOM, чтобы проверять уровни в node.
export const W = 360, H = 620, DT = 1 / 120, GR = 20;
const GRAV = 1000, DAMP = 0.9992, ITER = 18, HEAVY = 0.07;

function makeRope(x, y, len, g) {
  const n = Math.max(2, Math.round(len / 13)), pts = [];
  for (let i = 0; i < n; i++) { const q = i / n, px = x + (g.x - x) * q, py = y + (g.y - y) * q; pts.push({ x: px, y: py, ox: px, oy: py }); }
  return { x, y, len, seg: len / n, pts, cut: false, fade: 1 };
}
export function create(L) {
  const gift = { x: L.gift[0], y: L.gift[1], ox: L.gift[0], oy: L.gift[1], rot: 0 };
  return { L, gift, ropes: L.pegs.map(([x, y, len]) => makeRope(x, y, len, gift)), hooks: (L.hooks || []).map(([x, y, r]) => ({ x, y, r, used: false })), stars: (L.stars || []).map(([x, y]) => ({ x, y, got: false })), got: 0, t: 0, state: 'play' };
}
export const inFan = (f, x, y) => { const [fx, fy, dx, dy, len] = f, a = (x - fx) * dx + (y - fy) * dy, b = Math.abs((x - fx) * -dy + (y - fy) * dx); return a > -8 && a < len && b < 38 ? 1 - (a / len) * 0.6 : 0; };
const fanPower = f => f[5] || 1500;

export function step(s, ev = {}) {
  if (s.state !== 'play') { ropesOnly(s); return; }
  s.t += DT;
  const g = s.gift; let ax = 0, ay = GRAV;
  for (const f of s.L.fans || []) { const k = inFan(f, g.x, g.y); ax += f[2] * fanPower(f) * k; ay += f[3] * fanPower(f) * k; }
  const vx = (g.x - g.ox) * DAMP, vy = (g.y - g.oy) * DAMP;
  g.ox = g.x; g.oy = g.y; g.x += vx + ax * DT * DT; g.y += vy + ay * DT * DT;
  ropesOnly(s);
  g.rot += (Math.max(-0.5, Math.min(0.5, (g.x - g.ox) * 0.09)) - g.rot) * 0.06;
  for (const h of s.hooks) if (!h.used && Math.hypot(h.x - g.x, h.y - g.y) < h.r) { h.used = true; s.ropes.push(makeRope(h.x, h.y, Math.max(40, Math.hypot(h.x - g.x, h.y - g.y)), g)); ev.hook?.(h); }
  for (const st of s.stars) if (!st.got && Math.hypot(st.x - g.x, st.y - g.y) < GR + 14) { st.got = true; s.got++; ev.star?.(st); }
  for (const [x, y, w] of s.L.ice || []) { const nx = Math.max(x - w / 2, Math.min(g.x, x + w / 2)), ny = Math.max(y - 9, Math.min(g.y, y + 9)); if (Math.hypot(nx - g.x, ny - g.y) < GR - 5) { s.state = 'broke'; ev.broke?.(); return; } }
  const [sx, sy] = s.L.sack;
  if (Math.abs(g.x - sx) < 34 && g.y > sy - 44 && g.y < sy - 14 && g.y > g.oy) { s.state = 'win'; ev.win?.(); return; }
  if (g.y > H + 50 || g.x < -60 || g.x > W + 60 || g.y < -160) { s.state = 'lost'; ev.lost?.(); }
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
