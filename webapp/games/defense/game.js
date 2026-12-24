// «Защита ёлки»: проказники идут по тропе к ёлке, а ты расставляешь защитников.
import { $, sound, haptic, art, esc, icon, initPage, toHub, result, closeResult, saveBest, bests, confirmBox, toast } from '../../core/core.js';
import { stage, pics, sprite, particles } from '../../core/stage.js';
import * as D from './sim.js';

const S = stage($('#game'), { w: D.W, h: D.H, align: 0.5 }), IMG = pics(['snowman', 'cannon', 'queen', 'santa', 'imp', 'imp-fast', 'imp-big', 'tree', 'gift', 'hut']), fx = particles();
let s = null, sel = null, fast = false, paused = false, t = 0, rings = [], pops = [], deco = [], hurt = 0, ground = null, shown = '';
sound.preload(['select', 'drop', 'hit', 'fire', 'splash', 'notify']);

// ---------- меню карт ----------
async function menu() {
  closeResult(); s = null; sel = null;
  for (const q of ['#stats', '#game', '#bar', '#btnPause']) $(q).hidden = true;
  $('#menu').hidden = false; $('#title').textContent = 'Защита ёлки';
  const b = await bests();
  $('#maps').innerHTML = D.MAPS.map((m, i) => { const w = b[`defense:${m.id}`]; return `<button data-i="${i}"><canvas width="168" height="216"></canvas><span><b>${esc(m.name)}</b><small>${esc(m.desc)}</small>${w ? `<small class="ok">Лучшая волна: ${w}</small>` : ''}</span></button>`; }).join('');
  document.querySelectorAll('#maps canvas').forEach((c, i) => { const g = c.getContext('2d'), m = D.MAPS[i]; g.fillStyle = '#26345c'; g.fillRect(0, 0, 168, 216); g.scale(168 / D.W, 216 / D.H * 1.0); roads(g, m); m.pads.forEach(([x, y]) => { g.fillStyle = '#7a4b2a'; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); }); g.fillStyle = '#59b98a'; const [x, y] = m.tree; g.beginPath(); g.moveTo(x, y - 60); g.lineTo(x + 34, y + 14); g.lineTo(x - 34, y + 14); g.fill(); });
}
function roads(c, m) { c.lineCap = c.lineJoin = 'round'; for (const [col, w] of [['#18213f', 44], ['#8b7f9c', 36], ['#a59ab2', 28]]) for (const p of m.paths) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); } }

function play(i) {
  closeResult(); s = D.create(D.MAPS[i]); s.i = i; sel = null; paused = false; rings = []; pops = []; fx.clear(); shown = '';
  $('#menu').hidden = true; for (const q of ['#stats', '#game', '#bar', '#btnPause']) $(q).hidden = false; $('#title').textContent = s.map.name; S.fit();
  // ёлки и сугробы там, где нет тропы и площадок
  deco = []; let k = 0; const pts = s.tracks.flatMap(tr => Array.from({ length: Math.ceil(tr.len / 10) }, (_, q) => tr.at(q * 10)));
  while (deco.length < 26 && k++ < 700) { const x = S.left + Math.random() * (S.right - S.left), y = S.top + Math.random() * (S.bottom - S.top); if (pts.some(([a, b]) => Math.hypot(a - x, b - y) < 42) || s.map.pads.some(([a, b]) => Math.hypot(a - x, b - y) < 44) || Math.hypot(s.map.tree[0] - x, s.map.tree[1] - y) < 70 || deco.some(d => Math.hypot(d.x - x, d.y - y) < 32)) continue; deco.push({ x, y, k: Math.random() < 0.55 ? 'tree' : 'snow', z: 24 + Math.random() * 16 }); }
  deco.sort((a, b) => a.y - b.y); paint(); bar(true); hud();
}
// неподвижную землю рисуем один раз
function paint() {
  const cv = $('#game'); if (!cv.width) return; ground = document.createElement('canvas'); ground.width = cv.width; ground.height = cv.height; const c = ground.getContext('2d'), k = S.scale * S.dpr; c.setTransform(k, 0, 0, k, S.ox * S.dpr, S.oy * S.dpr);
  const g = c.createLinearGradient(0, S.top, 0, S.bottom); g.addColorStop(0, '#1c2747'); g.addColorStop(1, '#33446f'); c.fillStyle = g; c.fillRect(S.left, S.top, S.right - S.left, S.bottom - S.top);
  for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? 'rgba(160,185,235,.07)' : 'rgba(8,12,30,.12)'; c.beginPath(); c.ellipse(S.left + ((i * 97) % 400), S.top + ((i * 61) % 640), 24 + (i % 5) * 8, 8 + (i % 3) * 4, 0, 0, 7); c.fill(); }
  roads(c, s.map);
  c.fillStyle = 'rgba(60,50,80,.35)'; s.tracks.forEach(tr => { for (let d = 8; d < tr.len; d += 15) { const [x, y] = tr.at(d), o = (d / 15) % 2 < 1 ? -4 : 4; c.beginPath(); c.ellipse(x + o, y + o, 2.6, 3.6, 0, 0, 7); c.fill(); } });
  for (const d of deco) { if (d.k === 'snow') { c.fillStyle = '#50649a'; c.beginPath(); c.ellipse(d.x, d.y, d.z * 0.7, d.z * 0.32, 0, 0, 7); c.fill(); c.fillStyle = '#7288bf'; c.beginPath(); c.ellipse(d.x - 2, d.y - 3, d.z * 0.55, d.z * 0.22, 0, 0, 7); c.fill(); } else { c.fillStyle = 'rgba(8,12,30,.35)'; c.beginPath(); c.ellipse(d.x, d.y + d.z * 0.5, d.z * 0.45, d.z * 0.16, 0, 0, 7); c.fill(); c.globalAlpha = 0.8; sprite(c, IMG.tree, d.x, d.y, d.z * 1.3); c.globalAlpha = 1; } }
  const [x, y] = s.map.tree, l = c.createRadialGradient(x, y, 8, x, y, 120); l.addColorStop(0, 'rgba(255,190,100,.4)'); l.addColorStop(1, 'rgba(255,190,100,0)'); c.fillStyle = l; c.fillRect(x - 120, y - 120, 240, 240);
}
S.onfit = () => { if (s) paint(); };

function hud() { $('#lives').textContent = s.lives; $('#money').textContent = s.money; $('#wave').textContent = s.wave ? `Волна ${s.wave}` : 'Готовься'; $('#btnPause').innerHTML = icon(paused ? 'play' : 'pause'); }
// ---------- нижняя панель: магазин, башня или кнопка волны ----------
function bar(force) {
  const tw = sel?.tower, key = !sel ? `w${s.active}${fast}` : tw ? `t${tw.pad}${tw.lvl}${s.money >= D.upCost(tw)}` : `p${sel.pad}${Object.values(D.TOWERS).map(q => +(s.money >= q.cost)).join('')}`;
  if (!force && key === shown) return; shown = key; const el = $('#bar');
  if (!sel) {
    el.innerHTML = `<div class="wave"><button class="btn ${s.active ? 'btn-second' : 'btn-primary'}" id="go" ${s.active ? 'disabled' : ''}>${s.active ? `Идёт волна ${s.wave}` : `Начать волну ${s.wave + 1}`}</button><button class="round ${fast ? 'on' : ''}" id="speed" aria-label="Скорость">×${fast ? 2 : 1}</button></div><p class="tip">${s.towers.length ? 'Нажми на защитника, чтобы улучшить' : 'Нажми на пенёк, чтобы поставить защитника'}</p>`;
  } else if (tw) {
    const q = D.TOWERS[tw.k], c = D.upCost(tw), st = D.stat(tw);
    el.innerHTML = `<div class="card"><img src="${art(q.pic)}" alt=""><div class="i"><b>${esc(q.name)}, ур. ${tw.lvl}</b><small>${st.slow ? `Замедляет на ${Math.round((1 - st.slow) * 100)}%` : `Урон ${Math.round(st.dmg)}`}</small></div>${c ? `<button class="btn btn-primary" id="up" ${s.money < c ? 'disabled' : ''}>Улучшить ${c}</button>` : ''}<button class="btn btn-second" id="sell">Убрать +${D.sellPrice(tw)}</button></div>`;
  } else el.innerHTML = `<div class="shop">${Object.entries(D.TOWERS).map(([k, q]) => `<button data-k="${k}" class="${s.money < q.cost ? 'poor' : ''}"><img src="${art(q.pic)}" alt=""><b>${esc(q.name)}</b><span>${q.cost}</span></button>`).join('')}</div><p class="tip" id="tip">Снеговик быстрый, пушка бьёт по толпе, королева замедляет</p>`;
}
$('#bar').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !s) return;
  if (b.id === 'go') { D.startWave(s); sound.play('notify', { vol: 0.5 }); haptic.impact('medium'); }
  else if (b.id === 'speed') { fast = !fast; sound.play('toggle'); }
  else if (b.id === 'up') { if (D.upgrade(s, sel.tower)) { sound.play('confirm'); haptic.impact('medium'); fx.burst(sel.tower.x, sel.tower.y, ['#ffd27a', '#fff'], 16, 130, 3); } }
  else if (b.id === 'sell') { D.sell(s, sel.tower); sel = null; sound.play('back'); }
  else if (b.dataset.k) { const tw = D.build(s, sel.pad, b.dataset.k); if (!tw) { sound.play('error', { vol: 0.5 }); toast('Не хватает монет'); return; } sel = null; sound.play('drop'); haptic.impact('light'); fx.burst(tw.x, tw.y, ['#cfe0ff', '#fff'], 14, 110, 4); }
  hud(); bar(true);
});
const EV = {
  kill(f) { const g = D.FOES[f.k].gold; fx.burst(f.x, f.y - 8, ['#cfe0ff', '#fff', '#a668d8'], f.k === 'boss' ? 40 : 9, 150, 4); pops.push({ x: f.x, y: f.y - 18, text: `+${g}`, l: 0.8 }); sound.play('select', { vol: 0.22, rate: 1.3 }); },
  leak(f) { hurt = 1; pops.push({ x: s.map.tree[0], y: s.map.tree[1] - 50, text: `−${D.FOES[f.k].bite || 1}`, l: 1, bad: true }); sound.play('hit', { vol: 0.5 }); haptic.note('error'); },
  pulse(tw, r) { rings.push({ x: tw.x, y: tw.y, r, l: 0.5 }); },
  fire(tw) { if (tw.k === 'cannon' || tw.k === 'santa') sound.play('fire', { vol: 0.13, rate: tw.k === 'cannon' ? 1.6 : 1.1 }); },
  boom(q) { if (q.splash) { rings.push({ x: q.x, y: q.y, r: q.splash, l: 0.35, warm: true }); fx.burst(q.x, q.y, ['#e8483f', '#fff3df'], 10, 140, 4, 0.4); } else fx.burst(q.x, q.y, q.k === 'santa' ? ['#ffd27a', '#c8372d', '#59b98a'] : ['#fff', '#cfe0ff'], q.k === 'santa' ? 12 : 4, 100, 3, 0.35); },
  clear(b) { toast(`Волна отбита, +${b} монет`); sound.play('confirm', { vol: 0.6 }); keep(); if (s.wave === D.WAVES) setTimeout(victory, 500); },
  over() { end(); },
};
const keep = async () => { const a = await saveBest(`defense:${s.map.id}`, s.wave); await saveBest('defense', s.wave); return a; };
async function victory() { const g = s; result({ icon: 'tree', title: 'Ёлка спасена!', sub: `Все ${D.WAVES} волн отбиты. Дальше идут бесконечные волны на рекорд.`, stats: [[g.kills, 'прогнали'], [g.lives, 'осталось сил']], buttons: [{ text: 'Играть дальше', cls: 'btn-primary', onClick: closeResult }, { text: 'Другая карта', onClick: menu }] }); }
async function end() {
  const g = s, passed = g.wave - 1, a = passed ? await saveBest(`defense:${g.map.id}`, passed) : { best: 0 };
  setTimeout(() => { if (s !== g) return; result({ icon: 'imp', title: 'Ёлку растащили', sub: 'Улучшай защитников у поворотов, там враги задерживаются', lose: true, record: a.record, stats: [[g.wave, 'волна'], [g.kills, 'прогнали'], [a.best, 'рекорд']], buttons: [{ text: 'Ещё раз', cls: 'btn-primary', onClick: () => play(g.i) }, { text: 'Другая карта', onClick: menu }] }); }, 700);
}

function update(dt) {
  t += dt; if (!s) return; if (paused || $('#resultModal')) return;
  for (let i = 0; i < (fast ? 2 : 1); i++) if (!s.over) D.update(s, dt, EV);
  fx.update(dt, 200); rings.forEach(r => { r.l -= dt; }); rings = rings.filter(r => r.l > 0); pops.forEach(p => { p.l -= dt; p.y -= 26 * dt; }); pops = pops.filter(p => p.l > 0); hurt = Math.max(0, hurt - dt * 2); hud(); bar();
}
function draw(c) {
  if (!s) return;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); if (ground) c.drawImage(ground, 0, 0); c.restore();
  s.map.pads.forEach(([x, y], i) => { const on = sel?.pad === i, busy = s.towers.some(q => q.pad === i); c.fillStyle = 'rgba(8,12,30,.35)'; c.beginPath(); c.ellipse(x, y + 7, 21, 9, 0, 0, 7); c.fill(); c.fillStyle = '#4a2c1b'; c.beginPath(); c.ellipse(x, y + 4, 19, 10, 0, 0, 7); c.fill(); c.fillStyle = on ? '#f5ab45' : '#a06b41'; c.beginPath(); c.ellipse(x, y, 19, 10, 0, 0, 7); c.fill(); if (!busy) { c.strokeStyle = on ? '#8a5212' : '#7a4b2a'; c.lineWidth = 1.5; for (const r of [6, 12]) { c.beginPath(); c.ellipse(x, y, r, r / 2, 0, 0, 7); c.stroke(); } if (!s.wave) { c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4 + i); c.strokeStyle = '#f5ab45'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 23, 13, 0, 0, 7); c.stroke(); c.globalAlpha = 1; } } });
  if (sel) { const [x, y] = s.map.pads[sel.pad], r = sel.tower ? D.stat(sel.tower).range : 88; c.fillStyle = 'rgba(245,171,69,.12)'; c.strokeStyle = 'rgba(245,171,69,.6)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); }
  for (const r of rings) { c.globalAlpha = r.l * 1.4; c.strokeStyle = r.warm ? '#ffb07a' : '#a9dcff'; c.fillStyle = r.warm ? 'rgba(255,140,80,.2)' : 'rgba(140,205,255,.16)'; c.lineWidth = 2; c.beginPath(); c.arc(r.x, r.y, r.r * (1 - r.l * 0.8), 0, 7); c.fill(); c.stroke(); } c.globalAlpha = 1;
  // всё живое — по глубине
  const [tx, ty] = s.map.tree, items = [{ y: ty + 20, f: () => { c.save(); c.translate(tx + (hurt ? Math.sin(t * 60) * 4 * hurt : 0), ty); sprite(c, IMG.gift, -36, 16, 34); sprite(c, IMG.gift, 38, 18, 30); sprite(c, IMG.tree, 0, -24, 112); c.restore(); } }];
  for (const q of s.towers) items.push({ y: q.y, f: () => { const z = q.k === 'santa' || q.k === 'queen' ? 52 : 50; sprite(c, IMG[D.TOWERS[q.k].pic], q.x, q.y - 17 - q.kick * 3, z * (1 + q.kick * 0.06), 0, q.k === 'cannon' ? q.face < 0 : q.face > 0 && q.k === 'snow'); for (let i = 0; i < q.lvl - 1; i++) { c.fillStyle = '#ffd27a'; c.strokeStyle = '#5a3410'; c.lineWidth = 1; c.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, R = j % 2 ? 2.6 : 5.6; c.lineTo(q.x - (q.lvl - 2) * 6 + i * 12 + Math.cos(a) * R, q.y + 13 + Math.sin(a) * R); } c.closePath(); c.fill(); c.stroke(); } } });
  for (const f of s.foes) items.push({ y: f.y, f: () => { const F = D.FOES[f.k], hop = Math.abs(Math.sin(f.d * 0.16)) * 4; c.fillStyle = 'rgba(8,12,30,.35)'; c.beginPath(); c.ellipse(f.x, f.y + 8, F.size * 0.28, F.size * 0.1, 0, 0, 7); c.fill(); sprite(c, IMG[F.pic], f.x, f.y - F.size * 0.28 - hop, F.size, Math.sin(f.d * 0.16) * 0.08, f.vx > 0); if (f.slow > 0) { c.fillStyle = 'rgba(150,215,255,.4)'; c.beginPath(); c.arc(f.x, f.y - F.size * 0.28 - hop, F.size * 0.4, 0, 7); c.fill(); } if (f.hp < f.max) { const w = F.size * 0.7, y = f.y - F.size * 0.85 - hop; c.fillStyle = '#1a0f12'; c.fillRect(f.x - w / 2 - 1, y - 1, w + 2, 6); c.fillStyle = f.k === 'boss' ? '#f5ab45' : '#e0584a'; c.fillRect(f.x - w / 2, y, w * Math.max(0, f.hp / f.max), 4); } } });
  items.sort((a, b) => a.y - b.y).forEach(i => i.f());
  for (const q of s.shots) { if (q.k === 'santa') sprite(c, IMG.gift, q.x, q.y, 22, t * 9); else { c.fillStyle = q.k === 'cannon' ? '#e0483a' : '#fff'; c.beginPath(); c.arc(q.x, q.y, q.k === 'cannon' ? 6 : 4.5, 0, 7); c.fill(); if (q.k === 'cannon') { c.strokeStyle = '#fff3df'; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, 3, t * 12, t * 12 + 3); c.stroke(); } } }
  fx.draw(c); c.textAlign = 'center'; c.font = "400 15px 'Dela Gothic One', sans-serif"; for (const p of pops) { c.globalAlpha = Math.min(1, p.l * 2); c.fillStyle = p.bad ? '#ff8a78' : '#ffd27a'; c.fillText(p.text, p.x, p.y); } c.globalAlpha = 1;
  if (hurt) { c.fillStyle = `rgba(200,40,30,${hurt * 0.22})`; c.fillRect(S.left, S.top, S.right - S.left, S.bottom - S.top); }
  if (paused) { c.fillStyle = 'rgba(8,6,12,.6)'; c.fillRect(S.left, S.top, S.right - S.left, S.bottom - S.top); c.fillStyle = '#f6ead8'; c.font = "400 26px 'Dela Gothic One', sans-serif"; c.fillText('Пауза', D.W / 2, D.H / 2); }
}
$('#game').addEventListener('pointerdown', e => { if (!s || paused || $('#resultModal')) return; const p = S.pos(e); let k = -1, d = 30; s.map.pads.forEach(([x, y], i) => { const q = Math.hypot(x - p.x, y - 8 - p.y); if (q < d) { d = q; k = i; } }); sel = k < 0 || sel?.pad === k ? null : { pad: k, tower: s.towers.find(q => q.pad === k) }; sound.play('toggle', { vol: 0.5 }); haptic.tap(); bar(true); });
$('#maps').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sound.play('confirm'); play(+b.dataset.i); } });
$('#btnPause').addEventListener('click', () => { paused = !paused; sound.play('toggle'); hud(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && s?.active) { paused = true; hud(); } });
async function back() { if (!s) return toHub(); if (s.wave && !s.over && !(await confirmBox('Выйти? Эта партия закончится.'))) return; sound.play('back'); menu(); }
$('#btnBack').addEventListener('click', back);

initPage({ music: 'music_menu', back });
menu();
S.loop(update, draw);
window.__game = { get s() { return s; }, S, D, play };
