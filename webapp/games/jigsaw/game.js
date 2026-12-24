// «Пазлы»: собери картинку из деталей с замочками. Картинки — рендеры своих моделек.
import { $, sound, haptic, art, esc, initPage, toHub, result, closeResult, saveBest, bests, shuffle, rand, fmtTime, confirmBox } from '../../core/core.js';

const PICS = [['forest', 'Домик в лесу'], ['santa', 'Дед Мороз'], ['snowmen', 'Снеговики'], ['toys', 'Игрушки'], ['sea', 'Морской бой'], ['queen', 'Королева']];
const SIZE = 'jigsaw_size', url = id => art(`pz-${id}`);
let N = +(localStorage.getItem(SIZE) || 4), cur = null, list = [], box = null, sec = 0, timer = 0, drag = null, z = 10, left = 0;
sound.preload(['select', 'drop']);

async function menu() {
  closeResult(); clearInterval(timer); cur = null; list = [];
  $('#menu').hidden = false; $('#table').hidden = $('#clock').hidden = $('#btnEye').hidden = true; $('#title').textContent = 'Пазлы'; $('#pieces').innerHTML = '';
  document.querySelectorAll('#size button').forEach(b => b.classList.toggle('on', +b.dataset.n === N));
  const b = await bests();
  $('#pics').innerHTML = PICS.map(([id, name]) => { const t = b[`jigsaw:${id}:${N}`]; return `<button data-id="${id}"><img src="${url(id)}" alt=""><span>${esc(name)}<small class="${t != null ? 'ok' : ''}">${t != null ? `Собрано за ${fmtTime(t)}` : 'Ещё не собран'}</small></span></button>`; }).join('');
}

// край детали: прямой или с замочком; k — куда смотрит замочек
function edge(p, x1, y1, x2, y2, k) {
  if (!k) { p.lineTo(x2, y2); return; }
  const dx = x2 - x1, dy = y2 - y1, nx = dy * k, ny = -dx * k, at = (a, b) => [x1 + dx * a + nx * b, y1 + dy * a + ny * b];
  p.bezierCurveTo(...at(0.2, 0.02), ...at(0.44, -0.06), ...at(0.4, 0.06));
  p.bezierCurveTo(...at(0.34, 0.13), ...at(0.33, 0.25), ...at(0.5, 0.25));
  p.bezierCurveTo(...at(0.67, 0.25), ...at(0.66, 0.13), ...at(0.6, 0.06));
  p.bezierCurveTo(...at(0.56, -0.06), ...at(0.8, 0.02), x2, y2);
}
function layout() {
  const r = $('#table').getBoundingClientRect(), side = Math.floor(Math.min(r.width - 16, r.height * 0.6) / N) * N;
  return { w: r.width, h: r.height, side, x: (r.width - side) / 2, y: 8, cell: side / N };
}
async function start(id) {
  cur = PICS.find(p => p[0] === id); const im = new Image(); im.src = url(id); await im.decode();
  $('#menu').hidden = true; $('#table').hidden = $('#clock').hidden = $('#btnEye').hidden = false; $('#title').textContent = cur[1];
  $('#ghost').src = im.src; $('#shine').classList.remove('go');
  box = layout(); Object.assign($('#board').style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.side}px`, height: `${box.side}px` });
  const h = Array.from({ length: N + 1 }, () => Array.from({ length: N }, () => (Math.random() < 0.5 ? 1 : -1))), v = Array.from({ length: N }, () => Array.from({ length: N + 1 }, () => (Math.random() < 0.5 ? 1 : -1)));
  const { cell } = box, pad = cell * 0.27, full = cell + pad * 2, dpr = Math.min(2, devicePixelRatio || 1);
  $('#pieces').innerHTML = ''; list = []; left = N * N; z = 10;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const el = document.createElement('canvas'); el.width = el.height = Math.ceil(full * dpr); el.style.width = el.style.height = `${full}px`;
    const g = el.getContext('2d'), p = new Path2D(); g.scale(dpr, dpr); g.translate(pad, pad);
    p.moveTo(0, 0); edge(p, 0, 0, cell, 0, r ? h[r][c] : 0); edge(p, cell, 0, cell, cell, c < N - 1 ? v[r][c + 1] : 0); edge(p, cell, cell, 0, cell, r < N - 1 ? -h[r + 1][c] : 0); edge(p, 0, cell, 0, 0, c ? -v[r][c] : 0); p.closePath();
    g.save(); g.clip(p); g.imageSmoothingQuality = 'high'; g.drawImage(im, -c * cell, -r * cell, box.side, box.side); g.strokeStyle = 'rgba(255,240,215,.4)'; g.lineWidth = 2.4; g.translate(0.8, 0.9); g.stroke(p); g.restore();
    g.strokeStyle = 'rgba(20,8,6,.6)'; g.lineWidth = 1; g.stroke(p);
    const q = { el, r, c, tx: box.x + c * cell - pad, ty: box.y + r * cell - pad, x: 0, y: 0, full, pad, path: p, set: false }; el.className = 'free'; list.push(q); $('#pieces').appendChild(el);
  }
  scatter(); sec = 0; $('#time').textContent = '0:00'; clearInterval(timer); timer = setInterval(() => { if (!document.hidden) { sec++; $('#time').textContent = fmtTime(sec); } }, 1000);
}
// детали лежат рядами под картинкой, чуть вразнобой
function scatter() {
  const top = box.y + box.side + 14, room = Math.max(60, box.h - top), free = shuffle(list.filter(p => !p.set)); if (!free.length) return;
  const f = free[0].full, per = Math.max(3, Math.min(free.length, Math.ceil(Math.sqrt((free.length * box.w) / room)))), rows = Math.ceil(free.length / per);
  free.forEach((p, i) => { const r = (i / per) | 0, k = i % per; move(p, 2 + (k * (box.w - f - 4)) / Math.max(1, per - 1) + rand(-3, 3), top - p.pad * 0.6 + (rows > 1 ? (r * Math.max(0, room - f + p.pad)) / (rows - 1) : (room - f) / 3) + rand(-3, 3)); });
}
function move(p, x, y) { p.x = x; p.y = y; p.el.style.transform = `translate(${x}px, ${y}px)`; }

const table = $('#table');
const local = e => { const r = table.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
table.addEventListener('pointerdown', e => {
  if (drag || !cur) return; const [x, y] = local(e);
  // верхняя деталь, в чьё тело попал палец; рядом тоже считается
  const near = list.filter(p => !p.set).map(p => ({ p, d: Math.max(Math.abs(x - p.x - p.full / 2), Math.abs(y - p.y - p.full / 2)) })).filter(q => q.d < q.p.full * 0.46).sort((a, b) => +(b.p.el.style.zIndex || 0) - +(a.p.el.style.zIndex || 0) || a.d - b.d);
  const hit = (near.find(q => q.d < (q.p.full - q.p.pad * 2) / 2) || near[0])?.p; if (!hit) return;
  const lift = e.pointerType === 'touch' ? 26 : 0; drag = { p: hit, dx: hit.x - x, dy: hit.y - y - lift, id: e.pointerId }; hit.el.style.zIndex = ++z; hit.el.classList.remove('free'); hit.el.classList.add('drag');
  try { table.setPointerCapture(e.pointerId); } catch (q) { /* палец уже убран */ } haptic.tap(); move(hit, x + drag.dx, y + drag.dy);
});
table.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const [x, y] = local(e), p = drag.p; move(p, Math.max(-p.pad, Math.min(box.w - p.full + p.pad, x + drag.dx)), Math.max(-p.pad, Math.min(box.h - p.full + p.pad, y + drag.dy))); });
const drop = e => {
  if (!drag || e.pointerId !== drag.id) return; const { p } = drag; drag = null; p.el.classList.remove('drag'); p.el.classList.add('free');
  if (Math.hypot(p.x - p.tx, p.y - p.ty) < box.cell * 0.3) {
    p.set = true; move(p, p.tx, p.ty); p.el.style.zIndex = 1; p.el.classList.add('set', 'lit'); left--; sound.play('select', { vol: 0.6, rate: 0.95 + (1 - left / (N * N)) * 0.4 }); haptic.impact('light'); if (!left) finish();
  } else sound.play('drop', { vol: 0.25 });
};
table.addEventListener('pointerup', drop); table.addEventListener('pointercancel', drop);

async function finish() {
  clearInterval(timer); $('#shine').style.zIndex = 5; $('#board').style.zIndex = 2; $('#board').style.background = 'none'; $('#shine').classList.add('go'); sound.play('confirm'); const id = cur[0];
  const { record, best } = await saveBest(`jigsaw:${id}:${N}`, sec, true); const all = await bests(), total = new Set(Object.keys(all).filter(k => k.startsWith('jigsaw:')).map(k => k.split(':')[1])).size; await saveBest('jigsaw', total);
  setTimeout(() => { if (!cur) return; const next = PICS[(PICS.findIndex(p => p[0] === id) + 1) % PICS.length][0]; $('#board').style.background = ''; $('#board').style.zIndex = '';
    result({ icon: 'star', title: 'Картинка собрана!', sub: `«${cur[1]}», деталей: ${N * N}`, record, stats: [[fmtTime(sec), 'время'], [fmtTime(best), 'лучшее']], buttons: [{ text: 'Следующая', cls: 'btn-primary', onClick: () => { closeResult(); start(next); } }, { text: 'Выбрать картинку', onClick: menu }] }); }, 1300);
}
$('#size').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; N = +b.dataset.n; try { localStorage.setItem(SIZE, N); } catch (x) { /* приватный режим */ } sound.play('toggle'); menu(); });
$('#pics').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sound.play('confirm'); start(b.dataset.id); } });
const eye = $('#btnEye'), look = on => $('#ghost').classList.toggle('show', on);
eye.addEventListener('pointerdown', () => look(true)); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) eye.addEventListener(k, () => look(false));
async function back() { if (!cur) return toHub(); if (left && left < N * N && !(await confirmBox('Выйти? Собранное не сохранится.'))) return; sound.play('back'); menu(); }
$('#btnBack').addEventListener('click', back);
let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (cur && left === N * N) start(cur[0]); }, 250); });

initPage({ music: 'music_menu', back });
menu();
window.__game = { get list() { return list; }, get left() { return left; }, start };
