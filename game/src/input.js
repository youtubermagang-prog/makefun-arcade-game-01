// NEBULA HARVEST — input. Keyboard (WASD/arrows + Space) and mouse (steer + click to
// shoot) both drive the same ship. Actions are edge-triggered and consumed on read.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const MOUSE_ACTIVE_MS = 2500;

export function createInput(canvas, onGesture) {
  const keys = new Set();
  let actions = 0;
  let mouse = null; // {x, y, at} in canvas coordinates
  let mouseDown = false;
  let gestured = false;

  function gesture() {
    if (!gestured) {
      gestured = true;
      if (onGesture) onGesture();
    }
  }

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    gesture();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    gesture();
    mouse = { ...toCanvas(event), at: performance.now() };
  });
  canvas.addEventListener('pointerdown', (event) => {
    gesture();
    mouse = { ...toCanvas(event), at: performance.now() };
    mouseDown = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function direction() {
    let ax = 0;
    let ay = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) ax -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) ax += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) ay -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) ay += 1;
    if (ax !== 0 && ay !== 0) {
      ax *= Math.SQRT1_2;
      ay *= Math.SQRT1_2;
    }
    return { ax, ay };
  }

  function mouseTarget() {
    if (!mouse) return null;
    if (performance.now() - mouse.at > MOUSE_ACTIVE_MS) return null;
    return { x: mouse.x, y: mouse.y };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function shooting() {
    return keys.has('Space') || mouseDown;
  }

  return { direction, mouseTarget, takeActions, shooting };
}
