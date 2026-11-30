// Keyboard + mouse state for FROSTHOLD. The game polls this object
// every frame; nothing else reads the DOM events directly.
export const keys = Object.create(null);
export const mouse = { x: 0, y: 0, down: false, clicked: false };

export function bindInput(canvas) {
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
        e.code,
      )
    ) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    mouse.down = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      mouse.down = true;
      mouse.clicked = true;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// True once for the frame the key went down; call after reading.
export function pressed(code) {
  if (keys[code]) {
    keys[code] = false;
    return true;
  }
  return false;
}

export function consumeClick() {
  const c = mouse.clicked;
  mouse.clicked = false;
  return c;
}
