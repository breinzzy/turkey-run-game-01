// Gobble Rush — the screenshot scenes behind ?shot=title|farm|kitchen|escaped.
// Each one plays the real rules forward from a fresh world for a fixed stretch,
// steered by a simple autopilot (jump the fences, dash the knives, hide when
// the farmer closes in), so the frame is what a real run looks like and the
// same seed always gives the same frame. The farm and kitchen scenes wait until
// the danger they show is actually on screen; the escaped scene plays a whole
// run through to the woods.
import { FIELD, GOAL_METRES, STAGES, STEP, TURKEY } from './config.js';
import { EVENT_OVER, KIND_KNIFE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const FARM_METRES = 240;
const KITCHEN_STAGE_AT = 1005;

/** The autopilot: one action for this step, from the world state alone. */
export function autopilot(state, knifeTip) {
  const turkey = state.turkey;
  if (turkey.hidden) return {};
  const nose = turkey.x + TURKEY.width;

  // Hide when the farmer is close and a haystack is right there.
  if (state.farmer.gap < 45 && turkey.onGround) {
    const hay = state.haystacks.find(
      (h) => h.active && h.x + h.w > nose - 20 && h.x < nose + 170,
    );
    if (hay) return { hide: true };
  }

  // The nearest thing ahead that can hurt — including one whose front edge has
  // already passed the turkey's nose (a second bale in a double row still
  // overlaps the turkey, so "behind the nose" is not "safe").
  let threat = null;
  let threatDist = Infinity;
  for (const item of state.obstacles) {
    if (!item.active) continue;
    const reach = item.kind === KIND_KNIFE ? item.x + 260 : item.x + (item.w || 0);
    if (reach < turkey.x + 8) continue; // fully behind the turkey
    const dist = item.x - nose;
    if (dist > 340) continue;
    if (!threat || item.x < threat.x) {
      threat = item;
      threatDist = dist;
    }
  }
  if (!threat) return {};

  if (threat.kind === KIND_KNIFE) {
    const tip = knifeTip(threat);
    const lowAndNear = tip.y > 480 && Math.abs(tip.x - (turkey.x + TURKEY.width / 2)) < 140;
    if (threatDist < 260 && lowAndNear && turkey.dashCd <= 0) return { dash: true };
    if (threatDist < 150 && Math.abs(tip.x - threat.x) > 200) return {}; // blade swung aside
    if (threatDist < 140 && turkey.onGround) return { jump: true };
    if (saveJump(state, threat, threatDist)) return { jump: true };
    return {};
  }

  // Jump so the obstacle sits under the arc's peak (about 125 px of travel in):
  // the arc is ~150 px high and ~250 px long, so centring the obstacle under the
  // peak clears both its edges. Pumpkins roll toward the turkey, so meet them
  // at the peak instead: 150 px out.
  const width = threat.w || 30;
  const jumpAt = threat.kind === 'pumpkin' ? 150 : Math.max(80, 125 - width / 2);
  if (threatDist < 25 && turkey.onGround && turkey.dashCd <= 0) return { dash: true };
  if (threatDist < jumpAt && turkey.onGround) return { jump: true };
  if (saveJump(state, threat, threatDist)) return { jump: true };
  return {};
}

/**
 * A second jump only as a save: the turkey is falling toward the obstacle with
 * its feet still below the obstacle's top, so it would land on it. Never spend
 * the double jump while still rising over an obstacle already being cleared.
 */
function saveJump(state, threat, threatDist) {
  const turkey = state.turkey;
  if (turkey.onGround || turkey.jumps >= 2 || turkey.vy <= 0) return false;
  if (threatDist > 110) return false;
  const top = threat.kind === KIND_KNIFE ? FIELD.groundY - 60 : threat.y;
  return turkey.y + TURKEY.height > top - 10;
}

function stepFor(world, seconds, capSeconds = 300) {
  const steps = Math.min(Math.floor(capSeconds / STEP), Math.floor(seconds / STEP));
  for (let i = 0; i < steps; i += 1) {
    if (world.step(STEP, autopilot(world.state, world.knifeTip), false) & EVENT_OVER) break;
  }
}

function onScreen(state, kinds, xMin, xMax) {
  return state.obstacles.some(
    (o) => o.active && kinds.includes(o.kind) && o.x >= xMin && o.x <= xMax,
  );
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. title: the attract run behind the title. farm: a
 * farmyard chase with the farmer right behind and the turkey mid-jump.
 * kitchen: the night kitchen with an oven and a swinging knife in frame.
 * escaped: the whole run, escaped.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    stepFor(world, 6);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'kitchen') {
    world.state.distance = KITCHEN_STAGE_AT;
    world.state.stage = 2;
    world.state.nextMilestone = 1100; // keep the milestone bonus from firing at once
    world.state.score = 2050; // consistent with a 1005 m run + two stage bonuses
    world.state.banner = { text: STAGES[2].name, sub: STAGES[2].sub, t: 2.4 };
    world.state.obstacles = [];
    world.state.pickups = [];
    world.state.haystacks = [];
    world.state.spawnIn = 900;
    world.state.farmer.gap = 30;
    // Stage the kitchen's own dangers in frame: a glowing oven, a swinging
    // carving knife and a corn arc over the oven — the same objects the spawn
    // patterns deal, placed where the run meets them.
    const groundY = FIELD.groundY;
    world.state.obstacles.push(
      { kind: 'oven', x: 820, y: groundY - 92, w: 88, h: 92, active: true },
      {
        kind: 'knife',
        x: 1080,
        pivotY: 60,
        length: 500,
        phase: 0.6,
        swingSpeed: 2.2,
        swingAmp: 0.5,
        active: true,
      },
    );
    for (let i = 0; i < 3; i += 1) {
      world.state.pickups.push({
        kind: 'corn',
        x: 900 + i * 55,
        y: groundY - 70,
        w: 30,
        h: 30,
        active: true,
        bob: i,
      });
    }
    // Run toward them for a beat so the turkey is mid-stride, not posed.
    for (let i = 0; i < 36; i += 1) {
      if (world.step(STEP, autopilot(world.state, world.knifeTip), false) & EVENT_OVER) break;
    }
    world.state.banner.t = 0;
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'escaped') {
    stepFor(world, 400, 400);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // farm (and anything else): a farmyard chase, farmer on the turkey's tail.
  // Wait for a jumpable obstacle close ahead and corn in the air, then catch
  // the turkey mid-jump over it.
  for (let elapsed = 0; elapsed < 60; elapsed += STEP) {
    if (world.step(STEP, autopilot(world.state, world.knifeTip), false) & EVENT_OVER) break;
    if (
      world.state.distance >= FARM_METRES &&
      onScreen(world.state, ['fence', 'bale', 'pumpkin'], 480, 700) &&
      world.state.pickups.some((p) => p.active && p.x >= 400 && p.x <= 1100)
    ) {
      break;
    }
  }
  if (world.state.turkey.onGround) {
    // Jump, then let the world scroll ~22 frames: the obstacle arrives under
    // the turkey right at the arc's peak, so the frame catches the jump.
    for (let i = 0; i < 22; i += 1) {
      world.step(STEP, i === 0 ? { jump: true } : {}, false);
    }
  }
  world.state.farmer.gap = 14;
  world.state.farmer.mode = 'sprint';
  world.state.farmer.modeT = 2;
  world.state.banner.t = 0;
  return { screen: SCREEN_PLAY, best: world.state.score };
}
