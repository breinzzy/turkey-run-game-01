// Gobble Rush — The Great Thanksgiving Escape (Node 22, standard library only).
// The game is this directory's game/ folder, plain static files a desktop
// browser loads offline (game/index.html and its ES modules, Three.js vendored
// under game/vendor/, no network request), and the program hands it in. It
// copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// The game: Giblet the turkey outruns Farmer Bram down a plank bridge over
// green water, through the red barn and the kitchen at night — a third-person
// view from behind the bird. Steer between three lanes (A/D), jump and glide
// (Space, hold to glide), dash (Shift), hide in haystacks (S), and drop smoke
// (F, 3 a run) to shake the farmer; dodge fences, bales, rolling pumpkins,
// crates, ovens, pots and swinging carving knives; collect corn, pie and
// golden feathers; reach the woods 1500 m away before the farmer's gap closes
// to zero. Three modes on the title (HARVEST / FEAST / ROAST), four zones,
// seven named legs, a pick-1-of-3 trick at each stage gate, 12 feats on the
// debrief recorder, a visible farmer AI (chase / search / spotted sprint /
// kitchen corner), near-miss bonuses, synthesized WebAudio sound, and title,
// HUD, trick, caught and escaped screens — all rendered in 3D (Three.js r160)
// with a dense HUD.
//
// Screenshots (screenshots/, the first by name is the cover) are real renders
// of the game's own code, staged by game/src/shots.js and captured headless:
//   1-title.jpg    ?shot=title&seed=123
//   2-farm.jpg     ?shot=farm&seed=123
//   3-kitchen.jpg  ?shot=kitchen&seed=123
//   4-escaped.jpg  ?shot=escaped&seed=123
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
