// Генератор судоку: полное решение перебором, затем убираем цифры, пока решение единственное.
const BOX = i => ((i / 27) | 0) * 3 + (((i % 9) / 3) | 0);

// считает решения (до limit), grid — массив 81 чисел, 0 = пусто
export function countSolutions(grid, limit = 2) {
  const g = grid.slice();
  const row = new Array(9).fill(0), col = new Array(9).fill(0), box = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = g[i];
    if (!v) continue;
    const b = 1 << v, r = (i / 9) | 0, c = i % 9, x = BOX(i);
    if ((row[r] | col[c] | box[x]) & b) return 0;
    row[r] |= b; col[c] |= b; box[x] |= b;
  }
  let count = 0;
  (function solve() {
    if (count >= limit) return;
    let best = -1, bestMask = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = ~(row[(i / 9) | 0] | col[i % 9] | box[BOX(i)]) & 0x3fe;
      let n = 0;
      for (let k = m; k; k &= k - 1) n++;
      if (n < bestN) { best = i; bestMask = m; bestN = n; if (n <= 1) break; }
    }
    if (best < 0) { count++; return; }
    if (!bestN) return;
    const r = (best / 9) | 0, c = best % 9, x = BOX(best);
    for (let v = 1; v <= 9; v++) {
      const b = 1 << v;
      if (!(bestMask & b)) continue;
      g[best] = v; row[r] |= b; col[c] |= b; box[x] |= b;
      solve();
      g[best] = 0; row[r] &= ~b; col[c] &= ~b; box[x] &= ~b;
      if (count >= limit) return;
    }
  })();
  return count;
}

// строки, столбцы и квадраты по девять клеток
const UNITS = [...Array(9).keys()].flatMap(k => [
  [...Array(9).keys()].map(i => k * 9 + i),
  [...Array(9).keys()].map(i => i * 9 + k),
  [...Array(9).keys()].map(i => (((k / 3) | 0) * 3 + ((i / 3) | 0)) * 9 + (k % 3) * 3 + (i % 3)),
]);
const PEERS = [...Array(81).keys()].map(i => [...new Set(UNITS.filter(u => u.includes(i)).flat())].filter(j => j !== i));
const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };

// решается ли без угадывания. simple — хватает простых приёмов: в клетку подходит одна цифра
// или у цифры одно место; иначе можно ещё пары и цифры, запертые на пересечении
export function solvable(puzzle, simple) {
  const m = new Array(81).fill(0x3fe), done = new Array(81).fill(false);
  let left = 81;
  const set = (i, b) => { m[i] = b; done[i] = true; left--; for (const j of PEERS[i]) if (!done[j]) m[j] &= ~b; };
  const cut = (i, b) => { if (done[i] || !(m[i] & b)) return false; m[i] &= ~b; return true; };
  puzzle.forEach((v, i) => { if (v) set(i, 1 << v); });
  for (let go = true; go && left;) {
    go = false;
    for (let i = 0; i < 81; i++) if (!done[i] && bits(m[i]) === 1) { set(i, m[i]); go = true; }
    for (const u of UNITS) for (let b = 2; b < 1024; b <<= 1) {
      const at = u.filter(i => m[i] & b);
      if (at.length === 1 && !done[at[0]]) { set(at[0], b); go = true; }
    }
    if (go || simple) continue;
    for (const u of UNITS) {
      for (let b = 2; b < 1024; b <<= 1) { // цифра в пределах двух групп сразу
        const at = u.filter(i => m[i] & b);
        if (at.length < 2 || at.length > 3) continue;
        for (const w of UNITS) if (w !== u && at.every(i => w.includes(i))) for (const i of w) if (!at.includes(i) && cut(i, b)) go = true;
      }
      for (const i of u) if (!done[i] && bits(m[i]) === 2) { // пара клеток с одинаковыми двумя цифрами
        const two = u.filter(j => m[j] === m[i]);
        if (two.length === 2) for (const j of u) if (!two.includes(j) && cut(j, m[i])) go = true;
      }
    }
  }
  return !left;
}

function fullGrid() {
  const g = new Array(81).fill(0);
  const ok = (i, v) => {
    const r = (i / 9) | 0, c = i % 9;
    for (let k = 0; k < 9; k++) if (g[r * 9 + k] === v || g[k * 9 + c] === v) return false;
    const br = r - (r % 3), bc = c - (c % 3);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (g[(br + a) * 9 + bc + b] === v) return false;
    return true;
  };
  (function fill(i) {
    if (i === 81) return true;
    const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
    for (const v of nums) { if (ok(i, v)) { g[i] = v; if (fill(i + 1)) return true; g[i] = 0; } }
    return false;
  })(0);
  return g;
}

export const CLUES = { e: 40, m: 32, h: 26 };

export function generate(level = 'm') {
  const target = CLUES[level] ?? 32;
  let best = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const solution = fullGrid();
    const puzzle = solution.slice();
    let clues = 81;
    const order = [...Array(81).keys()].sort(() => Math.random() - 0.5);
    for (const i of order) {
      if (clues <= target) break;
      const v = puzzle[i];
      puzzle[i] = 0;
      if (countSolutions(puzzle, 2) !== 1) puzzle[i] = v; else clues--;
    }
    const fair = solvable(puzzle, level !== 'h'), rank = (fair ? 0 : 100) + clues; // угадывать не должно быть нужно
    if (!best || rank < best.rank) best = { rank, puzzle, solution };
    if (fair && clues <= target) break;
  }
  return { puzzle: best.puzzle, solution: best.solution };
}
