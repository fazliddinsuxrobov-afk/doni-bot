// Проверка уровней «Подарка на нитке», независимая от генераторов: играет теми же sim.js, swipe() и tap(), что и игра, как человек с неточной рукой.
// Сначала «думает», потом режет движением пальца и нажимает с промахом. Прохождения ищет сама, у генераторов ничего не берёт.
// node tools/rope-check.mjs [1-500 или 7,12,40-60] — все уровни или только эти; same — только поиск повторов
// JOBS=3 — потоков, THINK=1,10 — сколько секунд думать, SEED=2 — другие случайные попытки, PLANS=файл — записать прохождения, OUT=файл — записать итоги, DRAFT=файл — проверить черновик rope-more.mjs
import fs from 'node:fs'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { create, step, swipe, taps, tap, clone, DT, W, H } from '../webapp/games/rope/sim.js';
const REACT = 0.35, SIG = 0.07, AIM = 9; // быстрее 0,35 с человек не реагирует; промах по времени ±70 мс, по месту ±9 точек (обычные отклонения)
const LOW = 0.5, LOW3 = 0.35, THINK = (process.env.THINK || '1,10').split(',').map(Number);
let seed = 1; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
export const load = async () => { const { LEVELS } = await import('../webapp/games/rope/levels.js'); if (!process.env.DRAFT) return LEVELS; const D = JSON.parse(fs.readFileSync(process.env.DRAFT)), out = LEVELS.slice(0, 100); for (const [k, g] of Object.entries(D.got)) out[100 + +k] = g.L; return out; };

// ---------- бот ----------
// человек режет и нажимает только то, что видит: за краем экрана не дотянуться
const seen = (x, y) => x > 4 && x < W - 4 && y > 4 && y < H;
function cut(s, r) {
  const at = r.pts.slice(1).map((b, j) => [r.pts[j], b]).filter(([a, b]) => seen((a.x + b.x) / 2, (a.y + b.y) / 2)); if (!at.length) return 0;
  const [a, b] = at[Math.min(at.length - 1, (at.length * (0.3 + rnd() * 0.4)) | 0)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d * 14, ny = (b.x - a.x) / d * 14, X = (a.x + b.x) / 2, Y = (a.y + b.y) / 2;
  return swipe(s, X - nx, Y - ny, X + nx, Y + ny);
}
function press(s, a, noise) {
  const x = a.x + (noise ? gauss() * AIM : 0), y = a.y + (noise ? gauss() * AIM : 0); if (!seen(a.x, a.y)) return false;
  // срабатывает то, что ближе к пальцу, — так же, как в игре
  const k = taps(s).map(q => ({ ...q, d: Math.hypot(x - q.x, y - q.y) / q.r })).filter(q => q.d < 1).sort((p, q) => p.d - q.d)[0]; return k ? tap(s, k) : true;
}
function play(from, plan, noise) {
  const s = clone(from), t0 = s.t, err = () => (noise ? gauss() * SIG : 0); let k = 0, wait = Math.max(0, plan[0][0] + err()), rest = 0, out = 0, fast = 0;
  const late = () => { wait = Math.max(wait, REACT); }, ev = { hook: late, bubble: late, port: late, gun: late, mag: late, crack: late };
  while (s.state === 'play' && s.t < t0 + 20) {
    step(s, ev); const g = s.gift; if (!Number.isFinite(g.x + g.y)) return { bug: 'NaN' }; fast = Math.max(fast, Math.hypot(g.x - g.ox, g.y - g.oy) / DT); if (g.x < -25 || g.x > W + 25 || g.y < -25) out += DT;
    if (s.ropes.some(r => r.cut)) s.ropes = s.ropes.filter(r => !r.cut);
    const knobs = s.mags.length || s.flips.length || s.fans.some(f => f.f[6]); if (k >= plan.length) { if ((rest += DT) > 5) break; continue; } if (!knobs && !s.ropes.length && !s.bubble && !s.gun) continue;
    if ((wait -= DT) > 0) continue; const acts = [...s.ropes, ...taps(s)]; if (!acts.length) continue; const a = acts[Math.floor(plan[k][1] * acts.length)];
    if (!(a.k ? press(s, a, noise) : cut(s, a))) return { st: 'не дотянуться' }; k++; wait = Math.max(REACT * 0.8, (plan[k]?.[0] ?? 99) + err());
  }
  return { st: s.state, got: s.got, t: s.t - t0, out, fast, k, stuck: s.state === 'play' && s.t >= t0 + 19.9 && k >= plan.length };
}
const won = r => r.st === 'win', full = r => won(r) && r.got === 3, rate = (f0, p, n, f) => { let q = 0; for (let i = 0; i < n; i++) if (f(play(f0, p, true))) q++; return q / n; };
function test(L, i) {
  seed = i * 911 + 77 + (process.env.SEED || 0) * 100003; const size = a => a?.length || 0, n = L.pegs.length + size(L.hooks) + size(L.bubs) + size(L.guns) + size(L.mags) + 2 * size(L.flips) + size(L.fans?.filter(f => f[6]));
  const moving = L.sack[3] || L.ice?.some(c => c[5]) || L.mags?.some(m => m[6]) || L.guns?.some(q => q[3]) || L.pegs.some(p => p[3]), far = moving ? 6.4 : 2.8, bugs = {}, bug = k => { bugs[k] = (bugs[k] || 0) + 1; }, res = [], plans = []; let tries = 0;
  for (const D of THINK) {
    const f0 = create(L); while (f0.t < D && f0.state === 'play') step(f0); if (f0.state !== 'play') { bug('сам проиграл за ' + D); res.push([0, 0]); plans.push(null); continue; }
    let pool = [], a = [null, 0], b = [null, 0];
    const fresh = () => Array.from({ length: Math.max(1, n - (rnd() < 0.3 ? 1 : 0)) }, (_, q) => [q ? REACT + rnd() * 2.4 : rnd() * far, rnd()]), change = p => p.map(([w, c], q) => [Math.max(q ? REACT : 0, w + (rnd() < 0.6 ? gauss() * 0.25 : 0)), rnd() < 0.12 ? rnd() : c]);
    const attempt = p => { const r = play(f0, p, false); tries++; if (r.bug) bug(r.bug); if (r.stuck && !L.mags && !L.flips) bug('висит'); if (r.out > 2.5) bug('за экраном дольше 2,5 с'); if (r.fast > 2500) bug('безумная скорость'); pool.push([p, (won(r) ? 5 : 0) + (r.got || 0) + (r.k || 0) * 0.1 - rnd() * 0.05, r]); };
    // случайные попытки, потом правим лучшие из них, как человек со второго-третьего раза; хватит надёжного прохождения — останавливаемся
    for (let round = 0; round < 18 && (a[1] < LOW + 0.1 || b[1] < LOW3 + 0.1); round++) {
      const base = pool.slice(0, 12).map(x => x[0]); for (let j = 0; j < 50; j++) attempt(base.length && j % 2 ? change(base[(rnd() * base.length) | 0]) : fresh()); pool.sort((x, y) => y[1] - x[1]); pool = pool.slice(0, 40);
      const top = (f, best) => { const c = pool.filter(x => f(x[2])).slice(0, 7).map(([p]) => [p, rate(f0, p, 5, f)]).sort((x, y) => y[1] - x[1])[0]; if (!c) return best; const r = [c[0], rate(f0, c[0], 24, f)]; return r[1] > best[1] ? r : best; };
      b = top(full, b); if (b[1] < LOW + 0.1) a = top(won, a); if (b[0]) { const w = rate(f0, b[0], 24, won); if (w > a[1]) a = [b[0], w]; }
    }
    res.push([a[1], b[1]]); plans.push(b[0] || a[0]);
  }
  return { i, res, plans, bugs, tries };
}

// ---------- повторы: ни один уровень не должен быть похож на другой, даже зеркально ----------
const KEYS = ['pegs', 'hooks', 'fans', 'pads', 'bubs', 'ice', 'ramps', 'cracks', 'ports', 'bells', 'guns', 'mags', 'flips'];
const kindOf = L => KEYS.map(k => `${k}${(L[k] || []).map(o => (k === 'pegs' ? o[3] || '-' : k === 'ice' ? (o[5] ? (o[3] ? 'x' : 'y') : '-') : k === 'fans' ? (o[6] ? 'k' : '-') : k === 'mags' ? (o[6] ? 'm' : '-') : '.')).sort().join('')}`).join(' ') + (L.sack[3] ? ' sled' : '') + (L.sack[1] < 590 ? ' shelf' : '');
function apart(A, B, flip) { // среднее расстояние между одинаковыми предметами
  const X = x => (flip ? W - x : x), all = L => [L.gift, L.sack, ...KEYS.flatMap(k => [...(L[k] || [])].map(o => [o[0], o[1], k]))], b = all(B); let sum = 0; const a = all(A);
  for (const o of a) { let best = 1e9, at = 0; b.forEach((q, j) => { if (q && q[2] === o[2]) { const d = Math.hypot(X(q[0]) - o[0], q[1] - o[1]); if (d < best) { best = d; at = j; } } }); b[at] = null; sum += best; } return sum / a.length;
}
export function repeats(LEVELS) {
  const kinds = {}; LEVELS.forEach((L, i) => (kinds[kindOf(L)] ||= []).push(i)); const close = []; let min = 1e9, pairs = 0;
  for (const ids of Object.values(kinds)) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const d = Math.min(apart(LEVELS[ids[i]], LEVELS[ids[j]]), apart(LEVELS[ids[i]], LEVELS[ids[j]], true)); pairs++; min = Math.min(min, d); if (d < 25) close.push([ids[i] + 1, ids[j] + 1, Math.round(d)]); }
  return { sets: Object.keys(kinds).length, pairs, min: Math.round(min), close };
}

if (!isMainThread) { const LEVELS = await load(); parentPort.on('message', i => parentPort.postMessage(test(LEVELS[i], i))); parentPort.postMessage('готов'); }
else if (import.meta.filename === process.argv[1]) {
  const LEVELS = await load(), u = repeats(LEVELS.filter(Boolean)); console.log(`повторы: наборов предметов ${u.sets} на ${LEVELS.filter(Boolean).length} уровней, пар с одинаковым набором ${u.pairs}, самая похожая пара отличается в среднем на ${u.min} точек; слишком похожих: ${u.close.length ? JSON.stringify(u.close) : 'нет'}`);
  if (process.argv[2] !== 'same') {
    const want = (process.argv[2] || `1-${LEVELS.length}`).split(',').map(x => x.split('-').map(Number)), q = LEVELS.map((L, i) => (L ? i : -1)).filter(i => want.some(([A, B = A]) => i >= A - 1 && i < B)), res = [], t0 = Date.now(), n = +(process.env.JOBS || 3);
    await Promise.all(Array.from({ length: Math.min(n, q.length) }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url)); w.on('message', r => { if (r !== 'готов') res.push(r); q.length ? w.postMessage(q.shift()) : (w.terminate(), ok()); }); w.on('error', no); }))); res.sort((a, b) => a.i - b.i);
    if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(res.map(r => ({ n: r.i + 1, res: r.res, bugs: r.bugs }))));
    if (process.env.PLANS) fs.writeFileSync(process.env.PLANS, JSON.stringify(Object.fromEntries(res.map(r => [r.i, r.plans])))); const ids = f => res.filter(f).map(r => r.i + 1).join(' ') || 'нет', mid = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length * 100);
    THINK.forEach((D, d) => console.log(`подумал ${D} с (${res.length} ур.): проходит в среднем ${mid(res.map(r => r.res[d][0]))}% попыток, на три звезды ${mid(res.map(r => r.res[d][1]))}%\n  не пройти: ${ids(r => !r.res[d][0])} | три звезды не собрать: ${ids(r => !r.res[d][1])}\n  трудно пройти: ${ids(r => r.res[d][0] && r.res[d][0] < LOW)} | трудно на три: ${ids(r => r.res[d][1] && r.res[d][1] < LOW3)}`));
    console.log('странности:', res.filter(r => Object.keys(r.bugs).length).map(r => `${r.i + 1} ${JSON.stringify(r.bugs)} из ${r.tries}`).join('; ') || 'нет', `| попыток ${res.reduce((x, r) => x + r.tries, 0)}, ${Math.round((Date.now() - t0) / 1000)} с`); process.exitCode = u.close.length || res.some(r => r.res.some(([a, b]) => a < LOW || b < LOW3)) ? 1 : 0;
  }
}
