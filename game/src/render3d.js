// Gobble Rush — the 3D renderer: a Three.js third-person view of the same
// simulation. The camera rides low behind the turkey, so the bird is big in
// frame and the track runs away ahead of it — a wooden plank bridge over
// green water in the farmyard, a red barn, the kitchen at night, the woods
// at the end. The sim still thinks in 2D pixels (the turkey fixed at x=300,
// the world scrolling past); this file maps those pixels onto the track:
// sim x becomes distance down the bridge, sim height becomes world height,
// and the lateral axis carries the three lanes. Three.js itself is vendored
// at game/vendor/three.module.min.js (the dossier lists it, never shows it
// as source), loaded through the page's import map.
//
// One clear job: turn state into a rendered frame. It never changes the sim.
import * as THREE from 'three';
import { FIELD, LEGS, LEG_COUNT, LEG_LENGTH, PALETTE, RUN, TURKEY } from './config.js';
import {
  KIND_BALE,
  KIND_CORN,
  KIND_CRATE,
  KIND_FEATHER,
  KIND_FENCE,
  KIND_HAYSTACK,
  KIND_KNIFE,
  KIND_OVEN,
  KIND_PIE,
  KIND_POT,
  KIND_PUMPKIN,
} from './world.js';

/** World units per sim pixel: the turkey is 76 px tall, about 1.5 units. */
const PX = 50;

const ENVS = [
  {
    key: 'farm', sky: 0x8fd0f0, ground: 0x3f8a6e, path: 0x9c6b30,
    light: 0xfff3c4, lightI: 1.3, hemiI: 0.95, hemiSky: 0xbfe3f5, hemiGround: 0x3f8a6e, sun: 0xfff3c4, wall: false,
  },
  {
    key: 'barn', sky: 0xb0715e, ground: 0x8a6a3a, path: 0x7a5a30,
    light: 0xffd9a0, lightI: 1.1, hemiI: 0.9, hemiSky: 0xd98a6e, hemiGround: 0x8a6a3a, sun: 0xffd9a0, wall: false,
  },
  {
    key: 'kitchen', sky: 0x2b2a4a, ground: 0x4a3a30, path: 0x4a3a2e,
    light: 0xffb347, lightI: 1.0, hemiI: 1.4, hemiSky: 0x8a7a9e, hemiGround: 0x4a3a30, sun: 0xffb347, wall: true,
  },
];
const WOODS = {
  key: 'woods', sky: 0xa8d8e8, ground: 0x5a8a3e, path: 0x9c6b30,
  light: 0xfff3c4, lightI: 1.3, hemiI: 0.95, hemiSky: 0xcfeef5, hemiGround: 0x5a8a3e, sun: 0xfff3c4, wall: false,
};

/** A deterministic hash of an integer, for decor that must look the same every run. */
function hash(n) {
  let x = (Math.imul(n | 0, 2654435761) ^ 0x9e3779b9) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 2246822519) >>> 0;
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
}

const MATS = new Map();
function mat(color, opts = {}) {
  const key = `${color}|${opts.emissive || ''}|${opts.emissiveIntensity || ''}`;
  if (!MATS.has(key)) MATS.set(key, new THREE.MeshLambertMaterial({ color, ...opts }));
  return MATS.get(key);
}
function hex(css) {
  return Number.parseInt(css.slice(1), 16);
}

/** A canvas texture with one line of text: leg-gate banners and the oven door. */
function textTexture(lines, bg, fg, w = 512, h = 96, fontSize = 44) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = fg;
  g.font = `bold ${fontSize}px "Trebuchet MS", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(lines, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- models

function makeTurkey() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 16), mat(hex(PALETTE.turkeyBody)));
  body.scale.set(1.1, 0.95, 0.8);
  body.position.y = 0.75;
  g.add(body);
  // The tail fan: five flattened cones fanned up behind the body.
  const tail = new THREE.Group();
  PALETTE.tail.forEach((color, i) => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.95, 4), mat(hex(color)));
    f.scale.z = 0.3;
    const a = -0.9 + i * 0.45;
    f.position.set(-0.5 - Math.abs(a) * 0.12, 1.15 + (0.9 - Math.abs(a)) * 0.35, 0);
    f.rotation.z = a;
    tail.add(f);
  });
  g.add(tail);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), mat(hex(PALETTE.head)));
  head.position.set(0.55, 1.35, 0);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 8), mat(hex(PALETTE.beak)));
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.88, 1.32, 0);
  g.add(beak);
  const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat(hex(PALETTE.wattle)));
  wattle.position.set(0.78, 1.16, 0);
  g.add(wattle);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mat(0xffffff));
    eye.position.set(0.68, 1.44, s * 0.24);
    g.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), mat(0x1a1a1a));
    pupil.position.set(0.73, 1.44, s * 0.29);
    g.add(pupil);
  }
  const wings = [];
  for (const s of [1, -1]) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), mat(hex(PALETTE.turkeyDark)));
    w.scale.set(1.4, 1, 0.35);
    w.position.set(0.05, 0.85, s * 0.42);
    g.add(w);
    wings.push(w);
  }
  const legs = [];
  for (const s of [1, -1]) {
    const geo = new THREE.CylinderGeometry(0.05, 0.05, 0.45, 8);
    geo.translate(0, -0.22, 0);
    const leg = new THREE.Mesh(geo, mat(hex(PALETTE.beak)));
    leg.position.set(0.1 * s, 0.45, s * 0.16);
    g.add(leg);
    legs.push(leg);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = { wings, legs, tail };
  return g;
}

function makeFarmer() {
  const g = new THREE.Group();
  const legs = [];
  for (const s of [1, -1]) {
    const geo = new THREE.CylinderGeometry(0.09, 0.09, 0.8, 8);
    geo.translate(0, -0.4, 0);
    const leg = new THREE.Mesh(geo, mat(hex(PALETTE.farmerOveralls)));
    leg.position.set(0, 0.8, s * 0.14);
    g.add(leg);
    legs.push(leg);
  }
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.9, 12), mat(hex(PALETTE.farmerOveralls)));
  torso.position.y = 1.25;
  g.add(torso);
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.4, 0.5), mat(0xb04030));
  shirt.position.y = 1.62;
  g.add(shirt);
  const arms = [];
  for (const s of [1, -1]) {
    const geo = new THREE.CylinderGeometry(0.08, 0.08, 0.7, 8);
    geo.translate(0, -0.35, 0);
    const arm = new THREE.Mesh(geo, mat(0xb04030));
    arm.position.set(0, 1.75, s * 0.5);
    g.add(arm);
    arms.push(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), mat(hex(PALETTE.farmerSkin)));
  head.position.y = 2.05;
  g.add(head);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mat(hex(PALETTE.farmerSkin)));
  nose.position.set(0.3, 2.02, 0);
  g.add(nose);
  const moustache = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.3), mat(0x5a3a22));
  moustache.position.set(0.3, 1.9, 0);
  g.add(moustache);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mat(0x1a1a1a));
    eye.position.set(0.26, 2.12, s * 0.14);
    g.add(eye);
  }
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 16), mat(hex(PALETTE.farmerHat)));
  brim.position.y = 2.28;
  g.add(brim);
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.28, 12), mat(hex(PALETTE.farmerHat)));
  dome.position.y = 2.42;
  g.add(dome);
  // The pitchfork, held up in his right hand.
  const fork = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 8), mat(0x8a6a3a));
  fork.add(shaft);
  for (let i = -1; i <= 1; i += 1) {
    const prong = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.3, 6), mat(0xdfe5ec));
    prong.position.set(i * 0.12, 1.0, 0);
    fork.add(prong);
  }
  fork.position.set(0.15, 1.1, 0.55);
  fork.rotation.z = -0.15;
  g.add(fork);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = { legs, arms, head };
  return g;
}

function makeHen() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), mat(0xf5f0e6));
  body.scale.set(1.1, 0.9, 0.85);
  body.position.y = 0.3;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), mat(0xf5f0e6));
  head.position.set(0.3, 0.62, 0);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), mat(hex(PALETTE.beak)));
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.48, 0.6, 0);
  g.add(beak);
  for (let i = 0; i < 3; i += 1) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), mat(hex(PALETTE.wattle)));
    c.position.set(0.28 + i * 0.06, 0.8, 0);
    g.add(c);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function makeObstacleModel(kind) {
  const g = new THREE.Group();
  if (kind === KIND_FENCE) {
    // The fence spans the lane (the z axis), facing the camera.
    g.add(box(0.1, 1.48, 0.1, 0x8a6a3a, 0, 0.74, -0.2));
    g.add(box(0.1, 1.48, 0.1, 0x8a6a3a, 0, 0.74, 0.2));
    g.add(box(0.06, 0.09, 0.52, 0x6b4e28, 0, 0.6, 0));
    g.add(box(0.06, 0.09, 0.52, 0x6b4e28, 0, 1.1, 0));
  } else if (kind === KIND_BALE) {
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.0, 14), mat(0xd9a441));
    bale.rotation.x = Math.PI / 2;
    bale.position.y = 0.58;
    bale.castShadow = true;
    g.add(bale);
    for (const z of [-0.3, 0.3]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.59, 0.59, 0.06, 14), mat(0x8a6a2a));
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.58, z);
      g.add(band);
    }
  } else if (kind === KIND_PUMPKIN) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), mat(0xe8722a));
    p.scale.y = 0.85;
    p.position.y = 0.42;
    p.castShadow = true;
    g.add(p);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 8), mat(0x5c8a3a));
    stem.position.y = 0.9;
    g.add(stem);
    g.userData.roll = true;
  } else if (kind === KIND_CRATE) {
    g.add(box(1.32, 1.32, 1.1, 0xa8763e, 0, 0.66, 0));
    g.add(box(1.36, 0.1, 1.14, 0x7a5426, 0, 1.28, 0));
    g.add(box(1.36, 0.1, 1.14, 0x7a5426, 0, 0.08, 0));
    g.add(box(0.1, 1.32, 1.14, 0x7a5426, -0.62, 0.66, 0));
    g.add(box(0.1, 1.32, 1.14, 0x7a5426, 0.62, 0.66, 0));
  } else if (kind === KIND_OVEN) {
    g.add(box(1.76, 1.84, 1.2, 0x4a4a52, 0, 0.92, -0.4));
    const doorTex = textTexture('HOT!', '#3a1c10', '#ffb347', 128, 128);
    const door = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 1.1),
      new THREE.MeshLambertMaterial({ map: doorTex, emissive: 0xff7b2f, emissiveIntensity: 0.9, emissiveMap: doorTex }),
    );
    door.position.set(0, 0.85, 0.21);
    g.add(door);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.7, 10), mat(0x3a3a42));
    chimney.position.set(-0.5, 2.1, -0.4);
    chimney.castShadow = true;
    g.add(chimney);
    for (let i = 0; i < 3; i += 1) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mat(0xdfe5ec));
      knob.position.set(-0.4 + i * 0.4, 1.62, 0.21);
      g.add(knob);
    }
    // The door faces the approaching turkey (-x), not the side.
    g.rotation.y = -Math.PI / 2;
  } else if (kind === KIND_POT) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.55, 0.92, 14), mat(0x3a3a42));
    pot.position.y = 0.46;
    pot.castShadow = true;
    g.add(pot);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.1, 14), mat(0x2a2a32));
    lid.position.y = 0.95;
    g.add(lid);
  } else if (kind === KIND_KNIFE) {
    // A pendulum: rope from the pivot (the group's origin) down to the blade.
    // The blade swings across the track (the z axis) and its flat face points
    // at the camera, so the sweep reads at a glance.
    const ropeGeo = new THREE.CylinderGeometry(0.03, 0.03, 8, 6);
    ropeGeo.translate(0, -4, 0);
    const rope = new THREE.Mesh(ropeGeo, mat(0x8a6a3a));
    g.add(rope);
    g.add(box(0.12, 0.2, 0.5, hex(PALETTE.handle), 0, -8.1, 0));
    // The blade catches a little light of its own, so it reads at a glance.
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 1.7, 0.3),
      new THREE.MeshLambertMaterial({ color: hex(PALETTE.knife), emissive: 0x777777, emissiveIntensity: 0.5 }),
    );
    blade.position.set(0, -9.05, 0);
    blade.castShadow = true;
    g.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 4), mat(hex(PALETTE.knife)));
    tip.rotation.x = Math.PI;
    tip.scale.x = 0.2;
    tip.position.set(0, -10.1, 0);
    g.add(tip);
  } else if (kind === KIND_HAYSTACK) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.68, 12), mat(hex(PALETTE.hay)));
    cone.position.y = 0.84;
    cone.castShadow = true;
    g.add(cone);
    for (let i = 0; i < 3; i += 1) {
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), mat(0xc9a227));
      straw.position.set(-0.2 + i * 0.2, 1.75, 0);
      straw.rotation.z = -0.3 + i * 0.3;
      g.add(straw);
    }
  }
  return g;
}

function makePickupModel(kind) {
  const g = new THREE.Group();
  if (kind === KIND_CORN) {
    const cob = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 10), mat(hex(PALETTE.corn)));
    g.add(cob);
    for (const s of [-1, 1]) {
      const husk = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 6), mat(0x5c8a3a));
      husk.position.set(s * 0.14, -0.3, 0);
      husk.rotation.z = s * 0.5;
      g.add(husk);
    }
  } else if (kind === KIND_PIE) {
    const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 14), mat(hex(PALETTE.pie)));
    g.add(pie);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), mat(0xd94f3d));
    top.scale.y = 0.4;
    top.position.y = 0.1;
    g.add(top);
  } else if (kind === KIND_FEATHER) {
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.65, 6),
      new THREE.MeshLambertMaterial({ color: hex(PALETTE.feather), emissive: 0xaa8800, emissiveIntensity: 0.7 }),
    );
    f.scale.z = 0.35;
    g.add(f);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function makeGate(legIdx) {
  // The gate stands across the track: two posts at the bridge's edges, a
  // banner facing the approaching turkey, Henrietta perched on top.
  const g = new THREE.Group();
  const isFinish = legIdx === LEG_COUNT;
  const label = isFinish ? 'THE WOODS — ESCAPE!' : LEGS[legIdx].name;
  g.add(box(0.14, 3.2, 0.14, 0x5a3a22, 0, 1.6, -1.9));
  g.add(box(0.14, 3.2, 0.14, 0x5a3a22, 0, 1.6, 1.9));
  const tex = textTexture(label, isFinish ? '#2c4a22' : '#5a3a22', '#ffd27a', 512, 96, 30);
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.75),
    new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }),
  );
  banner.rotation.y = -Math.PI / 2;
  banner.position.set(0, 2.9, 0);
  g.add(banner);
  const hen = makeHen();
  hen.position.set(0, 3.3, 1.4);
  hen.rotation.y = Math.PI;
  hen.scale.setScalar(0.8);
  g.add(hen);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------------------------------------------------------------- decor

function makeTree(foliage) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.6, 8), mat(0x6b4e28));
  trunk.position.y = 0.8;
  trunk.castShadow = true;
  g.add(trunk);
  for (let i = 0; i < 3; i += 1) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4 - i * 0.35, 1.8, 10), mat(foliage));
    cone.position.y = 1.8 + i * 1.1;
    cone.castShadow = true;
    g.add(cone);
  }
  return g;
}

function makeBalloon(color) {
  // A hot-air balloon: one big colour pop drifting over the farm.
  const g = new THREE.Group();
  const envelope = new THREE.Mesh(new THREE.SphereGeometry(1.9, 14, 10), mat(color));
  envelope.position.y = 0;
  g.add(envelope);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 1.92, 0.5, 14), mat(0xffd24a));
  band.position.y = 0.3;
  g.add(band);
  const basket = box(0.7, 0.6, 0.7, 0x6b4a3e, 0, -2.6, 0);
  g.add(basket);
  g.add(box(0.05, 0.8, 0.05, 0x3a2a1a, -0.3, -2.1, 0));
  g.add(box(0.05, 0.8, 0.05, 0x3a2a1a, 0.3, -2.1, 0));
  return g;
}

function makeBarn() {
  const g = new THREE.Group();
  g.add(box(6, 4, 4, 0x9a4a34, 0, 2, 0));
  const roofL = box(3.4, 0.25, 4.4, 0x6b3a26, -1.5, 4.6, 0);
  roofL.rotation.z = 0.55;
  g.add(roofL);
  const roofR = box(3.4, 0.25, 4.4, 0x6b3a26, 1.5, 4.6, 0);
  roofR.rotation.z = -0.55;
  g.add(roofR);
  g.add(box(1.6, 2.2, 0.1, 0x3a2015, 0, 1.1, 2.02));
  // A white-framed hayloft window and trim, so the barn reads at a glance.
  g.add(box(1.3, 1.3, 0.08, 0xf5f0e6, 0, 3.3, 2.02));
  g.add(box(1.0, 1.0, 0.1, 0x2a1a10, 0, 3.3, 2.04));
  g.add(box(6.1, 0.14, 4.1, 0xf5f0e6, 0, 4.02, 0));
  return g;
}

function makeWindmill() {
  // A farm landmark: cream tower, red cap, four pale blades on a hub.
  const g = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, 7, 10), mat(0xf2e3c2));
  tower.position.y = 3.5;
  tower.castShadow = true;
  g.add(tower);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.7, 10), mat(0xa03a2a));
  cap.position.y = 7.8;
  g.add(cap);
  g.add(box(0.8, 1.3, 0.12, 0x6b4a3e, 0, 0.65, 1.6));
  g.add(box(0.9, 0.9, 0.1, 0x2a1a10, 0, 4.2, 1.35));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 8), mat(0x6b4a3e));
  hub.rotation.x = Math.PI / 2;
  hub.position.set(0, 6.6, 1.6);
  g.add(hub);
  for (let i = 0; i < 4; i += 1) {
    const a = i * Math.PI / 2 + 0.5;
    const blade = box(0.5, 3.2, 0.08, 0xf7ead0, Math.sin(a) * 1.6, 6.6 + Math.cos(a) * 1.6, 1.75);
    blade.rotation.z = -a;
    blade.castShadow = true;
    g.add(blade);
  }
  return g;
}

function makeCloud() {
  const g = new THREE.Group();
  // Unlit white: a cloud must read as a cloud whatever the sun is doing.
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 3; i += 1) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1.6 - i * 0.3, 10, 8), m);
    s.scale.y = 0.55;
    s.position.set(-1.6 + i * 1.6, i * 0.3, 0);
    g.add(s);
  }
  return g;
}

function makeHill(color) {
  // A proper dome, tall enough to rise above the camera and read as a hill.
  const h = new THREE.Mesh(new THREE.SphereGeometry(12, 16, 10), mat(color));
  h.scale.y = 0.7;
  return h;
}

function makeWindow() {
  const g = new THREE.Group();
  g.add(box(2.6, 3.0, 0.15, 0x6b4e28, 0, 4.5, 0));
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 2.6),
    new THREE.MeshLambertMaterial({ color: 0x1a2a4a, emissive: 0x8ab4ff, emissiveIntensity: 0.5 }),
  );
  pane.position.set(0, 4.5, 0.09);
  g.add(pane);
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4 }),
  );
  moon.position.set(0.5, 5.1, 0.1);
  g.add(moon);
  g.add(box(0.08, 2.6, 0.05, 0x6b4e28, 0, 4.5, 0.12));
  g.add(box(2.2, 0.08, 0.05, 0x6b4e28, 0, 4.5, 0.12));
  return g;
}

function makePan() {
  const g = new THREE.Group();
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 14), mat(0x2a2a32));
  g.add(pan);
  g.add(box(0.7, 0.08, 0.08, 0x2a2a32, 0.8, 0, 0));
  g.position.y = 4.6;
  return g;
}

// ---------------------------------------------------------------- the renderer

export function createRenderer3d(glCanvas) {
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true });
  renderer.setSize(1280, 720, false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ENVS[0].sky);
  scene.fog = new THREE.Fog(ENVS[0].sky, 45, 110);
  const camera = new THREE.PerspectiveCamera(45, 1280 / 720, 0.1, 300);

  const hemi = new THREE.HemisphereLight(ENVS[0].hemiSky, ENVS[0].hemiGround, 0.75);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(ENVS[0].light, ENVS[0].lightI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -20;
  sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -8;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 60;
  sun.shadow.bias = -0.002;
  scene.add(sun);
  scene.add(sun.target);
  const ovenGlow = new THREE.PointLight(0xff7b2f, 0, 10);
  scene.add(ovenGlow);

  // The bridge and the water (or straw, or dark floor) follow the camera, so
  // they never end. The bridge is a plank texture; the water sits just under
  // it, so the turkey runs on wood over green water in the farmyard.
  function plankTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d');
    for (let i = 0; i < 8; i += 1) {
      const y = i * 16;
      g.fillStyle = i % 2 ? '#9c6b30' : '#8a5c28';
      g.fillRect(0, y, 256, 15);
      g.fillStyle = '#5a3a1c';
      g.fillRect(0, y + 15, 256, 1);
      g.fillStyle = 'rgba(90, 58, 28, 0.5)';
      for (let j = 0; j < 5; j += 1) g.fillRect(((i * 67 + j * 53) % 256), y + 3 + j * 2, 40, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(16, 1);
    return t;
  }
  const groundMat = new THREE.MeshLambertMaterial({ color: ENVS[0].ground });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 120), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  scene.add(ground);
  const pathMat = new THREE.MeshLambertMaterial({ map: plankTexture() });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(220, 7), pathMat);
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.01, 0);
  path.receiveShadow = true;
  scene.add(path);

  // The kitchen is a corridor: two walls flanking the track, only in stage 3.
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x8a5f4a });
  const wallL = new THREE.Mesh(new THREE.PlaneGeometry(220, 10), wallMat);
  wallL.position.set(0, 5, -8);
  wallL.visible = false;
  scene.add(wallL);
  const wallR = new THREE.Mesh(new THREE.PlaneGeometry(220, 10), wallMat);
  wallR.rotation.y = Math.PI;
  wallR.position.set(0, 5, 8);
  wallR.visible = false;
  scene.add(wallR);

  // The sun (or moon) rides a fixed offset from the camera.
  const sunBall = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 16, 12),
    new THREE.MeshBasicMaterial({ color: ENVS[0].sun }),
  );
  scene.add(sunBall);

  // The kitchen's warm oven glow: a point light that only burns at night.
  const kitchenLight = new THREE.PointLight(0xff8c2a, 0, 30, 1.2);
  scene.add(kitchenLight);

  // Two hot-air balloons drift over the farm (never in the kitchen at night).
  const balloons = [makeBalloon(0xe05a3a), makeBalloon(0x4a7ab8)];
  for (const b of balloons) scene.add(b);

  // A sky gradient for the morning: blue above, gold at the horizon.
  function skyTexture(top, mid, bottom) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, top);
    grad.addColorStop(0.55, mid);
    grad.addColorStop(1, bottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const SKY_TEX = {
    farm: skyTexture('#5fb2e0', '#8fd0f0', '#ffd27a'),
    barn: skyTexture('#6e3a5e', '#b0715e', '#e8a33c'),
    woods: skyTexture('#6fb8d8', '#a8d8e8', '#fff3d6'),
  };
  const skyMat = new THREE.MeshBasicMaterial({ map: SKY_TEX.farm, fog: false });
  const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(240, 44), skyMat);
  // The sky stands ahead of the camera, facing it: a backdrop, not a ceiling.
  skyPlane.rotation.y = -Math.PI / 2;
  skyPlane.position.set(45, 12, 0);
  scene.add(skyPlane);

  const turkey = makeTurkey();
  scene.add(turkey);
  const farmer = makeFarmer();
  farmer.scale.setScalar(1.2); // the chase reads at a glance, even small
  scene.add(farmer);

  // Leg gates stand at fixed track positions: one per leg boundary plus the
  // finish arch in the woods.
  const gates = [];
  for (let i = 1; i <= LEG_COUNT; i += 1) {
    const gate = makeGate(i);
    gate.position.x = (i * LEG_LENGTH * RUN.pxPerMetre) / PX;
    gate.position.z = 0;
    scene.add(gate);
    gates.push(gate);
  }

  const obstacleMeshes = new Map();
  const pickupMeshes = new Map();
  const hayMeshes = new Map();
  const decorMeshes = new Map();
  const particlePool = [];
  for (let i = 0; i < 80; i += 1) {
    const p = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.09),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    p.visible = false;
    scene.add(p);
    particlePool.push(p);
  }

  let envKey = '';
  let shakeT = 0;
  let dist = 0;
  let camX3 = 0; // the turkey's track position in world units, updated per frame
  const v3 = new THREE.Vector3();

  /** Sim screen x -> world x (track position), given the distance scrolled. */
  function toX(simX) {
    return camX3 + (simX - TURKEY.x) / PX;
  }
  function toY(simY) {
    return (FIELD.groundY - simY) / PX;
  }
  function toZ(simZ) {
    return simZ / PX;
  }

  function applyEnv(env) {
    if (env.key === envKey) return;
    envKey = env.key;
    scene.background.set(env.sky);
    scene.fog.color.set(env.sky);
    groundMat.color.set(env.ground);
    // The bridge keeps its plank texture's own colours in every env.
    hemi.color.set(env.hemiSky);
    hemi.groundColor.set(env.hemiGround);
    hemi.intensity = env.hemiI;
    sun.color.set(env.light);
    sun.intensity = env.lightI;
    sunBall.material.color.set(env.sun);
    kitchenLight.intensity = env.wall ? 20 : 0;
    wallL.visible = env.wall;
    wallR.visible = env.wall;
    skyMat.map = SKY_TEX[env.key] || SKY_TEX.farm;
    skyPlane.visible = env.key !== 'kitchen';
  }

  /** Keep a Map<object, mesh> in step with a sim list: create, move, drop. */
  function sync(map, items, create, place) {
    const seen = new Set();
    for (const item of items) {
      if (!item.active) continue;
      seen.add(item);
      let mesh = map.get(item);
      if (!mesh) {
        mesh = create(item);
        map.set(item, mesh);
        scene.add(mesh);
      }
      place(mesh, item);
    }
    for (const [item, mesh] of map) {
      if (!seen.has(item)) {
        scene.remove(mesh);
        map.delete(item);
      }
    }
  }

  function decorFor(k, stage) {
    // One stretch of track: the group sits at an absolute track position
    // (x = k*12), the camera moves through the static world. z is lateral:
    // the bridge is 7 wide, so decor flanks it on both banks.
    const r = hash(k);
    const g = new THREE.Group();
    const x = k * 12 + r * 4;
    const side = hash(k + 150) < 0.5 ? -1 : 1;
    if (stage === 2) {
      // Kitchen props hang on the corridor walls, left or right.
      const z = side * 7.8;
      const rot = side < 0 ? 0 : Math.PI;
      if (k % 4 === 0) {
        const w = makeWindow();
        w.position.set(x, 0, z);
        w.rotation.y = rot;
        g.add(w);
      } else if (k % 3 === 0) {
        const p = makePan();
        p.position.set(x, 0, z);
        p.rotation.y = rot;
        g.add(p);
      } else {
        const shelf = box(3, 0.12, 0.5, 0x6b4e28, x, 3.4, z);
        g.add(shelf);
        for (let i = 0; i < 3; i += 1) {
          const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 10), mat(0x8a9a6a));
          jar.position.set(x - 0.9 + i * 0.9, 3.7, z);
          g.add(jar);
        }
      }
      return g;
    }
    const autumn = stage === 1;
    const z = side * (6 + hash(k + 200) * 10);
    // Foliage varies tree to tree — green, light green, orange, red — so the
    // farm is not one flat brown-green wash.
    const FOLIAGE = autumn
      ? [0xc97b2e, 0xb84a2e, 0xd9a03a]
      : [0x4a7a2e, 0x6a9a3e, 0xd98a2e, 0xc97b2e];
    const foliage = FOLIAGE[Math.floor(hash(k + 900) * FOLIAGE.length)];
    const foliage2 = FOLIAGE[Math.floor(hash(k + 901) * FOLIAGE.length)];
    // A second, smaller tree row far behind, for depth.
    if (hash(k + 500) < 0.55) {
      const t2 = makeTree(foliage2);
      t2.position.set(x + 4, 0, -side * (20 + hash(k + 501) * 8));
      t2.scale.setScalar(0.7 + hash(k + 502) * 0.4);
      g.add(t2);
    }
    // A windmill every so often, on top of whatever else this stretch holds.
    if (k % 7 === 0 && hash(k + 700) < 0.5) {
      const w = makeWindmill();
      w.position.set(x + 8, 0, side * (18 + hash(k + 701) * 4));
      w.scale.setScalar(0.9 + hash(k + 702) * 0.2);
      g.add(w);
    }
    if (r < 0.42) {
      const t = makeTree(foliage);
      t.position.set(x, 0, z);
      t.scale.setScalar(0.9 + hash(k + 7) * 0.9);
      g.add(t);
    } else if (r < 0.55 && k % 3 === 0) {
      const b = makeBarn();
      b.position.set(x, 0, side * (14 + hash(k + 300) * 6));
      b.scale.setScalar(0.85 + hash(k + 11) * 0.3);
      g.add(b);
    } else if (r < 0.72) {
      // Fences run along the bridge's edge, a third of them white picket.
      const fenceColor = hash(k + 820) < 0.35 ? 0xf5f0e6 : 0x6b4e28;
      const fz = side * 4.2;
      for (let i = 0; i < 3; i += 1) {
        g.add(box(0.12, 1.1, 0.12, fenceColor, x + i * 1.1, 0.55, fz));
      }
      g.add(box(3.4, 0.1, 0.08, fenceColor, x + 1.1, 0.5, fz));
      g.add(box(3.4, 0.1, 0.08, fenceColor, x + 1.1, 0.95, fz));
    } else if (r < 0.88) {
      const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.2, 12), mat(0xd9a441));
      bale.rotation.z = Math.PI / 2; // axis along the track, so it reads as a bale from behind
      bale.position.set(x, 0.7, z);
      bale.castShadow = true;
      g.add(bale);
    } else {
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), mat(autumn ? 0xa8622e : 0x4a7a2e));
      bush.scale.y = 0.6;
      bush.position.set(x, 0.4, z);
      g.add(bush);
    }
    // Corn rows in the farmyard: the cornfield leg reads as a cornfield.
    if (stage === 0 && hash(k + 600) < 0.55) {
      for (let i = 0; i < 4; i += 1) {
        const cz = side * (5.5 + hash(k + 601 + i) * 2);
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.6, 6), mat(0x5a8a2e));
        stalk.position.set(x + i * 1.6, 0.8, cz);
        g.add(stalk);
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 6), mat(0xffd24a));
        ear.position.set(x + i * 1.6, 1.5, cz);
        g.add(ear);
      }
    }
    // Wildflowers along the bridge's edges: pink, yellow, white, purple pops.
    if (stage !== 2 && hash(k + 800) < 0.6) {
      const FLOWERS = [0xe05a7a, 0xffd24a, 0xffffff, 0x9a6bc9, 0xe05a3a];
      for (let i = 0; i < 4; i += 1) {
        const fx = x + hash(k + 801 + i) * 10;
        const fz = side * (4 + hash(k + 805 + i) * 2);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5), mat(0x4a7a2e));
        stem.position.set(fx, 0.25, fz);
        g.add(stem);
        const bloom = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 8, 6),
          mat(FLOWERS[Math.floor(hash(k + 810 + i) * FLOWERS.length)]),
        );
        bloom.position.set(fx, 0.55, fz);
        g.add(bloom);
      }
    }
    // Grass tufts along the bridge's edges, so the wood at the frame's bottom
    // is not an empty sheet: small, low, never in the turkey's lane.
    if (stage !== 2 && hash(k + 400) < 0.9) {
      for (let i = 0; i < 3; i += 1) {
        const tuft = new THREE.Mesh(
          new THREE.ConeGeometry(0.15, 0.4, 6),
          mat(autumn ? 0x9a6a24 : 0x4a7a2e),
        );
        tuft.position.set(x + 3 + hash(k + 401 + i) * 6, 0.2, side * (4 + hash(k + 402 + i) * 2));
        g.add(tuft);
      }
    }
    return g;
  }

  function draw3d(state, knifeTip) {
    dist = state.distance;
    const env = state.over === 'escaped' ? WOODS : ENVS[state.stage];
    applyEnv(env);
    camX3 = (dist * RUN.pxPerMetre) / PX;
    const turkeyZ = state.turkey.z / PX;

    // Camera: low behind the turkey, so the bird is big in frame and the
    // bridge runs away ahead of it. Shake is a short decaying wobble after a hit.
    if (shakeT > 0) shakeT = Math.max(0, shakeT - 1 / 60);
    const ox = shakeT > 0 ? Math.sin(state.time * 91.7) * 0.14 * shakeT : 0;
    const oy = shakeT > 0 ? Math.cos(state.time * 113.3) * 0.1 * shakeT : 0;
    camera.position.set(camX3 - 7.5 + ox, 3.2 + oy, turkeyZ + 1.6);
    camera.lookAt(camX3 + 10, 1.0, turkeyZ - 0.6);

    // The sun rides behind the camera, so the turkey's back and the track
    // ahead are lit — the bird reads, instead of sitting in its own shadow.
    sun.position.set(camX3 - 8, 16, 6);
    sun.target.position.set(camX3 + 2, 0, turkeyZ);
    sun.target.updateMatrixWorld();
    ground.position.x = camX3 + 5;
    path.position.x = camX3 + 5;
    skyPlane.position.x = camX3 + 45;
    kitchenLight.position.set(camX3 + 3, 2.5, 0);
    wallL.position.x = camX3 + 5;
    wallR.position.x = camX3 + 5;
    sunBall.position.set(camX3 + 30, 16, 28);
    balloons[0].position.set(camX3 + 34, 15 + Math.sin(state.time * 0.12) * 0.8, -25);
    balloons[1].position.set(camX3 - 20, 18, 30);
    for (const b of balloons) b.visible = state.stage !== 2;

    // --- the turkey ---------------------------------------------------------
    const t = state.turkey;
    const feetY = (FIELD.groundY - (t.y + TURKEY.height)) / PX;
    const bob = t.onGround && !t.hidden ? Math.abs(Math.sin(t.runPhase * 2)) * 0.07 : 0;
    turkey.position.set(camX3, feetY + bob, turkeyZ);
    turkey.scale.set(1 + t.squash * 0.12, 1 - t.squash * 0.18, 1);
    turkey.rotation.z = t.dashT > 0 ? -0.14 : t.stumbleT > 0 ? 0.1 : 0;
    turkey.visible = !t.hidden && !(t.invuln > 0 && Math.floor(state.time * 12) % 2 === 0);
    const flap = t.onGround ? Math.sin(t.runPhase * 2) * 0.5 : -0.9;
    turkey.userData.wings[0].rotation.x = flap;
    turkey.userData.wings[1].rotation.x = -flap;
    const legSwing = t.onGround ? Math.sin(t.runPhase * 2) * 0.7 : 0.4;
    turkey.userData.legs[0].rotation.x = legSwing;
    turkey.userData.legs[1].rotation.x = -legSwing;

    // --- the farmer -----------------------------------------------------------
    // He chases from behind the camera, so he is only seen when he is close.
    // He runs in big at the frame's bottom edge — hat, moustache, red shirt
    // and a raised pitchfork — so the chase reads at a glance, even small.
    const f = state.farmer;
    if (f.gap < 20) {
      farmer.visible = true;
      farmer.position.set(camX3 - 1.0, 0, turkeyZ + 3.5);
      farmer.rotation.z = f.mode === 'sprint' ? -0.08 : 0;
    } else {
      farmer.visible = false;
    }
    const fSwing = Math.sin(f.bob) * (f.mode === 'sprint' ? 0.9 : 0.6);
    farmer.userData.legs[0].rotation.x = fSwing;
    farmer.userData.legs[1].rotation.x = -fSwing;
    farmer.userData.arms[0].rotation.x = -fSwing;
    farmer.userData.arms[1].rotation.x = fSwing;
    farmer.userData.head.rotation.y = f.mode === 'search' ? Math.sin(state.time * 3) * 0.5 : 0;

    // --- obstacles, pickups, haystacks ----------------------------------------
    sync(obstacleMeshes, state.obstacles, (item) => makeObstacleModel(item.kind), (mesh, item) => {
      if (item.kind === KIND_KNIFE) {
        const tip = knifeTip(item);
        // The blade swings across the track: rotate around the x axis.
        mesh.position.set(toX(item.x), toY(item.pivotY), toZ(item.z));
        mesh.rotation.x = tip.angle;
      } else {
        mesh.position.set(toX(item.x + (item.w || 0) / 2), 0, toZ(item.z || 0));
        if (mesh.userData.roll) mesh.rotation.z = -((item.x + dist * RUN.pxPerMetre) * 0.02);
      }
    });
    sync(pickupMeshes, state.pickups, (item) => makePickupModel(item.kind), (mesh, item) => {
      mesh.position.set(toX(item.x + 15), toY(item.y + 15) + Math.sin(state.time * 3 + item.bob) * 0.12, toZ(item.z || 0) + 0.4);
      if (item.kind === KIND_FEATHER) mesh.rotation.y = state.time * 3;
    });
    sync(hayMeshes, state.haystacks, () => makeObstacleModel(KIND_HAYSTACK), (mesh, item) => {
      mesh.position.set(toX(item.x + 48), 0, toZ(item.z || 0));
      mesh.rotation.z = t.hidden && t.hiddenHay === item ? Math.sin(state.time * 40) * 0.05 : 0;
    });

    // --- particles: the sim's own puffs and bursts, mapped onto the stage -----
    for (let i = 0; i < particlePool.length; i += 1) {
      const p = particlePool[i];
      const s = state.particles[i];
      if (!s) {
        p.visible = false;
        continue;
      }
      p.visible = true;
      p.position.set(toX(s.x), toY(s.y), 0.6 + (i % 5) * 0.25);
      p.material.color.set(s.color);
      p.scale.setScalar(Math.max(0.2, (s.size / 50) * (s.life / s.max)));
      p.rotation.set(s.life * 9, s.life * 7, 0);
    }

    // --- decor: a deterministic grid that scrolls past with the run ------------
    // Escaped runs show the woods: farm decor on dawn-green ground.
    const stage = state.over === 'escaped' ? 0 : (env.wall ? 2 : state.stage);
    const kMin = Math.floor((camX3 - 26) / 14);
    const kMax = Math.floor((camX3 + 34) / 14);
    const seenDecor = new Set();
    for (let k = kMin; k <= kMax; k += 1) {
      const key = `${stage}:${k}`;
      seenDecor.add(key);
      let d = decorMeshes.get(key);
      if (!d) {
        d = decorFor(k, stage);
        decorMeshes.set(key, d);
        scene.add(d);
      }
    }
    // Hills far behind, clouds above — both on their own slower grids.
    for (let k = Math.floor((camX3 - 40) / 40); k <= Math.floor((camX3 + 60) / 40); k += 1) {
      const key = `hill:${k}`;
      seenDecor.add(key);
      let h = decorMeshes.get(key);
      if (!h) {
        h = makeHill(env.wall ? 0x3a2c44 : state.stage === 1 ? 0x8a5f6e : 0x7a9a4a);
        h.position.set(k * 40 + hash(k + 50) * 15, 0, -55);
        decorMeshes.set(key, h);
        scene.add(h);
      }
    }
    if (!env.wall) {
      for (let k = Math.floor((camX3 - 20) / 26); k <= Math.floor((camX3 + 40) / 26); k += 1) {
        const key = `cloud:${k}`;
        seenDecor.add(key);
        let c = decorMeshes.get(key);
        if (!c) {
          c = makeCloud();
          // Low enough to sit below the HUD bar, not hidden behind it.
          c.position.set(k * 26 + hash(k + 90) * 10, 5 + hash(k + 91) * 2, (hash(k + 92) - 0.5) * 30);
          decorMeshes.set(key, c);
          scene.add(c);
        }
      }
    }
    // One cleanup pass, after every live key is in seenDecor.
    for (const [key, d] of decorMeshes) {
      if (!seenDecor.has(key)) {
        scene.remove(d);
        decorMeshes.delete(key);
      }
    }
    // only while in range, so a second pass catches the stragglers).
    for (const [key, d] of decorMeshes) {
      if (!seenDecor.has(key)) {
        scene.remove(d);
        decorMeshes.delete(key);
      }
    }

    // --- the oven's glow: one warm light on the nearest oven in frame ----------
    let nearestOven = null;
    let nearestDx = Infinity;
    for (const item of state.obstacles) {
      if (item.kind !== KIND_OVEN || !item.active) continue;
      const ddx = Math.abs(toX(item.x) - camX3);
      if (ddx < nearestDx) {
        nearestDx = ddx;
        nearestOven = item;
      }
    }
    if (nearestOven && nearestDx < 16) {
      ovenGlow.position.set(toX(nearestOven.x + 44), 1.4, toZ(nearestOven.z || 0));
      ovenGlow.intensity = 1.6;
    } else {
      ovenGlow.intensity = 0;
    }

    renderer.render(scene, camera);
  }

  /** Sim screen px -> canvas px, through the camera (for HUD popups and taunts). */
  function project(simX, simY, z = 0) {
    v3.set(toX(simX), toY(simY), z);
    v3.project(camera);
    return { x: (v3.x * 0.5 + 0.5) * 1280, y: (-v3.y * 0.5 + 0.5) * 720, behind: v3.z > 1 };
  }

  return {
    draw3d,
    project,
    shake(amount) {
      shakeT = Math.max(shakeT, amount);
    },
  };
}
