// «Шахматы 2.0»: обычные шахматы плюс три заклинания на партию. С ботом, вдвоём на одном телефоне
// или по сети: сервер (party.py) хранит ходы и часы, а правила проверяет каждый телефон у себя.
import { $, sound, haptic, art, img, icon, esc, sleep, initPage, toHub, result, closeResult, saveBest, bests, confirmBox, toast } from '../../core/core.js';
import { Party, entry, waiting, rematch, rematchState, phrases } from '../../core/party.js';
import * as E from './engine.js';

const FOES = {
  easy: { name: 'Снеговик', pic: 'snowman', depth: 1, noise: 70, ms: 150 }, mid: { name: 'Дед Мороз', pic: 'santa', depth: 3, noise: 12, ms: 450 }, hard: { name: 'Королева', pic: 'queen', depth: 6, noise: 0, ms: 900 }, two: { name: 'Вдвоём', pic: 'kid' },
};
const MAGIC = { ice: ['Лёд', 'заморозь чужую фигуру на два её хода', 'ice'], shield: ['Щит', 'твою фигуру нельзя взять один ход', 'shield'], jump: ['Прыжок', 'поставь свою фигуру на любую клетку своей половины', 'jump'] };
const SAVE = 'chess_state', CFG = 'chess_cfg', NAMES = { p: 'пешку', n: 'коня', b: 'слона', r: 'ладью', q: 'ферзя' }, WHO = { p: 'пешка', n: 'конь', b: 'слон', r: 'ладья', q: 'ферзь', k: 'король' };
const FULL = () => ({ ice: 1, shield: 1, jump: 1 });
let cfg = { kind: 'magic', foe: 'easy' }, g = null, sel = null, cast = null, busy = false, els = [], token = 0, screen = '', hint = null;
sound.preload(['drop', 'select', 'hit', 'rotate', 'notify']);
try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem(CFG) || '{}') }; } catch (e) { /* первый запуск */ }

// синие по сети видят доску со своей стороны
const at = i => (g?.me === 'b' ? 63 - i : i), pos = i => `translate(${(at(i) & 7) * 100}%, ${(at(i) >> 3) * 100}%)`, mine = () => (g.foe === 'two' ? g.s.turn : g.me || 'w'), isNet = () => g?.foe === 'net';
const save = () => { if (isNet()) return; try { localStorage.setItem(SAVE, g && !g.over ? JSON.stringify(g) : ''); } catch (e) { /* приватный режим */ } };

function show(name) {
  screen = name; const on = name === 'game', net = on && isNet(); $('#menu').hidden = name !== 'menu'; $('#net').hidden = name !== 'net'; $('#game').hidden = $('#btnNew').hidden = !on; $('#btnUndo').hidden = !on || net; $('#btnDraw').hidden = $('#btnSay').hidden = !net; if (name !== 'net') $('#net').innerHTML = '';
}
function menu() {
  closeResult(); token++; g = null; busy = false; show('menu');
  document.querySelectorAll('#kind button').forEach(b => b.classList.toggle('on', b.dataset.k === cfg.kind));
  $('#foes').innerHTML = Object.entries(FOES).map(([k, f]) => `<button data-k="${k}" class="${k === cfg.foe ? 'on' : ''}">${img(f.pic)}${esc(f.name)}</button>`).join('');
  $('#rules').innerHTML = cfg.kind === 'magic' ? Object.values(MAGIC).map(([n, d, i]) => `<li>${icon(i)}<span><b>${n}:</b> ${d}</span></li>`).join('') + '<li><span>Каждое заклинание работает один раз за партию. Лёд и щит ставятся перед ходом, прыжок заменяет ход.</span></li>' : '<li><span>Обычные правила, без заклинаний.</span></li>';
  try { $('#btnResume').hidden = !localStorage.getItem(SAVE); } catch (e) { $('#btnResume').hidden = true; }
}
const fresh = (kind, foe) => { const s = E.start(); return { kind, foe, s, hist: [E.key(s)], left: { w: FULL(), b: FULL() }, took: { w: [], b: [] }, last: null, undo: [], over: false }; };
function begin(saved) {
  closeResult(); token++;
  g = saved || fresh(cfg.kind, cfg.foe);
  sel = cast = null; busy = false; show('game'); $('#magic').hidden = g.kind !== 'magic'; build(); draw(); save(); if (g.s.turn === 'b' && FOES[g.foe]?.depth) bot();
}
function build() {
  const b = $('#board'); b.innerHTML = Array.from({ length: 64 }, (_, i) => `<div class="sq${((i >> 3) + i) & 1 ? ' d' : ''}" data-i="${i}" style="left:${(at(i) & 7) * 12.5}%;top:${(at(i) >> 3) * 12.5}%"></div>`).join('');
  els = Array(64).fill(null); g.s.b.forEach((p, i) => { if (p) els[i] = piece(p, i); });
}
function piece(p, i) { const el = document.createElement('div'); el.className = 'pc'; el.innerHTML = `<img src="${art(`ch-${p}`)}" alt="" draggable="false">`; el.style.transform = pos(i); $('#board').appendChild(el); return el; }

function targets() {
  if (cast === 'ice') return g.s.b.flatMap((p, i) => (p && p[0] !== g.s.turn && p[1] !== 'k' ? [i] : []));
  if (cast === 'shield') return g.s.b.flatMap((p, i) => (p && p[0] === g.s.turn && p[1] !== 'k' ? [i] : []));
  if (cast === 'jump' && sel == null) return g.s.b.flatMap((p, i) => (p && p[0] === g.s.turn && p[1] !== 'k' && !E.frozen(g.s, i) ? [i] : []));
  return [];
}
// нельзя — значит, надо сказать почему и показать, кто мешает
function refuse(w) {
  const i = w.by[0], who = `${WHO[g.s.b[i][1]]}${E.frozen(g.s, i) ? ', даже во льду' : ''}`; hint = { s: g.s, sq: w.by };
  g.note = w.k === 'shield' ? 'Эта фигура под щитом, взять нельзя' : w.k === 'king' ? (w.cap ? `Королю нельзя: её защищает ${who}` : `Королю туда нельзя: там бьёт ${who}`) : w.k === 'check' ? 'Тебе шах! Сначала спаси короля' : `Нельзя: короля ударит ${who}`;
  sound.play('error', { vol: 0.35 }); haptic.note('warning'); draw();
}
const options = () => (sel == null ? [] : cast === 'jump' ? E.jumps(g.s, sel) : E.moves(g.s).filter(m => m.from === sel));
function draw() {
  const s = g.s, chk = E.inCheck(s) ? s.b.indexOf(s.turn + 'k') : -1, go = options(), aim = targets();
  document.querySelectorAll('.sq').forEach((el, i) => { const m = go.find(q => q.to === i); el.className = `sq${((i >> 3) + i) & 1 ? ' d' : ''}${g.last?.includes(i) ? ' last' : ''}${sel === i ? ' sel' : ''}${chk === i ? ' chk' : ''}${m ? ` go${m.cap ? ' x' : ''}` : ''}${aim.includes(i) || (hint?.s === s && hint.help?.includes(i)) ? ' aim' : ''}${hint?.s === s && hint.sq?.includes(i) ? ' why' : ''}`; });
  els.forEach((el, i) => { if (!el) return; el.classList.toggle('ice', E.frozen(s, i)); el.classList.toggle('shield', E.guarded(s, i)); });
  const two = g.foe === 'two', net = isNet(), top = net && g.me === 'b' ? 'w' : 'b', low = top === 'b' ? 'w' : 'b';
  const side = (id, c, name, pic) => { const el = $(id), say = net && g.says[c]; el.classList.toggle('act', s.turn === c && !g.over); el.classList.toggle('off', net && c !== g.me && g.away); el.innerHTML = `<img class="f" src="${art(pic)}" alt=""><b>${esc(name)}</b>${say ? `<span class="bub">${esc(say)}</span>` : `<div class="took">${g.took[c].map(p => `<img src="${art(`ch-${p}`)}" alt="">`).join('')}</div>`}${net ? `<span class="clk" data-c="${c}"></span>` : ''}`; };
  side('#whoB', top, net ? foeName() : two ? 'Синие' : FOES[g.foe].name, net ? `ch-${top}k` : two ? 'ch-bk' : FOES[g.foe].pic); side('#whoW', low, two ? 'Белые' : 'Ты', `ch-${low}k`); if (net) clocks();
  const me = mine(), my = s.turn === me && !busy && !g.over;
  if (g.kind === 'magic') $('#magic').innerHTML = Object.entries(MAGIC).map(([k, [n, , i]]) => `<button data-m="${k}" class="${cast === k ? 'on' : ''}" ${g.left[me][k] && my ? '' : 'disabled'}>${icon(i)}${n}</button>`).join('');
  $('#btnUndo').disabled = !g.undo.length || busy; $('#btnUndo').style.opacity = $('#btnUndo').disabled ? 0.4 : 1;
  const turn = two ? (s.turn === 'w' ? 'Ходят белые' : 'Ходят синие') : s.turn === me ? 'Твой ход' : net ? (g.away ? 'Соперник не в сети, часы идут' : 'Ход соперника') : `${FOES[g.foe].name} думает`;
  $('#say').textContent = cast ? { ice: 'Выбери чужую фигуру, она замёрзнет на два хода', shield: 'Выбери свою фигуру под защиту', jump: sel == null ? 'Выбери фигуру для прыжка' : 'Теперь клетку на своей половине' }[cast] : g.note || (chk >= 0 ? `Шах! ${turn}` : turn);
}
const snap = () => { if (isNet()) return; g.undo.push(JSON.stringify({ s: g.s, hist: g.hist, left: g.left, took: g.took, last: g.last })); if (g.undo.length > 40) g.undo.shift(); };

function askPromo(c) {
  return new Promise(res => { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="modal-card"><h1>Кем станет пешка?</h1><div class="promo">${[...'qrbn'].map(t => `<button data-t="${t}"><img src="${art(`ch-${c}${t}`)}" alt=""></button>`).join('')}</div></div>`; m.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { m.remove(); res(b.dataset.t); } }); document.body.appendChild(m); });
}
// если ходить нечем только из-за льда, он тает; возвращает состояние партии
function settle() { const st = E.status(g.s, g.hist); if (st !== 'thaw') return st; g.s = E.clone(g.s); g.s.ice[g.s.turn] = null; g.note = 'Ходить было нечем, лёд растаял'; return E.status(g.s, g.hist); }
async function go(m) {
  const me = g.s.turn, my = token; g.note = ''; busy = true; const el = els[m.from], cap = m.ep ? (m.from >> 3) * 8 + (m.to & 7) : m.to;
  if (m.cap) { els[cap]?.classList.add('gone'); const dead = els[cap]; setTimeout(() => dead?.remove(), 350); els[cap] = null; g.took[me].push(m.cap); g.took[me].sort((a, b) => E.VAL[b[1]] - E.VAL[a[1]]); }
  els[m.from] = null; els[m.to] = el; el.classList.add('top'); el.style.transform = pos(m.to);
  if (m.castle) { const r = m.from & 56, a = r + (m.castle > 0 ? 7 : 0), b = r + (m.castle > 0 ? 5 : 3); els[b] = els[a]; els[a] = null; els[b].style.transform = pos(b); }
  g.s = E.make(g.s, m); g.hist.push(E.key(g.s)); g.last = [m.from, m.to]; sel = cast = null;
  sound.play(m.jump ? 'rotate' : m.cap ? 'hit' : 'drop', { vol: m.cap ? 0.4 : 0.6, rate: m.cap ? 1.4 : 1 }); haptic.impact(m.cap ? 'medium' : 'light'); draw();
  await sleep(270); if (my !== token) return; el.classList.remove('top'); if (m.promo) el.querySelector('img').src = art(`ch-${me}${m.promo}`);
  const st = settle();
  busy = false; if (!['play', 'check'].includes(st)) return finish(st);
  if (st === 'check') { sound.play('notify', { vol: 0.4 }); haptic.note('warning'); }
  draw(); save(); if (FOES[g.foe]?.depth && g.s.turn === 'b') bot();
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
  g.over = true; draw(); if (isNet()) return P.send({ t: 'c_end', st, n: g.log.length }); save(); const win = g.s.turn === 'b', two = g.foe === 'two', my = token, turns = Math.ceil(g.s.ply / 2); let a = {};
  if (st === 'mate' && win && !two) { const all = await bests(); a = await saveBest('chess', (all.chess || 0) + 1); await saveBest(`chess:${g.foe}`, turns, true); }
  await sleep(700); if (my !== token) return; const mate = st === 'mate';
  const why = { stalemate: 'Пат: ходить некуда, но и шаха нет', fifty: 'Пятьдесят ходов без взятий', repeat: 'Позиция повторилась три раза', material: 'Фигур для мата не осталось' }[st];
  result({ icon: mate ? (win ? 'ch-wk' : 'ch-bk') : 'star', title: !mate ? 'Ничья' : two ? (win ? 'Мат! Победили белые' : 'Мат! Победили синие') : win ? 'Мат! Ты победил' : 'Мат. В этот раз не вышло', sub: mate ? (two ? 'Реванш?' : win ? `${FOES[g.foe].name} сдаётся` : 'Кнопка возврата хода помогает искать ошибки') : why, lose: mate && !two && !win,
    stats: [[turns, 'ходов'], ...(two ? [] : [[a.best ?? (await bests()).chess ?? 0, 'побед всего']])], buttons: [{ text: 'Ещё партию', cls: 'btn-primary', onClick: () => { cfg.kind = g.kind; cfg.foe = g.foe; begin(); } }, { text: 'Сменить соперника', onClick: menu }] });
}
$('#board').addEventListener('click', async e => {
  const q = e.target.closest('.sq'); if (!q || busy || !g || g.over || g.s.turn !== mine()) return; const i = +q.dataset.i, s = g.s, p = s.b[i], me = s.turn; hint = null;
  if (cast === 'ice' || cast === 'shield') { if (!targets().includes(i)) { cast = null; return draw(); } snap(); tell({ k: cast, sq: i }); g.s = cast === 'ice' ? E.castIce(s, i) : E.castShield(s, i); g.left[me][cast] = 0; g.note = cast === 'ice' ? 'Заморожено! Теперь ходи' : 'Щит стоит. Теперь ходи'; cast = null; sound.play('rotate'); haptic.impact('medium'); draw(); save(); return; }
  const list = options().filter(m => m.to === i);
  if (list.length) { let m = list[0]; if (m.promo) { const my = token, t = await askPromo(me); if (my !== token || !g || g.over) return; m = list.find(x => x.promo === t); } snap(); tell({ k: 'move', from: m.from, to: m.to, promo: m.promo || null, jump: !!m.jump }); if (m.jump) g.left[me].jump = 0; chain = go(m); return; }
  if (sel != null && !cast && p?.[0] !== me) { const w = E.why(s, sel, i); if (w) return refuse(w); }
  if (p && p[0] === me && !(cast === 'jump' && p[1] === 'k')) { if (E.frozen(s, i)) { g.note = 'Эта фигура во льду'; sel = null; sound.play('error', { vol: 0.4 }); } else { sel = sel === i ? null : i; g.note = ''; sound.play('click', { vol: 0.5 }); haptic.tap(); if (sel != null && !cast && E.inCheck(s)) { const all = E.moves(s).map(m => m.from); if (!all.includes(i)) { hint = { s, help: all }; g.note = 'Тебе шах! Ходить могут только эти фигуры'; } } } } else { g.note = ''; sel = null; cast = null; }
  draw();
});
$('#magic').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; cast = cast === b.dataset.m ? null : b.dataset.m; sel = null; g.note = ''; sound.play('toggle'); haptic.tap(); draw(); });
$('#btnUndo').addEventListener('click', () => { if (!g.undo.length || busy) return; closeResult(); token++; Object.assign(g, JSON.parse(g.undo.pop()), { over: false, note: '' }); sel = cast = null; sound.play('back'); build(); draw(); save(); });
$('#btnNew').addEventListener('click', async () => { if (isNet()) { if (g.over) { P.leave(); lobby(); } else if (await confirmBox('Сдаться?')) P.send({ t: 'c_resign' }); return; } if (g.s.ply > 1 && !g.over && !(await confirmBox('Закончить эту партию?'))) return; g.over = true; save(); menu(); });
$('#kind').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { cfg.kind = b.dataset.k; sound.play('toggle'); menu(); } });
$('#foes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { cfg.foe = b.dataset.k; sound.play('toggle'); menu(); } });
$('#btnStart').addEventListener('click', () => { try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (e) { /* приватный режим */ } sound.play('confirm'); begin(); });
$('#btnResume').addEventListener('click', () => { try { const q = JSON.parse(localStorage.getItem(SAVE)); sound.play('confirm'); begin(q); } catch (e) { menu(); } });

// ---------- по сети ----------
const P = new Party('chess'), KIND = { magic: 'С магией', classic: 'Классика' }; let chain = Promise.resolve();
const OPT = { pic: 'ch-wk', title: 'Шахматы онлайн', get text() { return `${KIND[cfg.kind]}, по 10 минут каждому. Кто играет белыми, решит случай.`; }, rival: 'Случайный соперник', invite: 'Сыграем в шахматы?', faces: ['ch-wk', 'ch-bk'], opt: () => cfg.kind, out: () => lobby() };
const foeName = () => P.name(1 - P.me), same = (a, b) => JSON.stringify(a) === JSON.stringify(b), bye = () => document.querySelectorAll('.modal').forEach(m => m.remove());
function lobby() { closeResult(); bye(); token++; g = null; busy = false; show('net'); entry($('#net'), P, OPT); }
function tell(d) { if (!isNet()) return; P.send({ t: 'c_act', n: g.log.length, d }); g.log.push(d); }
const find = d => (d.jump ? (g.kind === 'magic' && g.left[g.s.turn].jump && E.jumps(g.s, d.from).find(m => m.to === d.to)) : E.moves(g.s).find(m => m.from === d.from && m.to === d.to && (m.promo || null) === (d.promo || null)));
function enchant(d) { const c = g.s.turn, n = g.kind === 'magic' && g.left[c][d.k] && (d.k === 'ice' ? E.castIce(g.s, d.sq) : E.castShield(g.s, d.sq)); if (!n) return false; g.s = n; g.left[c][d.k] = 0; return true; }
const broken = () => { g.over = true; P.send({ t: 'c_end', st: 'bad', n: g.log.length }); };
// вся партия с сервера: начало, реванш или возвращение после обрыва
function table(m) {
  const me = m.white === P.me ? 'w' : 'b';
  if (isNet() && !g.over && g.me === me && m.log.length <= g.log.length && m.log.every((d, i) => same(d, g.log[i]))) { g.log.slice(m.log.length).forEach((d, i) => P.send({ t: 'c_act', n: m.log.length + i, d })); time(m); return draw(); } // связь моргнула: досылаем то, что не дошло
  closeResult(); bye(); token++; chain = Promise.resolve(); g = Object.assign(fresh(m.opt, 'net'), { me, white: m.white, log: [], says: {}, offer: m.offer, away: false }); time(m); sel = cast = null; busy = false; let st = 'play';
  for (const d of m.log) {
    g.log.push(d); if (d.k !== 'move') { if (!enchant(d)) return broken(); continue; }
    const q = find(d), c = g.s.turn; if (!q) return broken(); if (q.jump) g.left[c].jump = 0; if (q.cap) { g.took[c].push(q.cap); g.took[c].sort((a, b) => E.VAL[b[1]] - E.VAL[a[1]]); } g.s = E.make(g.s, q); g.hist.push(E.key(g.s)); g.last = [q.from, q.to]; st = settle();
  }
  g.note = m.log.length ? '' : me === 'w' ? 'Ты играешь белыми, начинай' : 'Ты играешь синими, первый ход за белыми'; show('game'); $('#magic').hidden = g.kind !== 'magic'; offer(); build(); draw(); if (!m.log.length) sound.play('notify', { vol: 0.5 }); if (!['play', 'check'].includes(st)) finish(st);
}
async function act(d) {
  const p = g.s.b[d.k === 'move' ? d.from : d.sq], c = g.s.turn;
  if (d.k !== 'move') { if (!enchant(d)) return broken(); sound.play('rotate'); haptic.impact('medium'); g.note = `${foeName()}: ${d.k === 'ice' ? 'заморозка, лёд на' : 'щит на'} ${{ p: 'пешке', n: 'коне', b: 'слоне', r: 'ладье', q: 'ферзе' }[p[1]]}`; draw(); return sleep(800); }
  const m = find(d); if (!m) return broken(); if (m.jump) g.left[c].jump = 0; sel = cast = null; await go(m); if (m.jump && g && !g.over) { g.note = `${foeName()}: прыжок! Переставляет ${NAMES[p[1]]}`; draw(); }
}
const time = m => { g.clk = { left: m.clock, turn: m.turn, at: performance.now() }; };
function clocks() {
  if (!isNet() || !g.clk) return; document.querySelectorAll('.clk').forEach(el => { const i = el.dataset.c === 'w' ? g.white : 1 - g.white, v = Math.max(0, g.clk.left[i] - (g.clk.turn === i && !g.over ? (performance.now() - g.clk.at) / 1000 : 0)), t = Math.ceil(v); el.textContent = `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`; el.classList.toggle('low', v < 30); });
}
setInterval(clocks, 200);
function offer() { const b = $('#btnDraw'), his = g.offer != null && g.offer !== P.me; b.classList.toggle('ask', his); b.textContent = his ? 'Принять ничью' : g.offer != null ? 'Предложено' : 'Ничья'; b.disabled = g.offer === P.me; }
$('#btnDraw').addEventListener('click', () => { if (!isNet() || g.over) return; sound.play('click'); if (g.offer == null) { g.note = 'Предложение ничьей отправлено'; draw(); } P.send({ t: 'c_draw' }); });
P.on({
  p_room(r) {
    if (r.phase === 'wait') { closeResult(); g = null; show('net'); return waiting($('#net'), P, OPT); }
    if (r.phase === 'play') { if (isNet()) { const off = !r.players.find(p => p.i !== r.you)?.on; if (off !== g.away) { g.away = off; draw(); } } return; }
    if (!isNet()) { P.leave(); return lobby(); }
    if (g.shown) return rematchState(P); g.over = g.shown = true; bye(); const my = token; chain.then(() => { if (my === token) ending(P.room); });
  },
  c_all: table,
  c_act(m) {
    if (!isNet() || g.over) return; time(m); if (m.d.k === 'move' && g.offer != null) { g.offer = null; offer(); } if (m.n < g.log.length) return clocks(); if (m.n > g.log.length) return P.send({ t: 'c_sync' });
    g.log.push(m.d); const my = token; chain = chain.then(() => (my === token ? act(m.d) : null)).catch(e => console.error(e));
  },
  c_draw(m) { if (!isNet()) return; g.offer = m.by; offer(); if (m.by !== P.me) { g.note = `${foeName()} предлагает ничью`; draw(); sound.play('notify', { vol: 0.5 }); haptic.note('warning'); } },
  p_closed(m) { if (screen !== 'menu') lobby(); toast({ expired: 'Комната закрылась', elsewhere: 'Игра открыта в другом окне' }[m.reason] || 'Эта партия уже закончилась'); },
  link(m) { if (!m.on && P.room) toast('Связь пропала, возвращаемся'); }, fail(m) { toast(m.text); if (screen === 'load') menu(); }, p_error() { if (screen === 'load') lobby(); },
});
async function ending(r) {
  if (!r?.result || !isNet()) return; draw(); const { win, why } = r.result, my = token, good = win === r.you, tie = win == null; if (why === 'mate') await sleep(700); if (good && ['mate', 'time', 'resign'].includes(why)) await saveBest('chess', ((await bests()).chess || 0) + 1); if (my !== token) return;
  const [title, sub] = tie ? [why === 'bad' ? 'Партия остановлена' : 'Ничья', { stalemate: 'Пат: ходить некуда, но и шаха нет', fifty: 'Пятьдесят ходов без взятий', repeat: 'Позиция повторилась три раза', material: 'Фигур для мата не осталось', agreed: 'Договорились миром', bad: 'Телефоны не сошлись в правилах' }[why] || ''] : { mate: good ? ['Мат! Победа за тобой', `${foeName()} признаёт поражение`] : ['Мат. В этот раз не вышло', 'Реванш всё исправит'], time: good ? ['Победа по времени', 'У соперника кончились минуты'] : ['Время вышло', 'Следующую партию играй быстрее'], resign: good ? ['Соперник сдаётся', 'Победа за тобой'] : ['Партия сдана', 'Реванш всё исправит'], left: ['Соперник вышел', 'Победа засчитана тебе'] }[why];
  result({ icon: tie ? 'star' : `ch-${(win === g.white ? 'w' : 'b')}k`, title, sub, lose: !tie && !good, stats: [[Math.ceil(g.s.ply / 2), 'ходов'], [(await bests()).chess ?? 0, 'побед всего']], buttons: rematch(P, lobby) }); rematchState(P);
}
phrases(P, $('#btnSay'), (i, text) => { if (!isNet()) return; const c = i === P.me ? g.me : g.me === 'w' ? 'b' : 'w', q = g; g.says[c] = text; draw(); setTimeout(() => { if (g === q && g.says[c] === text) { g.says[c] = null; draw(); } }, 2600); });
$('#btnNet').addEventListener('click', () => { try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (e) { /* приватный режим */ } sound.play('confirm'); lobby(); });

async function back() {
  if (screen === 'menu' || screen === 'load') { P.close(); return toHub(); }
  if (isNet() && !g.over && !(await confirmBox('Выйти из партии? Сопернику засчитают победу.'))) return;
  sound.play('back'); if (P.room) { P.leave(); return lobby(); } save(); menu();
}
$('#btnBack').addEventListener('click', back);

initPage({ back });
menu(); if (P.enter()) { show('load'); $('#net').hidden = false; $('#net').innerHTML = `<div class="center">${img('ch-wk', 'pic wob')}<h2>Подключаемся</h2></div>`; }
window.__game = { P, get g() { return g; }, get busy() { return busy; }, get screen() { return screen; }, E };
