// Gobble Rush — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), the 3D renderer paints the stage and the HUD paints the words. The
// game moves between five screens: title, play, trick choice, paused and
// game over. On the title the turkey runs on its own behind the big type.
//
// ?seed=N fixes the run's pattern. ?shot=title|farm|kitchen|escaped (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, GOAL_METRES, LEGS, LIVES, MODES, STEP, legIndex } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_ESCAPED, EVENT_FEATHER, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_SPOTTED, EVENT_STAGE, EVENT_TRICK } from './world.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_HIDE, ACTION_JUMP, ACTION_LEFT, ACTION_MUTE, ACTION_PAUSE, ACTION_RIGHT, ACTION_SMOKE, ACTION_TRICK1, ACTION_TRICK2, ACTION_TRICK3, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer3d } from './render3d.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_TRICK, createHud, modeAt, overButtonAt, playAt, trickCardAt } from './hud.js';
import { autopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer3d = createRenderer3d(glCanvas);
const hud = createHud(hudCanvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function paint(screen, best) {
  renderer3d.draw3d(world.state, world.knifeTip);
  hud.draw(world.state, screen, best, renderer3d.project, seed);
}

function runShot(name) {
  document.body.classList.add('shot');
  const scene = stageShot(name, world);
  let painted = 0;
  function paintFrame() {
    paint(scene.screen, Math.floor(scene.best));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintFrame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintFrame);
}

function runGame() {
  const input = createInput(hudCanvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let prevLeg = 0;
  let mode = 'feast';

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.music();
    world.reset(mode);
    accumulator = 0;
    prevLeg = 0;
    screen = SCREEN_PLAY;
    const modeName = (MODES.find((m) => m.id === mode) || MODES[1]).name;
    announce(`Playing ${modeName} mode. ${world.state.lives} lives. Escape ${GOAL_METRES} metres.`);
  }

  function endGame(escaped) {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = Math.floor(world.state.score);
      saveBest(best);
    }
    if (escaped) {
      audio.escaped();
      announce(`Escaped! Score ${Math.floor(world.state.score)}. Best ${best}.`);
    } else {
      audio.caught();
      announce(`Caught at ${Math.floor(world.state.distance)} metres. Score ${Math.floor(world.state.score)}. Best ${best}.`);
    }
  }

  function pickTrick(id) {
    world.applyTrick(id);
    audio.click();
    screen = SCREEN_PLAY;
    announce(`Trick picked. ${LEGS[legIndex(world.state.distance)].name}.`);
  }

  function pickMode(id) {
    mode = id;
    world.applyMode(id);
    audio.click();
    const modeName = (MODES.find((m) => m.id === id) || MODES[1]).name;
    announce(`${modeName} mode. ${world.state.lives} lives.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TRICK) {
      if (actions & ACTION_TRICK1) pickTrick('pie');
      else if (actions & ACTION_TRICK2) pickTrick('magnet');
      else if (actions & ACTION_TRICK3) pickTrick('wings');
      else if (actions & ACTION_CONFIRM) {
        const mouse = input.mouse();
        pickTrick(trickCardAt(mouse.x, mouse.y) || 'pie');
      }
      return actions;
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_TRICK1) pickMode('harvest');
      else if (actions & ACTION_TRICK2) pickMode('feast');
      else if (actions & ACTION_TRICK3) pickMode('roast');
      else if (actions & ACTION_CONFIRM) {
        const mouse = input.mouse();
        const picked = modeAt(mouse.x, mouse.y);
        if (picked) pickMode(picked);
        else if (playAt(mouse.x, mouse.y)) {
          audio.unlock();
          audio.click();
          startGame();
        }
      }
      return actions;
    }
    if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        const mouse = input.mouse();
        const button = overButtonAt(mouse.x, mouse.y);
        if (button === 'title') {
          audio.click();
          world.reset(mode);
          screen = SCREEN_TITLE;
          announce('Gobble Rush. Pick a mode, then press Enter or PLAY ESCAPE.');
        } else {
          // Enter, or a click on PLAY AGAIN: run again.
          audio.unlock();
          audio.click();
          startGame();
        }
      }
      return actions;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      // The attract run: the turkey plays itself behind the title.
      world.step(STEP, autopilot(world.state, world.knifeTip), true);
      return;
    }
    const action = {
      jump: Boolean(actions & ACTION_JUMP),
      dash: Boolean(actions & ACTION_DASH),
      hide: Boolean(actions & ACTION_HIDE),
      left: Boolean(actions & ACTION_LEFT),
      right: Boolean(actions & ACTION_RIGHT),
      smoke: Boolean(actions & ACTION_SMOKE),
      glide: input.heldJump(),
    };
    const events = world.step(STEP, action, false);
    const leg = legIndex(world.state.distance);
    if (leg !== prevLeg) {
      prevLeg = leg;
      announce(LEGS[leg].name);
    }
    if (events & EVENT_HIT) {
      audio.hit();
      renderer3d.shake(1);
      announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_FEATHER) audio.feather();
    if (events & EVENT_SPOTTED) audio.spotted();
    if (events & EVENT_STAGE) {
      audio.stageClear();
      announce(`${world.state.stage + 1} of 3: ${world.state.distance | 0} metres.`);
    }
    if (events & EVENT_TRICK) {
      screen = SCREEN_TRICK;
      announce('Stage clear. Pick a trick: 1, 2 or 3.');
    }
    if (action.jump && world.state.turkey.jumps === 1) audio.jump();
    if (action.dash) audio.dash();
    if (action.smoke && world.state.smokesLeft < 3) audio.dash();
    if (events & EVENT_OVER) endGame(Boolean(events & EVENT_ESCAPED));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    paint(screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch the turkey unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Gobble Rush. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
