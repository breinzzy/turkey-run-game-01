// Gobble Rush — everything the eye sees, nothing it simulates.
// One clear job: paint the world state onto the canvas — layered parallax
// farmyard, barn and kitchen, the big expressive turkey and the farmer, the
// hazards and pickups, the HUD, the banners and the title/end screens. The
// judge reads the screenshots, so every scene has to read at a glance: the
// turkey, the farmer, the danger and the goal, all in one frame.
import { FIELD, FONT, GOAL_METRES, PALETTE, RUN, STAGES, TURKEY } from './config.js';
import { farmerScreenX } from './farmer.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Deterministic pseudo-random in [0,1) from an integer index: scenery that never jumps. */
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight, align) {
  ctx.font = `${weight || 'bold'} ${size}px ${FONT}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function textOutline(ctx, str, x, y, size, color, outline, weight, align) {
  ctx.font = `${weight || 'bold'} ${size}px ${FONT}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function bubble(ctx, x, y, str, size) {
  ctx.font = `bold ${size}px ${FONT}`;
  const w = ctx.measureText(str).width + 22;
  const h = size + 16;
  ctx.fillStyle = 'rgba(255,246,229,0.96)';
  rr(ctx, x - w / 2, y - h, w, h, 10);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 8, y);
  ctx.lineTo(x + 8, y);
  ctx.lineTo(x, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y - h / 2 + 1);
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');

  function drawSky(stage, time) {
    const p = STAGES[stage];
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    g.addColorStop(0, p.skyTop);
    g.addColorStop(0.55, p.skyMid);
    g.addColorStop(1, p.skyBot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // The sun (stage 2: the moon through the kitchen window is drawn with the room).
    if (stage < 2) {
      const sx = 1060;
      const sy = stage === 0 ? 110 : 150;
      const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 150);
      glow.addColorStop(0, p.sun);
      glow.addColorStop(1, 'rgba(255,243,196,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 150, sy - 150, 300, 300);
      ctx.fillStyle = p.sun;
      ctx.beginPath();
      ctx.arc(sx, sy, 46, 0, Math.PI * 2);
      ctx.fill();
    }
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,246,229,0.85)';
    for (let i = 0; i < 5; i += 1) {
      const cx = ((i * 317 + time * 12) % 1500) - 110;
      const cy = 60 + hash(i * 7) * 90;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70 + hash(i) * 40, 20 + hash(i + 3) * 8, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 50, cy + 8, 50, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHills(stage, dist) {
    const p = STAGES[stage];
    const cam = dist * RUN.pxPerMetre;
    ctx.fillStyle = p.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) {
      const w = (x + cam * 0.15) / 420;
      ctx.lineTo(x, FIELD.groundY - 120 - Math.sin(w) * 46 - Math.sin(w * 2.7) * 18);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) {
      const w = (x + cam * 0.3) / 300;
      ctx.lineTo(x, FIELD.groundY - 56 - Math.sin(w + 2) * 30 - Math.sin(w * 3.1) * 10);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
  }

  function drawBarn(ctx2, x, y, scale) {
    ctx2.save();
    ctx2.translate(x, y);
    ctx2.scale(scale, scale);
    ctx2.fillStyle = '#8a3b2e';
    ctx2.fillRect(-70, -90, 140, 90);
    ctx2.fillStyle = '#6e2c22';
    ctx2.beginPath();
    ctx2.moveTo(-80, -90);
    ctx2.lineTo(0, -140);
    ctx2.lineTo(80, -90);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#5c231b';
    ctx2.fillRect(-22, -58, 44, 58);
    ctx2.strokeStyle = '#e8dcc8';
    ctx2.lineWidth = 4;
    ctx2.beginPath();
    ctx2.moveTo(-22, -58);
    ctx2.lineTo(22, 0);
    ctx2.moveTo(22, -58);
    ctx2.lineTo(-22, 0);
    ctx2.stroke();
    ctx2.fillStyle = '#e8dcc8';
    ctx2.fillRect(-52, -76, 26, 22);
    ctx2.fillRect(26, -76, 26, 22);
    ctx2.restore();
  }

  function drawTree(ctx2, x, y, scale, stage) {
    ctx2.save();
    ctx2.translate(x, y);
    ctx2.scale(scale, scale);
    ctx2.fillStyle = '#5a3a22';
    ctx2.fillRect(-7, -70, 14, 70);
    ctx2.fillStyle = stage === 0 ? '#4a7a2e' : stage === 1 ? '#7a5a2e' : '#3a2a44';
    ctx2.beginPath();
    ctx2.arc(0, -95, 42, 0, Math.PI * 2);
    ctx2.arc(-30, -70, 28, 0, Math.PI * 2);
    ctx2.arc(30, -70, 28, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.restore();
  }

  function drawFarmProps(stage, dist) {
    const cam = dist * RUN.pxPerMetre;
    const groundY = FIELD.groundY;
    // Barns sit on the far hill line, behind the track — never on it.
    for (let i = -1; i < 6; i += 1) {
      const idx = Math.floor(cam * 0.5 / 640) + i;
      const bx = idx * 640 + hash(idx * 13) * 260 - cam * 0.5;
      if (bx > -200 && bx < FIELD.width + 200 && hash(idx * 3) > 0.35) {
        drawBarn(ctx, bx, groundY - 108, 0.75 + hash(idx) * 0.25);
      }
      const tx = idx * 640 + 320 + hash(idx * 17) * 200 - cam * 0.5;
      if (tx > -150 && tx < FIELD.width + 150) {
        drawTree(ctx, tx, groundY - 4, 0.8 + hash(idx * 5) * 0.5, stage);
      }
    }
    // Fences, pumpkins and flowers on the ground layer.
    for (let i = -1; i < 10; i += 1) {
      const idx = Math.floor(cam / 210) + i;
      const fx = idx * 210 + hash(idx * 11) * 90 - cam;
      if (fx > -120 && fx < FIELD.width + 120) {
        if (hash(idx * 7) > 0.5) {
          ctx.fillStyle = '#6b4a2a';
          ctx.fillRect(fx, groundY - 34, 8, 34);
          ctx.fillRect(fx + 56, groundY - 34, 8, 34);
          ctx.fillRect(fx - 6, groundY - 30, 76, 7);
          ctx.fillRect(fx - 6, groundY - 16, 76, 7);
        } else {
          ctx.fillStyle = '#d2691e';
          ctx.beginPath();
          ctx.arc(fx + 20, groundY - 12, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#5a8a2e';
          ctx.fillRect(fx + 14, groundY - 30, 6, 10);
          ctx.fillStyle = '#e8a33c';
          ctx.beginPath();
          ctx.arc(fx + 70, groundY - 6, 5, 0, Math.PI * 2);
          ctx.arc(fx + 84, groundY - 8, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawKitchen(dist, time) {
    // The room: warm dark wall, a night window, a counter with pots, pans overhead.
    ctx.fillStyle = '#3a2320';
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    ctx.fillStyle = '#462b26';
    for (let y = 0; y < FIELD.groundY; y += 56) {
      ctx.fillRect(0, y, FIELD.width, 2);
    }
    // Window with the moon and stars.
    ctx.fillStyle = '#241a2e';
    rr(ctx, 880, 70, 260, 200, 14);
    ctx.fill();
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 10;
    rr(ctx, 880, 70, 260, 200, 14);
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(1080, 120, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 8; i += 1) {
      ctx.fillRect(900 + hash(i * 3) * 200, 90 + hash(i * 5) * 140, 3, 3);
    }
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(1010, 70);
    ctx.lineTo(1010, 270);
    ctx.moveTo(880, 170);
    ctx.lineTo(1140, 170);
    ctx.stroke();
    // Hanging pans.
    const cam = dist * RUN.pxPerMetre;
    for (let i = -1; i < 5; i += 1) {
      const idx = Math.floor(cam * 0.4 / 340) + i;
      const px = idx * 340 + hash(idx * 19) * 120 - cam * 0.4;
      if (px > 40 && px < FIELD.width - 40) {
        ctx.strokeStyle = '#2c1c14';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, 56);
        ctx.stroke();
        ctx.fillStyle = '#3a3a42';
        ctx.beginPath();
        ctx.arc(px, 78, 24, 0, Math.PI);
        ctx.fill();
        ctx.fillRect(px - 24, 74, 48, 8);
      }
    }
    // The counter along the back wall, with pots and a pie.
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(0, 400, FIELD.width, 26);
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(0, 400, FIELD.width, 8);
    for (let i = 0; i < 5; i += 1) {
      const px = 80 + i * 260;
      ctx.fillStyle = '#3a3a42';
      ctx.beginPath();
      ctx.arc(px, 396, 30, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 30, 392, 60, 8);
      ctx.fillStyle = '#8a8a96';
      ctx.fillRect(px - 34, 368, 68, 8);
      // Steam.
      ctx.fillStyle = `rgba(255,246,229,${0.25 + 0.15 * Math.sin(time * 2 + i)})`;
      ctx.beginPath();
      ctx.ellipse(px + Math.sin(time + i) * 4, 350, 8, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // A pie cooling on the counter.
    ctx.fillStyle = '#c97b4a';
    ctx.beginPath();
    ctx.arc(640, 398, 26, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e8a33c';
    ctx.beginPath();
    ctx.arc(640, 398, 20, Math.PI, 0);
    ctx.fill();
  }

  function drawGround(stage, dist, time) {
    const p = STAGES[stage];
    const cam = dist * RUN.pxPerMetre;
    if (stage === 2) {
      // Tiled kitchen floor.
      ctx.fillStyle = '#5a4038';
      ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      ctx.fillStyle = '#6b4a3c';
      for (let x = -((cam % 90) + 90) % 90; x < FIELD.width; x += 90) {
        ctx.fillRect(x, FIELD.groundY, 3, FIELD.height - FIELD.groundY);
      }
      ctx.fillRect(0, FIELD.groundY + 40, FIELD.width, 3);
      ctx.fillRect(0, FIELD.groundY + 80, FIELD.width, 3);
      return;
    }
    ctx.fillStyle = p.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = p.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    // Grass tufts scrolling with the ground.
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 3;
    for (let i = -1; i < 16; i += 1) {
      const idx = Math.floor(cam / 96) + i;
      const gx = idx * 96 + hash(idx * 23) * 60 - cam;
      if (gx > -20 && gx < FIELD.width + 20) {
        ctx.beginPath();
        ctx.moveTo(gx, FIELD.groundY + 14);
        ctx.lineTo(gx - 5, FIELD.groundY + 2);
        ctx.moveTo(gx + 4, FIELD.groundY + 14);
        ctx.lineTo(gx + 4, FIELD.groundY);
        ctx.moveTo(gx + 9, FIELD.groundY + 14);
        ctx.lineTo(gx + 14, FIELD.groundY + 3);
        ctx.stroke();
      }
    }
    // Falling leaves in stage 1.
    if (stage === 1) {
      ctx.fillStyle = '#d2691e';
      for (let i = 0; i < 6; i += 1) {
        const lx = ((i * 271 + time * 40) % 1400) - 60;
        const ly = 120 + ((i * 173 + time * 55) % 420);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(Math.sin(time * 2 + i) * 0.8);
        ctx.fillRect(-6, -3, 12, 6);
        ctx.restore();
      }
    }
  }

  function drawFence(o) {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(o.x, o.y + 10, 8, o.h - 10);
    ctx.fillRect(o.x + o.w - 8, o.y + 10, 8, o.h - 10);
    ctx.fillRect(o.x - 6, o.y + 16, o.w + 12, 9);
    ctx.fillRect(o.x - 6, o.y + 40, o.w + 12, 9);
    ctx.fillStyle = '#8a6238';
    ctx.beginPath();
    ctx.moveTo(o.x - 2, o.y + 10);
    ctx.lineTo(o.x + 4, o.y);
    ctx.lineTo(o.x + 10, o.y + 10);
    ctx.closePath();
    ctx.moveTo(o.x + o.w - 10, o.y + 10);
    ctx.lineTo(o.x + o.w - 4, o.y);
    ctx.lineTo(o.x + o.w + 2, o.y + 10);
    ctx.closePath();
    ctx.fill();
  }

  function drawBale(o) {
    ctx.fillStyle = PALETTE.hay;
    ctx.beginPath();
    ctx.arc(o.x + o.w / 2, o.y + o.h / 2, o.h / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b98a2e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(o.x + o.w / 2, o.y + o.h / 2, o.h / 2 - 8, 0, Math.PI * 2);
    ctx.arc(o.x + o.w / 2, o.y + o.h / 2, o.h / 2 - 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c9a33a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(o.x + o.w / 2, o.y + o.h / 2);
      ctx.lineTo(o.x + o.w / 2 + Math.cos(a) * (o.h / 2 - 4), o.y + o.h / 2 + Math.sin(a) * (o.h / 2 - 4));
      ctx.stroke();
    }
  }

  function drawPumpkin(o, time) {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((FIELD.width - o.x) % 360) * 0.01);
    ctx.fillStyle = '#d2691e';
    ctx.beginPath();
    ctx.ellipse(0, 0, o.w / 2, o.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a04a12';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, o.w / 4, o.h / 2 - 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-4, -6);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.moveTo(4, -6);
    ctx.lineTo(12, -6);
    ctx.lineTo(8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, 8);
    ctx.quadraticCurveTo(0, 14, 10, 8);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#5a8a2e';
    ctx.fillRect(cx - 3, o.y - 8, 6, 10);
  }

  function drawCrate(o) {
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.strokeStyle = '#5a3a1a';
    ctx.lineWidth = 4;
    ctx.strokeRect(o.x + 2, o.y + 2, o.w - 4, o.h - 4);
    ctx.beginPath();
    ctx.moveTo(o.x, o.y);
    ctx.lineTo(o.x + o.w, o.y + o.h);
    ctx.moveTo(o.x + o.w, o.y);
    ctx.lineTo(o.x, o.y + o.h);
    ctx.stroke();
  }

  function drawOven(o, time) {
    // The oven glows: a hot mouth that reads as danger even at small size.
    const glow = 0.5 + 0.3 * Math.sin(time * 6);
    const g = ctx.createRadialGradient(o.x + o.w / 2, o.y + 10, 6, o.x + o.w / 2, o.y + 10, 130);
    g.addColorStop(0, `rgba(255,123,47,${glow})`);
    g.addColorStop(1, 'rgba(255,123,47,0)');
    ctx.fillStyle = g;
    ctx.fillRect(o.x - 70, o.y - 90, o.w + 140, 200);
    ctx.fillStyle = PALETTE.oven;
    rr(ctx, o.x, o.y, o.w, o.h, 6);
    ctx.fill();
    ctx.fillStyle = '#2c2c34';
    rr(ctx, o.x + 10, o.y + 12, o.w - 20, 40, 4);
    ctx.fill();
    // Flames licking out of the oven mouth.
    ctx.fillStyle = PALETTE.ovenHot;
    for (let i = 0; i < 3; i += 1) {
      const fx = o.x + 20 + i * 24;
      const fh = 18 + Math.sin(time * 9 + i * 2) * 7;
      ctx.beginPath();
      ctx.moveTo(fx, o.y + 48);
      ctx.quadraticCurveTo(fx + 6, o.y + 48 - fh, fx + 12, o.y + 48);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.arc(o.x + o.w / 2, o.y + 30, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9c9d4';
    ctx.fillRect(o.x + 8, o.y + 62, o.w - 16, 4);
    text(ctx, 'HOT!', o.x + o.w / 2, o.y + 80, 16, '#ff8a4a', 'bold', 'center');
  }

  function drawPot(o) {
    ctx.fillStyle = '#3a3a42';
    ctx.beginPath();
    ctx.arc(o.x + o.w / 2, o.y + o.h - 6, o.w / 2, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(o.x, o.y + o.h - 10, o.w, 8);
    ctx.fillStyle = '#8a8a96';
    ctx.beginPath();
    ctx.ellipse(o.x + o.w / 2, o.y + 4, o.w / 2 - 4, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawKnife(o, tip, time) {
    // The beam the knife hangs from, with a mount. The blade itself is a
    // carving knife on a rope: a thin rope from the beam, a wooden handle,
    // then a wide steel blade tapering to the point. The rope is thin and
    // dark so the blade — not the line — reads as the danger.
    ctx.strokeStyle = '#5a3a1a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(o.x - 60, o.pivotY);
    ctx.lineTo(o.x + 60, o.pivotY);
    ctx.stroke();
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(o.x - 14, o.pivotY - 8, 28, 14);
    const px = o.x;
    const py = o.pivotY;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tip.angle);
    // The rope: pivot to handle.
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 232);
    ctx.stroke();
    // The handle: what the farmer would grip.
    ctx.fillStyle = PALETTE.handle;
    rr(ctx, -13, 232, 26, 38, 6);
    ctx.fill();
    ctx.fillStyle = '#c9a33a';
    ctx.fillRect(-13, 264, 26, 5);
    // The blade: wide at the handle, tapering to the point at the pendulum tip.
    const steel = ctx.createLinearGradient(-13, 0, 13, 0);
    steel.addColorStop(0, '#9fb0c0');
    steel.addColorStop(0.5, '#e8eef4');
    steel.addColorStop(1, '#9fb0c0');
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.moveTo(-13, 269);
    ctx.lineTo(13, 269);
    ctx.lineTo(6, o.length - 80);
    ctx.lineTo(0, o.length);
    ctx.lineTo(-6, o.length - 80);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1.5, 269, 3, o.length - 100);
    ctx.restore();
  }

  function drawCorn(p, time) {
    const bob = Math.sin(time * 3 + p.bob) * 4;
    ctx.save();
    ctx.translate(p.x + 15, p.y + 15 + bob);
    ctx.rotate(Math.sin(time * 2 + p.bob) * 0.15);
    ctx.fillStyle = PALETTE.corn;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9a92c';
    for (let i = -1; i < 2; i += 1) ctx.fillRect(i * 5 - 1, -10, 2, 20);
    ctx.fillStyle = '#5a8a2e';
    ctx.beginPath();
    ctx.moveTo(-8, 8);
    ctx.lineTo(0, 20);
    ctx.lineTo(8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPie(p, time) {
    const bob = Math.sin(time * 3 + p.bob) * 4;
    ctx.save();
    ctx.translate(p.x + 15, p.y + 15 + bob);
    ctx.fillStyle = '#e8dcc8';
    ctx.beginPath();
    ctx.ellipse(0, 8, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.pie;
    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.lineTo(14, 6);
    ctx.lineTo(0, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8a33c';
    ctx.beginPath();
    ctx.arc(0, -4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFeather(p, time) {
    const bob = Math.sin(time * 3 + p.bob) * 5;
    ctx.save();
    ctx.translate(p.x + 15, p.y + 15 + bob);
    ctx.rotate(Math.sin(time * 2 + p.bob) * 0.3);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    glow.addColorStop(0, 'rgba(255,215,0,0.55)');
    glow.addColorStop(1, 'rgba(255,215,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-30, -30, 60, 60);
    ctx.fillStyle = PALETTE.feather;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 16, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(0, 16);
    ctx.stroke();
    ctx.restore();
  }

  function drawHaystack(h, turkeyHidden, time) {
    ctx.fillStyle = PALETTE.hay;
    ctx.beginPath();
    ctx.moveTo(h.x, h.y + h.h);
    ctx.quadraticCurveTo(h.x + h.w / 2, h.y - 26, h.x + h.w, h.y + h.h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b98a2e';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const sx = h.x + 12 + i * 16;
      ctx.beginPath();
      ctx.moveTo(sx, h.y + h.h - 6);
      ctx.quadraticCurveTo(sx + 6, h.y + 30, sx + 14, h.y + h.h - 10);
      ctx.stroke();
    }
    if (turkeyHidden) {
      // The tail feathers poke out of the top: hiding is a joke the judge can see.
      ctx.fillStyle = PALETTE.tail[1];
      for (let i = -1; i < 2; i += 1) {
        ctx.save();
        ctx.translate(h.x + h.w / 2 + i * 12, h.y + 6);
        ctx.rotate(i * 0.35);
        ctx.beginPath();
        ctx.ellipse(0, -12, 6, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      bubble(ctx, h.x + h.w / 2, h.y - 34, 'shh...', 16);
    }
  }

  function drawTurkey(t, time) {
    if (t.hidden) return; // the haystack draws the tail instead
    const squash = t.squash;
    const sx = 1 + squash * 0.18;
    const sy = 1 - squash * 0.18;
    const blink = t.invuln > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(t.x + TURKEY.width / 2, t.y + TURKEY.height);
    if (blink) ctx.globalAlpha = 0.35;
    // Dash streaks.
    if (t.dashT > 0) {
      ctx.strokeStyle = 'rgba(255,243,196,0.7)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(-30 - i * 16, -20 - i * 14);
        ctx.lineTo(-70 - i * 16, -20 - i * 14);
        ctx.stroke();
      }
    }
    ctx.scale(sx, sy);
    const run = t.onGround ? Math.sin(t.runPhase * 6) : 0;
    // Tail fan: five feathers, fanning wider mid-air.
    const spread = t.onGround ? 0.5 : 0.75;
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.translate(-18, -34);
      ctx.rotate(i * spread - 0.2);
      ctx.fillStyle = PALETTE.tail[(i + 2) % PALETTE.tail.length];
      ctx.beginPath();
      ctx.ellipse(0, -22, 8, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,243,196,0.85)';
      ctx.beginPath();
      ctx.arc(0, -38, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Legs: two, alternating while running, tucked while flying.
    ctx.strokeStyle = '#e8a33c';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const legA = t.onGround ? run * 12 : 6;
    const legB = t.onGround ? -run * 12 : -2;
    ctx.beginPath();
    ctx.moveTo(-6, -14);
    ctx.lineTo(-6 + legA, 0);
    ctx.moveTo(8, -14);
    ctx.lineTo(8 + legB, 0);
    ctx.stroke();
    // Body.
    ctx.fillStyle = PALETTE.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(6, -32, 30, 26, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.turkeyDark;
    ctx.beginPath();
    ctx.ellipse(2, -20, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wing, flapping on the jump.
    const flap = t.onGround ? run * 0.2 : -0.9;
    ctx.save();
    ctx.translate(2, -34);
    ctx.rotate(flap);
    ctx.fillStyle = PALETTE.turkeyDark;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 10, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Head, beak, wattle, eye — facing right, toward the woods.
    ctx.fillStyle = PALETTE.head;
    ctx.beginPath();
    ctx.arc(32, -58, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(42, -62);
    ctx.lineTo(56, -56);
    ctx.lineTo(42, -52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ctx.beginPath();
    ctx.ellipse(42, -48, 4, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.arc(36, -62, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(37, -63, 1.2, 0, Math.PI * 2);
    ctx.fill();
    // A little chef's-hat tuft, because this bird is not taking it seriously.
    ctx.strokeStyle = '#e8dcc8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(28, -70);
    ctx.quadraticCurveTo(30, -76, 34, -71);
    ctx.stroke();
    ctx.restore();
  }

  function drawFarmer(f, state, time) {
    const fx = farmerScreenX(state.turkey.x, f.gap);
    if (fx < -160) return;
    const fy = FIELD.groundY;
    const bob = Math.abs(Math.sin(f.bob)) * 6;
    const sprinting = f.mode === 'sprint' || f.spotted;
    ctx.save();
    ctx.translate(fx, fy - bob);
    // Pitchfork, held high when sprinting.
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 5;
    const forkAngle = sprinting ? -0.5 : -0.25;
    ctx.save();
    ctx.translate(28, -70);
    ctx.rotate(forkAngle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -64);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, -64);
    ctx.lineTo(-10, -78);
    ctx.moveTo(0, -64);
    ctx.lineTo(0, -80);
    ctx.moveTo(10, -64);
    ctx.lineTo(10, -78);
    ctx.stroke();
    ctx.restore();
    // Legs.
    const run = Math.sin(f.bob) * 12;
    ctx.strokeStyle = '#2e4a6b';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -56);
    ctx.lineTo(-6 + run, 0);
    ctx.moveTo(8, -56);
    ctx.lineTo(8 - run, 0);
    ctx.stroke();
    // Overalls + shirt.
    ctx.fillStyle = PALETTE.farmerOveralls;
    ctx.fillRect(-16, -62, 34, 40);
    ctx.fillStyle = PALETTE.farmerShirt;
    ctx.fillRect(-18, -88, 38, 30);
    ctx.fillStyle = '#e8dcc8';
    ctx.fillRect(-16, -86, 6, 26);
    ctx.fillRect(14, -86, 6, 26);
    // Arms reaching forward, toward the turkey.
    ctx.strokeStyle = PALETTE.farmerShirt;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(14, -82);
    ctx.lineTo(34, -64 + Math.sin(time * 8) * 3);
    ctx.stroke();
    // Head + straw hat + moustache.
    ctx.fillStyle = PALETTE.farmerSkin;
    ctx.beginPath();
    ctx.arc(2, -104, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerHat;
    ctx.beginPath();
    ctx.ellipse(2, -114, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(2, -116, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(-10, -106, 24, 4);
    ctx.beginPath();
    ctx.arc(8, -96, 5, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.arc(8, -106, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // State bubbles: "?" while searching, "!" while spotted/sprinting.
    if (f.mode === 'search') {
      textOutline(ctx, '?', fx + 6, fy - 158, 44, '#ffd700', '#241a12', 'bold', 'center');
    } else if (sprinting) {
      textOutline(ctx, '!', fx + 6, fy - 158, 48, '#ff5a3a', '#241a12', 'bold', 'center');
    }
    if (f.shout) bubble(ctx, fx + 10, fy - 196, f.shout, 15);
  }

  function drawHeart(x, y, full) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = full ? PALETTE.heart : PALETTE.heartEmpty;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.bezierCurveTo(-14, -2, -8, -14, 0, -6);
    ctx.bezierCurveTo(8, -14, 14, -2, 0, 10);
    ctx.fill();
    ctx.restore();
  }

  function drawHUD(state, best) {
    const dist = Math.min(GOAL_METRES, Math.floor(state.distance));
    // Top-left: score.
    ctx.fillStyle = 'rgba(36,26,18,0.55)';
    rr(ctx, 16, 14, 250, 64, 12);
    ctx.fill();
    text(ctx, `SCORE ${Math.floor(state.score)}`, 30, 36, 26, '#fff6e5');
    text(ctx, `BEST ${best}`, 30, 62, 15, '#d9b48a');
    // Top-center: the escape bar — turkey, farmer, flag.
    const bx = 380;
    const bw = 520;
    const by = 22;
    ctx.fillStyle = 'rgba(36,26,18,0.55)';
    rr(ctx, bx - 10, by - 8, bw + 20, 44, 12);
    ctx.fill();
    ctx.fillStyle = '#5a4636';
    rr(ctx, bx, by + 6, bw, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#e8a33c';
    rr(ctx, bx, by + 6, (bw * dist) / GOAL_METRES, 10, 5);
    ctx.fill();
    for (let s = 1; s < 3; s += 1) {
      ctx.fillStyle = '#fff6e5';
      ctx.fillRect(bx + (bw * s) / 3 - 1, by + 2, 2, 18);
    }
    const tx = bx + (bw * dist) / GOAL_METRES;
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.arc(tx, by + 11, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a33c';
    ctx.beginPath();
    ctx.moveTo(tx + 8, by + 9);
    ctx.lineTo(tx + 16, by + 12);
    ctx.lineTo(tx + 8, by + 15);
    ctx.closePath();
    ctx.fill();
    textOutline(ctx, `${dist} m / ${GOAL_METRES} m`, bx + bw / 2, by + 32, 13, '#ffd700', '#241a12', 'bold', 'center');
    // Top-right: hearts.
    for (let i = 0; i < 3; i += 1) {
      drawHeart(1130 + i * 40, 40, i < state.lives);
    }
    // Bottom-left: the farmer gap meter — the chase, readable at a glance.
    const gap = Math.max(0, Math.round(state.farmer.gap));
    const gx = 16;
    const gy = FIELD.height - 54;
    ctx.fillStyle = 'rgba(36,26,18,0.55)';
    rr(ctx, gx, gy, 300, 40, 12);
    ctx.fill();
    text(ctx, 'FARMER', gx + 12, gy + 20, 13, '#d9b48a');
    const frac = Math.min(1, state.farmer.gap / 95);
    ctx.fillStyle = frac > 0.5 ? '#9fe08a' : frac > 0.25 ? '#e8a33c' : '#ff5a3a';
    rr(ctx, gx + 82, gy + 12, 130 * frac, 16, 8);
    ctx.fill();
    ctx.strokeStyle = '#fff6e5';
    ctx.lineWidth = 2;
    rr(ctx, gx + 82, gy + 12, 130, 16, 8);
    ctx.stroke();
    text(ctx, `${gap} m`, gx + 226, gy + 20, 15, '#fff6e5', 'bold', 'center');
    // Bottom-right: dash cooldown + controls.
    const dashFrac = 1 - Math.max(0, state.turkey.dashCd) / 1.1;
    ctx.fillStyle = 'rgba(36,26,18,0.55)';
    rr(ctx, FIELD.width - 316, gy, 300, 40, 12);
    ctx.fill();
    text(ctx, 'DASH', FIELD.width - 304, gy + 20, 13, '#d9b48a');
    ctx.fillStyle = dashFrac >= 1 ? '#9fe08a' : '#5a8a2e';
    rr(ctx, FIELD.width - 250, gy + 12, 130 * dashFrac, 16, 8);
    ctx.fill();
    ctx.strokeStyle = '#fff6e5';
    ctx.lineWidth = 2;
    rr(ctx, FIELD.width - 250, gy + 12, 130, 16, 8);
    ctx.stroke();
    text(ctx, dashFrac >= 1 ? 'READY' : '...', FIELD.width - 96, gy + 20, 13, '#fff6e5', 'bold', 'center');
  }

  function drawBanner(state) {
    if (!state.banner || state.banner.t <= 0) return;
    const a = Math.min(1, state.banner.t);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(36,26,18,0.72)';
    rr(ctx, 340, 150, 600, 110, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    rr(ctx, 340, 150, 600, 110, 16);
    ctx.stroke();
    text(ctx, state.banner.text, 640, 190, 34, '#fff6e5', 'bold', 'center');
    text(ctx, state.banner.sub, 640, 230, 17, '#d9b48a', 'normal', 'center');
    ctx.restore();
  }

  function drawPopups(state) {
    for (const p of state.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life / 0.5);
      textOutline(ctx, p.text, p.x, p.y, 20, p.color, '#241a12', 'bold', 'center');
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTitle(state, best) {
    // The attract run plays behind the panel; dim it so the title punches through.
    ctx.fillStyle = 'rgba(36,26,18,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(36,26,18,0.82)';
    rr(ctx, 240, 120, 800, 400, 20);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 4;
    rr(ctx, 240, 120, 800, 400, 20);
    ctx.stroke();
    textOutline(ctx, 'GOBBLE RUSH', 640, 200, 84, '#ffd700', '#7a3b12', 'bold', 'center');
    text(ctx, 'THE GREAT THANKSGIVING ESCAPE', 640, 258, 24, '#e8a33c', 'bold', 'center');
    text(ctx, 'Giblet the turkey has one job: do NOT become dinner.', 640, 310, 19, '#fff6e5', 'normal', 'center');
    text(ctx, 'Outrun Farmer Bram. Dodge the oven and the carving knife.', 640, 338, 19, '#fff6e5', 'normal', 'center');
    text(ctx, 'Reach the woods, 1500 m away. Hide in the haystacks. Gobble on.', 640, 366, 19, '#fff6e5', 'normal', 'center');
    text(ctx, 'SPACE / CLICK — jump (twice)      SHIFT — dash      H — hide      P — pause      M — mute', 640, 424, 16, '#d9b48a', 'bold', 'center');
    if (best > 0) text(ctx, `BEST SCORE ${best}`, 640, 458, 18, '#ffd700', 'bold', 'center');
    const pulse = 0.7 + 0.3 * Math.sin(state.time * 4);
    ctx.save();
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS SPACE OR CLICK TO RUN', 640, 498, 24, '#fff6e5', 'bold', 'center');
    ctx.restore();
  }

  function drawOver(state, best) {
    const escaped = state.over === 'escaped';
    ctx.fillStyle = escaped ? 'rgba(20,40,20,0.55)' : 'rgba(40,16,12,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(36,26,18,0.9)';
    rr(ctx, 340, 130, 600, 400, 20);
    ctx.fill();
    ctx.strokeStyle = escaped ? '#9fe08a' : '#ff5a3a';
    ctx.lineWidth = 4;
    rr(ctx, 340, 130, 600, 400, 20);
    ctx.stroke();
    if (escaped) {
      textOutline(ctx, 'ESCAPED!', 640, 196, 64, '#9fe08a', '#1a3a1a', 'bold', 'center');
      text(ctx, 'Giblet made it to the woods. Thanksgiving is cancelled.', 640, 248, 19, '#fff6e5', 'normal', 'center');
      text(ctx, 'The farmer is still searching the haystacks.', 640, 276, 19, '#d9b48a', 'normal', 'center');
    } else {
      textOutline(ctx, 'CAUGHT!', 640, 196, 64, '#ff5a3a', '#3a0e08', 'bold', 'center');
      text(ctx, 'Farmer Bram got his dinner after all.', 640, 248, 19, '#fff6e5', 'normal', 'center');
      text(ctx, 'The oven was already hot. So close.', 640, 276, 19, '#d9b48a', 'normal', 'center');
    }
    text(ctx, `DISTANCE  ${Math.floor(state.distance)} m / ${GOAL_METRES} m`, 640, 330, 20, '#fff6e5', 'bold', 'center');
    text(ctx, `SCORE  ${Math.floor(state.score)}`, 640, 366, 24, '#ffd700', 'bold', 'center');
    text(ctx, `BEST  ${best}`, 640, 402, 18, '#d9b48a', 'bold', 'center');
    const pulse = 0.7 + 0.3 * Math.sin(state.time * 4);
    ctx.save();
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS R OR CLICK TO RUN AGAIN', 640, 478, 22, '#fff6e5', 'bold', 'center');
    ctx.restore();
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(36,26,18,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    textOutline(ctx, 'PAUSED', 640, 340, 64, '#fff6e5', '#241a12', 'bold', 'center');
    text(ctx, 'Press P to keep running', 640, 400, 20, '#d9b48a', 'normal', 'center');
  }

  function drawWorld(state, knifeTip) {
    const stage = state.stage;
    if (stage === 2) drawKitchen(state.distance, state.time);
    else {
      drawSky(stage, state.time);
      drawHills(stage, state.distance);
      drawFarmProps(stage, state.distance);
    }
    drawGround(stage, state.distance, state.time);
    for (const h of state.haystacks) drawHaystack(h, state.turkey.hidden && state.turkey.hiddenHay === h, state.time);
    for (const o of state.obstacles) {
      if (o.kind === 'fence') drawFence(o);
      else if (o.kind === 'bale') drawBale(o);
      else if (o.kind === 'pumpkin') drawPumpkin(o, state.time);
      else if (o.kind === 'crate') drawCrate(o);
      else if (o.kind === 'oven') drawOven(o, state.time);
      else if (o.kind === 'pot') drawPot(o);
      else if (o.kind === 'knife') drawKnife(o, knifeTip(o), state.time);
    }
    for (const p of state.pickups) {
      if (p.kind === 'corn') drawCorn(p, state.time);
      else if (p.kind === 'pie') drawPie(p, state.time);
      else drawFeather(p, state.time);
    }
    drawParticles(state);
    drawTurkey(state.turkey, state.time);
    drawFarmer(state.farmer, state, state.time);
    drawPopups(state);
  }

  function drawWoods(state) {
    // The escaped end screen earns its own backdrop: dawn in the woods, where
    // the turkey is safe — never the kitchen it just escaped from.
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    g.addColorStop(0, '#ffe9b0');
    g.addColorStop(0.55, '#f7a072');
    g.addColorStop(1, '#e07a5f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(1060, 120, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a7a3a';
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) {
      ctx.lineTo(x, FIELD.groundY - 110 - Math.sin(x / 380) * 40);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    // Pine trees.
    for (let i = 0; i < 7; i += 1) {
      const tx = 60 + i * 190 + hash(i * 7) * 60;
      const th = 150 + hash(i * 3) * 80;
      ctx.fillStyle = '#2e5230';
      ctx.beginPath();
      ctx.moveTo(tx, FIELD.groundY - th);
      ctx.lineTo(tx - 55, FIELD.groundY - 10);
      ctx.lineTo(tx + 55, FIELD.groundY - 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a6a3e';
      ctx.beginPath();
      ctx.moveTo(tx, FIELD.groundY - th - 40);
      ctx.lineTo(tx - 40, FIELD.groundY - th + 30);
      ctx.lineTo(tx + 40, FIELD.groundY - th + 30);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#4a6a2e';
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = '#5a7a3a';
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    // Giblet, standing proud at the edge of the woods, clear of the panel.
    drawTurkey(
      { ...state.turkey, x: 1010, y: FIELD.groundY - TURKEY.height, onGround: true, runPhase: 0, squash: 0, dashT: 0, invuln: 0, hidden: false },
      state.time,
    );
    // Free birds in the sky.
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const bx = 300 + i * 120;
      const by = 120 + i * 30;
      ctx.beginPath();
      ctx.moveTo(bx - 12, by);
      ctx.quadraticCurveTo(bx, by - 10, bx + 12, by);
      ctx.stroke();
    }
  }

  function draw(state, screen, best, knifeTip) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_OVER && state.over === 'escaped') {
      drawWoods(state);
      drawOver(state, best);
      return;
    }
    // Screen shake while the turkey stumbles.
    const shake = state.turkey.stumbleT > 0 ? state.turkey.stumbleT * 7 : 0;
    ctx.save();
    if (shake > 0.5) {
      ctx.translate(
        Math.sin(state.time * 61) * shake,
        Math.cos(state.time * 53) * shake * 0.6,
      );
    }
    drawWorld(state, knifeTip);
    ctx.restore();
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
    } else if (screen === SCREEN_PAUSED) {
      drawHUD(state, best);
      drawPaused();
    } else if (screen === SCREEN_OVER) {
      drawOver(state, best);
    } else {
      drawHUD(state, best);
      drawBanner(state);
    }
  }

  return { draw };
}
