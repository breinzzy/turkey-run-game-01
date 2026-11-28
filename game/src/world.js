// Gobble Rush — the simulation: a turkey auto-runs right through the farmyard,
// the barn and the kitchen while the farmer chases from behind. Jump, double
// jump, dash and hide in haystacks; dodge fences, bales, pumpkins, crates,
// ovens, pots and swinging carving knives; collect corn, pie and golden
// feathers. The farmer's gap is the real timer: stumbles close it, hiding and
// feathers open it, 0 means caught. Reach 1500 m and the turkey is in the
// woods: escaped.
//
// Everything is plain data on `state`; the renderer only reads it, so the same
// world can be stepped headlessly for the screenshot scenes.
import {
  FARMER,
  FEATS,
  FIELD,
  GOAL_METRES,
  LANE_PX,
  LEGS,
  LIVES,
  LIVES_MAX,
  MODES,
  RUN,
  SCORE,
  SMOKES_MAX,
  STAGE_LENGTH,
  STAGES,
  STEP,
  TURKEY,
  legIndex,
} from './config.js';
import { makeTurkey, stepTurkey, stumbleTurkey, turkeyBody } from './turkey.js';
import { farmerScreenX, farmerSurge, makeFarmer, stepFarmer } from './farmer.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_ESCAPED = 4;
export const EVENT_STAGE = 8;
export const EVENT_SPOTTED = 16;
export const EVENT_PICKUP = 32;
export const EVENT_FEATHER = 64;
export const EVENT_TRICK = 128;

export const KIND_FENCE = 'fence';
export const KIND_BALE = 'bale';
export const KIND_PUMPKIN = 'pumpkin';
export const KIND_CRATE = 'crate';
export const KIND_OVEN = 'oven';
export const KIND_POT = 'pot';
export const KIND_KNIFE = 'knife';
export const KIND_HAYSTACK = 'haystack';
export const KIND_CORN = 'corn';
export const KIND_PIE = 'pie';
export const KIND_FEATHER = 'feather';

/** Obstacle sizes (w x h in px) and the height a jump must clear. */
const OBSTACLE = {
  [KIND_FENCE]: { w: 26, h: 74 },
  [KIND_BALE]: { w: 74, h: 58 },
  [KIND_PUMPKIN]: { w: 48, h: 42 },
  [KIND_CRATE]: { w: 66, h: 66 },
  [KIND_OVEN]: { w: 88, h: 92 },
  [KIND_POT]: { w: 62, h: 46 },
};

/** Spawn patterns per stage: [kind, dx] groups the world deals out. */
const PATTERNS = [
  [[KIND_FENCE, 0]],
  [[KIND_FENCE, 0], [KIND_CORN, 60], [KIND_CORN, 110], [KIND_CORN, 160]],
  [[KIND_BALE, 0]],
  [[KIND_BALE, 0], [KIND_BALE, 96]],
  [[KIND_PUMPKIN, 0]],
  [[KIND_PUMPKIN, 0], [KIND_FENCE, 220]],
  [[KIND_HAYSTACK, 0], [KIND_CORN, 40], [KIND_CORN, 90]],
  [[KIND_CORN, 0], [KIND_CORN, 55], [KIND_CORN, 110], [KIND_CORN, 165], [KIND_CORN, 220]],
  [[KIND_FEATHER, 0]],
  [[KIND_FENCE, 0], [KIND_PIE, 120]],
  [[KIND_CRATE, 0]],
  [[KIND_CRATE, 0], [KIND_CRATE, 90]],
  [[KIND_KNIFE, 0]],
  [[KIND_OVEN, 0]],
  [[KIND_OVEN, 0], [KIND_CORN, 140]],
  [[KIND_POT, 0], [KIND_POT, 110]],
  [[KIND_KNIFE, 0], [KIND_FENCE, 260]],
  [[KIND_BALE, 0], [KIND_KNIFE, 240]],
];

/** Which patterns each stage may deal (indexes into PATTERNS). */
const STAGE_PATTERNS = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  [0, 1, 2, 4, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17],
];

export function createWorld(random) {
  const state = {
    time: 0,
    distance: 0,
    score: 0,
    lives: LIVES,
    stage: 0,
    speed: RUN.baseSpeed,
    mode: 'feast',
    speedMult: 1,
    startGap: FARMER.startGap,
    smokesLeft: SMOKES_MAX,
    knivesDodged: 0,
    bestCombo: 0,
    turkey: makeTurkey(),
    farmer: makeFarmer(),
    obstacles: [],
    pickups: [],
    haystacks: [],
    particles: [],
    popups: [],
    banner: { text: STAGES[0].name, sub: STAGES[0].sub, t: 2.4 },
    over: null,
    spawnIn: 500,
    nextMilestone: 100,
    dustT: 0,
    cornCombo: 0,
    // Campaign, tricks, feats and the debrief recorder.
    legPrev: 0,
    legSplits: [0], // leg 1 starts at t=0
    feats: [],
    cornTotal: 0,
    nearMissTotal: 0,
    featherTotal: 0,
    hits: 0,
    magnetT: 0,
    topSpeed: 0,
    tricks: [],
    trickPending: false,
    trickStage: -1,
  };

  function award(id) {
    if (state.feats.includes(id)) return;
    state.feats.push(id);
    const feat = FEATS.find((f) => f.id === id);
    if (feat) popup(state.turkey.x + 20, state.turkey.y - 56, `FEAT: ${feat.name}!`, '#ffd27a');
  }

  /** Apply a picked trick (pie / magnet / wings) and close the gate. */
  function applyTrick(id) {
    if (!state.trickPending) return;
    state.trickPending = false;
    state.tricks.push(id);
    if (id === 'pie') state.lives = Math.min(LIVES_MAX, state.lives + 1);
    else if (id === 'magnet') state.magnetT = 60;
    else if (id === 'wings') state.turkey.dashCdMult = 0.6;
  }

  /** Apply a title mode (harvest / feast / roast) before a run starts. */
  function applyMode(id) {
    const mode = MODES.find((m) => m.id === id) || MODES[1];
    state.mode = mode.id;
    state.speedMult = mode.speedMult;
    state.startGap = mode.startGap;
    state.lives = mode.lives;
    state.farmer.gap = mode.startGap;
    state.farmer.startGap = mode.startGap;
    state.smokesLeft = SMOKES_MAX;
  }

  function reset(modeId) {
    state.time = 0;
    state.distance = 0;
    state.score = 0;
    state.stage = 0;
    state.speed = RUN.baseSpeed;
    state.turkey = makeTurkey();
    state.farmer = makeFarmer();
    if (modeId) applyMode(modeId);
    else {
      state.mode = 'feast';
      state.speedMult = 1;
      state.startGap = FARMER.startGap;
      state.lives = LIVES;
      state.smokesLeft = SMOKES_MAX;
    }
    state.knivesDodged = 0;
    state.bestCombo = 0;
    state.obstacles = [];
    state.pickups = [];
    state.haystacks = [];
    state.particles = [];
    state.popups = [];
    state.banner = { text: STAGES[0].name, sub: STAGES[0].sub, t: 2.4 };
    state.over = null;
    state.spawnIn = 500;
    state.nextMilestone = 100;
    state.dustT = 0;
    state.cornCombo = 0;
    state.legPrev = 0;
    state.legSplits = [0];
    state.feats = [];
    state.cornTotal = 0;
    state.nearMissTotal = 0;
    state.featherTotal = 0;
    state.hits = 0;
    state.magnetT = 0;
    state.topSpeed = 0;
    state.tricks = [];
    state.trickPending = false;
    state.trickStage = -1;
  }

  function popup(x, y, text, color) {
    state.popups.push({ x, y, text, color: color || '#fff3d6', life: 1.1, max: 1.1 });
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.4, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: random.range(0.4, 0.8), max: 0.8, size: random.range(3, 7), color,
      });
    }
  }

  function spawnPattern() {
    const table = STAGE_PATTERNS[state.stage];
    const pattern = PATTERNS[random.pick(table)];
    const baseX = FIELD.width + 120;
    // One lane for the pattern; a second obstacle in the same pattern takes
    // the next lane over, so the run asks for steering, not just jumping.
    const baseLane = random.pick([-1, 0, 1]);
    const otherLane = baseLane === 0 ? 1 : 0;
    const isObstacle = (kind) => [KIND_FENCE, KIND_BALE, KIND_PUMPKIN, KIND_CRATE, KIND_OVEN, KIND_POT, KIND_KNIFE].includes(kind);
    for (let i = 0; i < pattern.length; i += 1) {
      const [kind, dx] = pattern[i];
      const lane = i > 0 && isObstacle(kind) && isObstacle(pattern[i - 1][0]) ? otherLane : baseLane;
      const z = lane * LANE_PX;
      const x = baseX + dx;
      if (kind === KIND_CORN || kind === KIND_PIE || kind === KIND_FEATHER) {
        const arc = kind === KIND_FEATHER ? 150 : 60;
        state.pickups.push({
          kind, x, y: FIELD.groundY - arc - (kind === KIND_CORN ? 10 : 0),
          w: 30, h: 30, active: true, bob: random.range(0, Math.PI * 2), z, zd: 30,
        });
      } else if (kind === KIND_HAYSTACK) {
        state.haystacks.push({ kind, x, y: FIELD.groundY - 84, w: 96, h: 84, active: true, z, zd: 48 });
      } else if (kind === KIND_KNIFE) {
        state.obstacles.push({
          kind, x, pivotY: 60, length: 500,
          phase: random.range(0, Math.PI * 2),
          swingSpeed: random.range(2.0, 2.4),
          swingAmp: random.range(0.45, 0.6),
          active: true, wasClose: false, z, zd: 0,
        });
      } else {
        const size = OBSTACLE[kind];
        state.obstacles.push({
          kind, x, y: FIELD.groundY - size.h, w: size.w, h: size.h,
          active: true, wasClose: false, z, zd: size.w / 2,
          roll: kind === KIND_PUMPKIN ? random.range(50, 90) : kind === KIND_POT ? 30 : 0,
        });
      }
    }
    // Next pattern: clear of this one's tail (its farthest element) by enough
    // room to land a jump, then a fresh gap.
    const tail = pattern.reduce((max, [, dx]) => Math.max(max, dx), 0);
    state.spawnIn = tail + state.speed * random.range(0.85, 1.25);
  }

  function knifeTip(knife) {
    // The blade swings across the track (the z axis), not along it.
    const angle = Math.sin(state.time * knife.swingSpeed + knife.phase) * knife.swingAmp;
    return {
      x: knife.x,
      y: knife.pivotY + Math.cos(angle) * knife.length,
      z: (knife.z || 0) + Math.sin(angle) * knife.length,
      angle,
    };
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
      && Math.abs((a.z || 0) - (b.z || 0)) < ((a.zd || 0) + (b.zd || 0));
  }

  function hitTurkey() {
    const turkey = state.turkey;
    state.lives -= 1;
    state.hits += 1;
    state.cornCombo = 0;
    stumbleTurkey(turkey);
    burst(turkey.x + 40, turkey.y + 30, '#e8a33c', turkey.featherBurst, 260);
    turkey.featherBurst = 0;
    farmerSurge(state.farmer);
    popup(turkey.x + 20, turkey.y - 20, 'OUCH!', '#ff6a4a');
    let events = EVENT_HIT;
    if (state.lives <= 0 || state.farmer.gap <= 0) {
      state.over = 'caught';
      events |= EVENT_OVER;
    }
    return events;
  }

  /**
   * One fixed step. `action` is { jump, dash, hide, left, right, smoke,
   * glide } booleans for this step. Returns an event bitmask. In attract
   * mode hits never end the run.
   */
  function step(dt, action, attract = false) {
    if (state.over) return 0;
    let events = 0;
    const turkey = state.turkey;
    const farmer = state.farmer;
    state.time += dt;

    // --- speed, distance, score -------------------------------------------
    const stumbling = turkey.stumbleT > 0;
    let speed = Math.min(
      RUN.maxSpeed,
      RUN.baseSpeed * state.speedMult + state.distance * RUN.speedPerMetre + state.stage * 30,
    );
    if (stumbling) speed *= RUN.stumbleFactor;
    if (turkey.dashT > 0) speed *= 1.3;
    state.speed = speed;
    const dx = speed * dt;
    state.distance += dx / RUN.pxPerMetre;
    state.score += (dx / RUN.pxPerMetre) * SCORE.perMetre;
    if (speed > state.topSpeed) state.topSpeed = speed;
    if (state.magnetT > 0) state.magnetT -= dt;
    turkey.runPhase += (speed * dt) / 46;

    // --- smoke: F drops a puff, the farmer loses the trail ------------------
    if (action.smoke && state.smokesLeft > 0 && !turkey.hidden) {
      state.smokesLeft -= 1;
      farmer.gap = Math.min(farmer.startGap, farmer.gap + 12);
      farmer.mode = 'search';
      farmer.modeT = Math.max(farmer.modeT, FARMER.searchTime);
      burst(turkey.x + 40, turkey.y + 30, '#cfd8dc', 12, 200);
      popup(turkey.x + 20, turkey.y - 20, 'SMOKE!', '#cfd8dc');
    }

    // --- legs: the campaign arc, with Henrietta's tip on each new leg -------
    const leg = legIndex(state.distance);
    if (leg !== state.legPrev) {
      state.legSplits[leg] = state.time;
      state.legPrev = leg;
      state.banner = { text: LEGS[leg].name, sub: LEGS[leg].tip, t: 2.6 };
    }
    if (state.hits === 0 && state.distance >= 300) award('no-hit-300');
    if (speed >= 550) award('speed-demon');

    // --- farmer ------------------------------------------------------------
    const spotted = stepFarmer(farmer, dt, turkey.hidden, state.stage);
    if (spotted) events |= EVENT_SPOTTED;
    if (farmer.gap <= 0) {
      state.over = 'caught';
      return events | EVENT_OVER;
    }

    // --- clean-streak bonus: 100 m without a hit, the farmer trips ---------
    if (state.distance >= state.nextMilestone) {
      state.nextMilestone += 100;
      farmer.gap = Math.min(farmer.startGap, farmer.gap + 5);
      popup(turkey.x + 20, FIELD.groundY - 170, 'THE FARMER TRIPS!', '#9fe08a');
    }

    // --- turkey -------------------------------------------------------------
    const moved = stepTurkey(turkey, action, state.haystacks);
    if (moved === 'jumped') {
      burst(turkey.x + 30, FIELD.groundY, '#c9a06a', 3, 90);
      award('first-flight');
      if (turkey.jumps === 2) award('double-trouble');
    }
    if (moved === 'hid') award('hideout');

    // --- spawn ---------------------------------------------------------------
    state.spawnIn -= dx;
    if (state.spawnIn <= 0) spawnPattern();

    // --- scroll the world ----------------------------------------------------
    const move = (item) => {
      item.x -= dx;
      if (item.kind === KIND_PUMPKIN || item.kind === KIND_POT) item.x -= (item.roll || 0) * dt;
      if (item.x + (item.w || 60) < -160) item.active = false;
    };
    for (const item of state.obstacles) move(item);
    for (const item of state.pickups) move(item);
    for (const item of state.haystacks) {
      if (turkey.hidden && turkey.hiddenHay === item) {
        item.x = turkey.x - 16; // the haystack stays put while the turkey hides in it
      } else {
        move(item);
      }
    }
    state.obstacles = state.obstacles.filter((i) => i.active);
    state.pickups = state.pickups.filter((i) => i.active);
    state.haystacks = state.haystacks.filter((i) => i.active);

    // --- running dust ---------------------------------------------------------
    state.dustT -= dt;
    if (turkey.onGround && !turkey.hidden && state.dustT <= 0) {
      state.dustT = 0.12;
      state.particles.push({
        x: turkey.x + 10, y: FIELD.groundY - 4,
        vx: -random.range(20, 60), vy: -random.range(10, 40),
        life: 0.4, max: 0.4, size: random.range(3, 6), color: '#b98d5f',
      });
    }

    // --- pickups ---------------------------------------------------------------
    if (!turkey.hidden) {
      const body = turkeyBody(turkey);
      for (const item of state.pickups) {
        if (!item.active) continue;
        // GOLDEN MAGNET: feathers drift toward the turkey while it lasts.
        if (state.magnetT > 0 && item.kind === KIND_FEATHER) {
          const tx = turkey.x + TURKEY.width / 2 - 15;
          const ty = turkey.y + TURKEY.height / 2 - 15;
          item.x += Math.sign(tx - item.x) * Math.min(Math.abs(tx - item.x), 280 * dt);
          item.y += Math.sign(ty - item.y) * Math.min(Math.abs(ty - item.y), 280 * dt);
        }
        const box = { x: item.x - 8, y: item.y - 8, w: item.w + 16, h: item.h + 16, z: item.z, zd: (item.zd || 30) + 8 };
        if (rectsOverlap(body, box)) {
          item.active = false;
          burst(item.x + 15, item.y + 15, '#ffe27a', 6, 140);
          if (item.kind === KIND_CORN) {
            state.cornCombo += 1;
            state.cornTotal += 1;
            if (state.cornCombo > state.bestCombo) state.bestCombo = state.cornCombo;
            if (state.cornTotal === 10) award('corn-10');
            if (state.cornTotal === 25) award('corn-25');
            const bonus = SCORE.corn + Math.min(state.cornCombo - 1, 4) * 2;
            state.score += bonus;
            popup(item.x, item.y - 10, `+${bonus}`, '#ffe27a');
            events |= EVENT_PICKUP;
          } else if (item.kind === KIND_PIE) {
            if (state.lives < LIVES_MAX) {
              state.lives += 1;
              popup(item.x, item.y - 10, '+1 LIFE!', '#ff8ab0');
            } else {
              state.score += SCORE.pie;
              popup(item.x, item.y - 10, `+${SCORE.pie}`, '#ff8ab0');
            }
            events |= EVENT_PICKUP;
          } else {
            state.score += SCORE.feather;
            state.featherTotal += 1;
            if (state.featherTotal === 3) award('feather-3');
            farmer.gap = Math.min(farmer.startGap, farmer.gap + FARMER.featherGain);
            popup(item.x, item.y - 10, `FEATHER! +${SCORE.feather}`, '#ffd700');
            events |= EVENT_FEATHER;
          }
        }
      }
    }

    // --- near misses: cleared close, without a hit ------------------------------
    for (const item of state.obstacles) {
      if (!item.active || item.counted) continue;
      const inLane = Math.abs((item.z || 0) - turkey.z) < 70;
      const top = item.kind === KIND_KNIFE ? FIELD.groundY - 60 : item.y;
      const closeAbove = inLane && !turkey.onGround && turkey.y + TURKEY.height > top - 90
        && Math.abs((item.x + (item.w || 0) / 2) - (turkey.x + TURKEY.width / 2)) < 150;
      // A knife counts as close when its blade sweeps through the turkey's lane.
      const bladeClose = item.kind === KIND_KNIFE
        && Math.abs(knifeTip(item).z - turkey.z) < 120 && Math.abs(item.x - turkey.x) < 200;
      if (closeAbove || bladeClose || turkey.dashT > 0) item.wasClose = true;
      if (item.x + (item.w || 0) < turkey.x) {
        item.counted = true;
        if (item.kind === KIND_KNIFE) state.knivesDodged += 1;
        if (item.wasClose && turkey.invuln <= 0) {
          state.score += SCORE.nearMiss;
          state.nearMissTotal += 1;
          if (state.nearMissTotal === 5) award('close-5');
          popup(turkey.x + 30, turkey.y - 24, `CLOSE! +${SCORE.nearMiss}`, '#9fe08a');
        }
      }
    }

    // --- collisions ------------------------------------------------------------
    const vulnerable = !turkey.hidden && turkey.dashT <= 0 && turkey.invuln <= 0;
    if (vulnerable) {
      const body = turkeyBody(turkey);
      for (const item of state.obstacles) {
        if (!item.active) continue;
        if (item.kind === KIND_KNIFE) {
          // 3D distance from the blade's tip to the turkey's body box.
          const tip = knifeTip(item);
          const cx = Math.max(body.x, Math.min(tip.x, body.x + body.w));
          const cy = Math.max(body.y, Math.min(tip.y, body.y + body.h));
          const cz = Math.max(body.z - body.zd, Math.min(tip.z, body.z + body.zd));
          if ((tip.x - cx) ** 2 + (tip.y - cy) ** 2 + (tip.z - cz) ** 2 < 30 * 30) {
            events |= hitTurkey();
            break;
          }
        } else if (rectsOverlap(body, item)) {
          events |= hitTurkey();
          break;
        }
      }
      if (state.over && !attract) return events;
      if (state.over && attract) {
        reset(); // The attract loop never ends: restart the run instead.
        return events & ~EVENT_OVER;
      }
    }

    // --- stages and the finish --------------------------------------------------
    const stage = Math.min(2, Math.floor(state.distance / STAGE_LENGTH));
    if (stage !== state.stage) {
      state.stage = stage;
      state.banner = { text: STAGES[stage].name, sub: STAGES[stage].sub, t: 2.4 };
      state.score += SCORE.stageBonus;
      if (stage === 1) award('stage-1');
      if (stage === 2) award('stage-2');
      popup(turkey.x + 20, turkey.y - 40, `STAGE CLEAR +${SCORE.stageBonus}`, '#9fe08a');
      // A stage gate opens the trick choice: pick 1 of 3, then the run resumes.
      state.trickPending = true;
      state.trickStage = stage;
      events |= EVENT_STAGE | EVENT_TRICK;
    }
    if (state.banner.t > 0) state.banner.t -= dt;
    if (state.distance >= GOAL_METRES) {
      award('escape');
      state.over = 'escaped';
      // The woods at last: the kitchen's dangers stay behind.
      state.obstacles = [];
      state.pickups = [];
      state.haystacks = [];
      return events | EVENT_OVER | EVENT_ESCAPED;
    }

    // --- particles and popups ----------------------------------------------------
    for (const p of state.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const p of state.popups) {
      p.life -= dt;
      p.y -= 34 * dt;
    }
    state.popups = state.popups.filter((p) => p.life > 0);
    return events;
  }

  return { state, reset, step, knifeTip, applyTrick, applyMode };
}
