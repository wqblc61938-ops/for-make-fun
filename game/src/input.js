// input.js — keyboard state for both players plus one-shot "pressed" edges.
// P1 fights on WASD + F/G, P2 on the arrow keys + K/L, so two people can
// share one keyboard without stealing each other's keys.

const held = new Set();
const pressedEdges = new Set();

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (!e.repeat) pressedEdges.add(e.code);
  held.add(e.code);
});
window.addEventListener('keyup', (e) => held.delete(e.code));
window.addEventListener('blur', () => { held.clear(); });

const P1_KEYS = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', light: 'KeyF', heavy: 'KeyG' };
const P2_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: 'KeyK', heavy: 'KeyL' };

function readControls(keys) {
  return {
    left: held.has(keys.left),
    right: held.has(keys.right),
    jump: held.has(keys.jump),
    block: held.has(keys.block),
    lightPressed: pressedEdges.has(keys.light),
    heavyPressed: pressedEdges.has(keys.heavy),
    jumpPressed: pressedEdges.has(keys.jump),
  };
}

function wasPressed(code) { return pressedEdges.has(code); }
function endFrame() { pressedEdges.clear(); }
