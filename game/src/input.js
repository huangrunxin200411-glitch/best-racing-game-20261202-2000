// Keyboard input: arrows or WASD to drive, Space or Enter to confirm, P to pause.
// Exposes the held keys as a steering/throttle pair and one-shot action bits.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  const down = (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
  };
  const up = (event) => keys.delete(event.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', () => { actions |= ACTION_CONFIRM; });

  const held = (...names) => names.some((n) => keys.has(n));
  return {
    /** { steer: -1 left, 0, 1 right; throttle: -1 brake/reverse, 0, 1 accelerate } */
    drive() {
      const steer = (held('arrowleft', 'a') ? -1 : 0) + (held('arrowright', 'd') ? 1 : 0);
      const throttle = (held('arrowup', 'w') ? 1 : 0) + (held('arrowdown', 's') ? -1 : 0);
      return { steer, throttle };
    },
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
  };
}
