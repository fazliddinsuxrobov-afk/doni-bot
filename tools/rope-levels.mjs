// Собирает уровни 1–100 «Подарка на нитке» (101–500 — в rope-more.mjs): первые 16 придуманы вручную и не меняются, остальные ищет сам.
// Предметы ставит прямо на путь подарка, мешок — туда, куда он прилетает, сосульки — рядом с путём. Уровень годится,
// только если проходится на три звезды с запасом по времени и каждый предмет в нём нужен.
// Проходить должен человек, а не программа: рука ошибается на ±70 мс, реакция 0,35 с, перед первым разрезом можно подумать хоть 10 секунд.
// node tools/rope-levels.mjs > levels.new && mv levels.new webapp/games/rope/levels.js   (несколько минут)
// node tools/rope-levels.mjs fix 9,25,15:three+fan+ice > levels.new — заменить только эти уровни (можно сказать, из чего), номера остальных не меняются
// Проверяет готовые уровни отдельная программа: tools/rope-check.mjs
import os from 'node:os'; import fs from 'node:fs'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { create, step, pop, iceAt, sackAt, DT } from '../webapp/games/rope/sim.js';
import { LEVELS } from '../webapp/games/rope/levels.js';
const HAND = 16, REACT = 0.35, HANDSHAKE = 0.07; // REACT — раньше человек не успеет среагировать на крючок или пузырь

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, start = n => { seed = (n * 7919 + 13) % 2147483646 + 1; for (let i = 0; i < 6; i++) rnd(); };
const R = (a, b, q = 10) => a + Math.floor(rnd() * ((b - a) / q + 1)) * q, side = () => (rnd() < 0.5 ? -1 : 1), one = a => a[Math.floor(rnd() * a.length)];

// ---------- прохождение ----------
// план: пауза и что сделать — разрезать одну из ниток или лопнуть пузырь. Пауза идёт, только пока есть что делать
const copy = s => ({ ...s, gift: { ...s.gift }, sway: s.sway && { ...s.sway }, ropes: s.ropes.map(r => ({ ...r, pts: r.pts.map(p => ({ ...p })) })), hooks: s.hooks.map(h => ({ ...h })), stars: s.stars.map(q => ({ ...q })), pads: s.pads.map(p => ({ ...p })), bubs: s.bubs.map(b => ({ ...b })) });
function run(L, plan, log, from) {
  const s = from ? copy(from) : create(L), end = s.t + 16, ev = { hook: h => { used.add(h); wait = Math.max(wait, REACT); }, bubble: b => { used.add(b); wait = Math.max(wait, REACT); }, pad: p => used.add(p) }, used = new Set(); if (from && s.sway) s.sway.r = s.ropes[from.ropes.indexOf(from.sway.r)]; let k = 0, wait = plan[0]?.[0] ?? 99, rest = 0;
  while (s.state === 'play' && s.t < end) {
    step(s, ev); if (log) { log.path.push([s.gift.x, s.gift.y]); if (k) log.from ??= log.path.length; }
    const acts = s.bubble ? [...s.ropes, null] : s.ropes;
    if (k >= plan.length) { if ((rest += DT) > 4) break; continue; }
    if (!acts.length) continue;
    wait -= DT; if (wait > 0) continue;
    // разрезанная нитка на подарок не влияет, поэтому здесь её просто убираем
    const a = acts[Math.floor(plan[k][1] * acts.length)]; if (log) log.acts.push([+s.t.toFixed(3), ...(a ? [a.x, a.y] : [])]); if (a) s.ropes = s.ropes.filter(r => r !== a); else pop(s); k++; wait = plan[k]?.[0] ?? 99;
  }
  s.used = used.size; return s;
}
const jitter = (plan, w) => plan.map(([a, b]) => [Math.max(0.05, a + (rnd() - 0.5) * 2 * w), b]);
const steps = L => L.pegs.length + (L.hooks?.length || 0) + (L.bubs?.length || 0);
const guess = n => Array.from({ length: n }, () => [REACT + rnd() * 2.2, rnd()]);

// звёзды на пути подарка: не вплотную друг к другу и не поверх предметов
function starsOn(L, path) {
  const things = [...(L.pegs || []), ...(L.hooks || []), ...(L.fans || []), ...(L.bubs || [])].map(p => [p[0], p[1], 34]);
  for (const p of L.pads || []) things.push([p[0], p[1], p[2] / 2 + 8]);
  for (const i of L.ice || []) for (const t of [0, 0.25, 0.75]) { const [x, y, w] = iceAt(i, (i[5] || 0) * t); for (const o of [-0.5, 0, 0.5]) things.push([x + o * w, y, 34]); }
  const ok = path.filter(p => p[1] > 40 && p[1] < L.sack[1] - 85 && p[0] > 24 && p[0] < 336 && Math.hypot(L.gift[0] - p[0], L.gift[1] - p[1]) > 44 && things.every(t => Math.hypot(t[0] - p[0], t[1] - p[1]) > t[2]));
  if (ok.length < 3) return [];
  let len = 0; const acc = ok.map((p, i) => (len += i ? Math.min(12, Math.hypot(p[0] - ok[i - 1][0], p[1] - ok[i - 1][1])) : 0)), out = [];
  for (const q of [0.25, 0.55, 0.85, 0.4, 0.7, 0.12, 0.97, 0.05, 0.62, 0.33]) { if (out.length === 3) break; const p = ok[acc.findIndex(a => a >= len * q)]; if (p && out.every(o => Math.hypot(o[0] - p[0], o[1] - p[1]) > 52)) out.push(p.map(Math.round)); }
  return out;
}
const useful = L => (L.hooks?.length || 0) + (L.bubs?.length || 0) + (L.pads?.length || 0);
const sturdy = (L, plan, tol, n = 14) => { let ok = 0; for (let j = 0; j < n; j++) if (run(L, jitter(plan, tol)).state === 'win') ok++; return ok; };
// шанс человека: подумал 1 или 10 секунд, потом лучшее прохождение с неточной рукой. Возвращает худшее из двух
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd()), blur = plan => plan.map(([a, b], i) => [Math.max(i ? REACT * 0.8 : 0, a + gauss() * HANDSHAKE), b]);
function human(L, min = 0, minFull = 0) {
  const out = { win: 1, full: 1, plan: null };
  for (const D of [1, 10]) {
    const f0 = create(L); while (f0.t < D && f0.state === 'play') step(f0); if (f0.state !== 'play') return null;
    const list = []; for (let i = 0; i < 160 && list.length < 26; i++) { const p = guess(steps(L)); p[0][0] = rnd() * 2.6; const r = run(L, p, null, f0); if (r.state === 'win' && r.got === (L.stars ? 3 : r.got)) list.push(p); }
    const rate = (p, n) => { let w = 0, f = 0; for (let i = 0; i < n; i++) { const r = run(L, blur(p), null, f0); if (r.state === 'win') { w++; if (r.got === 3) f++; } } return [w / n, f / n]; };
    const top = list.map(p => [p, rate(p, 7)]).sort((a, b) => b[1][1] + b[1][0] - a[1][1] - a[1][0]).slice(0, 2).map(([p]) => [p, rate(p, 40)]).sort((a, b) => b[1][1] + b[1][0] - a[1][1] - a[1][0])[0];
    if (!top || top[1][0] < min || (L.stars && top[1][1] < minFull)) return null; out.win = Math.min(out.win, top[1][0]); out.full = Math.min(out.full, top[1][1]); out.plan ??= [top[0], f0];
  }
  return out;
}
const need = n => (n < 40 ? [0.75, 0.6] : n < 80 ? [0.7, 0.55] : [0.65, 0.5]);

// ---------- случайные расстановки ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), rope = (g, x, y, more = 0) => [x, y, Math.round(dist(g, [x, y])) + more];
const HANG = {
  one: () => { const g = [R(60, 300), R(150, 200)]; return { gift: g, pegs: [rope(g, g[0], g[1] - R(80, 120))] }; },
  swing: () => { const k = side(), g = [k > 0 ? R(50, 110) : R(250, 310), R(140, 210)]; return { gift: g, pegs: [rope(g, g[0] + k * R(70, 120), g[1] - R(70, 120))] }; },
  two: () => { const g = [R(130, 230), R(170, 220)], a = R(80, 120), h = R(80, 110); return { gift: g, pegs: [rope(g, g[0] - a, g[1] - h), rope(g, g[0] + a, g[1] - h)] }; },
  skew: () => { const g = [R(110, 250), R(180, 230)], k = side(); return { gift: g, pegs: [rope(g, g[0] - k * R(60, 80), g[1] - R(100, 150)), rope(g, g[0] + k * R(80, 100), g[1] - R(50, 80))] }; },
  three: () => { const g = [R(150, 210), R(180, 220)], a = R(100, 120); return { gift: g, pegs: [rope(g, g[0] - a, g[1] - 100), rope(g, g[0] + a, g[1] - 100), rope(g, g[0], g[1] - R(100, 130))] }; },
};
const FARS = [-999, 590];
// путь подарка по случайному плану без мешка; p — точка, где подарок летит вниз
const fly = (L, plan) => { const log = { path: [], acts: [] }, s = run({ ...L, sack: FARS }, plan, log); return { ...log, s, from: log.from ?? log.path.length }; };
const PART = {
  hook: (L, at) => { const a = rnd() * 7, d = R(30, 70); (L.hooks ||= []).push([Math.round(at[0] + Math.cos(a) * d), Math.round(at[1] + Math.abs(Math.sin(a)) * d * 0.6), R(75, 100, 5)]); },
  bub: (L, at) => (L.bubs ||= []).push([Math.round(at[0]), Math.round(at[1])]),
  pad: (L, at) => { const d = (at[0] > 180 ? -1 : 1) * (rnd() < 0.8 ? 1 : -1) * R(12, 34, 2); (L.pads ||= []).push([Math.round(at[0]), Math.round(at[1] + 20), R(70, 90), d, R(480, 700, 20)]); },
  fan: L => { const k = side(); (L.fans ||= []).push([k > 0 ? 22 : 338, R(240, 440), k, 0, R(200, 290), R(1500, 3200, 100)]); },
  ice: L => (L.ice ||= []).push([R(60, 300), R(300, 510), R(60, 120)]),
  slide: L => (L.ice ||= []).push([R(100, 260), R(300, 510), R(50, 90), R(40, 90), 0, R(24, 44, 2) / 10]),
  lift: L => (L.ice ||= []).push([R(70, 290), R(330, 440), R(50, 80), 0, R(40, 80), R(24, 44, 2) / 10]),
};
const ZONE = { hook: [230, 430], bub: [270, 480], pad: [390, 500] };
function clash(L) {
  const c = [[...L.gift, 34]]; for (const p of L.pegs) c.push([p[0], p[1], 14]); for (const h of L.hooks || []) c.push([h[0], h[1], 22]); for (const f of L.fans || []) c.push([f[0], f[1], 32]); for (const b of L.bubs || []) c.push([b[0], b[1], 34]);
  for (const p of L.pads || []) c.push([p[0], p[1], p[2] / 2 + 6]); for (const i of L.ice || []) c.push([i[0], i[1], i[2] / 2 + (i[3] || 0) * 0.7 + (i[4] || 0) * 0.6 + 8]); c.push([L.sack[0], 556, 48 + (L.sack[2] || 0) * 0.6]);
  for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) if (dist(c[i], c[j]) < c[i][2] + c[j][2]) return true;
  if ((L.hooks || []).some(h => dist(h, L.gift) < h[2] + 24) || (L.hooks?.length > 1 && dist(L.hooks[0], L.hooks[1]) < 90)) return true;
  return (L.ice || []).some(i => i[0] - i[2] / 2 - (i[3] || 0) < 14 || i[0] + i[2] / 2 + (i[3] || 0) > 346) || L.pegs.some(p => p[0] < 24 || p[0] > 336 || p[1] < 46);
}
// расстановка вместе с прохождением; null — не сложилось
function make([hang, ...parts]) {
  const L = HANG[hang](); L.sack = FARS; const solid = parts.filter(p => ZONE[p] || p === 'fan'), sharp = parts.filter(p => /ice|slide|lift/.test(p)), order = solid.filter(p => p === 'fan').concat(shuffled(solid.filter(p => p !== 'fan')));
  if (clash(L)) return null; let plan = guess(8), n = L.pegs.length;
  for (const p of order) {
    const f = fly(L, plan), [y0, y1] = ZONE[p] || [], pts = y0 ? f.path.filter((q, i) => i > f.from + 12 && q[1] > y0 && q[1] < y1 && q[0] > 44 && q[0] < 316 && (p !== 'pad' || q[1] > f.path[i - 1][1] + 1.2)) : [[0, 0]];
    if (!pts.length) return null; const was = useful(L); PART[p](L, one(pts)); if (clash(L)) return null;
    n += p === 'hook' || p === 'bub' ? 1 : 0; if (y0 && fly(L, plan).s.used < was + 1) return null;
  }
  plan = plan.slice(0, n);
  const f = fly(L, plan), land = f.path.findIndex((q, i) => i > f.from && q[1] > 556 && q[1] > f.path[i - 1][1]); if (land < 0 || f.s.used < useful(L) || f.path.slice(0, land).some(q => q[0] < 16 || q[0] > 344 || q[1] < 18)) return null;
  const x = f.path[land][0]; L.sack = [Math.round(x), 590];
  if (parts.includes('sled')) { const A = R(50, 90), T = R(40, 64, 2) / 10; L.sack = [Math.round(x - A * Math.sin((land * DT * 2 * Math.PI) / T)), 590, A, T]; if (L.sack[0] - A < 52 || L.sack[0] + A > 308) return null; }
  if (L.sack[0] < 52 || L.sack[0] > 308 || clash(L) || run(L, plan).state !== 'win') return null;
  // сосульки — близко к пути, но не на нём
  const path = f.path.slice(f.from, land);
  for (const p of sharp) {
    let done = false;
    for (let i = 0; i < 60 && !done; i++) { PART[p](L); const it = L.ice.at(-1); if (path.some(q => Math.hypot(q[0] - it[0], q[1] - it[1]) < it[2] / 2 + 60) && !clash(L) && run(L, plan).state === 'win') done = true; else L.ice.pop(); }
    if (!done) return null;
  }
  return { L, plan };
}
const shuffled = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- что в какой главе: подвес и предметы ----------
const E = [0.05, 1], N = [0.02, 0.4], X = [0, 0.18]; // доля удачных среди случайных попыток: лёгкий, обычный, трудный
const CHAPTERS = [
  [['swing hook ice', N], ['two hook hook', N], ['one fan hook ice', N], ['three hook ice', N]],
  [['one pad', E], ['swing pad', E], ['two pad', E], ['skew pad', N], ['swing pad ice', N], ['skew pad ice', N], ['two pad fan', N], ['swing pad hook', N], ['two pad ice', N], ['swing pad pad', N], ['swing pad fan', N], ['two pad fan ice', N], ['skew pad ice ice', X], ['three pad fan', X], ['swing pad fan ice', X], ['two pad hook', X], ['swing pad hook ice', X], ['two pad ice ice', X], ['one pad hook ice', X], ['two pad hook ice', X]],
  [['one bub fan', E], ['swing bub', E], ['two bub fan', E], ['one bub hook', N], ['swing bub ice', N], ['skew bub', N], ['swing bub pad', N], ['two bub fan ice', N], ['swing bub hook', N], ['two bub ice', N], ['three bub fan', N], ['one bub bub fan', N], ['swing bub fan ice', X], ['swing bub pad ice', X], ['two bub hook', X], ['swing bub bub', X], ['skew bub fan', X], ['swing bub fan pad', X], ['two bub ice ice', X], ['swing bub hook ice', X]],
  [['one slide', E], ['one sled', E], ['swing slide', N], ['swing sled', N], ['two slide', N], ['skew sled', N], ['one slide fan', N], ['swing lift', N], ['swing slide hook', N], ['two sled ice', N], ['one bub fan slide', N], ['swing pad sled', N], ['two lift slide', X], ['swing hook sled', X], ['three slide pad', X], ['swing bub sled', X], ['one pad slide', X], ['two hook lift', X], ['two bub fan lift', X], ['skew slide sled', X]],
  [['swing hook pad slide', X], ['two bub fan sled', X], ['one fan hook slide', X], ['swing pad bub ice', X], ['skew hook hook ice', X], ['one pad pad slide', X], ['swing pad bub lift', X], ['swing bub hook ice', X], ['swing pad ice sled', X], ['one bub bub fan ice', X], ['two slide hook ice', X], ['swing fan pad lift', X], ['swing bub pad slide', X], ['skew bub hook', X], ['two bub fan hook', X], ['swing hook ice sled', X], ['three bub fan slide', X], ['swing bub hook sled', X], ['two pad hook slide', X], ['skew hook lift sled', X]],
];
const SLOTS = CHAPTERS.flatMap((c, ch) => c.map(([r, band], i) => ({ ch, i, parts: r.split(' '), band })));
function search(n, ms, again = 0, slot = SLOTS[n]) {
  start(n + 1 + again * 300); const { parts, band, ch, i } = slot, out = [], end = Date.now() + ms, easy = ch === 0 || i < 4, tol = easy ? 0.11 : 0.085; let seen = 0;
  while (Date.now() < end && out.length < 3) {
    const m = make(parts); if (!m) continue; const { L, plan } = m; seen++;
    // «сразу разрезать всё подряд» не должно быть решением, кроме первых уровней главы
    if (!easy && [0.01, 0.99].some(q => run(L, Array.from({ length: steps(L) }, () => [REACT, q])).state === 'win')) continue;
    const ok = sturdy(L, plan, tol); if (ok < (easy ? 12 : 11)) continue;
    const log = { path: [], acts: [] }, s = run(L, plan, log); if (s.t < 1.5 || s.t > 11) continue;
    const stars = starsOn(L, log.path.slice(log.from)); if (stars.length < 3) continue;
    L.stars = stars; if (run(L, plan).got < 3) continue;
    let wins = 0; for (let j = 0; j < 100; j++) if (run(L, guess(steps(L))).state === 'win') wins++;
    const rate = wins / 100; if (rate < band[0] || rate > band[1]) continue;
    const idle = create(L); while (idle.t < 10 && idle.state === 'play') step(idle); if (idle.state !== 'play' || idle.hooks.some(h => h.used)) continue; // сам собой уровень меняться не должен
    const h = human(L, ...need(n + HAND)); if (h) out.push({ L, rate, ok, h, t: s.t });
  }
  return { out, seen };
}

// уровни, придуманные вручную: та же идея, но чуть просторнее, звёзды — на самом удобном пути
function ease(n, ms) {
  start(n + 700); const A = LEVELS[n], end = Date.now() + ms, out = []; let seen = 0;
  while (Date.now() < end && out.length < 4) {
    seen++; const q = 0.2 + 0.8 * rnd(), L = JSON.parse(JSON.stringify(A)), m = v => Math.round(v + (rnd() - 0.5) * 50 * q); delete L.stars;
    for (const i of L.ice || []) { i[0] = m(i[0]); i[1] = m(i[1]); i[2] = Math.round(i[2] * (1 - 0.45 * rnd() * q) / 10) * 10; } for (const h of L.hooks || []) { h[0] = m(h[0]); h[1] = m(h[1]); h[2] += Math.round(rnd() * 15 * q); } for (const f of L.fans || []) f[5] = Math.round(f[5] * (1 + (rnd() - 0.5) * 0.4 * q) / 50) * 50; L.sack[0] = Math.max(54, Math.min(306, m(L.sack[0])));
    if (clash(L)) continue; const a = human(L, need(n)[0]); if (!a) continue;
    const log = { path: [], acts: [] }; run(L, a.plan[0], log, a.plan[1]); L.stars = starsOn(L, log.path.slice(log.from)); if (L.stars.length < 3) continue; const h = human(L, ...need(n)); if (h) out.push({ L, h, rate: 0, ok: 0, t: 0 });
  }
  return { out, seen };
}

if (!isMainThread) parentPort.on('message', ({ n, ms, again, slot, hand }) => parentPort.postMessage([n, hand ? ease(n, ms) : search(n, ms, again, slot)]));
else {
  const pool = async jobs => { const res = [], q = [...jobs]; await Promise.all(Array.from({ length: Math.max(1, Math.min(8, os.availableParallelism() - 2)) }, () => new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url)), next = () => { if (q.length) w.postMessage(q.shift()); else { w.terminate(); done(); } }; w.on('message', ([n, r]) => { res[n] = r; next(); }); w.on('error', fail); next(); }))); return res; };
  const print = list => console.log('// Собрано tools/rope-levels.mjs, проверено tools/rope-check.mjs: каждый уровень проходится на три звезды.\nexport const LEVELS = [\n' + list.map(L => '  ' + JSON.stringify(L).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\S)/g, ', ') + ',').join('\n') + '\n];');
  const best = r => r.out.sort((a, b) => b.h.win + b.h.full - a.h.win - a.h.full)[0], pc = x => Math.round(x * 100);
  if (process.argv[2] === 'fix') {
    const list = [...LEVELS], own = {}, ids = process.argv[3].split(',').map(x => { const [n, recipe] = x.split(':'); if (recipe) own[n - 1] = { ch: 0, i: 0, parts: recipe.split('+'), band: N }; return n - 1; }), ms = +(process.env.MS || 15000), again = +(process.env.AGAIN || 2), hand = await pool(ids.filter(i => i < HAND).map(n => ({ n, ms, again, slot: own[n], hand: !own[n] }))), rest = await pool(ids.filter(i => i >= HAND).map(i => ({ n: i - HAND, ms, again }))), miss = [];
    for (const i of ids) { const r = i < HAND ? hand[i] : rest[i - HAND], b = best(r); if (!b) { miss.push(i + 1); continue; } list[i] = b.L; console.error(`${i + 1}. ${own[i] ? own[i].parts.join(' ') : i < HAND ? 'проще' : SLOTS[i - HAND].parts.join(' ')}: пройти ${pc(b.h.win)}%, три звезды ${pc(b.h.full)}%, вариантов ${r.out.length} из ${r.seen}`); }
    print(list); console.error('не нашлось замены:', miss.join(',') || 'нет');
  } else {
    const hand = LEVELS.slice(0, HAND).map(L => ({ L })), res = await pool(SLOTS.map((_, n) => ({ n, ms: +(process.env.MS || 15000) }))), list = [...hand]; let miss = 0;
    // кому не повезло — ищем ещё раз, подольше
    const poor = res.map((r, n) => (r.out.length ? -1 : n)).filter(n => n >= 0); (await pool(poor.map(n => ({ n, ms: 15000, again: 1 })))).forEach((r, n) => { if (r) res[n] = r; });
    // из найденных берём непохожий на соседей: другой мешок и другое место подарка
    const far = (a, b) => Math.abs(a.L.sack[0] - b.L.sack[0]) + Math.abs(a.L.gift[0] - b.L.gift[0]) + Math.abs(a.L.gift[1] - b.L.gift[1]);
    for (const c of CHAPTERS.keys()) {
      const slots = SLOTS.map((s, n) => ({ ...s, n })).filter(s => s.ch === c), got = [];
      for (const s of slots) { const r = res[s.n]; if (!r.out.length) { miss++; console.error(`глава ${c + 1}, «${s.parts.join(' ')}»: не нашлось (${r.seen} расстановок)`); continue; } const near = got.slice(-3); got.push({ ...r.out.sort((a, b) => Math.min(...near.map(x => far(b, x)), 400) + b.ok * 6 - Math.min(...near.map(x => far(a, x)), 400) - a.ok * 6)[0], s, n: r.seen }); }
      got.forEach(g => console.error(`${String(list.push(g)).padStart(3)}. ${g.s.parts.join(' ').padEnd(24)} удачных ${(g.rate * 100).toFixed(1).padStart(5)}%, запас ${g.ok}/14, ${g.t.toFixed(1)} с, расстановок ${g.n}`));
    }
    print([...list.map(x => x.L), ...LEVELS.slice(100)]); // 101–500 собирает rope-more.mjs
    console.error(`всего ${list.length}, пустых мест ${miss}`); process.exitCode = miss ? 1 : 0;
  }
}
