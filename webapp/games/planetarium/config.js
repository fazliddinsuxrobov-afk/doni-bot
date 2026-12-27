// Все числа игры в одном месте. Первый блок — из описания игры, менять только с согласия автора.
export default {
  tickMs: 100,
  hourSec: 35,
  nightSec: 210,
  energy: {
    start: 100, base: 0.15, lamp: 0.05, door: 0.40, cameras: 0.25,
    speaker: 1.0, lampOn: 0.5, mic: 2.0,
    outageSec: [10, 20],
  },
  lamp: { tapGapMs: 180, blinks: 3, blinkWindowSec: 5, darkBonus: 0.15 },
  lock: { fromNight: 3, durationSec: 15, cooldownSec: 30, cost: 3.0 },
  routes: {
    workshop: { corridor_right: 0.6, lecturer: 0.4 },
    lecturer: { star_hall: 1 },
    planets: { corridor_left: 0.6, star_hall: 0.4 },
    star_hall: { corridor_left: 0.5, corridor_right: 0.5 },
    vestibule: { planets: 0.5, star_hall: 0.5 },
    observatory: { vestibule: 0.5, lecturer: 0.5 },
    archive: { corridor_right: 1 },
    cloakroom: { corridor_left: 1 },
  },
  eclipsePath: ['observatory', 'vestibule', 'planets', 'corridor_left', 'control_room'],
  speakerCooldownSec: 10,
  resetHoldSec: 3,
  moveCheckSec: 5,
  openDoorKillSec: 5,       // столько всего дверь может быть открыта за один его приход; закрытая дверь ставит счёт на паузу, но не обнуляет
  cometWaitSec: 6,
  cometNoiseGapSec: 2,
  eclipseBackSec: 5,
  satelliteWarnSec: 3,
  firstCheck: { lunokhodNight1: 20, lunokhod: 10, comet: 12.5 },
  nights: {
    1: { lunokhod: 0.30, comet: 0, satellite: null, eclipse: null },
    2: { lunokhod: 0.40, comet: 0.35, satellite: null, eclipse: null },
    3: { lunokhod: 0.45, comet: 0.45, satellite: [40, 60], eclipse: null },
    4: { lunokhod: 0.50, comet: 0.50, satellite: [35, 50], eclipse: 8 },
    5: { lunokhod: 0.60, comet: 0.60, satellite: [25, 40], eclipse: 6 },
  },
  mic: { fromHour: 4, holdSec: 5, reads: 3, gapSec: 10 },
  finalPauseSec: 10,
  finalHoldSec: 3,
  document: { fromHour: 2, toHour: 4, holdSec: 1 },
  rareEventChance: 0.03,
  launchBase: 212,
};

// Остальные числа описания, которых нет в его таблице настроек.
export const MORE = {
  lureSec: 1,               // за сколько Комета переходит на звук динамика
  silenceSec: 2,            // тишина перед счётом, когда кончилась энергия
  lowEnergy: 20,
  pushSec: [1, 3],          // через сколько запертый начинает толкаться
  tricks: { fromNight: 2, counts: [0.2, 0.5, 0.3], windowSec: [40, 190], gapSec: 40, photoFromNight: 3, lensMs: 800, behindMs: 300 },
  fakeMorning: { night: 4, atMin: 350, backMin: 352, holdSec: 3 },
  rare: { fromNight: 2, callMin: 193, rings: 3, presses: 10, replaySec: 8, wrongRoomMs: 1000 },
  echo: { fromNight: 3, windowSec: [60, 180] },
  heelMs: 620, heelSpread: 60, heelRun: [5, 2], heelRest: [6, 9], // сколько шагов подряд: когда пришёл и потом, секунд тишины между ними
  ambientSec: [20, 60], crackleSec: [10, 25],
  anim: { door: 350, cams: 250, jam: 200, lampFade: 100 },
  hintSec: 5,
  maxNotches: 200,
  nameLen: 16,
};
