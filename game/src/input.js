// input.js — keyboard turns. One keypress is one turn; blocked moves and
// empty uses cost no turn. Returns actions the engine understands.
export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;
export const ACTION_NEW_SEED = 4;

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
};

/**
 * Attach the key handler. `onAction(action)` receives engine actions;
 * `onMeta(flag)` receives confirm / restart / new-seed. Returns a detach fn.
 */
export function createInput(onAction, onMeta) {
  function handler(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      onMeta(ACTION_CONFIRM);
      return;
    }
    if (key === 'r' || key === 'R') {
      onMeta(ACTION_RESTART);
      return;
    }
    if (key === 'n' || key === 'N') {
      onMeta(ACTION_NEW_SEED);
      return;
    }
    if (MOVES[key]) {
      event.preventDefault();
      const [dx, dy] = MOVES[key];
      onAction({ type: 'move', dx, dy });
      return;
    }
    if (key === '.' || key === ',') {
      onAction({ type: 'wait' });
      return;
    }
    if (['1', '2', '3', '4', '5', 'f', 'F', 'x', 'X', 'g', 'G'].includes(key)) {
      onAction({ type: 'use', key: key.toLowerCase() });
    }
  }
  document.addEventListener('keydown', handler);
  return () => document.removeEventListener('keydown', handler);
}
