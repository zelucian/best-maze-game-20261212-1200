// LANTERNFALL — the game loop and screen flow.
// Carry a lantern through twelve procedurally carved depths: walk with
// WASD/arrows or click to pathfind, gather embers, find brass keys, open
// locked gates, dodge gloom wisps, and reach the dawn gate — every run
// timed and counted against par, the map filling in as you explore.

import { VIEW, PLAYER_SPEED, SPRINT_SPEED, PLAYER_RADIUS, WISP_SPEED, WISP_TIME_PENALTY, LEVELS } from './config.js';
import { findPath, cellIndex, inBounds, edgeKey, DIRS } from './maze.js';
import { newCampaign, startDepth, enterCell, tryOpenGate, lockedEdges, revealAround, say } from './state.js';
import { attachInput, moveVector, sprintHeld, wasPressed, endFrame, mouse } from './input.js';
import { ensureAudio, startAmbient, toggleMute, isMuted, sfx } from './audio.js';
import { buttons, drawPlay, drawMenu, drawPause, drawHelp, drawWin, screenToCell } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

attachInput(canvas, (e) => {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * VIEW.width / rect.width,
    y: (e.clientY - rect.top) * VIEW.height / rect.height,
  };
});

const game = {
  screen: 'menu',            // menu | play | pause | help | win
  campaign: loadCampaign(),
  run: null,
  seedSalt: 0,
  winAt: 0,
  frozen: false,             // screenshot staging freezes the clock
  lastStepAt: 0,
};

function loadCampaign() {
  const campaign = newCampaign(1);
  try {
    const saved = JSON.parse(localStorage.getItem('lanternfall') || 'null');
    if (saved && Array.isArray(saved.stars)) {
      campaign.stars = saved.stars.slice(0, LEVELS.length);
      campaign.bestTimes = saved.bestTimes.slice(0, LEVELS.length);
      campaign.unlocked = Math.max(1, Math.min(LEVELS.length, saved.unlocked || 1));
      campaign.totalScore = saved.totalScore || 0;
      campaign.difficultyIndex = Math.min(2, Math.max(0, saved.difficultyIndex ?? 1));
    }
  } catch { /* private mode: play without saving */ }
  return campaign;
}

function saveCampaign() {
  try {
    const c = game.campaign;
    localStorage.setItem('lanternfall', JSON.stringify({
      stars: c.stars, bestTimes: c.bestTimes, unlocked: c.unlocked,
      totalScore: c.totalScore, difficultyIndex: c.difficultyIndex,
    }));
  } catch { /* ignore */ }
}

export function beginDepth(levelIndex, seedText) {
  game.campaign.levelIndex = levelIndex;
  game.run = startDepth(game.campaign, levelIndex,
    seedText || `lanternfall-${levelIndex}-${game.campaign.difficultyIndex}-${game.seedSalt}`);
  game.screen = 'play';
  say(game.run, levelIndex === 0
    ? 'Find the gold dawn gate. WASD walks, click pathfinds.'
    : `Depth ${levelIndex + 1}: ${game.run.level.name}. The gate is gold; the dark is patient.`, 3.4);
  return game.run;
}

// ---------- movement with wall collision ----------
// Walls are line segments on cell edges; the bearer is a circle. Resolve
// each axis separately so he slides along corridors instead of sticking.
function wallSegmentsNear(run, x, y) {
  const segs = [];
  const cx = Math.floor(x), cy = Math.floor(y);
  for (let j = cy - 1; j <= cy + 1; j++) {
    for (let i = cx - 1; i <= cx + 1; i++) {
      if (!inBounds(run.maze, i, j)) continue;
      const cell = run.maze.cells[cellIndex(run.maze, i, j)];
      if (cell.walls.n) segs.push([i, j, i + 1, j]);
      if (cell.walls.w) segs.push([i, j, i, j + 1]);
      if (i === run.maze.cols - 1 && cell.walls.e) segs.push([i + 1, j, i + 1, j + 1]);
      if (j === run.maze.rows - 1 && cell.walls.s) segs.push([i, j + 1, i + 1, j + 1]);
    }
  }
  for (const gate of run.gates) {
    if (gate.open) continue;
    if (Math.abs(gate.ax - cx) > 1 || Math.abs(gate.ay - cy) > 1) continue;
    if (gate.ax !== gate.bx) {
      const gx = Math.max(gate.ax, gate.bx);
      segs.push([gx, gate.ay, gx, gate.ay + 1]);
    } else {
      const gy = Math.max(gate.ay, gate.by);
      segs.push([gate.ax, gy, gate.ax + 1, gy]);
    }
  }
  return segs;
}

function collides(run, x, y) {
  const r = PLAYER_RADIUS;
  if (x < r || y < r || x > run.maze.cols - r || y > run.maze.rows - r) return true;
  for (const [ax, ay, bx, by] of wallSegmentsNear(run, x, y)) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((x - ax) * dx + (y - ay) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const nearX = ax + t * dx, nearY = ay + t * dy;
    if ((x - nearX) ** 2 + (y - nearY) ** 2 < r * r) return true;
  }
  return false;
}

function burst(run, x, y, color, count = 14, speed = 1.6) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    run.particles.push({
      x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 0.5,
      life: 0.55 + Math.random() * 0.5, maxLife: 1.0,
      size: 2 + Math.random() * 2.6, color,
    });
  }
}

function onEnterCell(run, x, y) {
  const event = enterCell(run, x, y);
  if (event === 'ember') { sfx.ember(); burst(run, x + 0.5, y + 0.5, 'rgba(255,170,70,A)'); }
  if (event === 'key') { sfx.key(); burst(run, x + 0.5, y + 0.5, 'rgba(255,215,0,A)', 20); }
  if (event === 'win') {
    sfx.win();
    burst(run, x + 0.5, y + 0.5, 'rgba(255,225,150,A)', 46, 2.6);
    game.winAt = performance.now() / 1000;
    game.screen = 'win';
    saveCampaign();
  }
}

function updatePlay(run, dt) {
  if (!run.finished) run.time += dt;

  // intent: keyboard wins over a click-route; any key press cancels it
  const { dx, dy } = moveVector();
  let vx = 0, vy = 0;
  if (dx || dy) {
    run.path = null;
    vx = dx; vy = dy;
    if (dx) run.facing = dx > 0 ? 1 : -1;
  } else if (run.path && run.path.length > 1) {
    const target = run.path[1];
    const tx = target.x + 0.5, ty = target.y + 0.5;
    const ddx = tx - run.px, ddy = ty - run.py;
    const dist = Math.hypot(ddx, ddy);
    if (dist < 0.09) run.path.shift();
    else {
      vx = ddx / dist; vy = ddy / dist;
      if (Math.abs(ddx) > 0.05) run.facing = ddx > 0 ? 1 : -1;
    }
    if (run.path.length <= 1) run.path = null;
  }

  run.sprinting = sprintHeld() && run.oil > 0.01 && (vx || vy);
  const speed = run.sprinting ? SPRINT_SPEED : PLAYER_SPEED;
  if (run.sprinting) run.oil = Math.max(0, run.oil - dt * 0.16);
  else run.oil = Math.min(1, run.oil + dt * 0.022);

  run.moving = Boolean(vx || vy);
  if (run.moving) {
    const stepX = vx * speed * dt;
    const stepY = vy * speed * dt;
    const beforeX = run.px, beforeY = run.py;
    if (!collides(run, run.px + stepX, run.py)) run.px += stepX;
    if (!collides(run, run.px, run.py + stepY)) run.py += stepY;
    const moved = Math.hypot(run.px - beforeX, run.py - beforeY);
    run.walkPhase += moved * 9;
    if (moved < speed * dt * 0.25 && performance.now() - game.lastStepAt > 260) {
      game.lastStepAt = performance.now();
      sfx.bump();
    }
    if (Math.floor(run.walkPhase / Math.PI) !== Math.floor((run.walkPhase - moved * 9) / Math.PI)) {
      sfx.step(run.sprinting);
    }
    const cx = Math.floor(run.px), cy = Math.floor(run.py);
    if (cx !== run.cellX || cy !== run.cellY) {
      run.cellX = cx; run.cellY = cy;
      onEnterCell(run, cx, cy);
    } else {
      revealAround(run);
    }
  }

  updateWisps(run, dt);
  updateParticles(run, dt);
}

// Gloom wisps drift toward the bearer along real corridors. A touch steals
// five seconds and banishes the wisp to its spawn — a wrong turn costs.
function updateWisps(run, dt) {
  for (const wisp of run.wisps) {
    wisp.repath -= dt;
    if (wisp.stun > 0) { wisp.stun -= dt; continue; }
    if (wisp.repath <= 0) {
      wisp.repath = 1.1;
      const blocked = lockedEdges(run);
      const route = findPath(run.maze, Math.floor(wisp.x), Math.floor(wisp.y),
        run.cellX, run.cellY, blocked);
      wisp.path = route && route.length > 1 ? route : null;
    }
    if (wisp.path && wisp.path.length > 1) {
      const target = wisp.path[1];
      const tx = target.x + 0.5, ty = target.y + 0.5;
      const dx = tx - wisp.x, dy = ty - wisp.y;
      const dist = Math.hypot(dx, dy);
      const speed = WISP_SPEED * run.difficulty.wispHaste;
      if (dist < 0.08) wisp.path.shift();
      else {
        wisp.x += (dx / dist) * speed * dt;
        wisp.y += (dy / dist) * speed * dt;
      }
    }
    const touch = Math.hypot(wisp.x - run.px, wisp.y - run.py);
    if (touch < 0.52 && !run.finished) {
      run.time += WISP_TIME_PENALTY;
      run.wispHits += 1;
      run.oil = Math.max(0, run.oil - 0.25);
      sfx.wisp();
      burst(run, run.px, run.py, 'rgba(150,225,255,A)', 22, 2);
      say(run, `A gloom wisp stole ${WISP_TIME_PENALTY} seconds!`);
      const spawn = run.wispSpawns[run.wisps.indexOf(wisp)];
      wisp.x = spawn.x + 0.5; wisp.y = spawn.y + 0.5;
      wisp.path = null;
      wisp.stun = 1.2;
    }
  }
}

function updateParticles(run, dt) {
  for (const p of run.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= dt * 1.1;
    p.vx *= 0.96;
  }
  run.particles = run.particles.filter((p) => p.life > 0);
}

// ---------- screens and buttons ----------
function handleButton(id) {
  ensureAudio(); startAmbient(); sfx.click();
  const run = game.run;
  if (id.startsWith('difficulty-')) {
    game.campaign.difficultyIndex = Number(id.slice('difficulty-'.length));
    saveCampaign();
  } else if (id.startsWith('level-')) {
    game.seedSalt += 1;
    beginDepth(Number(id.slice('level-'.length)));
  } else if (id === 'continue') {
    game.seedSalt += 1;
    beginDepth(Math.min(LEVELS.length - 1, game.campaign.unlocked - 1));
  } else if (id === 'pause' && game.screen === 'play') game.screen = 'pause';
  else if (id === 'resume') game.screen = 'play';
  else if (id === 'restart' && run) { game.seedSalt += 1; beginDepth(run.levelIndex); }
  else if (id === 'replay' && run) { game.seedSalt += 1; beginDepth(run.levelIndex); }
  else if (id === 'next' && run) { game.seedSalt += 1; beginDepth(Math.min(LEVELS.length - 1, run.levelIndex + 1)); }
  else if (id === 'menu') game.screen = 'menu';
  else if (id === 'close-help') game.screen = run && !run.finished ? 'play' : 'menu';
}

function handleKeys() {
  const run = game.run;
  if (wasPressed('m')) { ensureAudio(); say2(isMuted() ? 'Sound on' : 'Muted'); toggleMute(); }
  if (game.screen === 'play') {
    if (wasPressed('p') || wasPressed('escape')) game.screen = 'pause';
    else if (wasPressed('h')) game.screen = 'help';
    else if (wasPressed('r')) { game.seedSalt += 1; beginDepth(run.levelIndex); }
    else if (wasPressed('e')) {
      const event = tryOpenGate(run);
      if (event === 'gate') {
        sfx.gate();
        burst(run, run.px, run.py, 'rgba(255,215,0,A)', 24, 2);
        run.path = null;
      } else if (event === 'locked') sfx.locked();
    }
  } else if (game.screen === 'pause') {
    if (wasPressed('p') || wasPressed('escape') || wasPressed('enter')) game.screen = 'play';
    else if (wasPressed('r')) { game.seedSalt += 1; beginDepth(run.levelIndex); }
  } else if (game.screen === 'help') {
    if (wasPressed('h') || wasPressed('escape') || wasPressed('enter')) {
      game.screen = run && !run.finished ? 'play' : 'menu';
    }
  } else if (game.screen === 'win') {
    if (wasPressed('enter') || wasPressed(' ')) {
      game.seedSalt += 1;
      beginDepth(Math.min(LEVELS.length - 1, run.levelIndex + 1));
    } else if (wasPressed('r')) { game.seedSalt += 1; beginDepth(run.levelIndex); }
    else if (wasPressed('escape')) game.screen = 'menu';
  } else if (game.screen === 'menu') {
    if (wasPressed('enter') || wasPressed(' ')) {
      game.seedSalt += 1;
      beginDepth(Math.min(LEVELS.length - 1, game.campaign.unlocked - 1));
    } else if (wasPressed('h')) game.screen = 'help';
  }
}

function say2(text) {
  if (game.run && game.screen === 'play') say(game.run, text, 1.4);
}

function handleClick() {
  if (!mouse.clicked) return;
  ensureAudio(); startAmbient();
  for (const b of buttons) {
    if (mouse.clickX >= b.x && mouse.clickX <= b.x + b.w &&
        mouse.clickY >= b.y && mouse.clickY <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  // click a corridor: pathfind there (through a gate only with its key)
  if (game.screen === 'play' && game.run && !game.run.finished) {
    const run = game.run;
    const cell = screenToCell(run, mouse.clickX, mouse.clickY);
    if (inBounds(run.maze, cell.x, cell.y)) {
      const blocked = run.keysHeld > 0 ? null : lockedEdges(run);
      const route = findPath(run.maze, run.cellX, run.cellY, cell.x, cell.y, blocked);
      if (route && route.length > 1) {
        run.path = route;
        sfx.click();
      } else if (cell.x === run.cellX && cell.y === run.cellY) {
        run.path = null;
      } else {
        say(run, 'No open route there — a locked gate or wall bars the way.');
        sfx.locked();
      }
    }
  }
}

// Clicking through a gate with a key in hand opens it as you arrive.
function autoOpenOnPath(run) {
  if (!run.path || run.path.length < 2 || run.keysHeld <= 0) return;
  const next = run.path[1];
  const dirIndex = DIRS.findIndex((d) => run.cellX + d.dx === next.x && run.cellY + d.dy === next.y);
  if (dirIndex < 0) return;
  const edge = edgeKey(run.cellX, run.cellY, dirIndex);
  const gate = run.gates.find((g) => !g.open && g.edge === edge);
  if (gate) {
    const event = tryOpenGate(run);
    if (event === 'gate') sfx.gate();
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  handleKeys();
  handleClick();

  if (game.screen === 'play' && game.run && !game.frozen) {
    autoOpenOnPath(game.run);
    updatePlay(game.run, dt);
  } else if (game.run && (game.screen === 'win')) {
    updateParticles(game.run, dt);
  }

  if (game.screen === 'menu') {
    drawMenu(ctx, game.campaign, t, mouse);
  } else if (game.run) {
    drawPlay(ctx, game.run, t, mouse);
    if (game.screen === 'pause') drawPause(ctx, game.run, mouse);
    if (game.screen === 'help') drawHelp(ctx, mouse);
    if (game.screen === 'win') drawWin(ctx, game.run, game.frozen ? 2.2 : t - game.winAt, mouse);
  }
  endFrame();
}

// Staged screenshot scenes (?shot=cover|gates|win|menu&seed=N) set up a
// deterministic mid-run state; normal play never touches them.
const params = new URLSearchParams(location.search);
if (params.has('shot')) {
  stageShot(game, beginDepth, params.get('shot'), params.get('seed') || '7');
} else {
  beginDepth(0, 'lanternfall-menu-backdrop');
  game.screen = 'menu';
}

// A small handle for play-tests: state inspection without touching internals.
window.LANTERNFALL = { game, beginDepth, version: '1.0.0' };

requestAnimationFrame(frame);
