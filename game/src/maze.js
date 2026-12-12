// Procedural maze carving and route-finding.
// A depth is a grid of cells, each with four walls. We carve a perfect maze
// with a recursive backtracker, braid some dead ends into loops (the kinder
// the difficulty, the more loops), then place the dawn gate at the cell
// farthest from the start, lock gates across the true solution, and hide
// each brass key in a branch you can reach before its gate.

import { makeRng } from './rng.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }

// An edge key names the wall between two cells, whichever side you ask from.
export function edgeKey(x, y, dirIndex) {
  const d = DIRS[dirIndex];
  const nx = x + d.dx, ny = y + d.dy;
  return x < nx || (x === nx && y < ny) ? `${x},${y}|${nx},${ny}` : `${nx},${ny}|${x},${y}`;
}

function carvePerfectMaze(cols, rows, rng) {
  // Randomized Prim's: grow the carved region from a frontier of walls.
  // Branchier than a backtracker's single winding corridor — more wrong
  // turns to take, and a solution length that stays honest at 41x27.
  const cells = [];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++)
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
  const at = (x, y) => cells[y * cols + x];
  const startCell = at(rng.int(0, cols - 1), rng.int(0, rows - 1));
  startCell.seen = true;
  const frontier = [];
  const addFrontier = (cell) => {
    for (const d of DIRS) {
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !at(nx, ny).seen) {
        frontier.push({ from: cell, d, nx, ny });
      }
    }
  };
  addFrontier(startCell);
  while (frontier.length) {
    const pick = rng.int(0, frontier.length - 1);
    const { from, d, nx, ny } = frontier[pick];
    frontier.splice(pick, 1);
    const target = at(nx, ny);
    if (target.seen) continue;
    from.walls[d.wall] = false;
    target.walls[d.opp] = false;
    target.seen = true;
    addFrontier(target);
  }
  for (const c of cells) delete c.seen;
  return cells;
}

// Knock through a fraction of dead-end walls so wrong turns can loop back
// instead of always ending in a cul-de-sac.
function braidDeadEnds(maze, fraction, rng) {
  const deadEnds = maze.cells.filter((c) =>
    Object.values(c.walls).filter(Boolean).length === 3);
  for (const cell of rng.shuffle(deadEnds)) {
    if (!rng.chance(fraction)) continue;
    const closed = DIRS.filter((d) => {
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      return cell.walls[d.wall] && inBounds(maze, nx, ny);
    });
    if (!closed.length) continue;
    const d = rng.pick(closed);
    cell.walls[d.wall] = false;
    maze.cells[cellIndex(maze, cell.x + d.dx, cell.y + d.dy)].walls[d.opp] = false;
  }
}

// Breadth-first distances and parents. `blocked` is a Set of edge keys
// (locked gates) treated as walls; pass null to ignore gates.
export function bfs(maze, sx, sy, blocked) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const parent = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [cellIndex(maze, sx, sy)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const idx = queue[head];
    const cell = maze.cells[idx];
    for (let i = 0; i < 4; i++) {
      const d = DIRS[i];
      if (cell.walls[d.wall]) continue;
      if (blocked && blocked.has(edgeKey(cell.x, cell.y, i))) continue;
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      if (!inBounds(maze, nx, ny)) continue;
      const nIdx = cellIndex(maze, nx, ny);
      if (dist[nIdx] !== -1) continue;
      dist[nIdx] = dist[idx] + 1;
      parent[nIdx] = idx;
      queue.push(nIdx);
    }
  }
  return { dist, parent };
}

export function pathFromParents(maze, parent, tx, ty) {
  const path = [];
  let idx = cellIndex(maze, tx, ty);
  while (idx !== -1) {
    path.push({ x: idx % maze.cols, y: Math.floor(idx / maze.cols) });
    idx = parent[idx];
  }
  return path.reverse();
}

// The click-to-walk route: shortest open path, honouring locked gates
// unless the walker holds a key for them.
export function findPath(maze, sx, sy, tx, ty, blocked) {
  const { dist, parent } = bfs(maze, sx, sy, blocked);
  if (dist[cellIndex(maze, tx, ty)] === -1) return null;
  return pathFromParents(maze, parent, tx, ty);
}

function farthestCell(maze, dist, rng, avoid) {
  let best = -1, bestDist = -1;
  const order = rng.shuffle(maze.cells.map((c) => cellIndex(maze, c.x, c.y)));
  for (const idx of order) {
    if (avoid && avoid.has(idx)) continue;
    if (dist[idx] > bestDist) { bestDist = dist[idx]; best = idx; }
  }
  return { x: best % maze.cols, y: Math.floor(best / maze.cols), dist: bestDist };
}

// Build one depth: maze, start, dawn gate (exit), locked gates with their
// keys, embers, wisp spawns, and par (the honest solution's length).
export function generateDepth(level, difficulty, seedText) {
  const rng = makeRng(seedText);
  const maze = { cols: level.cols, rows: level.rows, cells: null };
  maze.cells = carvePerfectMaze(level.cols, level.rows, rng);
  braidDeadEnds(maze, difficulty.braid, rng);

  const start = { x: 0, y: level.rows - 1 };
  const fromStart = bfs(maze, start.x, start.y, null);
  const exitSpot = farthestCell(maze, fromStart.dist, rng, null);
  const exit = { x: exitSpot.x, y: exitSpot.y };
  const solution = pathFromParents(maze, fromStart.parent, exit.x, exit.y);

  // Lock gates across the solution at even fractions, then hide each key in
  // the farthest branch reachable without crossing any gate locked so far.
  const gates = [];
  const keys = [];
  const locked = new Set();
  const taken = new Set([cellIndex(maze, start.x, start.y), cellIndex(maze, exit.x, exit.y)]);
  for (let g = 0; g < level.gates; g++) {
    const frac = (g + 1) / (level.gates + 1);
    const step = Math.min(solution.length - 2, Math.max(1, Math.floor(solution.length * frac)));
    const a = solution[step], b = solution[step + 1];
    const dirIndex = DIRS.findIndex((d) => a.x + d.dx === b.x && a.y + d.dy === b.y);
    const key = edgeKey(a.x, a.y, dirIndex);
    if (locked.has(key)) continue;
    // Reachable means reachable with THIS gate already locked, too —
    // otherwise the key could hide beyond its own gate.
    const blockedForKey = new Set(locked);
    blockedForKey.add(key);
    const reachable = bfs(maze, start.x, start.y, blockedForKey);
    // The key must be reachable before this gate locks, and worth a detour
    // but not a second expedition: score cells by how far they pull you off
    // the solution (start->key->gate minus start->gate), cap the detour,
    // and prefer dead ends, where a key feels hidden rather than dropped.
    const fromGate = bfs(maze, a.x, a.y, blockedForKey);
    const gateDist = reachable.dist[cellIndex(maze, a.x, a.y)];
    const detourCap = Math.max(18, solution.length * 0.38);
    const candidates = [];
    for (const cell of maze.cells) {
      const idx = cellIndex(maze, cell.x, cell.y);
      if (taken.has(idx)) continue;
      const ds = reachable.dist[idx];
      const dg = fromGate.dist[idx];
      if (ds < 0 || dg < 0) continue;
      const detour = ds + dg - gateDist;
      if (detour < 6 || detour > detourCap) continue;
      const deadEnd = Object.values(cell.walls).filter(Boolean).length === 3;
      candidates.push({ x: cell.x, y: cell.y, score: detour + (deadEnd ? 7 : 0) });
    }
    candidates.sort((p, q) => q.score - p.score);
    const spot = candidates.length
      ? rng.pick(candidates.slice(0, Math.min(8, candidates.length)))
      : farthestCell(maze, reachable.dist, rng, taken);
    gates.push({ edge: key, ax: a.x, ay: a.y, bx: b.x, by: b.y, open: false });
    keys.push({ x: spot.x, y: spot.y, taken: false, gate: gates.length - 1 });
    taken.add(cellIndex(maze, spot.x, spot.y));
    locked.add(key);
  }

  // Embers reward detours: dead ends first, then scattered open cells.
  const deadEnds = maze.cells.filter((c) =>
    Object.values(c.walls).filter(Boolean).length === 3 &&
    !taken.has(cellIndex(maze, c.x, c.y)));
  const open = maze.cells.filter((c) => !taken.has(cellIndex(maze, c.x, c.y)));
  const emberSpots = [];
  for (const cell of rng.shuffle(deadEnds)) {
    if (emberSpots.length >= level.embers) break;
    emberSpots.push(cell);
    taken.add(cellIndex(maze, cell.x, cell.y));
  }
  for (const cell of rng.shuffle(open)) {
    if (emberSpots.length >= level.embers) break;
    if (taken.has(cellIndex(maze, cell.x, cell.y))) continue;
    emberSpots.push(cell);
    taken.add(cellIndex(maze, cell.x, cell.y));
  }
  const embers = emberSpots.map((c) => ({ x: c.x, y: c.y, taken: false }));

  // Wisps spawn far from the start so the opening seconds are safe.
  const wispSpawns = [];
  const farCells = rng.shuffle(maze.cells.filter((c) =>
    fromStart.dist[cellIndex(maze, c.x, c.y)] > (level.cols + level.rows) / 2));
  for (const cell of farCells) {
    if (wispSpawns.length >= level.wisps) break;
    if (wispSpawns.some((w) => Math.abs(w.x - cell.x) + Math.abs(w.y - cell.y) < 6)) continue;
    wispSpawns.push({ x: cell.x, y: cell.y });
  }

  // Par: the honest route — start to each key in turn (gates locked until
  // their key is held), then on to the dawn gate. A clean run beats it;
  // wrong turns and wisps push you over.
  let parMoves = 0;
  let cursor = start;
  const parBlocked = new Set(gates.map((g) => g.edge));
  for (const key of keys) {
    const toKey = bfs(maze, cursor.x, cursor.y, parBlocked);
    parMoves += Math.max(0, toKey.dist[cellIndex(maze, key.x, key.y)]);
    const gate = gates[key.gate];
    if (gate) parBlocked.delete(gate.edge);
    cursor = { x: key.x, y: key.y };
  }
  const toExit = bfs(maze, cursor.x, cursor.y, parBlocked);
  parMoves += Math.max(0, toExit.dist[cellIndex(maze, exit.x, exit.y)]);

  return { maze, start, exit, gates, keys, embers, wispSpawns, solution, parMoves };
}
