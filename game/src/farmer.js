// Gobble Rush — the farmer: Farmer Bram, the deadline with a pitchfork.
// One clear job: the chase. He runs behind the turkey at a gap measured in
// metres; the gap is the game's real timer. His modes are visible on screen —
// chase, search (he lost the trail at a haystack), spotted (alarm + sprint)
// and corner (the kitchen, where he closes in faster) — so the player can read
// what he will do next. He never touches the turkey's physics.
import { FARMER, TAUNTS } from './config.js';

export function makeFarmer() {
  return {
    gap: FARMER.startGap,
    startGap: FARMER.startGap, // the mode's cap: smoke, feathers and trips never open it past this
    mode: 'chase', // chase | search | sprint | corner
    modeT: 0,
    bob: 0,
    spotted: false,
    taunt: 0,
    tauntT: 4,
    shout: '', // the bubble the renderer draws, '' when none
    shoutT: 0,
  };
}

/**
 * Advance the farmer one step. `hidden` is whether the turkey is in a haystack,
 * `stage` the current stage index (2 is the kitchen, where he corners).
 * Returns 'spotted' the first step he closes inside 26 m.
 */
export function stepFarmer(f, dt, hidden, stage) {
  let out = null;
  if (f.modeT > 0) f.modeT -= dt;
  else if (f.mode !== 'chase') f.mode = 'chase';
  if (hidden) {
    f.gap = Math.min(f.startGap, f.gap + FARMER.hideGain * dt);
    f.mode = 'search';
    f.modeT = Math.max(f.modeT, FARMER.searchTime);
  } else if (f.mode === 'sprint') {
    f.gap -= FARMER.closeRate * 3 * dt;
  } else if (f.mode === 'search') {
    f.gap += FARMER.hideGain * 0.4 * dt;
  } else {
    f.gap -= FARMER.closeRate * dt;
    if (stage === 2) f.gap -= FARMER.cornerGain * dt; // the kitchen corners the bird
  }
  f.bob += dt * 11;
  if (f.gap < 26 && !f.spotted) {
    f.spotted = true;
    out = 'spotted';
  } else if (f.gap > 40) {
    f.spotted = false;
  }
  // A taunt every few seconds while he is close enough to be heard.
  f.tauntT -= dt;
  if (f.tauntT <= 0 && f.gap < 70) {
    f.taunt = (f.taunt + 1) % TAUNTS.length;
    f.shout = TAUNTS[f.taunt];
    f.shoutT = 2.2;
    f.tauntT = 5;
  }
  if (f.shoutT > 0) f.shoutT -= dt;
  else f.shout = '';
  return out;
}

/** A stumble hands the farmer a sprint: he surges after a hit turkey. */
export function farmerSurge(f) {
  f.gap -= FARMER.stumbleCost;
  f.mode = 'sprint';
  f.modeT = FARMER.sprintTime;
  f.spotted = true;
}

/** Where the farmer stands on screen, from the gap (metres -> px). */
export function farmerScreenX(turkeyX, gap) {
  return turkeyX - 110 - gap * 2.2;
}
