// Lumen Drift — boot, fixed-step loop and the screen state machine.
// ?shot=title|play|flare|over&seed=N renders one frozen scene (the
// screenshots); without it the game plays live.

import { VIEW } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { render } from './render.js';
import { SHOTS } from './shots.js';
import { createWorld, resetRun, spawnSpore, spawnWisp, stepWorld, tryFlare } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(window.location.search);
const shotKind = params.get('shot');
const seed = Number(params.get('seed') || '7') >>> 0 || 7;

const sounds = new SoundBank();
const input = new Input(canvas);
const world = createWorld((Date.now() % 2147483647) || 1);

// Title screen backdrop: a few drifting spores and circling wisps so the
// menu sits over a living cavern instead of an empty one.
for (let i = 0; i < 6; i++) spawnSpore(world);
spawnWisp(world, 'wisp', 240, 330);
spawnWisp(world, 'wisp', 1040, 470);

// Screenshot mode: one fixed scene, rendered identically every frame.
let shotWorld = null;
if (shotKind && SHOTS[shotKind]) {
  shotWorld = SHOTS[shotKind](seed);
  world.phase = shotWorld.phase;
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function startRun() {
  sounds.unlock();
  sounds.click();
  resetRun(world, (Date.now() % 2147483647) || 1);
}

function handleEvent(ev) {
  if (ev === 'mute') {
    sounds.setMuted(!sounds.muted);
    return;
  }
  if (ev === 'autopause') {
    if (world.phase === 'playing') world.phase = 'paused';
    return;
  }
  if (world.phase === 'title') {
    if (ev === 'start' || ev === 'tap' || ev === 'flare') startRun();
    return;
  }
  if (world.phase === 'over') {
    if (world.overLock <= 0 && (ev === 'restart' || ev === 'tap' || ev === 'start')) startRun();
    return;
  }
  if (world.phase === 'paused') {
    if (ev === 'pause' || ev === 'start' || ev === 'tap') {
      world.phase = 'playing';
      sounds.click();
    } else if (ev === 'restart') startRun();
    return;
  }
  // Playing.
  if (ev === 'flare') tryFlare(world, sounds);
  else if (ev === 'pause') {
    world.phase = 'paused';
    sounds.click();
  } else if (ev === 'restart') startRun();
  else if (ev === 'tap') tryFlare(world, sounds);
  else if (ev === 'start') {
    // Enter during play does nothing.
  }
}

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dtMs = Math.min(100, now - last);
  last = now;
  input.time = (shotWorld ? shotWorld.time : world.time) || 0;

  if (shotWorld) {
    // Frozen scene: same pixels every frame, no audio, no input.
    input.drain();
    render(ctx, shotWorld, sounds.muted);
    return;
  }

  for (const ev of input.drain()) handleEvent(ev);
  if (world.phase === 'playing') {
    acc += dtMs / 1000;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      stepWorld(world, input, STEP, sounds);
      acc -= STEP;
      steps++;
      if (world.phase !== 'playing') break;
    }
    if (steps === 5) acc = 0;
  } else if (world.phase === 'title' || world.phase === 'over') {
    // Ambient drift behind the menus: spores shimmer and drift, wisps bob.
    const dt = dtMs / 1000;
    world.time += dt;
    for (const s of world.spores) {
      s.pulse += dt * 4;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < 40 || s.x > VIEW.w - 40) s.vx *= -1;
      if (s.y < 110 || s.y > VIEW.h - 40) s.vy *= -1;
    }
    for (const w of world.wisps) {
      w.wobble += dt * 1.4;
      w.x += Math.cos(w.wobble) * 14 * dt;
      w.y += Math.sin(w.wobble * 1.3) * 10 * dt;
    }
    for (const p of world.particles) p.life -= dt;
    world.particles = world.particles.filter((p) => p.life > 0);
    if (world.overLock > 0) world.overLock -= dt;
  }
  render(ctx, world, sounds.muted);
}

// First gesture unlocks audio (browsers require it).
window.addEventListener('pointerdown', () => sounds.unlock(), { once: true });
window.addEventListener('keydown', () => sounds.unlock(), { once: true });

requestAnimationFrame(frame);

// Test hooks: the headless play-test reads these, the game never needs them.
window.__game = {
  get phase() {
    return shotWorld ? shotWorld.phase : world.phase;
  },
  get score() {
    return shotWorld ? shotWorld.score : world.score;
  },
  get wave() {
    return shotWorld ? shotWorld.wave : world.wave;
  },
  get light() {
    return shotWorld ? shotWorld.light : world.light;
  },
  get flames() {
    return shotWorld ? shotWorld.flames : world.flames;
  },
  get wisps() {
    return shotWorld ? shotWorld.wisps.length : world.wisps.length;
  },
  get spores() {
    return shotWorld ? shotWorld.spores.length : world.spores.length;
  },
  get px() {
    return shotWorld ? shotWorld.player.x : world.player.x;
  },
  get py() {
    return shotWorld ? shotWorld.player.y : world.player.y;
  },
  get spore() {
    const w = shotWorld ?? world;
    if (w.spores.length === 0) return null;
    let best = null;
    let bd = Infinity;
    for (const s of w.spores) {
      const d = Math.hypot(s.x - w.player.x, s.y - w.player.y);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best ? { x: best.x, y: best.y } : null;
  },
  shot: shotKind,
};
window.__ready = true;
