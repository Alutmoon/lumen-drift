// Lumen Drift — fixed scenes for the entry's screenshots.
// Each preset builds a world with a seeded RNG and steps it a fixed
// number of times, so the same seed always renders the same frame.
// These are real renders of the game's own code, not mock-ups.

import { TUNE, VIEW } from './config.js';
import { clamp, mulberry32, range } from './random.js';
import { addFloat, addParticles, addRing, createWorld, spawnSpore, spawnWisp, stepWorld } from './world.js';

function baseWorld(seed) {
  const world = createWorld(seed);
  world.phase = 'playing';
  return world;
}

function scatterSpores(world, n) {
  for (let i = 0; i < n; i++) spawnSpore(world);
}

function scatterWisps(world, kinds) {
  const rng = world.rng;
  for (const kind of kinds) {
    spawnWisp(world, kind, range(rng, 120, VIEW.w - 120), range(rng, 130, VIEW.h - 110));
  }
}

/** Title screen: the menu over a living demo cavern. */
export function shotTitle(seed) {
  const world = baseWorld(seed);
  world.phase = 'title';
  world.time = 6.4;
  world.player.x = VIEW.w / 2;
  world.player.y = 430;
  world.player.wing = 2.1;
  world.light = 250;
  scatterSpores(world, 6);
  scatterWisps(world, ['wisp', 'wisp', 'darter']);
  for (const s of world.spores) {
    s.x = clamp(s.x, 90, VIEW.w - 90);
    s.y = clamp(s.y, 330, VIEW.h - 110);
  }
  return world;
}

/** Mid-game: wave 3, combo running, score on the board. */
export function shotPlay(seed) {
  const world = baseWorld(seed);
  world.score = 1240;
  world.wave = 3;
  world.combo = 3;
  world.comboT = 2.2;
  world.light = 214;
  world.flames = 3;
  world.player.x = 560;
  world.player.y = 380;
  world.player.vx = 180;
  world.player.vy = -60;
  world.stats = { spores: 41, burned: 18, nearMiss: 6 };
  scatterSpores(world, 6);
  scatterWisps(world, ['wisp', 'wisp', 'wisp', 'darter', 'fiend']);
  // Step a little so positions, trails and particles settle naturally.
  const fakeInput = { axis: () => ({ x: 0, y: 0 }), pointerFresh: false, pointer: { x: 0, y: 0 } };
  for (let i = 0; i < 40; i++) stepWorld(world, fakeInput, 1 / 60, null);
  world.time = 24.5;
  return world;
}

/** The signature moment: a flare going off in wave 4, wisps burning. */
export function shotFlare(seed) {
  const world = baseWorld(seed);
  world.score = 2380;
  world.wave = 4;
  world.combo = 5;
  world.comboT = 2.6;
  world.light = 168;
  world.flames = 2;
  world.player.x = 640;
  world.player.y = 360;
  world.player.flareT = 0.24;
  world.player.flareCd = 0.6;
  world.stats = { spores: 73, burned: 34, nearMiss: 11 };
  scatterSpores(world, 5);
  // Wisps clustered around the nova, mid-burn.
  const rng = mulberry32(seed + 99);
  for (let i = 0; i < 4; i++) {
    spawnWisp(world, i === 3 ? 'darter' : 'wisp');
    const w = world.wisps[world.wisps.length - 1];
    const a = range(rng, 0, Math.PI * 2);
    const d = range(rng, 150, 230);
    w.x = clamp(640 + Math.cos(a) * d, 40, VIEW.w - 40);
    w.y = clamp(360 + Math.sin(a) * d, 110, VIEW.h - 40);
  }
  addParticles(world, 640, 360, 22, '#ffc857', 420, 0.5, 3);
  addParticles(world, 480, 300, 12, '#e04df0', 260, 0.7, 4);
  addRing(world, 640, 360, '#ffe9a8', TUNE.flareRadius);
  addFloat(world, 480, 280, '+125', '#ffb703');
  addFloat(world, 820, 300, '+100', '#ffb703');
  world.time = 61.2;
  return world;
}

/** Game over: the dark took the lantern on wave 6. */
export function shotOver(seed) {
  const world = baseWorld(seed);
  world.phase = 'over';
  world.overReason = 'THE DARK TOOK YOU';
  world.overLock = 0;
  world.score = 3420;
  world.best = 3420;
  world.wave = 6;
  world.light = 0;
  world.flames = 0;
  world.player.dead = true;
  world.player.x = 640;
  world.player.y = 360;
  world.stats = { spores: 96, burned: 47, nearMiss: 14 };
  scatterSpores(world, 4);
  scatterWisps(world, ['wisp', 'wisp']);
  addParticles(world, 640, 360, 24, '#ffc857', 240, 1.0, 4);
  addRing(world, 640, 360, '#ffc857', 220);
  world.time = 148.8;
  return world;
}

export const SHOTS = { title: shotTitle, play: shotPlay, flare: shotFlare, over: shotOver };
