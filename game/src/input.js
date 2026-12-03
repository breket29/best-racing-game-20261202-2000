// Keyboard and mouse input: one shared state object the game loop reads.

export const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
  boost: false,
};

const KEY_MAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
  Space: 'boost',
};

export function installKeyboard() {
  window.addEventListener('keydown', (e) => {
    const name = KEY_MAP[e.code];
    if (name) {
      keys[name] = true;
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    const name = KEY_MAP[e.code];
    if (name) keys[name] = false;
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
  });
}

// Mouse position in canvas CSS pixels, plus the latest click (consumed by the
// game loop each frame).
export const mouse = { x: -1, y: -1, clicked: false, clickX: 0, clickY: 0 };

export function installMouse(canvas) {
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.clickX = e.clientX - r.left;
    mouse.clickY = e.clientY - r.top;
    mouse.clicked = true;
  });
}
