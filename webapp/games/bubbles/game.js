// «Ёлочные шары»: стреляй шарами, три одинаковых рядом лопаются, оторванные падают.
import { $, sound, haptic, initPage, toHub, result, closeResult, saveBest, getBest, pick } from '../../core/core.js';
import { stage, pics, sprite, particles } from '../../core/stage.js';

const COLS = 9, R = 20, RH = R * Math.sqrt(3), W = (COLS + 0.5) * R * 2, H = 590, DEAD = 12, DRAW = (R * 2) / 0.815;
const GUN = { x: W / 2, y: H - 46 }, NEXT = { x: W / 2 - 86, y: H - 34 }, SPEED = 1050, SAVE = 'bubbles_state';
const NAMES = ['orb-red', 'orb-gold', 'orb-blue', 'orb-green', 'orb-violet', 'orb-white'];
const TINT = ['#e8483f', '#f5ab45', '#5b93e8', '#49b27c', '#a668d8', '#f1ead9'];
const S = stage($('#game'), { w: W, h: H }), IMG = pics(NAMES), fx = particles();

let rows = [], shift = 0, slide = 0, level = 1, score = 0, start = 0, misses = 0, cur = 0, next = 0, shot = null, aim = null, falling = [], floats = [], over = false, best = 0, t = 0;
sound.preload(['select', 'drop', 'hit']);

const cx = (r, c) => R + c * 2 * R + ((r + shift) & 1 ? R : 0), cy = r => R + r * RH;
const colorsFor = l => (l < 2 ? 3 : l < 5 ? 4 : l < 10 ? 5 : 6);
const allowed = () => Math.max(4, 7 - Math.floor(level / 5));
const at = (r, c) => (r >= 0 && c >= 0 && c < COLS ? rows[r]?.[c] ?? null : null);
function near(r, c) { const o = (r + shift) & 1 ? 0 : -1; return [[r, c - 1], [r, c + 1], [r - 1, c + o], [r - 1, c + o + 1], [r + 1, c + o], [r + 1, c + o + 1]]; }
const onBoard = () => [...new Set(rows.flat().filter(v => v != null))];
const nextColor = () => { const b = onBoard(); return b.length ? pick(b) : 0; };

function makeRow(above, n) {
  // соседи часто одного цвета, чтобы было что лопать
  const row = [];
  for (let c = 0; c < COLS; c++) { const near2 = [row[c - 1], above?.[c]].filter(v => v != null); row.push(near2.length && Math.random() < 0.5 ? pick(near2) : (Math.random() * n) | 0); }
  return row;
}
function newLevel(l) {
  closeResult();
  level = l; start = score; shift = 0; misses = 0; shot = null; aim = null; falling = []; floats = []; over = false; rows = [];
  const n = colorsFor(l), count = Math.min(9, 4 + Math.ceil(l / 2));
  for (let r = 0; r < count; r++) rows.push(makeRow(rows[r - 1], n));
  slide = -count * RH;
  cur = nextColor(); next = nextColor();
  hud(); save();
}
function save() { try { localStorage.setItem(SAVE, JSON.stringify({ level, score: start })); } catch (e) { /* приватный режим */ } }
function hud() { $('#level').textContent = `Уровень ${level}`; $('#score').textContent = score; }

function shoot(a) {
  if (shot || over || slide < -RH - 1) return;
  shot = { x: GUN.x, y: GUN.y, vx: Math.cos(a) * SPEED, vy: Math.sin(a) * SPEED, c: cur };
  cur = next; next = nextColor();
  sound.play('drop', { vol: 0.4, rate: 1.3 }); haptic.impact('light');
}
function hits(x, y) {
  if (y <= R) return true;
  for (let r = 0; r < rows.length; r++) { if (Math.abs(cy(r) - y) > R * 2) continue; for (let c = 0; c < COLS; c++) if (rows[r][c] != null && (cx(r, c) - x) ** 2 + (cy(r) - y) ** 2 < (R * 1.76) ** 2) return true; }
  return false;
}
function slot(x, y) {
  let bestD = 1e9, res = null;
  const r0 = Math.max(0, Math.round((y - R) / RH) - 1);
  for (let r = r0; r <= r0 + 2; r++) for (let c = 0; c < COLS; c++) {
    if (at(r, c) != null) continue;
    if (r > 0 && !near(r, c).some(([a, b]) => at(a, b) != null)) continue;
    const d = (cx(r, c) - x) ** 2 + (cy(r) - y) ** 2;
    if (d < bestD) { bestD = d; res = [r, c]; }
  }
  return res;
}
function group(r, c, same) {
  const seen = new Set([r * COLS + c]), q = [[r, c]], color = at(r, c);
  while (q.length) { const [a, b] = q.pop(); for (const [x, y] of near(a, b)) { const v = at(x, y), k = x * COLS + y; if (v == null || seen.has(k) || (same && v !== color)) continue; seen.add(k); q.push([x, y]); } }
  return [...seen].map(k => [(k / COLS) | 0, k % COLS]);
}
function land() {
  const s = slot(shot.x, shot.y), color = shot.c;
  shot = null;
  if (!s) return;
  const [r, c] = s;
  while (rows.length <= r) rows.push(Array(COLS).fill(null));
  rows[r][c] = color;
  const g = group(r, c, true);
  if (g.length >= 3) {
    g.forEach(([a, b]) => { fx.burst(cx(a, b), cy(a), [TINT[color], '#fff'], 9, 190, 4); rows[a][b] = null; });
    // всё, что больше не держится за потолок, падает
    const held = new Set();
    for (let k = 0; k < COLS; k++) if (at(0, k) != null && !held.has(k)) group(0, k, false).forEach(([a, b]) => held.add(a * COLS + b));
    let drop = 0;
    rows.forEach((row, a) => row.forEach((v, b) => { if (v != null && !held.has(a * COLS + b)) { falling.push({ x: cx(a, b), y: cy(a), vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 80, c: v }); row[b] = null; drop++; } }));
    const gain = g.length * 10 + drop * 20;
    score += gain; floats.push({ x: cx(r, c), y: cy(r), text: `+${gain}`, life: 0.9 });
    sound.play('select', { vol: 0.6, rate: 1 + Math.min(g.length + drop, 14) * 0.04 });
    haptic.impact(drop > 2 ? 'medium' : 'light');
  } else {
    sound.play('click', { vol: 0.5, rate: 0.8 });
    if (++misses >= allowed()) { misses = 0; shift ^= 1; rows.unshift(makeRow(rows[0], colorsFor(level))); slide = -RH; sound.play('hit', { vol: 0.35 }); haptic.impact('medium'); }
  }
  while (rows.length && rows.at(-1).every(v => v == null)) rows.pop();
  hud();
  if (!rows.length) return win();
  if (rows.length > DEAD) return lose();
  const b = onBoard();
  if (!b.includes(cur)) cur = pick(b);
  if (!b.includes(next)) next = pick(b);
}
async function win() {
  over = true;
  const { record, best: b } = await saveBest('bubbles', level); best = b;
  const done = level; start = score; level++; save();
  setTimeout(() => result({ icon: 'orb-gold', title: `Уровень ${done} пройден!`, sub: 'Все шары сняты. Дальше их больше.', record, stats: [[score, 'очки'], [best, 'лучший уровень']],
    buttons: [{ text: 'Дальше', cls: 'btn-primary', onClick: () => newLevel(done + 1) }, { text: 'Все игры', onClick: toHub }] }), 650);
}
function lose() {
  over = true;
  rows.forEach((row, r) => row.forEach((v, c) => { if (v != null) falling.push({ x: cx(r, c), y: cy(r), vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 160, c: v }); }));
  rows = [];
  setTimeout(() => result({ icon: 'orb-violet', title: 'Шары дошли до низа', sub: 'Каждый промах приближает новый ряд сверху', lose: true, stats: [[level, 'уровень'], [best, 'лучший']],
    buttons: [{ text: 'Ещё раз', cls: 'btn-primary', onClick: () => { score = start; newLevel(level); } }, { text: 'С первого уровня', onClick: () => { score = 0; newLevel(1); } }, { text: 'Все игры', onClick: toHub }] }), 900);
}

function update(dt) {
  t += dt;
  if (slide < 0) slide = Math.min(0, slide + dt * Math.max(140, -slide * 7));
  if (shot) {
    for (let i = 0; i < 6 && shot; i++) {
      shot.x += (shot.vx * dt) / 6; shot.y += (shot.vy * dt) / 6;
      if (shot.x < R) { shot.x = 2 * R - shot.x; shot.vx *= -1; } else if (shot.x > W - R) { shot.x = 2 * (W - R) - shot.x; shot.vx *= -1; }
      if (hits(shot.x, shot.y)) { land(); break; }
    }
  }
  falling.forEach(f => { f.vy += 1300 * dt; f.x += f.vx * dt; f.y += f.vy * dt; });
  falling = falling.filter(f => f.y < S.bottom + 40);
  floats.forEach(f => { f.life -= dt; f.y -= 42 * dt; }); floats = floats.filter(f => f.life > 0);
  fx.update(dt);
}
function drawAim(c) {
  if (aim == null || shot || over) return;
  let x = GUN.x, y = GUN.y, vx = Math.cos(aim), vy = Math.sin(aim), dist = 0, bounces = 0;
  c.fillStyle = TINT[cur];
  while (dist < 900 && bounces < 3) {
    x += vx * 4; y += vy * 4; dist += 4;
    if (x < R || x > W - R) { vx *= -1; bounces++; x = Math.max(R, Math.min(W - R, x)); }
    if (hits(x, y)) break;
    if (dist > 30 && dist % 20 === 0) { c.globalAlpha = Math.max(0.15, 0.9 - dist / 900); c.beginPath(); c.arc(x, y, 2.8, 0, 7); c.fill(); }
  }
  c.globalAlpha = 0.35; const s = slot(x, y); if (s) sprite(c, IMG[NAMES[cur]], cx(...s), cy(s[0]), DRAW); c.globalAlpha = 1;
}
function draw(c) {
  const g = c.createLinearGradient(0, S.top, 0, S.bottom);
  g.addColorStop(0, '#2a1518'); g.addColorStop(1, '#130c10'); c.fillStyle = g; c.fillRect(S.left, S.top, S.right - S.left, S.bottom - S.top);
  c.fillStyle = 'rgba(255,214,160,.03)'; for (let x = 0; x < W; x += 48) c.fillRect(x, S.top, 24, S.bottom - S.top);
  const lamp = c.createRadialGradient(W / 2, H, 20, W / 2, H, 260); lamp.addColorStop(0, 'rgba(245,171,69,.2)'); lamp.addColorStop(1, 'rgba(245,171,69,0)'); c.fillStyle = lamp; c.fillRect(S.left, S.top, S.right - S.left, S.bottom - S.top);
  const dy = cy(DEAD) - R + 2, hot = rows.length >= DEAD - 1;
  c.strokeStyle = hot ? `rgba(255,110,90,${0.6 + 0.35 * Math.sin(t * 8)})` : 'rgba(255,214,160,.2)'; c.lineWidth = 2; c.setLineDash([7, 8]); c.beginPath(); c.moveTo(0, dy); c.lineTo(W, dy); c.stroke(); c.setLineDash([]);
  c.save(); c.translate(0, slide);
  rows.forEach((row, r) => row.forEach((v, k) => { if (v != null) sprite(c, IMG[NAMES[v]], cx(r, k), cy(r), DRAW); }));
  c.restore();
  drawAim(c);
  if (shot) sprite(c, IMG[NAMES[shot.c]], shot.x, shot.y, DRAW, t * 6);
  falling.forEach(f => sprite(c, IMG[NAMES[f.c]], f.x, f.y, DRAW, f.x * 0.02));
  fx.draw(c);
  // пушка: подставка, текущий и следующий шар, оставшиеся промахи
  c.fillStyle = '#35231f'; c.beginPath(); c.ellipse(GUN.x, GUN.y + 24, 40, 12, 0, 0, 7); c.fill(); c.fillStyle = '#4a2f28'; c.beginPath(); c.ellipse(GUN.x, GUN.y + 20, 34, 9, 0, 0, 7); c.fill();
  sprite(c, IMG[NAMES[cur]], GUN.x, GUN.y, DRAW * 1.08); sprite(c, IMG[NAMES[next]], NEXT.x, NEXT.y, DRAW * 0.72);
  c.fillStyle = '#ab998c'; c.font = "600 13px 'Golos Text', sans-serif"; c.textAlign = 'center'; c.fillText('поменять', NEXT.x, NEXT.y + 30);
  const n = allowed(), mx = W - 76;
  for (let i = 0; i < n; i++) { c.fillStyle = i < n - misses ? '#f5ab45' : '#3b2a27'; c.beginPath(); c.arc(mx + (i - (n - 1) / 2) * 14, NEXT.y, 4.5, 0, 7); c.fill(); }
  c.fillStyle = '#ab998c'; c.fillText('до нового ряда', mx, NEXT.y + 30);
  c.font = "400 20px 'Dela Gothic One', sans-serif"; c.fillStyle = '#ffe3b0'; floats.forEach(f => { c.globalAlpha = Math.min(1, f.life * 2); c.fillText(f.text, Math.max(34, Math.min(W - 34, f.x)), f.y); }); c.globalAlpha = 1;
}

const cv = $('#game');
const angle = e => { const p = S.pos(e); let a = Math.atan2(p.y - GUN.y, p.x - GUN.x); if (p.y > GUN.y - 8) return null; return Math.max(-Math.PI + 0.14, Math.min(-0.14, a)); };
cv.addEventListener('pointerdown', e => {
  if ($('#resultModal')) return;
  const p = S.pos(e);
  if (Math.hypot(p.x - NEXT.x, p.y - NEXT.y) < 38) { [cur, next] = [next, cur]; sound.play('toggle'); haptic.tap(); return; }
  try { cv.setPointerCapture(e.pointerId); } catch (x) { /* палец уже убран */ }
  aim = angle(e);
});
cv.addEventListener('pointermove', e => { if (aim != null || e.buttons) aim = angle(e); });
cv.addEventListener('pointerup', () => { if (aim != null) shoot(aim); aim = null; });
cv.addEventListener('pointercancel', () => { aim = null; });
$('#btnBack').addEventListener('click', toHub);

initPage({ music: 'music_menu' });
best = (await getBest('bubbles')) || 0;
let s0 = null; try { s0 = JSON.parse(localStorage.getItem(SAVE)); } catch (e) { /* нет сохранения */ }
score = s0?.score || 0;
newLevel(s0?.level || 1);
S.loop(update, draw);
window.__game = { get state() { return { rows, level, score, cur, next, misses, over, shot, falling: falling.length }; }, S, shoot, cx, cy, COLS };
