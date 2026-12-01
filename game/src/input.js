// Emberfall — Survive the Ashen Vale
// input.js — keyboard and mouse, kept in one small place so the game
// loop never touches the DOM directly.

export function createInput(canvas) {
  const keys = {
    left: false,
    right: false,
    up: false,
    down: false,
    sprint: false,
  };
  const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
  const pressed = new Set();

  const KEYMAP = {
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
    ShiftLeft: "sprint",
    ShiftRight: "sprint",
  };

  function onKeyDown(e) {
    if (e.code === "Space") {
      if (!e.repeat) pressed.add("Space");
      e.preventDefault();
      return;
    }
    const name = KEYMAP[e.code];
    if (name) {
      keys[name] = true;
      e.preventDefault();
      return;
    }
    if (!e.repeat) pressed.add(e.code);
  }

  function onKeyUp(e) {
    const name = KEYMAP[e.code];
    if (name) keys[name] = false;
  }

  function toLocal(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onMouseMove(e) {
    const p = toLocal(e);
    mouse.x = p.x;
    mouse.y = p.y;
  }

  function onMouseDown(e) {
    const p = toLocal(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
  }

  function onMouseUp() {
    mouse.down = false;
  }

  function onBlur() {
    keys.left = keys.right = keys.up = keys.down = keys.sprint = false;
    mouse.down = false;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);

  return {
    keys,
    mouse,
    // One-shot keys pressed since the last frame: Space, KeyE, Digit1...
    wasPressed(code) {
      return pressed.has(code);
    },
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
    destroy() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
    },
  };
}
