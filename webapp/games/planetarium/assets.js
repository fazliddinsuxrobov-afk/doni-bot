// Картинки грузим один раз и держим готовыми.
import { LAYERS as BOOTH, ROOM_FILES } from './roomdata.js';
export const url = f => new URL(`img/${f}`, import.meta.url).href;
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const plain = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => no(new Error(`нет картинки ${src}`)); i.src = src; });
// Плохая связь. Запрос может не оборваться, а замолчать навсегда: молчит 10 секунд — бросаем и просим заново.
// Ещё не начавшийся запрос может просто стоять в очереди, поэтому его бросаем, только когда молчит вся загрузка.
let heard = 0;
export async function pull(src, tell) {
  const c = new AbortController(); let mine = (heard = performance.now()), begun = false; const t = setInterval(() => { const now = performance.now(), own = now - mine; if (own > 10000 && (begun || now - heard > 5000 || own > 45000)) c.abort(); }, 1000);
  try {
    const r = await fetch(src, { signal: c.signal }); if (!r.ok) throw Object.assign(Error(`${r.status} ${src}`), { status: r.status }); begun = true; mine = heard = performance.now(); const type = r.headers.get('content-type') || '', all = +r.headers.get('content-length') || 0; if (!r.body?.getReader) return await r.blob();
    const rd = r.body.getReader(), parts = []; for (let n = 0; ;) { const { done, value } = await rd.read(); if (done) break; mine = heard = performance.now(); parts.push(value); n += value.length; if (all) tell?.(Math.min(1, n / all)); } return new Blob(parts, { type });
  } finally { clearInterval(t); }
}
// пауза между попытками; связь вернулась — ждать дальше незачем
export const breath = ms => new Promise(ok => { const go = () => { clearTimeout(t); removeEventListener('online', go); ok(); }, t = setTimeout(go, ms); addEventListener('online', go); });
// просим, пока не придёт: patience — сколько миллисекунд не сдаваться; файла нет на сервере — сдаёмся сразу
export async function insist(src, patience) { const end = performance.now() + patience; for (let k = 1; ; k++) { try { return await pull(src); } catch (e) { if ((e.status === 404 && k > 1) || performance.now() > end) throw e; await breath(Math.min(500 * k, 3000)); } } }
// сам файл держим при картинке: из него раскодированную копию делает фоновый поток, игра при этом не дёргается
// без одной картинки игра обойдётся, вместо неё пустая точка; без чего ночь не начать, ждём до полутора минут, остальное догоняет и позже
export const fetchOne = async (src, patience = 600000) => {
  for (let k = 0; k < 2; k++) { try { const file = await insist(src, patience), u = URL.createObjectURL(file); try { const i = await plain(u); i.file = file; return i; } finally { URL.revokeObjectURL(u); } } catch (e) { if (e.status || navigator.onLine === false) break; } }
  return canvas(1, 1);
};

export const A = { lunokhod: {}, kometa: {}, zatmenie: {}, scare: {}, booth: {}, rooms: {}, set: {} };
export const SIZE = { lunokhod: [720, 1080], kometa: [1080, 720], zatmenie: [455, 868], scare: [720, 1280] };
// точки вращения из описания рисунков
export const PIVOT = { lunokhod: { head: [345, 385], arm_left: [230, 385], arm_right: [475, 390] }, kometa: { arm_left: [380, 290], arm_right: [775, 275] } };
const PARTS = { lunokhod: ['base', 'arm_left', 'arm_right', 'head_on', 'head_off'], kometa: ['body', 'face_off', 'face_a', 'face_b', 'face_all', 'brush_1', 'brush_2', 'brush_3', 'jaw_down', 'jaw_up', 'hair', 'arm_left', 'arm_right'] };

let ready = null, plan = null, front = null;
// фон меню нужен первым
export const loadMenu = () => (front ||= Promise.all([0, 1, 2].map(n => plain(url(`set/front_${n}.webp`)))).then(l => { A.set.front = l; }));
// сперва то, без чего ночь не начать: аппаратная и гости; got — сколько уже пришло, 0..1
const SCARE = ['lunokhod_off', 'lunokhod_on', 'kometa_1', 'kometa_2', 'kometa_3', 'zatmenie_1', 'zatmenie_2', 'sputnik'], SET = ['menu', 'end', 'top', 'photo', 'win_on', 'win_off', 'cable_0', 'cable_1', 'cable_2', 'fist', 'claw', 'palm', 'floor', 'crack', ...['lunokhod', 'comet', 'eclipse'].flatMap(w => [0, 1, 2].map(i => `dead_${w}_${i}`)), ...['lunokhod', 'comet'].flatMap(w => [`behind_${w}`, ...[0, 1, 2].map(i => `lens_${w}_${i}`)]), 'snap_0', 'snap_1', 'snap_2', ...['lunokhod', 'comet', 'eclipse'].flatMap(w => [0, 1, 2].map(i => `shot_${w}_${i}`))];
const TAPE = ['tape', 'tape_reel0', 'tape_reel1']; let total = 1, come = 0; export const got = () => Math.min(1, come / total);
export const loadAll = () => (ready ||= (async () => {
  for (const f of SCARE) A.scare[f] = canvas(1, 1); for (const f of SET) A.set[f] = canvas(1, 1);
  await loadMenu().catch(() => {}); for (const f of TAPE) fetchOne(url(`set/${f}.webp`)).then(i => { A.set[f] = i; }); // плёнка идёт раньше ночи, но ночь её не ждёт
  const jobs = [], load = src => fetchOne(src, 80000).then(i => { come++; return i; });
  for (const [n, [x, y, w, h]] of Object.entries(BOOTH)) jobs.push(load(url(`booth/${n}.webp`)).then(img => { A.booth[n] = { img, x, y, w, h }; }));
  for (const [who, list] of Object.entries(PARTS)) for (const l of list) jobs.push(load(url(`${who}/${l}.webp`)).then(i => { A[who][l] = i; }));
  for (const n of ['relief', 'grime']) jobs.push(load(url(`${n}.webp`)).then(i => { A[n] = i; }));
  jobs.push(load(url('zatmenie.webp')).then(i => { A.zatmenie.body = i; }));
  total = jobs.length; await Promise.all(jobs);
})());
// комнаты по одной, от ближних к дальним; пока комнаты нет, камера показывает помехи
let rooms = null; const NEAR = ['vestibule', 'corridor_left', 'corridor_right', 'planets', 'star_hall'], far = id => (NEAR.indexOf(id) + 1 || 9);
export const loadRooms = () => (rooms ||= loadAll().then(async () => { for (const [id, list] of Object.entries(ROOM_FILES).sort((a, b) => far(a[0]) - far(b[0]))) { const R = {}; await Promise.all(list.map(l => fetchOne(url(`rooms/${id}_${l}.webp`)).then(i => { R[l] = i; }))); A.rooms[id] = R; } }));
// остальное догоняет во время плёнки и первых минут ночи
export const loadRest = () => loadRooms().then(() => Promise.all([...SCARE.map(f => fetchOne(url(`scare_${f}.webp`)).then(i => { A.scare[f] = i; })), ...SET.map(f => fetchOne(url(`set/${f}.webp`)).then(i => { A.set[f] = i; }))]));
// раскодированная копия: браузер не выбросит её из памяти и не станет раскодировать заново посреди ночи
// w, h — сколько точек реально нужно экрану: лишние только занимают память телефона
export const bitmap = (im, w = im.width, h = im.height) => { if (!window.createImageBitmap) return Promise.resolve(im); const src = im.file || im, full = () => createImageBitmap(src).catch(() => im); return w < im.width * 0.96 ? createImageBitmap(src, { resizeWidth: Math.ceil(w), resizeHeight: Math.ceil(h), resizeQuality: 'high' }).catch(full) : full(); };
export const idle = () => new Promise(ok => (window.requestIdleCallback ? requestIdleCallback(ok, { timeout: 250 }) : setTimeout(ok, 34)));
let pinned = null;
export const pinBooth = (k = 9) => (pinned ||= (async () => { for (const o of Object.values(A.booth)) { o.img = await bitmap(o.img, o.w * k, o.h * k); await idle(); } })());
export const loadPlan = () => (plan ||= (async () => { for (let k = 0; k < 5; k++) { try { const r = await fetch(url('plan.svg')); if (r.ok) return await r.text(); } catch { /* ещё раз */ } await new Promise(r => setTimeout(r, 500 * (k + 1))); } return ''; })());
