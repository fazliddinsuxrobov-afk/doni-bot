// «Цепочка слов»: следующее слово начинается на последнюю букву предыдущего.
import { $, sound, haptic, img, esc, icon, initPage, toHub, result, closeResult, saveBest, getBest, pick, toast } from '../../core/core.js';
import { NOUNS, fold } from '../../core/words-ru.js';

const FOES = { easy: ['Снеговик', 'snowman', 7, 0.05], mid: ['Дед Мороз', 'santa', 18, 0.028], hard: ['Королева', 'queen', 45, 0.012], two: ['Вдвоём', 'kid'] };
const LIMIT = 25, app = $('#app'); let dict = null, foe = 'easy', g = null, tick = 0;
const load = async () => { if (dict) return dict; const t = await (await fetch('../../data/nouns.txt')).text(); dict = new Set([...t.split('\n'), ...NOUNS]); return dict; };
// на ь, ъ, ы и й слов почти нет — берём букву перед ними
const tail = s => { let i = s.length - 1; while (i > 0 && 'ьъый'.includes(s[i])) i--; return i; };

function menu() {
  closeResult(); clearInterval(tick); g = null; $('#chip').hidden = true;
  app.innerHTML = `<div class="label" style="margin-top:4px">Соперник</div><div class="pick">${Object.entries(FOES).map(([k, [n, p]]) => `<button data-k="${k}" class="${k === foe ? 'on' : ''}">${img(p)}<b>${n}</b><small>${{ easy: 'Знает мало слов', mid: 'Крепкий соперник', hard: 'Почти не ошибается', two: 'На одном телефоне' }[k]}</small></button>`).join('')}</div><p class="hint">Называй существительные по очереди. Новое слово начинается на последнюю букву прошлого. На ответ ${LIMIT} секунд, повторять нельзя.</p><div style="height:16px"></div><button class="btn btn-primary" id="go">Начать</button>`;
  app.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'go') { sound.play('confirm'); start(); } else { foe = b.dataset.k; sound.play('toggle'); menu(); } };
  load().catch(() => {});
}
async function start() {
  closeResult(); try { await load(); } catch (e) { toast('Словарь не загрузился, проверь интернет'); return; }
  g = { used: new Set(), chain: [], turn: 0, left: LIMIT, hints: 3, mine: 0, letter: '', busy: false, over: false };
  $('#chip').hidden = false;
  app.innerHTML = `<div class="timebar" id="tb"><i></i></div><div id="chain"></div><div class="ask"><b id="let"></b><span id="msg"></span></div><form class="row" id="f"><input class="text" id="inp" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" maxlength="24" placeholder="Твоё слово"><button class="round" type="button" id="hint" aria-label="Подсказка">${icon('bulb')}</button><button class="btn btn-primary">Ход</button></form>`;
  app.onclick = null; $('#f').onsubmit = e => { e.preventDefault(); say($('#inp').value); }; $('#hint').onclick = hint;
  const first = pick(NOUNS.filter(x => x.length > 3 && x.length < 8)); put(first, 1); ask(); clearInterval(tick); let last = performance.now(); tick = setInterval(() => { const n = performance.now(), d = (n - last) / 1000; last = n; if (!g || g.over || g.busy || document.hidden) return; g.left -= d; const q = Math.max(0, g.left / LIMIT); $('#tb i').style.transform = `scaleX(${q})`; $('#tb').classList.toggle('hot', g.left < 6); if (g.left <= 0) lose(); }, 100);
  $('#inp').focus({ preventScroll: true });
}
function put(word, side) {
  g.used.add(word); g.chain.push(word); g.letter = word[tail(word)]; const t = tail(word), el = document.createElement('div'); el.className = `w${side ? '' : ' me'}`; el.innerHTML = `${esc(word.slice(0, t))}<u>${esc(word[t])}</u>${esc(word.slice(t + 1))}`; $('#chain').appendChild(el); $('#chain').scrollTop = 1e6; $('#let').textContent = g.letter.toUpperCase(); $('#chip').textContent = `${g.chain.length - 1}`;
}
function ask(err) { const two = foe === 'two', who = two ? `Ходит игрок ${g.turn + 1}` : 'Твой ход'; $('#msg').innerHTML = err ? `<em>${esc(err)}</em>` : g.busy ? `${FOES[foe][0]} думает` : `${who}: слово на «${g.letter.toUpperCase()}»`; $('#hint').style.opacity = g.hints ? 1 : 0.35; }
function say(raw) {
  if (!g || g.busy || g.over) return; const w = fold(raw); if (!w) return;
  const err = w[0] !== g.letter ? `Нужно слово на «${g.letter.toUpperCase()}»` : g.used.has(w) ? 'Это слово уже было' : w.length < 3 ? 'Слишком короткое слово' : !dict.has(w) ? 'Такого слова нет в словаре' : '';
  if (err) { ask(err); sound.play('error', { vol: 0.5 }); haptic.note('error'); return; }
  $('#inp').value = ''; put(w, foe === 'two' ? g.turn : 0); g.mine++; sound.play('select', { vol: 0.6, rate: 1 + Math.min(g.mine, 20) * 0.02 }); haptic.impact('light'); g.left = LIMIT;
  if (foe === 'two') { g.turn ^= 1; ask(); return; } bot();
}
function options() { return NOUNS.filter(x => x[0] === g.letter && !g.used.has(x) && x.length > 2); }
function bot() {
  g.busy = true; ask(); const me = g, [, , calm, slip] = FOES[foe];
  setTimeout(() => { if (g !== me || g.over) return; const over = g.mine - calm; let w = pick(options()) || pick([...dict].filter(x => x[0] === g.letter && !g.used.has(x) && x.length < 8)); if (!w || (over > 0 && Math.random() < slip * (over + 2))) return win(); put(w, 1); sound.play('drop', { vol: 0.5 }); g.busy = false; g.left = LIMIT; ask(); }, 900 + Math.random() * 1300);
}
function hint() { if (!g || g.busy || g.over || !g.hints) return; const w = pick(options()) || pick([...dict].filter(x => x[0] === g.letter && !g.used.has(x) && x.length < 7)); if (!w) return; g.hints--; $('#inp').value = w; sound.play('toggle'); ask(); }
async function end(o) { g.over = true; clearInterval(tick); $('#inp').blur(); const n = g.chain.length - 1, r = await saveBest('words', n); result({ ...o, record: r.record, stats: [[n, 'слов в цепочке'], [r.best, 'рекорд']], buttons: [{ text: 'Ещё раз', cls: 'btn-primary', onClick: start }, { text: 'Сменить соперника', onClick: menu }] }); }
const win = () => end({ icon: 'star', title: 'Ты победил!', sub: `${FOES[foe][0]} не знает слова на «${g.letter.toUpperCase()}»` });
function lose() { const ex = pick(options()), two = foe === 'two'; end({ icon: two ? 'star' : FOES[foe][1], title: two ? `Победил игрок ${2 - g.turn}` : 'Время вышло', sub: ex ? `Подошло бы слово «${ex}»` : 'Буква попалась трудная', lose: !two }); }
const back = () => (g ? (sound.play('back'), menu()) : toHub()); $('#btnBack').addEventListener('click', back); initPage({ music: 'music_menu', back }); menu();
window.__game = { get g() { return g; }, options, say };
