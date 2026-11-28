// Gobble Rush — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Three lanes across the bridge: the turkey steers between them (A/D). */
export const LANE_PX = 90;

/** The turkey runs down the bridge at a fixed screen x; the world scrolls past it. */
export const TURKEY = {
  x: 300,
  width: 78,
  height: 76,
  gravity: 2600,
  jumpVelocity: -880,
  doubleJumpVelocity: -800,
  dashTime: 0.38,
  dashCooldown: 1.1,
  hideTime: 2.4,
  hideCooldown: 3.0,
  invulnerable: 1.6,
  stumbleTime: 0.85,
  /** px/s the turkey slides sideways when changing lane. */
  steerSpeed: 620,
  /** Gravity while gliding (holding jump in the air): a slow, flat fall. */
  glideGravity: 0.42,
  glideMaxFall: 320,
};

/** Base scroll speed (px/s) and how it grows with distance and stage. */
export const RUN = {
  baseSpeed: 370,
  speedPerMetre: 0.09,
  maxSpeed: 610,
  stumbleFactor: 0.5,
  /** px of world per metre of escape distance. */
  pxPerMetre: 17,
};

/** Three modes on the title: HARVEST (gentle), FEAST (classic), ROAST (hard). */
export const MODES = [
  { id: 'harvest', name: 'HARVEST', desc: 'A gentle run: slower, the farmer starts far back.', speedMult: 0.85, startGap: 120, lives: 4 },
  { id: 'feast', name: 'FEAST', desc: 'The classic escape: full speed, full farmer.', speedMult: 1, startGap: 95, lives: 3 },
  { id: 'roast', name: 'ROAST', desc: 'He is hungry and fast. The farmer starts on your tail.', speedMult: 1.18, startGap: 70, lives: 3 },
];

/** Four zones: the farmyard, the barn, the kitchen, then the woods. */
export const ZONES = ['THE FARMYARD', 'THE BARN', 'THE KITCHEN', 'THE WOODS'];

/** Smoke bombs per run (F): the farmer loses the trail and falls back. */
export const SMOKES_MAX = 3;

export const LIVES = 3;
/** A trick can raise the hearts above the starting 3. */
export const LIVES_MAX = 5;
/** The whole escape: farmyard, barn, kitchen, then the woods. In metres. */
export const GOAL_METRES = 1500;
export const STAGE_LENGTH = 500;

/** The escape is a campaign of 7 named legs, each ~214 m, so the run reads as an arc, not a loop. */
export const LEG_COUNT = 7;
export const LEG_LENGTH = GOAL_METRES / LEG_COUNT;
export const LEGS = [
  { name: 'LEG 1 — THE COOP', tip: 'Henrietta: jump the fences — two jumps clear anything!' },
  { name: 'LEG 2 — THE CORNFIELD', tip: 'Henrietta: chain the corn — the combo pays for itself!' },
  { name: 'LEG 3 — THE BARNYARD', tip: 'Henrietta: bales come in pairs — jump early, jump again!' },
  { name: 'LEG 4 — THE PUMPKIN PATCH', tip: 'Henrietta: pumpkins roll at you — meet them at the peak!' },
  { name: 'LEG 5 — THE WOODPILE', tip: 'Henrietta: the knife swings low — dash through as it turns!' },
  { name: 'LEG 6 — THE KITCHEN DOOR', tip: 'Henrietta: the oven is hot — never stop moving!' },
  { name: 'LEG 7 — THE LAST DASH', tip: 'Henrietta: the woods are close — run, Giblet, run!' },
];
export function legIndex(distance) {
  return Math.min(LEG_COUNT - 1, Math.floor(distance / LEG_LENGTH));
}

/** Pick 1 of 3 at each stage gate: the run's one real decision. */
export const TRICKS = [
  { id: 'pie', name: 'HEARTY PIE', desc: '+1 life right now (up to 5 hearts).' },
  { id: 'magnet', name: 'GOLDEN MAGNET', desc: 'Golden feathers fly to you for 60 seconds.' },
  { id: 'wings', name: 'SWIFT WINGS', desc: 'Dash recharges 40% faster for the rest of the run.' },
];

/** 12 feats the debrief recorder proves, each with a plain name. */
export const FEATS = [
  { id: 'first-flight', name: 'FIRST FLIGHT' },
  { id: 'double-trouble', name: 'DOUBLE TROUBLE' },
  { id: 'corn-10', name: 'CORN HOARDER' },
  { id: 'corn-25', name: 'CORN BARON' },
  { id: 'close-5', name: 'CLOSE CALL KING' },
  { id: 'feather-3', name: 'FEATHER COLLECTOR' },
  { id: 'hideout', name: 'HIDEOUT' },
  { id: 'stage-1', name: 'FARMYARD CLEAR' },
  { id: 'stage-2', name: 'BARN CLEAR' },
  { id: 'no-hit-300', name: 'CLEAN 300' },
  { id: 'speed-demon', name: 'SPEED DEMON' },
  { id: 'escape', name: 'THE GREAT ESCAPE' },
];

/** The debrief grade: escaped runs grade on time, caught runs on distance. */
export function gradeFor(state) {
  if (state.over === 'escaped') return state.time < 210 ? 'S' : state.time < 260 ? 'A' : 'B';
  if (state.distance > 1200) return 'B';
  if (state.distance > 800) return 'C';
  return 'D';
}

export const FARMER = {
  /** Gap in metres when the run starts; 0 means caught. */
  startGap: 95,
  /** Metres per second the farmer closes in while simply chasing. */
  closeRate: 1.35,
  /** Extra metres lost on a stumble (a hit obstacle). */
  stumbleCost: 26,
  /** Metres regained per second while the turkey hides in a haystack. */
  hideGain: 9,
  /** Metres regained by a golden feather. */
  featherGain: 6,
  /** How long the farmer sprints right after a stumble (close rate x3). */
  sprintTime: 2.0,
  /** How long the farmer searches a haystack after losing the trail. */
  searchTime: 1.6,
  /** Extra metres per second he closes in the kitchen, where he corners the bird. */
  cornerGain: 0.6,
};

export const SCORE = { perMetre: 2, corn: 10, pie: 25, feather: 50, nearMiss: 25, stageBonus: 150 };

export const STAGES = [
  {
    name: 'STAGE 1 — THE FARMYARD',
    sub: 'Morning over the farm. Run, Giblet, run!',
    skyTop: '#5fb2e0',
    skyMid: '#8fd0f0',
    skyBot: '#ffd27a',
    sun: '#fff3c4',
    hillFar: '#c98a4b',
    hillNear: '#a86532',
    ground: '#7d4f21',
    groundTop: '#9c6b30',
    accent: '#5c8a3a',
  },
  {
    name: 'STAGE 2 — THE BARN',
    sub: 'Dusk. The farmer knows the barn by heart.',
    skyTop: '#8d6b9e',
    skyMid: '#b0715e',
    skyBot: '#d98a4e',
    sun: '#ffd9a0',
    hillFar: '#6b4a5e',
    hillNear: '#54384a',
    ground: '#4a2c22',
    groundTop: '#6b4232',
    accent: '#c9a227',
  },
  {
    name: 'STAGE 3 — THE KITCHEN',
    sub: 'Night. The oven is warm. Do not stop.',
    skyTop: '#2b2a4a',
    skyMid: '#4a2e4d',
    skyBot: '#7a3b3b',
    sun: '#ffb347',
    hillFar: '#3a2c44',
    hillNear: '#2c2133',
    ground: '#33241f',
    groundTop: '#4d3630',
    accent: '#e8a33c',
  },
];

export const PALETTE = {
  panel: '#241a12',
  panelEdge: '#e8a33c',
  text: '#fff6e5',
  muted: '#d9b48a',
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c0392b'],
  head: '#e8dcc8',
  wattle: '#e5534b',
  beak: '#f2a541',
  farmerShirt: '#3e6fb0',
  farmerOveralls: '#2e4a6b',
  farmerSkin: '#e8b88a',
  farmerHat: '#7a5c2e',
  knife: '#dfe5ec',
  knifeEdge: '#f8fafc',
  handle: '#5a3a22',
  oven: '#4a4a52',
  ovenHot: '#ff7b2f',
  corn: '#f2c94c',
  feather: '#ffd700',
  pie: '#c97b4a',
  hay: '#e0b64f',
  heart: '#e5534b',
  heartEmpty: '#5a4636',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-rush.best';

/** Farmer taunts, cycled while he chases. */
export const TAUNTS = [
  'COME BACK HERE, DINNER!',
  'THAT BIRD IS MINE!',
  'GOBBLE GOBBLE... WAIT!',
  'THE OVEN IS ALREADY HOT!',
  'NO TURKEY ESCAPES ME!',
];
