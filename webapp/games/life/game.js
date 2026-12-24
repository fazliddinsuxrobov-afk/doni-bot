// «Симулятор жизни»: события по возрасту, выбор меняет здоровье, счастье, деньги и ум.
import { $, sound, haptic, img, esc, initPage, toHub, saveBest, getBest, confetti, store, toast } from '../../core/core.js';
import { EVENTS } from './events.js';
import { born, pickEvent, choose as live, ending, ENDS } from './rules.js';
const NAMES = { h: 'Здоровье', s: 'Счастье', m: 'Деньги', u: 'Ум' }, app = $('#app'), SAVE = 'life_state'; let g = null, ev = null, busy = false; sound.preload(['select', 'drop']);
const years = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'год' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'года' : 'лет'}`;
const opened = async () => { try { return JSON.parse((await store.get('life_ends')) || '[]') || []; } catch (e) { return []; } };
const save = () => { try { localStorage.setItem(SAVE, g ? JSON.stringify(g) : ''); } catch (e) { /* приватный режим */ } };
async function menu() {
  g = null; $('#chip').hidden = true; const b = await getBest('life'), ends = await opened(); let saved = null; try { saved = JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) { /* нет сохранения */ }
  app.innerHTML = `<div class="center">${img('win-life', 'pic')}<h2>Проживи целую жизнь</h2><p>От первого подарка под ёлкой до глубокой старости. Каждый выбор что-то меняет, и жизнь каждый раз выходит другой.</p>${b ? `<p>Лучшая жизнь: ${b} очков. Открыто концовок: ${ends.length} из ${ENDS.length}</p>` : ''}</div><div class="stack">${saved ? `<button class="btn btn-primary" id="cont">Продолжить, ${years(saved.age)}</button><button class="btn btn-second small" id="go">Родиться заново</button>` : '<button class="btn btn-primary" id="go">Родиться</button>'}</div>`;
  app.onclick = e => { const q = e.target.closest('button'); if (!q) return; sound.play('confirm'); if (q.id === 'cont') g = saved; else g = born(); next(); };
}
function next() { if (g.now == null) g.now = pickEvent(g); if (g.now == null) return finish(); ev = EVENTS[g.now]; save(); draw(); }
function bars(d = {}) { return `<div class="stats4">${Object.entries(NAMES).map(([k, n]) => `<div class="${g.v[k] < 22 ? 'low' : ''}"><span class="${d[k] > 0 ? 'up' : d[k] < 0 ? 'down' : ''}">${n}${d[k] ? ` ${d[k] > 0 ? '+' : '−'}${Math.abs(d[k])}` : ''}</span><div class="m"><i style="width:${g.v[k]}%"></i></div></div>`).join('')}</div>`; }
function draw() {
  busy = false; app.innerHTML = `<div id="bars">${bars()}</div><div class="ev">${img(ev[2])}<div class="age">${years(g.age)}</div><p>${esc(ev[3])}</p></div><div class="stack">${ev[4].map((a, i) => `<button class="btn btn-second" data-i="${i}">${esc(a[0])}</button>`).join('')}</div>`;
  app.onclick = e => { const b = e.target.closest('[data-i]'); if (b && !busy) choose(+b.dataset.i, b); };
}
function choose(i, b) {
  busy = true; b.classList.add('btn-primary'); b.classList.remove('btn-second'); const { d, news, luck, end } = live(g, i), good = Object.values(d).reduce((a, x) => a + x, 0) >= 0; if (luck) confetti(50);
  sound.play(good ? 'select' : 'drop', { vol: 0.6 }); haptic.impact(good ? 'light' : 'medium'); $('#bars').innerHTML = bars(d); if (news) setTimeout(() => toast(news), 500); save(); setTimeout(() => { if (g) end ? finish() : next(); }, 1050);
}
async function finish() {
  const old = Math.min(100, g.age), { id, pic, title, sub, score } = ending(g), ends = await opened(), fresh = !ends.includes(id); if (fresh) { ends.push(id); store.set('life_ends', JSON.stringify(ends)); }
  const { best, record } = await saveBest('life', score), bio = g.bio; g = null; save(); $('#title').textContent = 'Биография'; sound.play('win'); if (record || fresh) confetti();
  app.innerHTML = `<div class="ev" style="flex:none">${img(pic)}<h2 style="margin:8px 0 6px;font:400 25px/1.2 var(--display)">${title}</h2><p style="font-weight:400;color:var(--muted);font-size:16px">${sub}</p></div><p class="hint" style="margin:0 0 14px;color:var(--lamp)">${fresh ? 'Новая концовка! ' : ''}Открыто ${ends.length} из ${ENDS.length}</p><div class="r-stats" style="grid-template-columns:repeat(3,1fr)"><div class="stat"><b>${old}</b><small>прожито лет</small></div><div class="stat"><b>${score}</b><small>очки</small></div><div class="stat"><b>${best}</b><small>рекорд</small></div></div><ul class="bio">${bio.map(([a, t]) => `<li><b>${a}</b><span>${esc(t)}</span></li>`).join('') || '<li>Тихая жизнь без громких событий</li>'}</ul><div class="stack"><button class="btn btn-primary" id="again">Прожить ещё одну</button><button class="btn btn-second small" id="hub">Все игры</button></div>`;
  scrollTo(0, 0); app.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'hub') return toHub(); $('#title').textContent = 'Симулятор жизни'; sound.play('confirm'); menu(); };
}
const back = () => { if (g) { save(); sound.play('back'); menu(); } else toHub(); };
$('#btnBack').addEventListener('click', back); initPage({ music: 'music_menu', back }); menu();
window.__game = { get g() { return g; }, EVENTS };
