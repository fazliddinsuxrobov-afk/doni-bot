// Админка: обзор, игроки, рассылка. Данные отдаёт /api/admin/* и только тем, кто записан в ADMIN_IDS на сервере.
import { $, tg, sound, haptic, img, esc, plural, initPage, toHub, api, confirmBox, toast } from '../core/core.js';

const GAMES = { battleship: 'Морской бой', soccer: 'Футбол 1 на 1', drawduel: 'Рисуй и угадывай', chess: 'Шахматы 2.0', rps: 'Камень, ножницы, бумага', memory: 'Найди пары', merge: 'Снежный ком', flyer: 'Летучий снеговик', sudoku: 'Судоку', bubbles: 'Ёлочные шары', rope: 'Подарок на нитке', jigsaw: 'Пазлы', defense: 'Защита ёлки', shop: 'Магазин', life: 'Симулятор жизни', words: 'Цепочка слов', alias: 'Объясни слово', whoami: 'Кто я?', draw30: 'Нарисуй за 30 секунд', planetarium: 'Планетарий' };
const place = id => GAMES[id] || (id === 'top' ? 'Смотрит рейтинг' : 'В меню');
const pic = id => (GAMES[id] ? img(`win-${id}`) : img(id === 'top' ? 'cup' : 'hut'));
const FACES = ['snowman', 'kid', 'tree', 'gift', 'bell', 'star', 'hat', 'mitten', 'ball', 'candle', 'sock', 'cane'];
const face = name => FACES[[...name].reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7) % FACES.length];
const num = n => n.toLocaleString('ru-RU');
const people = n => plural(n, 'игрок', 'игрока', 'игроков').replace(/^\d+/, num(n));
const toPeople = n => plural(n, 'игроку', 'игрокам', 'игрокам').replace(/^\d+/, num(n));
const cap = s => s[0].toUpperCase() + s.slice(1);
const dur = m => (m < 60 ? `${m} мин` : m < 600 && m % 60 ? `${Math.floor(m / 60)} ч ${m % 60} мин` : `${num(Math.round(m / 60))} ч`);
const day = iso => new Date(`${iso}T12:00`);
const dayText = d => d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
const ago = sec => {
  const m = Math.max(0, Math.floor((Date.now() / 1000 - sec) / 60)), d = new Date(sec * 1000);
  return m < 2 ? 'только что' : m < 60 ? `${m} мин назад` : m < 60 * 12 ? `${Math.floor(m / 60)} ч назад` : d.toDateString() === new Date().toDateString() ? 'сегодня' : dayText(d);
};
const call = (name, data) => api(`admin/${name}`, data);
const empty = (art, title, text) => `<div class="empty">${img(art)}<b>${title}</b><p>${text}</p></div>`;

const app = $('#app'), spanBox = $('#span');
let tab = 'stats', span = 7, picked = null, stats = null, token = 0;
let q = '', list = [], total = 0;
let draft = { text: '', button: true }, casts = null, sending = false;

// ---------- обзор ----------
function chart(d) {
  const top = Math.max(1, ...d.days.map(x => x.n)), max = top <= 2 ? 2 : top <= 4 ? 4 : top <= 10 ? 10 : Math.ceil(top / 10 ** Math.floor(Math.log10(top))) * 10 ** Math.floor(Math.log10(top));
  const last = d.days.length - 1, step = d.days.length > 10 ? 7 : 1;
  const cols = d.days.map((x, i) => {
    const label = (last - i) % step ? '' : `<small>${step === 1 ? day(x.d).toLocaleDateString('ru-RU', { weekday: 'short' }) : day(x.d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '')}</small>`;
    return `<button class="col${i === picked ? ' on' : ''}" data-i="${i}" aria-label="${dayText(day(x.d))}: ${people(x.n)}"><i style="height:${x.n / max * 100}%"></i>${label}</button>`;
  }).join('');
  return `<h2 class="label">Игроки по дням</h2><p class="read" id="read">${read(d.days[picked], d.since)}</p>
    <div class="chart${step > 1 ? ' many' : ''}">${[0, 0.5, 1].map(k => `<div class="grid" style="bottom:${k * 100}%"><i>${num(max * k)}</i></div>`).join('')}${cols}</div>`;
}
const read = (x, since) => (!since || x.d < since ? `<b>${dayText(day(x.d))}</b>: тогда ещё не считали${x.new ? `, новых ${num(x.new)}` : ''}` : `<b>${dayText(day(x.d))}</b>: ${people(x.n)}, новых ${num(x.new)}, ${dur(x.mins)} в игре`);

function overview(d) {
  const top = Math.max(1, ...d.games.map(g => g.mins));
  return `<div class="now"><b>${num(d.online.length)}</b><span><i class="dot"></i>сейчас в Игротеке<br>всего ${people(d.players)}</span></div>
    ${d.online.length ? `<div class="rows">${d.online.slice(0, 12).map(p => `<button class="r" data-id="${p.id}">${pic(p.place)}<span class="t"><b>${esc(p.name)}</b><small>${place(p.place)}</small></span><span class="v off">${p.mins ? dur(p.mins) : 'только зашёл'}</span></button>`).join('')}</div>${d.online.length > 12 ? `<p class="hint">и ещё ${num(d.online.length - 12)}</p>` : ''}` : ''}
    <div id="spanAt"></div>
    <div class="tiles"><div class="stat"><b>${num(d.active)}</b><small>заходили</small></div><div class="stat"><b>${num(d.new)}</b><small>новых</small></div><div class="stat"><b>${dur(d.mins)}</b><small>в играх</small></div></div>
    ${d.days.length > 1 ? chart(d) : ''}
    <h2 class="label">Во что играют</h2>
    ${d.games.length ? `<div class="rows">${d.games.map(g => `<div class="r game">${pic(g.id)}<span class="t"><b>${place(g.id)}</b><div class="line"><i style="width:${g.mins / top * 72}%"></i><span>${dur(g.mins)}</span></div><small>${people(g.players)}, ${plural(g.opens, 'запуск', 'запуска', 'запусков')}</small></span></div>`).join('')}</div>` : empty('hut', 'Пока пусто', 'Как только кто-то откроет игру, она появится здесь.')}
    ${d.since ? `<p class="hint" style="margin-top:0">Заходы и время считаются с ${dayText(day(d.since))}.</p>` : ''}`;
}

// ---------- игроки ----------
const person = p => `<button class="r" data-id="${p.id}">${img(face(p.name))}<span class="t"><b>${esc(p.name)}</b><small>${p.tg && p.tg !== p.name ? `${esc(p.tg)}, ` : ''}с ${dayText(new Date(p.created * 1000))}</small></span><span class="v${p.place ? '' : ' off'}">${p.place ? '<i class="dot"></i>в сети' : ago(p.seen)}</span></button>`;
function showList() {
  const box = $('#list');
  if (!box) return;
  box.innerHTML = list.length ? `<div class="rows">${list.map(person).join('')}</div>${list.length < total ? '<button class="btn btn-second" id="more">Показать ещё</button>' : ''}`
    : empty('mitten', q ? 'Никого не нашлось' : 'Игроков пока нет', q ? 'Попробуй другой ник или имя.' : 'Здесь появятся все, кто открыл Игротеку.');
  $('#count').textContent = q ? `Нашлось: ${num(total)}` : `Всего ${people(total)}`;
}
async function loadPlayers(more = false) {
  const mine = ++token, d = await call('players', { q, skip: more ? list.length : 0 });
  if (mine !== token || tab !== 'players') return;
  if (!d) return void toast('Не получилось загрузить, попробуй ещё раз');
  list = more ? [...list, ...d.items.filter(p => !list.some(x => x.id === p.id))] : d.items;
  total = d.total;
  showList();
}
async function openPlayer(id) {
  const p = await call('player', { id });
  if (!p || p.error) return void toast('Не получилось открыть игрока');
  $('#who')?.remove();
  const w = document.createElement('div');
  w.className = 'modal'; w.id = 'who';
  w.innerHTML = `<div class="modal-card who" role="dialog" aria-label="${esc(p.name)}"><h1>${esc(p.name)}</h1><p>${p.place ? `<i class="dot"></i>${place(p.place)}` : `Был в игре: ${ago(p.seen)}`}</p>
    <div class="r-stats" style="grid-template-columns:repeat(3,1fr)"><div class="stat"><b>${dur(p.mins)}</b><small>в играх</small></div><div class="stat"><b>${num(p.wins)}</b><small>побед онлайн</small></div><div class="stat"><b>${p.rank ? num(p.rank) : '—'}</b><small>место</small></div></div>
    <div class="facts">${[['Имя в Telegram', esc(p.tg || '—')], ['Первый вход', dayText(new Date(p.created * 1000))], ['Заходил', plural(p.days, 'день', 'дня', 'дней')], ['Друзей', num(p.friends)], ['Рассылка', p.bot === null ? 'не запускал бота' : p.bot ? 'получит' : 'заблокировал бота'],
      ...p.games.map(g => [place(g.id), g.mins ? dur(g.mins) : plural(g.opens, 'запуск', 'запуска', 'запусков')])].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    <button class="btn btn-second small" id="whoNo">Закрыть</button></div>`;
  w.addEventListener('click', e => { if (e.target === w || e.target.closest('#whoNo')) { sound.play('back'); w.remove(); } });
  document.body.appendChild(w);
}

// ---------- рассылка ----------
const STATE = { run: 'Отправляется', done: 'Отправлено', stopped: 'Остановлено' };
function castItem(c) {
  const gone = c.sent + c.blocked + c.failed;
  const tail = [c.blocked && `заблокировали бота: ${num(c.blocked)}`, c.failed && `не дошло: ${num(c.failed)}`].filter(Boolean).join(', ');
  return `<div class="cast"><p>${esc(c.text)}</p>${c.state === 'run' ? `<div class="bar"><i style="width:${gone / c.total * 100}%"></i></div>` : ''}<small>${STATE[c.state]}: ${num(c.sent)} из ${num(c.total)}${tail ? `, ${tail}` : ''}<br>${cap(ago(c.at))}</small></div>`;
}
function castView() {
  const run = casts.items.some(c => c.state === 'run'), n = casts.audience;
  return `<textarea class="text" id="text" maxlength="3500" placeholder="Что написать игрокам?" aria-label="Текст рассылки">${esc(draft.text)}</textarea>
    <button class="check" id="withBtn" role="checkbox" aria-checked="${draft.button}"><i>✓</i>Добавить кнопку «Играть»</button>
    <div class="stack" id="castBtns" style="margin:8px 0 10px">${run ? '<button class="btn btn-second" id="halt">Остановить рассылку</button>' : `<button class="btn btn-second" id="test">Сначала отправить себе</button><button class="btn btn-primary" id="send">${n ? `Отправить ${toPeople(n)}` : 'Пока некому отправлять'}</button>`}</div>
    <p class="hint" style="margin:0 0 18px">Сообщение придёт тем, кто нажал «Старт» в боте.${casts.blocked ? ` Ещё ${plural(casts.blocked, 'человек заблокировал', 'человека заблокировали', 'человек заблокировали')} бота.` : ''}</p>
    <div id="casts">${history()}</div>`;
}
const history = () => (casts.items.length ? `<h2 class="label">Прошлые рассылки</h2><div class="rows">${casts.items.map(castItem).join('')}</div>` : '');
const lock = () => { for (const id of ['test', 'send']) { const b = $(`#${id}`); if (b) b.disabled = sending || !draft.text.trim() || (id === 'send' && !casts.audience); } };
async function loadCasts(quiet = false) {
  const was = casts?.items.some(c => c.state === 'run'), d = await call('casts');
  if (tab !== 'cast') return;
  if (!d) { if (!quiet) toast('Не получилось загрузить, попробуй ещё раз'); return; }
  casts = d;
  // пока идёт отправка, поле с текстом не трогаем
  if (quiet && was === d.items.some(c => c.state === 'run') && $('#casts')) $('#casts').innerHTML = history(); else render();
}
const WHY = { text: 'Напиши текст сообщения', busy: 'Прошлая рассылка ещё идёт', empty: 'Пока некому отправлять', bot: 'Бот не готов, попробуй позже' };
async function cast(test) {
  if (sending || !draft.text.trim()) return;
  if (!test && !(await confirmBox(`Отправить сообщение ${toPeople(casts.audience)}?`))) return;
  sending = true; lock();
  const d = await call('cast', { text: draft.text, button: draft.button, test });
  sending = false;
  if (test) toast(d?.test === 'ok' ? 'Готово, проверь чат с ботом' : d?.test === 'blocked' ? 'Сначала нажми «Старт» в боте' : WHY[d?.error] || 'Не получилось отправить');
  else if (d?.items) { casts = d; draft.text = ''; haptic.note('success'); render(); return; } else { toast(WHY[d?.error] || 'Не получилось. Проверь список рассылок, прежде чем отправлять снова'); await loadCasts(); return; }
  lock();
}

// ---------- экран ----------
function render() {
  spanBox.hidden = true;
  app.before(spanBox); // переключатель дней переживает перерисовку
  if (tab === 'stats' && stats) {
    app.innerHTML = overview(stats);
    $('#spanAt').replaceWith(spanBox);
    spanBox.hidden = false;
  } else if (tab === 'players') {
    app.innerHTML = `<input class="text" id="q" maxlength="32" placeholder="Ник или имя" aria-label="Найти игрока" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(q)}"><p class="read" id="count" style="margin-top:12px"></p><div id="list"></div>`;
    if (list.length) showList();
  } else if (tab === 'cast') { app.innerHTML = casts ? castView() : ''; if (casts) lock(); }
}
async function loadStats() {
  const mine = ++token, d = await call('stats', { days: span });
  if (mine !== token || tab !== 'stats') return !!d;
  app.classList.remove('wait');
  if (!d) return false;
  if (!stats || stats.days.length !== d.days.length || picked == null) picked = d.days.length - 1;
  stats = d;
  render();
  return true;
}
function go(t) {
  tab = t;
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.t === t);
  scrollTo(0, 0);
  app.classList.remove('wait');
  render();
  if (t === 'stats') loadStats(); else if (t === 'players') loadPlayers(); else loadCasts();
}

$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.t !== tab) { sound.play('click'); go(b.dataset.t); } });
spanBox.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || +b.dataset.d === span) return;
  sound.play('click');
  span = +b.dataset.d;
  for (const x of spanBox.children) x.classList.toggle('on', x === b);
  app.classList.add('wait');
  loadStats();
});
app.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.i) {
    picked = +b.dataset.i;
    haptic.tap();
    for (const c of document.querySelectorAll('.col')) c.classList.toggle('on', c === b);
    $('#read').innerHTML = read(stats.days[picked], stats.since);
  } else if (b.dataset.id) { sound.play('click'); openPlayer(+b.dataset.id); } else if (b.id === 'more') { sound.play('click'); b.disabled = true; loadPlayers(true); } else if (b.id === 'withBtn') { draft.button = !draft.button; b.setAttribute('aria-checked', draft.button); haptic.tap(); } else if (b.id === 'test' || b.id === 'send') { sound.play('click'); cast(b.id === 'test'); } else if (b.id === 'halt') { sound.play('click'); b.disabled = true; await call('stop'); loadCasts(); }
});
let typing = 0;
app.addEventListener('input', e => {
  if (e.target.id === 'text') { draft.text = e.target.value; lock(); }
  if (e.target.id === 'q') { q = e.target.value.trim(); clearTimeout(typing); typing = setTimeout(() => loadPlayers(), 250); }
});

initPage({ back: () => ($('#who') ? $('#who').remove() : toHub()), seen: false });
$('#btnBack').addEventListener('click', toHub);
(async () => {
  if (await loadStats()) {
    $('#tabs').hidden = false;
    // обзор обновляется сам, рассылка — пока идёт
    let n = 0;
    setInterval(() => {
      if (document.hidden || $('#who')) return;
      if (tab === 'stats') { if (++n % 8 === 0) loadStats(); } else if (tab === 'cast' && casts?.items.some(c => c.state === 'run')) loadCasts(true);
    }, 2000);
  } else app.innerHTML = empty('bell', 'Сюда нельзя', tg?.initData ? 'Админка открывается только хозяину бота. Если это ты, напиши боту /admin.' : 'Админка работает в Telegram: напиши боту /admin.');
})();
