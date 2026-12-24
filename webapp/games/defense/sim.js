// Правила «Защиты ёлки» без графики: волны, враги, башни. Так баланс можно прогнать в node.
export const W = 360, H = 560, LIVES = 15, MONEY = 160, WAVES = 20;
export const TOWERS = {
  snow: { name: 'Снеговик', desc: 'Быстро кидает снежки', pic: 'snowman', cost: 50, dmg: 9, rate: 1.7, range: 88 },
  cannon: { name: 'Пушка', desc: 'Леденцы, бьёт по толпе', pic: 'cannon', cost: 90, dmg: 20, rate: 0.7, range: 98, splash: 40 },
  queen: { name: 'Королева', desc: 'Замедляет всех рядом', pic: 'queen', cost: 80, dmg: 4, rate: 1, range: 78, slow: 0.5 },
  santa: { name: 'Дед Мороз', desc: 'Бьёт редко, но сильно', pic: 'santa', cost: 170, dmg: 70, rate: 0.55, range: 150 },
};
export const FOES = {
  imp: { pic: 'imp', hp: 32, speed: 42, gold: 6, size: 40 }, fast: { pic: 'imp-fast', hp: 22, speed: 78, gold: 6, size: 36 },
  big: { pic: 'imp-big', hp: 135, speed: 29, gold: 15, size: 50 }, boss: { pic: 'imp-big', hp: 900, speed: 22, gold: 90, size: 78, bite: 5 },
};
export const MAPS = [
  { id: 'glade', name: 'Поляна', desc: 'Одна длинная тропа', tree: [180, 512], paths: [[[-24, 70], [292, 70], [292, 190], [68, 190], [68, 320], [292, 320], [292, 436], [180, 436], [180, 490]]],
    pads: [[60, 130], [140, 130], [226, 130], [140, 255], [220, 255], [338, 130], [140, 380], [226, 380], [60, 385], [118, 470], [244, 492]] },
  { id: 'snake', name: 'Серпантин', desc: 'Узкие дорожки рядом', tree: [180, 505], paths: [[[48, -24], [48, 410], [136, 410], [136, 70], [224, 70], [224, 410], [314, 410], [314, 505], [204, 505]]],
    pads: [[92, 60], [92, 150], [92, 240], [92, 335], [180, 135], [180, 225], [180, 315], [269, 110], [269, 210], [269, 320], [180, 445], [262, 458]] },
  { id: 'two', money: 260, name: 'Две тропы', desc: 'Идут сразу с двух сторон', tree: [180, 512], paths: [[[-24, 90], [122, 90], [122, 240], [58, 240], [58, 390], [180, 390], [180, 490]], [[384, 90], [238, 90], [238, 240], [302, 240], [302, 390], [180, 390], [180, 490]]],
    pads: [[62, 165], [180, 110], [180, 185], [180, 260], [298, 165], [116, 315], [244, 315], [180, 335], [116, 445], [244, 445]] },
];
// длины отрезков пути, чтобы ставить врага по пройденному расстоянию
export function track(path) { let d = 0; const seg = path.slice(1).map(([x, y], i) => { const [a, b] = path[i], l = Math.hypot(x - a, y - b), s = { a, b, x, y, l, d }; d += l; return s; }); return { seg, len: d, at(q) { const s = seg.find(k => q <= k.d + k.l) || seg.at(-1), t = Math.min(1, Math.max(0, (q - s.d) / s.l)); return [s.a + (s.x - s.a) * t, s.b + (s.y - s.b) * t]; } }; }

export function wave(n) {
  const list = [], put = (k, c, gap, at = 0) => { for (let i = 0; i < c; i++) list.push([at + i * gap, k]); };
  put('imp', 5 + Math.floor(n * 1.1), Math.max(0.45, 1.1 - n * 0.03));
  if (n >= 3) put('fast', Math.floor(n * 0.8), 0.6, 3);
  if (n >= 5) put('big', Math.floor((n - 2) / 2.4), 2, 2);
  if (n % 10 === 0) put('boss', Math.floor(n / 10), 4, 5);
  return list.sort((a, b) => a[0] - b[0]);
}
export const hpMul = n => 1.15 ** (n - 1);
export const stat = t => { const b = TOWERS[t.k], m = [1, 1.75, 3.1][t.lvl - 1]; return { ...b, dmg: b.dmg * m, range: b.range * (1 + (t.lvl - 1) * 0.1), rate: b.rate * (1 + (t.lvl - 1) * 0.08), slow: b.slow && b.slow - (t.lvl - 1) * 0.07, splash: b.splash && b.splash + (t.lvl - 1) * 6 }; };
export const upCost = t => (t.lvl >= 3 ? 0 : Math.round((TOWERS[t.k].cost * [0.9, 1.6][t.lvl - 1]) / 5) * 5);
export const sellPrice = t => Math.round(t.spent * 0.6 / 5) * 5;

export function create(map) { return { map, tracks: map.paths.map(track), money: map.money || MONEY, lives: LIVES, wave: 0, queue: [], time: 0, foes: [], towers: [], shots: [], active: false, over: false, kills: 0, id: 0 }; }
export function build(s, pad, k) { if (s.money < TOWERS[k].cost || s.towers.some(t => t.pad === pad)) return null; const [x, y] = s.map.pads[pad], t = { pad, k, x, y, lvl: 1, cd: 0, spent: TOWERS[k].cost, face: 1, kick: 0 }; s.money -= TOWERS[k].cost; s.towers.push(t); return t; }
export function upgrade(s, t) { const c = upCost(t); if (!c || s.money < c) return false; s.money -= c; t.spent += c; t.lvl++; return true; }
export function sell(s, t) { s.money += sellPrice(t); s.towers = s.towers.filter(q => q !== t); }
export function startWave(s) { if (s.active || s.over) return; s.wave++; s.queue = wave(s.wave); s.time = 0; s.active = true; }

function hurt(s, f, dmg, ev) { if (f.dead) return; f.hp -= dmg; f.hit = 0.12; if (f.hp <= 0) { f.dead = true; s.money += FOES[f.k].gold; s.kills++; ev.kill?.(f); } }
export function update(s, dt, ev = {}) {
  if (s.over) return;
  s.time += dt;
  while (s.queue.length && s.queue[0][0] <= s.time) { const [, k] = s.queue.shift(), i = s.id++ % s.tracks.length, hp = FOES[k].hp * hpMul(s.wave); s.foes.push({ k, tr: i, d: 0, hp, max: hp, slow: 0, slowK: 1, hit: 0, x: -50, y: -50, side: ((s.id * 7) % 11) - 5 }); }
  for (const f of s.foes) {
    f.slow -= dt; f.hit -= dt; f.d += FOES[f.k].speed * (f.slow > 0 ? f.slowK : 1) * dt;
    const [x, y] = s.tracks[f.tr].at(f.d); f.vx = x - f.x; f.x = x; f.y = y;
    if (f.d >= s.tracks[f.tr].len) { f.dead = f.leak = true; s.lives -= FOES[f.k].bite || 1; ev.leak?.(f); if (s.lives <= 0) { s.lives = 0; s.over = true; ev.over?.(); return; } }
  }
  for (const t of s.towers) {
    t.cd -= dt; t.kick = Math.max(0, t.kick - dt * 5); if (t.cd > 0) continue;
    const st = stat(t), inR = s.foes.filter(f => !f.dead && (f.x - t.x) ** 2 + (f.y - t.y) ** 2 < st.range ** 2);
    if (!inR.length) continue;
    t.cd = 1 / st.rate; t.kick = 1;
    if (st.slow) { inR.forEach(f => { f.slow = 1.3; f.slowK = st.slow; hurt(s, f, st.dmg, ev); }); ev.pulse?.(t, st.range); continue; }
    // цель — кто ближе всех к ёлке
    const f = inR.reduce((a, b) => (s.tracks[b.tr].len - b.d < s.tracks[a.tr].len - a.d ? b : a));
    t.face = f.x < t.x ? -1 : 1; s.shots.push({ x: t.x, y: t.y - 14, k: t.k, f, dmg: st.dmg, splash: st.splash, v: t.k === 'santa' ? 430 : 330 }); ev.fire?.(t);
  }
  for (const q of s.shots) {
    const dx = q.f.x - q.x, dy = q.f.y - 10 - q.y, d = Math.hypot(dx, dy), m = q.v * dt;
    if (d > m) { q.x += (dx / d) * m; q.y += (dy / d) * m; continue; }
    q.done = true; ev.boom?.(q);
    if (q.splash) s.foes.forEach(f => { if (!f.dead && Math.hypot(f.x - q.f.x, f.y - q.f.y) < q.splash) hurt(s, f, q.dmg, ev); }); else hurt(s, q.f, q.dmg, ev);
  }
  s.shots = s.shots.filter(q => !q.done); s.foes = s.foes.filter(f => !f.dead);
  if (s.active && !s.queue.length && !s.foes.length) { s.active = false; const bonus = 18 + s.wave * 3; s.money += bonus; ev.clear?.(bonus); }
}
