// «Камень, ножницы, бумага» до 3 побед: против Деда Мороза или друга по сети.
// По сети чужой выбор сервер (party.py) присылает, только когда выбрали оба.
import { $, $$, sound, haptic, art, img, initPage, toHub, sleep, pick, result, closeResult, saveBest, getBest, confirmBox, toast } from '../../core/core.js';
import { Party, entry, waiting, rematch, rematchState, phrases } from '../../core/party.js';

const MOVES = ['rock', 'scissors', 'paper'];
const BEATS = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
const COUNTER = { rock: 'paper', scissors: 'rock', paper: 'scissors' };
const WHY = { rock: 'Камень тупит ножницы', scissors: 'Ножницы режут бумагу', paper: 'Бумага укрывает камень' };
const TAUNTS = {
  win: ['Хо-хо-хо, этот мой!', 'Борода не подвела!', 'Подарки пока у меня', 'Я эту игру ещё в прошлом веке выиграл'],
  lose: ['Ах ты ж! Хорошо сыграл', 'Ну ничего, отыграюсь', 'Мороз крепчает…', 'Ловко!'],
  draw: ['Одинаково думаем!', 'Ещё раз!', 'Ничья, внучек'],
};

let me = 0, bot = 0, busy = false, streak = 0, bestStreak = 0, screen = '', token = 0;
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
const lock = off => $$('.throw').forEach(b => { b.disabled = off; if (!off) b.classList.remove('mine'); });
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

// взмах кулаками, открытие рук и итог раунда; одинаково для обоих режимов
async function clash(mine, his) {
  const my = token, v = $('#verdict');
  v.className = 'verdict';
  setHand($('#handMe'), 'fist', 'shake');
  setHand($('#handBot'), 'fist', 'shake');
  haptic.tap();
  for (const w of ['Камень…', 'Ножницы…', 'Бумага!']) {
    v.textContent = w;
    sound.play('click', { vol: 0.4, rate: 1.1 });
    await sleep(360);
    if (my !== token) return null;
  }
  setHand($('#handMe'), mine, 'reveal');
  setHand($('#handBot'), his, 'reveal');
  sound.play('drop', { vol: 0.6 });
  await sleep(380);
  if (my !== token) return null;
  const res = mine === his ? 'draw' : BEATS[mine] === his ? 'win' : 'lose';
  if (res === 'win') me++; else if (res === 'lose') bot++;
  v.className = `verdict pop ${res === 'win' ? 'good' : res === 'lose' ? 'bad' : 'draw'}`;
  v.textContent = res === 'win' ? WHY[mine] : res === 'lose' ? WHY[his] : 'Ничья';
  if (res !== 'draw') {
    setHand($('#handMe'), mine, res === 'win' ? 'win' : 'lose');
    setHand($('#handBot'), his, res === 'win' ? 'lose' : 'win');
  }
  sound.play(res === 'win' ? 'select' : res === 'lose' ? 'hit' : 'toggle', { vol: res === 'lose' ? 0.4 : 0.6 });
  haptic.impact(res === 'draw' ? 'light' : 'medium');
  pips();
  return res;
}

async function play(mine) {
  if (busy) return;
  busy = true;
  lock(true);
  const his = botMove(), my = token;
  if (hist.length) trans[hist[hist.length - 1]][mine]++;
  hist.push(mine);
  const res = await clash(mine, his);
  if (!res) return;
  $('#taunt').textContent = pick(TAUNTS[res === 'win' ? 'lose' : res === 'lose' ? 'win' : 'draw']);
  const end = me >= 3 || bot >= 3;
  await sleep(end ? 700 : 500);
  if (my !== token) return;
  if (end) return matchEnd();
  busy = false;
  lock(false);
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
    buttons: [{ text: 'Ещё матч', cls: 'btn-primary', onClick: reset }, { text: 'Сменить соперника', onClick: menu }],
  });
}

function ready(text) {
  setHand($('#handMe'), 'fist');
  setHand($('#handBot'), 'fist');
  const v = $('#verdict');
  v.className = 'verdict';
  v.textContent = text;
}
function open(name) {
  screen = name; token++; closeResult();
  const f = name === 'santa' || name === 'net';
  $('#fight').hidden = !f; $('#app').hidden = f; $('#tb').hidden = $('#btnSay').hidden = name !== 'net';
  if (f) $('#app').innerHTML = '';
}
function reset() {
  open('santa');
  me = 0; bot = 0; busy = false;
  $('#foePic').src = art('santa'); $('#foeName').textContent = 'Дед Мороз';
  pips();
  ready('Твой ход');
  $('#taunt').textContent = 'Ну что, сыграем до трёх побед?';
  lock(false);
}
function menu() {
  open('menu');
  $('#app').innerHTML = `<div class="center">${img('win-rps', 'wide')}<h2>До трёх побед</h2><p>Дед Мороз запоминает твои привычки, а друга можно перехитрить.${bestStreak ? ` Лучшая серия: ${bestStreak}.` : ''}</p></div><div class="stack"><button class="btn btn-primary" id="mSanta">Против Деда Мороза</button><button class="btn btn-second" id="mNet">С другом онлайн</button></div>`;
  $('#mSanta').onclick = () => { sound.play('confirm'); reset(); };
  $('#mNet').onclick = () => { sound.play('confirm'); lobby(); };
}

// ---------- по сети ----------
const P = new Party('rps'), FACES = ['kid', 'snowman'];
const OPT = { pic: 'mitten', title: 'Дуэль с другом', text: 'Играете до трёх побед, каждый со своего телефона. На выбор 12 секунд.', rival: 'Случайный соперник', invite: 'Камень, ножницы, бумага! До трёх побед', faces: FACES, out: () => lobby() };
let N = null, chain = Promise.resolve();
const foe = () => P.room.players.find(p => p.i !== P.me), after = f => { const my = token; chain = chain.then(() => (my === token ? f() : null)).catch(e => console.error(e)); };
function lobby() { open('lobby'); N = null; entry($('#app'), P, OPT); }
const bubble = t => { $('#taunt').textContent = t; };
function throwNet(m) {
  if (!N || N.sent || busy) return;
  N.sent = m; lock(true); $(`.throw[data-m=${m}]`).classList.add('mine');
  P.send({ t: 'r_pick', n: N.n, m }); sound.play('click'); haptic.impact('light');
  $('#verdict').textContent = N.foeReady ? 'Открываемся' : 'Ждём соперника';
}
function turn(m, until) {
  busy = false; N = { n: m.n, until, time: m.time, sent: m.mine || null, foeReady: m.ready.some(i => i !== P.me) };
  me = m.scores[P.me]; bot = m.scores[1 - P.me]; pips(); lock(!!N.sent); if (N.sent) $(`.throw[data-m=${N.sent}]`).classList.add('mine');
  ready(N.sent ? 'Ждём соперника' : 'Твой ход'); bubble(m.n === 1 ? 'Ну что, начнём?' : pick(['Думаю…', 'Сейчас, сейчас', 'Угадай, что у меня']));
}
P.on({
  p_room(r) {
    if (r.phase === 'wait') { open('wait'); return waiting($('#app'), P, OPT); }
    if (r.phase === 'play') {
      if (screen !== 'net' || $('#resultModal')) { open('net'); chain = Promise.resolve(); N = null; me = bot = 0; pips(); lock(true); ready('Готовимся'); $('#foePic').src = art(FACES[foe().i]); $('#foeName').textContent = foe().name; bubble('Привет!'); }
      if (!foe().on) bubble('Связь пропала, сейчас вернусь');
      return;
    }
    if (screen !== 'net') { P.leave(); return lobby(); }
    if ($('#resultModal')) return rematchState(P);
    if (r.result.why === 'left') { token++; chain = Promise.resolve(); }
    after(() => ending(P.room));
  },
  r_turn(m) { const until = performance.now() + m.left * 1000; after(() => turn(m, until)); },
  r_ready(m) { if (m.i !== P.me && N) { N.foeReady = true; if (!N.sent) { bubble('Выбор сделан. Теперь ты!'); sound.play('toggle', { vol: 0.5 }); haptic.tap(); } } },
  r_show(m) {
    after(async () => {
      if (N) N.until = 0; busy = true; lock(true);
      const res = await clash(m.picks[P.me], m.picks[1 - P.me]); if (!res) return;
      bubble(m.late.includes(P.me) ? 'Время вышло, рука решила сама' : m.late.length ? 'Ой, задумался и рука решила сама' : { win: 'Ах ты ж! Ловко', lose: 'Этот раунд мой!', draw: 'Мысли сошлись!' }[res]);
      await sleep(m.last ? 600 : 300);
    });
  },
  p_closed(m) { if (screen !== 'menu') lobby(); toast({ expired: 'Комната закрылась', elsewhere: 'Игра открыта в другом окне' }[m.reason] || 'Эта игра уже закончилась'); },
  link(m) { if (!m.on && P.room) toast('Связь пропала, возвращаемся'); }, fail(m) { toast(m.text); if (screen === 'load') menu(); }, p_error() { if (screen === 'load') lobby(); },
});
function ending(r) {
  if (!r?.result) return; const left = r.result.why === 'left', won = r.result.win === r.you; busy = true; lock(true); if (N) N.until = 0;
  result({ icon: won ? 'gift' : FACES[1 - r.you], title: left ? 'Соперник вышел' : won ? 'Победа!' : 'Поражение', sub: left ? 'Победа засчитана тебе' : won ? 'Три раунда твои' : 'Реванш всё исправит', lose: !won, stats: [[`${me} : ${bot}`, 'счёт']], buttons: rematch(P, lobby) }); rematchState(P);
}
setInterval(() => { if (screen !== 'net') return; const left = N?.until ? Math.max(0, (N.until - performance.now()) / 1000) : 0, t = $('#tb'); t.firstElementChild.style.transform = `scaleX(${N?.until ? left / N.time : 0})`; t.classList.toggle('hot', left < 4); }, 100);
phrases(P, $('#btnSay'), (i, text) => (i === P.me ? toast(text) : bubble(text)));

const throwIt = m => (screen === 'net' ? throwNet(m) : screen === 'santa' ? play(m) : null);
$('#picks').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b && !b.disabled) { sound.unlock(); throwIt(b.dataset.m); } });
addEventListener('keydown', e => { const m = { 1: 'rock', 2: 'scissors', 3: 'paper' }[e.key]; if (m && !$('#resultModal') && e.target.id !== 'pCode') throwIt(m); });
async function back() {
  if (screen === 'menu' || screen === 'load') { P.close(); return toHub(); }
  if (screen === 'net' && P.room?.phase === 'play' && !(await confirmBox('Выйти из матча? Сопернику засчитают победу.'))) return;
  sound.play('back'); if (P.room) { P.leave(); return lobby(); } menu();
}
$('#btnBack').addEventListener('click', back);

initPage({ back });
streak = +(localStorage.getItem('rps_streak') || 0);
bestStreak = (await getBest('rps')) || 0;
if (P.enter()) { open('load'); $('#app').innerHTML = `<div class="center">${img('mitten', 'pic wob')}<h2>Подключаемся</h2></div>`; } else menu();
window.__game = { P, get screen() { return screen; }, get N() { return N; }, get busy() { return busy; } };
