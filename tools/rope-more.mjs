// Уровни 101–500 «Подарка на нитке»: 20 глав с новыми предметами. Первые 100 собирает rope-levels.mjs, проверяет всё rope-check.mjs.
// Набор предметов у каждого уровня свой, повторов нет. Предметы ставятся прямо на путь подарка, мешок — туда, куда он прилетел.
// Уровень годится, если: все предметы в нём нужны; сам собой он не меняется, сколько ни думай; человек с неточной рукой
// (промах ±70 мс, реакция 0,35 с) проходит его на три звезды, подумав и 1, и 10 секунд.
// Чем больше номер, тем труднее: у каждого места своя норма попыток goal() — с какой попытки проходит новичок из rope-tries.mjs.
// node tools/rope-more.mjs черновик.json [потоков] — долго (около часа), черновик пополняется, можно прервать и продолжить
// node tools/rope-more.mjs черновик.json write — записать уровни 101–500 в webapp/games/rope/levels.js
import fs from 'node:fs'; import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { create, step, taps, tap, clone, iceAt, magAt, DT, CRACK } from '../webapp/games/rope/sim.js';
import { tries } from './rope-tries.mjs';
const REACT = 0.35, HANDSHAKE = 0.07, FAR = [-999, 590];

let seed = 7, spent = 0; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, start = n => { seed = (n * 7919 + 13) % 2147483646 + 1; for (let i = 0; i < 6; i++) rnd(); };
const R = (a, b, q = 10) => a + Math.floor(rnd() * ((b - a) / q + 1)) * q, side = () => (rnd() < 0.5 ? -1 : 1), one = a => a[Math.floor(rnd() * a.length)];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), shuffled = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- прохождение ----------
// план: сколько ждать и что сделать (доля в списке того, что сейчас можно разрезать или нажать). Ожидание идёт, только пока есть что делать
const knobs = L => (L.mags?.length || 0) + (L.flips?.length || 0) + (L.fans || []).filter(f => f[6]).length;
function run(L, plan, log, from) {
  const s = from ? clone(from) : create(L), end = s.t + 16, used = new Set(), always = knobs(L) > 0; let k = 0, wait = plan[0]?.[0] ?? 99, rest = 0;
  const late = o => { used.add(o); wait = Math.max(wait, REACT); }, note = o => used.add(o), ev = { hook: late, bubble: late, port: late, gun: late, mag: late, crack: late, pad: note, ramp: note, bell: note };
  while (s.state === 'play' && s.t < end) {
    step(s, ev); spent++; if (log) { log.path.push([s.gift.x, s.gift.y]); if (k) log.from ??= log.path.length; }
    if (s.ropes.some(r => r.cut)) s.ropes = s.ropes.filter(r => !r.cut); // разрезанная нитка на подарок не влияет
    if (k >= plan.length) { if ((rest += DT) > 5) break; continue; }
    if (!always && !s.ropes.length && !s.bubble && !s.gun) continue;
    if ((wait -= DT) > 0) continue;
    const acts = [...s.ropes, ...taps(s)]; if (!acts.length) continue;
    const a = acts[Math.floor(plan[k][1] * acts.length)]; if (log) log.acts.push([k, a.k || 'cut', +s.t.toFixed(3)]);
    if (a.k) { if (a.k === 'fan' || a.k === 'flip' || a.k === 'gun' || a.k === 'mag') used.add(a.o); tap(s, a); } else s.ropes = s.ropes.filter(r => r !== a);
    k++; wait = plan[k]?.[0] ?? 99;
  }
  s.used = used.size; s.k = k; return s;
}
const count = (L, ...k) => k.reduce((n, q) => n + (L[q]?.length || 0), 0);
const useful = L => count(L, 'hooks', 'bubs', 'pads', 'ramps', 'cracks', 'ports', 'guns', 'mags', 'bells', 'flips') + (L.fans || []).filter(f => f[6]).length;
const steps = L => L.pegs.length + count(L, 'hooks', 'bubs', 'guns', 'mags') + (L.fans || []).filter(f => f[6]).length + count(L, 'flips') * 2;
const guess = n => Array.from({ length: n }, () => [REACT + rnd() * 2, rnd()]);
const moving = L => L.sack[3] || (L.ice || []).some(i => i[5]) || (L.mags || []).some(m => m[6]) || L.pegs.some(p => p[3]) || (L.guns || []).some(q => q[3]);

// ---------- где что стоит: каждый предмет — несколько кружков ----------
const bar = (x, y, w, deg, r) => { const a = deg * Math.PI / 180, n = Math.max(1, Math.round(w / 24)); return Array.from({ length: n + 1 }, (_, i) => { const k = (i / n - 0.5) * w; return [x + Math.cos(a) * k, y + Math.sin(a) * k, r]; }); };
const rail = (x, y, ax, ay, r) => (ax || ay ? [-1, 0, 1].map(k => [x + ax * k, y + ay * k, r]) : [[x, y, r]]);
function shapes(L) {
  const o = [[[...L.gift, 30]]]; if (count(L, 'guns') && L.guns[0][0] === L.gift[0] || count(L, 'mags') && L.mags[0][0] === L.gift[0]) o.pop();
  for (const p of L.pegs) o.push(p[3] === 'm' ? rail(p[0], p[1], p[4], p[5], 14) : [[p[0], p[1], 14]]);
  for (const h of L.hooks || []) o.push([[h[0], h[1], 22]]); for (const f of L.fans || []) o.push([[f[0], f[1], 32]]); for (const b of L.bubs || []) o.push([[b[0], b[1], 32]]);
  for (const p of L.pads || []) o.push(bar(p[0], p[1] + 12, p[2], p[3], 18)); for (const p of L.ramps || []) o.push(bar(...p, 12)); for (const p of L.cracks || []) o.push(bar(...p, 0, 14));
  for (const i of L.ice || []) o.push([-1, 0, 1].flatMap(k => bar(i[0] + (i[3] || 0) * k, i[1] + (i[4] || 0) * k, i[2], 0, 18)));
  for (const p of L.ports || []) o.push([[p[0], p[1], 30]], [[p[2], p[3], 32]]); for (const q of L.guns || []) o.push([[q[0], q[1], 40]]); for (const m of L.mags || []) o.push(rail(m[0], m[1], m[4] || 0, m[5] || 0, 32));
  for (const b of L.bells || []) o.push([[b[0], b[1], 22]]); for (const f of L.flips || []) o.push([[f[0], f[1], 32]]);
  if (L.sack[0] > 0) o.push(rail(L.sack[0], L.sack[1] - 34, L.sack[2] || 0, 0, 46)); return o;
}
function clash(L) {
  const o = shapes(L); for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) for (const a of o[i]) for (const b of o[j]) if (dist(a, b) < a[2] + b[2]) return true;
  for (const q of o) for (const [x, y] of q) if (x < 20 || x > 340 || y < 44) return true;
  return (L.hooks || []).some((h, i) => dist(h, L.gift) < h[2] + 24 || L.hooks.some((q, j) => j > i && dist(h, q) < 90));
}
// звёзды на пути подарка: не вплотную друг к другу и не поверх предметов
function starsOn(L, path) {
  const things = shapes(L).flat(), floor = L.sack[1] - 85, ok = path.filter(p => p[1] > 40 && p[1] < 560 && (p[1] < floor || Math.abs(p[0] - L.sack[0]) > 70 + (L.sack[2] || 0)) && p[0] > 24 && p[0] < 336 && dist(L.gift, p) > 44 && things.every(t => dist(t, p) > t[2] + 15));
  if (ok.length < 3) return [];
  let len = 0; const acc = ok.map((p, i) => (len += i ? Math.min(12, dist(p, ok[i - 1])) : 0)), out = [];
  for (const q of [0.25, 0.55, 0.85, 0.4, 0.7, 0.12, 0.97, 0.05, 0.62, 0.33, 0.48, 0.78, 0.18, 0.9]) { if (out.length === 3) break; const p = ok[acc.findIndex(a => a >= len * q)]; if (p && out.every(o => dist(o, p) > 48)) out.push(p.map(Math.round)); }
  return out;
}

// ---------- с чего начинается уровень ----------
const rope = (g, x, y) => [x, y, Math.round(dist(g, [x, y]))];
const HANG = {
  one: () => { const g = [R(60, 300), R(150, 200)]; return { gift: g, pegs: [rope(g, g[0], g[1] - R(80, 120))] }; },
  swing: () => { const k = side(), g = [k > 0 ? R(50, 110) : R(250, 310), R(140, 210)]; return { gift: g, pegs: [rope(g, g[0] + k * R(70, 120), g[1] - R(70, 120))] }; },
  two: () => { const g = [R(130, 230), R(170, 220)], a = R(80, 120), h = R(80, 110); return { gift: g, pegs: [rope(g, g[0] - a, g[1] - h), rope(g, g[0] + a, g[1] - h)] }; },
  skew: () => { const g = [R(110, 250), R(180, 230)], k = side(); return { gift: g, pegs: [rope(g, g[0] - k * R(60, 80), g[1] - R(100, 150)), rope(g, g[0] + k * R(80, 100), g[1] - R(50, 80))] }; },
  three: () => { const g = [R(150, 210), R(180, 220)], a = R(100, 120); return { gift: g, pegs: [rope(g, g[0] - a, g[1] - 100), rope(g, g[0] + a, g[1] - 100), rope(g, g[0], g[1] - R(100, 130))] }; },
  // резинка: прыгает вверх-вниз; две резинки; рогатка — нитка держит подарок оттянутым
  bounce: () => { const x = R(60, 300), y = R(60, 110), len = R(70, 100), more = R(50, 110); return { gift: [x, y + len + more], pegs: [[x, y, len, 'e', R(20, 34, 2)]] }; },
  bounce2: () => { const g = [R(130, 230), R(230, 290)], a = R(80, 110); return { gift: g, pegs: [-1, 1].map(k => [g[0] + a * k, R(70, 100), R(70, 100), 'e', R(14, 24, 2)]) }; },
  sling: () => { const k = side(), g = [k > 0 ? R(70, 130) : R(230, 290), R(280, 350)], e = [g[0] + k * R(60, 130), R(80, 130)], a = [g[0] - k * R(20, 40), g[1] + R(60, 100)]; return { gift: g, pegs: [[...e, Math.round(dist(g, e) * 0.4), 'e', R(16, 28, 2)], rope(g, ...a)] }; },
  // катушка ездит по рельсе вбок или вверх-вниз
  rail: () => { const a = R(50, 100), x = R(40 + a, 320 - a), y = R(60, 120), len = R(80, 130); return { gift: [x, y + len], pegs: [[x, y, len, 'm', a, 0, R(30, 50, 2) / 10]] }; },
  hoist: () => { const a = R(40, 70), x = R(60, 300), y = R(60 + a, 150 + a), len = R(70, 110); return { gift: [x, y + len], pegs: [[x, y, len, 'm', 0, a, R(28, 44, 2) / 10]] }; },
  // подарок уже в пушке, у магнита, на кране
  gunner: () => { const g = [R(60, 300), R(300, 480)]; return { gift: g, pegs: [], guns: [[...g, (g[0] < 180 ? 1 : -1) * R(0, 40), R(20, 50), R(26, 42, 2) / 10, R(560, 860, 20)]] }; },
  hold: () => { const g = [R(60, 300), R(90, 200)]; return { gift: g, pegs: [], mags: [[...g, R(70, 90), 1]] }; },
  crane: () => { const a = R(50, 100), g = [R(50 + a, 310 - a), R(80, 180)]; return { gift: g, pegs: [], mags: [[...g, R(70, 90), 1, a, 0, R(32, 52, 2) / 10]] }; },
};
// ---------- предметы: at — точка на пути подарка ----------
const near = (at, a, b) => { const q = rnd() * 7, d = R(a, b); return [Math.round(at[0] + Math.cos(q) * d), Math.round(at[1] + Math.sin(q) * d)]; };
const PART = {
  hook: (L, at) => { const a = rnd() * 7, d = R(30, 70); (L.hooks ||= []).push([Math.round(at[0] + Math.cos(a) * d), Math.round(at[1] + Math.abs(Math.sin(a)) * d * 0.6), R(75, 100, 5)]); },
  bub: (L, at) => (L.bubs ||= []).push(at.map(Math.round)),
  pad: (L, at) => { const d = (at[0] > 180 ? -1 : 1) * (rnd() < 0.8 ? 1 : -1) * R(12, 34, 2); (L.pads ||= []).push([Math.round(at[0]), Math.round(at[1] + 20), R(70, 90), d, R(480, 700, 20)]); },
  ramp: (L, at) => { const k = (at[0] > 180 ? -1 : 1) * (rnd() < 0.7 ? 1 : -1), w = R(80, 140); (L.ramps ||= []).push([Math.round(at[0] + k * R(0, 30)), Math.round(at[1] + 28), w, k * R(14, 42, 2)]); },
  crack: (L, at) => (L.cracks ||= []).push([Math.round(at[0] + R(-20, 20)), Math.round(at[1] + 23), R(70, 110)]),
  port: (L, at) => { const x = R(50, 310), y = R(90, 380), deg = one(x < 130 ? [90, 60, 180, 120, 0] : x > 230 ? [-90, -60, 180, -120, 0] : [180, 90, -90, 45, -45]); (L.ports ||= []).push([...at.map(Math.round), x, y, deg]); },
  bell: (L, at) => (L.bells ||= []).push(near(at, 0, 10)),
  gun: (L, at) => (L.guns ||= []).push([...at.map(Math.round), (at[0] < 180 ? 1 : -1) * R(-10, 50), rnd() < 0.25 ? 0 : R(20, 50), R(26, 42, 2) / 10, R(520, 820, 20)]),
  mag: (L, at) => (L.mags ||= []).push([...near(at, 20, 50), R(70, 95, 5), rnd() < 0.75 ? 1 : 0]),
  lifter: (L, at) => { const v = rnd() < 0.3; (L.mags ||= []).push([...near(at, 0, 40), R(70, 90, 5), 1, v ? 0 : R(40, 80), v ? R(40, 60) : 0, R(30, 46, 2) / 10]); },
  fan: L => { const k = side(); (L.fans ||= []).push([k > 0 ? 22 : 338, R(240, 440), k, 0, R(200, 290), R(1500, 3200, 100)]); },
  blow: L => { const k = side(), up = rnd() < 0.3; (L.fans ||= []).push(up ? [R(60, 300), R(470, 540), 0, -1, R(200, 300), R(1500, 2400, 100), one([1, 2])] : [k > 0 ? 24 : 336, R(200, 460), k, 0, R(200, 290), R(1600, 3200, 100), one([1, 2])]); },
  flip: L => (L.flips ||= []).push([one([38, 322]), R(240, 560)]),
  ice: L => (L.ice ||= []).push([R(60, 300), R(260, 520), R(50, 120)]),
  slide: L => (L.ice ||= []).push([R(100, 260), R(260, 520), R(50, 90), R(40, 90), 0, R(24, 44, 2) / 10]),
  lift: L => (L.ice ||= []).push([R(70, 290), R(300, 460), R(50, 80), 0, R(40, 80), R(24, 44, 2) / 10]),
};
const ZONE = { hook: [220, 430], bub: [250, 480], pad: [360, 510], ramp: [250, 500], crack: [280, 490], port: [220, 500], bell: [200, 520], gun: [260, 500], mag: [200, 460], lifter: [200, 440] }, MOVES = { hook: 1, bub: 1, gun: 1, mag: 1, lifter: 1, blow: 1, flip: 2 };
const SHARP = /^(ice|slide|lift)$/, FREE = /^(fan|blow|flip)$/;

// расстановка вместе с прохождением; null — не сложилось
function make([hang, ...parts]) {
  const L = HANG[hang](); L.sack = FAR; if (clash(L)) return null;
  const order = [...parts.filter(p => FREE.test(p)), ...shuffled(parts.filter(p => ZONE[p] && p !== 'bell')), ...parts.filter(p => p === 'bell')], all = guess(12); let n = L.pegs.length + count(L, 'guns', 'mags');
  const fly = () => { const log = { path: [], acts: [] }, s = run(L, all.slice(0, n), log); return { ...log, s, from: log.from ?? log.path.length }; };
  for (const p of order) {
    const was = useful(L);
    if (FREE.test(p)) { PART[p](L); if (clash(L)) return null; n += MOVES[p] ? (p === 'flip' ? 1 + Math.round(rnd()) : 1) : 0; continue; }
    const f = fly(), [y0, y1] = ZONE[p], down = /pad|ramp|crack/.test(p), pts = f.path.filter((q, i) => i > f.from + 14 && q[1] > y0 && q[1] < y1 && q[0] > 44 && q[0] < 316 && (!down || q[1] > f.path[i - 1][1] + 1.2)); if (!pts.length) return null;
    let ok = false; for (let t = 0; t < 4 && !ok; t++) { const keep = JSON.stringify(L); PART[p](L, one(pts)); n += MOVES[p] || 0; ok = !clash(L) && fly().s.used >= was + 1; if (!ok) { const back = JSON.parse(keep); for (const k of Object.keys(L)) delete L[k]; Object.assign(L, back); n -= MOVES[p] || 0; } }
    if (!ok) return null;
  }
  const plan = all.slice(0, n), f = fly(); if (f.s.used < useful(L) || f.s.k < n) return null;
  // мешок: на полу или на полке, иногда на санях
  const Y = parts.includes('shelf') ? R(400, 520) : 590, land = f.path.findIndex((q, i) => i > f.from && q[1] > Y - 34 && q[1] > f.path[i - 1][1]); if (land < 0 || f.path.slice(0, land).some(q => q[0] < 16 || q[0] > 344 || q[1] < 18)) return null;
  const x = f.path[land][0]; L.sack = [Math.round(x), Y];
  if (parts.includes('sled')) { const A = R(50, 90), T = R(40, 64, 2) / 10; L.sack = [Math.round(x - A * Math.sin((land * DT * 2 * Math.PI) / T)), Y, A, T]; }
  if (L.sack[0] - (L.sack[2] || 0) < 52 || L.sack[0] + (L.sack[2] || 0) > 308 || clash(L) || run(L, plan).state !== 'win') return null;
  // сосульки — близко к пути, но не на нём
  const path = f.path.slice(f.from, land);
  for (const p of parts.filter(q => SHARP.test(q))) {
    let done = false; for (let i = 0; i < 40 && !done; i++) { PART[p](L); const it = L.ice.at(-1); if (path.some(q => dist(q, it) < it[2] / 2 + 60) && !clash(L) && run(L, plan).state === 'win') done = true; else L.ice.pop(); }
    if (!done) return null;
  }
  return { L, plan };
}

// ---------- шанс человека ----------
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd()), blur = plan => plan.map(([a, b], i) => [Math.max(i ? REACT * 0.8 : 0, a + gauss() * HANDSHAKE), b]);
const full = r => r.state === 'win' && r.got === 3;
function human(L, base, min, minFull) {
  const out = { win: 1, full: 1 }, far = moving(L) ? 6 : 2.8;
  for (const D of [1, 10]) {
    const f0 = create(L); while (f0.t < D && f0.state === 'play') { step(f0); spent++; } if (f0.state !== 'play') return null;
    const list = [], test = p => { if (full(run(L, p, null, f0))) list.push(p); };
    // то же прохождение, начатое в другой момент, потом случайные
    for (let i = 0; i < 40 && list.length < 14; i++) test([[(far * (i + rnd())) / 40, base[0][1]], ...base.slice(1)]);
    for (let i = 0; i < 60 && list.length < 18; i++) { const p = guess(steps(L)); p[0][0] = rnd() * far; test(p); }
    const rate = (p, n) => { let w = 0, f = 0; for (let i = 0; i < n; i++) { const r = run(L, blur(p), null, f0); if (r.state === 'win') { w++; if (r.got === 3) f++; } } return [p, w / n, f / n]; }, best = (a, b) => b[1] + b[2] - a[1] - a[2];
    const top = list.map(p => rate(p, 6)).sort(best).slice(0, 2).map(([p]) => rate(p, 36)).sort(best)[0];
    if (!top || top[1] < min || top[2] < minFull) return null; out.win = Math.min(out.win, top[1]); out.full = Math.min(out.full, top[2]);
  }
  return out;
}
// без любого из предметов (и без любого из нажатий) это прохождение не должно собирать всё
function needed(L, plan, acts) {
  for (const k of ['pads', 'fans', 'ramps', 'cracks', 'ports']) for (let i = 0; i < (L[k]?.length || 0); i++) { if (k === 'fans' && L.fans[i][6]) continue; if (full(run({ ...L, [k]: L[k].filter((_, j) => j !== i) }, plan))) return false; }
  for (const [k, kind] of acts) if (/fan|flip|mag/.test(kind) && k < plan.length) { const p = plan.map(q => [...q]); if (p[k + 1]) p[k + 1][0] += p[k][0]; p.splice(k, 1); if (p.length && full(run(L, p))) return false; }
  return true;
}
function search({ parts, n, easy, first, budget, want }) {
  const lo = Math.min(...want), hi = Math.max(...want);
  start(n); spent = 0; const stat = { made: 0, dull: 0, stars: 0, rate: 0, idle: 0, human: 0, tries: 0 }; let best = null;
  while (spent < budget) {
    if (spent > budget * 0.3 && stat.made < 4) break; // набор почти не складывается, время тратить незачем
    const m = make(parts); if (!m) continue; const { L, plan } = m; stat.made++; if (!easy && steps(L) < 2) { stat.dull++; continue; }
    // «сразу разрезать и нажать всё подряд» не должно быть решением
    if (!easy && [0.01, 0.5, 0.99].some(q => run(L, Array.from({ length: steps(L) }, () => [REACT, q])).state === 'win')) { stat.dull++; continue; }
    const log = { path: [], acts: [] }, s = run(L, plan, log); if (s.t < 1.5 || s.t > 12) continue;
    L.stars = starsOn(L, log.path.slice(log.from)); if (L.stars.length < 3 || !full(run(L, plan))) { stat.stars++; continue; }
    if (!needed(L, plan, log.acts)) { stat.dull++; continue; }
    let sure = 0; for (let j = 0; j < 8; j++) if (run(L, blur(plan)).state === 'win') sure++; if (sure < 5) { stat.rate++; continue; }
    let wins = 0; for (let j = 0; j < 40; j++) if (run(L, guess(steps(L))).state === 'win') wins++; if (wins / 40 > (first ? 1 : easy ? 0.85 : Math.min(0.4, 3.4 / lo))) { stat.rate++; continue; }
    let touched = 0; const hit = () => { touched++; }, idle = create(L); while (idle.t < 0.2) step(idle); while (idle.t < 14 && idle.state === 'play') { step(idle, { hook: hit, bubble: hit, port: hit, gun: hit, crack: hit, ramp: hit, pad: hit, bell: hit }); spent++; } if (idle.state !== 'play' || touched) { stat.idle++; continue; }
    // насколько трудно: сначала грубо, потом точнее; годится, если подходит хоть к одному свободному месту
    let T = 0; if (!easy) { const q = tries(L, n, 6); spent += q.spent; T = mix(q); if (T < lo / 1.7 || T > hi * 1.7) { stat.tries++; continue; } const r = tries(L, n + 5000, 20); spent += r.spent; T = mix(r); if (!want.some(g => suits(T, g))) { stat.tries++; continue; } }
    const h = human(L, plan, easy ? 0.8 : 0.68, easy ? 0.7 : 0.54); if (!h) { stat.human++; continue; }
    best = { L, h, T: T || mix(tries(L, n, 20)), rate: wins / 40, t: +s.t.toFixed(1) }; break;
  }
  return { best, stat, spent };
}

// ---------- главы: чем начинается, что нового (хотя бы одно из main), что добавить ----------
const H1 = ['one', 'swing', 'two', 'skew', 'three'], EL = ['bounce', 'bounce2', 'sling'], RL = ['rail', 'hoist'], OLD = ['hook', 'pad', 'bub', 'fan', 'ice', 'slide', 'lift', 'sled'];
const CH = [
  { hang: H1, main: ['ramp'], more: ['ramp', ...OLD] },
  { hang: EL, main: [], more: ['ramp', 'shelf', ...OLD] },
  { hang: [...H1, ...EL], main: ['port'], more: ['port', 'ramp', 'shelf', ...OLD] },
  { hang: [...EL, 'swing', 'two'], main: ['ramp', 'port', 'pad'], more: ['ramp', 'port', 'shelf', 'hook', 'pad', 'fan', 'sled', 'ice'], from: 2 },
  { hang: [...H1, ...EL], main: ['bell'], more: ['bell', 'ramp', 'port', 'shelf', ...OLD] },
  { hang: RL, main: [], more: ['ramp', 'port', 'bell', 'shelf', ...OLD] },
  { hang: [...H1, ...EL, ...RL], main: ['crack'], more: ['crack', 'ramp', 'port', 'bell', 'shelf', ...OLD] },
  { hang: [...RL, ...EL, 'skew'], main: ['crack', 'bell', 'port'], more: ['crack', 'bell', 'port', 'ramp', 'shelf', 'sled', 'slide', 'pad', 'hook'], from: 2 },
  { hang: [...H1, ...RL], main: ['blow'], more: ['blow', 'ramp', 'port', 'bell', 'crack', 'shelf', ...OLD] },
  { hang: ['gunner', 'gunner', ...H1, ...RL], main: ['gun'], more: ['gun', 'ramp', 'port', 'bell', 'crack', 'shelf', ...OLD], own: ['gunner'] },
  { hang: ['hold', 'hold', ...H1, ...EL], main: ['mag'], more: ['mag', 'ramp', 'port', 'bell', 'crack', 'shelf', ...OLD], own: ['hold'] },
  { hang: ['crane', 'crane', ...H1, ...RL], main: ['lifter'], more: ['lifter', 'blow', 'gun', 'ramp', 'bell', 'port', 'shelf', 'ice', 'sled', 'pad'], own: ['crane'], from: 2 },
  { hang: [...H1, ...RL, 'hold'], main: ['flip'], more: ['ramp', 'port', 'bell', 'crack', 'shelf', 'ice', 'slide', 'fan', 'hook', 'sled', 'pad'] },
  { hang: ['gunner', 'swing', ...EL], main: ['gun', 'flip', 'port'], more: ['gun', 'flip', 'port', 'pad', 'bell', 'shelf', 'ramp', 'sled', 'ice'], own: ['gunner'], from: 2 },
  { hang: [...RL, 'crane'], main: ['mag', 'blow', 'lifter'], more: ['mag', 'blow', 'lifter', 'ramp', 'bell', 'crack', 'shelf', 'sled', 'pad', 'port'], from: 2 },
  { hang: [...H1, ...EL, 'hold'], main: ['crack'], more: ['ice', 'slide', 'lift', 'port', 'bell', 'bub', 'crack', 'shelf', 'hook'], from: 3 },
  { hang: ['gunner', 'crane', ...RL, ...EL], main: ['ramp'], more: ['blow', 'gun', 'pad', 'fan', 'ramp', 'bell', 'mag', 'shelf', 'sled'], from: 3 },
  { hang: ['hold', ...H1, ...RL], main: ['flip', 'bub'], more: ['bell', 'mag', 'bub', 'port', 'ice', 'shelf', 'blow', 'crack', 'hook'], from: 3 },
  { hang: [...RL, 'crane', 'gunner'], main: ['sled', 'slide', 'lift'], more: ['slide', 'lift', 'lifter', 'bell', 'ramp', 'port', 'crack', 'gun', 'pad', 'bub'], from: 3 },
  { hang: [...EL, ...RL, 'gunner', 'crane', 'three', 'skew'], main: ['port', 'gun', 'mag', 'flip', 'blow', 'crack'], more: ['bell', 'ramp', 'port', 'gun', 'mag', 'lifter', 'blow', 'crack', 'pad', 'hook', 'bub', 'sled', 'slide', 'ice', 'shelf'], from: 4 },
];
const PER = 20, FIRST = 100, LIMIT = { bell: 2, ice: 2, shelf: 1, sled: 1, flip: 1, slide: 2, lift: 1, fan: 1, blow: 2, bub: 2, hook: 2, gun: 2, mag: 2, lifter: 1, pad: 2, ramp: 3, crack: 2, port: 2 };
const keyOf = parts => [parts[0], ...parts.slice(1).sort()].join(' ');
// норма попыток: растёт от главы к главе и внутри главы; где появляется новый предмет, первые два уровня лёгкие
const NEW = [0, 1, 2, 4, 5, 6, 8, 9, 10, 11, 12], intro = (c, i) => NEW.includes(c) && i < 2, mix = r => r.win ** 0.6 * r.full ** 0.4;
const goal = s => { const c = (s / PER) | 0, i = s % PER; return 9.5 * (20 / 9.5) ** (c / 19) * (intro(c, i) ? 0.4 : 0.75 * (1.3 / 0.75) ** (i / 19)); }, suits = (T, g) => Math.abs(Math.log(T / g)) < 0.24;
// подходит ли набор предметов к главе
const fits = (c, [h, ...r]) => { const C = CH[c]; return C.hang.includes(h) && r.every(x => C.more.includes(x) || C.main.includes(x)) && (!C.main.length || C.own?.includes(h) || r.some(x => C.main.includes(x))); };
function recipe(c, i, used) { // номер в главе → сколько предметов
  const C = CH[c], easy = intro(c, i), size = Math.max(C.from || 1, easy ? 1 : Math.min(4, 2 + Math.floor(rnd() * 1.4 + (c / 19) * 0.9 + (i / 19) * 0.7)));
  for (let t = 0; t < 400; t++) {
    const hang = one(C.hang), own = !C.main.length || C.own?.includes(hang), parts = [hang]; if (!own || (i >= 3 && C.main.length && rnd() < 0.5)) parts.push(one(C.main));
    const want = own && !C.main.length && i < 1 ? 1 : 1 + size; while (parts.length < want) { const p = one(C.more); if (parts.filter(q => q === p).length < (LIMIT[p] || 1)) parts.push(p); }
    // неподвижный подарок и ни одного решения по дороге — выбирать нечего
    if (!easy && /^(one|hold)$/.test(hang) && !parts.some(p => /hook|bub|gun|mag|lifter|blow|flip|slide|lift|sled/.test(p))) continue;
    // действий хотя бы два, а на трудных местах чаще три и больше: чем длиннее цепочка, тем труднее уровень
    if (!easy && steps(HANG[hang]()) + parts.reduce((k, p) => k + (MOVES[p] || 0), 0) < (goal(c * PER + i) > 15 && t < 300 ? 3 : 2)) continue;
    const key = keyOf(parts); if (!used.has(key)) return { parts, key, easy, first: easy && i === 0 };
  }
  return null;
}

if (!isMainThread) parentPort.on('message', job => parentPort.postMessage({ job, ...search(job) }));
else {
  const [, , file, mode] = process.argv, D = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : { got: {}, bad: {}, next: 1 }, save = () => fs.writeFileSync(file, JSON.stringify(D)), total = CH.length * PER;
  if (mode === 'write') {
    const { LEVELS } = await import('../webapp/games/rope/levels.js'), out = LEVELS.slice(0, FIRST);
    for (let s = 0; s < total; s++) { if (!D.got[s]) throw new Error(`уровень ${s + FIRST + 1} не готов`); out.push(D.got[s].L); }
    fs.writeFileSync(new URL('../webapp/games/rope/levels.js', import.meta.url), '// Уровни 1–100 собраны tools/rope-levels.mjs, 101–500 — tools/rope-more.mjs. Все проверены tools/rope-check.mjs: каждый проходится на три звезды.\nexport const LEVELS = [\n' + out.map(L => '  ' + JSON.stringify(L).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\S)/g, ', ') + ',').join('\n') + '\n];\n');
    console.log('записано уровней:', out.length);
  } else {
    const threads = +mode || 2, used = new Set([...Object.values(D.got).map(g => g.key), ...Object.keys(D.bad)]), busy = new Set(), t0 = Date.now(), end = t0 + (+process.env.SECONDS || 1e9) * 1000;
    // свободные места; находка может подойти и другому месту, не только тому, для которого искали
    const open = () => Array.from({ length: total }, (_, s) => s).filter(s => !D.got[s]), left = () => { const q = open().filter(s => !busy.has(s)); return q[Math.floor(Math.random() * q.length)] ?? -1; }, closest = (T, parts) => open().filter(s => !intro((s / PER) | 0, s % PER) && suits(T, goal(s)) && fits((s / PER) | 0, parts)).sort((a, b) => Math.abs(Math.log(T / goal(a))) - Math.abs(Math.log(T / goal(b))))[0];
    await Promise.all(Array.from({ length: threads }, () => new Promise((done, fail) => {
      const w = new Worker(new URL(import.meta.url)), next = () => {
        const slot = Date.now() > end ? -1 : left(); if (slot < 0) { w.terminate(); return done(); }
        start(D.next * 31 + slot); const c = (slot / PER) | 0, r = recipe(c, slot % PER, used); if (!r) { console.log('кончились наборы для', slot + FIRST + 1); busy.add(slot); return next(); }
        const want = r.easy ? [goal(slot)] : open().filter(s => !intro((s / PER) | 0, s % PER) && fits((s / PER) | 0, r.parts)).map(goal); if (!want.length) want.push(goal(slot)); used.add(r.key); busy.add(slot); w.postMessage({ slot, want, n: D.next++, budget: +(process.env.BUDGET || 3e6), ...r });
      };
      w.on('message', ({ job, best, stat, spent: sp }) => {
        busy.delete(job.slot); const to = !best ? undefined : job.easy ? job.slot : closest(best.T, job.parts); delete job.want; if (to !== undefined) D.got[to] = { ...best, job, key: job.key }; else if (!best) D.bad[job.key] = 1; save();
        console.log(`${Math.round((Date.now() - t0) / 1000)}с ${Object.keys(D.got).length}/${total} ${best ? (to === undefined ? 'лишний' : `+ ${to + FIRST + 1}`) : '-'} (искал ${job.slot + FIRST + 1}) «${job.key}» ${best ? `попыток ${best.T.toFixed(1)}, пройти ${Math.round(best.h.win * 100)}%, три звезды ${Math.round(best.h.full * 100)}%, наугад ${Math.round(best.rate * 100)}%, ${best.t} с` : JSON.stringify(stat)} [${(sp / 1e6).toFixed(1)}M]`); next();
      });
      w.on('error', fail); next();
    })));
    console.log('готово', Object.keys(D.got).length, 'из', total);
  }
}
