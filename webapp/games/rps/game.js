// «Камень, ножницы, бумага» против Деда Мороза, матч до 3 побед.
import { $, $$, sound, haptic, snow, initPage, toHub, sleep, pick, result, closeResult, saveBest, getBest } from '../../core/core.js';

// свои картинки: снежный камень, ножницы с красными ручками, подарочная бумага
const ART = {
  fist: `<path d="M26 44 Q24 26 40 24 H66 Q80 24 80 40 V62 Q80 82 60 84 H44 Q24 84 24 64 Z" fill="#ffd2b0"/>
    <path d="M40 24 V42 M53 24 V42 M66 24 V42" stroke="#e8a985" stroke-width="3"/><path d="M24 54 Q12 50 14 40 Q18 32 30 38 L40 46" fill="#ffc49c" stroke="#e8a985" stroke-width="2"/>
    <rect x="30" y="80" width="44" height="16" rx="4" fill="#e63946"/><rect x="30" y="80" width="44" height="5" fill="#f4faff"/>`,
  rock: `<path d="M14 62 Q10 40 28 30 Q40 16 60 22 Q82 24 88 46 Q94 68 76 80 Q56 92 34 86 Q16 80 14 62Z" fill="#8a94a8"/>
    <path d="M28 30 Q40 16 60 22 Q82 24 88 46 Q70 36 54 40 Q38 42 28 30Z" fill="#f4faff"/>
    <path d="M30 60 Q40 54 48 62 M60 70 Q66 62 76 66" stroke="#6b7488" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="70" cy="52" r="3" fill="#a3adc0"/><circle cx="38" cy="74" r="2.5" fill="#a3adc0"/>`,
  scissors: `<path d="M50 50 L84 14" stroke="#cfd8e6" stroke-width="9" stroke-linecap="round"/><path d="M50 50 L84 14" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
    <path d="M50 50 L16 14" stroke="#b9c4d6" stroke-width="9" stroke-linecap="round"/><path d="M50 50 L16 14" stroke="#eef3fa" stroke-width="3" stroke-linecap="round"/>
    <circle cx="34" cy="72" r="15" fill="none" stroke="#e63946" stroke-width="8"/><circle cx="66" cy="72" r="15" fill="none" stroke="#e63946" stroke-width="8"/>
    <path d="M44 60 L50 50 L56 60" stroke="#e63946" stroke-width="8" fill="none" stroke-linejoin="round"/><circle cx="50" cy="50" r="4" fill="#ffd166"/>`,
  paper: `<path d="M18 14 H70 L84 28 V88 H18 Z" fill="#2ec27e"/><path d="M70 14 V28 H84 Z" fill="#1d8f5b"/>
    <g fill="#f4faff"><path d="M32 30 l2.5 5 5.5 .8-4 3.8 1 5.4-5-2.6-5 2.6 1-5.4-4-3.8 5.5-.8z"/><path d="M60 50 l2.5 5 5.5 .8-4 3.8 1 5.4-5-2.6-5 2.6 1-5.4-4-3.8 5.5-.8z"/><path d="M34 66 l2.5 5 5.5 .8-4 3.8 1 5.4-5-2.6-5 2.6 1-5.4-4-3.8 5.5-.8z"/></g>
    <g fill="#ffd166"><circle cx="58" cy="30" r="3"/><circle cx="36" cy="52" r="3"/><circle cx="68" cy="76" r="3"/></g>`,
};
const MOVES = ['rock', 'scissors', 'paper'];
const BEATS = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
const COUNTER = { rock: 'paper', scissors: 'rock', paper: 'scissors' };
const NAME = { rock: 'Камень', scissors: 'Ножницы', paper: 'Бумага' };
const TAUNTS = {
  win: ['Хо-хо-хо, этот мой!', 'Борода не подвела!', 'Подарки пока у меня 😉', 'Я эту игру ещё в прошлом веке выиграл'],
  lose: ['Ах ты ж! Хорошо сыграл', 'Ну ничего, отыграюсь', 'Мороз крепчает…', 'Ловко!'],
  draw: ['Одинаково думаем!', 'Ещё раз!', 'Ничья, внучек'],
};

let me = 0, bot = 0, busy = false, streak = 0, bestStreak = 0;
const hist = []; // ходы игрока
const trans = { rock: { rock: 1, scissors: 1, paper: 1 }, scissors: { rock: 1, scissors: 1, paper: 1 }, paper: { rock: 1, scissors: 1, paper: 1 } };

sound.preload(['select', 'drop', 'hit']);
$$('[data-art]').forEach(s => { s.innerHTML = ART[s.dataset.art]; });

function pips() {
  $('#pipsMe').innerHTML = [0, 1, 2].map(i => `<i class="${i < me ? 'on' : ''}"></i>`).join('');
  $('#pipsBot').innerHTML = [0, 1, 2].map(i => `<i class="${i < bot ? 'on' : ''}"></i>`).join('');
}
function setHand(el, art, cls = '') { el.innerHTML = ART[art]; el.setAttribute('class', `hand${el.id === 'handBot' ? ' top' : ''}${cls ? ' ' + cls : ''}`); }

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
  $$('.pick').forEach(b => { b.disabled = true; });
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
  v.textContent = res === 'win' ? `${NAME[mine]} бьёт! +1 тебе` : res === 'lose' ? `${NAME[his]} бьёт… +1 Деду` : 'Ничья!';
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
  $$('.pick').forEach(b => { b.disabled = false; });
}

async function matchEnd() {
  const won = me >= 3;
  streak = won ? streak + 1 : 0;
  localStorage.setItem('rps_streak', streak);
  let record = false;
  if (won) { const r = await saveBest('rps', streak); record = r.record; bestStreak = r.best; }
  $('#streak').textContent = `Серия побед: ${streak}`;
  result({
    icon: won ? '🏆' : '🎅', title: won ? 'Ты победил Деда Мороза!' : 'Дед Мороз победил', lose: !won, record,
    sub: won ? 'Подарок твой 🎁' : 'Хо-хо-хо! Попробуй ещё раз', stats: [[`${me}:${bot}`, 'счёт'], [streak, 'серия'], [bestStreak, 'лучшая серия']],
    buttons: [{ text: 'Ещё матч', cls: 'btn-primary snowcap', onClick: reset }, { text: 'Все игры', onClick: toHub }],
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
  v.textContent = 'Выбирай!';
  $('#taunt').textContent = 'Ну что, сыграем до трёх побед?';
  $$('.pick').forEach(b => { b.disabled = false; });
}

$('#picks').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { sound.unlock(); play(b.dataset.m); } });
addEventListener('keydown', e => { const m = { 1: 'rock', 2: 'scissors', 3: 'paper' }[e.key]; if (m && !$('#resultModal')) play(m); });
$('#btnBack').addEventListener('click', toHub);

initPage({ music: 'music_menu' });
snow($('#snow'), 35);
streak = +(localStorage.getItem('rps_streak') || 0);
bestStreak = (await getBest('rps')) || 0;
$('#streak').textContent = `Серия побед: ${streak}`;
reset();
