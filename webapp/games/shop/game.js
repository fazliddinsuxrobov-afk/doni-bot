// «Магазин»: утром закупаешь товар, днём обслуживаешь покупателей, вечером считаешь выручку.
import { $, sound, haptic, img, art, esc, icon, initPage, toHub, result, closeResult, saveBest, pick, rand, toast, confirmBox } from '../../core/core.js';

// закупка, продажа, цена открытия товара
const ITEMS = { ball: ['Шарик', 4, 8, 0], cane: ['Леденец', 3, 6, 0], candle: ['Свеча', 6, 12, 0], mitten: ['Варежки', 8, 15, 0], sock: ['Носок', 7, 14, 70], bell: ['Колокольчик', 12, 22, 130], star: ['Звезда', 15, 28, 220], hat: ['Шапка', 18, 34, 340], gift: ['Подарок', 30, 56, 520], tree: ['Ёлка', 60, 110, 900] };
const UPS = { place: ['Прилавок', 'Больше покупателей сразу', [120, 320]], ad: ['Реклама', 'Покупатели приходят чаще', [90, 240, 600]], lights: ['Гирлянда', 'Покупатели ждут дольше', [80, 200, 500]] };
const PRICE = { low: ['Дешевле', 0.85, 1.25], mid: ['Обычные', 1, 1], high: ['Дороже', 1.25, 0.72] }, CUST = ['kid', 'snowman', 'santa', 'queen', 'imp', 'imp-fast'], SAVE = 'shop_state', DAY = 45, GOAL = 3000;
const app = $('#app'); let s = null, d = null, raf = 0, tab = 'goods'; sound.preload(['select', 'notify', 'drop']);
const fresh = () => ({ day: 1, money: 60, stock: { ball: 0, cane: 0, candle: 0, mitten: 0 }, up: { place: 0, ad: 0, lights: 0 }, price: 'mid', won: false, news: null });
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch (e) { /* приватный режим */ } }, rent = () => 8 + s.day * 4, own = () => Object.keys(ITEMS).filter(k => k in s.stock);
function news() { const k = pick(own()), n = ITEMS[k][0]; return pick([{ t: `Сегодня все ищут товар <b>«${n}»</b>.`, k, m: 4 }, { t: 'На улице <b>метель</b>: покупателей будет меньше.', flow: 0.75 }, { t: 'В городе <b>ярмарка</b>: покупателей будет больше!', flow: 1.35 }, { t: 'Обычный день. Возьми всего понемногу.' }, { t: `Соседи скупают товар <b>«${n}»</b> пачками.`, k, m: 3 }]); }
function chip() { $('#chip').hidden = false; $('#chip').innerHTML = `${icon('coin')}${Math.floor(s.money)}`; }

function morning() {
  closeResult(); cancelAnimationFrame(raf); d = null; s.news ||= news(); chip(); save(); $('#title').textContent = `День ${s.day}`; const total = Object.values(s.stock).reduce((a, b) => a + b, 0);
  const goods = Object.entries(ITEMS).map(([k, [n, buy, sell, open]]) => (k in s.stock ? `<div class="good">${img(k)}<div class="i"><b>${n}</b><small>закупка ${buy}, продажа ${Math.round(sell * PRICE[s.price][1])}</small></div><span class="n">${s.stock[k]}</span><button data-b="${k}" data-n="1" ${s.money < buy ? 'disabled' : ''}>+1</button><button data-b="${k}" data-n="5" ${s.money < buy * 5 ? 'disabled' : ''}>+5</button></div>` : `<div class="good off">${img(k)}<div class="i"><b>${n}</b><small>продажа ${sell}</small></div><button data-o="${k}" ${s.money < open ? 'disabled' : ''}>Открыть за ${open}</button></div>`)).join('');
  const ups = Object.entries(UPS).map(([k, [n, t, c]]) => `<div class="good"><div class="i"><b>${n}, ур. ${s.up[k]}</b><small>${t}</small></div>${c[s.up[k]] ? `<button data-u="${k}" ${s.money < c[s.up[k]] ? 'disabled' : ''}>Купить за ${c[s.up[k]]}</button>` : '<small>максимум</small>'}</div>`).join('');
  app.innerHTML = `<div class="news">${s.news.t} Вечером аренда: ${rent()}.</div><div class="seg" id="tabs"><button data-t="goods" class="${tab === 'goods' ? 'on' : ''}">Товар</button><button data-t="ups" class="${tab === 'ups' ? 'on' : ''}">Улучшения</button></div>${tab === 'goods' ? `<div class="goods">${goods}</div>` : `<div class="goods">${ups}</div><div class="label">Цены</div><div class="seg">${Object.entries(PRICE).map(([k, v]) => `<button data-p="${k}" class="${s.price === k ? 'on' : ''}">${v[0]}</button>`).join('')}</div><p class="hint">Дешевле: покупателей больше. Дороже: меньше, и ждут они хуже.</p><div style="height:14px"></div><button class="btn btn-second small" id="reset">Начать с нуля</button>`}<div class="foot"><button class="btn btn-primary" id="open" ${total ? '' : 'disabled'}>${total ? 'Открыть магазин' : 'Сначала купи товар'}</button></div>`;
}
app.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || d) return; const q = b.dataset;
  if (q.b) { const c = ITEMS[q.b][1] * +q.n; if (s.money < c) return; s.money -= c; s.stock[q.b] += +q.n; sound.play('drop', { vol: 0.4, rate: 1.2 }); haptic.tap(); }
  else if (q.o) { s.money -= ITEMS[q.o][3]; s.stock[q.o] = 0; sound.play('confirm'); toast(`Новый товар: ${ITEMS[q.o][0]}`); } else if (q.u) { s.money -= UPS[q.u][2][s.up[q.u]]; s.up[q.u]++; sound.play('confirm'); haptic.impact('medium'); }
  else if (q.t) { tab = q.t; sound.play('toggle'); } else if (q.p) { s.price = q.p; sound.play('toggle'); } else if (b.id === 'reset') { if (!(await confirmBox('Начать магазин заново?'))) return; s = fresh(); tab = 'goods'; } else if (b.id === 'open') return open(); else return;
  const y = scrollY; morning(); scrollTo(0, y);
});
function open() {
  sound.play('notify'); $('#title').textContent = `День ${s.day}`; const flow = (s.news.flow || 1) * PRICE[s.price][2] * (1 + s.up.ad * 0.22);
  d = { left: DAY, wait: 0.4, gap: 3.5 / flow, list: [], places: 2 + s.up.place, sold: 0, served: 0, lost: 0, tips: 0, spent: 0 };
  app.innerHTML = `<div class="timebar" id="tb"><i></i></div><div id="hall"></div><div class="counter"></div><div class="shelf">${own().map(k => `<button data-k="${k}" aria-label="${ITEMS[k][0]}">${img(k)}<span></span></button>`).join('')}</div><p class="hint">Нажимай на товар, который просят. Если товара нет, нажми на покупателя, чтобы извиниться.</p>`; document.querySelector('.page').classList.add('play');
  $('#hall').style.gridTemplateColumns = `repeat(${d.places}, 1fr)`; $('#hall').innerHTML = '<div></div>'.repeat(d.places); d.slots = Array(d.places).fill(null); shelf(); let last = performance.now(); const loop = now => { const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!d) return; step(dt); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
  document.querySelector('.shelf').onpointerdown = e => { const b = e.target.closest('button'); if (b) give(b.dataset.k, b); }; $('#hall').onpointerdown = e => { const el = e.target.closest('.cust'), c = d?.slots.find(x => x && x.el === el); if (c && !c.out) { d.lost++; sound.play('back', { vol: 0.5 }); go(c, 'mad'); } };
}
const shelf = () => document.querySelectorAll('.shelf button').forEach(b => { const n = s.stock[b.dataset.k]; b.lastElementChild.textContent = n; b.classList.toggle('empty', !n); });
function come(i) {
  const pool = own().flatMap(k => Array(s.news.k === k ? s.news.m : 1).fill(k)), n = 1 + (Math.random() < 0.45) + (s.day > 3 && Math.random() < 0.3), want = Array.from({ length: n }, () => ({ k: pick(pool), got: false })), el = document.createElement('div'); el.className = 'cust'; el.innerHTML = `<div class="wish">${want.map(w => img(w.k)).join('')}</div><div class="pat"><i></i></div>${img(pick(CUST))}`;
  const c = { i, el, want, max: (11 + n * 2.2) * (1 + s.up.lights * 0.18) * (s.price === 'high' ? 0.85 : 1), out: false }; c.t = c.max; $('#hall').replaceChild(el, $('#hall').children[i]); d.slots[i] = c;
}
function go(c, how) { c.out = true; c.el.classList.add(how); setTimeout(() => { if (!d || d.slots[c.i] !== c) return; const e = document.createElement('div'); c.el.replaceWith(e); d.slots[c.i] = null; }, how === 'ok' ? 650 : 450); }
function give(k, b) {
  if (!d) return; const c = d.slots.filter(x => x && !x.out && x.want.some(w => w.k === k && !w.got)).sort((x, y) => x.t - y.t)[0];
  if (!c || !s.stock[k]) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); sound.play('error', { vol: 0.35 }); return; }
  s.stock[k]--; const j = c.want.findIndex(w => w.k === k && !w.got); c.want[j].got = true; c.el.querySelectorAll('.wish img')[j].classList.add('got'); shelf(); haptic.tap(); sound.play('click', { vol: 0.6, rate: 1.2 });
  if (c.want.every(w => w.got)) { const sum = c.want.reduce((a, w) => a + ITEMS[w.k][2], 0) * PRICE[s.price][1], tip = c.t / c.max > 0.55 ? sum * 0.15 : 0, pay = Math.round(sum + tip); s.money += pay; d.sold += pay; d.served++; chip(); const p = document.createElement('div'); p.className = 'pay'; p.textContent = `+${pay}`; c.el.appendChild(p); sound.play('select', { vol: 0.7, rate: tip ? 1.25 : 1 }); haptic.impact('light'); go(c, 'ok'); }
}
function step(dt) {
  d.left -= dt; $('#tb i').style.transform = `scaleX(${Math.max(0, d.left / DAY)})`; $('#tb').classList.toggle('hot', d.left < 6);
  for (const c of d.slots) { if (!c || c.out) continue; c.t -= dt; const q = Math.max(0, c.t / c.max), p = c.el.querySelector('.pat'); p.firstChild.style.transform = `scaleX(${q})`; p.classList.toggle('low', q < 0.3); if (c.t <= 0) { d.lost++; sound.play('back', { vol: 0.4 }); go(c, 'mad'); } }
  d.wait -= dt; if (d.left > 0 && d.wait <= 0) { const free = d.slots.findIndex(x => !x); if (free >= 0) { come(free); d.wait = d.gap * rand(0.7, 1.3); } }
  const stock = Object.values(s.stock).some(Boolean); if ((d.left <= 0 && d.slots.every(x => !x)) || d.left < -14 || (!stock && !d.ending)) { if (!stock && d.left > 0) { d.ending = true; toast('Товар закончился, закрываемся'); setTimeout(evening, 900); d.left = 0; return; } if (!d.ending) evening(); }
}
async function evening() {
  if (!d) return; const q = d, r = rent(); d = null; cancelAnimationFrame(raf); s.money -= r; const day = s.day; s.day++; s.news = null; const broke = s.money < 3 && !Object.values(s.stock).some(Boolean); document.querySelector('.page').classList.remove('play'); chip();
  const { record, best } = await saveBest('shop', Math.floor(s.money)); const goal = !s.won && s.money >= GOAL; if (goal) s.won = true; if (broke) s = fresh(); save(); morning();
  result({ icon: broke ? 'sock' : goal ? 'tree' : q.lost > q.served ? 'candle' : 'gift', title: broke ? 'Магазин разорился' : goal ? 'Теперь это торговый дом!' : `День ${day} закончен`, sub: broke ? 'Денег на товар не осталось. Начнём сначала?' : goal ? `Ты заработал ${GOAL} монет. Можно торговать дальше.` : q.lost > q.served ? 'Многие ушли без покупок. Возьми больше разного товара.' : 'Покупатели довольны', lose: broke, record: record && !broke && day > 3,
    stats: [[`+${q.sold}`, 'выручка'], [`−${r}`, 'аренда'], [`${q.served} / ${q.lost}`, 'купили / ушли']], buttons: [{ text: broke ? 'Начать заново' : 'Следующий день', cls: 'btn-primary', onClick: closeResult }, { text: 'Все игры', onClick: toHub }] });
}
$('#btnBack').addEventListener('click', () => toHub()); initPage({ music: 'music_menu' });
try { s = JSON.parse(localStorage.getItem(SAVE)); } catch (e) { s = null; } if (!s?.stock) s = fresh(); morning();
window.__game = { get s() { return s; }, get d() { return d; }, ITEMS };
