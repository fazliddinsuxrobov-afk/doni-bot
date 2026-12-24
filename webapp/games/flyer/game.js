// «Летучий снеговик»: снеговик с пропеллером на шапке летит между ледяными столбами.
import { $, sound, haptic, initPage, toHub, result, closeResult, saveBest, getBest } from '../../core/core.js';

const cv = $('#game'), ctx = cv.getContext('2d');
const WORLD_H = 640;
const G = 1550, FLAP = -470, MAX_FALL = 720, R = 19;
const PILLAR_W = 74;

let W = 400, scale = 1, dpr = 1;
let state = 'ready'; // ready | play | dead
let me, pillars, score, best = 0, speed, gap, dist, nextAt, t = 0, shake = 0, flash = 0;
let flakes = [], puffs = [], stars = [], houses = [];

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
  houses = [];
  let x = 0;
  while (x < W + 200) {
    const w = 44 + Math.random() * 30, h = 34 + Math.random() * 26;
    houses.push({ x, w, h, lit: Array.from({ length: 4 }, () => Math.random() < 0.7), tree: Math.random() < 0.35 });
    x += w + 30 + Math.random() * 70;
  }
}

function reset() {
  me = { x: W * 0.3, y: WORLD_H * 0.42, vy: 0, rot: 0, prop: 0 };
  pillars = [];
  puffs = [];
  score = 0; speed = 170; gap = 196; dist = 0; nextAt = W * 0.55 + 220;
  $('#score').textContent = '0';
  $('#ready').classList.remove('hide');
  state = 'ready';
}

function flap() {
  if (state === 'dead') return;
  if (state === 'ready') { state = 'play'; $('#ready').classList.add('hide'); }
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
      icon: score >= 10 ? '🏆' : '☃️', title: record ? 'Новый рекорд!' : 'Бум! Сосулька', lose: !record, record,
      sub: score === 0 ? 'Тапай чаще, чтобы держаться в воздухе' : `Пролетел столбов: ${score}`,
      stats: [[score, 'счёт'], [best, 'рекорд']],
      buttons: [{ text: 'Ещё раз', cls: 'btn-primary snowcap', onClick: () => { closeResult(); reset(); } }, { text: 'Все игры', onClick: toHub }],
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
  houses.forEach(h => { h.x -= dx * 0.35; });
  if (houses[0] && houses[0].x + houses[0].w < -20) { const last = houses[houses.length - 1]; const h = houses.shift(); h.x = last.x + last.w + 30 + Math.random() * 70; houses.push(h); }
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
  g.addColorStop(0, '#060d26'); g.addColorStop(0.55, '#16306b'); g.addColorStop(1, '#3a6bb0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WORLD_H);
  // сияние
  ctx.save();
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 3; i++) {
    const ag = ctx.createLinearGradient(0, 60, 0, 260);
    ag.addColorStop(0, 'rgba(60,255,170,0)'); ag.addColorStop(0.5, i === 1 ? '#7cf2ff' : '#3dffb0'); ag.addColorStop(1, 'rgba(60,255,170,0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.moveTo(0, 120 + i * 30);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, 110 + i * 34 + Math.sin(x * 0.012 + t * 0.4 + i) * 30);
    for (let x = W; x >= 0; x -= 20) ctx.lineTo(x, 180 + i * 34 + Math.sin(x * 0.01 + t * 0.3 + i * 2) * 26);
    ctx.fill();
  }
  ctx.restore();
  stars.forEach(s => { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + s.p); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); });
  ctx.globalAlpha = 1;
  // луна
  const mx = W * 0.8, my = 90;
  const mg = ctx.createRadialGradient(mx, my, 10, mx, my, 90);
  mg.addColorStop(0, 'rgba(255,250,220,.5)'); mg.addColorStop(1, 'rgba(255,250,220,0)');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 90, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(mx, my, 30, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(200,190,150,.35)'; ctx.beginPath(); ctx.arc(mx - 9, my - 6, 6, 0, 7); ctx.arc(mx + 8, my + 9, 4, 0, 7); ctx.fill();
}

function drawHills(base, amp, color, offset, k) {
  const o = dist * offset;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, WORLD_H);
  for (let x = 0; x <= W + 8; x += 8) {
    const wx = x + o;
    ctx.lineTo(x, base + Math.sin(wx * 0.006 * k) * amp + Math.sin(wx * 0.017 * k + 1.3) * amp * 0.45);
  }
  ctx.lineTo(W, WORLD_H);
  ctx.fill();
}

function drawHouses() {
  const base = WORLD_H - 60;
  houses.forEach(h => {
    const x = h.x, y = base - h.h;
    ctx.fillStyle = '#2a3c6e'; ctx.fillRect(x, y, h.w, h.h);
    ctx.fillStyle = '#1b2a52'; ctx.beginPath(); ctx.moveTo(x - 6, y + 2); ctx.lineTo(x + h.w / 2, y - h.w * 0.45); ctx.lineTo(x + h.w + 6, y + 2); ctx.fill();
    ctx.fillStyle = '#f2f8ff'; ctx.beginPath(); ctx.moveTo(x - 7, y + 3); ctx.lineTo(x + h.w / 2, y - h.w * 0.45 - 4); ctx.lineTo(x + h.w + 7, y + 3); ctx.lineTo(x + h.w + 2, y + 7); ctx.lineTo(x + h.w / 2, y - h.w * 0.45 + 4); ctx.lineTo(x - 2, y + 7); ctx.fill();
    const ww = 9, wh = 10;
    [[0.25, 0.35], [0.62, 0.35]].forEach(([fx, fy], i) => {
      ctx.fillStyle = h.lit[i] ? `rgba(255,${200 + 30 * Math.sin(t * 2 + i + x)},110,1)` : '#18264a';
      ctx.fillRect(x + h.w * fx, y + h.h * fy, ww, wh);
    });
    if (h.tree) {
      const tx = x + h.w + 14;
      ctx.fillStyle = '#145c3c';
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(tx - 13 + k * 3, base - k * 12); ctx.lineTo(tx, base - 22 - k * 12); ctx.lineTo(tx + 13 - k * 3, base - k * 12); ctx.fill(); }
      ['#ff3b5c', '#ffd166', '#4cc9f0'].forEach((c, k) => { ctx.fillStyle = (Math.floor(t * 3) + k) % 3 === 0 ? c : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(tx - 5 + k * 5, base - 8 - k * 9, 2, 0, 7); ctx.fill(); });
    }
  });
}

function drawPillar(p) {
  const x = p.x, w = PILLAR_W;
  const ice = ctx.createLinearGradient(x, 0, x + w, 0);
  ice.addColorStop(0, '#7fc8f8'); ice.addColorStop(0.35, '#d9f2ff'); ice.addColorStop(0.6, '#a6dcff'); ice.addColorStop(1, '#5aa9e6');
  // верх: ледяная глыба с сосульками
  ctx.fillStyle = ice;
  ctx.fillRect(x, -10, w, p.top - 14 + 10);
  ctx.beginPath();
  const teeth = 5;
  ctx.moveTo(x, p.top - 14);
  for (let i = 0; i < teeth; i++) {
    const tx = x + (i / teeth) * w, len = 10 + ((p.seed * (i + 3)) % 14);
    ctx.lineTo(tx + w / teeth / 2, p.top - 14 + len);
    ctx.lineTo(tx + w / teeth, p.top - 14);
  }
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + 10, -10, 6, p.top - 20);
  ctx.strokeStyle = 'rgba(30,80,140,.35)'; ctx.lineWidth = 2; ctx.strokeRect(x, -10, w, p.top - 4);
  // низ: ледяной столб со снежной шапкой
  ctx.fillStyle = ice;
  ctx.fillRect(x, p.bot, w, WORLD_H - p.bot);
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + 10, p.bot + 14, 6, WORLD_H - p.bot);
  ctx.strokeRect(x, p.bot, w, WORLD_H - p.bot + 10);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x - 6, p.bot + 12);
  ctx.quadraticCurveTo(x - 8, p.bot - 6, x + 14, p.bot - 8);
  ctx.quadraticCurveTo(x + w / 2, p.bot - 18, x + w - 14, p.bot - 8);
  ctx.quadraticCurveTo(x + w + 8, p.bot - 6, x + w + 6, p.bot + 12);
  ctx.quadraticCurveTo(x + w * 0.7, p.bot + 20, x + w * 0.5, p.bot + 12);
  ctx.quadraticCurveTo(x + w * 0.3, p.bot + 22, x - 6, p.bot + 12);
  ctx.fill();
  // гирлянда на столбе
  for (let i = 0; i < 4; i++) {
    const gy = p.bot + 34 + i * 40;
    if (gy > WORLD_H - 60) break;
    const on = (Math.floor(t * 4) + i) % 2 === 0;
    ctx.fillStyle = on ? ['#ff3b5c', '#ffd166', '#3ef07f', '#4cc9f0'][i % 4] : 'rgba(255,255,255,.3)';
    ctx.beginPath(); ctx.arc(x + w / 2, gy, 4, 0, 7); ctx.fill();
  }
}

function drawSnowman() {
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(me.rot);
  // шарф развевается
  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.moveTo(-4, -2);
  ctx.quadraticCurveTo(-22, -4 + Math.sin(t * 14) * 5, -32, 2 + Math.sin(t * 14 + 1) * 6);
  ctx.lineTo(-30, 9 + Math.sin(t * 14 + 1) * 6);
  ctx.quadraticCurveTo(-20, 6, -4, 6);
  ctx.fill();
  // тело
  ctx.fillStyle = '#f4faff';
  ctx.beginPath(); ctx.arc(0, 12, 16, 0, 7); ctx.fill();
  ctx.fillStyle = '#cfe4f6';
  ctx.beginPath(); ctx.arc(2, 15, 13, 0.2, 2.2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, -8, 12, 0, 7); ctx.fill();
  // шарф на шее
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.ellipse(0, 2, 12, 4, 0, 0, 7); ctx.fill();
  // глаза, нос, пуговицы
  ctx.fillStyle = '#1c2233';
  ctx.beginPath(); ctx.arc(3, -10, 1.8, 0, 7); ctx.arc(8, -10, 1.8, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(1, 9, 1.8, 0, 7); ctx.arc(1, 16, 1.8, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff8a3d';
  ctx.beginPath(); ctx.moveTo(8, -7); ctx.lineTo(20, -5); ctx.lineTo(8, -3); ctx.fill();
  ctx.strokeStyle = '#1c2233'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(5, -6, 4, 0.3, 1.6); ctx.stroke();
  // руки-веточки
  ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 2.4;
  const wave = state === 'play' && me.vy < 0 ? -0.6 : 0.2;
  ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(-24, 2 + wave * 10); ctx.moveTo(12, 8); ctx.lineTo(24, 0 + wave * 10); ctx.stroke();
  // шапка с пропеллером
  ctx.fillStyle = '#2a2f45';
  ctx.fillRect(-10, -22, 20, 4);
  ctx.fillRect(-7, -32, 14, 11);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(-7, -25, 14, 3);
  ctx.fillStyle = '#9aa7c2'; ctx.fillRect(-1, -38, 2, 6);
  const spin = Math.cos(me.prop);
  ctx.fillStyle = '#ff3b5c';
  ctx.beginPath(); ctx.ellipse(0, -38, Math.abs(spin) * 15 + 2, 3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath(); ctx.ellipse(0, -38, Math.abs(Math.sin(me.prop)) * 15 + 2, 2.4, 0, 0, 7); ctx.fill();
  ctx.restore();
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const sx = shake > 0 ? (Math.random() - 0.5) * 14 * shake : 0;
  const sy = shake > 0 ? (Math.random() - 0.5) * 14 * shake : 0;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, sx * dpr, sy * dpr);
  drawSky();
  drawHills(462, 26, '#c9dcf2', 0.1, 1);
  drawHouses();
  drawHills(520, 16, '#e4effa', 0.25, 1.6);
  pillars.forEach(drawPillar);
  // земля
  const gy = WORLD_H - 60;
  ctx.fillStyle = '#f4f9ff'; ctx.fillRect(0, gy, W, 60);
  ctx.fillStyle = '#d4e6f7';
  const off = -(dist % 40);
  for (let x = off; x < W; x += 40) { ctx.beginPath(); ctx.ellipse(x + 20, gy + 18, 16, 4, 0, 0, 7); ctx.fill(); }
  puffs.forEach(p => { ctx.globalAlpha = p.life * 1.6; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); });
  ctx.globalAlpha = 1;
  drawSnowman();
  ctx.fillStyle = '#fff';
  flakes.forEach(f => { ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); });
  ctx.globalAlpha = 1;
  if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * 0.6})`; ctx.fillRect(0, 0, W, WORLD_H); }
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

initPage({ music: 'music_menu' });
resize();
reset();
best = (await getBest('flyer')) || 0;
$('#best').textContent = best;
requestAnimationFrame(loop);
