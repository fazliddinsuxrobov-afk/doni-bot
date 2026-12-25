// «Пазлы»: 100 картинок, чем дальше, тем больше деталей. Картинки — рендеры своих моделек.
import { $, sound, haptic, art, esc, initPage, toHub, result, closeResult, saveBest, bests, store, shuffle, rand, fmtTime, toast } from '../../core/core.js';
import { PICS, PARTS, side } from './pics.js';

const KEY = 'jigsaw_done', NOW = 'jigsaw_now', AHEAD = 3; // открыты собранные и ещё три следующих
const url = id => art(`pz-${id}`), small = id => art(`pt-${id}`), pieces = i => side(i) ** 2;
// done — время по уровням (0 — собран, но времени нет), half — недособранные: { уровень: { s: секунды, p: [детали на месте] } }
let done = [], half = {}, N = 4, cur = -1, list = [], box = null, sec = 0, timer = 0, drag = null, z = 10, left = 0, busy = false;
sound.preload(['select', 'drop']);

const open = i => { if (done[i] != null) return true; let k = 0; for (let j = 0; j < i; j++) if (done[j] == null) k++; return k < AHEAD; };
const saveHalf = () => { try { localStorage.setItem(NOW, JSON.stringify(half)); } catch (e) { /* приватный режим */ } };
function menu() {
  closeResult(); clearInterval(timer); const from = cur; cur = -1; list = []; drag = null;
  $('#menu').hidden = false; $('#table').hidden = $('#clock').hidden = $('#btnEye').hidden = $('#btnMix').hidden = true; $('#title').textContent = 'Пазлы'; $('.topbar').classList.remove('tight'); $('#pieces').innerHTML = '';
  const next = PICS.findIndex((_, i) => done[i] == null), tile = (p, i) => {
    if (!open(i)) return `<button disabled aria-label="Уровень ${i + 1} закрыт"><b>${i + 1}</b></button>`;
    const h = half[i], t = done[i], note = h ? `${h.p.length} из ${pieces(i)}` : t ? fmtTime(t) : t === 0 ? 'Собран' : '';
    return `<button data-i="${i}" class="${t != null ? 'done' : ''}${i === next ? ' now' : ''}" aria-label="Уровень ${i + 1}, ${esc(p[1])}"><img src="${small(p[0])}" alt="" loading="lazy"><span><b>${i + 1}</b>${note ? `<small>${note}</small>` : ''}</span></button>`;
  };
  $('#pics').innerHTML = PARTS.map(([n, a, b]) => `<h2>${n * n} деталей<small>${done.slice(a, b).filter(t => t != null).length} из ${b - a}</small></h2><div class="pics">${PICS.slice(a, b).map((p, k) => tile(p, a + k)).join('')}</div>`).join('');
  document.querySelector(`#pics [data-i="${from >= 0 ? from : next < 0 ? 0 : next}"]`)?.scrollIntoView({ block: 'center' });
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
// у каждого уровня свой неизменный рисунок разреза, поэтому недособранный можно продолжить
const cuts = seed => { let a = seed * 7919 + 17; return () => { a = (a * 16807) % 2147483647; return a % 2 ? 1 : -1; }; };
async function start(i) {
  if (busy) return; busy = true; const im = new Image(); im.src = url(PICS[i][0]);
  try { await im.decode(); } catch (e) { busy = false; toast('Картинка не загрузилась, проверь связь'); return; }
  busy = false; closeResult(); cur = i; N = side(i); drag = null; const was = new Set(half[i]?.p), flip = cuts(i + 1);
  $('#menu').hidden = true; $('#table').hidden = $('#clock').hidden = $('#btnEye').hidden = false; $('#btnMix').hidden = N < 5; $('.topbar').classList.toggle('tight', N > 4); $('#title').textContent = PICS[i][1];
  $('#ghost').src = im.src; $('#shine').classList.remove('go');
  box = layout(); Object.assign($('#board').style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.side}px`, height: `${box.side}px` });
  const h = Array.from({ length: N + 1 }, () => Array.from({ length: N }, () => flip())), v = Array.from({ length: N }, () => Array.from({ length: N + 1 }, () => flip()));
  const { cell } = box, pad = cell * 0.27, full = cell + pad * 2, dpr = Math.min(2, devicePixelRatio || 1);
  $('#pieces').innerHTML = ''; list = []; left = N * N; z = 10;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const el = document.createElement('canvas'); el.width = el.height = Math.ceil(full * dpr); el.style.width = el.style.height = `${full}px`;
    const g = el.getContext('2d'), p = new Path2D(); g.scale(dpr, dpr); g.translate(pad, pad);
    p.moveTo(0, 0); edge(p, 0, 0, cell, 0, r ? h[r][c] : 0); edge(p, cell, 0, cell, cell, c < N - 1 ? v[r][c + 1] : 0); edge(p, cell, cell, 0, cell, r < N - 1 ? -h[r + 1][c] : 0); edge(p, 0, cell, 0, 0, c ? -v[r][c] : 0); p.closePath();
    g.save(); g.clip(p); g.imageSmoothingQuality = 'high'; g.drawImage(im, -c * cell, -r * cell, box.side, box.side); g.strokeStyle = 'rgba(255,240,215,.4)'; g.lineWidth = 2.4; g.translate(0.8, 0.9); g.stroke(p); g.restore();
    g.strokeStyle = 'rgba(20,8,6,.6)'; g.lineWidth = 1; g.stroke(p);
    const q = { el, r, c, tx: box.x + c * cell - pad, ty: box.y + r * cell - pad, x: 0, y: 0, full, pad, set: was.has(r * N + c) }; el.className = 'free'; list.push(q); $('#pieces').appendChild(el);
    if (q.set) { move(q, q.tx, q.ty); el.style.zIndex = 1; el.classList.add('set'); left--; }
  }
  scatter(); sec = half[i]?.s || 0; $('#time').textContent = fmtTime(sec); clearInterval(timer); timer = setInterval(() => { if (!document.hidden) { sec++; $('#time').textContent = fmtTime(sec); } }, 1000);
}
// детали лежат рядами под картинкой, чуть вразнобой
function scatter() {
  const top = box.y + box.side + 14, room = Math.max(60, box.h - top), free = shuffle(list.filter(p => !p.set)); if (!free.length) return;
  const f = free[0].full, per = Math.max(3, Math.min(free.length, Math.ceil(Math.sqrt((free.length * box.w) / room)))), rows = Math.ceil(free.length / per);
  free.forEach((p, i) => { const r = (i / per) | 0, k = i % per; move(p, 2 + (k * (box.w - f - 4)) / Math.max(1, per - 1) + rand(-3, 3), top - p.pad * 0.6 + (rows > 1 ? (r * Math.max(0, room - f + p.pad)) / (rows - 1) : (room - f) / 3) + rand(-3, 3)); });
}
const keep = () => { if (left && left < N * N) { half[cur] = { s: sec, p: list.filter(p => p.set).map(p => p.r * N + p.c) }; saveHalf(); } };
function move(p, x, y) { p.x = x; p.y = y; p.el.style.transform = `translate(${x}px, ${y}px)`; }

const table = $('#table');
const local = e => { const r = table.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
table.addEventListener('pointerdown', e => {
  if (drag || cur < 0) return; const [x, y] = local(e);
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
    p.set = true; move(p, p.tx, p.ty); p.el.style.zIndex = 1; p.el.classList.add('set', 'lit'); left--; sound.play('select', { vol: 0.6, rate: 0.95 + (1 - left / (N * N)) * 0.4 }); haptic.impact('light'); left ? keep() : finish();
  } else sound.play('drop', { vol: 0.25 });
};
table.addEventListener('pointerup', drop); table.addEventListener('pointercancel', drop);

async function finish() {
  clearInterval(timer); $('#shine').style.zIndex = 5; $('#board').style.zIndex = 2; $('#board').style.background = 'none'; $('#shine').classList.add('go'); sound.play('confirm');
  const i = cur, old = done[i], record = !!old && sec < old; done[i] = old ? Math.min(old, sec) : sec; delete half[i]; saveHalf(); store.set(KEY, JSON.stringify(done));
  const total = done.filter(t => t != null).length; saveBest('jigsaw', total);
  let next = PICS.findIndex((_, k) => k > i && done[k] == null); if (next < 0) next = PICS.findIndex((_, k) => done[k] == null); if (next >= 0) new Image().src = url(PICS[next][0]);
  setTimeout(() => { if (cur !== i || left) return; $('#board').style.background = ''; $('#board').style.zIndex = '';
    result({ icon: 'star', title: next < 0 ? 'Собраны все картинки!' : 'Картинка собрана!', sub: `«${PICS[i][1]}», деталей: ${N * N}`, record, stats: [[fmtTime(sec), 'время'], [`${total} из ${PICS.length}`, 'собрано']],
      buttons: [...(next < 0 ? [] : [{ text: 'Дальше', cls: 'btn-primary', onClick: () => start(next) }]), { text: 'Все картинки', onClick: menu }] }); }, 1300);
}
$('#pics').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled && !busy) { sound.play('confirm'); b.classList.add('wait'); start(+b.dataset.i).then(() => b.classList.remove('wait')); } });
const eye = $('#btnEye'), look = on => $('#ghost').classList.toggle('show', on);
eye.addEventListener('pointerdown', () => look(true)); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) eye.addEventListener(k, () => look(false));
$('#btnMix').addEventListener('click', () => { if (drag || !left) return; sound.play('toggle'); scatter(); });
function back() { if (cur < 0) return toHub(); keep(); sound.play('back'); menu(); }
$('#btnBack').addEventListener('click', back);
addEventListener('visibilitychange', () => { if (document.hidden && cur >= 0) keep(); });
let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (cur < 0 || !left || drag) return; const b = layout(); if (b.side !== box.side || b.h !== box.h) { half[cur] = { s: sec, p: list.filter(p => p.set).map(p => p.r * N + p.c) }; start(cur); } }, 250); });

initPage({ back });
try { half = JSON.parse(localStorage.getItem(NOW) || '{}') || {}; } catch (e) { half = {}; }
try { done = JSON.parse((await store.get(KEY)) || '[]') || []; } catch (e) { done = []; }
// раньше картинок было шесть, а число деталей выбирали сами: собранные тогда засчитываем
if (!done.length) { const b = await bests(); PICS.slice(0, 6).forEach(([id], i) => { const t = [3, 4, 5, 6].map(n => b[`jigsaw:${id}:${n}`]); if (t.some(v => v != null)) done[i] = t[0] ?? 0; }); if (done.length) store.set(KEY, JSON.stringify(done)); }
menu();
window.__game = { get list() { return list; }, get left() { return left; }, get done() { return done; }, get cur() { return cur; }, start, menu, PICS };
