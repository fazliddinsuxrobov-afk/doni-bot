// «Рисуй и угадывай»: по очереди рисуют по сети, остальные пишут догадки. Ход, время и очки ведёт сервер (party.py).
import { $, sound, haptic, img, esc, icon, initPage, toHub, confirmBox, toast, confetti } from '../../core/core.js';
import { WORDS, deck } from '../../core/words-ru.js';
import { pad, tools } from '../../core/pad.js';
import { Party, entry, waiting } from '../../core/party.js';

const FACES = ['santa', 'snowman', 'queen', 'kid', 'mitten-red', 'star'], app = $('#app'), page = $('#page'), P = new Party('drawduel'), next = deck(WORDS.draw);
let view = '', T = null, pd = null, log = [], done = new Set(), end = 0, span = 1, beep = 0, sung = false; sound.preload(['notify', 'select', 'drop']);
const face = i => FACES[i % FACES.length], who = i => esc(P.name(i)), mine = () => T?.drawer === P.me;
const OPT = { pic: 'win-drawduel', title: 'Рисуй по сети', text: 'Один рисует, остальные угадывают со своих телефонов. От двух до шести игроков.', rival: 'Случайный игрок', invite: 'Порисуем? Угадай, что у меня получилось', faces: FACES, out: () => menu() };
const show = (name, play = false) => { view = name; page.classList.toggle('play', play); if (!play) { document.activeElement?.blur(); page.classList.remove('kb'); } };

function menu() { T = null; show('menu'); $('#chip').hidden = true; entry(app, P, OPT); }
function wait() { T = null; show('wait'); $('#chip').hidden = true; waiting(app, P, OPT); }
const chip = () => { $('#chip').hidden = false; $('#chip').textContent = `${T.n} из ${T.total}`; };
const clock = left => { end = performance.now() + left * 1000; beep = 6; };
setInterval(() => {
  const b = $('#tb'); if (!b) return; const left = Math.max(0, (end - performance.now()) / 1000); b.firstChild.style.transform = `scaleX(${Math.min(1, left / span)})`; b.classList.toggle('hot', left < 10);
  if (left < beep && left > 0 && view === 'draw') { beep = Math.floor(left); sound.play('click', { vol: 0.4 }); }
}, 100);

// выбор слова
function choose() {
  show('choose'); chip(); log = []; done = new Set(); sung = false; span = 16; clock(T.left);
  const bar = '<div class="timebar" id="tb"><i></i></div>';
  if (!mine()) { app.innerHTML = `${bar}<div class="center">${img(face(T.drawer), 'pic wob')}<h2>Сейчас рисует ${who(T.drawer)}</h2><p>Выбирает слово. Приготовься угадывать!</p></div>`; return; }
  const list = [next(), next(), next()]; sound.play('notify'); haptic.note('success');
  app.innerHTML = `${bar}<div class="center">${img('win-draw30', 'pic')}<h2>Твоя очередь рисовать</h2><p>Выбери слово. Буквы писать нельзя!</p><div class="stack words">${list.map(w => `<button class="btn btn-second">${esc(w)}</button>`).join('')}</div></div>`;
  const send = w => { clearTimeout(T.auto); P.send({ t: 'd_word', word: w }); app.querySelectorAll('.words button').forEach(b => { b.disabled = true; }); };
  app.querySelectorAll('.words button').forEach(b => { b.onclick = () => { sound.play('confirm'); send(b.textContent); }; });
  // задумался: слово выберется само, ход не пропадёт
  const t = T; t.auto = setTimeout(() => { if (T === t && view === 'choose') send(list[0]); }, Math.max(500, (T.left - 2) * 1000));
}
const riddle = () => {
  const el = $('#rd'); if (!el) return; el.classList.toggle('long', T.word.length > 11);
  el.innerHTML = mine() ? `<small>Рисуй:</small> <b>${esc(T.word)}</b>` : T.knows ? `<small>Верно:</small> <b>${esc(T.word)}</b>` : [...T.word].map(c => (c === '_' ? '<i>&nbsp;</i>' : c === ' ' ? '<i class="gap"></i>' : `<i>${esc(c)}</i>`)).join('');
};
const crew = () => { const el = $('#cr'); if (el) el.innerHTML = P.here().map(p => `<div class="${p.i === T.drawer ? 'pen' : done.has(p.i) ? 'ok' : ''}${p.on ? '' : ' off'}">${p.i === T.drawer ? icon('pencil') : done.has(p.i) ? icon('check') : ''}${img(face(p.i))}<span>${p.i === P.me ? 'Ты' : esc(p.name)}</span><b>${p.score}</b></div>`).join(''); };
const say = html => { log.push(html); log = log.slice(-3); const el = $('#lg'); if (el) el.innerHTML = log.map(x => `<p>${x}</p>`).join(''); };
function draw() {
  show('draw', true); chip(); span = T.time; clock(T.left);
  app.innerHTML = `<div class="timebar" id="tb"><i></i></div><div class="riddle" id="rd"></div><div class="sheet" id="sh"><canvas class="paper" id="cv"></canvas></div><div class="crew" id="cr"></div>${mine() ? '<div id="tl"></div>' : `<div class="log" id="lg"></div><form class="say" id="fm"><input class="text" id="tx" maxlength="28" placeholder="Что это?" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send"><button class="btn btn-primary" aria-label="Отправить">${icon('check')}</button></form>`}`;
  const cv = $('#cv'), sh = $('#sh'); const fit = () => { const k = Math.floor(Math.min(sh.clientWidth - 12, sh.clientHeight - 12)); cv.style.width = cv.style.height = `${Math.max(80, k)}px`; };
  pd = pad(cv, { onDraw: d => P.send({ t: 'd_ink', d }) }); riddle(); crew(); log = [];
  if (mine()) { pd.on = true; tools($('#tl'), pd, { icon, tap: haptic.tap }); const b = document.createElement('button'); b.innerHTML = icon('close'); b.setAttribute('aria-label', 'Стереть всё'); b.onclick = e => { e.stopPropagation(); if (pd.on) { sound.play('back'); pd.clear(); } }; $('.inks').append(b); fit(); new ResizeObserver(fit).observe(sh); return; }
  fit(); new ResizeObserver(fit).observe(sh); say(`<b>Рисует ${who(T.drawer)}. Пиши догадки!</b>`); if (T.knows) shut();
  $('#fm').onsubmit = e => { e.preventDefault(); const v = $('#tx').value.trim(); if (!v || T.knows) return; P.send({ t: 'd_guess', text: v }); $('#tx').value = ''; haptic.tap(); };
}
const shut = () => { const t = $('#tx'); if (t) { t.disabled = true; t.value = ''; t.placeholder = 'Угадано! Ждём остальных'; t.blur(); } };

P.on({
  p_room(r) {
    if (r.gone != null && r.gone !== r.you && r.phase === 'play') toast(`${P.name(r.gone)}: выход из игры`);
    if (r.phase === 'wait') wait(); else if (r.phase === 'over') over(r); else if (T && view === 'draw') crew();
  },
  d_turn(m) { T = { drawer: m.drawer, n: m.n, total: m.total, left: m.left }; choose(); },
  d_draw(m) { clearTimeout(T?.auto); T = m; draw(); if (!m.knows) sound.play('open', { vol: 0.5 }); },
  d_ink(m) { if (view === 'draw' && !mine()) pd.apply(m.d); },
  d_all(m) { if (view === 'draw') m.list.forEach(d => pd.apply(d)); },
  d_mask(m) { if (!T) return; T.word = m.word; if (m.knows) { T.knows = true; shut(); } riddle(); if (!m.knows) sound.play('toggle', { vol: 0.6 }); },
  d_chat(m) { say(`<b>${m.i === P.me ? 'Ты' : who(m.i)}:</b> ${esc(m.text)}`); if (m.i !== P.me) sound.play('click', { vol: 0.35 }); },
  d_near(m) { say(`<span class="near">«${esc(m.text)}» почти верно!</span>`); haptic.note('warning'); },
  d_ok(m) { done.add(m.i); score(m.scores); crew(); const me = m.i === P.me; say(`<span class="ok">${me ? `Верно! +${m.pts}` : `${who(m.i)} угадывает слово`}</span>`); sound.play('select', { rate: me ? 1.1 : 0.9 }); if (me || mine()) haptic.note('success'); },
  d_end(m) {
    if (!T) return; score(m.scores); if (pd) pd.stop(); show('end'); const n = m.guessed.length, why = m.why === 'left' ? 'Художник вышел из игры' : m.why === 'skip' ? 'Художник не успел выбрать слово' : n ? `Угадали: ${m.guessed.map(i => (i === P.me ? 'ты' : who(i))).join(', ')}` : 'Никто не угадал, бывает'; sound.play(n ? 'confirm' : 'drop');
    const best = [...P.here()].sort((a, b) => b.score - a.score);
    app.innerHTML = `<div class="center"><p>${m.word ? 'Было загадано' : ''}</p>${m.word ? `<h2 style="color:var(--lamp)">${esc(m.word)}</h2><canvas class="paper" id="cv" style="width:170px;margin:10px 0 14px"></canvas>` : ''}<p>${why}</p><div class="board">${best.map(p => `<div class="${p.i === P.me ? 'now' : ''}">${img(face(p.i))}<span>${p.i === P.me ? 'Ты' : esc(p.name)}</span><b>${p.score}</b></div>`).join('')}</div><p style="margin:0">${m.last ? 'Считаем итоги' : 'Следующий художник готовится'}</p></div>`;
    if (m.word && pd) pad($('#cv')).load(pd.strokes);
  },
  p_closed(m) { menu(); toast({ expired: 'Комната закрылась: долго никто не играл', elsewhere: 'Игра открыта в другом окне' }[m.reason] || 'Эта игра уже закончилась'); },
  link(m) { if (!m.on && P.room) toast('Связь пропала, возвращаемся'); },
  fail(m) { toast(m.text); if (view === 'load') menu(); },
  p_error() { if (view === 'load') menu(); },
});
const score = list => P.room?.players.forEach(p => { p.score = list[p.i] ?? p.score; });
function over(r) {
  clearTimeout(T?.auto); const here = P.here(); if (view !== 'over') { show('over'); $('#chip').hidden = true; }
  const list = [...here].sort((a, b) => b.score - a.score), top = list[0]?.score || 0, win = list.filter(p => p.score === top), alone = here.length < 2, me = win.some(p => p.i === r.you), ready = r.again.includes(r.you);
  app.innerHTML = `<div class="center">${img(alone ? 'mitten' : face(win[0].i), 'pic')}<h2>${alone ? 'Все разошлись' : win.length > 1 ? 'Ничья!' : me ? 'Победа за тобой!' : `Побеждает ${esc(win[0].name)}`}</h2><div class="board">${list.map(p => `<div class="${p.i === r.you ? 'now' : ''}">${img(face(p.i))}<span>${p.i === r.you ? 'Ты' : esc(p.name)}${r.again.includes(p.i) ? ', ещё раз!' : ''}</span><b>${p.score}</b></div>`).join('')}</div></div><div class="stack">${alone ? '' : `<button class="btn btn-primary" id="again" ${ready ? 'disabled' : ''}>${ready ? 'Ждём остальных' : 'Играть ещё'}</button>`}<button class="btn btn-second small" id="out">Выйти</button></div>`;
  if (!alone && !sung) { sung = true; sound.play(me ? 'win' : 'confirm'); if (me) confetti(); }
  const a = $('#again'); if (a) a.onclick = () => { sound.play('confirm'); P.send({ t: 'p_again' }); }; $('#out').onclick = () => { sound.play('back'); P.leave(); menu(); };
}
async function back() { if (view === 'menu' || view === 'load') { P.close(); return toHub(); } if (['choose', 'draw', 'end'].includes(view) && !(await confirmBox('Выйти из игры? Остальные продолжат без тебя.'))) return; sound.play('back'); P.leave(); menu(); }
// клавиатура: лист ужимается, чтобы рисунок и поле ввода были видны вместе
const vv = window.visualViewport; const fitKb = () => { const h = vv ? vv.height : innerHeight, kb = innerHeight - h > 120 || (h < 480 && document.activeElement?.id === 'tx'); page.style.setProperty('--vh', `${h}px`); page.classList.toggle('kb', kb && view === 'draw'); if (kb) scrollTo(0, 0); }; vv?.addEventListener('resize', fitKb); addEventListener('resize', fitKb);
$('#btnBack').addEventListener('click', back); initPage({ music: null, back });
if (P.enter()) { show('load'); app.innerHTML = `<div class="center">${img('win-drawduel', 'pic wob')}<h2>Подключаемся</h2></div>`; } else menu();
window.__game = { P, get T() { return T; }, get view() { return view; }, get pd() { return pd; } };
