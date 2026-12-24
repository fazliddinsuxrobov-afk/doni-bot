// «Камень, ножницы, бумага» против Деда Мороза, матч до 3 побед.
import { $, $$, sound, haptic, art, initPage, toHub, sleep, pick, result, closeResult, saveBest, getBest } from '../../core/core.js';

const MOVES = ['rock', 'scissors', 'paper'];
const BEATS = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
const COUNTER = { rock: 'paper', scissors: 'rock', paper: 'scissors' };
const WHY = { rock: 'Камень тупит ножницы', scissors: 'Ножницы режут бумагу', paper: 'Бумага укрывает камень' };
const TAUNTS = {
  win: ['Хо-хо-хо, этот мой!', 'Борода не подвела!', 'Подарки пока у меня', 'Я эту игру ещё в прошлом веке выиграл'],
  lose: ['Ах ты ж! Хорошо сыграл', 'Ну ничего, отыграюсь', 'Мороз крепчает…', 'Ловко!'],
  draw: ['Одинаково думаем!', 'Ещё раз!', 'Ничья, внучек'],
};

let me = 0, bot = 0, busy = false, streak = 0, bestStreak = 0;
const hist = []; // ходы игрока
const trans = { rock: { rock: 1, scissors: 1, paper: 1 }, scissors: { rock: 1, scissors: 1, paper: 1 }, paper: { rock: 1, scissors: 1, paper: 1 } };

sound.preload(['select', 'drop', 'hit']);

function pips() {
  $('#pipsMe').innerHTML = [0, 1, 2].map(i => `<i class="${i < me ? 'on' : ''}"></i>`).join('');
  $('#pipsBot').innerHTML = [0, 1, 2].map(i => `<i class="${i < bot ? 'on' : ''}"></i>`).join('');
}
// кулак — варежка: у Деда Мороза красная, у игрока зелёная
function setHand(el, what, cls = '') {
  const bot = el.id === 'handBot';
  el.src = art(what === 'fist' ? (bot ? 'mitten-red' : 'mitten') : what);
  el.className = `hand${bot && what === 'fist' ? '' : what === 'fist' ? ' flip' : ''}${cls ? ' ' + cls : ''}`;
}
['rock', 'scissors', 'paper', 'mitten', 'mitten-red'].forEach(k => { new Image().src = art(k); });

// Дед Мороз смотрит, что игрок обычно выбирает после прошлого хода, иногда ходит случайно
function botMove() {
  if (hist.length < 2 || Math.random() < 0.3) return pick(MOVES);
  const prev = hist[hist.length - 1];
  const row = trans[prev];
  const total = row.rock + row.scissors + row.paper;
  let r = Math.random() * total, guess = 'rock';
  for (const m of MOVES) { r -= row[m]; if (r <= 0) { guess = m; break; } }
  return COUNTER[guess];
}

async function play(mine) {
  if (busy) return;
  busy = true;
  $$('.throw').forEach(b => { b.disabled = true; });
  const his = botMove();
  if (hist.length) trans[hist[hist.length - 1]][mine]++;
  hist.push(mine);
  const v = $('#verdict');
  v.className = 'verdict';
  setHand($('#handMe'), 'fist', 'shake');
  setHand($('#handBot'), 'fist', 'shake');
  haptic.tap();
  for (const w of ['Камень…', 'Ножницы…', 'Бумага!']) {
    v.textContent = w;
    sound.play('click', { vol: 0.4, rate: 1.1 });
    await sleep(360);
  }
  setHand($('#handMe'), mine, 'reveal');
  setHand($('#handBot'), his, 'reveal');
  sound.play('drop', { vol: 0.6 });
  await sleep(380);
  let res;
  if (mine === his) res = 'draw';
  else if (BEATS[mine] === his) { res = 'win'; me++; } else { res = 'lose'; bot++; }
  v.className = `verdict pop ${res === 'win' ? 'good' : res === 'lose' ? 'bad' : 'draw'}`;
  v.textContent = res === 'win' ? WHY[mine] : res === 'lose' ? WHY[his] : 'Ничья';
  if (res !== 'draw') {
    setHand($('#handMe'), mine, res === 'win' ? 'win' : 'lose');
    setHand($('#handBot'), his, res === 'win' ? 'lose' : 'win');
  }
  $('#taunt').textContent = pick(TAUNTS[res === 'win' ? 'lose' : res === 'lose' ? 'win' : 'draw']);
  sound.play(res === 'win' ? 'select' : res === 'lose' ? 'hit' : 'toggle', { vol: res === 'lose' ? 0.4 : 0.6 });
  haptic.impact(res === 'draw' ? 'light' : 'medium');
  pips();
  if (me >= 3 || bot >= 3) { await sleep(700); return matchEnd(); }
  await sleep(500);
  busy = false;
  $$('.throw').forEach(b => { b.disabled = false; });
}

async function matchEnd() {
  const won = me >= 3;
  streak = won ? streak + 1 : 0;
  localStorage.setItem('rps_streak', streak);
  let record = false;
  if (won) { const r = await saveBest('rps', streak); record = r.record; bestStreak = r.best; }
  result({
    icon: won ? 'gift' : 'santa', title: won ? 'Ты обыграл Деда Мороза!' : 'Дед Мороз победил', lose: !won, record,
    sub: won ? 'Подарок твой' : 'Хо-хо-хо! Попробуй ещё раз', stats: [[`${me}:${bot}`, 'счёт'], [streak, 'серия'], [bestStreak, 'лучшая серия']],
    buttons: [{ text: 'Ещё матч', cls: 'btn-primary', onClick: reset }, { text: 'Все игры', onClick: toHub }],
  });
}

function reset() {
  closeResult();
  me = 0; bot = 0; busy = false;
  pips();
  setHand($('#handMe'), 'fist');
  setHand($('#handBot'), 'fist');
  const v = $('#verdict');
  v.className = 'verdict';
  v.textContent = 'Твой ход';
  $('#taunt').textContent = 'Ну что, сыграем до трёх побед?';
  $$('.throw').forEach(b => { b.disabled = false; });
}

$('#picks').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { sound.unlock(); play(b.dataset.m); } });
addEventListener('keydown', e => { const m = { 1: 'rock', 2: 'scissors', 3: 'paper' }[e.key]; if (m && !$('#resultModal')) play(m); });
$('#btnBack').addEventListener('click', toHub);

initPage({ music: 'music_menu' });
streak = +(localStorage.getItem('rps_streak') || 0);
bestStreak = (await getBest('rps')) || 0;
reset();
