// Keyboard and mouse: WASD/arrows to walk, Shift to sprint, click a corridor
// to pathfind there, and the menu keys. Input only records intent; the game
// loop in main.js decides what intent means on each screen.

export const keys = new Set();
export const pressed = new Set();   // keys that went down this frame
export const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };

const GAME_KEYS = new Set([
  'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ',
]);

export function attachInput(canvas, toLogical) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (GAME_KEYS.has(k)) e.preventDefault();
    if (!e.repeat) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (e) => {
    const p = toLogical(e);
    mouse.x = p.x; mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toLogical(e);
    mouse.x = p.x; mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = p.x; mouse.clickY = p.y;
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
}

export function moveVector() {
  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
  return { dx, dy };
}

export function sprintHeld() {
  return keys.has('shift');
}

export function wasPressed(key) { return pressed.has(key); }

export function endFrame() {
  pressed.clear();
  mouse.clicked = false;
}
