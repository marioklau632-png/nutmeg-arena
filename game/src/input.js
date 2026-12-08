// Keyboard + mouse input. WASD / arrows move, Space shoots or passes,
// Shift sprints, P pauses, M mutes, Enter / click confirms.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_SHOOT = 'shoot';
export const ACTION_SPRINT = 'sprint';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: ACTION_SHOOT,
  ShiftLeft: ACTION_SPRINT, ShiftRight: ACTION_SPRINT,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let anyKeyAt = 0;
  let lastKeyAt = 0;

  function onDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!held.has(action)) pressed.add(action);
    held.add(action);
    anyKeyAt = performance.now();
    lastKeyAt = anyKeyAt;
  }
  function onUp(e) {
    const action = KEYMAP[e.code];
    if (action) held.delete(action);
  }
  function onClick() {
    pressed.add(ACTION_CONFIRM);
    anyKeyAt = performance.now();
    lastKeyAt = anyKeyAt;
  }
  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  canvas.addEventListener('pointerdown', onClick);

  return {
    held,
    /** Consume one-shot presses since the last frame. */
    takePressed() {
      const out = new Set(pressed);
      pressed.clear();
      return out;
    },
    axis() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    idleSeconds() {
      return (performance.now() - lastKeyAt) / 1000;
    },
    destroy() {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      canvas.removeEventListener('pointerdown', onClick);
    },
  };
}
