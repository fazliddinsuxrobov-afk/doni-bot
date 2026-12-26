// «Подарок на нитке»: разрежь нитки в нужный момент, чтобы подарок попал в мешок.
import { $, sound, haptic, initPage, toHub, result, closeResult, saveBest, store, art, plural, confetti } from '../../core/core.js';
import { stage, pics, sprite, particles } from '../../core/stage.js';
import { W, H, DT, create, step, swipe, snip, taps, tap, iceAt, sackAt, magAt, gunDeg, shut, CRACK } from './sim.js';
import { LEVELS } from './levels.js';
import { GIFTS, BAGS } from './skins.js';

// главы по 20 уровней: название, что нового, цвета комнаты (стена, рисунок, свет, пол, край пола), рисунок на обоях, подсказка на первом уровне
const CH = [
  ['Мастерская', 'Разрежь нитку, чтобы подарок упал в мешок. Звёзды собирай по пути.', '#2c1a1a', '255,214,160', '245,171,69', '#4a2f24', '#6a4431', 'stripe', 'Проведи по нитке'],
  ['Барабаны', 'Подарок отскакивает от барабана.', '#16291f', '190,240,205', '120,210,150', '#26412f', '#3a6147', 'stripe', 'Барабан подбросит подарок'],
  ['Пузыри', 'Пузырь поднимает подарок вверх. Нажми на него, чтобы лопнул.', '#152338', '180,215,255', '110,170,240', '#24395a', '#365480', 'stripe', 'Нажми на пузырь, чтобы лопнул'],
  ['Всё в движении', 'Сосульки и мешок теперь ездят.', '#291a33', '230,190,255', '190,130,235', '#40294f', '#5f3f74', 'stripe', 'Сосульки теперь ездят'],
  ['Новогодняя ночь', 'Всё сразу. Самые трудные уровни первой части.', '#101424', '255,214,160', '245,171,69', '#2b2338', '#453a58', 'stripe'],
  ['Горки', 'Подарок скользит по дощечке, куда она наклонена.', '#2a1f14', '255,220,150', '250,190,90', '#4b3620', '#6d5030', 'plank', 'Подарок съедет по дощечке'],
  ['Резинки', 'Резинка растягивается и подбрасывает подарок.', '#12282a', '170,240,230', '90,210,200', '#1e4144', '#2f6266', 'zig', 'Режь, когда подарок взлетает'],
  ['Порталы', 'Влетел в один, вылетел из другого по стрелке.', '#1a1838', '200,190,255', '140,120,255', '#2c2a58', '#443f80', 'dot', 'Портал перенесёт подарок'],
  ['Зимний аттракцион', 'Горки, резинки, барабаны и порталы вместе.', '#31181f', '255,190,190', '255,130,120', '#532a33', '#793f4b', 'check'],
  ['Колокольчики', 'Мешок завязан, пока не позвонишь в колокольчик.', '#2d2412', '255,230,150', '255,205,80', '#4e3f1e', '#73602f', 'diamond', 'Сначала задень колокольчик'],
  ['Катушки на рельсах', 'Катушка ездит и качает нитку.', '#1b2430', '190,215,240', '150,190,230', '#2f3d50', '#475a74', 'plank', 'Катушка ездит, лови момент'],
  ['Хрупкий лёд', 'Льдинка держит подарок совсем недолго.', '#10283a', '180,230,255', '120,210,255', '#1c4460', '#2d668c', 'flake', 'Льдинка скоро треснет'],
  ['Снежная почта', 'Колокольчики, порталы и лёд вместе.', '#1f2a24', '210,240,210', '160,220,170', '#33463b', '#4d6757', 'check'],
  ['Сквозняк', 'Вентилятор с лампочкой включается и выключается нажатием.', '#142a30', '180,235,240', '110,200,215', '#23464f', '#366873', 'zig', 'Нажми на вентилятор'],
  ['Пушки', 'Нажми на пушку, когда дуло смотрит куда нужно.', '#2b1616', '255,190,160', '255,140,90', '#4a2727', '#6e3b39', 'star', 'Нажми на пушку, она выстрелит'],
  ['Магниты', 'Нажми на магнит, и он отпустит или поймает подарок.', '#2a1527', '255,180,225', '240,110,180', '#472641', '#683a60', 'diamond', 'Нажми на магнит, он отпустит'],
  ['Подъёмный кран', 'Магнит ездит по рельсе и возит подарок.', '#2b2415', '255,215,140', '240,180,70', '#493d25', '#6c5b38', 'brick', 'Магнит возит подарок'],
  ['Вверх ногами', 'Кнопка со стрелкой переворачивает всё: подарок падает вверх.', '#1c1636', '215,190,255', '170,120,255', '#2f2657', '#483b80', 'dot', 'Нажми на стрелку, и всё перевернётся'],
  ['Цирк', 'Пушки, порталы и полёты вверх ногами.', '#33141d', '255,205,150', '255,160,80', '#57242f', '#7f3745', 'stripe'],
  ['Мастерская механика', 'Рельсы, магниты и вентиляторы с кнопкой.', '#1c2326', '200,220,220', '150,195,200', '#303b40', '#48575d', 'brick'],
  ['Ледяная пещера', 'Хрупкий лёд и сосульки на каждом шагу.', '#0c2233', '160,225,255', '90,190,255', '#163b57', '#245a80', 'flake'],
  ['Фабрика игрушек', 'Горки ведут от машины к машине.', '#23301b', '220,240,170', '180,215,100', '#3b4f2d', '#577443', 'plank'],
  ['Полярная ночь', 'Пузыри, магниты и тяжесть наоборот.', '#0b1f24', '150,240,210', '80,225,180', '#15373f', '#22555f', 'star'],
  ['Часовая башня', 'Всё ездит, лови нужную секунду.', '#241c12', '240,205,150', '225,170,90', '#403321', '#5f4c32', 'diamond'],
  ['Большой финал', 'Все предметы сразу. Самые трудные уровни.', '#1a1016', '255,214,160', '255,190,90', '#38222d', '#573647', 'fir'],
], PART = 20, AHEAD = 3; // в каждой главе открыты пройденные и ещё три следующих
const KEY = 'rope_stars', S = stage($('#game'), { w: W, h: H }), IMG = pics(['star', 'fan', 'bell', 'magnet', 'mortar']), fx = particles();
let done = [], n = -1, s = null, acc = 0, t = 0, trail = [], finger = null, press = null, shake = 0, squash = 0, ending = false, open = -1, paper = null;
sound.preload(['select', 'drop', 'hit', 'rotate', 'splash', 'toggle', 'fire', 'notify']);

// ---------- магазин: скины за звёзды ----------
// потраченное считаем отдельно, поэтому рейтинг от покупок не меняется
const LOOK = 'rope_skins', ALL = { g: GIFTS, b: BAGS }, own = new Set(), look = { g: GIFTS[0], b: BAGS[0] }, pic = {};
let shop = false, tab = 'g', fit = { ...look }; // fit — что сейчас примеряем
const id = (k, x) => `${k}:${x.id}`, has = (k, x) => !x.price || own.has(id(k, x)), total = () => done.reduce((a, v) => a + (v || 0), 0);
const purse = () => Math.max(0, total() - Object.entries(ALL).reduce((q, [k, a]) => q + a.reduce((z, x) => z + (has(k, x) ? x.price : 0), 0), 0)), usual = () => !look.g.price && !look.b.price;
const stars = n => plural(n, 'звезда', 'звезды', 'звёзд');
function wear() { for (const k of ['g', 'b']) if (pic[k]?.id !== look[k].id) { pic[k] = new Image(); pic[k].id = look[k].id; pic[k].src = art(look[k].art); } }
const keep = () => store.set(LOOK, JSON.stringify({ own: [...own], g: look.g.id, b: look.b.id }));
function recall(v) { try { const q = JSON.parse(v || '{}') || {}; (q.own || []).forEach(x => own.add(x)); for (const k of ['g', 'b']) { const x = ALL[k].find(y => y.id === q[k]); if (x && has(k, x)) look[k] = x; } } catch (e) { /* испорчено — остаётся обычный вид */ } wear(); }
function shopButton() {
  const n = purse(), left = Object.entries(ALL).flatMap(([k, a]) => a.filter(x => !has(k, x)).map(x => x.price)), can = left.some(p => p <= n);
  $('#btnShop').innerHTML = `<span class="pair"><img src="${art(look.b.art)}" alt=""><img src="${art(look.g.art)}" alt=""></span><span class="t"><b>Магазин</b><small>${!left.length ? 'Все скины твои' : can ? 'Хватает на новый скин' : `Ещё ${stars(Math.min(...left) - n)} до скина`}</small></span><em>${n}<img src="${art('star')}" alt="звёзд"></em>`;
}
function openShop() { shop = true; fit = { ...look }; $('#menu').hidden = $('#btnShop').hidden = true; $('#shop').hidden = false; $('#title').textContent = 'Магазин'; shelves(); $('#goods').scrollTop = 0; }
function shelves() {
  $('#purse').innerHTML = `${purse()}<img src="${art('star')}" alt="звёзд">`; document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.k === tab); b.setAttribute('aria-pressed', b.dataset.k === tab); });
  $('#goods').innerHTML = ALL[tab].map(x => { const mine = has(tab, x), worn = look[tab] === x; return `<button data-id="${x.id}" class="${worn ? 'worn' : ''}${fit[tab] === x ? ' fit' : ''}${!mine && x.price > purse() ? ' far' : ''}"><img src="${art(x.art)}" alt="" loading="lazy" draggable="false"><b>${x.name}</b><small>${worn ? 'Выбрано' : mine ? 'Куплено' : `${x.price}<img src="${art('star')}" alt="звёзд">`}</small></button>`; }).join(''); fitting();
}
// примерка: выбранное качается на нитке над тем, что ловит
function fitting(drop = false) {
  const { g, b } = fit, x = fit[tab], n = purse(), mine = has(tab, x), B = $('#btnBuy'), Z = 1.3, box = $('#try'); box.className = 'try';
  box.innerHTML = `<div class="swing"><i></i><img src="${art(g.art)}" alt="${g.name}" style="width:${g.size * Z}px;margin-left:${-g.size * Z / 2}px"></div><img class="bag" src="${art(b.art)}" alt="${b.name}" style="width:${b.size * Z}px;margin-left:${-(b.size / 2 + (b.lid[2] || 0)) * Z}px;bottom:${22 - b.size * Z * 0.09}px">`;
  if (drop) { void box.offsetWidth; box.classList.add('drop'); }
  B.disabled = mine || x.price > n; B.innerHTML = mine ? 'Выбрано' : x.price > n ? `Не хватает: ${stars(x.price - n)}` : `Купить за ${x.price}<img src="${art('star')}" alt="звёзд">`;
}
function take(x) { look[tab] = fit[tab] = x; wear(); keep(); }
function buy() {
  const x = fit[tab]; if (has(tab, x) || x.price > purse()) return;
  own.add(id(tab, x)); take(x); sound.play('win', { vol: 0.5 }); haptic.note('success'); confetti(40); const y = $('#goods').scrollTop; shelves(); $('#goods').scrollTop = y; fitting(true);
}

function menu() {
  shop = false; $('#shop').hidden = true; $('#btnShop').hidden = false; shopButton();
  const from = n; n = -1; s = null; closeResult();
  $('#game').hidden = true; $('#btnAgain').hidden = true; $('#menu').hidden = false; $('#title').textContent = 'Подарок на нитке';
  const next = Math.max(0, LEVELS.findIndex((_, i) => done[i] == null)); open = ((from >= 0 ? from : next) / PART) | 0; list(next);
  document.querySelector(`#levels [data-i="${from >= 0 ? from : next}"]`)?.scrollIntoView({ block: 'center' });
}
// список глав; раскрыта одна
function list(next = Math.max(0, LEVELS.findIndex((_, i) => done[i] == null))) {
  $('#levels').innerHTML = CH.map(([name, tip, , , light], c) => {
    const ids = LEVELS.slice(c * PART, (c + 1) * PART).map((_, k) => c * PART + k), got = ids.reduce((q, i) => q + (done[i] || 0), 0), on = c === open; let gaps = 0;
    const cell = i => { const free = done[i] != null || gaps++ < AHEAD; return `<button data-i="${i}" class="${i === next ? 'now' : ''}" ${free ? '' : 'disabled'}><b>${i + 1}</b><span>${done[i] != null ? [1, 2, 3].map(k => `<img src="${art('star')}" class="${k <= done[i] ? 'on' : ''}" alt="">`).join('') : ''}</span></button>`; };
    return `<section class="${on ? 'on' : ''}" style="--c:${light}"><button class="part" data-c="${c}" aria-expanded="${on}"><b>${name}</b><small>${ids[0] + 1}–${ids.at(-1) + 1}</small><em>${got} из ${ids.length * 3}</em></button>${on ? `<p>${tip}</p><div class="levels">${ids.map(cell).join('')}</div>` : ''}</section>`;
  }).join('');
}
function play(i) {
  closeResult(); n = i; s = create(LEVELS[i]); acc = 0; trail = []; ending = false; squash = 0; fx.clear(); press = null; paper = wall((i / PART) | 0);
  $('#menu').hidden = $('#btnShop').hidden = true; $('#game').hidden = false; $('#btnAgain').hidden = false; $('#title').textContent = `Уровень ${i + 1}`; S.fit();
}
const EV = {
  star(st) { fx.burst(st.x, st.y, ['#ffd27a', '#fff3cf', '#f5ab45'], 14, 170, 4); sound.play('select', { vol: 0.7, rate: 1 + s.got * 0.12 }); haptic.impact('light'); },
  pad(p) { sound.play('drop', { vol: 0.55, rate: 1.25 }); haptic.impact('light'); fx.burst(p.x, p.y, ['#f3e6cf', '#e9b44c'], 6, 110, 3, 0.35); },
  bubble() { sound.play('rotate', { vol: 0.5, rate: 1.4 }); haptic.tap(); },
  port(p) { sound.play('rotate', { vol: 0.5, rate: 1.7 }); haptic.impact('light'); fx.burst(p.x, p.y, ['#8fd0ff', '#fff'], 10, 150, 3, 0.4); fx.burst(p.x2, p.y2, ['#ffc27a', '#fff'], 14, 190, 3, 0.45); },
  bell(b) { sound.play('notify', { vol: 0.45, rate: 1.3 }); haptic.impact('light'); fx.burst(b.x, b.y, ['#ffd27a', '#fff3cf'], 16, 170, 3.5, 0.5); if (!shut(s)) squash = 0.8; },
  ramp() { sound.play('drop', { vol: 0.3, rate: 1.1 }); },
  crack(q) { sound.play('click', { vol: 0.5, rate: 0.8 }); haptic.impact('light'); fx.burst(q.x, q.y, ['#e8f7ff', '#a9d8f2'], 8, 90, 2.5, 0.4); },
  crash(q) { sound.play('splash', { vol: 0.35, rate: 1.5 }); for (const k of [-0.3, 0, 0.3]) fx.burst(q.x + q.w * k, q.y, ['#e8f7ff', '#a9d8f2', '#6fb4dc'], 9, 150, 4, 0.6); },
  gun() { sound.play('drop', { vol: 0.5, rate: 0.85 }); haptic.impact('light'); },
  mag() { sound.play('click', { vol: 0.5, rate: 0.7 }); haptic.tap(); },
  hook() { sound.play('rotate', { vol: 0.6 }); haptic.tap(); },
  broke() { fx.burst(s.gift.x, s.gift.y, look.g.bits, 30, 260, 5, 0.9); shake = 0.3; sound.play('hit', { vol: 0.6 }); haptic.impact('heavy'); fail(usual() ? 'Подарок разбился' : `${look.g.name}: авария`, 'Сосульки острые, лучше их облететь'); },
  lost() { sound.play('drop', { vol: 0.5, rate: 0.7 }); s.why === 'shut' ? fail(usual() ? 'Мешок ещё завязан' : 'Ещё закрыто', 'Сначала задень все колокольчики') : fail(usual() ? 'Мимо мешка' : 'Мимо', 'Попробуй чуть раньше или позже'); },
  win() { squash = 1; const [sx, sy] = sackAt(s.L, s.t); fx.burst(sx, sy - 40, look.b.bits, 26, 230, 4, 0.8); sound.play('confirm'); finish(); },
};
function fail(title, sub) {
  if (ending) return; ending = true; const at = n;
  setTimeout(() => { if (n !== at || !ending) return; result({ icon: look.g.art, title, sub, lose: true, buttons: [{ text: 'Ещё раз', cls: 'btn-primary', onClick: () => play(at) }, { text: 'Уровни', onClick: menu }] }); }, 600);
}
function finish() {
  if (ending) return; ending = true; const at = n, got = s.got;
  const record = done[at] != null && got > done[at]; done[at] = Math.max(done[at] ?? 0, got); store.set(KEY, JSON.stringify(done));
  const sum = total(); saveBest('rope', sum);
  setTimeout(() => {
    if (n !== at || !ending) return; const last = at === LEVELS.length - 1;
    result({ icon: got === 3 ? 'star' : look.b.art, title: sum === LEVELS.length * 3 ? 'Собраны все звёзды!' : last ? 'Последний уровень пройден!' : usual() ? 'Подарок в мешке!' : 'Точно в цель!', sub: got === 3 ? 'Собраны все три звезды' : 'Можно вернуться за остальными звёздами', record, stats: [[`${got}/3`, 'звёзды'], [sum, 'всего'], [purse(), 'на скины']],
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
  const L = s.L, w = S.right - S.left, h = S.bottom - S.top, [, , , , light, floor, rim, , tip] = CH[(n / PART) | 0];
  c.fillStyle = paper; c.fillRect(S.left, S.top, w, h);
  const g = c.createRadialGradient(W / 2, S.top, 20, W / 2, S.top, 480); g.addColorStop(0, `rgba(${light},.26)`); g.addColorStop(1, `rgba(${light},0)`); c.fillStyle = g; c.fillRect(S.left, S.top, w, h);
  if (s.gs < 0) upside(c, light);
  if (shake) c.translate((Math.random() - 0.5) * 12 * shake * 3, (Math.random() - 0.5) * 12 * shake * 3);
  // пол
  c.fillStyle = floor; c.fillRect(S.left, 604, w, S.bottom - 604 + 20); c.fillStyle = rim; c.fillRect(S.left, 604, w, 5);
  for (const r of s.ropes) if (r.mv) track(c, r.mv[0] - r.mv[2], r.mv[1] - r.mv[3], r.mv[0] + r.mv[2], r.mv[1] + r.mv[3], '#e9b44c');
  for (const { m } of s.mags) if (m[6]) track(c, m[0] - m[4], m[1] - m[5], m[0] + m[4], m[1] + m[5], '#ff8fb0');
  for (const p of s.ports) portal(c, p, s.ports.indexOf(p));
  const [sx, sy] = sackAt(L, s.t); if (sy < 590) shelf(c, L.sack[0], sy + 14, 52 + (L.sack[2] || 0)); if (L.sack[2]) track(c, L.sack[0] - L.sack[2], sy + 17, L.sack[0] + L.sack[2], sy + 17, '#e9b44c');
  for (const i of L.ice || []) if (i[5]) track(c, i[0] - i[3], i[1] - i[4], i[0] + i[3], i[1] + i[4], '#bfe0f7');
  for (const { f, on } of s.fans) {
    const [x, y, dx, dy, len, , knob] = f;
    if (!on) { c.globalAlpha = 0.6; sprite(c, IMG.fan, x, y, 58); c.globalAlpha = 1; lampOf(c, x, y, false); continue; }
    c.strokeStyle = '#cfe4ff'; c.lineCap = 'round'; c.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const q = ((t * 0.9 + i / 9) % 1), o = ((i * 37) % 60) - 30, a = q * len, b = a + 20; c.globalAlpha = 0.45 * Math.sin(q * Math.PI); c.beginPath(); c.moveTo(x + dx * a - dy * o, y + dy * a + dx * o); c.lineTo(x + dx * b - dy * o, y + dy * b + dx * o); c.stroke(); }
    c.globalAlpha = 1; sprite(c, IMG.fan, x, y, 58, dx ? Math.atan2(dy, dx) * 0.15 : 0); if (knob) lampOf(c, x, y, true);
  }
  for (const it of L.ice || []) { const [x, y, iw] = iceAt(it, s.t);
    const k = Math.max(2, Math.round(iw / 18)), q = iw / k; const ig = c.createLinearGradient(0, y - 10, 0, y + 16); ig.addColorStop(0, '#e6f4ff'); ig.addColorStop(1, '#5f9fd0'); c.fillStyle = ig;
    c.beginPath(); c.moveTo(x - iw / 2, y + 4); for (let i = 0; i < k; i++) { const a = x - iw / 2 + i * q; c.lineTo(a + q / 2, y - 15 - (i % 2) * 4); c.lineTo(a + q, y + 4); } for (let i = k; i > 0; i--) { const a = x - iw / 2 + i * q; c.lineTo(a - q / 2, y + 17 + (i % 2) * 4); c.lineTo(a - q, y + 4); } c.fill();
  }
  for (const p of s.pads) drum(c, p);
  for (const q of s.ramps) plank(c, q);
  for (const q of s.cracks) slab(c, q);
  for (const b of s.bells) if (!b.got) { c.globalAlpha = 0.3 + 0.12 * Math.sin(t * 3); c.fillStyle = '#ffd27a'; c.beginPath(); c.arc(b.x, b.y, 25, 0, 7); c.fill(); c.globalAlpha = 1; sprite(c, IMG.bell, b.x, b.y, 42, Math.sin(t * 3 + b.x) * 0.16); }
  for (const o of s.mags) magnet(c, o);
  for (const o of s.flips) flipKey(c, o);
  for (const b of s.bubs) if (!b.used) bubble(c, b.x, b.y + Math.sin(t * 2 + b.x) * 3, 27);
  for (const k of s.hooks) { if (k.used) continue; c.strokeStyle = 'rgba(245,171,69,.6)'; c.lineWidth = 2; c.setLineDash([6, 8]); c.lineDashOffset = -t * 14; c.beginPath(); c.arc(k.x, k.y, k.r, 0, 7); c.stroke(); c.setLineDash([]); peg(c, k.x, k.y, '#f5ab45'); }
  s.stars.forEach((st, i) => { if (!st.got) sprite(c, IMG.star, st.x, st.y + Math.sin(t * 2.4 + i) * 3, 36, Math.sin(t * 1.7 + i) * 0.12); });
  for (const r of s.ropes) {
    c.globalAlpha = Math.max(0, r.fade); c.lineCap = c.lineJoin = 'round';
    if (r.el && !r.cut) { band(c, r); peg(c, r.x, r.y, '#59b98a'); continue; }
    const parts = r.cut ? [r.pts.slice(0, r.at), r.pts.slice(r.at)] : [[...r.pts, s.gift]];
    for (const [col, lw] of r.el ? [['#123f2b', 5], ['#59b98a', 3]] : [['#5b1512', 5], ['#e0584a', 3]]) { c.strokeStyle = col; c.lineWidth = lw; for (const p of parts) { if (p.length < 2) continue; c.beginPath(); c.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2); c.lineTo(p.at(-1).x, p.at(-1).y); c.stroke(); } }
    c.globalAlpha = 1; peg(c, r.x, r.y, r.el ? '#59b98a' : '#e9b44c'); if (r.mv) wheel(c, r.x, r.y);
  }
  for (const q of s.guns) gun(c, q);
  if (!s.gun && (s.state === 'play' || s.state === 'lost')) sprite(c, pic.g, s.gift.x, s.gift.y, look.g.size, s.gift.rot);
  if (s.bubble) bubble(c, s.gift.x, s.gift.y, 38 + Math.sin(t * 5) * 1.2);
  if (s.state === 'play') away(c, light);
  if (L.sack[2]) sled(c, sx, sy + 14);
  c.save(); c.translate(sx, sy + 14); c.scale(1 + squash * 0.16 * Math.sin(squash * 9), 1 - squash * 0.14 * Math.sin(squash * 9)); const { size, lid } = look.b; sprite(c, pic.b, -(lid[2] || 0), -1.8 - size * 0.41, size); if (shut(s)) { c.translate(0, 62 - lid[0]); c.scale(lid[1] / 30, 1); tied(c); } c.restore();
  fx.draw(c);
  if (trail.length > 1) { c.strokeStyle = '#fff'; for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; if (b.first) continue; c.globalAlpha = b.l * 4; c.lineWidth = 1 + b.l * 18; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); } c.globalAlpha = 1; }
  if (n === 0 && s.ropes.some(r => !r.cut)) { const q = (t * 0.7) % 1; c.globalAlpha = Math.sin(q * Math.PI); c.fillStyle = '#fff'; c.beginPath(); c.arc(130 + q * 100, 150, 9, 0, 7); c.fill(); c.globalAlpha = 1; say(c, tip, 1); }
  else if (tip && n % PART === 0 && s.t < 7) say(c, tip, Math.min(1, 7 - s.t));
}
function say(c, text, a) { c.globalAlpha = Math.max(0, a); c.fillStyle = '#f6ead8'; c.font = "400 16px 'Dela Gothic One', sans-serif"; c.textAlign = 'center'; c.fillText(text, W / 2, S.top + 30, W - 16); c.globalAlpha = 1; }
// обои главы: плитка 80×80
function wall(k) {
  const [, , base, line, , , , kind] = CH[k], z = 2, cv = document.createElement('canvas'); cv.width = cv.height = 80 * z; const c = cv.getContext('2d'); c.scale(z, z);
  c.fillStyle = base; c.fillRect(0, 0, 80, 80); c.fillStyle = c.strokeStyle = `rgba(${line},.045)`; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round';
  const at = f => { f(20, 20); f(60, 60); };
  if (kind === 'stripe') for (const x of [0, 40]) c.fillRect(x, 0, 20, 80);
  if (kind === 'check') { c.fillRect(0, 0, 40, 40); c.fillRect(40, 40, 40, 40); }
  if (kind === 'dot') at((x, y) => { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); });
  if (kind === 'diamond') at((x, y) => { c.beginPath(); c.moveTo(x, y - 17); c.lineTo(x + 12, y); c.lineTo(x, y + 17); c.lineTo(x - 12, y); c.fill(); });
  if (kind === 'zig') for (const y of [14, 54]) { c.beginPath(); for (let i = -1; i <= 5; i++) c.lineTo(i * 20, y + (i % 2 ? 14 : 0)); c.lineWidth = 6; c.stroke(); }
  if (kind === 'plank') { for (const x of [0, 40]) c.fillRect(x, 0, 2, 80); c.fillRect(0, 22, 40, 2); c.fillRect(40, 62, 40, 2); c.lineWidth = 1.2; for (const [x, y] of [[14, 40], [28, 2], [54, 20], [68, 34]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 5, y + 18, x, y + 36); c.stroke(); } }
  if (kind === 'brick') { for (const y of [0, 40]) c.fillRect(0, y, 80, 3); c.fillRect(0, 0, 3, 40); c.fillRect(40, 40, 3, 40); }
  if (kind === 'flake') at((x, y) => { for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; c.beginPath(); c.moveTo(x - Math.cos(a) * 12, y - Math.sin(a) * 12); c.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); c.stroke(); } });
  if (kind === 'star') at((x, y) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 5 : 11; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); });
  if (kind === 'fir') at((x, y) => { c.beginPath(); c.moveTo(x, y - 15); c.lineTo(x + 12, y + 9); c.lineTo(x - 12, y + 9); c.fill(); c.fillRect(x - 2, y + 9, 4, 6); });
  const p = S.ctx.createPattern(cv, 'repeat'); p.setTransform(new DOMMatrix().scale(1 / z)); return p;
}
// подарок улетел за край, но ещё вернётся: у края видно, где он
function away(c, light) {
  const { x, y } = s.gift, X = Math.max(S.left + 34, Math.min(S.right - 34, x)), Y = Math.max(S.top + 34, y); if (y > S.top - 14 && x > S.left - 14 && x < S.right + 14) return;
  c.fillStyle = 'rgba(12,7,9,.78)'; c.beginPath(); c.arc(X, Y, 20, 0, 7); c.fill(); c.strokeStyle = `rgba(${light},.9)`; c.lineWidth = 2; c.stroke(); sprite(c, pic.g, X, Y, 26);
  c.save(); c.translate(X, Y); c.rotate(Math.atan2(y - Y, x - X)); c.fillStyle = `rgba(${light},1)`; c.beginPath(); c.moveTo(30, 0); c.lineTo(22, -6); c.lineTo(22, 6); c.fill(); c.restore();
}
// тяжесть перевёрнута: по стене плывут стрелки вверх
function upside(c, light) { c.strokeStyle = `rgba(${light},.16)`; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round'; for (let i = 0; i < 12; i++) { const x = 30 + (i % 4) * 100, y = 620 - ((t * 90 + i * 137) % 640); c.beginPath(); c.moveTo(x - 13, y + 13); c.lineTo(x, y); c.lineTo(x + 13, y + 13); c.stroke(); } }
// рельса, по которой что-то ездит
function track(c, x1, y1, x2, y2, col) { c.strokeStyle = c.fillStyle = col; c.globalAlpha = 0.4; c.lineWidth = 2; c.setLineDash([2, 7]); c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]); for (const [x, y] of [[x1, y1], [x2, y2]]) { c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); } c.globalAlpha = 1; }
function wheel(c, x, y) { c.save(); c.translate(x, y); c.rotate(x * 0.12 + y * 0.12); c.strokeStyle = '#3a2417'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); c.stroke(); } c.restore(); }
// резинка: чем сильнее растянута, тем тоньше
function band(c, r) {
  const d = Math.hypot(s.gift.x - r.x, s.gift.y - r.y), k = Math.min(1.25, Math.max(0.45, r.len / (d + 1))), slack = Math.max(0, r.len - d), mx = (r.x + s.gift.x) / 2 + slack * 0.35, my = (r.y + s.gift.y) / 2 + slack * 0.35;
  for (const [col, lw, dash] of [['#123f2b', 10, 0], ['#59b98a', 7, 0], ['#c9f2dc', 3, 1]]) { c.strokeStyle = col; c.lineWidth = lw * k; c.setLineDash(dash ? [3 / k, 7 / k] : []); c.lineCap = dash ? 'butt' : 'round'; c.beginPath(); c.moveTo(r.x, r.y); c.quadraticCurveTo(mx, my, s.gift.x, s.gift.y); c.stroke(); } c.setLineDash([]);
}
// дощечка со снегом на верхней стороне
function plank(c, q) {
  c.save(); c.translate(q.x, q.y); c.rotate(q.a); const w = q.w + 8, g = c.createLinearGradient(0, -5, 0, 9); g.addColorStop(0, '#b87a45'); g.addColorStop(1, '#5d3820'); c.fillStyle = '#2a170d'; c.beginPath(); c.roundRect(-w / 2 - 1, -5, w + 2, 15, 6); c.fill(); c.fillStyle = g; c.beginPath(); c.roundRect(-w / 2, -5, w, 13, 5); c.fill();
  c.strokeStyle = 'rgba(50,25,12,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-w / 2 + 12, 2); c.quadraticCurveTo(0, -1, w / 2 - 14, 3); c.moveTo(-w / 2 + 20, 5); c.lineTo(w / 2 - 26, 5.5); c.stroke();
  c.fillStyle = '#eef4fb'; c.beginPath(); c.moveTo(-w / 2 + 3, -2); for (let i = 0; i <= 6; i++) { const x = -w / 2 + 3 + ((w - 6) * i) / 6; c.quadraticCurveTo(x - w / 12, i % 2 ? 1 : -1.5, x, -3); } c.lineTo(w / 2 - 3, -6); c.quadraticCurveTo(0, -9, -w / 2 + 3, -6); c.fill();
  for (const k of [-1, 1]) { c.fillStyle = '#e9b44c'; c.beginPath(); c.arc(k * (w / 2 - 7), 3, 2.6, 0, 7); c.fill(); } c.restore();
}
function slab(c, q) {
  const x = q.x - q.w / 2 - 3, w = q.w + 6, k = q.left === null ? 0 : 1 - q.left / CRACK; c.save(); if (k) c.translate(Math.sin(t * 70) * k * 1.6, 0);
  const g = c.createLinearGradient(0, q.y - 6, 0, q.y + 12); g.addColorStop(0, 'rgba(240,251,255,.95)'); g.addColorStop(0.35, 'rgba(150,212,242,.75)'); g.addColorStop(1, 'rgba(80,150,200,.8)'); c.fillStyle = g; c.beginPath(); c.roundRect(x, q.y - 5, w, 15, 5); c.fill(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.5; c.stroke();
  // трещины: одна видна сразу, остальные бегут, когда на льдинке подарок
  c.strokeStyle = '#fff'; c.lineWidth = 1.6; for (let i = 0; i < 5; i++) { if (i && k < i / 5) break; const a = x + w * (0.5 + [0, -0.22, 0.24, -0.38, 0.4][i]); c.beginPath(); c.moveTo(a, q.y - 5); c.lineTo(a + 4, q.y); c.lineTo(a - 3, q.y + 4); c.lineTo(a + 2, q.y + 10); c.stroke(); } c.restore();
}
const PORT = [['#58b4ff', '#1c4d8f'], ['#c58bff', '#55278c']];
function portal(c, p, i) {
  const [hi, lo] = PORT[i % 2], a = (p.deg * Math.PI) / 180;
  for (const [x, y, out] of [[p.x, p.y, 0], [p.x2, p.y2, 1]]) {
    c.save(); c.translate(x, y); const g = c.createRadialGradient(0, 0, 3, 0, 0, 29); g.addColorStop(0, out ? '#fff' : '#05060f'); g.addColorStop(out ? 0.35 : 0.55, out ? hi : lo); g.addColorStop(0.85, hi); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 29 + p.hit * 6, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.lineCap = 'round'; for (let k = 0; k < 3; k++) { c.beginPath(); for (let q = 0; q <= 1; q += 0.1) { const r = 6 + q * 17, z = q * 2.6 + (k * Math.PI * 2) / 3 + t * (out ? 2.4 : -2.4); c.lineTo(Math.cos(z) * r, Math.sin(z) * r); } c.stroke(); }
    if (out) { c.rotate(a); c.fillStyle = hi; c.strokeStyle = '#10131f'; c.lineWidth = 2; const j = Math.sin(t * 5) * 2.5; c.beginPath(); c.moveTo(0, -49 + j); c.lineTo(12, -33 + j); c.lineTo(-12, -33 + j); c.closePath(); c.stroke(); c.fill(); } c.restore();
  }
}
// всё, на что можно нажать, обведено медленно крутящимся кругом
function ring(c, x, y, r, col) { c.strokeStyle = col; c.globalAlpha = 0.55 + 0.25 * Math.sin(t * 4); c.lineWidth = 2; c.setLineDash([5, 6]); c.lineDashOffset = -t * 12; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
function lampOf(c, x, y, on) { ring(c, x, y, 34, on ? '#8df0b0' : '#ff9d8a'); const a = x < W / 2 ? x + 20 : x - 20; c.fillStyle = '#140c0e'; c.beginPath(); c.arc(a, y + 24, 7.5, 0, 7); c.fill(); c.fillStyle = on ? '#57e389' : '#e0483a'; c.beginPath(); c.arc(a, y + 24, 5.5, 0, 7); c.fill(); }
function magnet(c, o) {
  const [x, y] = magAt(o.m, s.t), R = o.m[2];
  if (o.on) for (let i = 0; i < 3; i++) { const q = 1 - ((t * 0.55 + i / 3) % 1); c.strokeStyle = '#ff9fc0'; c.globalAlpha = 0.42 * Math.sin(q * Math.PI); c.lineWidth = 2; c.beginPath(); c.arc(x, y, 14 + q * (R - 14), 0, 7); c.stroke(); }
  c.globalAlpha = 0.25; c.strokeStyle = '#ff9fc0'; c.lineWidth = 1.5; c.setLineDash([3, 7]); c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  if (!o.on) c.globalAlpha = 0.5; sprite(c, IMG.magnet, x, y - 26, 54); c.globalAlpha = 1; ring(c, x, y - 4, 38, o.on ? '#8df0b0' : '#ff9d8a');
}
function flipKey(c, o) {
  c.fillStyle = '#140d22'; c.beginPath(); c.arc(o.x, o.y, 25, 0, 7); c.fill(); const g = c.createLinearGradient(0, o.y - 22, 0, o.y + 22); g.addColorStop(0, '#a884ff'); g.addColorStop(1, '#5a35b8'); c.fillStyle = g; c.beginPath(); c.arc(o.x, o.y, 22, 0, 7); c.fill();
  c.save(); c.translate(o.x, o.y); if (s.gs > 0) c.rotate(Math.PI); c.strokeStyle = '#fff'; c.lineWidth = 4.5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -11); c.lineTo(0, 11); c.moveTo(-9, 2); c.lineTo(0, 11); c.lineTo(9, 2); c.stroke(); c.restore(); ring(c, o.x, o.y, 31, '#cdb6ff');
}
function gun(c, q) {
  const a = (gunDeg(q, s.t) * Math.PI) / 180, full = s.gun === q, back = q.kick * 7, dx = Math.sin(a), dy = -Math.cos(a);
  // короткий пунктир показывает, куда полетит
  if (full) { c.fillStyle = '#ffe2ae'; for (let i = 1; i < 9; i++) { const k = 0.045 * i + ((t * 0.12) % 0.045), x = q.x + dx * (34 + q.pow * k), y = q.y + dy * (34 + q.pow * k) + s.gs * 500 * k * k; c.globalAlpha = 0.85 - i * 0.09; c.beginPath(); c.arc(x, y, 3.4 - i * 0.2, 0, 7); c.fill(); } c.globalAlpha = 1; }
  c.save(); c.translate(q.x, q.y); c.fillStyle = '#4a2c1b'; c.beginPath(); c.moveTo(-25, 34); c.lineTo(-11, 0); c.lineTo(11, 0); c.lineTo(25, 34); c.closePath(); c.fill(); c.strokeStyle = '#7a4b2a'; c.lineWidth = 3; c.stroke(); c.restore();
  sprite(c, IMG.mortar, q.x - dx * back, q.y - dy * back, 78, a); if (full) ring(c, q.x, q.y, 45, '#ffd27a');
}
function shelf(c, x, y, r) { c.fillStyle = '#2a170d'; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(x + k * (r - 16), y + 8); c.lineTo(x + k * (r - 16), y + 34); c.lineTo(x + k * (r - 40), y + 8); c.fill(); } const g = c.createLinearGradient(0, y, 0, y + 11); g.addColorStop(0, '#a56b3c'); g.addColorStop(1, '#5d3820'); c.fillStyle = g; c.beginPath(); c.roundRect(x - r, y, r * 2, 11, 4); c.fill(); }
// пока не собраны колокольчики, горловина закрыта тканью и завязана бантом
function tied(c) {
  c.lineCap = 'round'; c.fillStyle = '#8f1d18'; c.beginPath(); c.moveTo(-30, -62); c.quadraticCurveTo(-22, -84, 0, -86); c.quadraticCurveTo(22, -84, 30, -62); c.quadraticCurveTo(0, -52, -30, -62); c.fill(); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2; for (const k of [-14, -4, 7, 16]) { c.beginPath(); c.moveTo(k * 0.7, -84); c.lineTo(k * 1.4, -60); c.stroke(); }
  c.strokeStyle = '#ffd27a'; c.lineWidth = 6; c.beginPath(); c.moveTo(-31, -62); c.quadraticCurveTo(0, -51, 31, -62); c.stroke(); c.lineWidth = 4.5; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0, -57); c.bezierCurveTo(k * 8, -76, k * 27, -72, k * 20, -60); c.quadraticCurveTo(k * 13, -54, 0, -57); c.stroke(); c.beginPath(); c.moveTo(0, -57); c.lineTo(k * 12, -42); c.stroke(); } c.fillStyle = '#e9a030'; c.beginPath(); c.arc(0, -57, 5, 0, 7); c.fill();
}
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
// нажатие на пузырь, пушку, магнит, вентилятор или стрелку
function push(k) {
  const now = taps(s).find(q => q.k === k.k && q.o === k.o); if (!now) return; tap(s, now); const { x, y } = now;
  if (k.k === 'bubble') { sound.play('click', { vol: 0.7, rate: 1.9 }); fx.burst(x, y, ['#dff1ff', '#9ed3f5', '#fff'], 14, 190, 3, 0.4); }
  if (k.k === 'gun') { sound.play('fire', { vol: 0.4, rate: 1.2 }); shake = 0.1; fx.burst(s.gift.x, s.gift.y, ['#fff3cf', '#ffb35a', '#cfcfd8'], 18, 210, 4, 0.45); }
  if (k.k === 'fan' || k.k === 'mag') sound.play('toggle', { vol: 0.6, rate: k.o.on ? 1.15 : 0.9 });
  if (k.k === 'flip') sound.play('rotate', { vol: 0.6, rate: s.gs < 0 ? 1.3 : 0.9 });
  haptic.impact(k.k === 'gun' ? 'medium' : 'light');
}
// далеко ли от пальца ближайшая целая нитка
const threadNear = p => s.ropes.some(r => !r.cut && r.pts.some((a, i) => { const b = r.pts[i + 1] || s.gift, dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a.x + dx * k - p.x, a.y + dy * k - p.y) < 30; }));
cv.addEventListener('pointerdown', e => { const p = S.pos(e); finger = p; press = null;
  // рядом с ниткой ждём: вдруг палец поведут, чтобы её разрезать; в остальных местах срабатывает сразу
  if (s?.state === 'play') { const k = taps(s).map(q => ({ ...q, d: Math.hypot(p.x - q.x, p.y - q.y) / q.r })).filter(q => q.d < 1).sort((a, b) => a.d - b.d)[0]; if (k) threadNear(p) ? press = { ...p, k } : push(k); }
  trail.push({ ...p, l: 0.25, first: true }); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* палец уже убран */ } });
cv.addEventListener('pointermove', e => {
  if (!finger || !s) return;
  const list = e.getCoalescedEvents?.() || [];
  for (const ev of list.length ? list : [e]) { const p = S.pos(ev); const k = s.state === 'play' ? swipe(s, finger.x, finger.y, p.x, p.y) : 0; if (press && (k || Math.hypot(p.x - press.x, p.y - press.y) > 16)) press = null; if (k) { sound.play('click', { vol: 0.6, rate: 1.6 }); haptic.impact('light'); fx.burst(p.x, p.y, ['#e0584a', '#ffb8ae'], 6, 90, 2.5, 0.4); } trail.push({ ...p, l: 0.25 }); finger = p; }
});
cv.addEventListener('pointerup', () => { if (press && s?.state === 'play') push(press.k); finger = press = null; });
cv.addEventListener('pointercancel', () => { finger = press = null; });
$('#levels').addEventListener('click', e => { const b = e.target.closest('button');
  if (b?.dataset.c) { open = open === +b.dataset.c ? -1 : +b.dataset.c; sound.play('toggle'); list(); if (open >= 0) $(`#levels [data-c="${open}"]`).scrollIntoView({ block: 'nearest' }); return; }
  if (b && !b.disabled) { sound.play('confirm'); play(+b.dataset.i); } });
$('#btnShop').addEventListener('click', () => { sound.play('confirm'); openShop(); });
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.k === tab) return; fit[tab] = look[tab]; tab = b.dataset.k; sound.play('toggle'); shelves(); $('#goods').scrollTop = 0; });
// своё надевается сразу, чужое сначала примеряем
$('#goods').addEventListener('click', e => {
  const b = e.target.closest('button'), x = b && ALL[tab].find(y => y.id === b.dataset.id); if (!x) return; const y = $('#goods').scrollTop; haptic.tap();
  if (has(tab, x)) { sound.play('select', { vol: 0.6 }); take(x); } else { sound.play('click', { vol: 0.6 }); fit[tab] = x; } shelves(); $('#goods').scrollTop = y;
});
$('#btnBuy').addEventListener('click', buy);
const back = () => (n >= 0 || shop ? (sound.play('back'), menu()) : toHub());
$('#btnBack').addEventListener('click', back);
$('#btnAgain').addEventListener('click', () => { sound.play('toggle'); play(n); });

initPage({ back });
const [marks, skins] = await Promise.all([store.get(KEY), store.get(LOOK)]);
try { done = JSON.parse(marks || '[]') || []; } catch (e) { done = []; }
recall(skins);
menu();
S.loop(update, draw);
window.__game = { get s() { return s; }, get n() { return n; }, play, snip, S, LEVELS, look, ALL, purse, wear };
