// Veyl Reach — input.js — keyboard + mouse state, click-to-fly targeting.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: null, down: false },
    // callbacks assigned by main.js
    onKey: null,
    onClick: null,
    onPause: null,
    onScan: null,
    onSound: null,
    onRestart: null,
    onStart: null,
  };

  const keyMap = {
    KeyW: "thrust", ArrowUp: "thrust",
    KeyA: "left", ArrowLeft: "left",
    KeyD: "right", ArrowRight: "right",
    KeyS: "brake", ArrowDown: "brake",
    ShiftLeft: "boost", ShiftRight: "boost",
  };

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    const action = keyMap[e.code];
    if (action) {
      input.keys.add(action);
      e.preventDefault();
    }
    if (e.code === "KeyE" || e.code === "Space") {
      if (input.onScan) input.onScan();
      e.preventDefault();
    }
    if (e.code === "KeyP") { if (input.onPause) input.onPause(); }
    if (e.code === "KeyM") { if (input.onSound) input.onSound(); }
    if (e.code === "KeyR") { if (input.onRestart) input.onRestart(); }
    if (e.code === "Enter") { if (input.onStart) input.onStart(); }
    if (input.onKey) input.onKey(e.code);
  });
  window.addEventListener("keyup", (e) => {
    const action = keyMap[e.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener("blur", () => input.keys.clear());

  canvas.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener("mousedown", (e) => {
    input.mouse.down = true;
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  });
  window.addEventListener("mouseup", (e) => {
    input.mouse.down = false;
    if (e.target === canvas && input.onClick) {
      const r = canvas.getBoundingClientRect();
      input.onClick(e.clientX - r.left, e.clientY - r.top);
    }
  });

  return input;
}
