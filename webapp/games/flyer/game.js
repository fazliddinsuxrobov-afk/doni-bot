// «Летучий снеговик»: снеговик с пропеллером на шапке летит между ледяными столбами.
import { $, sound, haptic, art, initPage, toHub, result, closeResult, saveBest, getBest } from '../../core/core.js';

const cv = $('#game'), ctx = cv.getContext('2d');
const WORLD_H = 640;
const G = 1550, FLAP = -470, MAX_FALL = 720, R = 19;
const PILLAR_W = 74, VILLAGE = 1500, NEAR = 0.25;
const nearY = wx => 522 + Math.sin(wx * 0.0096) * 14 + Math.sin(wx * 0.027 + 1.3) * 6;

let W = 400, scale = 1, dpr = 1;
let state = 'ready'; // ready | play | dead
let me, pillars, score, best = 0, speed, gap, dist, nextAt, t = 0, shake = 0, flash = 0;
let flakes = [], puffs = [], stars = [], village = [];
const pic = n => { const i = new Image(); i.src = art(n); return i; };
const IMG = { fly: [0, 1, 2, 3].map(i => pic(`fly${i}`)), top: pic('ice-top'), bottom: pic('ice-bottom'), hut: pic('hut'), tree: pic('tree') };
const drawPic = (i, ...a) => { if (i.complete && i.naturalWidth) ctx.drawImage(i, ...a); };

sound.preload(['select', 'hit', 'drop']);

function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = innerWidth * dpr;
  cv.height = innerHeight * dpr;
  scale = innerHeight / WORLD_H;
  W = innerWidth / scale;
  buildScenery();
}

function buildScenery() {
  stars = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * WORLD_H * 0.55, r: Math.random() * 1.4 + 0.3, p: Math.random() * 6 }));
  flakes = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * WORLD_H, r: Math.random() * 2.2 + 0.8, v: 20 + Math.random() * 40, s: Math.random() * 6 }));
  // деревня за холмом: домики и ёлки, повторяется по кругу
  village = [];
  for (let x = 0; x < VILLAGE; x += 62 + Math.random() * 60) { const hut = Math.random() < 0.45; village.push({ x, hut, s: hut ? 74 + Math.random() * 20 : 54 + Math.random() * 40 }); }
}

function reset() {
  me = { x: W * 0.3, y: WORLD_H * 0.42, vy: 0, rot: 0, prop: 0 };
  pillars = [];
  puffs = [];
  score = 0; speed = 170; gap = 196; dist = 0; nextAt = W * 0.55 + 220;
  $('#score').textContent = '0';
  $('#ready').classList.remove('hide');
  $('#score').hidden = true;
  state = 'ready';
}

function flap() {
  if (state === 'dead') return;
  if (state === 'ready') { state = 'play'; $('#ready').classList.add('hide'); $('#score').hidden = false; }
  me.vy = FLAP;
  sound.play('click', { vol: 0.35, rate: 1.5, vary: 0.12 });
  haptic.tap();
  for (let i = 0; i < 5; i++) puffs.push({ x: me.x - 6, y: me.y + 14, vx: -60 - Math.random() * 60, vy: 40 + Math.random() * 60, life: 0.5, r: 3 + Math.random() * 3 });
}

function addPillar() {
  const margin = 70;
  const center = margin + gap / 2 + Math.random() * (WORLD_H - 90 - margin * 2 - gap);
  pillars.push({ x: W + 40, top: center - gap / 2, bot: center + gap / 2, passed: false, seed: Math.random() * 100 });
}

function hitRect(cx, cy, r, x, y, w, h) {
  const nx = Math.max(x, Math.min(cx, x + w)), ny = Math.max(y, Math.min(cy, y + h));
  return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
}

async function die() {
  if (state === 'dead') return;
  state = 'dead';
  shake = 0.35; flash = 1;
  sound.play('hit', { vol: 0.7 });
  haptic.impact('heavy');
  const { record, best: b } = await saveBest('flyer', score);
  best = b;
  $('#best').textContent = best;
  setTimeout(() => {
    result({
      icon: score >= 10 ? 'star' : 'snowman', title: record ? 'Дальше, чем раньше!' : score ? 'Приземлились' : 'Не взлетели', lose: !record, record,
      sub: score === 0 ? 'Тапай ровно, примерно два раза в секунду' : 'Снеговик цел, можно лететь снова',
      stats: [[score, 'пролетел'], [best, 'рекорд']],
      buttons: [{ text: 'Ещё раз', cls: 'btn-primary', onClick: () => { closeResult(); reset(); } }, { text: 'Все игры', onClick: toHub }],
    });
  }, 700);
}

function update(dt) {
  t += dt;
  me.prop += dt * (state === 'play' ? 30 : 14);
  flakes.forEach(f => { f.y += f.v * dt; f.x += Math.sin(t + f.s) * 12 * dt - (state === 'play' ? speed * 0.15 * dt : 0); if (f.y > WORLD_H) { f.y = -5; f.x = Math.random() * W; } if (f.x < -5) f.x = W + 5; });
  puffs.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
  puffs = puffs.filter(p => p.life > 0);
  shake = Math.max(0, shake - dt);
  flash = Math.max(0, flash - dt * 3);

  if (state === 'ready') { me.y = WORLD_H * 0.42 + Math.sin(t * 3) * 10; me.rot = Math.sin(t * 3) * 0.08; return; }

  me.vy = Math.min(MAX_FALL, me.vy + G * dt);
  me.y += me.vy * dt;
  me.rot += ((me.vy < 0 ? -0.35 : Math.min(1.2, me.vy / 520)) - me.rot) * Math.min(1, dt * 10);
  const ground = WORLD_H - 60;
  if (me.y + R > ground) { me.y = ground - R; if (state === 'play') die(); me.vy = 0; }
  if (me.y < 40) { me.y = 40; me.vy = Math.max(me.vy, 0); }
  if (state !== 'play') return;

  const dx = speed * dt;
  dist += dx;
  pillars.forEach(p => { p.x -= dx; });
  pillars = pillars.filter(p => p.x > -PILLAR_W - 20);
  if (dist >= nextAt - W) { addPillar(); nextAt += 250 + Math.random() * 40; }
  for (const p of pillars) {
    if (!p.passed && p.x + PILLAR_W < me.x - R) {
      p.passed = true;
      score++;
      $('#score').textContent = score;
      sound.play('select', { vol: 0.5, rate: 1.2 + Math.min(score, 30) * 0.01 });
      speed = Math.min(255, 170 + score * 3);
      gap = Math.max(150, 196 - score * 1.6);
    }
    const inset = 8;
    if (hitRect(me.x, me.y, R - 3, p.x + inset, -100, PILLAR_W - inset * 2, p.top + 100 - 4) ||
        hitRect(me.x, me.y, R - 3, p.x + inset, p.bot + 4, PILLAR_W - inset * 2, WORLD_H)) die();
  }
}

// ---------- рисование ----------
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  g.addColorStop(0, '#060814'); g.addColorStop(0.55, '#121935'); g.addColorStop(1, '#333d68');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WORLD_H);
  ctx.fillStyle = '#fff';
  stars.forEach(s => { ctx.globalAlpha = 0.45 + 0.45 * Math.sin(t * 1.6 + s.p); ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); });
  ctx.globalAlpha = 1;
  const mx = W * 0.76, my = 128;
  const mg = ctx.createRadialGradient(mx, my, 20, mx, my, 120);
  mg.addColorStop(0, 'rgba(251,233,198,.3)'); mg.addColorStop(1, 'rgba(251,233,198,0)');
  ctx.fillStyle = mg; ctx.fillRect(mx - 120, my - 120, 240, 240);
  ctx.fillStyle = '#fbe9c6'; ctx.beginPath(); ctx.arc(mx, my, 26, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(190,165,120,.35)'; ctx.beginPath(); ctx.arc(mx - 8, my - 5, 5, 0, 7); ctx.arc(mx + 7, my + 8, 3.5, 0, 7); ctx.fill();
}
function hill(yAt, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, WORLD_H);
  for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, yAt(x));
  ctx.lineTo(W + 8, WORLD_H); ctx.fill();
}
function drawVillage() {
  const o = dist * NEAR;
  for (const v of village) {
    const x = ((((v.x - o) % VILLAGE) + VILLAGE) % VILLAGE) - 110;
    if (x > W + 10) continue;
    const y = nearY(x + v.s / 2 + o) + 9;
    if (v.hut) { const g = ctx.createRadialGradient(x + v.s / 2, y - 22, 4, x + v.s / 2, y - 22, v.s); g.addColorStop(0, 'rgba(255,170,80,.36)'); g.addColorStop(1, 'rgba(255,170,80,0)'); ctx.fillStyle = g; ctx.fillRect(x - v.s, y - 22 - v.s, v.s * 3, v.s * 2); }
    drawPic(v.hut ? IMG.hut : IMG.tree, x, y - v.s * 0.93, v.s, v.s);
  }
}
// картинка столба 200x1000, тело 160 px = PILLAR_W, открытый конец на 100 px от края
const K = PILLAR_W / 160;
function drawPillar(p) {
  drawPic(IMG.top, p.x - 20 * K, p.top - 900 * K, 200 * K, 1000 * K);
  drawPic(IMG.bottom, p.x - 20 * K, p.bot - 100 * K + 10, 200 * K, 1000 * K);
}
function drawSnowman() {
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(me.rot * 0.8);
  drawPic(IMG.fly[state === 'dead' ? 0 : (me.prop | 0) % 4], -45, -49, 90, 90);
  ctx.restore();
}
function draw() {
  const sx = shake > 0 ? (Math.random() - 0.5) * 14 * shake : 0, sy = shake > 0 ? (Math.random() - 0.5) * 14 * shake : 0;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, sx * dpr, sy * dpr);
  ctx.imageSmoothingQuality = 'high';
  drawSky();
  hill(x => { const w = x + dist * 0.1; return 470 + Math.sin(w * 0.006) * 26 + Math.sin(w * 0.017 + 1.3) * 12; }, '#1d2546');
  drawVillage();
  hill(x => nearY(x + dist * NEAR), '#4a5784');
  pillars.forEach(drawPillar);
  const gy = WORLD_H - 60, g = ctx.createLinearGradient(0, gy - 8, 0, WORLD_H);
  g.addColorStop(0, '#a9b9dc'); g.addColorStop(0.25, '#8495c0'); g.addColorStop(1, '#4d5b8a');
  hill(x => gy + Math.sin((x + dist) * 0.03) * 3 + Math.sin((x + dist) * 0.071) * 2, g);
  ctx.fillStyle = '#eaf1ff';
  puffs.forEach(p => { ctx.globalAlpha = Math.min(0.8, p.life * 1.6); ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); });
  ctx.globalAlpha = 1;
  drawSnowman();
  ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.75;
  flakes.forEach(f => { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); });
  ctx.globalAlpha = 1;
  if (flash > 0) { ctx.fillStyle = `rgba(255,240,220,${flash * 0.45})`; ctx.fillRect(0, 0, W, WORLD_H); }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

cv.addEventListener('pointerdown', e => { e.preventDefault(); if (!$('#resultModal')) flap(); });
addEventListener('keydown', e => { if ((e.code === 'Space' || e.code === 'ArrowUp') && !$('#resultModal')) { e.preventDefault(); flap(); } });
addEventListener('resize', () => { resize(); if (state !== 'play') reset(); });
$('#btnBack').addEventListener('click', toHub);

initPage({ music: 'music_menu', theme: '#060814' });
resize();
reset();
best = (await getBest('flyer')) || 0;
$('#best').textContent = best;
requestAnimationFrame(loop);
