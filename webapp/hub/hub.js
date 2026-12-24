// Меню Игротеки: дом, где каждое окно — игра.
import { $, tg, sound, haptic, snow, initPage, bindSoundButtons, bests, sendScores, needNick, plural, art, fmtTime } from '../core/core.js';

// окна с играми лежат прямо в index.html, чтобы дом рисовался сразу; здесь — рекорд вместо описания
const BEST = {
  soccer: b => b.soccer && `Побед: ${b.soccer}`,
  memory: b => b['memory:m'] != null && `Рекорд: ${plural(b['memory:m'], 'ход', 'хода', 'ходов')}`,
  merge: b => b.merge && `Рекорд: ${b.merge}`,
  flyer: b => b.flyer && `Рекорд: ${b.flyer}`,
  sudoku: b => b['sudoku:m'] != null && `Рекорд: ${fmtTime(b['sudoku:m'])}`,
  rps: b => b.rps && `Серия побед: ${b.rps}`,
  bubbles: b => b.bubbles && `Пройден уровень ${b.bubbles}`,
  rope: b => b.rope && `Собрано ${plural(b.rope, 'звезда', 'звезды', 'звёзд')}`,
  jigsaw: b => b.jigsaw && `Собрано картинок: ${b.jigsaw}`,
  defense: b => b.defense && `Лучшая волна: ${b.defense}`,
  chess: b => b.chess && `Побед: ${b.chess}`,
  shop: b => b.shop > 60 && `Рекорд: ${plural(b.shop, 'монета', 'монеты', 'монет')}`,
  life: b => b.life && `Лучшая жизнь: ${b.life}`,
  words: b => b.words && `Рекорд: ${plural(b.words, 'слово', 'слова', 'слов')}`,
  whoami: b => b.whoami && `Рекорд: ${b.whoami} за минуту`,
};
async function showBests() {
  const b = await bests();
  for (const [id, text] of Object.entries(BEST)) {
    const t = text(b), el = t && $(`[data-id="${id}"] .ds`);
    if (el) { el.textContent = t; el.classList.add('best'); }
  }
}
// рекорды — на сервер, в ответ место в общем зачёте
async function showPlace() {
  const r = await sendScores();
  if (!r?.rank && !r?.requests) return;
  $('#place').textContent = r.requests ? `${plural(r.requests, 'заявка', 'заявки', 'заявок')} в друзья` : `Ты на ${r.rank}-м месте, ${plural(r.points, 'очко', 'очка', 'очков')}`;
  if (r.requests) $('#sign').href = 'top/?friends=1';
  $('#place').classList.add('on');
}

function countdown() {
  const now = new Date(), p = n => String(n).padStart(2, '0');
  if (now.getMonth() === 0 && now.getDate() <= 7) { $('#cd').textContent = 'С Новым годом!'; return; }
  const s = Math.max(0, Math.floor((new Date(now.getFullYear() + 1, 0, 1) - now) / 1000)), d = Math.floor(s / 86400), r = s % 86400;
  $('#cd').textContent = `До Нового года ${d ? `${plural(d, 'день', 'дня', 'дней')} ` : ''}${p(Math.floor(r / 3600))}:${p(Math.floor((r % 3600) / 60))}:${p(r % 60)}`;
}

initPage({ back: null, theme: '#0b0a11' });
bindSoundButtons();
showBests();
showPlace();
snow($('#snow'), 46);
const hello = name => { if (name) $('#hello').textContent = `Привет, ${name}!`; };
hello(tg?.initDataUnsafe?.user?.first_name);
needNick().then(hello);
countdown();
setInterval(countdown, 1000);

$('.wall').addEventListener('click', e => {
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  haptic.impact('light');
  sound.play('confirm'); location.href = a.getAttribute('href');
});

// второй кадр гирлянды нужен только для мигания, поэтому грузим его последним
const bulbs = () => { $('#bulbs').src = art('roof-b'); };
if (document.readyState === 'complete') bulbs(); else addEventListener('load', bulbs);
