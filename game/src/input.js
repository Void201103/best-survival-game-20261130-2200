// EMBERHOLLOW — keyboard and mouse.
// Tracks held keys, the mouse position in canvas pixels, and click
// edges. The game reads this every frame; nothing here touches game
// state, so the input layer stays trivially testable.

export function createInput(canvas) {
  const input = {
    keys: new Set(), // currently held KeyboardEvent.code values
    pressed: new Set(), // codes pressed since the last frame (edges)
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
    clicked: false, // a mouse press edge since the last frame
    // True while any of the codes is held.
    held(...codes) {
      return codes.some((c) => input.keys.has(c));
    },
    // True only on the frame the key went down.
    hit(...codes) {
      return codes.some((c) => input.pressed.has(c));
    },
    // Called by the main loop after each update: clears edge sets.
    endFrame() {
      input.pressed.clear();
      input.clicked = false;
    },
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouseDown = true;
    input.clicked = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}

// Movement vector from held keys, normalised to length 1 at most.
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.held('KeyA', 'ArrowLeft')) x -= 1;
  if (input.held('KeyD', 'ArrowRight')) x += 1;
  if (input.held('KeyW', 'ArrowUp')) y -= 1;
  if (input.held('KeyS', 'ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}
