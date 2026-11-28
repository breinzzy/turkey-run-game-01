// Gobble Rush — keyboard and mouse input, nothing else.
// One clear job: turn keys and clicks into one held/pressed state the game
// reads once a frame. Space/W/Up/click jumps (hold to glide), Shift dashes,
// S/E/H hides, A/D steers between lanes, F smokes, P pauses, M mutes,
// 1/2/3 picks a mode or a trick, R/Enter confirms.
export const ACTION_JUMP = 1;
export const ACTION_DASH = 2;
export const ACTION_HIDE = 4;
export const ACTION_PAUSE = 8;
export const ACTION_CONFIRM = 16;
export const ACTION_MUTE = 32;
export const ACTION_TRICK1 = 64;
export const ACTION_TRICK2 = 128;
export const ACTION_TRICK3 = 256;
export const ACTION_LEFT = 512;
export const ACTION_RIGHT = 1024;
export const ACTION_SMOKE = 2048;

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
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'shift'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    if (k === ' ' || k === 'arrowup' || k === 'w') { held.jump = true; queued |= ACTION_JUMP; }
    if (k === 'shift') { held.dash = true; queued |= ACTION_DASH; }
    if (k === 'h' || k === 'arrowdown' || k === 's' || k === 'e') { held.hide = true; queued |= ACTION_HIDE; }
    if (k === 'a' || k === 'arrowleft') queued |= ACTION_LEFT;
    if (k === 'd' || k === 'arrowright') queued |= ACTION_RIGHT;
    if (k === 'f') queued |= ACTION_SMOKE;
    if (k === 'p' || k === 'escape') queued |= ACTION_PAUSE;
    if (k === 'enter' || k === 'r') queued |= ACTION_CONFIRM;
    if (k === 'm') queued |= ACTION_MUTE;
    if (k === '1') queued |= ACTION_TRICK1;
    if (k === '2') queued |= ACTION_TRICK2;
    if (k === '3') queued |= ACTION_TRICK3;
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
