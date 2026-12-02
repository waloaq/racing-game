// Keyboard and mouse input. Tracks held keys, click positions for the
// menus, and edge-triggered presses (Enter, P, M, R, Space).

export const keys = {};
export const clicks = []; // {x, y} in canvas CSS pixels, consumed by main.js
export const pressed = {}; // edge-triggered, cleared each frame by main.js

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
};

export function initInput(canvas, onFirstGesture) {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    const name = KEYMAP[e.code];
    if (name) {
      if (!keys[name]) pressed[name] = true;
      keys[name] = true;
    } else if (['Enter', 'KeyP', 'Escape', 'KeyM', 'KeyR'].includes(e.code)) {
      if (!e.repeat) pressed[e.code] = true;
    }
    if (onFirstGesture) onFirstGesture();
  });
  window.addEventListener('keyup', (e) => {
    const name = KEYMAP[e.code];
    if (name) keys[name] = false;
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    clicks.push({ x: e.clientX - r.left, y: e.clientY - r.top });
    if (onFirstGesture) onFirstGesture();
  });
}

// Driving control for one frame from the held keys.
export function readDrive() {
  return {
    throttle: !!(keys.up),
    brake: !!(keys.down),
    steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
    drift: !!keys.drift,
  };
}

export function consumePress(code) {
  if (pressed[code]) { pressed[code] = false; return true; }
  return false;
}

export function clearPresses() {
  for (const k of Object.keys(pressed)) pressed[k] = false;
}
