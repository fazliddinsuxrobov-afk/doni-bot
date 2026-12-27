// Планетарий: собирает всё вместе — цикл, управление, экран камер, подсказки, переходы между экранами.
import { initPage, icon, tg, tgv } from '../../core/core.js';
import CFG, { MORE } from './config.js';
import { ROOMS, IDS } from './map.js';
import { Night } from './night.js';
import { A, loadAll, loadRooms, loadRest, loadPlan, got } from './assets.js';
import { loadFilms, hideFilm, holdFilm, filmReady, dropFilms, ENDFILMS } from './films.js';
import { Booth } from './booth.js';
import { Cams } from './cams.js';
import { Sound } from './sound.js';
import { Foley } from './foley.js';
import { Scene, SCARES, snap } from './scares.js';
import { ENDS } from './endings.js';
import { actor, stand, DIM } from './actors.js';
import { build, faces } from './alive.js';
import { front, topRoom, cover } from './stills.js';
import { S as CAM } from './rooms.js';
import { DOCS, HINTS, READS, VOICE, countWord } from './story.js';
import { load, keep, fresh } from './save.js';
import { playerName, buzz, leave } from './telegram.js';
import * as ui from './screens.js';
import * as check from './check.js';
import { night as darkSky, prepare as prepareAfter } from './after.js';

const $ = s => document.querySelector(s), app = $('#app'), stage = $('#stage'), view = $('#view'), over = $('#over'), g = view.getContext('2d', { alpha: false }), og = over.getContext('2d'), cam = $('#cam'), cg = cam.getContext('2d', { alpha: false });
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), keys = Object.fromEntries([...document.querySelectorAll('#desk [data-key]')].map(b => [b.dataset.key, b]));
let save = fresh(), sound = new Sound(), booth = new Booth(), foley = null, cams = null, N = null, scene = null, after = null;
let place = 'load', night = 1, test = false, paused = false, W = 0, H = 0, D = 1, last = 0, raf = 0, base = 0, acc = 0, clockT = 0, fade = 0, assets = null, sized = false;
let session = { who: null }, noise = 0, still = 0, nose = null, behind = null, look = null, menuTab = 'tapes', endCause = null;
const st = { pan: 0, lamp: 1, doors: { left: 0, right: 0 }, who: { left: [], right: [] }, near: { left: 0, right: 0 }, clock: '00:00', mic: false, micOn: false, reels: false, ring: false, off: false, morning: 0, dust: true, flat: false, jam: false, dead: {}, micHold: 0, micOff: false, calm: false };
const set = () => save.settings, number = () => CFG.launchBase + save.launches, write = () => { if (!test) keep(save); }, vib = k => buzz(k, set().haptics);

// ---------- строки поверх картинки ----------
let capT = 0, noteT = 0, foundT = 0, wordsRun = null, wordsT = 0; const notes = [];
const line = t => { wordsRun = null; $('#line').textContent = t || ''; };
const words = (t, total) => { wordsRun = ui.byWord($('#line'), t, total); wordsT = 0; };
const big = t => { const e = $('#big'); e.classList.remove('wait'); e.textContent = t || ''; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; };
// ждём ролик: надпись поверх любого экрана
const waiting = p => { const e = $('#big'), t = `Загрузка ${Math.round(p * 100)}%`; e.classList.add('wait'); if (e.textContent !== t) e.textContent = t; };
const caption = t => { if (!set().soundCaptions && set().volume !== 0) return; $('#cap').innerHTML = `<span>${t}</span>`; capT = 1.5; };
// голос, который читает текст с экрана; новый перебивает прежний
let teller = null; const hush = () => { teller?.stop(0.08); teller = null; }, tell = (n, gain = 0.7, delay = 0) => { hush(); teller = sound.play(n, { vary: false, gain, delay }); return teller?.len || 0; };
const told = new Set(); // что уже подсказали этой ночью: в проверочной в прогресс не пишем
function hint(id) { if (save.hintsShown.includes(id) || told.has(id) || scene) return; told.add(id); notes.push(id); }
const wipe = () => { line(''); big(''); $('#cap').innerHTML = ''; $('#found').textContent = ''; $('#note').className = ''; notes.length = 0; capT = noteT = foundT = 0; };

// ---------- всё, что нужно сценам ----------
const env = {
  g, og, st, booth, get sound() { return sound; }, get pw() { return view.width; }, get ph() { return view.height; }, get w() { return W; }, get h() { return H; }, get dpr() { return D; }, get reduce() { return set().reduceFlashes; }, get number() { return number(); },
  quiet: false, hum: 1, buzz: vib, caption, line, big, words,
  live() { panel(); }, hud(on) { $('#hud').hidden = $('#desk').hidden = !on; }, bare(on) { stage.classList.toggle('bare', on); },
  clock(t) { $('#clock').textContent = t; }, fake(on) { if (on) { afterT = 0; ui.end(number(), {}); sound.gate = true; } else ui.hide(); }, tell: (n, o) => tell(n, o), letters: ui.letters,
  sky(a) { afterSky('eclipse', a); },
  look(pan, sec) { look = { from: st.pan, to: pan, t: 0, d: sec }; },
};
function clear() { // после любой сцены
  hideFilm();
  st.dead = {}; env.bare(false); env.quiet = false; env.hum = 1; og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, over.width, over.height); look = null; nose = behind = null; still = noise = 0;
}
function run(s, then) { scene = s; after = then; drag = null; } // палец, который крутил комнату, сцене не мешает

// ---------- размеры ----------
function resize() {
  const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1) * [1, 0.8, 0.65][quality]; app.classList.toggle('side', w > h && h < 560); if (app.classList.contains('side')) { pause(); return; } wake();
  if (w === W && h === H && d === D && sized) return;
  W = w; H = h; D = d; for (const c of [view, over]) { c.width = Math.round(w * d); c.height = Math.round(h * d); } booth.resize(w, h, d); sized = true; app.style.setProperty('--crt', `${(100 * booth.eyeOf('cams')) / h}%`); spots(true); sizeCam();
}
function sizeCam() { const r = cam.getBoundingClientRect(); if (!r.width) return; const w = Math.round(cam.offsetWidth * D), h = Math.round(cam.offsetHeight * D); if (cam.width !== w || cam.height !== h) { cam.width = w; cam.height = h; } }

// ---------- переходы ----------
function menu() {
  stop(); place = 'menu'; sound.gate = true; st.lamp = 1; ui.menu(save, number(), { start: () => play(save.unlockedNight), nights, finds, settings, exit, run: secret });
}
const back = { back: () => menu() };
const nights = () => { place = 'nights'; ui.nights(save, { ...back, night: n => play(+n) }); };
const finds = () => { place = 'finds'; ui.finds(save, menuTab, { ...back, tab: k => { menuTab = k; finds(); }, doc: n => { ui.doc(+n, { back: () => { hush(); finds(); } }); sound.stopAll(); tell(`doc_${n}`, 0.8); }, tape: n => relisten(+n) }); };
function relisten(n) { const quit = () => { sound.stopAll(); scene = null; finds(); }, w = ui.tape(n, { skip: quit }, { skip: 'Назад', wait: false }); sound.stopAll(); const h = sound.play(`tape_${n}`, { vary: false, gain: 0.8 }); run(new Scene(env, [{ d: Math.max(w.total, h?.len || 0) + 600, run: (p, t) => w(t) }], { kind: 'tape' }), quit); }
function settings() {
  const s = set(); place = 'settings';
  const show = () => ui.settings(s, { ...back, volume(v, done) { s.volume = v; sound.setVolume(v); mute(); if (done) { sound.play('lamp_click', { gain: 0.6 }); write(); } }, flip(k) { if (k === 'soundCaptions' && s.volume === 0) return; s[k] = !s[k]; apply(); write(); show(); if (k === 'haptics') vib('medium'); if (k === 'headphones') sound.play('knock', { side: -1, gain: 0.5 }); }, reset: () => ui.ask('Удалить все ночи и находки?', 'Удалить', 'Отмена', () => { const f = fresh(); save = { ...f, warningAccepted: true, settings: s }; keep(save); menu(); }) }); show();
}
const apply = () => { sound.headphones = set().headphones; st.calm = set().reduceFlashes; document.body.classList.toggle('calm', set().reduceFlashes); };
let taps = 0, tapT = 0; const secret = () => { const now = performance.now(); taps = now - tapT < 1200 ? taps + 1 : 1; tapT = now; if (taps >= 5) { taps = 0; checkScreen(); } };
function exit() { addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); cancelAnimationFrame(raf); sound.destroy(); for (const [t, e, f, o] of heard) t.removeEventListener(e, f, o); leave(); }
// всё остановить: ночь, сцену, звук
function stop() { hushBack(); away = false; N = null; scene = null; after = null; cams?.close(); cams = null; foley = null; paused = false; test = false; sound.hold(false); sound.gate = true; sound.stopAll(); clear(); wipe(); st.morning = 0; st.ring = st.off = st.mic = st.micOn = st.reels = false; st.doors.left = st.doors.right = 0; st.who = { left: [], right: [] }; st.micHold = 0; st.jam = false; $('#hud').hidden = $('#desk').hidden = true; $('#cams').className = ''; app.classList.remove('mic', 'watch'); $('#spy')?.remove(); fade = 0; }
function goBack() {
  if (ui.asking()) { document.querySelector('.ask')?.remove(); return; }
  if (place === 'menu' || place === 'warning' || place === 'load') { exit(); return; }
  if (place === 'night' && !paused) { pause(); return; }
  menu();
}

// ---------- перед ночью ----------
async function play(n, o = {}) {
  stop(); test = !!o.test; night = n; place = 'tape'; if (!save.tapes.includes(n) && !test) { save.tapes.push(n); write(); }
  ready(n); const w = ui.tape(n, { skip: () => { if (scene?.kind === 'tape') { sound.stopAll(0.1); scene.next(); } } }); let ok = false; assets.then(() => { ok = true; }); sound.first(`tape_${n}.mp3`);
  const len = Math.max(w.total, sound.len(`tape_${n}`));
  run(new Scene(env, [
    { d: 8, run() { if (sound.has(`tape_${n}`) || !set().volume) this.d = 0; } }, // запись ещё в пути: катушки крутятся, голос вот-вот начнётся
    { d: len + 0.8, start() { sound.play(`tape_${n}`, { vary: false, gain: 0.8 }); }, run(p, t) { w(t); if (t >= 2) ui.canSkip(); } },
    { d: 2, start() { ui.title(n); } },
    { d: 90, run(p, t) { if (ok) scene.finish(); else if (t > 1.5) ui.wait((got() + (sound.got?.() ?? 0)) / 2); } }, // картинки ещё в пути
  ], { kind: 'tape' }), () => begin(n, o));
}
// картинки этой ночи готовим, пока крутится плёнка; ролики концовок — в последнюю ночь и после всего остального
let rest = null;
function ready(n) {
  const c = (cams = new Cams({ n, name: playerName(), launches: save.launches + (test ? 0 : 1), reduce: set().reduceFlashes })), on = () => cams === c; loadRooms().then(() => loadFilms(['lunokhod', 'comet', 'eclipse'].filter(w => CFG.nights[n][w])), () => {}); if (n === 5) rest?.then(() => { if (on()) loadFilms(Object.values(ENDFILMS).flat()); }); if (quality > 1) return;
  assets.then(async () => { if (on()) await booth.warm(g, on); await loadRooms(); if (on()) await c.warm(); }).catch(() => {});
}
function begin(n, { from = 0, then = null } = {}) {
  ui.hide(); place = 'night'; told.clear(); if (!test) { save.launches++; write(); }
  N = new Night(n, { emit: event, docs: save.documents, photo: save.photo, fakeDone: save.fakeMorningShown, from }); N.god = test && check.flags.god; N.freeLock = test && check.flags.freeLock;
  if (cams?.n !== n) { cams?.close(); ready(n); } cams.launches = save.launches; foley = new Foley(sound, caption, vib); foley.night = N;
  base = N.now; acc = 0; fade = 1; st.pan = 0; st.lamp = 1; st.dust = st.flat = false; st.dust = quality < 1; st.flat = quality > 1; cams.grainOn = quality < 1; st.clock = N.clock; $('#hud').hidden = $('#desk').hidden = false; spots(true); hudWas = {}; hud(); sizeCam();
  sound.gate = true; sound.play('lamp_click', { gain: 0.6 }); panel(); then?.();
}
const again = () => play(night, { test });

// ---------- события ночи ----------
function event(type, d = {}) {
  const n = N; foley?.event(type, d, n);
  switch (type) {
    case 'panel': panel(); if (d.what === 'cams') openCams(d.on); if (d.what === 'door' && d.shut) doorHints(); break;
    case 'move': if (d.to.startsWith('corridor')) hint(d.who === 'lunokhod' ? 'heels' : 'comet'); break;
    case 'door': doorHints(); break;
    case 'shade': if (d.to === 'vestibule') hint('shade'); break;
    case 'jam': hint('jam'); noise = 1; break;
    case 'reset': noise = MORE.anim.jam / 1000; $('.ring circle').style.strokeDashoffset = 125.7; break;
    case 'look': noise = MORE.anim.jam / 1000; zones(); cams?.meet(n.walkers.filter(w => !w.at && w.room === n.room).map(w => w.id)); break;
    case 'speaker': case 'lock': case 'unlock': zones(); break;
    case 'document': if (!test && !save.documents.includes(d.n)) { save.documents.push(d.n); write(); } $('#found').textContent = DOCS[d.n].found; foundT = 2; vib('light'); break;
    case 'mic': st.micOn = d.on; if (d.on) { reading = sound.play(`read_${d.read}`, { vary: false, gain: 0.75 }); words(READS[d.read], CFG.mic.holdSec - 0.2); caption('[шёпот]'); } else { reading?.stop(0.06); line(''); } break;
    case 'read': st.micOn = false; readOff = Math.max(1, (reading?.len || 0) - CFG.mic.holdSec + 0.4); break; // фраза договаривается сама
    case 'final': sound.stopAll(0.3); break;
    case 'blackout': sound.stopAll(); st.micOn = false; readOff = 0; line(''); env.quiet = true; closeCams(); panel(); break;
    case 'count': sound.gate = true; sound.play(`count_${d.k}`, { vary: false, gain: 0.6, back: 0.4 }); line(countWord(d.k)); break;
    case 'trick': trick(d); break;
    case 'rare': if (d.kind === 'room') still = MORE.rare.wrongRoomMs / 1000; else cams.art.lunokhod.say(morse('-.. --- -- --- .---')); break;
    case 'ring': st.ring = true; ringT = 2; sound.play('phone_ring', { side: 0.7, gain: 0.4, vary: false }); break;
    case 'ringStop': st.ring = false; break;
    case 'fakeMorning': if (!test) { save.fakeMorningShown = true; write(); } closeCams(true); env.quiet = true; sound.stopAll(); sound.play('relay_click', { gain: 0.8 }); sound.play('birds', { gain: 0.4, vary: false }); panel(); break;
    case 'morningOver': sound.stopAll(); env.quiet = false; st.morning = 0; panel(); break;
    case 'over': endCause = d; hush(); break;
  }
}
let reading = null, readOff = 0, ringT = 0, loud = 80;
const doorHints = () => { for (const s of ['left', 'right']) if (N.doors[s]) for (const w of N.atDoor(s)) hint(w.id === 'lunokhod' ? 'blink' : 'wait'); };
const morse = code => { const out = []; let t = 300; for (const l of code.split(' ')) { for (const c of l) { const d = c === '-' ? 600 : 200; out.push([t, t + d]); t += d + 200; } t += 400; } return out; };
function trick(d) {
  if (d.kind === 'lens') { nose = { who: d.who, t: MORE.tricks.lensMs / 1000 }; noise = 0; }
  if (d.kind === 'behind') behind = { who: d.who, t: MORE.tricks.behindMs / 1000 };
  if (d.kind === 'knock') { const x = d.side === 'left' ? -1 : 1; for (let i = 0; i < 3; i++) sound.play('knock', { side: x, dist: 'door', gain: 0.7, delay: i * 0.36 }); sound.play('knock', { side: -x, dist: 'door', gain: 0.75, delay: 0.72 + 1.5 }); }
  if (d.kind === 'photo') run(snap(env), () => { clear(); if (!test && !save.photo) { save.photo = true; write(); } });
}
// снимаем трубку: в ней — последние нажатия самого игрока, с теми же паузами
function answer() {
  const list = N.tricks.answer(); if (!list) return; st.ring = false; st.off = true; for (const h of sound.live) if (h.name === 'phone_ring') h.stop(); const kind = { lamp: ['lamp_click', 0.7], shut: ['door_slam', 0.7], open: ['door_slam', 0.5], cams: ['relay_click', 0.7], room: ['relay_click', 0.5], speaker: ['shutter', 0.6], lock: ['lock_click', 0.7], reset: ['relay_click', 0.6], mic: ['relay_click', 0.7] };
  for (const [t, k] of list) { const [n, a] = kind[k] || kind.room; sound.play(n, { delay: 0.6 + t / 1000, gain: a, cut: 1500, side: 0.3 }); } offT = 0.6 + (list.at(-1)?.[0] || 0) / 1000 + 0.6; beeped = false;
}
let offT = 0, beeped = false;

// ---------- конец ночи ----------
function finish(d) {
  const n = night; endCause = null; notes.length = 0; $('#note').className = ''; line(''); $('#cap').innerHTML = ''; st.ring = st.off = st.micOn = false; app.classList.remove('mic'); if (d.kind !== 'dead') closeCams(true);
  if (d.kind === 'dead') { closeCams(true); scare(d.who, { side: d.side }); return; }
  if (d.voice) { sound.gate = true; sound.play('morning', { vary: false, gain: 0.7 }); line(VOICE.morning); }
  session.who = null; done(n);
  if (d.kind === 'ending' || n === 5) { // голос утра договаривает в темноте, потом концовка
    const go = () => { line(''); ending(d.kind === 'ending' ? d.n : 1); }; if (d.voice) run(new Scene(env, [{ d: 1.6 }], { kind: 'morning' }), go); else go(); return;
  }
  run(new Scene(env, [{ d: d.voice ? 1.6 : 0.01 }, { d: 2.2, start() { line(''); sound.stopAll(); sound.gate = true; env.quiet = true; sound.play('relay_click', { gain: 0.8 }); sound.play('birds', { gain: 0.4, vary: false }); st.clock = '06:00'; env.clock('06:00'); }, run: p => { st.morning = Math.min(1, p * 1.1); } }], { kind: 'morning' }), () => { N = null; place = 'win'; env.hud(false); st.morning = 0.75; ui.win({ next: () => play(Math.min(5, n + 1), { test }), menu }); });
}
function done(n) { if (test) return; if (!save.completedNights.includes(n)) save.completedNights.push(n); save.unlockedNight = Math.max(save.unlockedNight, Math.min(5, n + 1)); write(); }
function ending(k) { run(ENDS[k](env), () => { hideFilm(); dropFilms(Object.values(ENDFILMS).flat()); if (!test) { done(5); if (!save.endings.includes(k)) save.endings.push(k); save.lastEnding = k; write(); } big(''); if (test) checkScreen(); else menu(); }); }
// вариант сцены не повторяется дважды подряд, второй раз подряд от того же гостя — короткая
function scare(who, { side = 'left', variant, quick } = {}) {
  $('#note').className = ''; noteT = 0; const was = save.lastVariants[who], v = variant ?? [0, 1, 2].filter(i => i !== was)[Math.floor(Math.random() * (Number.isInteger(was) ? 2 : 3))], short = quick ?? session.who === who; clear();
  if (!test) { save.lastVariants[who] = v; session.who = who; }
  prepareAfter(who); const seen = save.seenScenes.includes(who); run(SCARES[who](env, { side, variant: v, quick: short, seen }), () => { if (!test && !seen) save.seenScenes.push(who); write(); N = null; clear(); line(''); env.bare(true); env.quiet = true; sound.gate = true; place = 'end'; killer = who; afterT = 0; ui.end(number(), { again, menu: () => (test ? checkScreen() : menu()) }); });
}

// ---------- пауза ----------
function pause(back = false) {
  if (!N && !scene) return; if (paused && !back) return; paused = true; holdOff(); holdFilm(); sound.hold(true); if (place !== 'night') return;
  const on = { go: resume, again: () => { sound.hold(false); again(); }, menu: () => (test ? checkScreen() : menu()) }; clearTimeout(backT); if (!back) { ui.pause(on); return; }
  ui.pause(on, true); beBack(); backT = setTimeout(() => { if (paused && place === 'night') ui.pause(on); }, 1600);
}
// звук игры на паузе, поэтому эта фраза играет отдельно
let backT = 0, backSay = null; const hushBack = () => { clearTimeout(backT); backSay?.pause(); backSay = null; };
function beBack() { backSay?.pause(); if (!set().volume) return; try { const a = (backSay = new Audio(new URL('snd/say_back.mp3', import.meta.url))); a.volume = 0.7 * set().volume / 100; a.play()?.catch(() => {}); } catch (x) { /* нет звука, есть текст */ } }
function resume() { if (!paused) return; paused = away = off = false; clearTimeout(backT); ui.hide(); sound.hold(false); last = performance.now(); mute(); }
// Ушёл и вернулся. Об этом говорят страница и Telegram: вместе, порознь и в любом порядке. Фраза звучит один раз и только при возврате
let away = false, off = false; // off — Telegram сообщил, что игру свернули
function gone() { hushBack(); sound.hold(true); holdFilm(); if (place === 'night' && (N || scene)) { paused = false; pause(); away = true; } else if (scene) paused = true; }
function came() { off = false; last = performance.now(); if (document.hidden) return; if (away) { away = false; pause(true); } else wake(); }
// всё, у чего нет меню паузы (плёнка, разделы), идёт дальше само
function wake() { if (document.hidden || off || app.classList.contains('side') || (paused && place === 'night')) return; paused = false; sound.hold(false); last = performance.now(); }
const hidden = () => (document.hidden ? gone() : came());

// ---------- пульт и верхняя строка ----------
let hudWas = {};
const put = (k, v, f) => { if (hudWas[k] !== v) { hudWas[k] = v; f(v); } };
function panel() {
  const n = N && !scene ? { left: N.doors.left, right: N.doors.right, lamp: N.lamp, cams: N.cams } : { left: st.doors.left > 0.5, right: st.doors.right > 0.5, lamp: st.lamp > 0.5, cams: false };
  for (const k of Object.keys(keys)) keys[k].classList.toggle('on', n[k]);
  keys.left.setAttribute('aria-pressed', n.left); keys.right.setAttribute('aria-pressed', n.right); keys.lamp.setAttribute('aria-pressed', n.lamp);
}
const tag = (e, v) => { e.textContent = v; e.classList.toggle('num', /^\d+$/.test(v)); }; // секунды горят в самой кнопке, слова — на наклейке
function hud() {
  put('clock', N.clock, v => { $('#clock').textContent = v; st.clock = v; }); put('energy', Math.ceil(N.energy - 1e-6), v => { $('#energy').textContent = `Энергия ${v}%`; }); put('level', N.level, v => $('#use').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < v))); put('low', N.energy < MORE.lowEnergy, v => $('#hud').classList.toggle('low', v));
  put('nosig', N.jam && !N.cams, v => { $('#noSignal').hidden = !v; st.jam = v; }); put('mic', N.micShown && !N.cams && !N.final, v => { $('#btnMic').hidden = !v; app.classList.toggle('mic', v); }); st.micOff = !N.micReady && !N.mic.held; st.mic = N.micShown; st.micHold = N.mic.held ? N.mic.hold / (CFG.mic.holdSec * 1000) : 0;
  if (!N.cams) return;
  put('jam', N.jam, v => { $('#btnSpeak').hidden = v; $('#btnReset').hidden = !v; $('#btnLock').hidden = v || N.n < CFG.lock.fromNight; });
  if (N.jam) $('.ring circle').style.strokeDashoffset = 125.7 * (1 - N.satellite.hold / (CFG.resetHoldSec * 1000));
  const w = N.speakerWhy, l = N.lockWhy, sec = ms => Math.ceil(ms / 1000); put('speak', w === 'cd' ? `${sec(N.speaker.cd)}` : w === 'same' ? 'Она уже была там' : '', v => tag($('#btnSpeak small'), v)); put('speakOff', !!w, v => $('#btnSpeak').classList.toggle('off', v)); put('lock', l === 'cd' ? `${sec(N.lock.cd)}` : l === 'corridor' ? 'Здесь нет замка' : '', v => tag($('#btnLock small'), v)); put('lockOff', !!l, v => $('#btnLock').classList.toggle('off', v));
  put('lockLeft', N.lock.room ? `${N.lock.room}:${sec(N.lock.left)}` : '', zones);
}
// записка у камер ложится на дальние комнаты плана: коридоры и кнопки остаются видны
function placeNote() { const n = $('#note').style, p = $('#plan'); if (N?.cams) { n.top = `${p.offsetTop - 6}px`; n.bottom = 'auto'; n.left = `${p.offsetLeft + p.offsetWidth / 2}px`; } else n.top = n.bottom = n.left = ''; }
function openCams(on) { const e = $('#cams'); e.classList.remove('now'); e.classList.toggle('open', on); app.classList.toggle('watch', on); e.setAttribute('aria-hidden', !on); placeNote(); if (on) { hudWas.jam = null; noise = MORE.anim.cams / 1000; sizeCam(); zones(); hud(); if (N.n === 2) hint('routes'); if (N.n === 3) hint('lock'); } }
function closeCams(now) { if (N) N.cams = false; placeNote(); const e = $('#cams'); e.classList.toggle('now', !!now); e.classList.remove('open'); app.classList.remove('watch'); e.setAttribute('aria-hidden', true); }
// зоны нажатия поверх плана; сам рисунок не меняем
function zones() {
  const z = $('#zones'); if (!z.children.length) z.innerHTML = `${IDS.map(id => { const [x, y, w, h] = ROOMS[id].zone; return `<rect data-room="${id}" x="${x}" y="${y}" width="${w}" height="${h}" role="button" aria-label="${ROOMS[id].name}"/>`; }).join('')}<g></g>`;
  const id = N?.lock.room; for (const r of z.querySelectorAll('rect')) { r.setAttribute('class', `${r.dataset.room === N?.room ? 'sel' : ''} ${r.dataset.room === id ? 'shut' : ''}`); } if (id) { const [x, y, w] = ROOMS[id].zone, cx = x + w / 2 - 12, cy = y + 13; z.querySelector('g').innerHTML = `<rect class="lk" x="${cx - 6}" y="${cy - 2}" width="12" height="9" rx="1.5"/><path class="lk" d="M${cx - 3.5} ${cy - 2}v-3a3.5 3.5 0 0 1 7 0v3"/><text x="${cx + 21}" y="${cy + 7}">${Math.ceil(N.lock.left / 1000)}</text>`; } else z.querySelector('g').innerHTML = '';
  $('#room').textContent = N ? ROOMS[N.room].name : '';
}
function mute() { const off = set().volume === 0; $('#btnMute').innerHTML = icon(off ? 'mute' : 'sound'); $('#btnMute').classList.toggle('off', off); }

// ---------- управление ----------
const heard = [], on = (t, e, f, o) => { t.addEventListener(e, f, o); heard.push([t, e, f, o]); };
function press(k) {
  if (paused) return;
  if (scene || !N) return; booth.push[k] = 1; if (k === 'cams') N.camsTap(); else if (k === 'lamp') N.lampTap(); else { N.door(k); glance(k); }
}
// нажал кнопку двери — взгляд сам поворачивается к ней, и видно, как падает створка
const STOP = 0.86, glance = side => { const to = side === 'left' ? -STOP : STOP; if (booth.span > 40 && Math.abs(st.pan - to) > 0.3 && !drag?.moved) turnTo(to, 0.3); };
// быстрый свайп поворачивает на одну остановку от места, где палец начал: дверь, стол, другая дверь
const fling = (dir, from) => { const stops = [-STOP, 0, STOP], i = stops.reduce((m, s, k) => (Math.abs(s - from) < Math.abs(stops[m] - from) ? k : m), 0); turnTo(stops[clamp(i + dir, 0, 2)], 0.26); };
const turnTo = (to, sec) => { look = { from: st.pan, to: clamp(to, -1, 1), t: 0, d: sec }; };
// прозрачные кнопки лежат точно на предметах и едут вместе с комнатой
let spotPan = null; function spots(now) { if ($('#desk').hidden || (!now && spotPan === st.pan)) return; spotPan = st.pan; for (const [k, b] of [...Object.entries(keys), ['mic', $('#btnMic')]]) { const [x, y, w, h] = booth.spot(k, st.pan); b.style.cssText = `transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px);width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`; } }
function holdOff() { if (!N) return; N.reset(false); N.doc(false); if (N.mic.held) N.speakMic(false); docAt = null; }
let drag = null, docAt = null, edge = 0; // edge: мышь у края экрана поворачивает голову
function controls() {
  for (const t of ['pointerup', 'touchend', 'click']) on(document, t, () => sound.unlock(), true); // айфон разрешает звук, только когда палец поднят
  on(document, 'pointerdown', e => { if (off) { if (place === 'night') off = away = false; else came(); } sound.unlock(); if (scene && !paused && scene.kind !== 'tape') scene.tap(); }, true);
  const hang = (b, e) => { try { b.setPointerCapture(e.pointerId); } catch (x) { /* палец уже поднят */ } };
  const grab = e => { if (drag?.key && !drag.moved && drag.id !== e.pointerId) { const k = drag.key; drag = null; press(k); } /* второй палец не отменяет нажатие первого */ look = null; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pan: st.pan, moved: false, px: e.clientX, pt: e.timeStamp, v: 0 }; };
  for (const [k, b] of Object.entries(keys)) { on(b, 'pointerdown', e => { e.preventDefault(); if (paused || scene) return; grab(e); drag.key = k; if (k === 'left' || k === 'right') { const d = drag; setTimeout(() => { if (drag === d && d.key && !d.moved) { d.key = null; d.done = true; press(k); } }, 90); } hang(b, e); }); on(b, 'pointermove', e => move(e)); on(b, 'pointerup', e => up(e)); on(b, 'pointercancel', e => { if (drag?.id === e.pointerId) drag.key = null; up(e); }); on(b, 'keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(k); } }); }
  on(view, 'pointerdown', e => { if (paused || scene) return; grab(e); hang(view, e); });
  const move = e => { if (!drag || e.pointerId !== drag.id || paused) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 9) { drag.moved = true; look = null; } if (!drag.moved) return; const dt = Math.max(1, e.timeStamp - drag.pt); drag.v = drag.v * 0.6 + ((e.clientX - drag.px) / dt) * 0.4; drag.px = e.clientX; drag.pt = e.timeStamp; st.pan = clamp(drag.pan - booth.turn(dx), -1, 1); };
  on(view, 'pointermove', move); on(document, 'pointermove', e => { const u = (e.clientX / W - 0.5) * 2; edge = e.pointerType === 'mouse' && !e.buttons && Math.abs(u) > 0.74 && e.clientY > H * 0.12 ? Math.sign(u) * (Math.abs(u) - 0.74) / 0.26 : 0; }); on(document.documentElement, 'mouseleave', () => { edge = 0; });
  const up = e => { if (drag && e.pointerId === drag.id) { const k = drag.key; if (k && !drag.moved) { drag = null; press(k); return; } if (drag.moved && e.timeStamp - drag.pt < 90 && Math.abs(drag.v) > 0.35 && booth.span > 40) fling(-Math.sign(drag.v), drag.pan); if (!drag.moved && !drag.done && e.type !== 'pointercancel' && N && !scene && !N.cams && (st.ring || N.tricks.ring) && booth.onPhone(e.clientX, e.clientY, st.pan)) answer(); drag = null; } }; on(view, 'pointerup', up); on(view, 'pointercancel', up);
  on($('#zones'), 'pointerdown', e => { const id = e.target.dataset?.room; if (id && N && !paused && !scene) { N.look(id); zones(); hud(); } });
  on($('#btnSpeak'), 'pointerdown', () => { if (N && !paused && !scene && N.speak()) { vib('light'); hud(); } }); on($('#btnLock'), 'pointerdown', () => { if (N && !paused && !scene && N.lockTap()) hud(); }); on($('#btnClose'), 'pointerdown', e => { e.preventDefault(); if (N && !paused && !scene && N.cams) N.camsTap(); });
  const hold = (b, down, off) => { on(b, 'pointerdown', e => { e.preventDefault(); if (!N || paused || scene) return; hang(b, e); down(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) on(b, t, () => { if (N) off(); }); };
  hold($('#btnReset'), () => N.reset(true), () => N.reset(false)); hold($('#btnMic'), () => N.speakMic(true), () => { if (N.mic.held) N.speakMic(false); });
  // находка: палец на блестящем месте
  hold(cam, () => {}, () => { N.doc(false); docAt = null; });
  on(cam, 'pointerdown', e => { if (!N || paused || scene || !N.docHere) return; const r = cam.getBoundingClientRect(), [x, y] = toCam(e.clientX - r.left, e.clientY - r.top), p = cams.docPoint(N.room); if (Math.hypot(x - p[0], y - p[1]) < 78 && N.doc(true)) docAt = [e.clientX - r.left, e.clientY - r.top]; });
  on(cam, 'pointermove', e => { if (!docAt) return; const r = cam.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (Math.hypot(x - docAt[0], y - docAt[1]) > 40) { N?.doc(false); docAt = null; } });
  on($('#btnPause'), 'click', () => { if (place === 'night' && !paused) pause(); }); on($('#btnMute'), 'click', () => { const s = set(); if (s.volume) { loud = s.volume; s.volume = 0; } else s.volume = loud; sound.setVolume(s.volume); mute(); write(); });
  on(document, 'visibilitychange', hidden); on(window, 'resize', resize); on(document, 'contextmenu', e => e.preventDefault()); on(document, 'dblclick', e => e.preventDefault()); on(document, 'gesturestart', e => e.preventDefault()); on(window, 'pagehide', () => sound.hold(true)); on(window, 'pageshow', () => { if (!paused) sound.hold(false); });
  try { if (tgv('8.0')) { tg.onEvent('deactivated', () => { off = true; gone(); }); tg.onEvent('activated', came); } } catch (e) { /* старый клиент */ }
}

// ---------- кадр ----------
let sway = 0; const view2 = { k: 1, x: 0, y: 0 };
const toCam = (x, y) => [(x * D - view2.x) / view2.k / CAM, (y * D - view2.y) / view2.k / CAM];
function drawCam(dt) {
  cams.update(dt); sway += dt; noise = Math.max(0, noise - dt); still = Math.max(0, still - dt); if (nose && (nose.t -= dt) <= 0) { nose = null; noise = MORE.anim.jam / 1000; }
  const who = N.walkers.filter(w => !w.at && w.room === N.room).map(w => w.id), side = ROOMS[N.room].door, jam = N.jam;
  const o = cams.draw({ room: N.room, who, shade: N.eclipse?.room === N.room, locked: N.lock.room === N.room, boss: side ? !N.doors[side] : false, doc: N.docHere, noise: jam ? 1 : Math.min(0.9, noise * 4), nose: nose?.who, noseLeft: nose?.t, still: still > 0 && !jam ? topRoom() : null });
  const cw = cam.width, ch = cam.height, k = Math.max(cw / o.width, ch / o.height) * 1.07, room = Math.max(0, (o.width * k - cw) / 2); view2.k = k; view2.x = (cw - o.width * k) / 2 + Math.sin(sway * 0.42) * Math.min(room, 15 * D) * (nose || still > 0 ? 0 : 1); view2.y = (ch - o.height * k) / 2; cg.imageSmoothingQuality = 'medium'; cg.drawImage(o, view2.x, view2.y, o.width * k, o.height * k);
  if (docAt && N.docHeld) { const p = clamp(N.docHold / (CFG.document.holdSec * 1000)); cg.lineWidth = 5 * D; cg.strokeStyle = 'rgba(0,0,0,.5)'; cg.beginPath(); cg.arc(docAt[0] * D, docAt[1] * D, 34 * D, 0, 7); cg.stroke(); cg.strokeStyle = '#FFC66B'; cg.beginPath(); cg.arc(docAt[0] * D, docAt[1] * D, 34 * D, -Math.PI / 2, -Math.PI / 2 + p * 6.283); cg.stroke(); }
  if (N.docHere) hint('doc');
}
const toward = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));
let flick = 1;
function stepNight(dt) {
  const speed = test && check.flags.fast ? 5 : 1; acc += dt * 1000 * speed;
  while (acc >= CFG.tickMs && N && !endCause && !scene) { N.now = base; N.tick(); base = N.now; acc -= CFG.tickMs; } if (N) N.now = base + acc;
  if (endCause) { finish(endCause); return; } if (scene) return;
  for (const s of ['left', 'right']) { st.doors[s] = toward(st.doors[s], N.doors[s] ? 1 : 0, (dt * 1000) / MORE.anim.door); const at = N.atDoor(s); st.who[s] = at.map(w => w.id); st.near[s] = toward(st.near[s], clamp(Math.max(0, ...at.map(w => w.kill)) / (CFG.openDoorKillSec * 1000)), dt * 1.6); } st.lamp = toward(st.lamp, N.lamp ? 1 : 0, (dt * 1000) / (N.lamp ? 50 : MORE.anim.lampFade));
  if (N.freeze?.kind === 'morning') st.morning = toward(st.morning, 1, dt / 2);
  foley.update(dt * speed, N); const hunt = Foley.hunt(N), low = N.energy < MORE.lowEnergy;
  sound.back(dt, { lamp: st.lamp, dark: !N.lamp && !N.cams, cams: N.cams, jam: N.jam, tone: Foley.tone(N.room), low, hunt, quiet: env.quiet, menu: N.final });
  flick = set().reduceFlashes ? 1 - (low ? 0.1 : 0) : 1 - (low ? 0.16 * Math.abs(Math.sin(clockT * 17) * Math.sin(clockT * 2.3)) : 0) - hunt * 0.22 * Math.abs(Math.sin(clockT * (9 + hunt * 14)));
  hud(); const s = N.t / 1000; if (N.n === 1 && s >= 3) hint('look'); if (N.n === 1 && s >= 6) hint('how'); if (N.n === 1 && s >= 12) hint('watch'); if (N.energy < 50) hint('energy');
  if (readOff && (readOff -= dt) <= 0) { readOff = 0; if (!N.mic.held) line(''); } if (ringT && (ringT -= dt) <= 0) { ringT = 0; st.ring = false; }
  if (st.off && (offT -= dt) <= 0) { if (!beeped) { beeped = true; offT = 2.8; sound.beep(true); } else { st.off = false; sound.beep(false); } }
  if (test && check.flags.spy) { let e = $('#spy'); if (!e) { e = document.createElement('div'); e.id = 'spy'; app.append(e); } e.textContent = check.where(N); }
}
function texts(dt) {
  if (capT && (capT -= dt) <= 0) { capT = 0; $('#cap').innerHTML = ''; } if (foundT && (foundT -= dt) <= 0) { foundT = 0; $('#found').textContent = ''; } if (wordsRun) wordsRun(wordsT += dt);
  if (noteT) { if ((noteT -= dt) <= 0) { noteT = 0; $('#note').classList.remove('up'); } } else if (notes.length && N && !scene && !N.mic.held && !readOff) { const id = notes.shift(); if (!test) { save.hintsShown.push(id); write(); } $('#note').textContent = HINTS[id]; placeNote(); void $('#note').offsetWidth; $('#note').classList.add('up'); noteT = Math.max(MORE.hintSec, tell(`hint_${id}`, 0.62) + 0.7); }
}
// в тёмном стекле, когда закрываются камеры
function glass(dt) { if (!behind) return; behind.t -= dt; og.setTransform(D, 0, 0, D, 0, 0); og.clearRect(0, 0, W, H); if (behind.t <= 0) { behind = null; return; } const im = A.set[`behind_${behind.who}`]; if (im?.width > 1) { cover(og, im, W, H, { zoom: 1.03 + behind.t * 0.12, f: [0.5, 0.42] }); og.fillStyle = 'rgba(160,190,215,.05)'; og.fillRect(W * 0.08, 0, W * 0.09, H); og.fillRect(W * 0.21, 0, W * 0.02, H); return; } og.fillStyle = 'rgba(3,6,10,.9)'; og.fillRect(0, 0, W, H); const h = H * (behind.who === 'comet' ? 0.5 : 0.86), art = (behind.art ||= actor(behind.who)); art.update(dt); const q = og.createRadialGradient(W * 0.56, H * 0.36, 10, W * 0.56, H * 0.36, W * 0.8); q.addColorStop(0, 'rgba(82,104,128,.5)'); q.addColorStop(1, 'rgba(20,30,44,0)'); og.fillStyle = q; og.fillRect(0, 0, W, H); stand(og, art, W * 0.56, H * 0.98 - h, h, { light: DIM.back }); og.fillStyle = 'rgba(160,190,215,.05)'; og.fillRect(W * 0.08, 0, W * 0.09, H); }

let quality = 0, frames = 0, slow = 0, weak = 0;
function measure(dt) { frames++; slow += dt; if (slow < 2) return; const fps = frames / slow; frames = slow = 0; weak = fps < 42 && N && !paused ? weak + 1 : 0; if (weak > 1 && quality < 2) { quality++; weak = 0; sized = false; resize(); st.dust = false; if (cams) cams.grainOn = false; if (quality > 1) st.flat = true; } }
function frame(now) {
  raf = requestAnimationFrame(frame); if (now - last < 10) return; const real = (now - last) / 1000, dt = clamp(real, 0, 0.1); last = now; if (paused || !sized || app.classList.contains('side')) return;
  measure(Math.min(1, real)); clockT += dt; booth.update(dt); if (fade > 0) fade = Math.max(0, fade - dt);
  if (scene) { const s = scene; s.update(dt); if (s.done && scene === s) { scene = null; const f = after; after = null; f?.(); } else if (scene) sound.back(dt, { lamp: place === 'tape' ? 0 : st.lamp * env.hum, quiet: env.quiet, menu: true }); }
  else if (N) stepNight(dt); else sound.back(dt, { lamp: place === 'end' ? 0 : 1, menu: place !== 'end', quiet: place === 'end' || place === 'win' });
  if (edge && N && !scene && !N.cams && !drag && !look && booth.span > 1) st.pan = clamp(st.pan + edge * dt * 2.6, -1, 1);
  if (look) { look.t += dt; const p = clamp(look.t / look.d), e = p * p * (3 - 2 * p); st.pan = look.from + (look.to - look.from) * e; if (p >= 1) look = null; }
  spots(); texts(dt); ui.tick(clockT); glass(dt);
  const bare = stage.classList.contains('bare');
  if (N && N.cams && !scene) drawCam(dt);
  if (place === 'night' || place === 'win') { if (!bare && !(N && N.cams && !scene && clockCams(dt) > 0.3)) { const L = st.lamp; st.lamp = L * flick; booth.draw(g, st); st.lamp = L; if (fade > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(0,0,0,${fade})`; g.fillRect(0, 0, view.width, view.height); } } scene?.draw(); if (!(N && N.cams)) camsT = 0; } else if (place === 'tape') { /* чёрный экран */ } else if (place === 'end') { afterT += dt; afterSky(killer, clamp(afterT / 1.4)); } else menuSky();
}
let camsT = 0; const clockCams = dt => (camsT += dt); // пока экран камер выезжает, комната ещё видна
function menuSky() { g.setTransform(D, 0, 0, D, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; front(g, W, H, clockT, { still: set().reduceFlashes, lone: (save.lastEnding === 1 || save.lastEnding === 3) ? 1 : 0 }); }
let killer = 'eclipse', afterT = 0; const afterSky = (who, a) => { g.setTransform(D, 0, 0, D, 0, 0); darkSky(g, W, H, afterT, who, { a, still: set().reduceFlashes }); };

// ---------- экран проверки ----------
let asked = 0;
function checkScreen() {
  stop(); place = 'check'; sound.gate = true; loadFilms(); asked++;
  // нажали кнопку — ждём именно этот ролик; нажали другую или ушли — прежнюю забываем
  const need = async (list, then) => { const my = ++asked, here = () => my === asked && place === 'check'; waiting(0); await filmReady(list, waiting, here); while (here() && (document.hidden || off)) await new Promise(r => setTimeout(r, 200)); /* свернули — ждём, пока вернётся */ if (!here()) return; big(''); then(); };
  const demo = (n, from, then) => { stop(); test = true; night = n; begin(n, { from, then }); };
  check.open({ back: menu, go: (n, from) => { stop(); play(n, { test: true, from }); }, snd: k => { sound.stopAll(); if (k.startsWith('hit:')) sound.hit(k.slice(4)); else sound.play(k, { gain: 0.8 }); }, end: k => need(ENDFILMS[k], () => demo(5, 5, () => { N.over = {}; closeCams(true); ending(+k); })),
    scare: a => { const [who, v, q] = a.split(':'); need([who], () => demo(4, 2, () => { N.over = {}; scare(who, { side: Math.random() < 0.5 ? 'left' : 'right', variant: +v, quick: !!q }); })); },
    trick: a => { const [kind, who] = a.split(':'); demo(4, kind === 'morning' ? 5 : 1, () => { if (kind === 'morning') { N.t = N.now = base = Math.ceil((MORE.fakeMorning.atMin / 360) * CFG.nightSec * 10) * 100 - 2000; N.fakeDone = false; N.lunokhod.chance = N.comet.chance = 0; return; } if (kind === 'lens' || kind === 'behind') N.camsTap(); if (kind === 'knock') N.door('left'); setTimeout(() => { if (!N) return; if (kind === 'behind') N.camsTap(); event('trick', { kind, who, side: 'left' }); }, 1500); }); },
    rare: k => demo(4, k === 'call' ? 3 : 1, () => { N.tricks.rare = k; if (k !== 'call') N.camsTap(); if (k === 'room') setTimeout(() => N?.look('vestibule'), 1200); if (k === 'call') { for (const d of ['left', 'left']) N.door(d); N.lampTap(); } }) });
}

// ---------- запуск ----------
async function boot() {
  initPage({ back: goBack, theme: '#070B16' }); controls(); resize(); mute();
  assets = Promise.all([loadAll(), loadPlan().then(t => { $('#map').innerHTML = t; }), ...["20px 'Bad Script'", "20px 'PT Mono'"].flatMap(f => [document.fonts.load(f, 'Я'), document.fonts.load(f, '1')]).map(q => q.catch(() => {}))]);
  save = await load(); apply(); sound.setVolume(set().volume); mute(); assets.then(() => { sized = false; resize(); build(); }); const voices = sound.prepare(undefined, save.unlockedNight).catch(() => {}); assets = Promise.all([assets, sound.core]); const pics = loadRest(); pics.then(faces).catch(() => {}); rest = Promise.allSettled([pics, voices]);
  last = performance.now(); raf = requestAnimationFrame(frame);
  if (save.warningAccepted) menu(); else { place = 'warning'; const go = h => { set().headphones = h; save.warningAccepted = true; apply(); write(); menu(); }; const flip = () => { set().reduceFlashes = !set().reduceFlashes; apply(); ui.warning(set(), pick); }, pick = { yes: () => go(true), no: () => go(false), flip }; ui.warning(set(), pick); }
}
boot();
