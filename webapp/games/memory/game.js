// «Найди пары»: открывай по две карточки и ищи одинаковые.
import { $, $$, sound, haptic, snow, initPage, toHub, shuffle, sleep, fmtTime, result, closeResult, saveBest } from '../../core/core.js';
import { ART, ART_KEYS } from './art.js';

const LEVELS = { e: { cols: 3, pairs: 6 }, m: { cols: 4, pairs: 8 }, h: { cols: 4, pairs: 10 } };
let level = localStorage.getItem('memory_level') || 'm';
let cards = [], open = [], moves = 0, found = 0, combo = 0, t0 = 0, timer = 0, lock = false, gid = 0;

sound.preload(['rotate', 'drop']);

function start() {
  closeResult();
  gid++;
  const { cols, pairs } = LEVELS[level];
  const keys = shuffle([...ART_KEYS]).slice(0, pairs);
  cards = shuffle([...keys, ...keys]).map((k, i) => ({ k, i, done: false }));
  open = []; moves = 0; found = 0; combo = 0; t0 = 0; lock = false;
  clearInterval(timer);
  $('#time').textContent = '0:00';
  $('#moves').textContent = '0';
  const board = $('#board');
  board.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  board.innerHTML = cards.map((c, i) => `<button class="c" data-i="${i}" style="animation-delay:${i * 35}ms">
    <div class="b"></div><div class="f"><svg viewBox="0 0 100 100">${ART[c.k]}</svg></div></button>`).join('');
  $$('#levels button').forEach(b => b.classList.toggle('on', b.dataset.l === level));
  fitBoard();
}

// карточки должны влезть по высоте экрана
function fitBoard() {
  const { cols, pairs } = LEVELS[level];
  const rows = Math.ceil((pairs * 2) / cols);
  const board = $('#board');
  const top = board.getBoundingClientRect().top;
  const availH = innerHeight - top - 24;
  const maxW = Math.min(460, ((availH - (rows - 1) * 10) / rows) * 0.75 * cols + (cols - 1) * 10);
  board.style.maxWidth = `${Math.max(240, maxW)}px`;
}

async function flip(i) {
  const c = cards[i];
  if (lock || c.done || open.includes(i)) return;
  if (!t0) { t0 = Date.now(); timer = setInterval(() => { $('#time').textContent = fmtTime((Date.now() - t0) / 1000); }, 500); }
  const el = $(`.c[data-i="${i}"]`);
  el.classList.add('open');
  sound.play('rotate', { vol: 0.6 });
  haptic.tap();
  open.push(i);
  if (open.length < 2) return;
  moves++;
  $('#moves').textContent = moves;
  const [a, b] = open;
  const g = gid;
  if (cards[a].k === cards[b].k) {
    open = [];
    cards[a].done = cards[b].done = true;
    found++;
    combo++;
    await sleep(250);
    if (g !== gid) return;
    for (const j of [a, b]) $(`.c[data-i="${j}"]`).classList.add('done');
    sound.play('confirm', { rate: 1 + Math.min(combo, 5) * 0.06 });
    haptic.impact('medium');
    if (combo >= 2) showCombo(combo);
    if (found === LEVELS[level].pairs) finish();
  } else {
    combo = 0;
    lock = true;
    await sleep(650);
    if (g !== gid) return;
    for (const j of [a, b]) {
      const e = $(`.c[data-i="${j}"]`);
      e.classList.add('miss');
      setTimeout(() => e.classList.remove('open', 'miss'), 380);
    }
    sound.play('drop', { vol: 0.6 });
    await sleep(420);
    open = [];
    lock = false;
  }
}

function showCombo(n) {
  const el = document.createElement('div');
  el.className = 'combo';
  el.textContent = `Комбо ×${n}!`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

async function finish() {
  clearInterval(timer);
  const sec = Math.round((Date.now() - t0) / 1000);
  const { record, best } = await saveBest(`memory:${level}`, moves, true);
  await sleep(600);
  result({
    icon: '🎄', title: 'Все пары!', sub: `Уровень: ${{ e: 'лёгкий', m: 'средний', h: 'сложный' }[level]}`, record,
    stats: [[moves, 'ходов'], [fmtTime(sec), 'время'], [best, 'рекорд']],
    buttons: [{ text: 'Ещё раз', cls: 'btn-primary snowcap', onClick: start }, { text: 'Все игры', onClick: toHub }],
  });
}

initPage({ music: 'music_menu' });
snow($('#snow'), 40);
$('#btnBack').addEventListener('click', toHub);
$('#board').addEventListener('click', e => { const b = e.target.closest('.c'); if (b) flip(+b.dataset.i); });
$('#levels').addEventListener('click', e => {
  const b = e.target.closest('[data-l]');
  if (!b || b.dataset.l === level) return;
  level = b.dataset.l;
  localStorage.setItem('memory_level', level);
  sound.play('toggle');
  haptic.tap();
  start();
});
addEventListener('resize', fitBoard);
start();
