// input.js — keyboard state for two players sharing one keyboard, with edge detection.
// One file, one job: know which keys are held and which were just pressed this frame.

const heldKeys = new Set();
const pressedKeys = new Set();

export function installInput() {
  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressedKeys.add(event.code);
    heldKeys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    heldKeys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    heldKeys.clear();
    pressedKeys.clear();
  });
}

// Call once per frame, after the game has read the inputs, so a press is seen exactly once.
export function endFrameInput() {
  pressedKeys.clear();
}

export function keyHeld(code) {
  return heldKeys.has(code);
}

export function keyPressed(code) {
  return pressedKeys.has(code);
}

// Player 1 fights from the left on WASD + F/G/H. Player 2 fights from the right on
// arrows + comma / full stop / slash, so two hands never collide on one keyboard.
export const P1_BINDINGS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', special: 'KeyH',
};
export const P2_BINDINGS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'Comma', kick: 'Period', special: 'Slash',
};

// Read one player's intent for this frame: -1/0/+1 movement plus the buttons pressed.
export function readPlayerInput(bindings) {
  const move = (keyHeld(bindings.right) ? 1 : 0) - (keyHeld(bindings.left) ? 1 : 0);
  return {
    move,
    jump: keyPressed(bindings.jump),
    block: keyHeld(bindings.block),
    jab: keyPressed(bindings.jab),
    kick: keyPressed(bindings.kick),
    special: keyPressed(bindings.special),
  };
}
