// Keyboard + mouse input, read once a frame. Actions are a bitmask the world consumes.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOP = 4;
export const ACTION_INTERACT = 8;
export const ACTION_SEED_1 = 16;
export const ACTION_SEED_2 = 32;
export const ACTION_SEED_3 = 64;
export const ACTION_SEED_4 = 128;
export const ACTION_SHOP_5 = 256;
export const ACTION_SHOP_6 = 512;

/** Held keys, by KeyboardEvent.code. */
const keys = new Set();
/** Mouse position in canvas CSS pixels, and a queue of click points. */
let mouseX = 0;
let mouseY = 0;
const clicks = [];
let actions = 0;

function keyAction(code) {
  if (code === 'Space' || code === 'Enter') return ACTION_CONFIRM;
  if (code === 'KeyP' || code === 'Escape') return ACTION_PAUSE;
  if (code === 'KeyC') return ACTION_SHOP;
  if (code === 'KeyE') return ACTION_INTERACT;
  if (code === 'Digit1') return ACTION_SEED_1;
  if (code === 'Digit2') return ACTION_SEED_2;
  if (code === 'Digit3') return ACTION_SEED_3;
  if (code === 'Digit4') return ACTION_SEED_4;
  if (code === 'Digit5') return ACTION_SHOP_5;
  if (code === 'Digit6') return ACTION_SHOP_6;
  return 0;
}

export function createInput(canvas) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    actions |= keyAction(event.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  });
  return {
    /** -1, 0 or 1 on each axis, from WASD or the arrow keys. */
    direction() {
      const left = keys.has('KeyA') || keys.has('ArrowLeft') ? -1 : 0;
      const right = keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0;
      const up = keys.has('KeyW') || keys.has('ArrowUp') ? -1 : 0;
      const down = keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0;
      return { x: left + right, y: up + down };
    },
    /** The mouse position in canvas CSS pixels. */
    mouse() {
      return { x: mouseX, y: mouseY };
    },
    /** Click points since the last call, oldest first. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** Action bits set since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
