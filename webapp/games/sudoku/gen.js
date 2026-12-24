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
  let bestPuzzle = null, bestSolution = null, bestClues = 99;
  for (let attempt = 0; attempt < 4; attempt++) {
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
    if (clues < bestClues) { bestPuzzle = puzzle; bestSolution = solution; bestClues = clues; }
    if (clues <= target) break;
  }
  return { puzzle: bestPuzzle, solution: bestSolution };
}
