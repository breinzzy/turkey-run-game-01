// Gobble Rush — the turkey: Giblet, the bird that refuses to be dinner.
// One clear job: the turkey's body and motion — steer between three lanes,
// jump, double jump, glide, dash, hide, stumble and the squash-and-stretch
// that sells them. It knows nothing about the world except the ground line
// and the step size.
import { FIELD, LANE_PX, STEP, TURKEY } from './config.js';

export function makeTurkey() {
  return {
    x: TURKEY.x,
    y: FIELD.groundY - TURKEY.height,
    vy: 0,
    jumps: 0,
    onGround: true,
    dashT: 0,
    dashCd: 0,
    dashCdMult: 1, // SWIFT WINGS trick: 0.6 while it lasts (the whole run)
    hideT: 0,
    hideCd: 0,
    hidden: false,
    hiddenHay: null,
    invuln: 0,
    stumbleT: 0,
    runPhase: 0,
    squash: 0, // 1 just after landing (squashed), -1 at jump take-off (stretched)
    featherBurst: 0, // particles the renderer spends after a hit
    lane: 0, // -1 | 0 | 1 across the bridge
    z: 0, // lateral position in sim px: lane * LANE_PX, steered toward it
    gliding: false,
  };
}

/**
 * Advance the turkey one step. `action` is { jump, dash, hide, left, right,
 * glide } for this step; `haystacks` is the world's list, so hiding only
 * works inside a real stack in the same lane.
 * Returns 'jumped' | 'dashed' | 'hid' | null for the caller's sounds.
 */
export function stepTurkey(t, action, haystacks) {
  let out = null;
  if (action.left && t.lane > -1 && !t.hidden) t.lane -= 1;
  if (action.right && t.lane < 1 && !t.hidden) t.lane += 1;
  const targetZ = t.lane * LANE_PX;
  const dz = Math.max(-TURKEY.steerSpeed * STEP, Math.min(TURKEY.steerSpeed * STEP, targetZ - t.z));
  t.z += dz;
  if (action.jump && !t.hidden) {
    if (t.onGround) {
      t.vy = TURKEY.jumpVelocity;
      t.jumps = 1;
      t.onGround = false;
      t.squash = -1;
      out = 'jumped';
    } else if (t.jumps < 2) {
      t.vy = TURKEY.doubleJumpVelocity;
      t.jumps = 2;
      t.squash = -1;
      out = 'jumped';
    }
  }
  if (action.dash && t.dashCd <= 0 && !t.hidden) {
    t.dashT = TURKEY.dashTime;
    t.dashCd = TURKEY.dashCooldown * t.dashCdMult;
    out = 'dashed';
  }
  if (action.hide && t.hideCd <= 0 && t.onGround && !t.hidden) {
    const hay = haystacks.find(
      (h) => h.active && Math.abs((h.z || 0) - t.z) < 70
        && Math.abs(h.x + h.w / 2 - (t.x + TURKEY.width / 2)) < 90,
    );
    if (hay) {
      t.hidden = true;
      t.hiddenHay = hay;
      t.hideT = TURKEY.hideTime;
      t.hideCd = TURKEY.hideCooldown;
      out = 'hid';
    }
  }
  if (t.dashT > 0) t.dashT -= STEP;
  if (t.dashCd > 0) t.dashCd -= STEP;
  if (t.hideCd > 0) t.hideCd -= STEP;
  if (t.invuln > 0) t.invuln -= STEP;
  if (t.stumbleT > 0) t.stumbleT -= STEP;
  if (t.squash !== 0) t.squash *= 0.86;
  if (Math.abs(t.squash) < 0.03) t.squash = 0;
  if (t.hidden) {
    t.hideT -= STEP;
    if (t.hideT <= 0 || action.jump) {
      t.hidden = false;
      t.hiddenHay = null;
    }
  }
  // Holding jump while falling glides: a slow, flat fall that stretches a jump.
  t.gliding = !t.onGround && t.vy > 0 && Boolean(action.glide);
  t.vy += TURKEY.gravity * STEP * (t.gliding ? TURKEY.glideGravity : 1);
  if (t.gliding && t.vy > TURKEY.glideMaxFall) t.vy = TURKEY.glideMaxFall;
  t.y += t.vy * STEP;
  if (t.y >= FIELD.groundY - TURKEY.height) {
    if (!t.onGround && t.vy > 500) t.squash = 1; // hard landing squashes the bird
    t.y = FIELD.groundY - TURKEY.height;
    t.vy = 0;
    t.onGround = true;
    t.jumps = 0;
  } else {
    t.onGround = false;
  }
  return out;
}

/** A hit: lose the stumble window, go invulnerable, burst feathers. */
export function stumbleTurkey(t) {
  t.invuln = TURKEY.invulnerable;
  t.stumbleT = TURKEY.stumbleTime;
  t.featherBurst = 14;
}

/** The turkey's collision body: a little smaller than the drawing, for fairness. */
export function turkeyBody(t) {
  return { x: t.x + 8, y: t.y + 6, w: TURKEY.width - 16, h: TURKEY.height - 6, z: t.z, zd: 28 };
}
