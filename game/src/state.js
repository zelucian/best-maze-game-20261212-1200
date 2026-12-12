// Run state: where the lantern-bearer stands, what the map has filled in,
// and the timed, counted record of the run — clock, moves, embers, keys,
// score — that the HUD shows and the dawn gate judges.

import { LEVELS, DIFFICULTIES, EMBER_SCORE, KEY_SCORE, GATE_SCORE, starRating } from './config.js';
import { generateDepth, bfs, cellIndex, inBounds, DIRS, edgeKey } from './maze.js';

export function newCampaign(difficultyIndex) {
  return {
    difficultyIndex,
    levelIndex: 0,
    totalScore: 0,
    totalTime: 0,
    totalMoves: 0,
    stars: LEVELS.map(() => 0),
    bestTimes: LEVELS.map(() => null),
    unlocked: 1,
  };
}

export function startDepth(campaign, levelIndex, seedText) {
  const level = LEVELS[levelIndex];
  const difficulty = DIFFICULTIES[campaign.difficultyIndex];
  const depth = generateDepth(level, difficulty, seedText);
  const run = {
    campaign,
    levelIndex,
    level,
    difficulty,
    ...depth,
    // the bearer, in cell coordinates (floats; cell centres are +0.5)
    px: depth.start.x + 0.5,
    py: depth.start.y + 0.5,
    facing: 1,
    walkPhase: 0,
    moving: false,
    sprinting: false,
    oil: 1,                       // lantern oil 0..1, sprinting burns it
    cellX: depth.start.x,
    cellY: depth.start.y,
    path: null,                   // click-to-walk route, list of cells
    // the counted run
    time: 0,
    moves: 0,
    score: 0,
    keysHeld: 0,
    keysGot: 0,
    gatesOpened: 0,
    embersGot: 0,
    wispHits: 0,
    explored: new Uint8Array(level.cols * level.rows),
    exploredCount: 0,
    exitSeen: false,
    finished: false,
    finishTime: 0,
    stars: 0,
    message: '',
    messageUntil: 0,
    wisps: depth.wispSpawns.map((s, i) => ({
      x: s.x + 0.5, y: s.y + 0.5, cellX: s.x, cellY: s.y,
      path: null, repath: i * 0.7, stun: 0, phase: i * 1.7,
    })),
    particles: [],
  };
  run.parTime = Math.max(20, depth.parMoves / 3.1);
  revealAround(run);
  return run;
}

export function lockedEdges(run) {
  const set = new Set();
  for (const gate of run.gates) if (!gate.open) set.add(gate.edge);
  return set;
}

export function exploredPercent(run) {
  return Math.round((run.exploredCount / run.explored.length) * 100);
}

// Line of sight between two cells: walk the segment and refuse if it crosses
// a wall. Sampled finely enough that corners do not leak light.
export function hasLineOfSight(maze, x0, y0, x1, y1) {
  const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 6));
  let px = x0, py = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const cx = Math.floor(px), cy = Math.floor(py);
    const nx = Math.floor(x), ny = Math.floor(y);
    if (nx !== cx || ny !== cy) {
      if (!inBounds(maze, cx, cy) || !inBounds(maze, nx, ny)) return false;
      const cell = maze.cells[cellIndex(maze, cx, cy)];
      if (nx > cx && cell.walls.e) return false;
      if (nx < cx && cell.walls.w) return false;
      if (ny > cy && cell.walls.s) return false;
      if (ny < cy && cell.walls.n) return false;
      if (nx !== cx && ny !== cy) {
        // diagonal step: both orthogonal neighbours must be open too
        const sideA = maze.cells[cellIndex(maze, nx, cy)];
        const sideB = maze.cells[cellIndex(maze, cx, ny)];
        if (!sideA || !sideB) return false;
      }
    }
    px = x; py = y;
  }
  return true;
}

// The map fills as you go: every cell inside the lantern's reach with a
// clear line of sight is inked onto the map for good.
export function revealAround(run) {
  const radius = run.difficulty.lantern;
  const r = Math.ceil(radius);
  for (let y = run.cellY - r; y <= run.cellY + r; y++) {
    for (let x = run.cellX - r; x <= run.cellX + r; x++) {
      if (!inBounds(run.maze, x, y)) continue;
      const idx = cellIndex(run.maze, x, y);
      if (run.explored[idx]) continue;
      const dx = x + 0.5 - run.px, dy = y + 0.5 - run.py;
      if (dx * dx + dy * dy > radius * radius) continue;
      if (!hasLineOfSight(run.maze, run.px, run.py, x + 0.5, y + 0.5)) continue;
      run.explored[idx] = 1;
      run.exploredCount += 1;
      if (x === run.exit.x && y === run.exit.y) run.exitSeen = true;
    }
  }
}

// Is a cell currently lit (not merely remembered on the map)?
export function isLit(run, x, y) {
  const dx = x + 0.5 - run.px, dy = y + 0.5 - run.py;
  const radius = run.difficulty.lantern;
  if (dx * dx + dy * dy > radius * radius) return false;
  return hasLineOfSight(run.maze, run.px, run.py, x + 0.5, y + 0.5);
}

export function say(run, text, seconds = 2.6) {
  run.message = text;
  run.messageUntil = run.time + seconds;
}

// Pickups and the dawn gate, checked whenever the bearer enters a cell.
// Returns an event name for sound and particles, or null.
export function enterCell(run, x, y) {
  run.moves += 1;
  revealAround(run);
  for (const ember of run.embers) {
    if (!ember.taken && ember.x === x && ember.y === y) {
      ember.taken = true;
      run.embersGot += 1;
      run.score += EMBER_SCORE;
      run.oil = Math.min(1, run.oil + 0.35);
      say(run, `Ember gathered  ${run.embersGot}/${run.embers.length}  ·  oil refilled`);
      return 'ember';
    }
  }
  for (const key of run.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      run.keysHeld += 1;
      run.keysGot += 1;
      run.score += KEY_SCORE;
      say(run, 'Brass key taken — find its locked gate and press E');
      return 'key';
    }
  }
  if (x === run.exit.x && y === run.exit.y && !run.finished) {
    finishRun(run);
    return 'win';
  }
  return null;
}

// Try to open a locked gate adjacent to the bearer. Needs a brass key.
export function tryOpenGate(run) {
  for (const gate of run.gates) {
    if (gate.open) continue;
    const near = (gate.ax === run.cellX && gate.ay === run.cellY) ||
                 (gate.bx === run.cellX && gate.by === run.cellY);
    if (!near) continue;
    if (run.keysHeld <= 0) {
      say(run, 'Locked. A brass key somewhere in the dark opens this gate.');
      return 'locked';
    }
    gate.open = true;
    run.keysHeld -= 1;
    run.gatesOpened += 1;
    run.score += GATE_SCORE;
    say(run, 'The gate swings open. Dawn is closer.');
    return 'gate';
  }
  return null;
}

export function adjacentLockedGate(run) {
  return run.gates.some((gate) => !gate.open &&
    ((gate.ax === run.cellX && gate.ay === run.cellY) ||
     (gate.bx === run.cellX && gate.by === run.cellY)));
}

export function finishRun(run) {
  run.finished = true;
  run.finishTime = run.time;
  const timeBonus = Math.max(0, Math.round((run.parTime * 1.6 - run.time) * 10));
  const mapBonus = exploredPercent(run) * 2;
  run.timeBonus = timeBonus;
  run.mapBonus = mapBonus;
  run.score += 500 + timeBonus + mapBonus;
  run.stars = starRating({
    time: run.time, parTime: run.parTime,
    embersGot: run.embersGot, embersTotal: run.embers.length,
  });
  const c = run.campaign;
  c.totalScore += run.score;
  c.totalTime += run.time;
  c.totalMoves += run.moves;
  c.stars[run.levelIndex] = Math.max(c.stars[run.levelIndex], run.stars);
  const best = c.bestTimes[run.levelIndex];
  if (best === null || run.time < best) c.bestTimes[run.levelIndex] = run.time;
  c.unlocked = Math.max(c.unlocked, Math.min(LEVELS.length, run.levelIndex + 2));
}

// Compass bearing to the dawn gate, for the edge arrow that keeps the way
// out worth finding even through fog.
export function exitBearing(run) {
  return Math.atan2(run.exit.y + 0.5 - run.py, run.exit.x + 0.5 - run.px);
}

export function solutionDistance(run) {
  const { dist } = bfs(run.maze, run.cellX, run.cellY, lockedEdges(run));
  return dist[cellIndex(run.maze, run.exit.x, run.exit.y)];
}

export { DIRS, edgeKey };
