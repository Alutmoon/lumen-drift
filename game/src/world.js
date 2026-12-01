// Lumen Drift — the simulation: player, spores, wisps, particles.
// One job: advance the world one fixed step and report what happened.
// Rendering lives in render.js; input lives in input.js.

import { PALETTE, TUNE, VIEW } from './config.js';
import { clamp, int, mulberry32, pick, range } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed >>> 0 || 1);
  return {
    rng,
    time: 0,
    phase: 'title', // title | playing | paused | over
    player: {
      x: VIEW.w / 2,
      y: VIEW.h / 2 + 60,
      vx: 0,
      vy: 0,
      r: TUNE.radius,
      invuln: 0,
      flareT: 0,
      flareCd: 0,
      wing: 0,
      dead: false,
    },
    light: TUNE.lightStart,
    flames: TUNE.flames,
    score: 0,
    best: 0,
    combo: 0,
    comboT: 0,
    wave: 1,
    waveT: 0,
    spawnT: 1.2,
    sporeT: 0,
    spores: [],
    wisps: [],
    particles: [],
    floats: [],
    shake: 0,
    hitstop: 0,
    overReason: '',
    overLock: 0,
    stats: { spores: 0, burned: 0, nearMiss: 0 },
    flashes: [],
  };
}

export function resetRun(world, seed) {
  const keepBest = world.best;
  const fresh = createWorld(seed);
  fresh.best = keepBest;
  fresh.phase = 'playing';
  Object.assign(world, fresh);
}

function edgePoint(rng) {
  const side = int(rng, 0, 3);
  const m = 30;
  if (side === 0) return { x: range(rng, 0, VIEW.w), y: -m };
  if (side === 1) return { x: VIEW.w + m, y: range(rng, 0, VIEW.h) };
  if (side === 2) return { x: range(rng, 0, VIEW.w), y: VIEW.h + m };
  return { x: -m, y: range(rng, 0, VIEW.h) };
}

export function spawnSpore(world, x, y) {
  const rng = world.rng;
  world.spores.push({
    x: x ?? range(rng, 70, VIEW.w - 70),
    y: y ?? range(rng, 110, VIEW.h - 90),
    vx: range(rng, -12, 12),
    vy: range(rng, -8, 8),
    r: 9,
    pulse: range(rng, 0, Math.PI * 2),
    born: world.time,
  });
}

export function spawnWisp(world, kind, x, y) {
  const rng = world.rng;
  const p = x === undefined ? edgePoint(rng) : { x, y };
  const wispKind = kind ?? (world.wave >= 2 && rng() < 0.22 ? 'darter' : 'wisp');
  const speed = TUNE.wispSpeedBase + world.wave * TUNE.wispSpeedPerWave;
  world.wisps.push({
    kind: wispKind,
    x: p.x,
    y: p.y,
    vx: 0,
    vy: 0,
    r: wispKind === 'fiend' ? 34 : wispKind === 'darter' ? 15 : 18,
    speed: wispKind === 'darter' ? speed * 1.5 : speed,
    wobble: range(rng, 0, Math.PI * 2),
    wobbleSpeed: range(rng, 1.5, 3.2),
    state: 'hunt', // hunt | telegraph | dash
    stateT: 0,
    dashX: 0,
    dashY: 0,
    nearMissed: false,
    nearMissT: 0,
    born: world.time,
  });
}

function spawnFiend(world) {
  const p = edgePoint(world.rng);
  world.wisps.push({
    kind: 'fiend',
    x: p.x,
    y: p.y,
    vx: 0,
    vy: 0,
    r: 34,
    speed: TUNE.wispSpeedBase * 0.8 + world.wave * 4,
    wobble: 0,
    wobbleSpeed: 1.1,
    state: 'hunt',
    stateT: 0,
    dashX: 0,
    dashY: 0,
    nearMissed: false,
    nearMissT: 0,
    born: world.time,
  });
}

export function addParticles(world, x, y, n, color, speed, life, size) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: range(world.rng, life * 0.6, life),
      maxLife: life,
      size: range(world.rng, size * 0.6, size * 1.4),
      color,
    });
  }
}

export function addRing(world, x, y, color, maxR) {
  world.particles.push({
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.45,
    maxLife: 0.45,
    size: maxR,
    color,
    ring: true,
  });
}

export function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
}

function burnWisp(world, wisp, sounds) {
  const idx = world.wisps.indexOf(wisp);
  if (idx < 0) return;
  world.wisps.splice(idx, 1);
  world.combo = Math.min(world.combo + 1, TUNE.comboMax);
  world.comboT = TUNE.comboWindow;
  const mult = Math.max(1, world.combo);
  let gain = TUNE.burnScore;
  if (wisp.kind === 'darter') gain = TUNE.darterScore;
  else if (wisp.kind === 'fiend') gain = TUNE.fiendScore;
  else if (wisp.kind === 'mini') gain = TUNE.miniScore;
  world.score += gain * mult;
  world.stats.burned++;
  addParticles(world, wisp.x, wisp.y, wisp.kind === 'fiend' ? 26 : 14, PALETTE.wispRim, 260, 0.7, 4);
  addParticles(world, wisp.x, wisp.y, 8, PALETTE.amberHot, 180, 0.5, 3);
  addFloat(world, wisp.x, wisp.y - 14, `+${gain * mult}`, mult > 1 ? PALETTE.gold : PALETTE.text);
  world.shake = Math.max(world.shake, TUNE.shakeOnBurn);
  world.hitstop = Math.max(world.hitstop, TUNE.hitstopBurn);
  if (sounds) sounds.burn(world.combo);
  if (wisp.kind === 'fiend') {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + world.rng();
      world.wisps.push({
        kind: 'mini',
        x: wisp.x + Math.cos(a) * 30,
        y: wisp.y + Math.sin(a) * 30,
        vx: Math.cos(a) * 200,
        vy: Math.sin(a) * 200,
        r: 11,
        speed: TUNE.wispSpeedBase * 1.8 + world.wave * 6,
        wobble: range(world.rng, 0, Math.PI * 2),
        wobbleSpeed: range(world.rng, 3, 5),
        state: 'hunt',
        stateT: 0,
        dashX: 0,
        dashY: 0,
        nearMissed: false,
        nearMissT: 0,
        born: world.time,
      });
    }
  }
}

function hitPlayer(world, wisp, sounds) {
  const p = world.player;
  if (p.invuln > 0 || world.phase !== 'playing') return;
  world.flames--;
  world.light = Math.max(0, world.light - TUNE.hitLightLoss);
  p.invuln = TUNE.invulnTime;
  const dx = p.x - wisp.x;
  const dy = p.y - wisp.y;
  const d = Math.hypot(dx, dy) || 1;
  p.vx += (dx / d) * TUNE.knockback;
  p.vy += (dy / d) * TUNE.knockback;
  world.shake = TUNE.shakeOnHit;
  world.hitstop = TUNE.hitstopHit;
  addParticles(world, p.x, p.y, 20, PALETTE.danger, 320, 0.8, 4);
  addFloat(world, p.x, p.y - 26, 'HIT!', PALETTE.danger);
  if (sounds) sounds.hit();
  const idx = world.wisps.indexOf(wisp);
  if (idx >= 0) world.wisps.splice(idx, 1);
  if (world.flames <= 0) endRun(world, 'THE WISPS TOOK YOU', sounds);
  else if (world.light <= 0) endRun(world, 'THE DARK TOOK YOU', sounds);
}

function endRun(world, reason, sounds) {
  world.phase = 'over';
  world.overReason = reason;
  world.overLock = 0.8;
  world.best = Math.max(world.best, world.score);
  world.player.dead = true;
  addParticles(world, world.player.x, world.player.y, 40, PALETTE.amber, 300, 1.2, 4);
  addRing(world, world.player.x, world.player.y, PALETTE.amber, 220);
  if (sounds) sounds.gameOver();
}

export function tryFlare(world, sounds) {
  const p = world.player;
  if (world.phase !== 'playing' || p.flareCd > 0) return false;
  if (world.light < TUNE.flareCost * 0.5) return false;
  p.flareT = TUNE.flareTime;
  p.flareCd = TUNE.flareCooldown;
  world.light = Math.max(0, world.light - TUNE.flareCost);
  addRing(world, p.x, p.y, PALETTE.amberHot, TUNE.flareRadius);
  addParticles(world, p.x, p.y, 18, PALETTE.amber, 420, 0.5, 3);
  if (sounds) sounds.flare();
  // Burn everything inside the nova right away.
  for (const wisp of [...world.wisps]) {
    const d = Math.hypot(wisp.x - p.x, wisp.y - p.y);
    if (d < TUNE.flareRadius + wisp.r) burnWisp(world, wisp, sounds);
  }
  if (world.light <= 0) endRun(world, 'THE DARK TOOK YOU', sounds);
  return true;
}

/** Advance the world one fixed step (dt seconds). Sounds may be null. */
export function stepWorld(world, input, dt, sounds) {
  world.time += dt;
  const p = world.player;
  if (world.hitstop > 0) {
    world.hitstop -= dt;
    return;
  }
  p.wing += dt * 18;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.flareT > 0) p.flareT -= dt;
  if (p.flareCd > 0) p.flareCd -= dt;
  if (world.comboT > 0) {
    world.comboT -= dt;
    if (world.comboT <= 0) world.combo = 0;
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);
  if (world.overLock > 0) world.overLock -= dt;

  // The light always drains: standing still is losing.
  world.light -= (TUNE.lightDrain + world.wave * TUNE.lightDrainPerWave) * dt;
  if (world.light <= 0 && world.phase === 'playing') {
    world.light = 0;
    endRun(world, 'THE DARK TOOK YOU', sounds);
    return;
  }

  // Wave clock.
  world.waveT += dt;
  if (world.waveT >= TUNE.waveLength) {
    world.waveT = 0;
    world.wave++;
    addFloat(world, VIEW.w / 2, 150, `WAVE ${world.wave}`, PALETTE.gold);
    if (sounds) sounds.wave();
    if (world.wave % TUNE.fiendEveryWaves === 0) spawnFiend(world);
  }

  // Movement: keys win; otherwise steer toward the pointer when it is fresh.
  const ax = input.axis();
  if (ax.x !== 0 || ax.y !== 0) {
    const len = Math.hypot(ax.x, ax.y) || 1;
    p.vx += (ax.x / len) * TUNE.accel * dt;
    p.vy += (ax.y / len) * TUNE.accel * dt;
  } else if (input.pointerFresh) {
    const dx = input.pointer.x - p.x;
    const dy = input.pointer.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) {
      const pull = Math.min(1, d / 140) * TUNE.accel * 0.85;
      p.vx += (dx / d) * pull * dt;
      p.vy += (dy / d) * pull * dt;
    }
  }
  p.vx *= Math.pow(TUNE.damping, dt * 60);
  p.vy *= Math.pow(TUNE.damping, dt * 60);
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > TUNE.maxSpeed) {
    p.vx = (p.vx / sp) * TUNE.maxSpeed;
    p.vy = (p.vy / sp) * TUNE.maxSpeed;
  }
  p.x = clamp(p.x + p.vx * dt, 20, VIEW.w - 20);
  p.y = clamp(p.y + p.vy * dt, 96, VIEW.h - 20);

  // Moth trail.
  if (sp > 60 && world.rng() < 0.5) {
    world.particles.push({
      x: p.x - p.vx * 0.03,
      y: p.y - p.vy * 0.03,
      vx: -p.vx * 0.05,
      vy: -p.vy * 0.05,
      life: 0.35,
      maxLife: 0.35,
      size: 3,
      color: PALETTE.amber,
    });
  }

  // Spores.
  world.sporeT -= dt;
  if (world.sporeT <= 0) {
    world.sporeT = TUNE.sporeInterval;
    if (world.spores.length < TUNE.sporeCap) spawnSpore(world);
  }
  for (let i = world.spores.length - 1; i >= 0; i--) {
    const s = world.spores[i];
    s.pulse += dt * 4;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < 40 || s.x > VIEW.w - 40) s.vx *= -1;
    if (s.y < 110 || s.y > VIEW.h - 40) s.vy *= -1;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < s.r + p.r + 10) {
      world.spores.splice(i, 1);
      world.score += TUNE.sporeScore;
      world.light = Math.min(TUNE.lightMax, world.light + TUNE.sporeLight);
      world.stats.spores++;
      addParticles(world, s.x, s.y, 10, PALETTE.spore, 160, 0.5, 3);
      addFloat(world, s.x, s.y - 12, `+${TUNE.sporeScore}`, PALETTE.spore);
      if (sounds) sounds.pickup();
    }
  }

  // Wisps.
  world.spawnT -= dt;
  const cap = Math.min(TUNE.wispCapBase + world.wave * TUNE.wispCapPerWave, TUNE.wispCapMax);
  if (world.spawnT <= 0) {
    world.spawnT = Math.max(TUNE.wispIntervalMin, TUNE.wispIntervalBase - world.wave * TUNE.wispIntervalPerWave);
    if (world.wisps.length < cap) spawnWisp(world);
  }
  for (let i = world.wisps.length - 1; i >= 0; i--) {
    const w = world.wisps[i];
    w.wobble += w.wobbleSpeed * dt;
    w.nearMissT -= dt;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    if (w.kind === 'darter') {
      if (w.state === 'hunt') {
        w.vx = (dx / d) * w.speed * 0.5 + Math.cos(w.wobble) * 30;
        w.vy = (dy / d) * w.speed * 0.5 + Math.sin(w.wobble) * 30;
        if (d < 260) {
          w.state = 'telegraph';
          w.stateT = 0.5;
        }
      } else if (w.state === 'telegraph') {
        w.vx *= 0.9;
        w.vy *= 0.9;
        w.stateT -= dt;
        if (w.stateT <= 0) {
          w.state = 'dash';
          w.stateT = 0.45;
          w.dashX = dx / d;
          w.dashY = dy / d;
        }
      } else {
        w.vx = w.dashX * 520;
        w.vy = w.dashY * 520;
        w.stateT -= dt;
        if (w.stateT <= 0) w.state = 'hunt';
      }
    } else {
      const wob = 0.35;
      w.vx = (dx / d) * w.speed + Math.cos(w.wobble) * w.speed * wob;
      w.vy = (dy / d) * w.speed + Math.sin(w.wobble) * w.speed * wob;
    }
    w.x += w.vx * dt;
    w.y += w.vy * dt;

    // Flare burns wisps that drift into the nova.
    if (p.flareT > 0 && d < TUNE.flareRadius + w.r) {
      burnWisp(world, w, sounds);
      continue;
    }
    // Near miss: a wisp that brushes past without touching pays a little.
    if (!w.nearMissed && d < TUNE.nearMissRadius + w.r && d > p.r + w.r + 2 && w.nearMissT <= 0) {
      w.nearMissed = true;
      w.nearMissT = 2;
      world.score += TUNE.nearMissScore;
      world.stats.nearMiss++;
      addFloat(world, w.x, w.y - 16, `+${TUNE.nearMissScore}`, PALETTE.dim);
    }
    if (d > p.r + w.r + 24) w.nearMissed = false;
    if (d < p.r + w.r) {
      hitPlayer(world, w, sounds);
      if (world.phase !== 'playing') return;
    }
    // Cull wisps that drifted far off-screen.
    if (w.x < -120 || w.x > VIEW.w + 120 || w.y < -120 || w.y > VIEW.h + 120) {
      world.wisps.splice(i, 1);
    }
  }

  // Particles and floating texts.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    if (!pt.ring) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.98;
      pt.vy *= 0.98;
    }
  }
  for (let i = world.floats.length - 1; i >= 0; i--) {
    const f = world.floats[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) world.floats.splice(i, 1);
  }
}
