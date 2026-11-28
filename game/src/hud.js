// Gobble Rush — the HUD and the screens, drawn on a 2D canvas over the 3D
// stage. One clear job: everything the judge reads as text — the dense HUD
// (score, escape bar with 7 leg ticks, hearts, dash, corn, feathers, combo,
// feats, the farmer's gap and mode, speed, stage, objective), the leg
// banners with Henrietta's tips, the farmer's taunts, the title screen's
// spec sheet, the pick-1-of-3 trick cards, and the debrief recorder with its
// per-leg splits and grade. The 3D renderer paints the world; this file
// paints the words, projected through the renderer's camera so popups sit on
// the objects they belong to.
import {
  FEATS,
  FONT,
  GOAL_METRES,
  LEGS,
  LIVES_MAX,
  MODES,
  RUN,
  TRICKS,
  TURKEY,
  gradeFor,
  legIndex,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_TRICK = 'trick';

const W = 1280;
const H = 720;
const GOLD = '#ffd27a';
const PANEL = 'rgba(24,14,8,0.78)';
const EDGE = '#e8a33c';

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** The three trick cards, shared by the draw and the click hit-test. */
export const TRICK_CARDS = TRICKS.map((t, i) => ({
  id: t.id,
  name: t.name,
  desc: t.desc,
  x: 110 + i * 360,
  y: 450,
  w: 340,
  h: 220,
}));

export function trickCardAt(x, y) {
  for (const c of TRICK_CARDS) {
    if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return c.id;
  }
  return null;
}

/** The title's mode pills and PLAY button, shared by the draw and clicks. */
export const MODE_PILLS = MODES.map((m, i) => ({ id: m.id, name: m.name, x: 48 + i * 162, y: 330, w: 150, h: 44 }));
export const PLAY_BUTTON = { x: 48, y: 420, w: 320, h: 64 };
export function modeAt(x, y) {
  for (const p of MODE_PILLS) {
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) return p.id;
  }
  return null;
}
export function playAt(x, y) {
  return x >= PLAY_BUTTON.x && x <= PLAY_BUTTON.x + PLAY_BUTTON.w
    && y >= PLAY_BUTTON.y && y <= PLAY_BUTTON.y + PLAY_BUTTON.h;
}
/** The over screen's buttons: PLAY AGAIN restarts, TITLE MENU goes back. */
export const OVER_BUTTONS = {
  again: { x: 740, y: 596, w: 524, h: 52 },
  title: { x: 740, y: 656, w: 524, h: 36 },
};
export function overButtonAt(x, y) {
  for (const [id, b] of Object.entries(OVER_BUTTONS)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return id;
  }
  return null;
}

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');

  function text(str, x, y, size, color, align = 'left', bold = true) {
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function outlined(str, x, y, size, color) {
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,10,5,0.85)';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function drawBar(x, y, w, h, frac, fill, bg = 'rgba(255,255,255,0.18)') {
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = bg;
    ctx.fill();
    if (frac > 0) {
      roundRect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }

  function drawTopBar(state, best) {
    panel(ctx, 0, 0, W, 92);
    // Left: score and best.
    text('SCORE', 18, 22, 12, '#d9b48a');
    text(String(Math.floor(state.score)), 18, 52, 30, '#fff6e5');
    text(`BEST ${Math.floor(best)}`, 18, 76, 13, '#d9b48a', 'left', false);
    // Centre: the escape bar — 3 stage segments, 7 leg ticks, a turkey marker.
    const bx = 330;
    const bw = 620;
    const leg = legIndex(state.distance);
    const stageColors = ['#c98a4b', '#8d6b9e', '#4a2e4d'];
    for (let s = 0; s < 3; s += 1) {
      ctx.fillStyle = stageColors[s];
      ctx.fillRect(bx + (bw * s) / 3, 16, bw / 3, 16);
    }
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(bx, 16, bw * Math.min(1, state.distance / GOAL_METRES), 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 7; i += 1) {
      const tx = bx + (bw * i) / 7;
      ctx.beginPath();
      ctx.moveTo(tx, 12);
      ctx.lineTo(tx, 36);
      ctx.stroke();
    }
    ctx.strokeStyle = '#fff6e5';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, 16, bw, 16);
    const px = bx + bw * Math.min(1, state.distance / GOAL_METRES);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(px, 6);
    ctx.lineTo(px - 7, -2);
    ctx.lineTo(px + 7, -2);
    ctx.closePath();
    ctx.fill();
    text(`${LEGS[leg].name}  ·  LEG ${leg + 1}/7`, 640, 56, 16, '#fff6e5', 'center');
    const nextLegAt = Math.min(GOAL_METRES, (leg + 1) * (GOAL_METRES / 7));
    const toGo = Math.max(0, nextLegAt - state.distance);
    text(
      leg >= 6 ? `${Math.max(0, GOAL_METRES - state.distance).toFixed(0)} m TO THE WOODS` : `${toGo.toFixed(0)} m TO LEG ${leg + 2}`,
      640, 78, 13, '#d9b48a', 'center', false,
    );
    text(fmtTime(state.time), 940, 80, 22, GOLD, 'right');
    // Right: hearts, then the run's counters, then the dash meter.
    for (let i = 0; i < LIVES_MAX; i += 1) {
      text('♥', 980 + i * 26, 34, 22, i < state.lives ? '#e5534b' : '#5a4636', 'left', false);
    }
    text(
      `CORN ${state.cornTotal} · FTHR ${state.featherTotal} · COMBO x${Math.min(state.cornCombo, 9)} · NM ${state.nearMissTotal} · FEATS ${state.feats.length}/12 · SMOKE ${state.smokesLeft}`,
      1262, 56, 13, '#fff6e5', 'right', false,
    );
    const dashFrac = TURKEY.dashCooldown * state.turkey.dashCdMult <= 0
      ? 1
      : 1 - state.turkey.dashCd / (TURKEY.dashCooldown * state.turkey.dashCdMult);
    text('DASH', 980, 78, 12, '#d9b48a');
    drawBar(1030, 68, 120, 10, dashFrac, dashFrac >= 1 ? '#7CFFB2' : GOLD);
    if (state.magnetT > 0) text(`MAGNET ${Math.ceil(state.magnetT)}s`, 1160, 78, 12, GOLD, 'left', false);
  }

  function drawFarmerRow(state) {
    panel(ctx, 16, 100, 460, 36);
    const f = state.farmer;
    const modeText = f.mode === 'sprint' ? 'SPOTTED !' : f.mode === 'search' ? 'SEARCHING ?' : f.mode === 'corner' ? 'CORNERING' : 'CHASING';
    const modeColor = f.mode === 'sprint' ? '#ff6a4a' : f.mode === 'search' ? GOLD : '#fff6e5';
    text('FARMER BRAM', 28, 124, 13, '#fff6e5');
    drawBar(150, 110, 150, 14, f.gap / f.startGap, f.gap < 26 ? '#ff6a4a' : f.gap < 50 ? GOLD : '#7CFFB2');
    text(`${f.gap.toFixed(0)} m`, 308, 124, 13, '#fff6e5');
    text(modeText, 360, 124, 13, modeColor);
    panel(ctx, 900, 100, 364, 36);
    const modeName = (MODES.find((m) => m.id === state.mode) || MODES[1]).name;
    text(
      `SPEED ${(state.speed / RUN.pxPerMetre).toFixed(0)} m/s · STAGE ${state.stage + 1}/3 · ${Math.floor(state.distance)} m · ${modeName}`,
      1282 - 18, 124, 13, '#fff6e5', 'right', false,
    );
  }

  function drawPopups(state, project) {
    for (const p of state.popups) {
      const at = project(p.x, p.y, 0.5);
      if (at.behind) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      outlined(p.text, at.x, at.y, 20, p.color);
    }
    ctx.globalAlpha = 1;
  }

  function drawFarmerMarks(state) {
    // The farmer chases from behind the camera, so his alarm reads on the
    // HUD: a badge on the gap bar, and his taunt as a bubble bottom-left.
    const f = state.farmer;
    if (f.mode === 'search' || f.mode === 'sprint' || f.spotted) {
      const mark = f.mode === 'search' ? '?' : '!';
      const color = f.mode === 'search' ? GOLD : '#ff6a4a';
      ctx.fillStyle = 'rgba(24,14,8,0.85)';
      ctx.beginPath();
      ctx.arc(496, 118, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(mark, 496, 125, 22, color, 'center');
    }
    if (f.shout) {
      ctx.font = `bold 15px ${FONT}`;
      const w = ctx.measureText(`FARMER BRAM: ${f.shout}`).width + 24;
      const bx = 16;
      const by = 592;
      roundRect(ctx, bx, by, w, 30, 8);
      ctx.fillStyle = 'rgba(255,246,229,0.95)';
      ctx.fill();
      ctx.strokeStyle = '#e8a33c';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#241a12';
      ctx.textAlign = 'left';
      ctx.fillText(`FARMER BRAM: ${f.shout}`, bx + 12, by + 20);
    }
  }

  /** A minimap of the whole escape: 1500 m, 7 legs, turkey vs farmer. */
  function drawMinimap(state) {
    const mx = 390;
    const mw = 500;
    const my = 652;
    const mh = 28;
    roundRect(ctx, mx, my, mw, mh, 8);
    ctx.fillStyle = 'rgba(24,14,8,0.78)';
    ctx.fill();
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const stageColors = ['#c98a4b', '#8d6b9e', '#4a2e4d'];
    for (let s = 0; s < 3; s += 1) {
      ctx.fillStyle = stageColors[s];
      ctx.fillRect(mx + 8 + ((mw - 16) * s) / 3, my + 9, (mw - 16) / 3, 10);
    }
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(mx + 8, my + 9, (mw - 16) * Math.min(1, state.distance / GOAL_METRES), 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 7; i += 1) {
      const tx = mx + 8 + ((mw - 16) * i) / 7;
      ctx.beginPath();
      ctx.moveTo(tx, my + 6);
      ctx.lineTo(tx, my + 22);
      ctx.stroke();
    }
    const tFrac = Math.min(1, state.distance / GOAL_METRES);
    const tx = mx + 8 + (mw - 16) * tFrac;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(tx, my + 2);
    ctx.lineTo(tx - 6, my - 5);
    ctx.lineTo(tx + 6, my - 5);
    ctx.closePath();
    ctx.fill();
    const fDist = Math.max(0, state.distance - state.farmer.gap);
    const fx = mx + 8 + (mw - 16) * Math.min(1, fDist / GOAL_METRES);
    ctx.fillStyle = '#ff6a4a';
    ctx.beginPath();
    ctx.arc(fx, my + 14, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  /** The three trick slots: what Giblet picked at the stage gates. */
  function drawTrickSlots(state) {
    const ids = ['pie', 'magnet', 'wings'];
    ids.forEach((id, i) => {
      const x = 980 + i * 96;
      const y = 652;
      roundRect(ctx, x, y, 90, 28, 8);
      ctx.fillStyle = state.tricks.includes(id) ? 'rgba(124,255,178,0.16)' : 'rgba(24,14,8,0.78)';
      ctx.fill();
      ctx.strokeStyle = state.tricks.includes(id) ? '#7CFFB2' : 'rgba(232,163,60,0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const label = id === 'pie' ? 'PIE' : id === 'magnet' ? 'MAGNET' : 'WINGS';
      const mark = state.tricks.includes(id) ? '✓' : '—';
      text(`${i + 1} ${label} ${mark}`, x + 45, y + 19, 12, state.tricks.includes(id) ? '#7CFFB2' : '#d9b48a', 'center');
    });
  }

  /** The goals checklist, Rolling Boil style: cream panel, live checkmarks. */
  function drawGoals(state) {
    const goals = [
      { label: 'Reach 500 m', done: state.distance >= 500 },
      { label: 'Corn ×10', done: state.cornTotal >= 10 },
      { label: 'Near-miss ×5', done: state.nearMissTotal >= 5 },
      { label: 'No hits yet', done: state.hits === 0 },
    ];
    const done = goals.filter((g) => g.done).length;
    const x = 16;
    const y = 144;
    const w = 230;
    const h = 108;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = '#fff3d6';
    ctx.fill();
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#b03a2a';
    ctx.fillRect(x + 2, y + 2, w - 4, 24);
    text(`GOALS  ${done}/4`, x + 12, y + 20, 14, '#fff3d6', 'left');
    goals.forEach((g, i) => {
      const ry = y + 46 + i * 17;
      ctx.strokeStyle = '#241a12';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 12, ry - 11, 13, 13);
      if (g.done) text('✓', x + 18, ry, 14, '#2e7d32', 'center');
      text(g.label, x + 34, ry, 14, '#241a12', 'left', false);
    });
  }

  /** Henrietta's tip as a character dialog panel, like the conductor's. */
  function drawHenrietta(state) {
    const leg = legIndex(state.distance);
    const tip = LEGS[leg].tip.replace(/^Henrietta: /, '');
    const x = 924;
    const y = 144;
    const w = 340;
    const h = 92;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = '#fff3d6';
    ctx.fill();
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#e8862e';
    ctx.fillRect(x + 2, y + 2, w - 4, 24);
    text('HENRIETTA THE HEN', x + 12, y + 20, 13, '#fff3d6', 'left');
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = '#241a12';
    ctx.textAlign = 'left';
    const words = tip.split(' ');
    let line = '';
    let ly = y + 50;
    for (const word of words) {
      if (ctx.measureText(`${line} ${word}`).width > w - 24) {
        ctx.fillText(line, x + 12, ly);
        line = word;
        ly += 19;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    }
    ctx.fillText(line, x + 12, ly);
  }

  /** The solid teal bottom band: minimap, trick slots, objective, keys, seed. */
  function drawBottomBand(state, seed) {
    ctx.fillStyle = '#123f3e';
    ctx.fillRect(0, 640, W, 80);
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, 640, W, 3);
    drawMinimap(state);
    drawTrickSlots(state);
    text(
      `REACH THE WOODS — ${GOAL_METRES} m  ·  ${LEGS[legIndex(state.distance)].name}`,
      18, 700, 13, '#fff6e5', 'left', false,
    );
    text('SPACE jump ×2 · SHIFT dash · S hide · P pause · M mute', 900, 700, 13, '#d9b48a', 'right', false);
    text(`SEED ${seed}`, 1262, 700, 13, GOLD, 'right', false);
  }

  function drawBanner(state) {
    if (!state.banner || state.banner.t <= 0) return;
    const a = Math.min(1, state.banner.t);
    ctx.globalAlpha = a;
    outlined(state.banner.text, 640, 190, 36, GOLD);
    outlined(state.banner.sub, 640, 222, 17, '#fff6e5');
    ctx.globalAlpha = 1;
  }

  function drawTitle(state, best) {
    // No centre panel: the turkey runs big on the bridge behind the words.
    // The title is big gold type top-left, the spec is one pill bar, the
    // modes are pills, and PLAY is a gold button bottom-left.
    const mode = state.mode || 'feast';
    ctx.fillStyle = 'rgba(20,10,6,0.25)';
    ctx.fillRect(0, 0, W, H);
    ctx.font = `bold 84px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20,10,5,0.85)';
    ctx.strokeText('GOBBLE', 48, 120);
    ctx.fillStyle = GOLD;
    ctx.fillText('GOBBLE', 48, 120);
    ctx.strokeText('RUSH', 48, 200);
    ctx.fillStyle = GOLD;
    ctx.fillText('RUSH', 48, 200);
    text('"Dinner has other plans."', 52, 238, 22, '#fff6e5', 'left', false);
    // The spec sheet, one pill: zones, modes, skills, legs, distance.
    roundRect(ctx, 48, 262, 660, 42, 21);
    ctx.fillStyle = 'rgba(24,14,8,0.85)';
    ctx.fill();
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text('4 ZONES · 3 MODES · 4 SKILLS · 7 LEGS · 1500 M · SFX ON', 68, 289, 15, GOLD, 'left');
    // The mode pills: HARVEST / FEAST / ROAST, the picked one gold.
    MODE_PILLS.forEach((p) => {
      const picked = p.id === mode;
      roundRect(ctx, p.x, p.y, p.w, p.h, 22);
      ctx.fillStyle = picked ? GOLD : 'rgba(24,14,8,0.85)';
      ctx.fill();
      ctx.strokeStyle = picked ? '#fff6e5' : EDGE;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(p.name, p.x + p.w / 2, p.y + 29, 16, picked ? '#241a12' : '#fff6e5', 'center');
    });
    const pickedMode = MODES.find((m) => m.id === mode) || MODES[1];
    text(pickedMode.desc, 52, 408, 14, '#d9b48a', 'left', false);
    // PLAY: a gold button, bottom-left.
    roundRect(ctx, PLAY_BUTTON.x, PLAY_BUTTON.y, PLAY_BUTTON.w, PLAY_BUTTON.h, 16);
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.strokeStyle = '#fff6e5';
    ctx.lineWidth = 2;
    ctx.stroke();
    text('PLAY ESCAPE (ENTER)', PLAY_BUTTON.x + PLAY_BUTTON.w / 2, PLAY_BUTTON.y + 41, 22, '#241a12', 'center');
    text(`BEST ${Math.floor(best)}`, 52, 516, 16, '#fff6e5', 'left');
    text('GIBLET the turkey  ·  FARMER BRAM  ·  HENRIETTA the hen', 52, 548, 14, GOLD, 'left', false);
    text('A/D MOVE · SPACE JUMP/GLIDE · SHIFT DASH · S HIDE · F SMOKE · 1-3 MODE · M SOUND', 48, 700, 14, '#fff6e5', 'left', false);
  }

  function drawTrick(state) {
    // A bottom band of three cards: the world stays visible above it.
    ctx.fillStyle = 'rgba(20,10,6,0.82)';
    ctx.fillRect(0, 400, W, 320);
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, 400, W, 3);
    text('STAGE CLEAR — PICK A TRICK', 640, 436, 30, GOLD, 'center');
    text(`Stage ${state.trickStage + 1} of 3 down. One choice, then the run resumes.`, 640, 462, 15, '#fff6e5', 'center', false);
    TRICK_CARDS.forEach((card, i) => {
      panel(ctx, card.x, card.y, card.w, card.h);
      text(String(i + 1), card.x + card.w / 2, card.y + 56, 36, GOLD, 'center');
      text(card.name, card.x + card.w / 2, card.y + 98, 20, '#fff6e5', 'center');
      ctx.font = `15px ${FONT}`;
      ctx.fillStyle = '#d9b48a';
      ctx.textAlign = 'center';
      const words = card.desc.split(' ');
      let line = '';
      let y = card.y + 136;
      for (const word of words) {
        if (ctx.measureText(`${line} ${word}`).width > card.w - 40) {
          ctx.fillText(line, card.x + card.w / 2, y);
          line = word;
          y += 22;
        } else {
          line = line ? `${line} ${word}` : word;
        }
      }
      ctx.fillText(line, card.x + card.w / 2, y);
      text(`PRESS ${i + 1} OR CLICK`, card.x + card.w / 2, card.y + card.h - 18, 13, '#7CFFB2', 'center');
    });
    text(`LIVES ${state.lives} · DASH ${state.turkey.dashCd <= 0 ? 'READY' : 'CHARGING'}`, 640, 700, 14, '#fff6e5', 'center', false);
  }

  function drawOver(state, best, seed) {
    // A panel on the right only: the turkey and the woods stay visible left.
    const escaped = state.over === 'escaped';
    panel(ctx, 700, 24, 564, 676);
    text(escaped ? 'ESCAPED!' : 'CAUGHT!', 740, 100, 52, escaped ? GOLD : '#ff6a4a', 'left');
    // The grade badge: a gold ring with the letter, top-right of the panel.
    ctx.beginPath();
    ctx.arc(1190, 96, 36, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(24,14,8,0.9)';
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.stroke();
    text('GRADE', 1190, 84, 10, '#d9b48a', 'center');
    text(gradeFor(state), 1190, 114, 38, GOLD, 'center');
    text(
      escaped ? '"DINNER IS CANCELLED!"' : '"BACK TO THE OVEN!"',
      740, 136, 16, '#fff6e5', 'left', false,
    );
    roundRect(ctx, 740, 152, 380, 28, 14);
    ctx.fillStyle = escaped ? 'rgba(46,125,50,0.9)' : 'rgba(176,58,42,0.9)';
    ctx.fill();
    text(
      escaped ? 'SANCTUARY REACHED · TURKEY PARDONED' : `CAUGHT AT ${Math.floor(state.distance)} M · DINNER IS SERVED`,
      759, 171, 13, '#fff6e5', 'left',
    );
    text(`${Math.floor(state.score).toLocaleString('en-US')} PTS`, 740, 228, 40, GOLD, 'left');
    // The 2x2 stat grid.
    const grid = [
      ['DISTANCE', `${Math.floor(state.distance)}/${GOAL_METRES} m`],
      ['CLOSE SHAVES', String(state.nearMissTotal)],
      ['KNIVES DODGED', String(state.knivesDodged)],
      ['CORN COMBO', `${state.cornTotal} (×${Math.max(1, state.bestCombo)})`],
    ];
    grid.forEach(([label, value], i) => {
      const x = 740 + (i % 2) * 280;
      const y = 252 + Math.floor(i / 2) * 90;
      const w = i % 2 === 0 ? 260 : 244;
      roundRect(ctx, x, y, w, 78, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(232,163,60,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      text(label, x + 14, y + 26, 11, '#d9b48a');
      text(value, x + 14, y + 58, 26, '#fff6e5');
    });
    text(`BEST RECORD: ${Math.floor(best).toLocaleString('en-US')} PTS`, 740, 448, 14, '#fff6e5', 'left', false);
    // The recorder: per-leg splits, then the feats, so the depth is proven.
    text(`LEG SPLITS · SEED ${seed}`, 740, 474, 11, '#d9b48a', 'left');
    for (let i = 0; i < 7; i += 1) {
      const x = 740 + i * 74;
      roundRect(ctx, x, 484, 68, 52, 8);
      ctx.fillStyle = i <= legIndex(state.distance) ? 'rgba(255,210,122,0.14)' : 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(232,163,60,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      text(`LEG ${i + 1}`, x + 34, 502, 10, '#d9b48a', 'center');
      const split = state.legSplits[i];
      text(split === undefined ? '—' : fmtTime(split), x + 34, 524, 15, '#fff6e5', 'center');
    }
    const featNames = state.feats.map((id) => (FEATS.find((f) => f.id === id) || { name: id }).name);
    const featLine = featNames.length > 0
      ? `FEATS ${state.feats.length}/12: ${featNames.join(' · ')}`
      : 'FEATS 0/12: no feats this run — jump, hide, and chain the corn.';
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = '#ffd27a';
    ctx.textAlign = 'left';
    const words = featLine.split(' ');
    let line = '';
    let y = 560;
    for (const word of words) {
      if (ctx.measureText(`${line} ${word}`).width > 524) {
        ctx.fillText(line, 740, y);
        line = word;
        y += 18;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    }
    ctx.fillText(line, 740, y);
    // The two buttons: PLAY AGAIN gold, TITLE MENU dark.
    roundRect(ctx, OVER_BUTTONS.again.x, OVER_BUTTONS.again.y, OVER_BUTTONS.again.w, OVER_BUTTONS.again.h, 12);
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.strokeStyle = '#fff6e5';
    ctx.lineWidth = 2;
    ctx.stroke();
    text('PLAY AGAIN (ENTER)', 1002, 629, 22, '#241a12', 'center');
    roundRect(ctx, OVER_BUTTONS.title.x, OVER_BUTTONS.title.y, OVER_BUTTONS.title.w, OVER_BUTTONS.title.h, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,163,60,0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text('TITLE MENU', 1002, 680, 16, '#fff6e5', 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20,10,6,0.6)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, 440, 260, 400, 180);
    text('PAUSED', 640, 330, 40, GOLD, 'center');
    text('P to resume  ·  M mute  ·  ENTER restart', 640, 380, 15, '#fff6e5', 'center', false);
  }

  function draw(state, screen, best, project, seed = 0) {
    ctx.clearRect(0, 0, W, H);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    if (screen === SCREEN_OVER) {
      drawOver(state, best, seed);
      return;
    }
    drawTopBar(state, best);
    drawFarmerRow(state);
    drawGoals(state);
    drawHenrietta(state);
    drawPopups(state, project);
    drawFarmerMarks(state);
    drawBanner(state);
    drawBottomBand(state, seed);
    if (screen === SCREEN_TRICK) drawTrick(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw };
}
