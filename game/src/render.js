// The painter: lantern-lit corridors under fog, the map that fills as you
// go, the timed-and-counted HUD, and every screen — menu, pause, help and
// the dawn summary. All art is drawn procedurally on canvas; no images.

import { VIEW, CELL, COLORS, PALETTES, LEVELS, DIFFICULTIES, CONTROLS, formatTime, formatTimeTenths } from './config.js';
import { cellIndex, inBounds } from './maze.js';
import { isLit, exploredPercent, exitBearing, adjacentLockedGate } from './state.js';

export const buttons = [];
const VP = { x: 16, y: 80, w: 852, h: 704 };   // maze viewport

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 16, color = COLORS.ink, align = 'left', weight = 600, font = 'Georgia, serif' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function button(ctx, id, x, y, w, h, label, { primary = false, mouse = null, size = 17 } = {}) {
  const hover = mouse && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = primary ? (hover ? '#ffcf7d' : COLORS.gold) : (hover ? '#322619' : COLORS.card);
  ctx.fill();
  ctx.strokeStyle = primary ? '#a87b2a' : COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, {
    size, align: 'center', weight: 700,
    color: primary ? '#3a2708' : COLORS.ink,
  });
  buttons.push({ id, x, y, w, h });
}

export function drawBackdrop(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#1d150e');
  g.addColorStop(0.55, '#14100b');
  g.addColorStop(1, '#0c0906');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // drifting ember motes behind everything
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const seed = i * 137.5;
    const x = (seed * 7.3 + Math.sin(t * 0.24 + i) * 22) % VIEW.width;
    const y = (seed * 3.1 + t * (6 + (i % 5) * 2.2)) % VIEW.height;
    const a = 0.10 + 0.10 * Math.sin(t * 1.7 + i * 2.3);
    ctx.fillStyle = `rgba(255,170,80,${Math.max(0.02, a)})`;
    ctx.beginPath();
    ctx.arc(x < 0 ? x + VIEW.width : x, VIEW.height - y, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- top bar: the timed, counted run ----------
function drawTopBar(ctx, run) {
  ctx.fillStyle = 'rgba(23,19,16,0.92)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.topBar);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(0, VIEW.topBar - 2, VIEW.width, 2);
  drawLanternIcon(ctx, 34, 32, 1, 0);
  text(ctx, 'LANTERNFALL', 58, 24, { size: 21, weight: 800, color: COLORS.gold });
  text(ctx, `Depth ${run.levelIndex + 1}/12 · ${run.level.name} · ${run.difficulty.name}`,
    58, 47, { size: 13.5, color: COLORS.dim, weight: 500 });

  const chips = [
    ['TIME', formatTimeTenths(run.time), run.time > run.parTime ? COLORS.danger : COLORS.ink],
    ['MOVES', `${run.moves}`, run.moves > run.parMoves ? COLORS.danger : COLORS.ink],
    ['PAR', `${run.parMoves} · ${formatTime(run.parTime)}`, COLORS.dim],
    ['EMBERS', `${run.embersGot}/${run.embers.length}`, COLORS.ember],
    ['KEYS', `${run.keysHeld}`, COLORS.key],
    ['SCORE', `${run.score}`, COLORS.gold],
    ['MAP', `${exploredPercent(run)}%`, COLORS.good],
  ];
  let x = 470;
  for (const [label, value, color] of chips) {
    const w = label === 'PAR' ? 118 : label === 'SCORE' ? 104 : 92;
    rr(ctx, x, 10, w, 44, 9);
    ctx.fillStyle = COLORS.card;
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, label, x + w / 2, 23, { size: 10.5, color: COLORS.faint, align: 'center', weight: 700, font: 'Verdana, sans-serif' });
    text(ctx, value, x + w / 2, 42, { size: 18, color, align: 'center', weight: 800, font: 'Verdana, sans-serif' });
    x += w + 8;
  }
}

function drawLanternIcon(ctx, x, y, scale, swing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing);
  ctx.scale(scale, scale);
  const glow = ctx.createRadialGradient(0, 2, 2, 0, 2, 26);
  glow.addColorStop(0, 'rgba(255,190,90,0.85)');
  glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 2, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b1d0e';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, -11, 5, Math.PI, 0); ctx.stroke();
  rr(ctx, -7, -8, 14, 20, 3);
  ctx.fillStyle = '#ffca6a';
  ctx.fill();
  ctx.strokeStyle = '#6b4a1e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.ellipse(0, 2, 3.4, 5.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8f2e';
  ctx.beginPath(); ctx.ellipse(0, 4.5, 1.8, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------- the maze viewport ----------
export function cameraFor(run) {
  const mazeW = run.maze.cols * CELL, mazeH = run.maze.rows * CELL;
  let camX = run.px * CELL - VP.w / 2;
  let camY = run.py * CELL - VP.h / 2;
  camX = mazeW <= VP.w ? (mazeW - VP.w) / 2 : Math.max(0, Math.min(mazeW - VP.w, camX));
  camY = mazeH <= VP.h ? (mazeH - VP.h) / 2 : Math.max(0, Math.min(mazeH - VP.h, camY));
  return { camX, camY };
}

export function screenToCell(run, sx, sy) {
  const { camX, camY } = cameraFor(run);
  return {
    x: Math.floor((sx - VP.x + camX) / CELL),
    y: Math.floor((sy - VP.y + camY) / CELL),
  };
}

function drawMaze(ctx, run, t) {
  const pal = PALETTES[run.level.palette];
  const { camX, camY } = cameraFor(run);
  ctx.save();
  rr(ctx, VP.x, VP.y, VP.w, VP.h, 14);
  ctx.clip();
  ctx.fillStyle = pal.fog;
  ctx.fillRect(VP.x, VP.y, VP.w, VP.h);
  ctx.translate(VP.x - camX, VP.y - camY);

  const x0 = Math.max(0, Math.floor(camX / CELL) - 1);
  const x1 = Math.min(run.maze.cols - 1, Math.ceil((camX + VP.w) / CELL) + 1);
  const y0 = Math.max(0, Math.floor(camY / CELL) - 1);
  const y1 = Math.min(run.maze.rows - 1, Math.ceil((camY + VP.h) / CELL) + 1);

  // floors: lit in full colour, remembered in dim blue-grey, unknown is fog
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = cellIndex(run.maze, x, y);
      const px = x * CELL, py = y * CELL;
      if (!run.explored[idx]) {
        ctx.fillStyle = pal.fog;
        ctx.fillRect(px, py, CELL, CELL);
        // faint stone joints so the fog still reads as buried architecture
        ctx.fillStyle = 'rgba(255,240,210,0.028)';
        if ((x * 31 + y * 17) % 5 === 0) ctx.fillRect(px + 8, py + 8, 5, 5);
        continue;
      }
      const lit = isLit(run, x, y);
      ctx.fillStyle = (x + y) % 2 === 0 ? pal.floorA : pal.floorB;
      ctx.fillRect(px, py, CELL, CELL);
      if (!lit) {
        ctx.fillStyle = 'rgba(10,14,26,0.42)';
        ctx.fillRect(px, py, CELL, CELL);
      } else {
        // worn flagstone speckle, stable per cell
        ctx.fillStyle = 'rgba(255,235,200,0.05)';
        const s = (x * 73 + y * 149) % 23;
        ctx.fillRect(px + 6 + s, py + 8 + (s % 11), 4, 3);
        ctx.fillRect(px + 30 - s, py + 32 - (s % 7), 3, 3);
      }
    }
  }

  drawExitGate(ctx, run, t);
  for (const ember of run.embers) if (!ember.taken) drawEmber(ctx, run, ember, t);
  for (const key of run.keys) if (!key.taken) drawBrassKey(ctx, run, key, t);
  drawWalls(ctx, run, pal, x0, x1, y0, y1);
  for (const gate of run.gates) drawLockedGate(ctx, run, gate, t);
  if (run.path && run.path.length > 1) drawPathTrail(ctx, run);
  for (const wisp of run.wisps) drawWisp(ctx, run, wisp, t);
  drawBearer(ctx, run, t);
  drawParticles(ctx, run);
  ctx.restore();

  // lantern light: warm pool around the bearer, darkness at the edges
  const sx = VP.x + run.px * CELL - camX;
  const sy = VP.y + run.py * CELL - camY;
  const reach = run.difficulty.lantern * CELL * 1.25;
  ctx.save();
  rr(ctx, VP.x, VP.y, VP.w, VP.h, 14);
  ctx.clip();
  const dark = ctx.createRadialGradient(sx, sy, reach * 0.34, sx, sy, reach);
  dark.addColorStop(0, 'rgba(6,4,2,0)');
  dark.addColorStop(0.72, 'rgba(6,4,2,0.22)');
  dark.addColorStop(1, 'rgba(4,3,2,0.58)');
  ctx.fillStyle = dark;
  ctx.fillRect(VP.x, VP.y, VP.w, VP.h);
  const warm = ctx.createRadialGradient(sx, sy, 6, sx, sy, reach * 0.62);
  warm.addColorStop(0, 'rgba(255,186,92,0.20)');
  warm.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = warm;
  ctx.fillRect(VP.x, VP.y, VP.w, VP.h);
  ctx.restore();

  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  rr(ctx, VP.x, VP.y, VP.w, VP.h, 14);
  ctx.stroke();

  drawCompass(ctx, run, sx, sy);
  if (run.message && run.time < run.messageUntil && !run.finished) {
    const w = Math.min(760, 30 + run.message.length * 8.4);
    rr(ctx, VP.x + (VP.w - w) / 2, VP.y + VP.h - 58, w, 40, 10);
    ctx.fillStyle = 'rgba(16,12,8,0.88)';
    ctx.fill();
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    text(ctx, run.message, VP.x + VP.w / 2, VP.y + VP.h - 37,
      { size: 16.5, align: 'center', color: COLORS.dawn });
  }
  if (adjacentLockedGate(run) && !run.finished) {
    text(ctx, run.keysHeld > 0 ? 'Press E to unlock the gate' : 'Locked gate — a brass key opens it',
      VP.x + VP.w / 2, VP.y + 30, { size: 16, align: 'center', color: COLORS.key, weight: 700 });
  }
}

function drawWalls(ctx, run, pal, x0, x1, y0, y1) {
  const seg = (ax, ay, bx, by, lit) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = lit ? pal.wallDark : '#1d150e';
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(ax, ay + 3); ctx.lineTo(bx, by + 3); ctx.stroke();
    ctx.strokeStyle = lit ? pal.wall : pal.wallDark;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = lit ? pal.wallTop : pal.wall;
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(ax, ay - 2.6); ctx.lineTo(bx, by - 2.6); ctx.stroke();
  };
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!run.explored[cellIndex(run.maze, x, y)]) continue;
      const cell = run.maze.cells[cellIndex(run.maze, x, y)];
      const px = x * CELL, py = y * CELL;
      const lit = isLit(run, x, y);
      if (cell.walls.n) seg(px - 2, py, px + CELL + 2, py, lit);
      if (cell.walls.w) seg(px, py - 2, px, py + CELL + 2, lit);
      if (x === run.maze.cols - 1 && cell.walls.e) seg(px + CELL, py - 2, px + CELL, py + CELL + 2, lit);
      if (y === run.maze.rows - 1 && cell.walls.s) seg(px - 2, py + CELL, px + CELL + 2, py + CELL, lit);
    }
  }
}

function drawExitGate(ctx, run, t) {
  const { x, y } = run.exit;
  if (!run.explored[cellIndex(run.maze, x, y)]) return;
  const cx = (x + 0.5) * CELL, cy = (y + 0.5) * CELL;
  const pulse = 0.75 + 0.25 * Math.sin(t * 2.6);
  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, CELL * 1.7);
  halo.addColorStop(0, `rgba(255,225,150,${0.55 * pulse})`);
  halo.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, CELL * 1.7, 0, Math.PI * 2); ctx.fill();
  // dawn rays
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.25);
  ctx.fillStyle = 'rgba(255,220,140,0.16)';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(10, -3); ctx.lineTo(CELL * 1.05, 0); ctx.lineTo(10, 3);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // the arch itself: bright doorway between two stone posts
  const w = 30, h = 38;
  const door = ctx.createLinearGradient(cx, cy - h / 2, cx, cy + h / 2);
  door.addColorStop(0, '#fff7dd');
  door.addColorStop(0.6, '#ffd166');
  door.addColorStop(1, '#ff9f43');
  ctx.fillStyle = door;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy - h / 4);
  ctx.quadraticCurveTo(cx, cy - h / 2 - 8, cx + w / 2, cy - h / 4);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a5a1e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#5d3c20';
  ctx.fillRect(cx - w / 2 - 6, cy - h / 4, 6, h * 0.75);
  ctx.fillRect(cx + w / 2, cy - h / 4, 6, h * 0.75);
  text(ctx, 'EXIT', cx, cy - h / 2 - 13, {
    size: 13, align: 'center', weight: 800, color: COLORS.dawn, font: 'Verdana, sans-serif',
  });
}

function drawEmber(ctx, run, ember, t) {
  if (!run.explored[cellIndex(run.maze, ember.x, ember.y)]) return;
  const cx = (ember.x + 0.5) * CELL;
  const cy = (ember.y + 0.5) * CELL + Math.sin(t * 2.4 + ember.x * 1.3 + ember.y) * 3;
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, 20);
  halo.addColorStop(0, 'rgba(255,170,70,0.75)');
  halo.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb454';
  ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff0c8';
  ctx.beginPath(); ctx.arc(cx - 1.5, cy - 1.5, 2.6, 0, Math.PI * 2); ctx.fill();
}

function drawBrassKey(ctx, run, key, t) {
  if (!run.explored[cellIndex(run.maze, key.x, key.y)]) return;
  const cx = (key.x + 0.5) * CELL;
  const cy = (key.y + 0.5) * CELL + Math.sin(t * 2 + key.x) * 2.5;
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, 24);
  halo.addColorStop(0, 'rgba(255,215,0,0.5)');
  halo.addColorStop(1, 'rgba(255,215,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.6);
  ctx.strokeStyle = COLORS.key;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-8, 0, 6.5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(15, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(10, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(15, 9); ctx.stroke();
  ctx.restore();
}

function drawLockedGate(ctx, run, gate, t) {
  const seen = run.explored[cellIndex(run.maze, gate.ax, gate.ay)] ||
               run.explored[cellIndex(run.maze, gate.bx, gate.by)];
  if (!seen) return;
  const vertical = gate.ax !== gate.bx;   // gate across a vertical wall line
  const mx = ((gate.ax + gate.bx) / 2 + 0.5) * CELL;
  const my = ((gate.ay + gate.by) / 2 + 0.5) * CELL;
  ctx.save();
  ctx.translate(mx, my);
  if (!vertical) ctx.rotate(Math.PI / 2);
  if (gate.open) {
    ctx.fillStyle = 'rgba(120,90,50,0.55)';
    ctx.fillRect(-4, -CELL / 2, 8, 10);
    ctx.fillRect(-4, CELL / 2 - 10, 8, 10);
  } else {
    ctx.fillStyle = '#3a2a16';
    ctx.fillRect(-6, -CELL / 2, 12, CELL);
    ctx.strokeStyle = '#c9a24e';
    ctx.lineWidth = 3.4;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(0, i * 9 - 4); ctx.lineTo(0, i * 9 + 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, i * 9); ctx.lineTo(6, i * 9); ctx.stroke();
    }
    const pulse = 0.7 + 0.3 * Math.sin(t * 3);
    ctx.fillStyle = `rgba(255,215,0,${pulse})`;
    rr(ctx, -7, -8, 14, 16, 3);
    ctx.fill();
    ctx.fillStyle = '#4a3405';
    ctx.beginPath(); ctx.arc(0, -1, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-1.4, -1, 2.8, 6);
  }
  ctx.restore();
}

function drawPathTrail(ctx, run) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,209,102,0.75)';
  for (let i = 1; i < run.path.length; i++) {
    const c = run.path[i];
    ctx.beginPath();
    ctx.arc((c.x + 0.5) * CELL, (c.y + 0.5) * CELL, i === run.path.length - 1 ? 6 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWisp(ctx, run, wisp, t) {
  const cx = Math.floor(wisp.x), cy = Math.floor(wisp.y);
  if (!inBounds(run.maze, cx, cy) || !run.explored[cellIndex(run.maze, cx, cy)]) return;
  const px = wisp.x * CELL;
  const py = wisp.y * CELL + Math.sin(t * 3 + wisp.phase) * 3.4;
  const halo = ctx.createRadialGradient(px, py, 2, px, py, 30);
  halo.addColorStop(0, 'rgba(140,220,255,0.5)');
  halo.addColorStop(1, 'rgba(100,180,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(px, py, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190,235,255,0.92)';
  ctx.beginPath();
  ctx.moveTo(px, py - 15);
  ctx.quadraticCurveTo(px + 11, py - 4, px + 8, py + 9);
  ctx.quadraticCurveTo(px + 4, py + 4, px, py + 12);
  ctx.quadraticCurveTo(px - 4, py + 4, px - 8, py + 9);
  ctx.quadraticCurveTo(px - 11, py - 4, px, py - 15);
  ctx.fill();
  ctx.fillStyle = '#0d2a3d';
  ctx.beginPath(); ctx.arc(px - 3.6, py - 3, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(px + 3.6, py - 3, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(px, py + 3.4, 2.2, 3, 0, 0, Math.PI * 2); ctx.fill();
}

function drawBearer(ctx, run, t) {
  const px = run.px * CELL, py = run.py * CELL;
  const bob = run.moving ? Math.abs(Math.sin(run.walkPhase)) * 3 : Math.sin(t * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(px, py + 15, 13, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  // cloak
  const cloak = ctx.createLinearGradient(px, py - 20, px, py + 16);
  cloak.addColorStop(0, '#7a3b2e');
  cloak.addColorStop(1, '#4c2318');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(px, py - 21 - bob);
  ctx.quadraticCurveTo(px + 13, py - 8 - bob, px + 11, py + 15);
  ctx.quadraticCurveTo(px, py + 11, px - 11, py + 15);
  ctx.quadraticCurveTo(px - 13, py - 8 - bob, px, py - 21 - bob);
  ctx.fill();
  ctx.strokeStyle = '#2e150d';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // hood and face
  ctx.fillStyle = '#8f4634';
  ctx.beginPath(); ctx.arc(px, py - 14 - bob, 8.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(px + run.facing * 1.6, py - 13 - bob, 5.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#33241a';
  ctx.beginPath(); ctx.arc(px + run.facing * 3.4, py - 13.6 - bob, 1.15, 0, Math.PI * 2); ctx.fill();
  // scarf
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(px - 6, py - 7.5 - bob, 12, 3.4);
  // the lantern, swinging as he walks
  const swing = run.moving ? Math.sin(run.walkPhase) * 0.34 : Math.sin(t * 1.6) * 0.07;
  const lx = px + run.facing * 15;
  const ly = py + 2 - bob * 0.5;
  ctx.strokeStyle = '#3a2415';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(px + run.facing * 7, py - 4 - bob);
  ctx.lineTo(lx, ly - 12);
  ctx.stroke();
  drawLanternIcon(ctx, lx, ly, 0.92, swing);
}

function drawParticles(ctx, run) {
  for (const p of run.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color.replace('A', String(a.toFixed(3)));
    ctx.beginPath();
    ctx.arc(p.x * CELL, p.y * CELL, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Arrow at the viewport edge pointing toward the dawn gate, with the
// straight-line distance — the way out stays worth finding through fog.
function drawCompass(ctx, run, sx, sy) {
  if (run.finished) return;
  const { camX, camY } = cameraFor(run);
  const ex = VP.x + (run.exit.x + 0.5) * CELL - camX;
  const ey = VP.y + (run.exit.y + 0.5) * CELL - camY;
  const onScreen = ex > VP.x - 10 && ex < VP.x + VP.w + 10 && ey > VP.y - 10 && ey < VP.y + VP.h + 10;
  if (onScreen && run.exitSeen) return;
  const ang = exitBearing(run);
  const cx = VP.x + VP.w / 2, cy = VP.y + VP.h / 2;
  const rx = VP.w / 2 - 44, ry = VP.h / 2 - 44;
  const scale = Math.min(rx / Math.max(0.001, Math.abs(Math.cos(ang))), ry / Math.max(0.001, Math.abs(Math.sin(ang))));
  const ax = cx + Math.cos(ang) * scale;
  const ay = cy + Math.sin(ang) * scale;
  const cells = Math.round(Math.hypot(run.exit.x - run.cellX, run.exit.y - run.cellY));
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(20,14,8,0.85)';
  ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.moveTo(13, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, `dawn gate · ${cells}`, ax, ay + 33, {
    size: 12.5, align: 'center', color: COLORS.dawn, weight: 700, font: 'Verdana, sans-serif',
  });
  void sx; void sy;
}

// ---------- right panel: map, oil, legend, controls ----------
function drawPanel(ctx, run, t) {
  const x = VIEW.panelX, w = VIEW.panelW - 16;
  // minimap card
  rr(ctx, x, 80, w, 348, 14);
  ctx.fillStyle = 'rgba(23,19,16,0.94)';
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, 'MAP', x + 18, 104, { size: 16, weight: 800, color: COLORS.gold, font: 'Verdana, sans-serif' });
  text(ctx, 'fills as you explore', x + 66, 104, { size: 13.5, color: COLORS.dim, weight: 500 });
  text(ctx, `${exploredPercent(run)}% inked`, x + w - 18, 104,
    { size: 14, align: 'right', color: COLORS.good, weight: 700, font: 'Verdana, sans-serif' });
  drawMinimap(ctx, run, x + 16, 122, w - 32, 288, t);

  // lantern oil + depth facts
  const y2 = 442;
  rr(ctx, x, y2, w, 104, 14);
  ctx.fillStyle = 'rgba(23,19,16,0.94)';
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();
  text(ctx, 'LANTERN OIL', x + 18, y2 + 24, { size: 12, weight: 700, color: COLORS.faint, font: 'Verdana, sans-serif' });
  text(ctx, 'Shift sprints · embers refill', x + w - 18, y2 + 24,
    { size: 12, align: 'right', color: COLORS.dim, weight: 500 });
  rr(ctx, x + 18, y2 + 38, w - 36, 13, 6);
  ctx.fillStyle = '#2c2115';
  ctx.fill();
  const oilW = Math.max(0, (w - 40) * run.oil);
  if (oilW > 4) {
    rr(ctx, x + 20, y2 + 40, oilW, 9, 4);
    ctx.fillStyle = run.oil > 0.25 ? COLORS.ember : COLORS.danger;
    ctx.fill();
  }
  const best = run.campaign.bestTimes[run.levelIndex];
  text(ctx, `Gates ${run.gatesOpened}/${run.gates.length} opened · wisps met ${run.wispHits} (+5s each)`,
    x + 18, y2 + 72, { size: 14, color: COLORS.dim, weight: 500 });
  text(ctx, best ? `Best escape here: ${formatTimeTenths(best)}` : 'No escape from this depth yet — be the first.',
    x + 18, y2 + 92, { size: 14, color: COLORS.dim, weight: 500 });

  // legend
  const y3 = 560;
  rr(ctx, x, y3, w, 112, 14);
  ctx.fillStyle = 'rgba(23,19,16,0.94)';
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();
  const legend = [
    ['EXIT', COLORS.gold, 'the dawn gate — reach it'],
    ['KEY', COLORS.key, 'brass key opens a locked gate'],
    ['EMBER', COLORS.ember, '+100 pts, refills lantern oil'],
    ['WISP', COLORS.wisp, 'gloom wisp steals 5 seconds'],
  ];
  legend.forEach(([name, color, desc], i) => {
    const ly = y3 + 24 + i * 24;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + 28, ly, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, name, x + 44, ly, { size: 12.5, weight: 800, color, font: 'Verdana, sans-serif' });
    text(ctx, desc, x + 108, ly, { size: 13.5, color: COLORS.dim, weight: 500 });
  });

  text(ctx, 'WASD walk · click pathfinds · E opens gates',
    x + w / 2, 690, { size: 12.5, align: 'center', color: COLORS.faint, weight: 500, font: 'Verdana, sans-serif' });
  text(ctx, 'P pause · R restart · H help · M mute',
    x + w / 2, 707, { size: 12.5, align: 'center', color: COLORS.faint, weight: 500, font: 'Verdana, sans-serif' });
  button(ctx, 'pause', x, 716, 118, 44, 'Pause (P)', {});
  button(ctx, 'restart', x + 130, 716, 118, 44, 'Restart (R)', {});
  button(ctx, 'menu', x + 260, 716, 120, 44, 'Depths', {});
}

function drawMinimap(ctx, run, x, y, w, h, t) {
  const { cols, rows } = run.maze;
  const cell = Math.min(w / cols, h / rows);
  const mw = cell * cols, mh = cell * rows;
  const ox = x + (w - mw) / 2, oy = y + (h - mh) / 2;
  ctx.fillStyle = COLORS.mapDark;
  ctx.fillRect(ox - 4, oy - 4, mw + 8, mh + 8);
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      if (!run.explored[cellIndex(run.maze, cx, cy)]) continue;
      const lit = isLit(run, cx, cy);
      ctx.fillStyle = lit ? '#6b5232' : COLORS.mapFloor;
      ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
    }
  }
  ctx.strokeStyle = PALETTES[run.level.palette].wallTop;
  ctx.lineWidth = Math.max(1, cell * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      if (!run.explored[cellIndex(run.maze, cx, cy)]) continue;
      const c = run.maze.cells[cellIndex(run.maze, cx, cy)];
      const px = ox + cx * cell, py = oy + cy * cell;
      if (c.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (c.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (cx === cols - 1 && c.walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      if (cy === rows - 1 && c.walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    }
  }
  ctx.stroke();
  // markers the map has earned: exit, keys and embers once seen
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const e of run.embers)
    if (!e.taken && run.explored[cellIndex(run.maze, e.x, e.y)]) dot(e.x, e.y, COLORS.ember, Math.max(2, cell * 0.16));
  for (const k of run.keys)
    if (!k.taken && run.explored[cellIndex(run.maze, k.x, k.y)]) dot(k.x, k.y, COLORS.key, Math.max(2.6, cell * 0.22));
  if (run.exitSeen) {
    const ex = ox + (run.exit.x + 0.5) * cell, ey = oy + (run.exit.y + 0.5) * cell;
    const pulse = 1 + 0.25 * Math.sin(t * 3);
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath(); ctx.arc(ex, ey, Math.max(4, cell * 0.34) * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff7dd';
    ctx.beginPath(); ctx.arc(ex, ey, Math.max(2, cell * 0.17), 0, Math.PI * 2); ctx.fill();
  }
  for (const wisp of run.wisps) {
    const cx = Math.floor(wisp.x), cy = Math.floor(wisp.y);
    if (inBounds(run.maze, cx, cy) && run.explored[cellIndex(run.maze, cx, cy)])
      dot(cx, cy, COLORS.wisp, Math.max(2.4, cell * 0.2));
  }
  // the bearer, ringed and pulsing
  const bx = ox + run.px * cell, by = oy + run.py * cell;
  ctx.strokeStyle = '#fff3cf';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(bx, by, Math.max(4.5, cell * 0.4) + Math.sin(t * 4) * 1.2, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffdf8a';
  ctx.beginPath(); ctx.arc(bx, by, Math.max(3, cell * 0.26), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(ox - 4, oy - 4, mw + 8, mh + 8);
}

export function drawPlay(ctx, run, t, mouse) {
  buttons.length = 0;
  drawBackdrop(ctx, t);
  drawMaze(ctx, run, t);
  drawPanel(ctx, run, t);
  drawTopBar(ctx, run);
  void mouse;
}

// ---------- menu: difficulties and the twelve depths ----------
export function drawMenu(ctx, campaign, t, mouse) {
  buttons.length = 0;
  drawBackdrop(ctx, t);
  drawLanternIcon(ctx, 640, 86, 2.1, Math.sin(t * 1.4) * 0.08);
  text(ctx, 'LANTERNFALL', 640, 168, { size: 64, align: 'center', weight: 800, color: COLORS.gold });
  text(ctx, 'Twelve procedural depths · fog-of-war map that fills as you go · keys, locked gates, gloom wisps',
    640, 206, { size: 16.5, align: 'center', color: COLORS.dim, weight: 500 });
  text(ctx, 'Every run is timed and counted against par. Find the dawn gate before the dark finds you.',
    640, 230, { size: 16.5, align: 'center', color: COLORS.dim, weight: 500 });

  DIFFICULTIES.forEach((d, i) => {
    const x = 190 + i * 310, y = 262, w = 290, h = 104;
    const selected = campaign.difficultyIndex === i;
    const hover = mouse && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
    rr(ctx, x, y, w, h, 14);
    ctx.fillStyle = selected ? '#33270f' : (hover ? '#26201a' : 'rgba(23,19,16,0.94)');
    ctx.fill();
    ctx.strokeStyle = selected ? COLORS.gold : COLORS.panelEdge;
    ctx.lineWidth = selected ? 2.4 : 1.4;
    ctx.stroke();
    text(ctx, d.name, x + w / 2, y + 30, { size: 21, align: 'center', weight: 800, color: selected ? COLORS.gold : COLORS.ink });
    text(ctx, `lantern ${d.lantern.toFixed(1)} cells`, x + w / 2, y + 56,
      { size: 13, align: 'center', color: COLORS.faint, weight: 600, font: 'Verdana, sans-serif' });
    wrapText(ctx, d.blurb, x + w / 2, y + 80, w - 36, 14.5, COLORS.dim);
    buttons.push({ id: `difficulty-${i}`, x, y, w, h });
  });

  text(ctx, 'CHOOSE A DEPTH', 640, 402, { size: 14, align: 'center', weight: 800, color: COLORS.faint, font: 'Verdana, sans-serif' });
  LEVELS.forEach((level, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 150 + col * 252, y = 424 + row * 86, w = 236, h = 74;
    const locked = i >= campaign.unlocked;
    const hover = !locked && mouse && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
    rr(ctx, x, y, w, h, 12);
    ctx.fillStyle = locked ? 'rgba(18,15,12,0.9)' : (hover ? '#2c2113' : 'rgba(23,19,16,0.94)');
    ctx.fill();
    ctx.strokeStyle = locked ? '#2a231b' : COLORS.panelEdge;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const pal = PALETTES[level.palette];
    ctx.fillStyle = locked ? '#3a332a' : pal.accent;
    ctx.beginPath(); ctx.arc(x + 22, y + 24, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}. ${level.name}`, x + 40, y + 24,
      { size: 15.5, weight: 700, color: locked ? COLORS.faint : COLORS.ink });
    const stars = campaign.stars[i];
    const starStr = locked ? 'locked — clear the depth above'
      : `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}  ${level.cols}×${level.rows} · ${level.gates} gate${level.gates === 1 ? '' : 's'} · ${level.wisps} wisp${level.wisps === 1 ? '' : 's'}`;
    text(ctx, starStr, x + 40, y + 50, { size: 12.5, color: locked ? COLORS.faint : COLORS.dim, weight: 500, font: 'Verdana, sans-serif' });
    if (!locked) buttons.push({ id: `level-${i}`, x, y, w, h });
  });

  text(ctx, 'WASD / arrows walk · click a corridor to pathfind · Shift sprints (oil) · E opens gates · P pause · H help',
    640, 700, { size: 14.5, align: 'center', color: COLORS.faint, weight: 500, font: 'Verdana, sans-serif' });
  const totalStars = campaign.stars.reduce((a, b) => a + b, 0);
  text(ctx, `Campaign score ${campaign.totalScore} · ${totalStars}/36 stars · ${campaign.unlocked}/12 depths open`,
    640, 728, { size: 15, align: 'center', color: COLORS.dim, weight: 600 });
  button(ctx, 'continue', 520, 746, 240, 42,
    campaign.unlocked > 1 ? `Descend to depth ${Math.min(12, campaign.unlocked)}` : 'Begin the descent',
    { primary: true, mouse });
}

function wrapText(ctx, str, cx, y, maxW, size, color) {
  ctx.font = `500 ${size}px Georgia, serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  lines.slice(0, 2).forEach((l, i) =>
    text(ctx, l, cx, y + i * (size + 3), { size, align: 'center', color, weight: 500 }));
}

// ---------- overlays: pause, help, dawn summary ----------
function overlayCard(ctx, w, h) {
  ctx.fillStyle = 'rgba(6,4,2,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = '#1c1610';
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y };
}

export function drawPause(ctx, run, mouse) {
  const { x, y } = overlayCard(ctx, 460, 380);
  drawLanternIcon(ctx, x + 230, y + 62, 1.3, 0);
  text(ctx, 'PAUSED', x + 230, y + 122, { size: 34, align: 'center', weight: 800, color: COLORS.gold });
  text(ctx, `Depth ${run.levelIndex + 1} · ${run.level.name} — ${formatTimeTenths(run.time)} · ${run.moves} moves`,
    x + 230, y + 156, { size: 15, align: 'center', color: COLORS.dim, weight: 500 });
  button(ctx, 'resume', x + 110, y + 186, 240, 46, 'Resume (P)', { primary: true, mouse });
  button(ctx, 'restart', x + 110, y + 244, 240, 46, 'Restart depth (R)', { mouse });
  button(ctx, 'menu', x + 110, y + 302, 240, 46, 'All depths', { mouse });
}

export function drawHelp(ctx, mouse) {
  const { x, y } = overlayCard(ctx, 640, 520);
  text(ctx, 'HOW TO DESCEND', x + 320, y + 48, { size: 30, align: 'center', weight: 800, color: COLORS.gold });
  text(ctx, 'Carry the lantern through 12 procedural depths. The map inks in as you',
    x + 320, y + 84, { size: 15.5, align: 'center', color: COLORS.dim, weight: 500 });
  text(ctx, 'explore; the dawn gate is gold and always worth finding. Wrong turns',
    x + 320, y + 106, { size: 15.5, align: 'center', color: COLORS.dim, weight: 500 });
  text(ctx, 'cost time and moves against par — and gloom wisps steal 5 seconds a touch.',
    x + 320, y + 128, { size: 15.5, align: 'center', color: COLORS.dim, weight: 500 });
  CONTROLS.forEach(([key, desc], i) => {
    const ly = y + 172 + i * 34;
    rr(ctx, x + 70, ly - 14, 190, 28, 7);
    ctx.fillStyle = COLORS.card;
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.stroke();
    text(ctx, key, x + 165, ly, { size: 13.5, align: 'center', weight: 700, color: COLORS.dawn, font: 'Verdana, sans-serif' });
    text(ctx, desc, x + 284, ly, { size: 15.5, color: COLORS.ink, weight: 500 });
  });
  text(ctx, '★ escape · ★ beat par time · ★ gather 80% of the embers',
    x + 320, y + 452, { size: 15, align: 'center', color: COLORS.gold, weight: 600 });
  button(ctx, 'close-help', x + 220, y + 468, 200, 40, 'Back (H)', { primary: true, mouse });
}

export function drawWin(ctx, run, t, mouse) {
  const last = run.levelIndex >= LEVELS.length - 1;
  const { x, y } = overlayCard(ctx, 620, 560);
  drawLanternIcon(ctx, x + 310, y + 58, 1.5, Math.sin(t * 1.8) * 0.1);
  text(ctx, last ? 'LANTERNFALL CONQUERED' : 'DAWN FOUND', x + 310, y + 118,
    { size: 36, align: 'center', weight: 800, color: COLORS.gold });
  text(ctx, `Depth ${run.levelIndex + 1}/12 · ${run.level.name} · ${run.difficulty.name}`,
    x + 310, y + 148, { size: 15.5, align: 'center', color: COLORS.dim, weight: 500 });
  // stars, popping in one by one
  for (let i = 0; i < 3; i++) {
    const earned = i < run.stars;
    const pop = Math.min(1, Math.max(0, (t - i * 0.35) * 2.4));
    ctx.save();
    ctx.translate(x + 310 + (i - 1) * 76, y + 196);
    ctx.scale(0.4 + 0.6 * pop, 0.4 + 0.6 * pop);
    drawStar(ctx, 30, earned ? COLORS.gold : '#3d3428', earned ? '#a87b2a' : '#2a231b');
    ctx.restore();
  }
  const rows = [
    ['Escape time', formatTimeTenths(run.finishTime), `par ${formatTime(run.parTime)}`, run.finishTime <= run.parTime],
    ['Moves counted', `${run.moves}`, `par ${run.parMoves}`, run.moves <= run.parMoves],
    ['Embers gathered', `${run.embersGot}/${run.embers.length}`, '80% earns a star', run.embersGot >= Math.ceil(run.embers.length * 0.8)],
    ['Map inked', `${exploredPercent(run)}%`, `+${run.mapBonus} pts`, true],
    ['Gates opened', `${run.gatesOpened}/${run.gates.length}`, run.wispHits ? `wisps stole ${run.wispHits * 5}s` : 'untouched by wisps', run.wispHits === 0],
    ['Time bonus', `+${run.timeBonus}`, 'faster than par pays', run.timeBonus > 0],
  ];
  rows.forEach(([label, value, note, good], i) => {
    const ly = y + 248 + i * 34;
    if (i % 2 === 0) {
      rr(ctx, x + 56, ly - 15, 508, 30, 7);
      ctx.fillStyle = 'rgba(255,240,210,0.045)';
      ctx.fill();
    }
    text(ctx, label, x + 76, ly, { size: 16, color: COLORS.dim, weight: 500 });
    text(ctx, value, x + 356, ly, { size: 17, align: 'right', weight: 800, color: good ? COLORS.good : COLORS.ink, font: 'Verdana, sans-serif' });
    text(ctx, note, x + 376, ly, { size: 13.5, color: COLORS.faint, weight: 500 });
  });
  text(ctx, `DEPTH SCORE  ${run.score}`, x + 310, y + 468,
    { size: 22, align: 'center', weight: 800, color: COLORS.gold, font: 'Verdana, sans-serif' });
  if (!last) button(ctx, 'next', x + 56, y + 492, 240, 48, `Next: depth ${run.levelIndex + 2} →`, { primary: true, mouse });
  else button(ctx, 'menu', x + 56, y + 492, 240, 48, 'All depths', { primary: true, mouse });
  button(ctx, 'replay', x + 324, y + 492, 240, 48, 'Replay depth (R)', { mouse });
}

function drawStar(ctx, r, fill, stroke) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const ang = -Math.PI / 2 + i * Math.PI / 5;
    const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}
