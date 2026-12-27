// Меню и разделы. Каждый экран — функция: рисует разметку в #screen и вешает нажатия.
import { esc, icon } from '../../core/core.js';
import { TAPES, DOCS, ENDINGS, words } from './story.js';
import { A } from './assets.js';
import { glow, clamp } from './paint.js';
import { photo } from './stills.js';

const box = document.querySelector('#screen');
const LOCK = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>', LEAF = '<svg class="leaf" viewBox="0 0 24 24" role="img" aria-label="Документ найден"><path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/></svg>';
let spin = null, act = {};
// on — что делать по data-do
export function show(html, cls = '', on = {}) { spin = null; act = on; box.className = `on ${cls}`; box.innerHTML = html; }
export const hide = () => { spin = null; act = {}; box.className = ''; box.innerHTML = ''; };
export const el = s => box.querySelector(s);
box.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) act[b.dataset.do]?.(b.dataset.arg, b); });
const plate = (text, id, cls = '', arg = '') => `<button class="plate ${cls}" data-do="${id}" data-arg="${arg}"><span>${text}</span></button>`;
const bar = title => `<div class="bar"><button data-do="back" aria-label="Назад">${icon('back')}</button><h1>${title}</h1></div>`;
const sw = (id, text, on) => `<button class="opt" role="switch" aria-checked="${on}" data-do="flip" data-arg="${id}"><span>${text}</span><i class="sw"></i></button>`;

export function warning(s, on) {
  show(`<div class="mid"><p>В игре есть резкие громкие звуки и вспышки. Лучше играть в наушниках и в темноте.</p>${plate('Я в наушниках', 'yes', 'main')}${plate('Без наушников', 'no')}<div style="height:22px"></div>${sw('reduceFlashes', 'Убрать вспышки и тряску', s.reduceFlashes)}</div>`, 'black', on);
}
export function menu(save, number, on) {
  const first = !save.completedNights.length && !save.launches;
  show(`<div class="menu"><h1 class="name">Планетарий</h1>${plate(first ? 'Начать смену' : `Продолжить: ночь ${save.unlockedNight}`, 'start', 'main')}${plate('Ночи', 'nights')}${plate('Находки', 'finds')}${plate('Настройки', 'settings')}${plate('Выйти', 'exit')}<div class="run" data-do="run">Запуск № ${number}</div></div>`, '', on);
}
export function nights(save, on) {
  const row = n => { const open = n <= save.unlockedNight, done = save.completedNights.includes(n), ends = n === 5 ? save.endings.slice().sort().map(e => ENDINGS[e]).join(', ') : ''; return `<button class="night" data-do="night" data-arg="${n}" ${open ? '' : 'disabled'}><span>Ночь ${n}${ends ? `<small>${ends}</small>` : ''}</span>${save.documents.includes(n) ? LEAF : ''}${done ? '<em>06:00</em>' : open ? '' : LOCK}</button>`; };
  show(`${bar('Ночи')}<div class="scroll">${[1, 2, 3, 4, 5].map(row).join('')}</div>`, 'solid', on);
}
export function finds(save, tab, on) {
  const none = '<button class="find" disabled><span>———</span></button>', list = { tapes: () => [1, 2, 3, 4, 5].map(n => (save.tapes.includes(n) ? `<button class="find" data-do="tape" data-arg="${n}"><span>Плёнка ${n}</span></button>` : none)).join(''), docs: () => [1, 2, 3, 4, 5].map(n => (save.documents.includes(n) ? `<button class="find" data-do="doc" data-arg="${n}"><span>${DOCS[n].name}</span></button>` : none)).join(''), shots: () => (save.photo ? '<canvas class="shot" width="720" height="520"></canvas>' : none) };
  show(`${bar('Находки')}<div class="tabs" role="tablist">${[['tapes', 'Плёнки'], ['docs', 'Документы'], ['shots', 'Снимки']].map(([k, t]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" data-do="tab" data-arg="${k}">${t}</button>`).join('')}</div><div class="scroll">${list[tab]()}</div>`, 'solid', on);
  el('.shot')?.getContext('2d').drawImage(photo(), 0, 0);
}
export function doc(n, on) { const d = DOCS[n]; show(`${bar(d.name)}<div class="mid"><div class="sheet ${d.look}">${esc(d.text)}</div></div>`, 'solid', on); }
export function settings(s, on) {
  show(`${bar('Настройки')}<div class="scroll"><label class="opt"><span>Громкость</span><input type="range" id="vol" min="0" max="100" step="1" value="${s.volume}" aria-label="Громкость"><output>${s.volume}</output></label>${sw('headphones', 'Наушники', s.headphones)}${sw('haptics', 'Вибрация', s.haptics)}${sw('reduceFlashes', 'Убрать вспышки и тряску', s.reduceFlashes)}${sw('soundCaptions', 'Подписи к звукам', s.soundCaptions || s.volume === 0)}<div style="height:12px"></div>${plate('Сбросить прогресс', 'reset', 'warn')}</div>`, 'solid', on);
  const v = el('#vol'); v.addEventListener('input', () => { el('output').textContent = v.value; on.volume(+v.value); }); v.addEventListener('change', () => on.volume(+v.value, true));
}
export function ask(text, yes, no, onYes) { const d = document.createElement('div'); d.className = 'ask'; d.innerHTML = `<p>${text}</p><div>${`<button class="plate warn" data-a="1"><span>${yes}</span></button><button class="plate" data-a=""><span>${no}</span></button>`}</div>`; box.append(d); d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); d.remove(); if (b.dataset.a) onYes(); }); }
export const asking = () => !!box.querySelector('.ask');

// слова появляются одно за другим; возвращает функцию от времени в секундах
export function byWord(node, text, total = 0) { const list = words(text, total); node.innerHTML = list.map(x => `<span class="${x.odd ? 'odd' : ''}">${esc(x.w)}</span>`).join(' '); const s = [...node.children]; let i = 0; const run = t => { while (i < list.length && t >= list[i].t) s[i++].classList.add('in'); }; run.total = list.total; return run; }
// плёнка: магнитофон на столе крупным планом, камера медленно подходит, слова ложатся на тёмный стол
const TAPE = { w: 780, h: 1560, at: 0.342, reels: [276.4, 503.6], y: 481.5, r: 103.7 };
export function tape(n, on, { skip = 'Пропустить', wait = true } = {}) {
  show(`<div class="mid low"><div class="tape"><canvas></canvas><div></div></div></div><button class="skip ${wait ? 'wait' : ''}" data-do="skip">${skip}</button>`, 'black', on);
  const c = el('.tape canvas'), g = c.getContext('2d'), dust = Array.from({ length: 16 }, () => [Math.random(), Math.random(), 1 + Math.random() * 2.4, Math.random() * 6.3]); let since = -1;
  spin = t => {
    const im = A.set.tape; if (!im || im.width < 9 || !c.isConnected) return; if (since < 0) since = t;
    const K = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(W * K) || c.height !== Math.round(H * K)) { c.width = Math.round(W * K); c.height = Math.round(H * K); }
    const wide = W > H * 0.75, s = (wide ? H / TAPE.h * 1.25 : Math.max(W / TAPE.w, H / TAPE.h)) * (1 + 0.07 * (1 - Math.exp((since - t) / 22))), iw = TAPE.w * s, ih = TAPE.h * s, x = (W - iw) / 2, y = clamp(H * 0.335 - TAPE.at * ih, H - ih, 0), live = 0.93 + 0.05 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
    g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = clamp((t - since) / 0.9) * live; g.drawImage(im, x, y, iw, ih);
    TAPE.reels.forEach((cx, i) => { const q = A.set[`tape_reel${i}`], r = TAPE.r * s; if (!q || q.width < 9) return; g.save(); g.translate(x + cx * s, y + TAPE.y * s); g.rotate(t * (i ? 2.9 : 2.3)); g.drawImage(q, -r, -r, r * 2, r * 2); g.restore(); });
    g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; for (const [a, b, r, f] of dust) glow(g, ((a + 0.012 * t * Math.sin(f)) % 1 + 1) % 1 * W, (((b - 0.008 * t * (0.4 + Math.cos(f) ** 2)) % 1 + 1) % 1) * H * 0.6, r * 1.6, '#ffc98a', 0.22 * (0.5 + 0.5 * Math.sin(t * 0.7 + f)));
    g.globalCompositeOperation = 'source-over'; let v = g.createLinearGradient(0, 0, 0, H); [[0, 0.72], [0.2, 0.12], [0.44, 0], [0.58, 0.62], [0.8, 0.86], [1, 0.97]].forEach(([o, a]) => v.addColorStop(o, `rgba(2,2,3,${a})`)); g.fillStyle = v; g.fillRect(0, 0, W, H);
    if (x > 0) { v = g.createLinearGradient(x, 0, x + iw, 0); [[0, 1], [0.2, 0], [0.8, 0], [1, 1]].forEach(([o, a]) => v.addColorStop(o, `rgba(0,0,0,${a})`)); g.fillStyle = v; g.fillRect(x, 0, iw, H); }
  };
  return byWord(el('.tape div'), TAPES[n]);
}
export const canSkip = () => el('.skip')?.classList.remove('wait');
// медленный интернет: сколько уже пришло
export function wait(k) { const mid = box.querySelector('.mid'); if (!mid) return; let e = mid.querySelector('.wait4'); if (!e) { e = document.createElement('p'); e.className = 'wait4'; mid.append(e); } const t = `Загрузка ${Math.min(99, Math.round(k * 100))}%`; if (e.textContent !== t) e.textContent = t; }
export function title(n) { show(`<div class="mid"><h1>Ночь ${n}</h1><p class="mono" style="font-size:26px">00:00</p></div>`, 'black'); }
export function pause(on, back = false) { if (back) { show('<div class="mid"><h1 style="font-size:24px">Ты уходил. Мы подождали.</h1></div>', 'solid'); return; } show(`<div class="mid"><h1>Пауза</h1><div class="quiet">${plate('Продолжить', 'go', 'main')}${plate('Начать ночь заново', 'again')}${plate('В меню', 'menu')}</div></div>`, 'solid', on); }
export function win(on) { show(`<div class="mid"><p class="big">06:00</p><h1>Смена сдана</h1><div class="quiet">${plate('Следующая ночь', 'next', 'main')}${plate('В меню', 'menu')}</div></div>`, 'dawn', on); }
// экран после проигрыша; ложный отличается только тем, что делают кнопки
const chars = t => t.split(' ').map(w => `<span class="wd">${[...w].map(c => `<span class="ch">${c}</span>`).join('')}</span>`).join(' '); // слово не рвётся посередине
export function end(number, on) { show(`<div class="mid"><h1>${chars('Сеанс продолжается')}</h1><p class="mono">${chars(`Запуск № ${number}`)}</p><div class="quiet">${plate(chars('Ещё раз'), 'again', 'main')}${plate(chars('В меню'), 'menu')}</div></div>`, 'after', on); }
export function letters(p) { const s = [...box.querySelectorAll('.ch')], n = Math.floor(s.length * p); s.forEach((e, i) => { e.style.opacity = i < n ? 0 : ''; }); for (const b of box.querySelectorAll('.plate')) b.style.opacity = p > 0 ? Math.max(0, 1 - p * 1.1) : ''; }
export const tick = t => spin?.(t);
