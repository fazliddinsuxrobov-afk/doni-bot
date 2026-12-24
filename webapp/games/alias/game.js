// «Объясни слово»: команды по очереди объясняют слова, один телефон на всех.
import { $, sound, haptic, img, esc, icon, initPage, toHub, result, closeResult, confirmBox } from '../../core/core.js';
import { WORDS, deck } from '../../core/words-ru.js';

const TEAMS = [['Снеговики', 'snowman'], ['Подарки', 'gift'], ['Звёзды', 'star'], ['Варежки', 'mitten-red']];
const SETS = { easy: ['Обычные', ['animals', 'food', 'things', 'jobs', 'places']], ny: ['Новый год', ['newyear']], act: ['Действия', ['actions', 'animals']], hard: ['Сложные', ['hard', 'jobs']] };
const app = $('#app'); let cfg = { n: 2, set: 'easy', sec: 60, goal: 25 }, g = null, tick = 0; sound.preload(['notify', 'select']);
try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem('alias_cfg') || '{}') }; } catch (e) { /* первый запуск */ }
const seg = (k, list) => `<div class="seg" data-c="${k}">${list.map(([v, t]) => `<button data-v="${v}" class="${String(cfg[k]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const board = () => `<div class="board">${g.score.map((s, i) => `<div class="${i === g.team ? 'now' : ''}">${img(TEAMS[i][1])}<span>${TEAMS[i][0]}</span><b>${s}</b></div>`).join('')}</div>`;

function menu() {
  closeResult(); clearInterval(tick); g = null; $('#chip').hidden = true;
  app.innerHTML = `<div class="label" style="margin-top:4px">Сколько команд</div>${seg('n', [[2, '2'], [3, '3'], [4, '4']])}<div class="label">Слова</div>${seg('set', Object.entries(SETS).map(([k, v]) => [k, v[0]]))}<div class="label">Время на ход</div>${seg('sec', [[30, '30 сек'], [60, '60 сек'], [90, '90 сек']])}<div class="label">Играем до</div>${seg('goal', [[15, '15 очков'], [25, '25'], [40, '40']])}<p class="hint">Объясняй слово, не называя его и однокоренные. Угадали: плюс очко, пропуск: минус очко.</p><div style="flex:1;min-height:14px"></div><button class="btn btn-primary" id="go">Начать</button>`;
  app.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'go') { try { localStorage.setItem('alias_cfg', JSON.stringify(cfg)); } catch (x) { /* приватный режим */ } sound.play('confirm'); g = { score: Array(cfg.n).fill(0), team: 0, next: deck(SETS[cfg.set][1].flatMap(k => WORDS[k])), log: [] }; return ready(); } const k = b.parentElement.dataset.c; cfg[k] = k === 'set' ? b.dataset.v : +b.dataset.v; sound.play('toggle'); menu(); };
}
function ready() {
  closeResult(); $('#chip').hidden = true; app.innerHTML = `<div class="center">${img(TEAMS[g.team][1], 'pic')}<h2>${TEAMS[g.team][0]}, ваш ход</h2><p>Возьми телефон, если объясняешь ты. Остальные угадывают.</p>${board()}</div><button class="btn btn-primary" id="go">Поехали</button>`;
  app.onclick = e => { if (e.target.closest('#go')) { sound.play('confirm'); round(); } };
}
function round() {
  g.log = []; g.word = g.next(); let left = cfg.sec; const chip = $('#chip'); chip.hidden = false;
  app.innerHTML = `<div class="timebar" id="tb"><i></i></div><div class="center"><div class="word" id="word"></div></div><div class="two"><button class="btn btn-second" id="no">Пропустить</button><button class="btn btn-primary" id="yes">Угадали</button></div>`;
  const show = () => { $('#word').textContent = g.word; $('#title').textContent = TEAMS[g.team][0]; chip.textContent = g.log.reduce((a, x) => a + (x.ok ? 1 : -1), 0); }; show();
  const mark = ok => { g.log.push({ w: g.word, ok }); g.word = g.next(); sound.play(ok ? 'select' : 'back', { vol: 0.7, rate: ok ? 1.1 : 1 }); haptic.impact(ok ? 'medium' : 'light'); show(); if (left <= 0) review(); };
  app.onclick = e => { const b = e.target.closest('button'); if (b) mark(b.id === 'yes'); };
  clearInterval(tick); let last = performance.now(), beep = 6; tick = setInterval(() => { const n = performance.now(); if (!document.hidden) left -= (n - last) / 1000; last = n; $('#tb i').style.transform = `scaleX(${Math.max(0, left / cfg.sec)})`; $('#tb').classList.toggle('hot', left < 6); if (left < beep && left > 0) { beep = Math.floor(left); sound.play('click', { vol: 0.5 }); } if (left <= 0) { clearInterval(tick); sound.play('notify'); haptic.note('warning'); review(); } }, 100);
}
function review() {
  clearInterval(tick); const sum = () => g.log.reduce((a, x) => a + (x.ok ? 1 : -1), 0); $('#chip').hidden = true;
  const draw = () => { app.innerHTML = `<h2 style="font:400 22px/1.2 var(--display);margin:4px 0 4px">Время! Очки за ход: ${sum()}</h2><p class="hint" style="margin:0 0 8px;text-align:left">Нажми на слово, если отметили не так.</p><div class="list">${g.log.map((x, i) => `<button data-i="${i}" class="${x.ok ? '' : 'no'}">${esc(x.w)}${icon(x.ok ? 'check' : 'close')}</button>`).join('') || '<p class="hint">Ни одного слова за ход</p>'}</div><div style="height:12px"></div><button class="btn btn-primary" id="go">Дальше</button>`; }; draw();
  app.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i) { const x = g.log[+b.dataset.i]; x.ok = !x.ok; sound.play('toggle'); return draw(); } g.score[g.team] = Math.max(0, g.score[g.team] + sum()); sound.play('confirm'); g.team = (g.team + 1) % cfg.n; $('#title').textContent = 'Объясни слово';
    // круг доигрываем до конца, чтобы у всех было поровну ходов
    const top = Math.max(...g.score); if (g.team === 0 && top >= cfg.goal && g.score.filter(s => s === top).length === 1) finish(top); else ready(); };
}
function finish(top) { const i = g.score.indexOf(top); ready(); result({ icon: TEAMS[i][1], title: `${TEAMS[i][0]} победили!`, stats: g.score.map((s, k) => [s, TEAMS[k][0]]).slice(0, 4), buttons: [{ text: 'Реванш', cls: 'btn-primary', onClick: () => { g.score.fill(0); g.team = 0; ready(); } }, { text: 'Настройки', onClick: menu }] }); }
async function back() { if (!g) return toHub(); if (g.score.some(Boolean) && !(await confirmBox('Закончить игру? Счёт пропадёт.'))) return; $('#title').textContent = 'Объясни слово'; menu(); }
$('#btnBack').addEventListener('click', back); initPage({ music: null, back }); menu();
window.__game = { get g() { return g; }, cfg };
