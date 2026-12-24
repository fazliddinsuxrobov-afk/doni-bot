// Подбирает звёзды для уровней «Подарка на нитке»: ищет прохождение, проверяет запас по времени и ставит звёзды на пути подарка.
// node tools/rope-levels.mjs > webapp/games/rope/levels.js
import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { create, step, snip, DT } from '../webapp/games/rope/sim.js';
// auto: мешок ставится туда, куда подарок прилетает надёжнее всего
// pegs: [x, y, длина нитки]; fans: [x, y, dx, dy, дальность, сила]; ice: [x, y, ширина]; hooks: [x, y, радиус]
const DRAFT = [
  { gift: [180, 210], pegs: [[180, 90, 120]], sack: [180, 590] },
  { gift: [180, 200], pegs: [[80, 100, 141], [280, 100, 141]], sack: [180, 590] },
  { gift: [90, 200], pegs: [[180, 90, 142]], sack: [270, 590] },
  { gift: [180, 180], pegs: [[70, 90, 150], [290, 90, 142]], sack: [80, 590] },
  { gift: [90, 190], pegs: [[90, 80, 110]], sack: [260, 590], auto: 1, fans: [[20, 300, 1, 0, 260, 2600], [20, 420, 1, 0, 280, 2600]] },
  { gift: [180, 190], pegs: [[60, 80, 163], [300, 80, 163], [180, 60, 130]], sack: [290, 590], ice: [[150, 430, 110]] },
  { gift: [70, 180], pegs: [[150, 90, 120]], sack: [100, 590], hooks: [[270, 290, 95]], ice: [[210, 520, 90]] },
  { gift: [180, 170], pegs: [[180, 70, 100]], sack: [60, 590], auto: 1, fans: [[340, 290, -1, 0, 280, 2300]], ice: [[215, 480, 80]] },
  { gift: [60, 210], pegs: [[180, 80, 177]], sack: [180, 590], ice: [[80, 420, 90], [290, 420, 90]] },
  { gift: [180, 200], pegs: [[60, 110, 150], [300, 110, 150]], sack: [80, 590], auto: 1, hooks: [[180, 330, 90]], ice: [[180, 500, 60]] },
  { gift: [290, 180], pegs: [[290, 70, 110]], sack: [70, 590], auto: 1, fans: [[345, 270, -1, 0, 260, 3400]], hooks: [[170, 330, 90]] },
  { gift: [80, 170], pegs: [[80, 60, 110], [220, 80, 170]], sack: [300, 590], ice: [[200, 400, 120]] },
  { gift: [180, 300], pegs: [[60, 200, 158], [300, 200, 158]], sack: [180, 590], fans: [[180, 440, 0, -1, 200, 1300]], ice: [[90, 440, 60], [270, 440, 60]], hooks: [[60, 60, 0]] },
  { gift: [60, 150], pegs: [[140, 60, 121]], sack: [60, 590], hooks: [[260, 200, 85], [110, 380, 85]], ice: [[260, 420, 110]] },
  { gift: [180, 160], pegs: [[70, 70, 143], [290, 70, 143]], sack: [180, 590], ice: [[180, 330, 130], [60, 500, 80], [300, 500, 80]], fans: [[20, 420, 1, 0, 150, 900], [340, 420, -1, 0, 150, 900]] },
  { gift: [300, 160], pegs: [[220, 70, 121]], sack: [310, 590], hooks: [[80, 230, 95], [220, 400, 85]], ice: [[90, 470, 110], [310, 330, 60]] },
];
DRAFT.forEach(L => { if (L.hooks) L.hooks = L.hooks.filter(h => h[2] > 0); });
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// политика: паузы между разрезами и какую из висящих ниток резать
function run(L, plan, track) {
  const s = create(L); let k = 0, wait = plan[0]?.[0] ?? 99;
  while (s.state === 'play' && s.t < 14) {
    step(s); wait -= DT; if (track) track.push([s.gift.x, s.gift.y]);
    const live = s.ropes.filter(r => !r.cut);
    if (wait <= 0 && live.length && k < plan.length) { snip(s, live[Math.floor(plan[k][1] * live.length)]); k++; wait = plan[k]?.[0] ?? 99; }
    if (!live.length && k >= plan.length && s.gift.y > 700) break;
  }
  return s;
}
const shake = plan => plan.map(([a, b]) => [a + (rnd() - 0.5) * 0.12, b]);
function solve(L, n) {
  seed = 1000 + n * 77; for (let i = 0; i < 5; i++) rnd();
  const T = 900, cuts = L.pegs.length + (L.hooks?.length || 0), plans = () => Array.from({ length: cuts }, () => [0.25 + rnd() * 2.4, rnd()]);
  if (L.auto) {
    const far = { ...L, sack: [-999, 590] }, bins = {};
    for (let i = 0; i < 300; i++) { const tr = [], plan = plans(); run(far, plan, tr); const k = tr.findIndex(p => p[1] > 560); if (k < 0) continue; const x = tr[k][0]; if (x > 45 && x < 315 && Math.abs(x - L.gift[0]) > 45) { const b = Math.round(x / 15) * 15; bins[b] = (bins[b] || 0) + 1; } }
    const b = Object.entries(bins).sort((p, q) => q[1] - p[1])[0]; if (!b) return { log: `уровень ${n + 1}: мешок ставить некуда`, bad: 1 };
    L.sack = [+b[0], 590]; delete L.auto;
  }
  let best = null, wins = 0;
  for (let i = 0; i < T; i++) {
    const plan = plans();
    if (run(L, plan).state !== 'win') continue;
    wins++; if (wins > 40) continue;
    let ok = 0; for (let j = 0; j < 14; j++) if (run(L, shake(plan)).state === 'win') ok++;
    if (!best || ok > best.ok) best = { plan, ok };
  }
  if (!best) return { log: `уровень ${n + 1}: НЕ ПРОХОДИТСЯ`, bad: 1 };
  const track = []; run(L, best.plan, track);
  // путь после первого разреза, звёзды на равных отрезках и не вплотную друг к другу
  const from = Math.round(best.plan[0][0] / DT), path = track.slice(from).filter(p => p[1] > 40 && p[1] < L.sack[1] - 80 && p[0] > 22 && p[0] < 338), stars = []; let len = 0; const acc = path.map((p, i) => (len += i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0));
  for (const q of [0.22, 0.4, 0.55, 0.7, 0.85, 0.97, 0.1]) { if (stars.length === 3) break; const p = path[acc.findIndex(a => a >= len * q)]; if (p && stars.every(s => Math.hypot(s[0] - p[0], s[1] - p[1]) > 48) && Math.hypot(L.gift[0] - p[0], L.gift[1] - p[1]) > 40) stars.push(p.map(Math.round)); }
  L.stars = stars; const chk = run(L, best.plan), rate = wins / T;
  return { L, rate, plan: best.plan, bad: chk.got < 3 || best.ok < 9 ? 1 : 0, log: `уровень ${n + 1}: побед ${(rate * 100).toFixed(1)}%, запас ${best.ok}/14, звёзд ${chk.got}/${stars.length}, мешок ${L.sack[0]}, план ${best.plan.map(p => p[0].toFixed(2)).join(' ')}` };
}
if (!isMainThread) parentPort.on('message', n => parentPort.postMessage([n, solve(DRAFT[n], n)]));
else {
  const res = [], queue = DRAFT.map((_, i) => i), size = Math.max(1, Math.min(6, os.availableParallelism() - 2));
  await Promise.all(Array.from({ length: size }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url)), next = () => { if (queue.length) w.postMessage(queue.shift()); else { w.terminate(); done(); } };
    w.on('message', ([n, r]) => { res[n] = r; next(); }); w.on('error', fail); next();
  })));
  res.forEach(r => console.error(r.log));
  // сначала три учебных, дальше от простых к сложным
  const ok = res.filter(r => r.L), list = [...ok.slice(0, 3), ...ok.slice(3).sort((a, b) => b.rate - a.rate)];
  console.log('// Собрано tools/rope-levels.mjs: каждый уровень проходится на три звезды.\nexport const LEVELS = [\n' + list.map(({ L }) => '  ' + JSON.stringify(L).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\S)/g, ', ') + ',').join('\n') + '\n];');
  // планы прохождения — для проверки самой игры в браузере
  if (process.env.PLANS) (await import('node:fs')).writeFileSync(process.env.PLANS, JSON.stringify(list.map(r => r.plan)));
  process.exitCode = res.some(r => r.bad) ? 1 : 0;
}
