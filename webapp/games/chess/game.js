// «Шахматы 2.0»: обычные шахматы плюс три заклинания на партию. С ботом или вдвоём на одном телефоне.
import { $, sound, haptic, art, img, icon, esc, sleep, initPage, toHub, result, closeResult, saveBest, bests, confirmBox } from '../../core/core.js';
import * as E from './engine.js';

const FOES = {
  easy: { name: 'Снеговик', pic: 'snowman', depth: 1, noise: 70, ms: 150 }, mid: { name: 'Дед Мороз', pic: 'santa', depth: 3, noise: 12, ms: 450 }, hard: { name: 'Королева', pic: 'queen', depth: 6, noise: 0, ms: 900 }, two: { name: 'Вдвоём', pic: 'kid' },
};
const MAGIC = { ice: ['Лёд', 'заморозь чужую фигуру на два её хода', 'ice'], shield: ['Щит', 'твою фигуру нельзя взять один ход', 'shield'], jump: ['Прыжок', 'поставь свою фигуру на любую клетку своей половины', 'jump'] };
const SAVE = 'chess_state', CFG = 'chess_cfg', NAMES = { p: 'пешку', n: 'коня', b: 'слона', r: 'ладью', q: 'ферзя' };
const FULL = () => ({ ice: 1, shield: 1, jump: 1 });
let cfg = { kind: 'magic', foe: 'easy' }, g = null, sel = null, cast = null, busy = false, els = [], token = 0;
sound.preload(['drop', 'select', 'hit', 'rotate', 'notify']);
try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem(CFG) || '{}') }; } catch (e) { /* первый запуск */ }

const pos = i => `translate(${(i & 7) * 100}%, ${(i >> 3) * 100}%)`, mine = () => (g.foe === 'two' ? g.s.turn : 'w');
const save = () => { try { localStorage.setItem(SAVE, g && !g.over ? JSON.stringify(g) : ''); } catch (e) { /* приватный режим */ } };

function menu() {
  closeResult(); token++; g = null; busy = false; $('#menu').hidden = false; $('#game').hidden = $('#btnUndo').hidden = $('#btnNew').hidden = true;
  document.querySelectorAll('#kind button').forEach(b => b.classList.toggle('on', b.dataset.k === cfg.kind));
  $('#foes').innerHTML = Object.entries(FOES).map(([k, f]) => `<button data-k="${k}" class="${k === cfg.foe ? 'on' : ''}">${img(f.pic)}${esc(f.name)}</button>`).join('');
  $('#rules').innerHTML = cfg.kind === 'magic' ? Object.values(MAGIC).map(([n, d, i]) => `<li>${icon(i)}<span><b>${n}:</b> ${d}</span></li>`).join('') + '<li><span>Каждое заклинание работает один раз за партию. Лёд и щит ставятся перед ходом, прыжок заменяет ход.</span></li>' : '<li><span>Обычные правила, без заклинаний.</span></li>';
  try { $('#btnResume').hidden = !localStorage.getItem(SAVE); } catch (e) { $('#btnResume').hidden = true; }
}
function begin(saved) {
  closeResult(); token++;
  const s = E.start(); g = saved || { kind: cfg.kind, foe: cfg.foe, s, hist: [E.key(s)], left: { w: FULL(), b: FULL() }, took: { w: [], b: [] }, last: null, undo: [], over: false };
  sel = cast = null; busy = false; $('#menu').hidden = true; $('#game').hidden = $('#btnUndo').hidden = $('#btnNew').hidden = false; $('#magic').hidden = g.kind !== 'magic'; build(); draw(); save(); if (g.s.turn === 'b' && g.foe !== 'two') bot();
}
function build() {
  const b = $('#board'); b.innerHTML = Array.from({ length: 64 }, (_, i) => `<div class="sq${((i >> 3) + i) & 1 ? ' d' : ''}" data-i="${i}" style="left:${(i & 7) * 12.5}%;top:${(i >> 3) * 12.5}%"></div>`).join('');
  els = Array(64).fill(null); g.s.b.forEach((p, i) => { if (p) els[i] = piece(p, i); });
}
function piece(p, i) { const el = document.createElement('div'); el.className = 'pc'; el.innerHTML = `<img src="${art(`ch-${p}`)}" alt="" draggable="false">`; el.style.transform = pos(i); $('#board').appendChild(el); return el; }

function targets() {
  if (cast === 'ice') return g.s.b.flatMap((p, i) => (p && p[0] !== g.s.turn && p[1] !== 'k' ? [i] : []));
  if (cast === 'shield') return g.s.b.flatMap((p, i) => (p && p[0] === g.s.turn && p[1] !== 'k' ? [i] : []));
  if (cast === 'jump' && sel == null) return g.s.b.flatMap((p, i) => (p && p[0] === g.s.turn && p[1] !== 'k' && !E.frozen(g.s, i) ? [i] : []));
  return [];
}
const options = () => (sel == null ? [] : cast === 'jump' ? E.jumps(g.s, sel) : E.moves(g.s).filter(m => m.from === sel));
function draw() {
  const s = g.s, chk = E.inCheck(s) ? s.b.indexOf(s.turn + 'k') : -1, go = options(), aim = targets();
  document.querySelectorAll('.sq').forEach((el, i) => { const m = go.find(q => q.to === i); el.className = `sq${((i >> 3) + i) & 1 ? ' d' : ''}${g.last?.includes(i) ? ' last' : ''}${sel === i ? ' sel' : ''}${chk === i ? ' chk' : ''}${m ? ` go${m.cap ? ' x' : ''}` : ''}${aim.includes(i) ? ' aim' : ''}`; });
  els.forEach((el, i) => { if (!el) return; el.classList.toggle('ice', E.frozen(s, i)); el.classList.toggle('shield', E.guarded(s, i)); });
  const two = g.foe === 'two', side = (id, c, name, pic) => { const el = $(id); el.classList.toggle('act', s.turn === c && !g.over); el.innerHTML = `<img class="f" src="${art(pic)}" alt=""><b>${esc(name)}</b><div class="took">${g.took[c].map(p => `<img src="${art(`ch-${p}`)}" alt="">`).join('')}</div>`; };
  side('#whoB', 'b', two ? 'Синие' : FOES[g.foe].name, two ? 'ch-bk' : FOES[g.foe].pic); side('#whoW', 'w', two ? 'Белые' : 'Ты', 'ch-wk');
  const me = mine(), my = s.turn === me && !busy && !g.over;
  if (g.kind === 'magic') $('#magic').innerHTML = Object.entries(MAGIC).map(([k, [n, , i]]) => `<button data-m="${k}" class="${cast === k ? 'on' : ''}" ${g.left[me][k] && my ? '' : 'disabled'}>${icon(i)}${n}</button>`).join('');
  $('#btnUndo').disabled = !g.undo.length || busy; $('#btnUndo').style.opacity = $('#btnUndo').disabled ? 0.4 : 1;
  const turn = two ? (s.turn === 'w' ? 'Ходят белые' : 'Ходят синие') : s.turn === 'w' ? 'Твой ход' : `${FOES[g.foe].name} думает`;
  $('#say').textContent = cast ? { ice: 'Выбери чужую фигуру, она замёрзнет на два хода', shield: 'Выбери свою фигуру под защиту', jump: sel == null ? 'Выбери фигуру для прыжка' : 'Теперь клетку на своей половине' }[cast] : g.note || (chk >= 0 ? `Шах! ${turn}` : turn);
}
const snap = () => { g.undo.push(JSON.stringify({ s: g.s, hist: g.hist, left: g.left, took: g.took, last: g.last })); if (g.undo.length > 40) g.undo.shift(); };

function askPromo(c) {
  return new Promise(res => { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="modal-card"><h1>Кем станет пешка?</h1><div class="promo">${[...'qrbn'].map(t => `<button data-t="${t}"><img src="${art(`ch-${c}${t}`)}" alt=""></button>`).join('')}</div></div>`; m.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { m.remove(); res(b.dataset.t); } }); document.body.appendChild(m); });
}
async function go(m) {
  const me = g.s.turn, my = token; g.note = ''; busy = true; const el = els[m.from], cap = m.ep ? (m.from >> 3) * 8 + (m.to & 7) : m.to;
  if (m.cap) { els[cap]?.classList.add('gone'); const dead = els[cap]; setTimeout(() => dead?.remove(), 350); els[cap] = null; g.took[me].push(m.cap); g.took[me].sort((a, b) => E.VAL[b[1]] - E.VAL[a[1]]); }
  els[m.from] = null; els[m.to] = el; el.classList.add('top'); el.style.transform = pos(m.to);
  if (m.castle) { const r = m.from & 56, a = r + (m.castle > 0 ? 7 : 0), b = r + (m.castle > 0 ? 5 : 3); els[b] = els[a]; els[a] = null; els[b].style.transform = pos(b); }
  g.s = E.make(g.s, m); g.hist.push(E.key(g.s)); g.last = [m.from, m.to]; sel = cast = null;
  sound.play(m.jump ? 'rotate' : m.cap ? 'hit' : 'drop', { vol: m.cap ? 0.4 : 0.6, rate: m.cap ? 1.4 : 1 }); haptic.impact(m.cap ? 'medium' : 'light'); draw();
  await sleep(270); if (my !== token) return; el.classList.remove('top'); if (m.promo) el.querySelector('img').src = art(`ch-${me}${m.promo}`);
  let st = E.status(g.s, g.hist); if (st === 'thaw') { g.s = E.clone(g.s); g.s.ice[g.s.turn] = null; g.note = 'Ходить было нечем, лёд растаял'; st = E.status(g.s, g.hist); }
  busy = false; if (!['play', 'check'].includes(st)) return finish(st);
  if (st === 'check') { sound.play('notify', { vol: 0.4 }); haptic.note('warning'); }
  draw(); save(); if (g.foe !== 'two' && g.s.turn === 'b') bot();
}
async function bot() {
  busy = true; draw(); const my = token, f = FOES[g.foe]; await sleep(420); if (my !== token) return;
  if (g.kind === 'magic' && g.foe !== 'easy' && g.s.ply > 5) {
    const mg = E.bestMagic(g.s, g.left.b, { ms: g.foe === 'hard' ? 700 : 350, gain: g.foe === 'hard' ? 130 : 200 });
    if (mg) {
      g.left.b[mg.kind] = 0; sound.play('rotate'); haptic.impact('medium');
      if (mg.kind === 'jump') { const p = g.s.b[mg.move.from]; await go(mg.move); if (my === token && g) { g.note = `${f.name}: прыжок! Переставляет ${NAMES[p[1]]}`; draw(); } return; }
      const p = g.s.b[mg.sq]; g.s = mg.kind === 'ice' ? E.castIce(g.s, mg.sq) : E.castShield(g.s, mg.sq); draw(); $('#say').textContent = mg.kind === 'ice' ? `${f.name} замораживает ${NAMES[p[1]]}` : `${f.name} прикрывает щитом ${NAMES[p[1]]}`; await sleep(1100); if (my !== token) return;
    }
  }
  const r = E.best(g.s, { ...f, history: g.hist }); if (!r || my !== token) return; busy = false; await go(r.move);
}
async function finish(st) {
  g.over = true; draw(); save(); const win = g.s.turn === 'b', two = g.foe === 'two', my = token, turns = Math.ceil(g.s.ply / 2); let a = {};
  if (st === 'mate' && win && !two) { const all = await bests(); a = await saveBest('chess', (all.chess || 0) + 1); await saveBest(`chess:${g.foe}`, turns, true); }
  await sleep(700); if (my !== token) return; const mate = st === 'mate';
  const why = { stalemate: 'Пат: ходить некуда, но и шаха нет', fifty: 'Пятьдесят ходов без взятий', repeat: 'Позиция повторилась три раза', material: 'Фигур для мата не осталось' }[st];
  result({ icon: mate ? (win ? 'ch-wk' : 'ch-bk') : 'star', title: !mate ? 'Ничья' : two ? (win ? 'Мат! Победили белые' : 'Мат! Победили синие') : win ? 'Мат! Ты победил' : 'Мат. В этот раз не вышло', sub: mate ? (two ? 'Реванш?' : win ? `${FOES[g.foe].name} сдаётся` : 'Кнопка возврата хода помогает искать ошибки') : why, lose: mate && !two && !win,
    stats: [[turns, 'ходов'], ...(two ? [] : [[a.best ?? (await bests()).chess ?? 0, 'побед всего']])], buttons: [{ text: 'Ещё партию', cls: 'btn-primary', onClick: () => { cfg.kind = g.kind; cfg.foe = g.foe; begin(); } }, { text: 'Сменить соперника', onClick: menu }] });
}
$('#board').addEventListener('click', async e => {
  const q = e.target.closest('.sq'); if (!q || busy || !g || g.over || g.s.turn !== mine()) return; const i = +q.dataset.i, s = g.s, p = s.b[i], me = s.turn;
  if (cast === 'ice' || cast === 'shield') { if (!targets().includes(i)) { cast = null; return draw(); } snap(); g.s = cast === 'ice' ? E.castIce(s, i) : E.castShield(s, i); g.left[me][cast] = 0; g.note = cast === 'ice' ? 'Заморожено! Теперь ходи' : 'Щит стоит. Теперь ходи'; cast = null; sound.play('rotate'); haptic.impact('medium'); draw(); save(); return; }
  const list = options().filter(m => m.to === i);
  if (list.length) { let m = list[0]; if (m.promo) { const t = await askPromo(me); m = list.find(x => x.promo === t); } snap(); if (m.jump) g.left[me].jump = 0; return go(m); }
  if (p && p[0] === me && !(cast === 'jump' && p[1] === 'k')) { if (E.frozen(s, i)) { g.note = 'Эта фигура во льду'; sel = null; sound.play('error', { vol: 0.4 }); } else { sel = sel === i ? null : i; g.note = ''; sound.play('click', { vol: 0.5 }); haptic.tap(); } } else { sel = null; cast = null; }
  draw();
});
$('#magic').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; cast = cast === b.dataset.m ? null : b.dataset.m; sel = null; g.note = ''; sound.play('toggle'); haptic.tap(); draw(); });
$('#btnUndo').addEventListener('click', () => { if (!g.undo.length || busy) return; closeResult(); token++; Object.assign(g, JSON.parse(g.undo.pop()), { over: false, note: '' }); sel = cast = null; sound.play('back'); build(); draw(); save(); });
$('#btnNew').addEventListener('click', async () => { if (g.s.ply > 1 && !g.over && !(await confirmBox('Закончить эту партию?'))) return; g.over = true; save(); menu(); });
$('#kind').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { cfg.kind = b.dataset.k; sound.play('toggle'); menu(); } });
$('#foes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { cfg.foe = b.dataset.k; sound.play('toggle'); menu(); } });
$('#btnStart').addEventListener('click', () => { try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (e) { /* приватный режим */ } sound.play('confirm'); begin(); });
$('#btnResume').addEventListener('click', () => { try { const q = JSON.parse(localStorage.getItem(SAVE)); sound.play('confirm'); begin(q); } catch (e) { menu(); } });
const back = () => (g ? (sound.play('back'), save(), menu()) : toHub());
$('#btnBack').addEventListener('click', back);

initPage({ music: 'music_menu', back });
menu();
window.__game = { get g() { return g; }, get busy() { return busy; }, E };
