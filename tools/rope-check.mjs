// Проверка уровней «Подарка на нитке», независимая от генератора: играет теми же sim.js и swipe(), что и игра, как человек с неточной рукой.
// Сначала «думает» 1 или 10 секунд, потом режет настоящим движением пальца. Что считать плохим — LOW и LOW3.
// node tools/rope-check.mjs [1-50] — около минуты на 50 уровней; SEED=2 — другие случайные попытки, PLANS=файл — записать прохождения
import os from 'node:os'; import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { create, step, swipe, pop, DT, W } from '../webapp/games/rope/sim.js'; import { LEVELS } from '../webapp/games/rope/levels.js';
const REACT = 0.35, SIG = 0.07; // быстрее 0,35 с человек не реагирует; промах по времени ±70 мс (обычное отклонение)
let seed = 1; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
// разрез настоящим движением пальца поперёк нитки
// человек режет и лопает только то, что видит: за краем экрана не дотянуться
const seen = (x, y) => x > 4 && x < W - 4 && y > 4;
function cut(s, r) {
  const at = r.pts.slice(1).map((b, j) => [r.pts[j], b]).filter(([a, b]) => seen((a.x + b.x) / 2, (a.y + b.y) / 2)); if (!at.length) return 0;
  const [a, b] = at[Math.min(at.length - 1, (at.length * (0.3 + rnd() * 0.4)) | 0)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d * 14, ny = (b.x - a.x) / d * 14, X = (a.x + b.x) / 2, Y = (a.y + b.y) / 2;
  return swipe(s, X - nx, Y - ny, X + nx, Y + ny);
}
const copy = s => { const ropes = s.ropes.map(r => ({ ...r, pts: r.pts.map(p => ({ ...p })) })); return { ...s, gift: { ...s.gift }, ropes, sway: s.sway && { ...s.sway, r: ropes[s.ropes.indexOf(s.sway.r)] }, hooks: s.hooks.map(h => ({ ...h })), stars: s.stars.map(q => ({ ...q })), pads: s.pads.map(p => ({ ...p })), bubs: s.bubs.map(b => ({ ...b })) }; };
function play(from, plan, noise) {
  const s = copy(from), t0 = s.t, err = () => (noise ? gauss() * SIG : 0); let k = 0, wait = Math.max(0, plan[0][0] + err()), rest = 0, out = 0, maxv = 0; const late = () => { wait = Math.max(wait, REACT); }, ev = { hook: late, bubble: late };
  while (s.state === 'play' && s.t < t0 + 18) {
    step(s, ev); const g = s.gift; if (!Number.isFinite(g.x + g.y)) return { bug: 'NaN' }; maxv = Math.max(maxv, Math.hypot(g.x - g.ox, g.y - g.oy) / DT); if (g.x < -25 || g.x > W + 25 || g.y < -25) out += DT;
    const acts = s.bubble ? [...s.ropes, null] : s.ropes; if (k >= plan.length) { if (acts.length && (rest += DT) > 4) break; continue; } if (!acts.length) continue;
    wait -= DT; if (wait > 0) continue; const a = acts[Math.floor(plan[k][1] * acts.length)]; if (a) { if (!cut(s, a)) return { st: 'мимо' }; s.ropes = s.ropes.filter(r => !r.cut); } else { if (!seen(s.gift.x, s.gift.y)) return { st: 'мимо' }; pop(s); } k++; wait = Math.max(REACT * 0.8, (plan[k]?.[0] ?? 99) + err());
  }
  return { st: s.state, got: s.got, t: s.t - t0, out, maxv, k };
}
const rate = (f0, plan, n, f) => { let q = 0; for (let i = 0; i < n; i++) if (f(play(f0, plan, true))) q++; return q / n; }, won = r => r.st === 'win', full = r => r.st === 'win' && r.got === 3;
const LOW = 0.5, LOW3 = 0.35, THINK = (process.env.THINK || '1,10').split(',').map(Number);
function test(i) {
  seed = i * 911 + 77 + (process.env.SEED || 0) * 100003; const L = LEVELS[i], n = L.pegs.length + (L.hooks?.length || 0) + (L.bubs?.length || 0), moving = L.sack[3] || L.ice?.some(c => c[5]), N = +(process.env.N || 260), bugs = {}, res = [], plans = [], bug = k => { bugs[k] = (bugs[k] || 0) + 1; }; let tries = 0;
  for (const D of THINK) {
    const f0 = create(L), wins = [], fulls = []; while (f0.t < D && f0.state === 'play') step(f0); if (f0.state !== 'play') { bug('сам проиграл за ' + D); res.push([0, 0]); plans.push(null); continue; }
    const search = k => { for (let j = 0; j < k; j++) { const p = Array.from({ length: n }, (_, q) => [q ? REACT + rnd() * 2.6 : rnd() * (moving ? 6.4 : 2.6), rnd()]), r = play(f0, p); tries++; if (r.bug) bug(r.bug); if (r.st === 'play' && r.t >= 17.9) bug('висит'); if (r.out > 2) bug('за экраном >2 с'); if (r.maxv > 2500) bug('безумная скорость'); if (won(r)) { wins.push(p); if (full(r)) fulls.push(p); } } };
    const best = (list, f) => list.slice(-24).map(p => [p, rate(f0, p, 8, f)]).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([p]) => [p, rate(f0, p, 40, f)]).sort((x, y) => y[1] - x[1])[0] || [null, 0], better = (x, y) => (y[1] > x[1] ? y : x);
    let a = [null, 0], b = a; for (let round = 0; round < 5 && (a[1] < LOW || b[1] < LOW3); round++) { search(N); b = better(b, best(fulls, full)); a = better(a, better(best(wins, won), b)); } // трудный — только если не помог и впятеро больший перебор
    res.push([a[1], b[1]]); plans.push(b[0] || a[0]);
  }
  return { i, res, plans, bugs, tries };
}
if (!isMainThread) parentPort.on('message', i => parentPort.postMessage(test(i)));
else { const [A, B] = (process.argv[2] || '1-100').split('-').map(Number), q = LEVELS.map((_, i) => i).slice(A - 1, B), res = [], t0 = Date.now(); await Promise.all(Array.from({ length: Math.min(7, os.availableParallelism() - 1) }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url)), next = () => (q.length ? w.postMessage(q.shift()) : (w.terminate(), ok())); w.on('message', r => { res[r.i] = r; next(); }); w.on('error', no); next(); })));
  if (process.env.PLANS) (await import('node:fs')).writeFileSync(process.env.PLANS, JSON.stringify(res.map(r => r?.plans))); const P = x => String(Math.round(x * 100)).padStart(3), all = res.filter(Boolean);
  THINK.forEach((D, d) => { console.log(`подумал ${D} с: шанс пройти с неточной рукой, % (второй ряд — на 3 звезды)`); for (let a = 0; a < all.length; a += 20) console.log(`  ${String(all[a].i + 1).padStart(3)}+ ` + all.slice(a, a + 20).map(r => P(r.res[d][0])).join(' ') + '\n       ' + all.slice(a, a + 20).map(r => P(r.res[d][1])).join(' ')); console.log(`  не пройти (0%): ${all.filter(r => !r.res[d][0]).map(r => r.i + 1).join(' ') || 'нет'} | трудно: ${all.filter(r => r.res[d][0] && r.res[d][0] < LOW).map(r => r.i + 1).join(' ') || 'нет'} | 3 звезды трудно: ${all.filter(r => r.res[d][1] < LOW3).map(r => r.i + 1).join(' ') || 'нет'}`); });
  console.log('странности:\n   ' + (all.filter(r => Object.keys(r.bugs).length).map(r => `${r.i + 1} ${JSON.stringify(r.bugs)} из ${r.tries}`).join('\n   ') || 'нет')); console.log(Math.round((Date.now() - t0) / 1000), 'с'); process.exitCode = all.some(r => r.res.some(([a, b]) => a < LOW || b < LOW3)) ? 1 : 0; }
