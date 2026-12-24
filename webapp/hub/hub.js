// Меню Игротеки: дом, где каждое окно — игра. Готовые светятся, будущие пока тёмные.
import { $, tg, sound, haptic, toast, snow, initPage, bindSoundButtons, bests, esc, art, fmtTime } from '../core/core.js';

const plural = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c}`;

// best — как показать рекорд вместо описания
const READY = [
  { id: 'battleship', name: 'Морской бой', desc: 'С ботом или с друзьями онлайн' },
  { id: 'memory', name: 'Найди пары', desc: 'Запомни, где какая картинка', best: b => b['memory:m'] != null && `Рекорд: ${plural(b['memory:m'], 'ход', 'хода', 'ходов')}` },
  { id: 'merge', name: 'Снежный ком', desc: 'Сдвигай и соединяй до 2048', best: b => b.merge && `Рекорд: ${b.merge}` },
  { id: 'flyer', name: 'Летучий снеговик', desc: 'Проскочи между льдинами', best: b => b.flyer && `Рекорд: ${b.flyer}` },
  { id: 'sudoku', name: 'Судоку', desc: 'Три уровня сложности', best: b => b['sudoku:m'] != null && `Рекорд: ${fmtTime(b['sudoku:m'])}` },
  { id: 'rps', name: 'Камень, ножницы, бумага', desc: 'Обыграй Деда Мороза', best: b => b.rps && `Серия побед: ${b.rps}` },
];
const SOON = [
  ['bubbles', 'Ёлочные шары'], ['rope', 'Подарок на нитке'], ['jigsaw', 'Пазлы'], ['defense', 'Защита ёлки'], ['chess', 'Шахматы 2.0'], ['soccer', 'Футбол 1 на 1'],
  ['drawduel', 'Рисуй и угадывай'], ['draw30', 'Нарисуй за 30 секунд'], ['alias', 'Объясни слово'], ['words', 'Цепочка слов'], ['whoami', 'Кто я?'], ['shop', 'Магазин'], ['life', 'Симулятор жизни'],
];

function windowHtml(g, k, w, h) {
  return `<button class="win lit" data-id="${g.id}" style="--d:${0.15 + k * 0.13}s"><img src="${art(`win-${g.id}`)}" width="${w}" height="${h}" alt="">
    <span class="nm">${esc(g.name)}</span><span class="ds">${esc(g.desc)}</span></button>`;
}
function build() {
  $('#big').innerHTML = windowHtml(READY[0], 0, 900, 500);
  $('#ready').innerHTML = READY.slice(1, 5).map((g, k) => windowHtml(g, k + 1, 440, 470)).join('');
  $('#santa').innerHTML = windowHtml(READY[5], 5, 900, 500);
  $('#soon').innerHTML = SOON.map(([id, name]) => `<button class="win" data-soon="${esc(name)}"><img src="${art(`win-${id}`)}" width="300" height="320" alt="" loading="lazy"><span class="nm">${esc(name)}</span></button>`).join('');
}
async function showBests() {
  const b = await bests();
  for (const g of READY) {
    const t = g.best?.(b), el = t && $(`[data-id="${g.id}"] .ds`);
    if (el) { el.textContent = t; el.classList.add('best'); }
  }
}

function countdown() {
  const now = new Date(), p = n => String(n).padStart(2, '0');
  if (now.getMonth() === 0 && now.getDate() <= 7) { $('#cd').textContent = 'С Новым годом!'; return; }
  const s = Math.max(0, Math.floor((new Date(now.getFullYear() + 1, 0, 1) - now) / 1000)), d = Math.floor(s / 86400), r = s % 86400;
  $('#cd').textContent = `До Нового года ${d ? `${plural(d, 'день', 'дня', 'дней')} ` : ''}${p(Math.floor(r / 3600))}:${p(Math.floor((r % 3600) / 60))}:${p(r % 60)}`;
}

initPage({ back: null, music: 'music_menu', theme: '#0b0a11' });
bindSoundButtons();
build();
showBests();
snow($('#snow'), 46);
const name = tg?.initDataUnsafe?.user?.first_name;
if (name) $('#hello').textContent = `Привет, ${name}!`;
countdown();
setInterval(countdown, 1000);

$('.wall').addEventListener('click', e => {
  const b = e.target.closest('.win');
  if (!b) return;
  haptic.impact('light');
  if (b.dataset.id) { sound.play('confirm'); location.href = `games/${b.dataset.id}/`; return; }
  sound.play('toggle');
  b.classList.remove('try'); void b.offsetWidth; b.classList.add('try');
  toast(`«${b.dataset.soon}» ещё делаем`);
});
