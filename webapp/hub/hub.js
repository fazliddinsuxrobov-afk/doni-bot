// Меню Игротеки: дом, где каждое окно — игра.
import { $, tg, sound, haptic, snow, initPage, bindSoundButtons, bests, esc, art, fmtTime } from '../core/core.js';

const plural = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c}`;

// best — как показать рекорд вместо описания
const READY = [
  { id: 'battleship', big: true, name: 'Морской бой', desc: 'С ботом или с друзьями онлайн' },
  { id: 'soccer', name: 'Футбол 1 на 1', desc: 'С ботом или с другом онлайн', best: b => b.soccer && `Побед: ${b.soccer}` },
  { id: 'drawduel', name: 'Рисуй и угадывай', desc: 'Онлайн, до шести друзей' },
  { id: 'memory', name: 'Найди пары', desc: 'Запомни, где какая картинка', best: b => b['memory:m'] != null && `Рекорд: ${plural(b['memory:m'], 'ход', 'хода', 'ходов')}` },
  { id: 'merge', name: 'Снежный ком', desc: 'Сдвигай и соединяй до 2048', best: b => b.merge && `Рекорд: ${b.merge}` },
  { id: 'flyer', name: 'Летучий снеговик', desc: 'Проскочи между льдинами', best: b => b.flyer && `Рекорд: ${b.flyer}` },
  { id: 'sudoku', name: 'Судоку', desc: 'Три уровня сложности', best: b => b['sudoku:m'] != null && `Рекорд: ${fmtTime(b['sudoku:m'])}` },
  { id: 'rps', big: true, name: 'Камень, ножницы, бумага', desc: 'С Дедом Морозом или с другом онлайн', best: b => b.rps && `Серия побед: ${b.rps}` },
  { id: 'bubbles', name: 'Ёлочные шары', desc: 'Собирай по три и сбивай', best: b => b.bubbles && `Пройден уровень ${b.bubbles}` },
  { id: 'rope', name: 'Подарок на нитке', desc: 'Режь нитки, лови звёзды', best: b => b.rope && `Собрано ${plural(b.rope, 'звезда', 'звезды', 'звёзд')}` },
  { id: 'jigsaw', name: 'Пазлы', desc: 'Шесть зимних картинок', best: b => b.jigsaw && `Собрано картинок: ${b.jigsaw}` },
  { id: 'defense', name: 'Защита ёлки', desc: 'Не пусти проказников', best: b => b.defense && `Лучшая волна: ${b.defense}` },
  { id: 'chess', big: true, name: 'Шахматы 2.0', desc: 'С магией. С ботом или с другом онлайн', best: b => b.chess && `Побед: ${b.chess}` },
  { id: 'shop', name: 'Магазин', desc: 'Закупай, продавай, богатей', best: b => b.shop > 60 && `Рекорд: ${plural(b.shop, 'монета', 'монеты', 'монет')}` },
  { id: 'life', name: 'Симулятор жизни', desc: 'От пелёнок до мемуаров', best: b => b.life && `Лучшая жизнь: ${b.life}` },
  { id: 'words', name: 'Цепочка слов', desc: 'На последнюю букву', best: b => b.words && `Рекорд: ${plural(b.words, 'слово', 'слова', 'слов')}` },
  { id: 'alias', name: 'Объясни слово', desc: 'Для компании, на команды' },
  { id: 'whoami', name: 'Кто я?', desc: 'Телефон ко лбу и угадывай', best: b => b.whoami && `Рекорд: ${b.whoami} за минуту` },
  { id: 'draw30', name: 'Нарисуй за 30 секунд', desc: 'Рисуй, друзья угадывают' },
];
// широкие окна идут отдельным рядом, обычные — по два
function windowHtml(g, k) {
  const [w, h] = g.big ? [900, 500] : [440, 470];
  return `<button class="win lit${g.big ? ' big' : ''}" data-id="${g.id}" style="--d:${0.15 + k * 0.13}s"><img src="${art(`win-${g.id}`)}" width="${w}" height="${h}" alt="">
    <span class="nm">${esc(g.name)}</span><span class="ds">${esc(g.desc)}</span></button>`;
}
function build() {
  $('#ready').innerHTML = READY.map(windowHtml).join('');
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

initPage({ back: null, theme: '#0b0a11' });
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
  sound.play('confirm'); location.href = `games/${b.dataset.id}/`;
});
