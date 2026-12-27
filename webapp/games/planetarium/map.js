// План здания: комнаты, двери между ними и дорога до аппаратной. Зоны нажатия — в координатах «План планетария.svg» (360×322).
import CFG from './config.js';

export const ROOMS = {
  vestibule: { name: 'Вестибюль', zone: [12, 20, 172, 48], near: ['observatory', 'planets', 'star_hall'] },
  observatory: { name: 'Обсерватория', zone: [184, 20, 164, 48], near: ['vestibule', 'lecturer'] },
  planets: { name: 'Зал планет', zone: [12, 68, 108, 124], near: ['vestibule', 'star_hall', 'corridor_left'] },
  star_hall: { name: 'Звёздный зал', zone: [120, 70, 120, 120], near: ['vestibule', 'planets', 'lecturer', 'corridor_left', 'corridor_right'] },
  lecturer: { name: 'Лекторская', zone: [240, 68, 108, 68], near: ['observatory', 'star_hall', 'workshop'] },
  workshop: { name: 'Мастерская', zone: [240, 136, 108, 56], near: ['lecturer', 'archive', 'corridor_right'] },
  cloakroom: { name: 'Гардероб', zone: [12, 192, 68, 120], near: ['corridor_left'] },
  corridor_left: { name: 'Левый коридор', zone: [80, 192, 56, 120], near: ['cloakroom', 'planets', 'star_hall'], door: 'left' },
  archive: { name: 'Архив', zone: [280, 192, 68, 120], near: ['workshop', 'corridor_right'] },
  corridor_right: { name: 'Правый коридор', zone: [224, 192, 56, 120], near: ['archive', 'workshop', 'star_hall'], door: 'right' },
};
export const IDS = Object.keys(ROOMS);
export const near = (a, b) => ROOMS[a]?.near.includes(b);
export const lockable = id => !ROOMS[id].door;

// где комната относительно аппаратной: -1 слева, 1 справа, 0 прямо
export const sideOf = id => { const [x, , w] = ROOMS[id].zone; return Math.max(-1, Math.min(1, (x + w / 2 - 180) / 110)); };

// сколько шагов до ближайшей двери аппаратной и какая она; для сцены при нулевой энергии
export function toDoor(from) {
  let line = [[from, 0]]; const seen = new Set([from]);
  while (line.length) {
    const next = [], found = line.filter(([id]) => ROOMS[id].door);
    if (found.length) return { steps: found[0][1] + 1, sides: found.map(([id]) => ROOMS[id].door) };
    for (const [id, n] of line) for (const to of Object.keys(CFG.routes[id])) if (!seen.has(to)) { seen.add(to); next.push([to, n + 1]); }
    line = next;
  }
  return { steps: 99, sides: ['left'] };
}

// следующая комната по таблице шансов; запертые выпадают, их шанс делят остальные
export function route(from, locked, rng) {
  if (from === locked) return null;
  const ways = Object.entries(CFG.routes[from]).filter(([id]) => id !== locked), sum = ways.reduce((a, [, p]) => a + p, 0);
  let r = rng() * sum;
  for (const [id, p] of ways) if ((r -= p) < 0) return id;
  return ways.at(-1)?.[0] ?? null;
}
