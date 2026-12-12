// Keyboard and mouse input.
//
// Held movement keys are tracked in a set the main loop polls each frame
// (WASD and arrows, Shift to sprint). Discrete actions — pause, restart,
// mute, confirm — fire on keydown. Mouse clicks and hover are reported in
// canvas CSS pixels; the main module decides what a click means (button,
// waypoint in the maze, or waypoint on the minimap).

const MOVE_KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function attachInput(canvas, hooks) {
  const held = new Set();
  let sprintHeld = false;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (MOVE_KEYS[event.code]) event.preventDefault();
      return;
    }
    const dir = MOVE_KEYS[event.code];
    if (dir) {
      held.add(dir);
      event.preventDefault();
      hooks.onFirstGesture();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      sprintHeld = true;
      return;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') hooks.onAction('pause');
    else if (event.code === 'KeyR') hooks.onAction('restart');
    else if (event.code === 'KeyM') hooks.onAction('mute');
    else if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      hooks.onAction('confirm');
    }
  });

  window.addEventListener('keyup', (event) => {
    const dir = MOVE_KEYS[event.code];
    if (dir) held.delete(dir);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') sprintHeld = false;
  });

  window.addEventListener('blur', () => {
    held.clear();
    sprintHeld = false;
  });

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  canvas.addEventListener('pointerdown', (event) => {
    hooks.onFirstGesture();
    const p = toCanvas(event);
    hooks.onClick(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toCanvas(event);
    hooks.onHover(p.x, p.y);
  });

  return {
    // Desired movement direction from held keys, or null when idle.
    intent() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      return x === 0 && y === 0 ? null : { x, y };
    },
    sprinting() {
      return sprintHeld;
    },
    clear() {
      held.clear();
      sprintHeld = false;
    },
  };
}
