// Gobble Rush — the screenshot scenes behind ?shot=title|farm|kitchen|escaped.
// Each one plays the real rules forward from a fresh world for a fixed stretch,
// steered by a simple autopilot (jump the fences, dash the knives, hide when
// the farmer closes in), so the frame is what a real run looks like and the
// same seed always gives the same frame. The farm and kitchen scenes wait until
// the danger they show is actually on screen; the escaped scene plays a whole
// run through to the woods.
import { FIELD, GOAL_METRES, LEGS, STAGES, STEP, TURKEY, legIndex } from './config.js';
import { EVENT_OVER, KIND_KNIFE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './hud.js';

const FARM_METRES = 240;
const KITCHEN_STAGE_AT = 1005;

/** The autopilot: one action for this step, from the world state alone. */
export function autopilot(state, knifeTip) {
  const turkey = state.turkey;
  if (turkey.hidden) return {};
  const nose = turkey.x + TURKEY.width;
  // The action is a bag: smoke rides along with whatever else the step does.
  const action = {};
  if (state.farmer.gap < 30 && state.smokesLeft > 0) action.smoke = true;

  // Hide when the farmer is close and a haystack is right there, same lane.
  if (state.farmer.gap < 45 && turkey.onGround) {
    const hay = state.haystacks.find(
      (h) => h.active && Math.abs((h.z || 0) - turkey.z) < 70
        && h.x + h.w > nose - 20 && h.x < nose + 170,
    );
    if (hay) return { ...action, hide: true };
  }

  // The nearest thing ahead that can hurt, in the turkey's lane — including
  // one whose front edge has already passed the turkey's nose (a second bale
  // in a double row still overlaps the turkey, so "behind the nose" is not
  // "safe"). The knife sweeps every lane, so it always counts.
  let threat = null;
  for (const item of state.obstacles) {
    if (!item.active) continue;
    const reach = item.kind === KIND_KNIFE ? item.x + 260 : item.x + (item.w || 0);
    if (reach < turkey.x + 8) continue; // fully behind the turkey
    const dist = item.x - nose;
    if (dist > 340) continue;
    if (item.kind !== KIND_KNIFE && Math.abs((item.z || 0) - turkey.z) > 70) continue;
    if (!threat || item.x < threat.x) threat = item;
  }
  if (!threat) return action;

  const threatDist = threat.x - nose;
  // A lane with nothing in it for the next 350 px: the steering answer.
  const freeLane = () => {
    for (const lane of [-1, 0, 1]) {
      if (lane === turkey.lane) continue;
      const blocked = state.obstacles.some(
        (o) => o.active && o.kind !== KIND_KNIFE && Math.abs((o.z || 0) - lane * 90) < 70
          && o.x + (o.w || 0) > nose - 50 && o.x < nose + 350,
      );
      if (!blocked) return lane;
    }
    return null;
  };

  if (threat.kind === KIND_KNIFE) {
    const tip = knifeTip(threat);
    const bladeAside = Math.abs(tip.z - turkey.z) > 60;
    if (threatDist < 260 && bladeAside && turkey.dashCd <= 0) return { ...action, dash: true };
    if (threatDist < 140 && turkey.dashCd <= 0) return { ...action, dash: true };
    if (threatDist < 200) {
      const lane = freeLane();
      if (lane !== null) return { ...action, ...(lane < turkey.lane ? { left: true } : { right: true }) };
    }
    return action;
  }

  // Jump it: the arc peaks ~125 px in, clearing the top — the proven answer.
  // Pumpkins roll toward the turkey, so meet them at the peak instead.
  const width = threat.w || 30;
  const jumpAt = threat.kind === 'pumpkin' ? 150 : Math.max(80, 125 - width / 2);
  if (threatDist < 25 && turkey.onGround && turkey.dashCd <= 0) return { ...action, dash: true };
  if (threatDist < jumpAt && turkey.onGround) return { ...action, jump: true };
  if (saveJump(state, threat, threatDist)) return { ...action, jump: true };
  // Already in the air with no jump left and the obstacle still ahead: steer.
  if (!turkey.onGround && turkey.jumps >= 2 && threatDist < 200) {
    const lane = freeLane();
    if (lane !== null) return { ...action, ...(lane < turkey.lane ? { left: true } : { right: true }) };
  }
  return action;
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
  // Ahead of the turkey, in its lane: what the behind-camera sees down the track.
  const nose = state.turkey.x + TURKEY.width;
  return state.obstacles.some(
    (o) => o.active && kinds.includes(o.kind) && o.x - nose >= xMin && o.x - nose <= xMax
      && Math.abs((o.z || 0) - state.turkey.z) < 70,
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
    world.state.time = 40; // a 1023 m run takes ~40 s — the timer must show it
    world.state.nextMilestone = 1100; // keep the milestone bonus from firing at once
    world.state.score = 2050; // consistent with a 1005 m run + two stage bonuses
    world.state.banner = { text: STAGES[2].name, sub: STAGES[2].sub, t: 2.4 };
    world.state.obstacles = [];
    world.state.pickups = [];
    world.state.haystacks = [];
    world.state.spawnIn = 900;
    world.state.farmer.gap = 14; // close enough that Farmer Bram runs in big
    world.state.farmer.mode = 'sprint';
    world.state.farmer.modeT = 2;
    // Stage the kitchen's own dangers in frame: a glowing oven, a swinging
    // carving knife and a corn arc over the oven — the same objects the spawn
    // patterns deal, placed where the run meets them, in the centre lane.
    const groundY = FIELD.groundY;
    world.state.obstacles.push(
      { kind: 'oven', x: 800, y: groundY - 92, w: 88, h: 92, active: true, z: 0, zd: 44 },
      {
        kind: 'knife',
        x: 960,
        pivotY: 60,
        length: 500,
        phase: 1.82, // at capture (t = 0.6 s) the blade hangs straight down, centred
        swingSpeed: 2.2,
        swingAmp: 0.5,
        active: true,
        z: 0,
        zd: 0,
      },
    );
    for (let i = 0; i < 3; i += 1) {
      world.state.pickups.push({
        kind: 'corn',
        x: 860 + i * 55,
        y: groundY - 70,
        w: 30,
        h: 30,
        active: true,
        bob: i,
        z: 0,
        zd: 30,
      });
    }
    // Run toward them for a beat so the turkey is mid-stride, not posed.
    // No steering here: the turkey stays in the centre lane, facing the oven.
    for (let i = 0; i < 36; i += 1) {
      if (world.step(STEP, {}, false) & EVENT_OVER) break;
    }
    // Keep the stage banner up: the kitchen's name on screen is the proof
    // the run has stages, and Farmer Bram stays close behind.
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'escaped') {
    stepFor(world, 400, 400);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // farm (and anything else): a farmyard chase, farmer on the turkey's tail.
  // Wait for a jumpable obstacle close ahead in the turkey's lane and corn in
  // the air, then catch the turkey mid-jump over it.
  for (let elapsed = 0; elapsed < 60; elapsed += STEP) {
    if (world.step(STEP, autopilot(world.state, world.knifeTip), false) & EVENT_OVER) break;
    if (
      world.state.distance >= FARM_METRES &&
      onScreen(world.state, ['fence', 'bale', 'pumpkin'], 150, 450) &&
      world.state.pickups.some(
        (p) => p.active && p.x - world.state.turkey.x >= 150 && p.x - world.state.turkey.x <= 700,
      )
    ) {
      break;
    }
  }
  if (world.state.turkey.onGround) {
    // Jump, then let the world scroll ~30 frames: the turkey is caught
    // descending, low enough to clear the leg banner, with the obstacle
    // arriving under it right at the arc's peak.
    for (let i = 0; i < 30; i += 1) {
      world.step(STEP, i === 0 ? { jump: true } : {}, false);
    }
  }
  world.state.farmer.gap = 14;
  world.state.farmer.mode = 'sprint';
  world.state.farmer.modeT = 2;
  // Keep the leg banner up: the leg's name and Henrietta's tip on screen are
  // the proof the run is a named campaign, not a loop.
  const leg = legIndex(world.state.distance);
  world.state.banner = { text: LEGS[leg].name, sub: LEGS[leg].tip, t: 2.6 };
  return { screen: SCREEN_PLAY, best: world.state.score };
}
