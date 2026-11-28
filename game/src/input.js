// Gobble Rush — keyboard and mouse input, nothing else.
// One clear job: turn keys and clicks into one held/pressed state the game
// reads once a frame. Space/W/Up/click jumps, Shift dashes, H hides, P pauses,
// M mutes, R/Enter confirms.
export const ACTION_JUMP = 1;
export const ACTION_DASH = 2;
export const ACTION_HIDE = 4;
export const ACTION_PAUSE = 8;
export const ACTION_CONFIRM = 16;
export const ACTION_MUTE = 32;

export function createInput(canvas) {
  const held = { jump: false, dash: false, hide: false };
  let queued = 0;
  let mouseX = 0;
  let mouseY = 0;

  function point(e) {
    const r = canvas.getBoundingClientRect();
    mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  }

  function keyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', ' ', 'shift'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    if (k === ' ' || k === 'arrowup' || k === 'w') { held.jump = true; queued |= ACTION_JUMP; }
    if (k === 'shift') { held.dash = true; queued |= ACTION_DASH; }
    if (k === 'h' || k === 'arrowdown' || k === 's') { held.hide = true; queued |= ACTION_HIDE; }
    if (k === 'p' || k === 'escape') queued |= ACTION_PAUSE;
    if (k === 'enter' || k === 'r') queued |= ACTION_CONFIRM;
    if (k === 'm') queued |= ACTION_MUTE;
  }

  function keyUp(e) {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'arrowup' || k === 'w') held.jump = false;
    if (k === 'shift') held.dash = false;
    if (k === 'h' || k === 'arrowdown' || k === 's') held.hide = false;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('pointerdown', (e) => {
    point(e);
    queued |= ACTION_JUMP | ACTION_CONFIRM;
  });

  return {
    takeActions() {
      const out = queued;
      queued = 0;
      return out;
    },
    heldJump: () => held.jump,
    mouse: () => ({ x: mouseX, y: mouseY }),
  };
}
