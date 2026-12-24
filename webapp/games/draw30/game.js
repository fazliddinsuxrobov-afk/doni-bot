// «Нарисуй за 30 секунд»: один рисует тайное слово, остальные угадывают. В конце — выставка.
import { $, sound, haptic, img, esc, icon, initPage, toHub, result, closeResult, confirmBox } from '../../core/core.js';
import { WORDS, deck } from '../../core/words-ru.js';
import { pad, tools } from '../../core/pad.js';

const WHO = [['Снеговик', 'snowman'], ['Дед Мороз', 'santa'], ['Королева', 'queen'], ['Шапка', 'hat'], ['Варежка', 'mitten-red'], ['Звезда', 'star']], SEC = 30, app = $('#app');
let cfg = { n: 3, laps: 2 }, g = null, tick = 0, P = null; const next = deck(WORDS.draw); sound.preload(['notify', 'select']);
const seg = (k, list) => `<div class="seg" data-c="${k}">${list.map(v => `<button data-v="${v}" class="${cfg[k] === v ? 'on' : ''}">${v}</button>`).join('')}</div>`;
const click = map => { app.onclick = e => { const b = e.target.closest('button'); if (b) for (const [s, f] of Object.entries(map)) if (b.matches(s)) return f(b); }; };
function menu() {
  closeResult(); clearInterval(tick); g = null; $('#chip').hidden = true;
  app.innerHTML = `<div class="center" style="flex:none;padding:6px 0 4px">${img('win-draw30', 'pic')}</div><div class="label">Сколько игроков</div>${seg('n', [2, 3, 4, 5, 6])}<div class="label">Рисунков у каждого</div>${seg('laps', [1, 2, 3])}<p class="hint">Телефон передаёте по кругу. Рисуешь ты, угадывают остальные. Очко получает и художник, и тот, кто угадал.</p><div style="height:16px"></div><button class="btn btn-primary" id="go">Начать</button>`;
  click({ '#go': () => { sound.play('confirm'); g = { score: Array(cfg.n).fill(0), i: 0, art: [] }; ready(); }, '[data-v]': b => { cfg[b.parentElement.dataset.c] = +b.dataset.v; sound.play('toggle'); menu(); } });
}
function ready() {
  closeResult(); const who = g.i % cfg.n; g.word = next(); $('#chip').hidden = false; $('#chip').textContent = `${g.i + 1} из ${cfg.n * cfg.laps}`;
  app.innerHTML = `<div class="center">${img(WHO[who][1], 'pic')}<h2>Рисует ${WHO[who][0]}</h2><p>Остальные, не подглядывайте! Держи палец на плашке, чтобы увидеть слово.</p><button class="secret hid" id="sec">Показать слово</button></div><button class="btn btn-primary" id="go" disabled>Рисовать</button>`;
  const s = $('#sec'), hide = () => { s.textContent = 'Показать слово'; s.classList.add('hid'); }; s.onpointerdown = () => { s.textContent = g.word; s.classList.remove('hid'); $('#go').disabled = false; haptic.tap(); }; s.onpointerup = s.onpointerleave = s.onpointercancel = hide; click({ '#go': () => { sound.play('confirm'); draw(who); } });
}
function draw(who) {
  app.innerHTML = '<div class="timebar" id="tb"><i></i></div><div class="pic-wrap"><canvas class="paper" id="cv"></canvas></div><div id="tl"></div><button class="btn btn-second small" id="end">Готово</button>'; P = pad($('#cv')); P.on = true; tools($('#tl'), P, { icon, tap: haptic.tap }); $('#tl').addEventListener('pointerdown', () => {}); let left = SEC, last = performance.now(), beep = 6;
  $('#end').onclick = () => { left = 0; }; app.onclick = null; clearInterval(tick); tick = setInterval(() => { const n = performance.now(); if (!document.hidden) left -= (n - last) / 1000; last = n; $('#tb i').style.transform = `scaleX(${Math.max(0, left / SEC)})`; $('#tb').classList.toggle('hot', left < 6); if (left < beep && left > 0) { beep = Math.floor(left); sound.play('click', { vol: 0.5 }); } if (left <= 0) { clearInterval(tick); P.stop(); sound.play('notify'); haptic.note('warning'); guess(who); } }, 100);
}
function guess(who) {
  const strokes = P.strokes; app.innerHTML = `<div class="pic-wrap"><canvas class="paper" id="cv"></canvas></div><h2 class="g" style="text-align:center;margin-top:16px">Что это? Кто угадал?</h2><div class="who">${WHO.slice(0, cfg.n).map(([n, p], i) => (i === who ? '' : `<button class="btn btn-second small" data-w="${i}">${img(p)}${n}</button>`)).join('')}<button class="btn btn-second small" data-w="-1">Никто</button></div>`; pad($('#cv')).load(strokes);
  click({ '[data-w]': b => { const w = +b.dataset.w; if (w >= 0) { g.score[w]++; g.score[who]++; } g.art.push({ strokes, word: g.word, who, w }); sound.play(w >= 0 ? 'select' : 'back'); haptic.impact('light'); g.i++; const last = g.i === cfg.n * cfg.laps; app.innerHTML = `<div class="center"><p>Было загадано</p><h2 style="color:var(--lamp)">${esc(g.word)}</h2><p>${w >= 0 ? `Угадал игрок «${WHO[w][0]}». Обоим по очку.` : 'Никто не угадал, бывает'}</p><div class="board">${g.score.map((s, i) => `<div>${img(WHO[i][1])}<span>${WHO[i][0]}</span><b>${s}</b></div>`).join('')}</div></div><button class="btn btn-primary" id="go">${last ? 'К итогам' : 'Следующий художник'}</button>`; click({ '#go': () => { sound.play('confirm'); last ? finish() : ready(); } }); } });
}
function finish() {
  $('#chip').hidden = true; const top = Math.max(...g.score), best = g.score.flatMap((s, i) => (s === top ? [i] : [])); app.innerHTML = `<h2 class="g">Выставка рисунков</h2><div class="gal">${g.art.map((a, i) => `<div><canvas class="paper" data-i="${i}"></canvas><b>${esc(a.word)}</b><small>${WHO[a.who][0]}</small></div>`).join('')}</div><div class="stack" style="margin-top:20px"><button class="btn btn-primary" id="go">Играть ещё</button><button class="btn btn-second small" id="mn">Настройки</button></div>`; app.querySelectorAll('canvas').forEach(c => pad(c).load(g.art[+c.dataset.i].strokes));
  const again = () => { closeResult(); g = { score: Array(cfg.n).fill(0), i: 0, art: [] }; ready(); }; click({ '#go': again, '#mn': menu }); g.done = true;
  result({ icon: WHO[best[0]][1], title: best.length > 1 ? 'Ничья!' : `Победил игрок «${WHO[best[0]][0]}»`, sub: best.length > 1 ? best.map(i => WHO[i][0]).join(' и ') : 'Лучший художник и угадайка', stats: [[top, 'очков'], [g.art.filter(a => a.w >= 0).length, 'угадано']], buttons: [{ text: 'Смотреть рисунки', cls: 'btn-primary', onClick: closeResult }, { text: 'Играть ещё', onClick: again }] });
}
async function back() { if (!g) return toHub(); if (g.i && !g.done && !(await confirmBox('Закончить игру? Рисунки пропадут.'))) return; menu(); }
$('#btnBack').addEventListener('click', back); initPage({ music: null, back }); menu();
window.__game = { get g() { return g; } };
