// «Футбол 1 на 1»: против бота или друга по сети. Матч считает хозяин комнаты, гость предсказывает его у себя,
// поэтому свой игрок слушается сразу, без ожидания сети.
import { $, sound, haptic, img, icon, initPage, toHub, result, closeResult, confirmBox, toast, getBest, saveBest, bindSoundButtons } from '../../core/core.js';
import { Party, entry, waiting, rematch, rematchState } from '../../core/party.js';
import { DT, LEFT, RIGHT, JUMP, KICK, create, step, bot, pack, unpack, W, G } from './sim.js';
import { view } from './view.js';

const HERO = { santa: 'Дед Мороз', snowman: 'Снеговик', queen: 'Королева', kid: 'Малыш' }, FOE = ['kid', 'snowman', 'queen'], app = $('#app'), page = $('#page'), P = new Party('soccer', { fast: true });
const ls = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }, cfg = { hero: ls('soccer_hero', 'santa'), lvl: +ls('soccer_lvl', '0') }; if (!HERO[cfg.hero]) cfg.hero = 'santa'; if (!(cfg.lvl in FOE)) cfg.lvl = 0;
const V = view($('#cv')), zero = () => ({ p: [[0, 0], [0, 0]], b: [0, 0] }); sound.preload(['hit', 'drop', 'select', 'splash', 'fire', 'fw1', 'notify', 'rotate']);
let screen = '', M = null, keys = 0, acc = 0;
// M — матч: { s, mode: bot | host | guest, me, names, mem, off, seen, … }

function open(name) { screen = name; closeResult(); const g = name === 'game'; $('#game').hidden = !g; app.style.display = g ? 'none' : 'contents'; page.classList.toggle('play', g); if (!g) { M = null; app.innerHTML = ''; } else V.S.fit(); keys = 0; }
async function menu() {
  open('menu'); const wins = await getBest('soccer'); if (screen !== 'menu') return;
  app.innerHTML = `<div class="center" style="flex:none;padding:2px 0 0">${img('win-soccer', 'pic')}</div><div class="label" style="margin-top:8px">Кто на поле</div><div class="heroes">${Object.entries(HERO).map(([k, n]) => `<button data-h="${k}" class="${cfg.hero === k ? 'on' : ''}">${img(k)}${n}</button>`).join('')}</div><div class="label">Соперник</div><div class="seg">${['Лёгкий', 'Средний', 'Сильный'].map((n, i) => `<button data-l="${i}" class="${cfg.lvl === i ? 'on' : ''}">${n}</button>`).join('')}</div><div class="stack" style="margin-top:4px"><button class="btn btn-primary" id="go">Играть с ботом</button><button class="btn btn-second" id="net">Играть с другом онлайн</button></div><p class="hint">Забей больше за 75 секунд. Когда кнопка удара загорится, бей: мяч полетит огненным.${wins ? ` Побед: ${wins}.` : ''}</p>`;
  app.onclick = e => {
    const b = e.target.closest('button'); if (!b || screen !== 'menu') return; if (b.id === 'go') { sound.play('confirm'); solo(); } else if (b.id === 'net') { sound.play('confirm'); lobby(); }
    else { if (b.dataset.h) cfg.hero = b.dataset.h; else cfg.lvl = +b.dataset.l; try { localStorage.setItem('soccer_hero', cfg.hero); localStorage.setItem('soccer_lvl', cfg.lvl); } catch (x) { /* приватный режим */ } sound.play('toggle'); haptic.tap(); app.querySelectorAll('[data-h]').forEach(x => x.classList.toggle('on', x.dataset.h === cfg.hero)); app.querySelectorAll('[data-l]').forEach(x => x.classList.toggle('on', +x.dataset.l === cfg.lvl)); }
  };
}
const OPT = { pic: 'win-soccer', title: 'Матч с другом', text: 'Каждый играет со своего телефона. Отправь другу приглашение или найди случайного соперника.', rival: 'Случайный соперник', invite: 'Выходи на поле! Футбол 1 на 1', faces: ['santa', 'snowman'], out: () => lobby() };
function lobby() { open('lobby'); app.onclick = null; entry(app, P, OPT); }

function begin(o) { open('game'); acc = 0; M = { s: create((Math.random() * 1e9) | 0), off: zero(), seen: null, mem: { t: 0, in: 0 }, pend: [], n: 0, ack: 0, inq: [], last: 0, foe: 0, heard: performance.now(), wait: false, ...o }; V.fx.clear(); V.text = null; V.heroes = o.heroes; return M; }
function solo() { let foe = FOE[cfg.lvl]; if (foe === cfg.hero) foe = 'santa'; if (foe === cfg.hero) foe = 'snowman'; begin({ mode: 'bot', me: 0, heroes: [cfg.hero, foe], names: ['Ты', HERO[foe]] }); }

// ---------- сеть ----------
// одинаковых героев не бывает: гостю достаётся другой
const dress = () => { const [a, b] = M.picks; V.heroes = [a, a !== b ? b : a === 'snowman' ? 'santa' : 'snowman']; };
const tell = d => P.send({ t: 'p_send', d }, true), fast = d => P.quickly(d);
function online(r) {
  const host = r.host === r.you, me = host ? 0 : 1, foe = P.here().find(p => p.i !== r.you), names = host ? ['Ты', foe?.name || 'Соперник'] : [foe?.name || 'Соперник', 'Ты'];
  begin({ mode: host ? 'host' : 'guest', me, names, heroes: ['santa', 'snowman'] }); M.picks = host ? [cfg.hero, 'snowman'] : ['santa', cfg.hero]; dress(); M.ready = false; tell({ hero: cfg.hero, need: 1 }); if (host) M.boot = setTimeout(() => { if (M) M.ready = true; }, 1500);
}
function got(d) {
  if (!M || M.mode === 'bot' || !d || typeof d !== 'object') return; M.heard = performance.now();
  if (d.need) { M.ackTo = null; M.inq = []; } // второй телефон начал счёт нажатий заново
  if (HERO[d.hero]) { M.picks[1 - M.me] = d.hero; dress(); if (d.need) tell({ hero: cfg.hero, ...(M.mode === 'guest' && M.synced ? { full: pack(M.s) } : {}) }); if (M.mode === 'host' && !M.ready) { clearTimeout(M.boot); if (d.full) M.s = unpack(d.full); M.ready = !!d.full || !d.need; if (!M.ready) M.boot = setTimeout(() => { if (M) M.ready = true; }, 400); } }
  if (M.mode === 'host' && typeof d.i === 'string') { const n = d.n | 0, k = n - (M.ackTo ?? n - 3); if (k > 0) { for (const ch of d.i.slice(-Math.min(k, 40))) M.inq.push(parseInt(ch, 16) || 0); M.ackTo = n; } }
  if (M.mode === 'guest' && Array.isArray(d.s)) {
    const late = (M.tick || 0) - d.s[0]; if (late >= 0 && late < 240) return; M.tick = d.s[0]; // пришло не по порядку
    const old = M.s, off = M.off; let s; try { s = unpack(d.s); } catch (e) { return; } M.pend = M.pend.filter(x => x.n > d.a); M.foe = d.h | 0; for (const x of M.pend) step(s, M.foe, x.in, true);
    // видимое место не прыгает: разница плавно тает
    if (M.synced && old.phase === s.phase) { const mix = (o, a, b) => { const v = [o[0] + a.x - b.x, o[1] + a.y - b.y]; return Math.abs(v[0]) + Math.abs(v[1]) > 150 ? [0, 0] : v; }; M.off = { p: [0, 1].map(i => mix(off.p[i], old.p[i], s.p[i])), b: mix(off.b, old.b, s.b) }; } else M.off = zero();
    M.s = s; M.synced = M.ready = true;
  }
}
P.on({
  p_room(r) {
    if (r.phase === 'wait') { if (screen !== 'lobby') open('lobby'); app.onclick = null; waiting(app, P, OPT); }
    else if (r.phase === 'play') { if (!M || M.mode === 'bot' || M.done) online(r); const foe = P.here().find(p => p.i !== r.you); M.away = !foe?.on; if (!M.away) M.heard = performance.now(); }
    else if (P.here().length < 2) { if (M && !M.done) { M.done = true; const s = M.s; ending('Соперник вышел', s.score[M.me] >= s.score[1 - M.me] ? 'Победа засчитана тебе' : 'Матч остановлен', true); } else rematchState(P); }
    else if (M?.done) rematchState(P); else if (!M) { P.leave(); lobby(); }
  },
  p_msg(m) { got(m.d); }, p_closed(m) { if (screen !== 'menu') lobby(); toast({ expired: 'Комната закрылась', elsewhere: 'Игра открыта в другом окне' }[m.reason] || 'Эта игра уже закончилась'); },
  link(m) { if (!m.on && P.room) toast('Связь пропала, возвращаемся'); }, fail(m) { toast(m.text); if (screen === 'load') menu(); }, p_error() { if (screen === 'load') lobby(); },
});

// ---------- события: сравниваем с прошлым кадром ----------
function watch(s) {
  const c = s.c, o = M.seen; M.seen = { c: { ...c }, score: [...s.score], phase: s.phase, gold: s.gold, y: s.p.map(p => p.y), top: { ...(o?.top || c) } }; if (!o) return; const T = M.seen.top, news = k => { if (c[k] > T[k]) { T[k] = c[k]; return true; } return false; }, b = s.b;
  if (news('sup')) { news('hit'); sound.play('fire', { vol: 0.9 }); haptic.impact('heavy'); V.shake = 0.25; V.say('Огонь!', 0.8, '#ff8a3c'); } else if (news('hit')) { sound.play('hit', { vol: 0.35, rate: 1.7 }); haptic.impact('light'); V.fx.burst(b.x, b.y, ['#fff', '#cfe4ff'], 7, 130, 4, 0.4); }
  if (news('hop') && Math.abs(b.vy) + Math.abs(b.vx) > 160) sound.play('drop', { vol: 0.3, rate: 1.5 }); if (news('jump')) sound.play('rotate', { vol: 0.25, rate: 1.5 });
  if (news('got') && s.got) { const [who, k] = s.got, me = who === M.me; V.say(['Заморозка!', 'Великан!', 'Полный заряд!'][k], 1, me ? '#8fe0a8' : '#ff8a78'); sound.play('select', { rate: me ? 1.2 : 0.8 }); V.fx.burst(b.x, b.y, ['#fff3cf', '#f5ab45', '#9ecbe8'], 24, 240, 5, 0.7); }
  s.p.forEach((p, i) => { if (o.y[i] < G - 40 && p.y >= G - 1) V.squash[i] = 1; });
  for (const i of [0, 1]) if (s.score[i] > o.score[i]) { V.cheer = 2; V.shake = 0.45; V.say('ГОЛ!', 1.7, i === M.me ? '#f5ab45' : '#9ecbe8'); sound.play('fw1', { vol: 0.8 }); haptic.note(i === M.me ? 'success' : 'warning'); V.fx.burst(i ? 30 : W - 30, G - 70, ['#ffd27a', '#c8372d', '#59b98a', '#fff'], 60, 420, 6, 1.2); }
  if (s.gold && !o.gold) V.say('Золотой гол', 1.8); if (s.phase === 1 && o.phase === 0) sound.play('notify', { vol: 0.5 });
}
const show = () => { $('#kKick').style.setProperty('--p', M.s.p[M.me].pow.toFixed(2)); $('#kKick').classList.toggle('full', M.s.p[M.me].pow >= 1); };

function tick() {
  const s = M.s;
  if (M.mode === 'bot') step(s, keys, bot(s, 1, cfg.lvl, M.mem));
  else if (M.mode === 'host') {
    if (!M.ready || M.away) return; const q = M.inq; if (q.length) { M.last = q.shift(); M.ack++; if (q.length > (P.direct.live ? 3 : 7)) { M.last |= q.shift(); M.ack++; } } step(s, keys, M.last); if (++M.n % (P.direct.live ? 2 : 3) === 0 || s.phase === 3) (s.phase === 3 ? tell : fast)({ s: pack(s), a: M.ackTo - q.length, h: keys });
  } else {
    if (!M.ready || M.pend.length > 45) return; M.n++; M.pend.push({ n: M.n, in: keys }); if (M.n % 2 === 0) fast({ i: M.pend.slice(-40).map(x => x.in.toString(16)).join(''), n: M.n }); step(s, M.foe, keys, true);
  }
  if (s.phase === 3 && !M.done) finish();
}
function update(dt) {
  V.update(dt); if (!M) return; acc += dt; while (acc >= DT) { acc -= DT; if (M && !M.done) tick(); } if (!M) return;
  const k = Math.exp(-dt * 11), o = M.off; for (const v of [...o.p, o.b]) { v[0] *= k; v[1] *= k; } if (!M.done) watch(M.s); show();
  if (M.mode !== 'bot' && !M.done) { const lost = M.away || (M.ready && performance.now() - M.heard > 1800); if (lost) V.say('Ждём соперника', 0.3, '#cdb9a8'); }
}
V.S.loop(update, c => { if (M) V.draw(c, M.s, M); });

async function finish() {
  M.done = true; const s = M.s, a = s.score[M.me], b = s.score[1 - M.me], win = a > b; if (M.mode !== 'bot') P.send({ t: 'p_over', win: Math.sign(a - b) }); V.cheer = 3; if (win) await saveBest('soccer', ((await getBest('soccer')) || 0) + 1);
  setTimeout(() => { if (M?.s === s) ending(win ? 'Победа!' : a === b ? 'Ничья' : 'Поражение', win ? 'Трибуны ликуют, снег дрожит' : a === b ? 'Никто не уступил' : 'Реванш всё исправит', win || a === b); }, 900);
}
function ending(title, sub, good) {
  const s = M.s, solid = M.mode === 'bot'; result({ icon: good ? V.heroes[M.me] : V.heroes[1 - M.me], title, sub, lose: !good, stats: [[`${s.score[M.me]} : ${s.score[1 - M.me]}`, 'счёт'], [s.c.sup, 'огненных ударов']], buttons: solid ? [{ text: 'Ещё матч', cls: 'btn-primary', onClick: solo }, { text: 'Сменить соперника', onClick: menu }] : rematch(P, lobby) });
  if (!solid) rematchState(P);
}

// ---------- управление: можно держать несколько кнопок и переводить палец влево-вправо ----------
const fingers = new Map(), PAD = { kJump: JUMP, kKick: KICK }; const press = () => { let k = 0; for (const v of fingers.values()) k |= v; keys = k; for (const [id, b] of [['kLeft', LEFT], ['kRight', RIGHT], ['kJump', JUMP], ['kKick', KICK]]) $(`#${id}`).classList.toggle('on', !!(k & b)); };
const side = e => { const r = $('#walk').getBoundingClientRect(); return e.clientX < r.left + r.width / 2 ? LEFT : RIGHT; };
$('#pads').addEventListener('pointerdown', e => { const key = e.target.closest('.key'), walk = e.target.closest('#walk'); if (!key && !walk) return; e.preventDefault(); try { $('#pads').setPointerCapture(e.pointerId); } catch (x) { /* палец уже убран */ } fingers.set(e.pointerId, walk ? side(e) : PAD[key.id]); haptic.tap(); press(); });
$('#pads').addEventListener('pointermove', e => { const v = fingers.get(e.pointerId); if (v === LEFT || v === RIGHT) { const n = side(e); if (n !== v) { fingers.set(e.pointerId, n); press(); } } });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('#pads').addEventListener(t, e => { if (fingers.delete(e.pointerId)) press(); });
const KB = { ArrowLeft: LEFT, KeyA: LEFT, ArrowRight: RIGHT, KeyD: RIGHT, ArrowUp: JUMP, KeyW: JUMP, Space: KICK, KeyX: KICK }; for (const [t, on] of [['keydown', 1], ['keyup', 0]]) addEventListener(t, e => { const b = KB[e.code]; if (!b || screen !== 'game') return; e.preventDefault(); on ? fingers.set(e.code, b) : fingers.delete(e.code); press(); });
addEventListener('blur', () => { fingers.clear(); press(); }); addEventListener('contextmenu', e => e.preventDefault());

async function back() {
  if (screen === 'menu') { P.close(); return toHub(); } if (screen === 'game' && M && !M.done && !(await confirmBox(M.mode === 'bot' ? 'Закончить матч?' : 'Выйти из матча? Сопернику засчитают победу.'))) return;
  sound.play('back'); const net = M && M.mode !== 'bot'; if (P.room) { P.leave(); return lobby(); } net ? lobby() : menu();
}
// задержка между игроками: туда и обратно
setInterval(() => {
  const el = $('#lag'), v = M && M.mode !== 'bot' ? P.direct.ping : null; el.hidden = v == null; if (v == null) return;
  el.textContent = `${Math.round(v)} мс`; el.className = `chip ${v < 130 ? 'fast' : v < 280 ? 'mid' : 'slow'}`;
}, 500);
$('#lag').addEventListener('click', () => toast(P.direct.live ? 'Телефоны соединены напрямую' : P.room?.quick ? 'Со случайным соперником игра идёт через сервер' : 'Игра идёт через сервер: напрямую соединиться не вышло'));
$('#btnBack').addEventListener('click', back); initPage({ back }); bindSoundButtons();
if (P.enter()) { open('load'); app.innerHTML = `<div class="center">${img('win-soccer', 'pic wob')}<h2>Подключаемся</h2></div>`; } else menu();
window.__game = { P, V, get M() { return M; }, get screen() { return screen; }, set keys(v) { fingers.set('t', v); press(); }, bot };
