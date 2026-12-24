// Рейтинг: общий зачёт и таблица каждой игры. Всё считает сервер, /api/top.
import { $, tg, tgv, sound, haptic, img, esc, plural, fmtTime, initPage, toHub, api, sendScores } from '../core/core.js';

const num = n => n.toLocaleString('ru-RU');
const many = (a, b, c) => n => plural(n, a, b, c).replace(/^\d+/, num(n));
const wins = many('победа', 'победы', 'побед');
// игра → название и таблицы: ключ → [вкладка, как показать результат]
const GAMES = {
  battleship: ['Морской бой', { 'on:battleship': ['', wins] }],
  soccer: ['Футбол 1 на 1', { 'on:soccer': ['', wins] }],
  drawduel: ['Рисуй и угадывай', { 'on:drawduel': ['', wins] }],
  chess: ['Шахматы 2.0', { 'on:chess': ['', wins] }],
  rps: ['Камень, ножницы, бумага', { 'on:rps': ['Онлайн', wins], rps: ['Серия с Дедом Морозом', n => `${n} подряд`] }],
  memory: ['Найди пары', { 'memory:e': ['Лёгкий', many('ход', 'хода', 'ходов')], 'memory:m': ['Средний', many('ход', 'хода', 'ходов')], 'memory:h': ['Сложный', many('ход', 'хода', 'ходов')] }],
  merge: ['Снежный ком', { merge: ['', many('очко', 'очка', 'очков')] }],
  flyer: ['Летучий снеговик', { flyer: ['', many('льдина', 'льдины', 'льдин')] }],
  sudoku: ['Судоку', { 'sudoku:e': ['Лёгкий', fmtTime], 'sudoku:m': ['Средний', fmtTime], 'sudoku:h': ['Сложный', fmtTime] }],
  bubbles: ['Ёлочные шары', { bubbles: ['', n => `уровень ${n}`] }],
  rope: ['Подарок на нитке', { rope: ['', many('звезда', 'звезды', 'звёзд')] }],
  jigsaw: ['Пазлы', { jigsaw: ['', many('картинка', 'картинки', 'картинок')] }],
  defense: ['Защита ёлки', { defense: ['', n => `волна ${n}`] }],
  shop: ['Магазин', { shop: ['', many('монета', 'монеты', 'монет')] }],
  life: ['Симулятор жизни', { life: ['', many('очко', 'очка', 'очков')] }],
  words: ['Цепочка слов', { words: ['', many('слово', 'слова', 'слов')] }],
};
const FACES = ['snowman', 'kid', 'tree', 'gift', 'bell', 'star', 'hat', 'mitten', 'ball', 'candle', 'sock', 'cane'];
const face = name => FACES[[...name].reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7) % FACES.length];
const points = many('очко', 'очка', 'очков');
const app = $('#app');
let friends = false, game = null, tab = null, token = 0, last = null;

// ---------- таблица: пьедестал, строки, моё место внизу ----------
const row = (n, r, fmt, cls = '') => `<div class="r${r.me ? ' me' : ''} ${cls}"><span class="n">${n}</span>${img(face(r.name))}<span class="t"><b>${esc(r.me ? `${r.name} (ты)` : r.name)}</b></span><span class="v">${fmt(r.value)}</span></div>`;
function podium(items, fmt) {
  return `<div class="podium">${[1, 0, 2].map(i => { const r = items[i]; return `<div class="p${i + 1}${r?.me ? ' me' : ''}">${r ? `${img(face(r.name))}<span class="who">${esc(r.name)}</span><span class="val">${fmt(r.value)}</span>` : '<span class="val">свободно</span>'}<div class="step">${i + 1}</div></div>`; }).join('')}</div>`;
}
function table(b, fmt, show = 50, cls = 'mine') {
  const items = b.items.slice(0, show), rest = items.slice(3), mine = b.me && b.me.rank > items.length;
  return podium(b.items, fmt) + (rest.length ? `<div class="rows">${rest.map((r, i) => row(i + 4, r, fmt)).join('')}</div>` : '')
    + (mine ? row(b.me.rank, { name: last.name, value: b.me.value, me: true }, fmt, cls) : '');
}
const empty = (pic, title, text, btn = '') => `<div class="empty">${img(pic)}<b>${title}</b><p>${text}</p>${btn}</div>`;

// ---------- экраны ----------
function overview(d) {
  const t = d.top, alone = friends && !d.friends;
  return `<div class="you"><span>Тебя видят как <b>${esc(d.nick || d.name || 'Игрок')}</b></span><button id="nick">Сменить имя</button></div>
    ${alone ? empty('mitten', 'Здесь будут друзья', 'Добавь их по нику в «Морском бое», в разделе «Онлайн», и сравнивайте результаты.', `<button class="btn btn-primary" data-go="battleship">Добавить друзей</button>${d.link ? '<button class="btn btn-second" id="share">Позвать в Игротеку</button>' : ''}`)
    : t.items.length ? table(t, points, 10, 'own') + '<p class="hint" style="margin:0 0 6px">За первое место в игре дают 25 очков, за второе 18, за третье 15 и так до десятого.</p>'
    : empty('cup', 'Таблица пока пустая', 'Поставь рекорд в любой игре, и первое место твоё.')}
    ${alone ? '' : `<h2 class="label">По играм</h2><div class="rows">${d.games.filter(g => GAMES[g.id]).map(g => {
      const [name, boards] = GAMES[g.id], fmt = boards[g.key]?.[1] || num, lead = g.lead;
      return `<button class="r g" data-id="${g.id}">${img(`win-${g.id}`)}<span class="t"><b>${name}</b><small>${lead ? `${lead.me ? 'Лидер — ты' : esc(lead.name)}: ${fmt(lead.value)}` : 'Ещё никто не играл'}</small></span><span class="v ${g.rank ? 'on' : 'no'}">${g.rank ? `${g.rank}-е` : '—'}</span></button>`;
    }).join('')}</div>`}`;
}
function single(d) {
  const [, boards] = GAMES[game], b = d.boards.find(x => x.key === tab), fmt = boards[tab][1], online = tab.startsWith('on:');
  return (b.items.length ? table(b, fmt) : empty(`win-${game}`, friends ? 'Друзья ещё не играли' : 'Первое место свободно', online ? 'Здесь считаются победы над живыми соперниками.' : 'Сыграй, и твой результат появится здесь.'))
    + `<div class="stack" style="margin:${b.items.length ? '4px' : '0'} 0 12px"><button class="btn btn-primary" data-go="${game}">Играть</button></div>`
    + (b.items.length && online ? '<p class="hint" style="margin:0">Считаются только победы онлайн.</p>' : '');
}
function tabs() {
  const list = game ? Object.entries(GAMES[game][1]) : [];
  $('#tabs').hidden = list.length < 2;
  $('#tabs').innerHTML = list.map(([k, [n]]) => `<button data-k="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('');
}

let data = null;
function draw() { app.innerHTML = game ? single(data) : overview(data); tabs(); }
async function load() {
  const my = ++token;
  $('#title').textContent = game ? GAMES[game][0] : 'Рейтинг';
  tabs(); app.classList.add('wait');
  const d = await api('top', { friends, game });
  if (my !== token) return;
  app.classList.remove('wait');
  if (!d) {
    app.innerHTML = tg?.initData ? empty('candle', 'Не удалось загрузить', 'Проверь интернет и попробуй ещё раз.', '<button class="btn btn-primary" id="retry">Повторить</button>')
      : empty('cup', 'Рейтинг работает в Telegram', 'Открой Игротеку через бота, и увидишь своё место.');
    return;
  }
  if (!game) last = { name: d.nick || d.name || 'Игрок' };
  data = d;
  if (game && !d.boards.some(b => b.key === tab)) tab = d.boards[0].key;
  draw();
}
function open(id, key) { game = id; tab = key || null; if (id && !tab) tab = Object.keys(GAMES[id][1])[0]; app.innerHTML = ''; scrollTo(0, 0); load(); }

// ---------- смена имени ----------
function rename() {
  const w = document.createElement('div');
  w.className = 'modal'; w.id = 'nickBox';
  w.innerHTML = `<div class="modal-card"><h1>Как тебя называть?</h1><p>От 3 до 16 знаков: буквы, цифры и подчёркивание.</p>
    <input class="text" id="nickIn" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(data.nick || '')}"><div class="err" id="nickErr"></div>
    <div class="stack"><button class="btn btn-primary" id="nickOk">Сохранить</button><button class="btn btn-second small" id="nickNo">Отмена</button></div></div>`;
  document.body.appendChild(w);
  const input = $('#nickIn'), save = async () => {
    const v = input.value.trim();
    if (!/^[A-Za-zА-Яа-яЁё0-9_]{3,16}$/.test(v)) { $('#nickErr').textContent = 'Подойдут только буквы, цифры и _, от 3 до 16 знаков'; sound.play('error'); return; }
    $('#nickOk').disabled = true; const r = await api('nick', { nick: v });
    if (!w.isConnected) return; $('#nickOk').disabled = false;
    if (r?.nick) { sound.play('confirm'); w.remove(); load(); } else { $('#nickErr').textContent = r?.error === 'taken' ? 'Это имя уже занято' : 'Не получилось сохранить, попробуй ещё раз'; sound.play('error'); }
  };
  input.focus();
  input.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
  w.addEventListener('click', e => { if (e.target.id === 'nickOk') save(); else if (e.target.id === 'nickNo' || e.target === w) { sound.play('back'); w.remove(); } });
}

// ---------- нажатия ----------
app.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  haptic.tap();
  if (b.dataset.go) { sound.play('confirm'); location.href = `../games/${b.dataset.go}/`; return; }
  sound.play('click');
  if (b.dataset.id) { const g = data.games.find(x => x.id === b.dataset.id); open(b.dataset.id, g?.key); }
  else if (b.id === 'nick') rename();
  else if (b.id === 'retry') load();
  else if (b.id === 'share') { const u = `https://t.me/share/url?url=${encodeURIComponent(data.link)}&text=${encodeURIComponent('Заходи в Игротеку, посмотрим, кто кого обыграет')}`; if (tgv('6.1')) tg.openTelegramLink(u); else window.open(u); }
});
$('#who').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || !!b.dataset.f === friends) return;
  friends = !!b.dataset.f; sound.play('toggle'); haptic.tap();
  $('#who').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  load();
});
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.k === tab || !data?.boards) return; tab = b.dataset.k; sound.play('toggle'); haptic.tap(); draw(); });

function back() {
  if ($('#nickBox')) { $('#nickBox').remove(); return; }
  if (!game) return toHub();
  sound.play('back'); open(null);
}
$('#btnBack').addEventListener('click', back);
initPage({ back });
sendScores().then(load); // сначала свежие рекорды, потом таблица
window.__top = { open, GAMES, get data() { return data; } };
