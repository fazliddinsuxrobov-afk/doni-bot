// «Подарок на нитке»: разрежь нитки в нужный момент, чтобы подарок попал в мешок.
import { $, sound, haptic, initPage, toHub, result, closeResult, saveBest, store, art } from '../../core/core.js';
import { stage, pics, sprite, particles } from '../../core/stage.js';
import { W, H, DT, create, step, swipe, snip } from './sim.js';
import { LEVELS } from './levels.js';

const KEY = 'rope_stars', S = stage($('#game'), { w: W, h: H }), IMG = pics(['gift', 'sack', 'star', 'fan']), fx = particles();
let done = [], n = -1, s = null, acc = 0, t = 0, trail = [], finger = null, shake = 0, squash = 0, ending = false;
sound.preload(['select', 'drop', 'hit', 'rotate', 'splash']);

function menu() {
  n = -1; s = null; closeResult();
  $('#game').hidden = true; $('#btnAgain').hidden = true; $('#menu').hidden = false; $('#title').textContent = 'Подарок на нитке';
  const open = Math.min(LEVELS.length - 1, done.findIndex(v => v == null) < 0 ? done.length : done.findIndex(v => v == null));
  $('#levels').innerHTML = LEVELS.map((_, i) => `<button data-i="${i}" class="${i === open ? 'now' : ''}" ${i > open ? 'disabled' : ''}><b>${i + 1}</b><span>${done[i] != null ? [1, 2, 3].map(k => `<img src="${art('star')}" class="${k <= done[i] ? 'on' : ''}" alt="">`).join('') : ''}</span></button>`).join('');
}
function play(i) {
  closeResult(); n = i; s = create(LEVELS[i]); acc = 0; trail = []; ending = false; squash = 0; fx.clear();
  $('#menu').hidden = true; $('#game').hidden = false; $('#btnAgain').hidden = false; $('#title').textContent = `Уровень ${i + 1}`; S.fit();
}
const EV = {
  star(st) { fx.burst(st.x, st.y, ['#ffd27a', '#fff3cf', '#f5ab45'], 14, 170, 4); sound.play('select', { vol: 0.7, rate: 1 + s.got * 0.12 }); haptic.impact('light'); },
  hook() { sound.play('rotate', { vol: 0.6 }); haptic.tap(); },
  broke() { fx.burst(s.gift.x, s.gift.y, ['#c8372d', '#e9b44c', '#fff', '#9ecbe8'], 30, 260, 5, 0.9); shake = 0.3; sound.play('hit', { vol: 0.6 }); haptic.impact('heavy'); fail('Подарок разбился', 'Сосульки острые, лучше их облететь'); },
  lost() { sound.play('drop', { vol: 0.5, rate: 0.7 }); fail('Мимо мешка', 'Попробуй резать чуть раньше или позже'); },
  win() { squash = 1; fx.burst(LEVELS[n].sack[0], LEVELS[n].sack[1] - 40, ['#ffd27a', '#c8372d', '#f6ead8'], 26, 230, 4, 0.8); sound.play('confirm'); finish(); },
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
    result({ icon: got === 3 ? 'star' : 'sack', title: last ? 'Все подарки доставлены!' : 'Подарок в мешке!', sub: got === 3 ? 'Собраны все три звезды' : 'Можно вернуться за остальными звёздами', record, stats: [[`${got} из 3`, 'звёзды'], [`${total} из ${LEVELS.length * 3}`, 'всего']],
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
  const L = s.L, w = S.right - S.left, h = S.bottom - S.top;
  c.fillStyle = '#2c1a1a'; c.fillRect(S.left, S.top, w, h);
  c.fillStyle = 'rgba(255,214,160,.035)'; for (let x = Math.floor(S.left / 40) * 40; x < S.right; x += 40) c.fillRect(x, S.top, 20, h);
  const g = c.createRadialGradient(W / 2, S.top, 20, W / 2, S.top, 480); g.addColorStop(0, 'rgba(245,171,69,.26)'); g.addColorStop(1, 'rgba(245,171,69,0)'); c.fillStyle = g; c.fillRect(S.left, S.top, w, h);
  if (shake) c.translate((Math.random() - 0.5) * 12 * shake * 3, (Math.random() - 0.5) * 12 * shake * 3);
  // пол
  c.fillStyle = '#4a2f24'; c.fillRect(S.left, 604, w, S.bottom - 604 + 20); c.fillStyle = '#6a4431'; c.fillRect(S.left, 604, w, 5);
  for (const f of L.fans || []) {
    const [x, y, dx, dy, len] = f;
    c.strokeStyle = '#cfe4ff'; c.lineCap = 'round'; c.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const q = ((t * 0.9 + i / 9) % 1), o = ((i * 37) % 60) - 30, a = q * len, b = a + 20; c.globalAlpha = 0.45 * Math.sin(q * Math.PI); c.beginPath(); c.moveTo(x + dx * a - dy * o, y + dy * a + dx * o); c.lineTo(x + dx * b - dy * o, y + dy * b + dx * o); c.stroke(); }
    c.globalAlpha = 1; sprite(c, IMG.fan, x, y, 58, Math.atan2(dy, dx) * 0.15);
  }
  for (const [x, y, iw] of L.ice || []) {
    const k = Math.max(2, Math.round(iw / 18)), q = iw / k; const ig = c.createLinearGradient(0, y - 10, 0, y + 16); ig.addColorStop(0, '#e6f4ff'); ig.addColorStop(1, '#5f9fd0'); c.fillStyle = ig;
    c.beginPath(); c.moveTo(x - iw / 2, y + 4); for (let i = 0; i < k; i++) { const a = x - iw / 2 + i * q; c.lineTo(a + q / 2, y - 15 - (i % 2) * 4); c.lineTo(a + q, y + 4); } for (let i = k; i > 0; i--) { const a = x - iw / 2 + i * q; c.lineTo(a - q / 2, y + 17 + (i % 2) * 4); c.lineTo(a - q, y + 4); } c.fill();
  }
  for (const k of s.hooks) { if (k.used) continue; c.strokeStyle = 'rgba(245,171,69,.6)'; c.lineWidth = 2; c.setLineDash([6, 8]); c.lineDashOffset = -t * 14; c.beginPath(); c.arc(k.x, k.y, k.r, 0, 7); c.stroke(); c.setLineDash([]); peg(c, k.x, k.y, '#f5ab45'); }
  s.stars.forEach((st, i) => { if (!st.got) sprite(c, IMG.star, st.x, st.y + Math.sin(t * 2.4 + i) * 3, 36, Math.sin(t * 1.7 + i) * 0.12); });
  for (const r of s.ropes) {
    c.globalAlpha = Math.max(0, r.fade); c.lineCap = c.lineJoin = 'round';
    const parts = r.cut ? [r.pts.slice(0, r.at), r.pts.slice(r.at)] : [[...r.pts, s.gift]];
    for (const [col, lw] of [['#5b1512', 5], ['#e0584a', 3]]) { c.strokeStyle = col; c.lineWidth = lw; for (const p of parts) { if (p.length < 2) continue; c.beginPath(); c.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2); c.lineTo(p.at(-1).x, p.at(-1).y); c.stroke(); } }
    c.globalAlpha = 1; peg(c, r.x, r.y, '#e9b44c');
  }
  const [sx, sy] = L.sack; if (s.state === 'play' || s.state === 'lost') sprite(c, IMG.gift, s.gift.x, s.gift.y, 58, s.gift.rot);
  c.save(); c.translate(sx, sy + 14); c.scale(1 + squash * 0.16 * Math.sin(squash * 9), 1 - squash * 0.14 * Math.sin(squash * 9)); sprite(c, IMG.sack, 0, -42, 98); c.restore();
  fx.draw(c);
  if (trail.length > 1) { c.strokeStyle = '#fff'; for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; if (b.first) continue; c.globalAlpha = b.l * 4; c.lineWidth = 1 + b.l * 18; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); } c.globalAlpha = 1; }
  if (n === 0 && s.ropes.some(r => !r.cut)) { const q = (t * 0.7) % 1; c.globalAlpha = Math.sin(q * Math.PI); c.fillStyle = '#fff'; c.beginPath(); c.arc(130 + q * 100, 150, 9, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = '#f6ead8'; c.font = "400 17px 'Dela Gothic One', sans-serif"; c.textAlign = 'center'; c.fillText('Проведи по нитке', W / 2, 40); }
}
function peg(c, x, y, col) { c.fillStyle = '#1d1013'; c.beginPath(); c.arc(x, y + 1.5, 9, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.arc(x - 2.5, y - 2.5, 2.5, 0, 7); c.fill(); }

const cv = $('#game');
cv.addEventListener('pointerdown', e => { const p = S.pos(e); finger = p; trail.push({ ...p, l: 0.25, first: true }); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* палец уже убран */ } });
cv.addEventListener('pointermove', e => {
  if (!finger || !s) return;
  const list = e.getCoalescedEvents?.() || [];
  for (const ev of list.length ? list : [e]) { const p = S.pos(ev); const k = s.state === 'play' ? swipe(s, finger.x, finger.y, p.x, p.y) : 0; if (k) { sound.play('click', { vol: 0.6, rate: 1.6 }); haptic.impact('light'); fx.burst(p.x, p.y, ['#e0584a', '#ffb8ae'], 6, 90, 2.5, 0.4); } trail.push({ ...p, l: 0.25 }); finger = p; }
});
for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => { finger = null; });
$('#levels').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) { sound.play('confirm'); play(+b.dataset.i); } });
const back = () => (n >= 0 ? (sound.play('back'), menu()) : toHub());
$('#btnBack').addEventListener('click', back);
$('#btnAgain').addEventListener('click', () => { sound.play('toggle'); play(n); });

initPage({ music: 'music_menu', back });
try { done = JSON.parse((await store.get(KEY)) || '[]') || []; } catch (e) { done = []; }
menu();
S.loop(update, draw);
window.__game = { get s() { return s; }, get n() { return n; }, play, snip, S, LEVELS };
