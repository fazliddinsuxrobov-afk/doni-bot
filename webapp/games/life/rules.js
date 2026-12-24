// Правила жизни без картинок: старт, выбор события, последствия, концовки. Проверяется отдельно в node.
import { EVENTS } from './events.js';
export const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
export function born(rnd = Math.random) { const r = () => 40 + rnd() * 22; return { age: 1, v: { h: clamp(r() + 25), s: clamp(r() + 8), m: clamp(r() - 15), u: clamp(r() - 12) }, flags: [], seen: [], bio: [], now: null }; }
const has = (g, f) => g.flags.includes(f), fits = (g, e, i) => g.age >= e[0] && g.age <= e[1] && !g.seen.includes(i) && (!e[5] || (e[5][0] === '!' ? !has(g, e[5].slice(1)) : has(g, e[5])));
// у событий с узким возрастом и с условием приоритет выше: их легко пропустить
export function pickEvent(g, rnd = Math.random) {
  for (;;) {
    const list = EVENTS.map((_, k) => k).filter(k => fits(g, EVENTS[k], k)); if (!list.length) { if (g.age > 99) return null; g.age++; continue; }
    const w = list.map(k => (EVENTS[k][5] ? 3 : 1) * (40 / (EVENTS[k][1] - EVENTS[k][0] + 6))); let r = rnd() * w.reduce((a, b) => a + b, 0); return list.find((k, j) => (r -= w[j]) <= 0) ?? list[0];
  }
}
const ILLS = ['Простуда на неделю', 'Прихватило спину', 'Подвело давление', 'Поскользнулся на льду'], ok = g => g.v.h > 0 && g.v.s > 0 && g.age <= 99;
// чем выше шкала, тем труднее её поднять: на одних приятных ответах сотню не набрать
const gain = (old, v) => (v > 0 && old > 50 ? v * (1 - (old - 50) / 62) : v);
export function choose(g, i, rnd = Math.random) {
  const [, fx, bio] = EVENTS[g.now][4][i], d = {}, out = { d, news: null, luck: false };
  for (const k of 'hsmu') { let v = fx[k]; if (v === 'luck') { v = rnd() < 0.12 ? 40 : -1; if (v > 0) { g.bio.push([g.age, 'Выиграл в лотерею']); out.luck = true; } } if (v) { const old = g.v[k]; g.v[k] = clamp(old + gain(old, v) * (k === 'h' && v > 0 && g.age > 58 ? 0.55 : 1)); d[k] = g.v[k] - old; } }
  if (fx.f && !has(g, fx.f)) g.flags.push(fx.f); if (bio) g.bio.push([g.age, bio]); g.seen.push(g.now); g.now = null;
  const gap = g.age < 20 ? 1 + ((rnd() * 2) | 0) : 2 + ((rnd() * 3) | 0); g.age += gap;
  if (g.age > 20) { g.v.m = clamp(g.v.m + (has(g, 'biz') ? 3 : has(g, 'job') || has(g, 'uni') ? 2 : 1) + (g.v.u > 60 ? 1 : 0) - (has(g, 'kids') && g.age < 50 ? 2 : 0) - (g.age > 62 ? 2 : 0)); g.v.s = clamp(g.v.s - gap * (has(g, 'love') || has(g, 'cat') ? 1 : 1.5)); }
  if (g.age > 38) g.v.h = clamp(g.v.h - gap * (0.75 + (g.age - 38) * 0.05)); if (g.v.m < 8) g.v.s = clamp(g.v.s - 5);
  if (g.age > 48 && ok(g) && rnd() < 0.1 + (g.age - 48) * 0.004) { const v = 5 + ((rnd() * 10) | 0); g.v.h = clamp(g.v.h - v); out.news = `${ILLS[(rnd() * ILLS.length) | 0]}: здоровье −${v}`; }
  out.end = !ok(g); return out;
}
// концовка: сначала необычный конец, потом любая из заслуженных, потом по главной шкале. [id, картинка, название, текст, условие]
const f = (...a) => g => a.every(k => has(g, k));
const EARNED = new Set(['moroz', 'tycoon', 'band', 'champ', 'book', 'travel', 'family', 'cat', 'dacha']);
export const ENDS = [
  ['taiga', 'hut', 'Уехал в тайгу', 'Всё надоело, и ты стал отшельником. Говорят, там отличная рыбалка.', g => g.v.s <= 0],
  ['spark', 'candle', 'Короткая, но яркая', 'Ты жил на полной скорости. Организм просил притормозить.', g => g.v.h <= 0 && g.age < 58],
  ['old', 'cane', 'Долгожитель', 'Сто лет! Поздравить пришёл даже мэр, а торт не влез в комнату.', g => g.age > 99],
  ['moroz', 'santa', 'Дед Мороз двора', 'Дети до сих пор уверены, что ты был настоящим.', g => has(g, 'moroz') && g.v.s > 55],
  ['tycoon', 'gift', 'Новогодний магнат', 'Начал с идеи, а закончил именем на башне.', g => (has(g, 'sold') || has(g, 'biz')) && g.v.m > 55],
  ['band', 'bell', 'Звезда сцены', 'Твои песни поют во дворах, иногда даже попадая в ноты.', f('band')],
  ['champ', 'ball', 'Легенда льда', 'Твою клюшку повесили в школе под стеклом.', f('champ')],
  ['book', 'paper', 'Писатель', 'Мемуары разошлись тиражом. Половину купила бабушка, но всё же.', f('book')],
  ['travel', 'flake', 'Путешественник', 'На карте не осталось места для булавок.', f('travel')],
  ['family', 'tree', 'Большая семья', 'За праздничным столом не хватает стульев, и это лучшее, что могло случиться.', g => has(g, 'kids') && g.v.s > 45],
  ['cat', 'mitten', 'Лучший друг кота', 'Кот считал тебя своим человеком. Высшая награда.', g => has(g, 'cat') && !has(g, 'wed')],
  ['dacha', 'sock', 'Хозяин дачи', 'Три курицы, грядка и тишина. Соседи завидовали тыквам.', f('dacha')],
  ['sage', 'star', 'Мудрец', 'К тебе приходили за советом даже незнакомые люди.', g => g.v.u >= g.v.m && g.v.u >= g.v.s],
  ['rich', 'gift', 'Богатое наследство', 'Денег хватило на всё, кроме времени их потратить.', g => g.v.m > g.v.s],
  ['happy', 'snowman', 'Счастливый человек', 'Тебя запомнят по улыбке и смешным историям.', () => true],
];
export function ending(g, rnd = Math.random) { const fit = ENDS.filter(e => e[4](g)), earned = fit.filter(e => EARNED.has(e[0])), [id, pic, title, sub] = ENDS.indexOf(fit[0]) < 3 ? fit[0] : earned[(rnd() * earned.length) | 0] ?? fit[0]; return { id, pic, title, sub, score: Math.round(g.age * 2 + g.v.s + g.v.m * 0.7 + g.v.u * 0.7 + g.bio.length * 6) }; }
