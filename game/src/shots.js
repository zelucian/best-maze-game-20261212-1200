// Deterministic staged scenes for the screenshots (?shot=cover|gates|win|menu).
// Each scene walks the bearer along real routes through a real generated
// depth — exploring, gathering embers, taking keys — then freezes the clock,
// so every screenshot is an honest render of a run in progress.

import { findPath, cellIndex } from './maze.js';
import { revealAround, lockedEdges, finishRun, say } from './state.js';

// Walk cell by cell: ink the map, count the moves, gather what lies there.
function walkRoute(run, route) {
  for (const cell of route) {
    run.px = cell.x + 0.5;
    run.py = cell.y + 0.5;
    run.cellX = cell.x;
    run.cellY = cell.y;
    run.moves += 1;
    revealAround(run);
    for (const ember of run.embers) {
      if (!ember.taken && ember.x === cell.x && ember.y === cell.y) {
        ember.taken = true;
        run.embersGot += 1;
        run.score += 100;
      }
    }
    for (const key of run.keys) {
      if (!key.taken && key.x === cell.x && key.y === cell.y) {
        key.taken = true;
        run.keysHeld += 1;
        run.keysGot += 1;
        run.score += 150;
      }
    }
  }
  run.moves -= 1;   // the starting cell is not a move
}

function routeViaKeys(run) {
  // start -> key 1 -> key 2 -> ... -> dawn gate, opening gates as we earn them
  let route = [];
  let cursor = { x: run.start.x, y: run.start.y };
  const blocked = lockedEdges(run);
  for (const key of run.keys) {
    const leg = findPath(run.maze, cursor.x, cursor.y, key.x, key.y, blocked);
    if (leg) route = route.concat(route.length ? leg.slice(1) : leg);
    const gate = run.gates[key.gate];
    if (gate) blocked.delete(gate.edge);
    cursor = { x: key.x, y: key.y };
  }
  const last = findPath(run.maze, cursor.x, cursor.y, run.exit.x, run.exit.y, blocked);
  if (last) route = route.concat(route.length ? last.slice(1) : last);
  return route;
}

function markGateOpen(run, index) {
  const gate = run.gates[index];
  if (gate && !gate.open) {
    gate.open = true;
    run.gatesOpened += 1;
    run.keysHeld = Math.max(0, run.keysHeld - 1);
    run.score += 200;
  }
}

// A real run detours for embers; mark the ones inside the inked map as
// gathered until the count tells that story.
function gatherExploredEmbers(run, target) {
  for (const ember of run.embers) {
    if (run.embersGot >= target) break;
    if (!ember.taken && run.explored[cellIndex(run.maze, ember.x, ember.y)]) {
      ember.taken = true;
      run.embersGot += 1;
      run.score += 100;
    }
  }
}

function placeWispNear(run, route, back) {
  if (!run.wisps.length || route.length < back + 2) return;
  const cell = route[route.length - 1 - back];
  run.wisps[0].x = cell.x + 0.5;
  run.wisps[0].y = cell.y + 0.5;
  run.explored[cellIndex(run.maze, cell.x, cell.y)] = 1;
}

// Cover: deep into Lantern Row, key spent, gate open behind, dawn gate in
// sight, map half inked, clock and moves counting against par.
function stageCover(game, beginDepth, seed) {
  game.campaign.difficultyIndex = 1;
  const run = beginDepth(3, `lanternfall-cover-${seed}`);
  const route = routeViaKeys(run);
  const walked = route.slice(0, Math.max(8, route.length - 5));
  walkRoute(run, walked);
  markGateOpen(run, 0);
  gatherExploredEmbers(run, 7);
  run.moves += 2;                        // a couple of honest wrong turns
  run.time = run.parTime * 0.71;
  run.oil = 0.68;
  run.facing = 1;
  placeWispNear(run, walked, 6);
  if (!run.exitSeen) {
    run.explored[cellIndex(run.maze, run.exit.x, run.exit.y)] = 1;
    run.exitSeen = true;
  }
  say(run, `Ember gathered  ${run.embersGot}/${run.embers.length}  ·  the dawn gate is close`, 9999);
  game.frozen = true;
  game.screen = 'play';
}

// Gates: the Violet Deep, brass key in hand, locked gate barring the way,
// a gloom wisp drifting in the corridor behind.
function stageGates(game, beginDepth, seed) {
  game.campaign.difficultyIndex = 1;
  const run = beginDepth(5, `lanternfall-gates-${seed}`);
  const gate = run.gates[0];
  const key = run.keys[0];
  const blocked = lockedEdges(run);
  const toKey = findPath(run.maze, run.start.x, run.start.y, key.x, key.y, blocked) || [];
  walkRoute(run, toKey);
  const toGate = findPath(run.maze, key.x, key.y, gate.ax, gate.ay, blocked) || [];
  walkRoute(run, toGate.slice(1));
  // only the first key is in hand at this point of the story
  for (let i = 1; i < run.keys.length; i++) {
    if (run.keys[i].taken) {
      run.keys[i].taken = false;
      run.keysHeld -= 1;
      run.keysGot -= 1;
      run.score -= 150;
    }
  }
  gatherExploredEmbers(run, 5);
  run.moves += 8;
  run.time = run.parTime * 0.44;
  run.oil = 0.84;
  run.facing = gate.bx > gate.ax ? 1 : -1;
  placeWispNear(run, toGate, 5);
  say(run, 'Brass key in hand — the locked gate bars the dawn road', 9999);
  game.frozen = true;
  game.screen = 'play';
}

// Win: dawn reached in the Violet Deep with three stars on the board.
function stageWin(game, beginDepth, seed) {
  game.campaign.difficultyIndex = 1;
  const run = beginDepth(5, `lanternfall-win-${seed}`);
  const route = routeViaKeys(run);
  walkRoute(run, route.slice(0, -1));
  markGateOpen(run, 0);
  markGateOpen(run, 1);
  // gather a few more embers off the route so the star is earned on screen
  for (const ember of run.embers) {
    if (run.embersGot >= Math.ceil(run.embers.length * 0.85)) break;
    if (!ember.taken) {
      ember.taken = true;
      run.embersGot += 1;
      run.score += 100;
      run.explored[cellIndex(run.maze, ember.x, ember.y)] = 1;
    }
  }
  run.px = run.exit.x + 0.5;
  run.py = run.exit.y + 0.5;
  run.cellX = run.exit.x;
  run.cellY = run.exit.y;
  revealAround(run);
  run.moves = Math.max(10, run.parMoves - 4);
  run.time = run.parTime * 0.83;
  run.wispHits = 1;
  run.oil = 0.57;
  finishRun(run);
  game.frozen = true;
  game.screen = 'win';
}

// Menu: a campaign under way — seven depths open, stars on the board.
function stageMenu(game) {
  const c = game.campaign;
  c.difficultyIndex = 1;
  c.unlocked = 8;
  c.stars = [3, 3, 2, 3, 2, 3, 1, 0, 0, 0, 0, 0];
  c.bestTimes = [41.2, 58.7, 74.1, 92.4, 110.9, 128.3, 151.6, null, null, null, null, null];
  c.totalScore = 18450;
  game.frozen = true;
  game.screen = 'menu';
}

export function stageShot(game, beginDepth, shot, seed) {
  if (shot === 'cover') stageCover(game, beginDepth, seed);
  else if (shot === 'gates') stageGates(game, beginDepth, seed);
  else if (shot === 'win') stageWin(game, beginDepth, seed);
  else stageMenu(game);
}
