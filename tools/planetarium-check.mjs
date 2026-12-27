// Проверка логики «Планетария» без картинки и звука: правила из описания и сколько ночей проходит средний игрок.
// node tools/planetarium-check.mjs [сколько ночей на каждую сложность, по умолчанию 1500]
import { Night } from '../webapp/games/planetarium/night.js';
import CFG from '../webapp/games/planetarium/config.js';
import { ROOMS, IDS } from '../webapp/games/planetarium/map.js';

let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
let bad = 0; const ok = (name, v) => { if (!v) bad++; console.log(`${v ? 'ok    ' : 'ПРОВАЛ'} ${name}`); };
const log = [], make = (n, o = {}) => { log.length = 0; return new Night(n, { rng: rnd, emit: (e, d) => log.push([e, d]), ...o }); };
const run = (N, sec) => { for (let i = 0; i < sec * 10 && !N.over; i++) N.tick(); }, still = N => { for (const w of N.walkers) w.check = 1e9; if (N.satellite) N.satellite.left = 1e9; N.tricks.plan = []; N.tricks.rare = null; };
const lamp = (N, gap = 300) => { N.now += gap; const r = N.lampTap(); return r; }, put = (w, room, at = null) => { w.room = room; w.at = at; w.kill = w.wait = 0; w.arrived?.(); };

{ const N = make(1); still(N); N.camsTap(); N.look('workshop'); N.lunokhod.chance = 1; N.lunokhod.check = 100; run(N, 30); ok('1. Луноход стоит под взглядом камеры', N.lunokhod.room === 'workshop'); }
{ const N = make(3); still(N); N.camsTap(); N.look('workshop'); N.satellite.jam = true; N.lunokhod.chance = 1; N.lunokhod.check = 100; run(N, 1); ok('1. во время помех Луноход ходит', N.lunokhod.room !== 'workshop'); }
{ const N = make(1); still(N); put(N.lunokhod, 'corridor_right', 'right'); N.door('right'); run(N, 40); ok('2. у закрытой двери сам не уходит', N.lunokhod.at === 'right' && !N.over);
  lamp(N); lamp(N); lamp(N); lamp(N); run(N, 6); ok('2. два мигания не прогоняют', N.lunokhod.at === 'right');
  for (let i = 0; i < 6; i++) lamp(N); ok('2. три мигания прогоняют в Мастерскую', N.lunokhod.room === 'workshop' && !N.lunokhod.at && N.lunokhod.check === 5000); }
{ const N = make(1); still(N); put(N.lunokhod, 'corridor_right', 'right'); for (let i = 0; i < 6; i++) lamp(N); ok('2. три мигания при открытой двери не работают', N.lunokhod.at === 'right'); run(N, 4.8); ok('у открытой двери 4,8 с ещё живой', !N.over); run(N, .3); ok('… через 5 с проигрыш', N.over?.who === 'lunokhod' && N.over.side === 'right'); }
{ const N = make(1); still(N); put(N.lunokhod, 'corridor_left', 'left'); N.door('left'); for (let i = 0; i < 6; i++) { lamp(N, 1100); } ok('2. три мигания дольше 5 с не считаются', N.lunokhod.at === 'left'); N.door('left'); run(N, 3); N.door('left'); run(N, 20); ok('закрытая дверь ставит счёт на паузу', !N.over && Math.abs(N.lunokhod.kill - 3000) <= 100); N.door('left'); run(N, 1.8); ok('… открыл снова: счёт идёт дальше, а не заново', !N.over); run(N, .4); ok('… и на пятой секунде в сумме проигрыш', N.over?.who === 'lunokhod'); }
{ const N = make(1); still(N); put(N.lunokhod, 'corridor_left', 'left'); for (let i = 0; i < 12 && !N.over; i++) { run(N, .5); N.door('left'); run(N, 1); N.door('left'); } ok('хлопать дверью без конца нельзя', N.over?.who === 'lunokhod'); }
{ const N = make(1); still(N); put(N.lunokhod, 'corridor_left', 'left'); run(N, 4); N.door('left'); for (let i = 0; i < 6; i++) lamp(N); ok('прогнал — счёт обнулился', !N.lunokhod.at && N.lunokhod.kill === 0); N.lunokhod.room = 'corridor_left'; N.lunokhod.step(); N.door('left'); run(N, 4.8); ok('… новый приход: снова 5 с', N.lunokhod.at === 'left' && !N.over); }
{ const N = make(2); still(N); put(N.comet, 'corridor_left', 'left'); N.door('left'); run(N, 5.8); ok('3. Комета ждёт 6 с у закрытой двери', N.comet.at === 'left'); run(N, .4); ok('3. … и уходит в Зал планет', N.comet.room === 'planets' && !N.comet.at); }
{ const N = make(2); still(N); N.camsTap(); N.look('observatory'); N.speak(); run(N, 2); ok('3. динамик в несоседней комнате её не уводит', N.comet.room === 'planets'); run(N, 10); N.look('vestibule'); N.speak(); run(N, 1.1); ok('3. в соседнюю уводит за 1 с', N.comet.room === 'vestibule' && Math.abs(N.comet.check - 5000) <= 200); }
{ const N = make(2); still(N); put(N.comet, 'corridor_right', 'right'); N.camsTap(); N.look('star_hall'); N.speak(); run(N, 1.2); ok('от двери не уводит динамик в чужой комнате', N.comet.at === 'right'); N.speaker.cd = 0; N.look('corridor_right'); N.speak(); run(N, 1.2); ok('от двери уводит динамик в этом коридоре', !N.comet.at && N.comet.room === 'corridor_right'); }
{ const N = make(3); still(N); N.camsTap(); N.look('archive'); ok('4. динамик сработал', N.speak()); run(N, 11); ok('4. дважды подряд в одной комнате нельзя', !N.speak() && N.speakerWhy === 'same'); N.look('planets'); N.satellite.jam = true; ok('4. во время помех нельзя', !N.speak()); }
{ const N = make(4); still(N); N.door('left'); N.energy = 100; run(N, 8.1); ok('5. Затмение шагает за 8 с света', N.eclipse.i === 1); lamp(N); run(N, 5.1); ok('5. отступает после 5 с темноты', N.eclipse.i === 0);
  lamp(N); run(N, 8.1); lamp(N); run(N, 4); N.camsTap(); run(N, .3); N.camsTap(); run(N, 4.5); ok('5. не отступает, если на 4-й секунде открыть камеры', N.eclipse.i === 1); }
{ const N = make(4); still(N); N.door('left'); N.energy = 100; for (let i = 0; i < 330 && !N.over; i++) { N.energy = 100; N.tick(); } ok('5. проходит сквозь закрытую дверь', N.over?.who === 'eclipse'); }
{ const N = make(1); still(N); N.door('left'); N.energy = .05; run(N, .2); ok('6. при 0% двери открыты, лампа погасла, кнопки молчат', N.outage && !N.doors.left && !N.lamp && !N.door('left') && !N.lampTap() && !N.camsTap()); N.t = N.end - 1000; run(N, 1.2); ok('6. 06:00 во время счёта — победа с голосом', N.over?.kind === 'win' && N.over.voice); }
{ let min = 99, max = 0; for (let i = 0; i < 300; i++) { const N = make(1); still(N); N.energy = 0; let k = 0; while (!N.over) { N.tick(); k++; } min = Math.min(min, k / 10); max = Math.max(max, k / 10); if (N.over.who !== 'lunokhod') bad++; } ok(`6. без энергии живёт 10–20 с (${min.toFixed(1)}–${max.toFixed(1)}), на ночи 1 приходит Луноход`, min >= 10 && max <= 20.4); }
{ const N = make(1); still(N); put(N.lunokhod, 'corridor_right', 'right'); N.lunokhod.kill = CFG.openDoorKillSec * 1000 - 100; N.t = N.end - 100; N.tick(); ok('7. 06:00 и проигрыш в один шаг — победа', N.over?.kind === 'win'); }
{ const N = make(4); still(N); N.eclipse.i = 3; N.eclipse.light = 7900; put(N.lunokhod, 'corridor_right', 'right'); N.lunokhod.kill = CFG.openDoorKillSec * 1000 - 100; N.tick(); ok('два проигрыша сразу: первым Затмение', N.over?.who === 'eclipse'); }
{ const N = make(1, { from: 2 }); still(N); N.camsTap(); N.look('vestibule'); N.doc(true); run(N, 1.05); ok('9. документ найден за 1 с', N.docs.includes(1) && log.some(([e]) => e === 'document')); ok('второй раз не появляется', !N.docHere); }
{ const read = N => { N.mic.gap = 0; N.speakMic(true); run(N, 5.05); }, go = (docs, dark) => { const N = make(5, { from: 4, docs }); still(N); N.eclipse.need = 1e9; N.comet.chance = 0; read(N); read(N); read(N); const f = N.final; if (dark) N.lampTap(); run(N, 10.2); return [f, N.over]; };
  let [f, o] = go([1, 2, 3, 4, 5], true); ok('10. концовка 3: пять документов и темнота', f && o?.kind === 'ending' && o.n === 3); [, o] = go([1, 2, 3, 4], true); ok('10. без пятого документа — концовка 2', o?.n === 2); [, o] = go([1, 2, 3, 4, 5], false); ok('10. без темноты — концовка 2', o?.n === 2);
  const N = make(5, { from: 4 }); still(N); N.eclipse.need = 1e9; N.speakMic(true); run(N, 3); N.speakMic(false); ok('отпустил микрофон раньше: чтение не засчитано, энергия цела', N.mic.reads === 0 && N.energy > 99); N.t = N.end - 100; N.tick(); ok('10. концовка 1: дожил без трёх чтений', N.over?.kind === 'win'); }
{ const cnt = { left: 0, right: 0 }; for (let i = 0; i < 2000; i++) { const N = make(1); N.lunokhod.chance = 1; while (!N.lunokhod.at) N.lunokhod.step(); cnt[N.lunokhod.at]++; } ok(`18. Луноход приходит с обеих сторон (слева ${cnt.left / 20}%, справа ${cnt.right / 20}%)`, cnt.left > 200 && cnt.right > 200); }
{ const N = make(4); still(N); N.camsTap(); N.look('vestibule'); N.lockTap(); N.eclipse.light = 7900; N.tick(); ok('19. Затмение входит в запертую комнату', N.eclipse.room === 'vestibule' && N.lock.room === 'vestibule'); }
{ const N = make(3); still(N); N.camsTap(); N.look('workshop'); N.lockTap(); N.look('archive'); N.lunokhod.chance = 1; let out = 0; for (let i = 0; i < 148; i++) { N.lunokhod.check = 0; N.tick(); if (N.lunokhod.room !== 'workshop') out = 1; } ok('20. запертый не выходит 15 с', !out && log.some(([e]) => e === 'push')); run(N, .4); N.lunokhod.check = 0; N.tick(); ok('20. … а потом выходит', N.lunokhod.room !== 'workshop');
  const M = make(3); still(M); M.camsTap(); M.look('star_hall'); M.lockTap(); M.look('archive'); put(M.lunokhod, 'lecturer'); M.lunokhod.chance = 1; M.lunokhod.check = 0; M.tick(); ok('20. в запертую комнату не войти, других нет — стоит', M.lunokhod.room === 'lecturer'); let q = 1; for (let i = 0; i < 60; i++) { put(M.lunokhod, 'planets'); M.lunokhod.step(); if (M.lunokhod.room !== 'corridor_left') q = 0; } ok('20. выбирает из остальных', q); }
{ const N = make(3); still(N); N.camsTap(); N.look('planets'); N.comet.chance = 1; N.lockTap(); ok('щелчок замка запертой Комете не помогает', N.comet.room === 'planets'); }
{ const N = make(2); still(N); N.comet.chance = 1; N.door('left'); ok('закрытая дверь даёт Комете ход', N.comet.room !== 'planets'); const r = N.comet.room; N.door('left'); N.now += 500; N.door('left'); ok('… но не чаще раза в 2 с', N.comet.room === r && !N.comet.at); }
{ const N = make(3); still(N); put(N.lunokhod, 'corridor_left', 'left'); N.comet.room = 'corridor_left'; N.comet.chance = 1; N.comet.check = 100; N.door('left'); run(N, 12); ok('21. дверь занята: Комета ждёт в коридоре', N.comet.room === 'corridor_left' && !N.comet.at && N.lunokhod.at === 'left'); for (let i = 0; i < 6; i++) lamp(N); run(N, 5.2); ok('21. Луноход ушёл — подошла Комета', N.comet.at === 'left' && !N.lunokhod.at); }
for (const [side, room] of [['left', 'corridor_left'], ['right', 'corridor_right']]) { const N = make(3); still(N); put(N.comet, room, side); N.lunokhod.room = room; N.lunokhod.chance = 1; N.lunokhod.check = 100; N.door(side); run(N, CFG.cometWaitSec - 1); const w = N.lunokhod.room === room && !N.lunokhod.at && N.comet.at === side; N.comet.chance = 0; run(N, 6.5); ok(`21. Комета ушла от двери (${side}) — подошёл Луноход`, w && !N.comet.at && N.lunokhod.at === side); }
{ let both = 0; for (let k = 0; k < 400; k++) { const N = make(3 + (k % 3)); for (let i = 0; i < 2400 && !N.over; i++) { if (i % 90 === 0) N.door(rnd() < .5 ? 'left' : 'right'); N.energy = 90; N.tick(); if (N.lunokhod.at && N.lunokhod.at === N.comet.at) both++; } } ok('21. за 400 ночей двое у одной двери ни разу', both === 0); }
{ let v = true; for (const n of [1, 2]) { const N = make(n); still(N); N.camsTap(); N.look('archive'); v &&= !N.lockTap(); } const N = make(3); still(N); N.camsTap(); for (const c of ['corridor_left', 'corridor_right']) { N.look(c); v &&= !N.lockTap() && N.lockWhy === 'corridor'; } N.look('archive'); N.satellite.jam = true; v &&= !N.lockTap(); N.satellite.jam = false; v &&= N.lockTap(); run(N, 20); N.look('vestibule'); v &&= !N.lockTap(); run(N, 11); v &&= N.lockTap(); ok('22. замок: не на ночах 1–2, не в коридорах, не в помехах, не в перезарядке', v); }
{ const N = make(3); still(N); N.satellite.jam = true; N.camsTap(); N.reset(true); run(N, 2); N.reset(false); run(N, .2); N.reset(true); run(N, 2.5); ok('перезапуск: отпустил раньше — заново', N.jam); run(N, .7); ok('… 3 с подряд — камеры работают', !N.jam); }
{ const N = make(1); still(N); N.lampTap(); N.now += 100; ok('лампа не чаще 180 мс', !N.lampTap()); N.now += 90; ok('… через 190 мс можно', N.lampTap()); N.camsTap(); ok('пока камеры открыты, двери и лампа недоступны', !N.door('left') && !N.lampTap()); }
{ const N = make(4, { from: 5 }); still(N); N.tricks.missed = false; N.eclipse.need = 1e9; run(N, 29.3); ok('ложное утро в 05:50', N.freeze?.kind === 'morning' && N.clock === '06:00' && N.fakeDone); const e = N.energy; run(N, 3.1); ok('… через 3 с 05:52, энергия цела', !N.freeze && N.clock === '05:52' && Math.abs(N.energy - e) < .3); while (!N.over) N.tick(); ok('… потом настоящее утро', N.over.kind === 'win'); }
ok('соседство комнат взаимное', IDS.every(a => ROOMS[a].near.every(b => ROOMS[b].near.includes(a))));

// ---------- средний игрок: смотрит камеры, прислушивается, иногда отвлекается ----------
function human(n, locks) {
  const N = new Night(n, { rng: rnd }), later = [], act = (ms, f) => later.push([N.t + ms, f]);
  let next = 1500 + rnd() * 1500, tour = 0, busy = 0, know = {};
  while (!N.over) {
    N.tick(); if (N.over || N.outage) continue;
    for (let i = later.length; i--;) if (later[i][0] <= N.t) later.splice(i, 1)[0][1]();
    // слышит гостя в коридоре или у двери: замечает через 0,6–2,2 с, иногда путает или прозёвывает
    for (const w of N.walkers) for (const s of ['left', 'right']) {
      const k = `${w.id}${s}`, close = w.at === s;
      if (!close) { if (know[k]) { know[k] = 0; act(500 + rnd() * 900, () => { if (N.cams) return; if (N.doors[s] && !N.atDoor(s).length) N.door(s); }); } continue; }
      if (know[k]) { if (know[k] === 1 && N.doors[s] && w.id === 'lunokhod' && !N.cams && N.t > busy) { know[k] = 2; busy = N.t + 2600; for (let j = 0; j < 6; j++) act(700 + j * (230 + rnd() * 90), () => N.lampTap()); act(3400, () => { if (know[k]) know[k] = 1; }); } continue; }
      if (rnd() < .012) { know[k] = 1; continue; }
      know[k] = 1; act(600 + rnd() * 2000, () => { if (N.cams) N.camsTap(); act(250 + rnd() * 250, () => { if (!N.doors[s] && w.at === s) N.door(s); }); });
    }
    if (N.eclipse && N.t > busy && !later.length && !N.walkers.some(w => w.at)) {
      if (N.eclipse.i >= 1 && N.eclipse.light > 2000 && (N.eclipse.i >= 2 || rnd() < .02)) { busy = N.t + 6200; if (N.cams) N.camsTap(); act(250, () => { if (N.lamp) N.lampTap(); }); act(5700 + rnd() * 800, () => { if (!N.lamp) N.lampTap(); }); continue; }
    }
    if (!N.lamp && N.t > busy + 800 && !later.length) N.lampTap();
    if (N.t < next || N.t < busy || later.length) continue;
    if (!N.cams) { if (N.atDoor().length) { next = N.t + 700; continue; } if (N.lamp || !N.eclipse) N.camsTap(); tour = 0; next = N.t + 500 + rnd() * 500; continue; }
    if (N.jam) { N.reset(true); next = N.t + 200; continue; }
    const C = N.comet;
    if (C && C.room.startsWith('corridor') && !C.at && !N.speakerWhy && rnd() < .7) { N.look(ROOMS[C.room].near.find(r => r !== N.speaker.last)); N.speak(); } else if (locks && !N.lockWhy && N.energy > 25 && rnd() < .3) N.lockTap();
    N.look(['workshop', 'corridor_right', 'corridor_left', 'star_hall', 'planets'][Math.floor(rnd() * 5)]);
    if (++tour > 3) { N.camsTap(); next = N.t + 5500 + rnd() * 5000; } else next = N.t + 700 + rnd() * 700;
  }
  return N;
}
const n = +(process.argv[2] || 1500);
console.log('\nсредний игрок (в описании: 90, 75, 70, 60, 60%):');
for (let k = 1; k <= 5; k++) for (const locks of k >= 3 ? [false, true] : [false]) { let win = 0, left = 0; const by = {}; for (let i = 0; i < n; i++) { const N = human(k, locks); if (N.over.kind !== 'dead') { win++; left += N.energy; } else { const w = (N.over.outage ? 'энергия/' : '') + N.over.who; by[w] = (by[w] || 0) + 1; } } console.log(`ночь ${k}${locks ? ' с замком' : ''}: проходит ${Math.round(win / n * 100)}%, остаётся ${Math.round(left / Math.max(1, win))}% энергии; проигрыши ${JSON.stringify(by)}`); }
console.log(bad ? `\nПРОВАЛОВ: ${bad}` : '\nвсе правила выполнены'); process.exitCode = bad ? 1 : 0;
