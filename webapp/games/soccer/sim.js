// Футбол без картинок: шаг мира, бот и упаковка состояния для сети. Одинаково считается у обоих игроков.
export const W = 580, G = 400, DT = 1 / 60, BR = 17, GW = 52, GH = 148, TOP = G - 640, TIME = 75 * 60, CAP = 7;
export const LEFT = 1, RIGHT = 2, JUMP = 4, KICK = 8, ITEMS = ['ice', 'big', 'pow'];
const player = i => ({ x: i ? W * 0.72 : W * 0.28, y: G, vx: 0, vy: 0, kick: 0, cool: 0, pow: 0, ice: 0, big: 0, pin: 0 });
const place = (s, to) => { for (const i of [0, 1]) Object.assign(s.p[i], { x: i ? W * 0.72 : W * 0.28, y: G, vx: 0, vy: 0, kick: 0, cool: 0, ice: 0, pin: 0 }); Object.assign(s.b, { x: W / 2, y: G - 230, vx: to * 40, vy: 0, fire: 0, last: -1 }); };
export function create(seed = 1) { const s = { tick: 0, phase: 0, wait: 170, time: TIME, gold: 0, seed: seed | 0 || 1, next: 500, c: { hit: 0, sup: 0, hop: 0, got: 0, jump: 0 }, score: [0, 0], p: [player(0), player(1)], b: { x: W / 2, y: G - 230, vx: 0, vy: 0, fire: 0, last: -1 }, it: null }; return s; }
// phase: 0 отсчёт, 1 игра, 2 гол, 3 конец
const rnd = s => { s.seed = (Math.imul(s.seed, 1103515245) + 12345) & 0x7fffffff; return s.seed / 0x7fffffff; };
const scale = p => (p.big > 0 ? 1.42 : 1), dirOf = i => (i ? -1 : 1);

function movePlayer(s, i, inp) {
  const p = s.p[i], froze = p.ice > 0, k = scale(p); if (froze) inp = 0; p.ice = Math.max(0, p.ice - 1); p.big = Math.max(0, p.big - 1); p.cool = Math.max(0, p.cool - 1); p.kick = Math.max(0, p.kick - 1);
  const ground = p.y >= G - 0.01, want = ((inp & RIGHT ? 1 : 0) - (inp & LEFT ? 1 : 0)) * 262, acc = ground ? 0.24 : 0.1; p.vx += (want - p.vx) * (froze ? 0.05 : acc);
  if (inp & JUMP && ground) { p.vy = -610; s.c.jump++; } if (!(inp & JUMP) && p.vy < -260) p.vy = -260; // отпустил раньше — прыжок ниже
  if (inp & KICK && !(p.pin & KICK) && !p.cool) { p.kick = 11; p.cool = 19; } p.pin = inp;
  p.vy += 1750 * DT; p.x += p.vx * DT; p.y += p.vy * DT; if (p.y > G) { p.y = G; p.vy = 0; } const m = 30 * k; if (p.x < m) { p.x = m; p.vx = 0; } if (p.x > W - m) { p.x = W - m; p.vx = 0; }
}
function bump(b, x, y, r, vx, vy, e) {
  let nx = b.x - x, ny = b.y - y; const q = nx * nx + ny * ny, m = r + BR; if (q >= m * m) return false; const d = Math.sqrt(q) || 0.01; nx = q ? nx / d : 0; ny = q ? ny / d : -1;
  b.x = x + nx * m; b.y = y + ny * m; const v = (b.vx - vx) * nx + (b.vy - vy) * ny; if (v < 0) { b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; } return true;
}
function touch(s, i) {
  const p = s.p[i], b = s.b, k = scale(p), o = s.p[1 - i], d = dirOf(i);
  // удар ногой
  if (p.kick > 3) {
    const fx = p.x + d * 24 * k, fy = p.y - 20 * k, dx = b.x - fx, dy = b.y - fy, r = 33 * k + BR;
    if (dx * dx + dy * dy < r * r) {
      const back = p.vx * d < -60, up = dy < -14; p.kick = 3; b.last = i; s.c.hit++;
      if (p.pow >= 1) { p.pow = 0; b.vx = d * 1010; b.vy = up ? -40 : -190; b.fire = 80; s.c.sup++; } else { b.vx = d * (back ? 300 : 560 + Math.abs(p.vx) * 0.35) * (k > 1 ? 1.15 : 1); b.vy = back ? -610 : up ? -250 : -390; p.pow = Math.min(1, p.pow + 0.1); b.fire = 0; }
      return true;
    }
  }
  const hit = bump(b, p.x, p.y - 62 * k, 31 * k, p.vx, p.vy, 0.62) | bump(b, p.x, p.y - 26 * k, 26 * k, p.vx, p.vy, 0.35); if (!hit) return false;
  if (b.fire > 0 && b.last !== i) { p.vx = b.vx > 0 ? 420 : -420; p.vx = dirOf(i) * -420; p.vy = -240; p.ice = Math.max(p.ice, 24); b.fire = 0; b.vx *= 0.55; } b.last = i; return true;
}
function goals(s, ev) {
  const b = s.b, y = G - GH;
  for (const side of [0, 1]) {
    // перекладина: отрезок от стены до штанги
    const x1 = side ? W - GW : 0, x2 = side ? W : GW, cx = Math.max(x1, Math.min(x2, b.x)); if (bump(b, cx, y, 5, 0, 0, 0.6)) { s.c.hop++; if (b.y < y) b.vx += (side ? -1 : 1) * 46; }
    if (b.y > y + 4 && (side ? b.x > W - GW + 14 : b.x < GW - 14)) return side ? 0 : 1;
  }
  return -1;
}
// ghost — предсказание у гостя: голы и конец матча решает только хозяин
export function step(s, a, z, ghost = false) {
  s.tick++; const b = s.b; if (s.phase === 3) return s; if (s.phase === 0) { if (--s.wait <= 0) s.phase = 1; return s; }
  if (s.phase === 2) { a = z = 0; if (--s.wait <= 0 && !ghost) { if (s.gold || s.score[0] >= CAP || s.score[1] >= CAP || s.time <= 0) { s.phase = 3; return s; } place(s, s.to); s.phase = 0; s.wait = 50; s.it = null; return s; } }
  movePlayer(s, 0, a); movePlayer(s, 1, z);
  const [p, q] = s.p, near = 27 * (scale(p) + scale(q)), dx = q.x - p.x; if (Math.abs(dx) < near && Math.abs(p.y - q.y) < 78) { const push = (near - Math.abs(dx)) / 2, d = dx >= 0 ? 1 : -1; p.x -= push * d; q.x += push * d; const v = (p.vx + q.vx) / 2; if ((p.vx - q.vx) * d > 0) { p.vx = v - d * 20; q.vx = v + d * 20; } }
  if (s.phase === 1) for (const e of s.p) e.pow = Math.min(1, e.pow + 1 / 780);
  // мяч
  b.fire = Math.max(0, b.fire - 1); b.vy += (b.fire ? 260 : 900) * DT; b.vx *= 0.9975; b.x += b.vx * DT; b.y += b.vy * DT;
  const o = s.tick & 1, both = touch(s, o) + touch(s, 1 - o); if (both === 2) { b.vy = -470; b.vx *= 0.3; }
  if (b.y > G - BR) { b.y = G - BR; if (b.vy > 90) s.c.hop++; b.vy = b.vy > 60 ? -b.vy * 0.68 : 0; b.vx *= 0.985; } if (b.y < TOP + BR) { b.y = TOP + BR; b.vy = Math.abs(b.vy) * 0.6; }
  if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx) * 0.75; s.c.hop++; } if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx) * 0.75; s.c.hop++; }
  const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy); if (sp > 1050) { b.vx *= 1050 / sp; b.vy *= 1050 / sp; }
  const g = goals(s); if (s.phase !== 1) return s; if (g >= 0 && !ghost) { s.score[g]++; s.phase = 2; s.wait = 110; s.to = g ? -1 : 1; return s; }
  // бонусы
  if (s.it) { const t = s.it; t.t--; if (t.t <= 0) s.it = null; else if (b.last >= 0 && (b.x - t.x) ** 2 + (b.y - t.y) ** 2 < 44 * 44) { const me = s.p[b.last], foe = s.p[1 - b.last]; if (t.k === 0) foe.ice = 105; else if (t.k === 1) me.big = 430; else me.pow = 1; s.c.got++; s.got = [b.last, t.k]; s.it = null; } } else if (--s.next <= 0 && !ghost) { s.it = { x: W * (0.3 + 0.4 * rnd(s)), y: G - 150 - 90 * rnd(s), k: (rnd(s) * 3) | 0, t: 560 }; s.next = 420 + ((rnd(s) * 240) | 0); }
  if (!ghost && --s.time <= 0) { if (s.gold || s.score[0] !== s.score[1]) s.phase = 3; else { s.gold = 1; s.time = 40 * 60; } } return s;
}
// ---------- сеть ----------
const r1 = v => Math.round(v * 10) / 10;
export const pack = s => [s.tick, s.phase, s.wait, s.time, s.gold, s.seed, s.next, s.to || 0, s.score, s.p.map(p => [r1(p.x), r1(p.y), r1(p.vx), r1(p.vy), p.kick, p.cool, Math.round(p.pow * 1000) / 1000, p.ice, p.big, p.pin]), [r1(s.b.x), r1(s.b.y), r1(s.b.vx), r1(s.b.vy), s.b.fire, s.b.last], s.it ? [r1(s.it.x), r1(s.it.y), s.it.k, s.it.t] : 0, Object.values(s.c), s.got || 0];
export function unpack(a) { const [tick, phase, wait, time, gold, seed, next, to, score, p, b, it, c, got] = a; return { tick, phase, wait, time, gold, seed, next, to, score: [...score], p: p.map(([x, y, vx, vy, kick, cool, pow, ice, big, pin]) => ({ x, y, vx, vy, kick, cool, pow, ice, big, pin })), b: { x: b[0], y: b[1], vx: b[2], vy: b[3], fire: b[4], last: b[5] }, it: it ? { x: it[0], y: it[1], k: it[2], t: it[3] } : null, c: { hit: c[0], sup: c[1], hop: c[2], got: c[3], jump: c[4] }, got: got || null }; }
// ---------- бот: играет за i, внутри всё отражено так, будто он атакует вправо ----------
export const LEVELS = [{ react: 20, sure: 0.5, rest: 0.3, lead: 0.1 }, { react: 11, sure: 0.8, rest: 0.1, lead: 0.2 }, { react: 5, sure: 1, rest: 0, lead: 0.28 }];
export function bot(s, i, lvl, mem) {
  const L = LEVELS[lvl]; if (mem.t-- > 0) return mem.in & ~(mem.t % 3 === 0 ? KICK : 0); mem.t = L.react + ((Math.random() * L.react) / 2 | 0);
  const f = i ? -1 : 1, X = v => (i ? W - v : v), me = s.p[i], foe = s.p[1 - i], b = s.b, x = X(me.x), bx = X(b.x), bvx = b.vx * f; let go = 0, out = 0;
  let tx = bx + bvx * L.lead, ty = b.y + b.vy * L.lead + 450 * L.lead * L.lead; if (ty > G - BR) ty = G - BR; const dx = tx - x, high = G - ty;
  if (Math.random() < L.rest) { mem.in = 0; return 0; }
  const danger = bvx < -250 && bx < W * 0.6; let want = tx - 30; if (bx > W * 0.62 && X(foe.x) < bx) want = W * 0.42; if (danger && high > 110) want = Math.min(want, 90); if (bx < x - 8) want = tx - 62; // мяч за спиной: обежать
  if (s.it && b.last !== i && lvl === 2 && Math.abs(bx - x) > 260) want = tx - 40; want = Math.max(38, Math.min(W - 60, want)); if (want > x + 9) go = 1; else if (want < x - 9) go = -1;
  if (go) out |= (go > 0) !== !!i ? RIGHT : LEFT; const ahead = dx > -16 && dx < 78;
  if (ahead && high < 104 && Math.random() < L.sure) out |= KICK; if (((ahead && high > 84 && high < 210) || (bx < x && bx > x - 74 && high < 60) || (danger && Math.abs(dx) < 90 && high > 90 && high < 220)) && Math.random() < L.sure) out |= JUMP; if (me.pow >= 1 && !(dx > -10 && dx < 62)) out &= ~KICK; mem.in = out; return out;
}
