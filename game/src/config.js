// LANTERNFALL — every tuning number, level, difficulty and colour in one place.
// Twelve depths of procedurally carved maze, three difficulties, four palettes
// that rotate as you descend, and the scoring rules that rate each run.

export const VIEW = { width: 1280, height: 800, panelX: 884, panelW: 396, topBar: 64 };
export const CELL = 46;               // world pixels per maze cell at zoom 1
export const PLAYER_SPEED = 4.6;      // cells per second, walking
export const SPRINT_SPEED = 7.4;      // cells per second, sprinting (burns oil)
export const PLAYER_RADIUS = 0.30;    // in cells
export const WISP_SPEED = 2.05;       // cells per second, slower than a walk
export const WISP_TIME_PENALTY = 5;   // seconds a gloom wisp steals on touch
export const EMBER_SCORE = 100;
export const KEY_SCORE = 150;
export const GATE_SCORE = 200;

// name, grid size, locked gates, gloom wisps, embers to gather, palette index
export const LEVELS = [
  { name: 'The Shallow Dark',   cols: 15, rows: 11, gates: 0, wisps: 0, embers: 6,  palette: 0 },
  { name: 'Ember Hollow',       cols: 17, rows: 13, gates: 1, wisps: 0, embers: 8,  palette: 0 },
  { name: 'The Moss Stair',     cols: 19, rows: 13, gates: 1, wisps: 1, embers: 9,  palette: 1 },
  { name: 'Lantern Row',        cols: 21, rows: 15, gates: 1, wisps: 1, embers: 10, palette: 0 },
  { name: 'Frostbitten Vault',  cols: 23, rows: 15, gates: 1, wisps: 1, embers: 11, palette: 2 },
  { name: 'The Violet Deep',    cols: 25, rows: 17, gates: 2, wisps: 2, embers: 12, palette: 3 },
  { name: 'Cinder Gallery',     cols: 27, rows: 17, gates: 2, wisps: 2, embers: 13, palette: 0 },
  { name: 'The Sunken Orchard', cols: 29, rows: 19, gates: 2, wisps: 2, embers: 14, palette: 1 },
  { name: 'Glasshouse Ruin',    cols: 31, rows: 19, gates: 2, wisps: 2, embers: 15, palette: 2 },
  { name: 'The Umbral Arcade',  cols: 33, rows: 21, gates: 2, wisps: 3, embers: 16, palette: 3 },
  { name: 'Heart of the Hill',  cols: 37, rows: 23, gates: 3, wisps: 3, embers: 18, palette: 0 },
  { name: 'Lanternfall',        cols: 41, rows: 27, gates: 3, wisps: 3, embers: 20, palette: 3 },
];

// lantern: sight radius in cells. braid: fraction of dead ends knocked into
// loops (more loops, kinder maze). wispHaste multiplies wisp speed.
export const DIFFICULTIES = [
  { id: 'wanderer',      name: 'Wanderer',      lantern: 5.2, braid: 0.48, wispHaste: 0.8,
    blurb: 'A wide lantern and a forgiving maze. Learn the dark gently.' },
  { id: 'pathfinder',    name: 'Pathfinder',    lantern: 4.1, braid: 0.30, wispHaste: 1.0,
    blurb: 'The intended descent: honest fog, honest dead ends.' },
  { id: 'lanternkeeper', name: 'Lanternkeeper', lantern: 3.1, braid: 0.12, wispHaste: 1.22,
    blurb: 'A candle-end of light and wisps that mean it. For the proud.' },
];

// floor/wall pairs per depth theme; the exit is always dawn-gold so the way
// out reads instantly against every palette.
export const PALETTES = [
  { name: 'Ember',  floorA: '#2a2118', floorB: '#241c14', wall: '#8a5a33', wallTop: '#c98d4e',
    wallDark: '#5d3c20', fog: '#0d0906', accent: '#ffb454' },
  { name: 'Moss',   floorA: '#1c261a', floorB: '#17200f', wall: '#4f7038', wallTop: '#7fae57',
    wallDark: '#33491f', fog: '#070d06', accent: '#b8e986' },
  { name: 'Frost',  floorA: '#1a2432', floorB: '#141d2a', wall: '#4a6d94', wallTop: '#84b3d9',
    wallDark: '#2e4a66', fog: '#060b12', accent: '#a8dcff' },
  { name: 'Violet', floorA: '#241a30', floorB: '#1c1426', wall: '#6d4a94', wallTop: '#a87fd0',
    wallDark: '#472e66', fog: '#0b0614', accent: '#d8a8ff' },
];

export const COLORS = {
  ink: '#f5ead6', dim: '#b8a888', faint: '#7d715c',
  panel: '#171310', panelEdge: '#3a2f22', card: '#211a13',
  gold: '#ffd166', dawn: '#ffe9a8', ember: '#ff9f43', key: '#ffd700',
  wisp: '#9be7ff', danger: '#ff6b5e', good: '#8fe388',
  mapFloor: '#4a3b28', mapWall: '#c98d4e', mapDark: '#120e0a',
};

export const CONTROLS = [
  ['W A S D / Arrows', 'walk the corridors'],
  ['Click a corridor', 'pathfind there (mouse)'],
  ['Shift', 'sprint — burns lantern oil'],
  ['E', 'open a gate when you hold its key'],
  ['P / Esc', 'pause'],
  ['R', 'restart this depth'],
  ['H', 'help panel'],
  ['M', 'mute'],
];

// Star rating: one star for escaping, one for beating par time, one for
// gathering at least 80% of the embers. Par derives from the true solution.
export function starRating(run) {
  let stars = 1;
  if (run.time <= run.parTime) stars += 1;
  if (run.embersTotal > 0 && run.embersGot >= Math.ceil(run.embersTotal * 0.8)) stars += 1;
  return stars;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function formatTimeTenths(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(1).padStart(4, '0')}`;
}
