// Сложность уровней «Подарка на нитке»: с какой попытки проходит новичок. Первую попытку он делает наугад, дальше повторяет ту, где вышло лучше,
// и чуть меняет её; рука неточная (промах ±70 мс, реакция 0,35 с). Считаем по 16 новичкам, среднее геометрическое.
// node tools/rope-tries.mjs [итог.json] — таблица по главам для levels.js; JOBS=2 — потоков, DRAFT=файл — взять список уровней из файла
import fs from 'node:fs'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { create, step, taps, tap, DT } from '../webapp/games/rope/sim.js';
const REACT = 0.35, SIG = 0.07, CAP = 50;
const size = a => a?.length || 0, steps = L => L.pegs.length + size(L.hooks) + size(L.bubs) + size(L.guns) + size(L.mags) + 2 * size(L.flips) + size(L.fans?.filter(f => f[6]));
const moving = L => L.sack[3] || L.ice?.some(c => c[5]) || L.mags?.some(m => m[6]) || L.guns?.some(q => q[3]) || L.pegs.some(p => p[3]);
export function tries(L, seed0, people = 16) {
  let seed = (seed0 * 7919 + 101) % 2147483646 + 1; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd()); for (let i = 0; i < 6; i++) rnd();
  const n = steps(L), far = moving(L) ? 6 : 2.8, knobs = size(L.mags) + size(L.flips) + size(L.fans?.filter(f => f[6])) > 0; let spent = 0;
  const fresh = () => Array.from({ length: Math.max(1, n - (rnd() < 0.3 ? 1 : 0)) }, (_, q) => [q ? REACT + rnd() * 2.2 : REACT + rnd() * far, rnd()]);
  const change = p => p.map(([w, c]) => [Math.max(REACT, w + (rnd() < 0.7 ? gauss() * 0.3 : 0)), rnd() < 0.12 ? rnd() : c]);
  const play = plan => {
    const s = create(L); let k = 0, wait = plan[0][0], rest = 0, near = 1e9; const late = () => { wait = Math.max(wait, REACT); }, ev = { hook: late, bubble: late, port: late, gun: late, mag: late, crack: late };
    while (s.state === 'play' && s.t < 20) {
      step(s, ev); spent++; if (s.ropes.some(r => r.cut)) s.ropes = s.ropes.filter(r => !r.cut); if (k) near = Math.min(near, Math.hypot(s.gift.x - L.sack[0], s.gift.y - L.sack[1] + 30));
      if (k >= plan.length) { if ((rest += DT) > 3.5) break; continue; } if (!knobs && !s.ropes.length && !s.bubble && !s.gun) continue; if ((wait -= DT) > 0) continue;
      const acts = [...s.ropes, ...taps(s)]; if (!acts.length) continue; const a = acts[Math.floor(plan[k][1] * acts.length)]; if (a.k) tap(s, a); else s.ropes = s.ropes.filter(r => r !== a); k++; wait = Math.max(REACT * 0.8, (plan[k]?.[0] ?? 99) + gauss() * SIG);
    }
    return { win: s.state === 'win', got: s.got, mark: (s.state === 'win' ? 3 : 0) + s.got * 0.6 + Math.max(0, 1 - near / 400) };
  };
  // один и тот же новичок сначала добивается победы, потом играет дальше до трёх звёзд
  let lw = 0, lf = 0, one = 0;
  for (let i = 0; i < people; i++) {
    let best = null, top = -1, a = 0, b = 0;
    for (let t = 1; t <= CAP && !b; t++) { const p = best && rnd() < 0.75 ? change(best) : fresh(), r = play(p.map(([w, c]) => [Math.max(REACT * 0.8, w + gauss() * SIG), c])); if (r.win) { a ||= t; if (r.got === 3) b = t; } if (r.mark > top) { top = r.mark; best = p; } }
    lw += Math.log(a || CAP); lf += Math.log(b || CAP); if (a === 1) one++;
  }
  return { win: +Math.exp(lw / people).toFixed(2), full: +Math.exp(lf / people).toFixed(2), one: one / people, spent };
}
if (!isMainThread && workerData === 'tries') parentPort.on('message', ([i, L]) => parentPort.postMessage([i, tries(L, i + 1)]));
else if (isMainThread && import.meta.filename === process.argv[1]) {
  const { LEVELS } = await import('../webapp/games/rope/levels.js'), list = process.env.DRAFT ? JSON.parse(fs.readFileSync(process.env.DRAFT)) : LEVELS, q = list.map((L, i) => [i, L]), out = [], t0 = Date.now();
  await Promise.all(Array.from({ length: +(process.env.JOBS || 2) }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: 'tries' }), next = () => (q.length ? w.postMessage(q.shift()) : (w.terminate(), ok())); w.on('message', ([i, r]) => { out[i] = r; next(); }); w.on('error', no); next(); })));
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out)); const mid = (a, k) => (a.reduce((x, r) => x + r[k], 0) / a.length).toFixed(1).padStart(5);
  console.log('уровни      пройти  на 3 звезды  (с какой попытки в среднем)'); for (let c = 0; c < list.length; c += 20) { const a = out.slice(c, c + 20); console.log(`${String(c + 1).padStart(3)}–${String(c + a.length).padEnd(3)}     ${mid(a, 'win')}   ${mid(a, 'full')}`); } console.log(Math.round((Date.now() - t0) / 1000) + ' с');
}
