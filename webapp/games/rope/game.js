// «Подарок на нитке»: разрежь нитки в нужный момент, чтобы подарок попал в мешок.
import { $, sound, haptic, initPage, toHub, result, closeResult, saveBest, store, art } from '../../core/core.js';
import { stage, pics, sprite, particles } from '../../core/stage.js';
import { W, H, DT, create, step, swipe, snip, pop, iceAt, sackAt } from './sim.js';
import { LEVELS } from './levels.js';

// главы по 20 уровней: название, что нового, цвета комнаты (стена, полоски, свет, пол, край пола)
const CH = [
  ['Мастерская', 'Разрежь нитку, чтобы подарок упал в мешок. Звёзды собирай по пути.', '#2c1a1a', '255,214,160', '245,171,69', '#4a2f24', '#6a4431'],
  ['Барабаны', 'Подарок отскакивает от барабана.', '#16291f', '190,240,205', '120,210,150', '#26412f', '#3a6147'],
  ['Пузыри', 'Пузырь поднимает подарок вверх. Нажми на него, чтобы лопнул.', '#152338', '180,215,255', '110,170,240', '#24395a', '#365480'],
  ['Всё в движении', 'Сосульки и мешок теперь ездят.', '#291a33', '230,190,255', '190,130,235', '#40294f', '#5f3f74'],
  ['Новогодняя ночь', 'Всё сразу. Самые трудные уровни.', '#101424', '255,214,160', '245,171,69', '#2b2338', '#453a58'],
], PART = 20, AHEAD = 3; // открыты пройденные и ещё три следующих
const TIP = { 0: 'Проведи по нитке', 20: 'Барабан подбросит подарок', 40: 'Нажми на пузырь, чтобы лопнул', 60: 'Сосульки теперь ездят', 61: 'Мешок теперь ездит' };
const KEY = 'rope_stars', S = stage($('#game'), { w: W, h: H }), IMG = pics(['gift', 'sack', 'star', 'fan']), fx = particles();
let done = [], n = -1, s = null, acc = 0, t = 0, trail = [], finger = null, tap = null, shake = 0, squash = 0, ending = false;
sound.preload(['select', 'drop', 'hit', 'rotate', 'splash']);

function menu() {
  const from = n; n = -1; s = null; closeResult();
  $('#game').hidden = true; $('#btnAgain').hidden = true; $('#menu').hidden = false; $('#title').textContent = 'Подарок на нитке';
  let gaps = 0; const next = LEVELS.findIndex((_, i) => done[i] == null), open = LEVELS.map((_, i) => done[i] != null || gaps++ < AHEAD);
  const cell = i => `<button data-i="${i}" class="${i === next ? 'now' : ''}" ${open[i] ? '' : 'disabled'}><b>${i + 1}</b><span>${done[i] != null ? [1, 2, 3].map(k => `<img src="${art('star')}" class="${k <= done[i] ? 'on' : ''}" alt="">`).join('') : ''}</span></button>`;
  $('#levels').innerHTML = CH.map(([name, tip], c) => { const a = c * PART, ids = LEVELS.slice(a, a + PART).map((_, k) => a + k); return `<h2>${name}<small>${ids.reduce((q, i) => q + (done[i] || 0), 0)} из ${ids.length * 3}</small></h2><p>${tip}</p><div class="levels">${ids.map(cell).join('')}</div>`; }).join('');
  document.querySelector(`#levels [data-i="${from >= 0 ? from : Math.max(0, next)}"]`)?.scrollIntoView({ block: 'center' });
}
function play(i) {
  closeResult(); n = i; s = create(LEVELS[i]); acc = 0; trail = []; ending = false; squash = 0; fx.clear();
  $('#menu').hidden = true; $('#game').hidden = false; $('#btnAgain').hidden = false; $('#title').textContent = `Уровень ${i + 1}`; S.fit();
}
const EV = {
  star(st) { fx.burst(st.x, st.y, ['#ffd27a', '#fff3cf', '#f5ab45'], 14, 170, 4); sound.play('select', { vol: 0.7, rate: 1 + s.got * 0.12 }); haptic.impact('light'); },
  pad(p) { sound.play('drop', { vol: 0.55, rate: 1.25 }); haptic.impact('light'); fx.burst(p.x, p.y, ['#f3e6cf', '#e9b44c'], 6, 110, 3, 0.35); },
  bubble() { sound.play('rotate', { vol: 0.5, rate: 1.4 }); haptic.tap(); },
  hook() { sound.play('rotate', { vol: 0.6 }); haptic.tap(); },
  broke() { fx.burst(s.gift.x, s.gift.y, ['#c8372d', '#e9b44c', '#fff', '#9ecbe8'], 30, 260, 5, 0.9); shake = 0.3; sound.play('hit', { vol: 0.6 }); haptic.impact('heavy'); fail('Подарок разбился', 'Сосульки острые, лучше их облететь'); },
  lost() { sound.play('drop', { vol: 0.5, rate: 0.7 }); fail('Мимо мешка', 'Попробуй резать чуть раньше или позже'); },
  win() { squash = 1; const [sx, sy] = sackAt(s.L, s.t); fx.burst(sx, sy - 40, ['#ffd27a', '#c8372d', '#f6ead8'], 26, 230, 4, 0.8); sound.play('confirm'); finish(); },
};
function fail(title, sub) {
  if (ending) return; ending = true; const at = n;
  setTimeout(() => { if (n !== at || !ending) return; result({ icon: 'gift', title, sub, lose: true, buttons: [{ text: 'Ещё раз', cls: 'btn-primary', onClick: () => play(at) }, { text: 'Уровни', onClick: menu }] }); }, 600);
}
function finish() {
  if (ending) return; ending = true; const at = n, got = s.got;
  const record = done[at] != null && got > done[at]; done[at] = Math.max(done[at] ?? 0, got); store.set(KEY, JSON.stringify(done));
  const total = done.reduce((a, v) => a + (v || 0), 0); saveBest('rope', total);
  setTimeout(() => {
    if (n !== at || !ending) return; const last = at === LEVELS.length - 1;
    result({ icon: got === 3 ? 'star' : 'sack', title: total === LEVELS.length * 3 ? 'Собраны все звёзды!' : last ? 'Последний уровень пройден!' : 'Подарок в мешке!', sub: got === 3 ? 'Собраны все три звезды' : 'Можно вернуться за остальными звёздами', record, stats: [[`${got} из 3`, 'звёзды'], [`${total} из ${LEVELS.length * 3}`, 'всего']],
      buttons: [last ? { text: 'Уровни', cls: 'btn-primary', onClick: menu } : { text: 'Дальше', cls: 'btn-primary', onClick: () => play(at + 1) }, { text: 'Ещё раз', onClick: () => play(at) }, ...(last ? [] : [{ text: 'Уровни', onClick: menu }])] });
  }, 700);
}

function update(dt) {
  t += dt; shake = Math.max(0, shake - dt); squash = Math.max(0, squash - dt * 2.5); fx.update(dt);
  trail.forEach(p => { p.l -= dt; }); trail = trail.filter(p => p.l > 0);
  if (!s) return;
  acc += dt; while (acc >= DT) { step(s, EV); acc -= DT; }
}
function draw(c) {
  if (!s) return;
  const L = s.L, w = S.right - S.left, h = S.bottom - S.top, [, , wall, line, light, floor, rim] = CH[(n / PART) | 0];
  c.fillStyle = wall; c.fillRect(S.left, S.top, w, h);
  c.fillStyle = `rgba(${line},.035)`; for (let x = Math.floor(S.left / 40) * 40; x < S.right; x += 40) c.fillRect(x, S.top, 20, h);
  const g = c.createRadialGradient(W / 2, S.top, 20, W / 2, S.top, 480); g.addColorStop(0, `rgba(${light},.26)`); g.addColorStop(1, `rgba(${light},0)`); c.fillStyle = g; c.fillRect(S.left, S.top, w, h);
  if (shake) c.translate((Math.random() - 0.5) * 12 * shake * 3, (Math.random() - 0.5) * 12 * shake * 3);
  // пол
  c.fillStyle = floor; c.fillRect(S.left, 604, w, S.bottom - 604 + 20); c.fillStyle = rim; c.fillRect(S.left, 604, w, 5);
  const [sx, sy] = sackAt(L, s.t); if (L.sack[2]) track(c, L.sack[0] - L.sack[2], 607, L.sack[0] + L.sack[2], 607, '#e9b44c');
  for (const i of L.ice || []) if (i[5]) track(c, i[0] - i[3], i[1] - i[4], i[0] + i[3], i[1] + i[4], '#bfe0f7');
  for (const f of L.fans || []) {
    const [x, y, dx, dy, len] = f;
    c.strokeStyle = '#cfe4ff'; c.lineCap = 'round'; c.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const q = ((t * 0.9 + i / 9) % 1), o = ((i * 37) % 60) - 30, a = q * len, b = a + 20; c.globalAlpha = 0.45 * Math.sin(q * Math.PI); c.beginPath(); c.moveTo(x + dx * a - dy * o, y + dy * a + dx * o); c.lineTo(x + dx * b - dy * o, y + dy * b + dx * o); c.stroke(); }
    c.globalAlpha = 1; sprite(c, IMG.fan, x, y, 58, Math.atan2(dy, dx) * 0.15);
  }
  for (const it of L.ice || []) { const [x, y, iw] = iceAt(it, s.t);
    const k = Math.max(2, Math.round(iw / 18)), q = iw / k; const ig = c.createLinearGradient(0, y - 10, 0, y + 16); ig.addColorStop(0, '#e6f4ff'); ig.addColorStop(1, '#5f9fd0'); c.fillStyle = ig;
    c.beginPath(); c.moveTo(x - iw / 2, y + 4); for (let i = 0; i < k; i++) { const a = x - iw / 2 + i * q; c.lineTo(a + q / 2, y - 15 - (i % 2) * 4); c.lineTo(a + q, y + 4); } for (let i = k; i > 0; i--) { const a = x - iw / 2 + i * q; c.lineTo(a - q / 2, y + 17 + (i % 2) * 4); c.lineTo(a - q, y + 4); } c.fill();
  }
  for (const p of s.pads) drum(c, p);
  for (const b of s.bubs) if (!b.used) bubble(c, b.x, b.y + Math.sin(t * 2 + b.x) * 3, 27);
  for (const k of s.hooks) { if (k.used) continue; c.strokeStyle = 'rgba(245,171,69,.6)'; c.lineWidth = 2; c.setLineDash([6, 8]); c.lineDashOffset = -t * 14; c.beginPath(); c.arc(k.x, k.y, k.r, 0, 7); c.stroke(); c.setLineDash([]); peg(c, k.x, k.y, '#f5ab45'); }
  s.stars.forEach((st, i) => { if (!st.got) sprite(c, IMG.star, st.x, st.y + Math.sin(t * 2.4 + i) * 3, 36, Math.sin(t * 1.7 + i) * 0.12); });
  for (const r of s.ropes) {
    c.globalAlpha = Math.max(0, r.fade); c.lineCap = c.lineJoin = 'round';
    const parts = r.cut ? [r.pts.slice(0, r.at), r.pts.slice(r.at)] : [[...r.pts, s.gift]];
    for (const [col, lw] of [['#5b1512', 5], ['#e0584a', 3]]) { c.strokeStyle = col; c.lineWidth = lw; for (const p of parts) { if (p.length < 2) continue; c.beginPath(); c.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2); c.lineTo(p.at(-1).x, p.at(-1).y); c.stroke(); } }
    c.globalAlpha = 1; peg(c, r.x, r.y, '#e9b44c');
  }
  if (s.state === 'play' || s.state === 'lost') sprite(c, IMG.gift, s.gift.x, s.gift.y, 58, s.gift.rot);
  if (s.bubble) bubble(c, s.gift.x, s.gift.y, 38 + Math.sin(t * 5) * 1.2);
  if (L.sack[2]) sled(c, sx, sy + 14);
  c.save(); c.translate(sx, sy + 14); c.scale(1 + squash * 0.16 * Math.sin(squash * 9), 1 - squash * 0.14 * Math.sin(squash * 9)); sprite(c, IMG.sack, 0, -42, 98); c.restore();
  fx.draw(c);
  if (trail.length > 1) { c.strokeStyle = '#fff'; for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; if (b.first) continue; c.globalAlpha = b.l * 4; c.lineWidth = 1 + b.l * 18; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); } c.globalAlpha = 1; }
  if (n === 0 && s.ropes.some(r => !r.cut)) { const q = (t * 0.7) % 1; c.globalAlpha = Math.sin(q * Math.PI); c.fillStyle = '#fff'; c.beginPath(); c.arc(130 + q * 100, 150, 9, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = '#f6ead8'; c.font = "400 17px 'Dela Gothic One', sans-serif"; c.textAlign = 'center'; c.fillText(TIP[0], W / 2, 40); }
  else if (TIP[n] && s.t < 6) { c.globalAlpha = Math.min(1, 6 - s.t); c.fillStyle = '#f6ead8'; c.font = "400 16px 'Dela Gothic One', sans-serif"; c.textAlign = 'center'; c.fillText(TIP[n], W / 2, 34); c.globalAlpha = 1; }
}
// рельса, по которой что-то ездит
function track(c, x1, y1, x2, y2, col) { c.strokeStyle = c.fillStyle = col; c.globalAlpha = 0.4; c.lineWidth = 2; c.setLineDash([2, 7]); c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]); for (const [x, y] of [[x1, y1], [x2, y2]]) { c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); } c.globalAlpha = 1; }
function sled(c, x, y) { c.strokeStyle = '#e9b44c'; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - 50, y + 1); c.lineTo(x + 44, y + 1); c.quadraticCurveTo(x + 60, y - 1, x + 57, y - 16); c.stroke(); c.lineWidth = 3; for (const k of [-26, 26]) { c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + k, y - 9); c.stroke(); } }
function drum(c, p) {
  const w = p.w, h = 25, q = p.hit * 4; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#a5231d'; c.fillRect(-w / 2 + 2, 2, w - 4, h); const g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, 'rgba(0,0,0,.4)'); g.addColorStop(0.35, 'rgba(255,190,160,.22)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = g; c.fillRect(-w / 2 + 2, 2, w - 4, h);
  c.strokeStyle = '#f3e6cf'; c.lineWidth = 2; c.beginPath(); const k = Math.round(w / 14); for (let i = 0; i <= k; i++) c.lineTo(-w / 2 + 3 + (i * (w - 6)) / k, i % 2 ? h - 1 : 5); c.stroke();
  c.strokeStyle = '#e9b44c'; c.lineWidth = 5; c.beginPath(); c.moveTo(-w / 2 + 1, h + 1); c.lineTo(w / 2 - 1, h + 1); c.moveTo(-w / 2, 3); c.lineTo(w / 2, 3); c.stroke();
  c.strokeStyle = '#fff6e4'; c.lineWidth = 4; c.beginPath(); c.moveTo(-w / 2 + 4, 0); c.quadraticCurveTo(0, q * 2.4, w / 2 - 4, 0); c.stroke(); c.restore();
}
function bubble(c, x, y, r) {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(0.6, 'rgba(160,215,255,.1)'); g.addColorStop(0.92, 'rgba(150,210,255,.36)'); g.addColorStop(1, 'rgba(225,245,255,.75)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r * 0.76, 3.5, 4.4); c.stroke(); c.beginPath(); c.arc(x, y, r * 0.76, 0.5, 0.75); c.stroke();
}
function peg(c, x, y, col) { c.fillStyle = '#1d1013'; c.beginPath(); c.arc(x, y + 1.5, 9, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.arc(x - 2.5, y - 2.5, 2.5, 0, 7); c.fill(); }

const cv = $('#game');
function burst() { if (s?.state !== 'play' || !pop(s)) return; sound.play('click', { vol: 0.7, rate: 1.9 }); haptic.impact('light'); fx.burst(s.gift.x, s.gift.y, ['#dff1ff', '#9ed3f5', '#fff'], 14, 190, 3, 0.4); }
cv.addEventListener('pointerdown', e => { const p = S.pos(e); finger = p; tap = null;
  // пузырь лопается от нажатия; если подарок ещё на нитке, ждём, не поведут ли палец, чтобы её разрезать
  if (s?.state === 'play' && s.bubble && Math.hypot(p.x - s.gift.x, p.y - s.gift.y) < 48) s.ropes.some(r => !r.cut) ? tap = p : burst(); trail.push({ ...p, l: 0.25, first: true }); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* палец уже убран */ } });
cv.addEventListener('pointermove', e => {
  if (!finger || !s) return;
  const list = e.getCoalescedEvents?.() || [];
  for (const ev of list.length ? list : [e]) { const p = S.pos(ev); const k = s.state === 'play' ? swipe(s, finger.x, finger.y, p.x, p.y) : 0; if (tap && (k || Math.hypot(p.x - tap.x, p.y - tap.y) > 16)) tap = null; if (k) { sound.play('click', { vol: 0.6, rate: 1.6 }); haptic.impact('light'); fx.burst(p.x, p.y, ['#e0584a', '#ffb8ae'], 6, 90, 2.5, 0.4); } trail.push({ ...p, l: 0.25 }); finger = p; }
});
cv.addEventListener('pointerup', () => { if (tap) burst(); finger = tap = null; });
cv.addEventListener('pointercancel', () => { finger = tap = null; });
$('#levels').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) { sound.play('confirm'); play(+b.dataset.i); } });
const back = () => (n >= 0 ? (sound.play('back'), menu()) : toHub());
$('#btnBack').addEventListener('click', back);
$('#btnAgain').addEventListener('click', () => { sound.play('toggle'); play(n); });

initPage({ back });
try { done = JSON.parse((await store.get(KEY)) || '[]') || []; } catch (e) { done = []; }
menu();
S.loop(update, draw);
window.__game = { get s() { return s; }, get n() { return n; }, play, snip, S, LEVELS };
