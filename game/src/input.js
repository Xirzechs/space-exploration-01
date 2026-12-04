// VELA DRIFT — keyboard and mouse: WASD/arrows thrust, click a planet to fly
// there on autopilot, Space/Enter confirms, P or Escape pauses.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

/** Wire the canvas and return the live input state. */
export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let target = null;
  let pointer = { x: 0, y: 0 };

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
  }
  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    pointer = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    actions |= ACTION_CONFIRM;
  }
  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    pointer = {
      x: (event.clientX - rect.left) * (1280 / rect.width),
      y: (event.clientY - rect.top) * (720 / rect.height),
    };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);

  /** Thrust vector from the keys held, -1..1 per axis. */
  function direction() {
    let tx = 0;
    let ty = 0;
    if (keys.has('a') || keys.has('arrowleft')) tx -= 1;
    if (keys.has('d') || keys.has('arrowright')) tx += 1;
    if (keys.has('w') || keys.has('arrowup')) ty -= 1;
    if (keys.has('s') || keys.has('arrowdown')) ty += 1;
    return { tx, ty };
  }

  /** Actions since the last call (confirm/pause), cleared on read. */
  function takeActions() {
    const out = actions;
    actions = 0;
    return out;
  }

  /** The last pointer position in field coordinates, and the click target. */
  function takeTarget() {
    const out = target;
    target = null;
    return out;
  }

  /** Set the autopilot destination (a planet, station or point in space). */
  function setTarget(point) {
    target = point;
  }

  function clearTarget() {
    target = null;
  }

  return { direction, takeActions, takeTarget, setTarget, clearTarget, get pointer() { return pointer; } };
}
