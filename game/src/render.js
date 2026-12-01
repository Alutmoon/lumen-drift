// Lumen Drift — everything the eye sees, drawn on one canvas.
// The background (cavern gradient, dust, stalactites) is painted once to
// an offscreen canvas; each frame draws it, then entities, HUD, screens.

import { PALETTE, TUNE, VIEW } from './config.js';
import { mulberry32, range } from './random.js';
import { FLARE_BUTTON, PAUSE_BUTTON } from './input.js';

let bgCanvas = null;

function buildBackground() {
  const bg = document.createElement('canvas');
  bg.width = VIEW.w;
  bg.height = VIEW.h;
  const c = bg.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, PALETTE.bgTop);
  g.addColorStop(0.55, PALETTE.bgMid);
  g.addColorStop(1, PALETTE.bgBottom);
  c.fillStyle = g;
  c.fillRect(0, 0, VIEW.w, VIEW.h);

  // Distant dust, three depths.
  const rng = mulberry32(1337);
  for (let layer = 0; layer < 3; layer++) {
    const n = 46 - layer * 10;
    const alpha = 0.16 + layer * 0.1;
    for (let i = 0; i < n; i++) {
      const x = range(rng, 0, VIEW.w);
      const y = range(rng, 0, VIEW.h);
      const r = range(rng, 0.6, 2.2 - layer * 0.4);
      c.globalAlpha = alpha * range(rng, 0.4, 1);
      c.fillStyle = layer === 2 ? PALETTE.amber : PALETTE.text;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.globalAlpha = 1;

  // Cavern silhouettes, top and bottom, with a seeded wobble.
  c.fillStyle = PALETTE.cavern;
  c.beginPath();
  c.moveTo(0, 0);
  let x = 0;
  while (x < VIEW.w) {
    const w = range(rng, 40, 130);
    const d = range(rng, 18, 74);
    c.lineTo(x + w / 2, d);
    c.lineTo(x + w, 0);
    x += w;
  }
  c.lineTo(VIEW.w, 0);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(0, VIEW.h);
  x = 0;
  while (x < VIEW.w) {
    const w = range(rng, 50, 140);
    const d = range(rng, 14, 56);
    c.lineTo(x + w / 2, VIEW.h - d);
    c.lineTo(x + w, VIEW.h);
    x += w;
  }
  c.lineTo(VIEW.w, VIEW.h);
  c.closePath();
  c.fill();
  return bg;
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawFlameIcon(c, x, y, s, lit) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.beginPath();
  c.moveTo(0, -10);
  c.bezierCurveTo(6, -2, 9, 2, 7, 7);
  c.bezierCurveTo(5, 11, -5, 11, -7, 7);
  c.bezierCurveTo(-9, 2, -6, -2, 0, -10);
  c.closePath();
  if (lit) {
    c.fillStyle = PALETTE.amber;
    c.shadowColor = PALETTE.amber;
    c.shadowBlur = 10;
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = PALETTE.amberHot;
    c.beginPath();
    c.arc(0, 4, 3.2, 0, Math.PI * 2);
    c.fill();
  } else {
    c.fillStyle = 'rgba(120, 110, 150, 0.35)';
    c.fill();
  }
  c.restore();
}

function drawSpore(c, s, time) {
  const pulse = 1 + Math.sin(s.pulse) * 0.18;
  const r = s.r * pulse;
  const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 3.2);
  g.addColorStop(0, 'rgba(138, 255, 193, 0.85)');
  g.addColorStop(0.35, 'rgba(125, 249, 232, 0.35)');
  g.addColorStop(1, 'rgba(125, 249, 232, 0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(s.x, s.y, r * 3.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#eafff3';
  c.beginPath();
  c.arc(s.x, s.y, r * 0.55, 0, Math.PI * 2);
  c.fill();
  // Sparkle cross.
  c.strokeStyle = 'rgba(234, 255, 243, 0.9)';
  c.lineWidth = 1.4;
  const a = 6 + Math.sin(s.pulse * 2) * 2;
  c.beginPath();
  c.moveTo(s.x - a, s.y);
  c.lineTo(s.x + a, s.y);
  c.moveTo(s.x, s.y - a);
  c.lineTo(s.x, s.y + a);
  c.stroke();
}

function drawWisp(c, w, time) {
  const wob = Math.sin(w.wobble) * 0.12;
  const r = w.r;
  const rim = w.kind === 'darter' ? PALETTE.darterRim : w.kind === 'fiend' ? PALETTE.fiendRim : PALETTE.wispRim;
  c.save();
  c.translate(w.x, w.y);
  // Body: wavy blob.
  c.beginPath();
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r * (1 + Math.sin(a * 3 + w.wobble * 2) * 0.1 + wob);
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr * 1.08;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fillStyle = PALETTE.wispBody;
  c.fill();
  c.lineWidth = 2.5;
  c.strokeStyle = rim;
  c.shadowColor = rim;
  c.shadowBlur = 14;
  c.stroke();
  c.shadowBlur = 0;
  // Telegraph ring while a darter winds up.
  if (w.kind === 'darter' && w.state === 'telegraph') {
    c.strokeStyle = 'rgba(255, 93, 143, 0.9)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, r + 10 + Math.sin(time * 18) * 4, 0, Math.PI * 2);
    c.stroke();
  }
  // Fiend crown spikes.
  if (w.kind === 'fiend') {
    c.fillStyle = rim;
    for (let i = -1; i <= 1; i++) {
      c.beginPath();
      c.moveTo(i * 12 - 6, -r + 4);
      c.lineTo(i * 12, -r - 14);
      c.lineTo(i * 12 + 6, -r + 4);
      c.closePath();
      c.fill();
    }
  }
  // Eyes look toward the player.
  const look = Math.atan2(w.vy, w.vx);
  const ex = Math.cos(look) * 3;
  const ey = Math.sin(look) * 3;
  for (const side of [-1, 1]) {
    c.fillStyle = PALETTE.wispEye;
    c.beginPath();
    c.arc(side * r * 0.38 + ex, -r * 0.18 + ey, r * 0.16, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1a1030';
    c.beginPath();
    c.arc(side * r * 0.38 + ex * 1.6, -r * 0.18 + ey * 1.6, r * 0.07, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawPlayer(c, world, time) {
  const p = world.player;
  if (p.dead) return;
  const blink = p.invuln > 0 && Math.floor(time * 14) % 2 === 0;
  c.save();
  c.translate(p.x, p.y);
  if (blink) c.globalAlpha = 0.35;

  // Lantern glow: the light radius is the game state, drawn honestly.
  const glowR = Math.max(46, world.light);
  const g = c.createRadialGradient(0, 0, 4, 0, 0, glowR);
  g.addColorStop(0, 'rgba(255, 200, 87, 0.34)');
  g.addColorStop(0.55, 'rgba(255, 183, 3, 0.12)');
  g.addColorStop(1, 'rgba(255, 183, 3, 0)');
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, glowR, 0, Math.PI * 2);
  c.fill();
  c.globalCompositeOperation = 'source-over';

  // Flare nova.
  if (p.flareT > 0) {
    const t = 1 - p.flareT / TUNE.flareTime;
    c.strokeStyle = `rgba(255, 233, 168, ${0.9 - t * 0.6})`;
    c.lineWidth = 5 - t * 3;
    c.beginPath();
    c.arc(0, 0, 30 + t * TUNE.flareRadius, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = `rgba(255, 233, 168, ${0.16 * (1 - t)})`;
    c.beginPath();
    c.arc(0, 0, TUNE.flareRadius, 0, Math.PI * 2);
    c.fill();
  }

  // Wings flap with time; body faces the velocity.
  const ang = Math.hypot(p.vx, p.vy) > 30 ? Math.atan2(p.vy, p.vx) : -Math.PI / 2;
  c.rotate(ang + Math.PI / 2);
  const flap = Math.sin(p.wing) * 0.55;
  c.fillStyle = '#7a5cff';
  for (const side of [-1, 1]) {
    c.save();
    c.rotate(side * flap);
    c.beginPath();
    c.ellipse(side * 11, -2, 10, 15, side * 0.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.fillStyle = '#2b1d52';
  c.beginPath();
  c.ellipse(0, 0, 8, 13, 0, 0, Math.PI * 2);
  c.fill();
  // Lantern belly.
  c.fillStyle = PALETTE.amber;
  c.shadowColor = PALETTE.amber;
  c.shadowBlur = 16;
  c.beginPath();
  c.arc(0, 4, 6.5, 0, Math.PI * 2);
  c.fill();
  c.shadowBlur = 0;
  c.fillStyle = PALETTE.amberHot;
  c.beginPath();
  c.arc(0, 4, 3, 0, Math.PI * 2);
  c.fill();
  // Antennae.
  c.strokeStyle = '#c9b8ff';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-3, -12);
  c.quadraticCurveTo(-8, -20, -11, -24);
  c.moveTo(3, -12);
  c.quadraticCurveTo(8, -20, 11, -24);
  c.stroke();
  c.restore();
}

function drawParticles(c, world) {
  for (const pt of world.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    if (pt.ring) {
      const t = 1 - a;
      c.strokeStyle = pt.color;
      c.globalAlpha = a * 0.9;
      c.lineWidth = 4 * a + 1;
      c.beginPath();
      c.arc(pt.x, pt.y, 12 + t * pt.size, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
      continue;
    }
    c.globalAlpha = a;
    c.fillStyle = pt.color;
    c.beginPath();
    c.arc(pt.x, pt.y, pt.size * a + 0.6, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  c.font = 'bold 17px "Trebuchet MS", Verdana, sans-serif';
  c.textAlign = 'center';
  for (const f of world.floats) {
    const a = Math.max(0, f.life / f.maxLife);
    c.globalAlpha = a;
    c.fillStyle = f.color;
    c.fillText(f.text, f.x, f.y);
  }
  c.globalAlpha = 1;
}

function drawHud(c, world, muted) {
  // Top bar.
  c.fillStyle = PALETTE.hudPanel;
  roundRect(c, 0, 0, VIEW.w, 62, 0);
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.08)';
  c.fillRect(0, 62, VIEW.w, 1);

  // Lives: lantern flames, top left.
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  for (let i = 0; i < TUNE.flames; i++) {
    drawFlameIcon(c, 40 + i * 34, 34, 1.5, i < world.flames);
  }
  c.fillStyle = PALETTE.dim;
  c.font = '600 13px "Trebuchet MS", Verdana, sans-serif';
  c.fillText('LIGHTS', 150, 30);
  c.fillText('LEFT', 150, 48);

  // Score, top centre, with the light bar under it.
  c.textAlign = 'center';
  c.fillStyle = PALETTE.text;
  c.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  c.fillText(String(world.score).padStart(6, '0'), VIEW.w / 2, 36);
  const barW = 230;
  const barX = VIEW.w / 2 - barW / 2;
  c.fillStyle = 'rgba(255, 255, 255, 0.14)';
  roundRect(c, barX, 44, barW, 9, 4.5);
  c.fill();
  const frac = Math.max(0, world.light / TUNE.lightMax);
  const lg = c.createLinearGradient(barX, 0, barX + barW, 0);
  lg.addColorStop(0, PALETTE.gold);
  lg.addColorStop(1, PALETTE.amberHot);
  c.fillStyle = frac < 0.25 ? PALETTE.danger : lg;
  if (frac > 0) {
    roundRect(c, barX, 44, barW * frac, 9, 4.5);
    c.fill();
  }

  // Wave, top right, with combo under it.
  c.textAlign = 'right';
  c.fillStyle = PALETTE.text;
  c.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  c.fillText(`WAVE ${world.wave}`, VIEW.w - 84, 34);
  if (world.combo >= 2) {
    c.fillStyle = PALETTE.gold;
    c.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
    c.textAlign = 'right';
    c.fillText(`COMBO x${world.combo}`, VIEW.w - 84, 54);
  }

  // Mute state, tiny, bottom left.
  c.textAlign = 'left';
  c.fillStyle = PALETTE.dim;
  c.font = '600 13px "Trebuchet MS", Verdana, sans-serif';
  c.fillText(muted ? 'MUTED (M)' : 'M — MUTE', 18, VIEW.h - 16);

  // Controls hint, bottom centre.
  c.textAlign = 'center';
  c.fillText('WASD / ARROWS move  ·  MOUSE steer  ·  SPACE / CLICK flare  ·  P pause  ·  R restart', VIEW.w / 2, VIEW.h - 16);

  // Touch buttons.
  c.save();
  c.globalAlpha = 0.85;
  c.fillStyle = 'rgba(255, 183, 3, 0.2)';
  c.strokeStyle = PALETTE.amber;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(FLARE_BUTTON.x, FLARE_BUTTON.y, FLARE_BUTTON.r, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = PALETTE.amberHot;
  c.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  c.textAlign = 'center';
  c.fillText('FLARE', FLARE_BUTTON.x, FLARE_BUTTON.y + 5);
  c.fillStyle = 'rgba(157, 148, 199, 0.25)';
  c.beginPath();
  c.arc(PAUSE_BUTTON.x, PAUSE_BUTTON.y, PAUSE_BUTTON.r, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(157, 148, 199, 0.8)';
  c.lineWidth = 1.5;
  c.stroke();
  c.fillStyle = PALETTE.text;
  c.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  c.fillText('II', PAUSE_BUTTON.x, PAUSE_BUTTON.y + 5);
  c.restore();

  // Low-light warning vignette pulse.
  if (world.light < 80 && world.phase === 'playing') {
    const a = (0.22 + Math.sin(world.time * 6) * 0.08) * (1 - world.light / 80);
    const vg = c.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.36, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.78);
    vg.addColorStop(0, 'rgba(120, 10, 30, 0)');
    vg.addColorStop(1, `rgba(120, 10, 30, ${a})`);
    c.fillStyle = vg;
    c.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}

function drawTitle(c, world) {
  c.fillStyle = 'rgba(6, 4, 20, 0.55)';
  c.fillRect(0, 0, VIEW.w, VIEW.h);
  c.textAlign = 'center';
  c.fillStyle = PALETTE.amberHot;
  c.shadowColor = PALETTE.amber;
  c.shadowBlur = 34;
  c.font = 'bold 92px "Trebuchet MS", Verdana, sans-serif';
  c.fillText('LUMEN DRIFT', VIEW.w / 2, 218);
  c.shadowBlur = 0;
  c.fillStyle = PALETTE.text;
  c.font = '600 26px "Trebuchet MS", Verdana, sans-serif';
  c.fillText('Keep the light alive.', VIEW.w / 2, 262);
  c.fillStyle = PALETTE.dim;
  c.font = '17px "Trebuchet MS", Verdana, sans-serif';
  c.fillText('Your lantern is your life, your weapon and your score.', VIEW.w / 2, 296);
  c.fillText('Gather glow-spores to feed it. Flare to burn the wisps — but every flare feeds the dark.', VIEW.w / 2, 322);

  c.fillStyle = 'rgba(255, 255, 255, 0.07)';
  roundRect(c, VIEW.w / 2 - 300, 356, 600, 108, 12);
  c.fill();
  c.fillStyle = PALETTE.text;
  c.font = '16px "Trebuchet MS", Verdana, sans-serif';
  c.fillText('WASD / ARROWS or MOUSE — fly', VIEW.w / 2, 388);
  c.fillText('SPACE or CLICK — flare (burns wisps, costs light)', VIEW.w / 2, 414);
  c.fillText('P — pause    M — mute    R — restart', VIEW.w / 2, 440);

  const blink = Math.floor(world.time * 1.6) % 2 === 0;
  if (blink) {
    c.fillStyle = PALETTE.amberHot;
    c.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
    c.fillText('PRESS ENTER OR CLICK TO PLAY', VIEW.w / 2, 522);
  }
  if (world.best > 0) {
    c.fillStyle = PALETTE.dim;
    c.font = '600 16px "Trebuchet MS", Verdana, sans-serif';
    c.fillText(`BEST THIS SESSION: ${world.best}`, VIEW.w / 2, 556);
  }
}

function drawPaused(c, world) {
  c.fillStyle = 'rgba(6, 4, 20, 0.66)';
  c.fillRect(0, 0, VIEW.w, VIEW.h);
  c.textAlign = 'center';
  c.fillStyle = PALETTE.text;
  c.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  c.fillText('PAUSED', VIEW.w / 2, 320);
  c.fillStyle = PALETTE.dim;
  c.font = '20px "Trebuchet MS", Verdana, sans-serif';
  c.fillText('P or ESC — resume      R — restart      M — mute', VIEW.w / 2, 366);
}

function drawOver(c, world) {
  c.fillStyle = 'rgba(6, 4, 20, 0.72)';
  c.fillRect(0, 0, VIEW.w, VIEW.h);
  c.textAlign = 'center';
  c.fillStyle = PALETTE.danger;
  c.shadowColor = PALETTE.danger;
  c.shadowBlur = 26;
  c.font = 'bold 76px "Trebuchet MS", Verdana, sans-serif';
  c.fillText('GAME OVER', VIEW.w / 2, 208);
  c.shadowBlur = 0;
  c.fillStyle = PALETTE.amberHot;
  c.font = '600 24px "Trebuchet MS", Verdana, sans-serif';
  c.fillText(world.overReason, VIEW.w / 2, 252);
  c.fillStyle = PALETTE.dim;
  c.font = '600 16px "Trebuchet MS", Verdana, sans-serif';
  c.fillText('FINAL SCORE', VIEW.w / 2, 300);
  c.fillStyle = PALETTE.text;
  c.font = 'bold 72px "Trebuchet MS", Verdana, sans-serif';
  c.fillText(String(world.score), VIEW.w / 2, 372);
  c.fillStyle = PALETTE.text;
  c.font = '19px "Trebuchet MS", Verdana, sans-serif';
  c.fillText(
    `WAVE ${world.wave}    ·    SPORES ${world.stats.spores}    ·    WISPS BURNED ${world.stats.burned}    ·    NEAR MISSES ${world.stats.nearMiss}`,
    VIEW.w / 2,
    420,
  );
  c.fillStyle = PALETTE.gold;
  c.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  c.fillText(`BEST THIS SESSION: ${world.best}`, VIEW.w / 2, 458);
  if (world.overLock <= 0) {
    const blink = Math.floor(world.time * 1.6) % 2 === 0;
    if (blink) {
      c.fillStyle = PALETTE.amberHot;
      c.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
      c.fillText('PRESS R OR CLICK — PLAY AGAIN', VIEW.w / 2, 522);
    }
  }
}

export function render(c, world, muted) {
  if (!bgCanvas) bgCanvas = buildBackground();
  c.save();
  if (world.shake > 0.2) {
    c.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  c.drawImage(bgCanvas, 0, 0);
  for (const s of world.spores) drawSpore(c, s, world.time);
  for (const w of world.wisps) drawWisp(c, w, world.time);
  drawPlayer(c, world, world.time);
  drawParticles(c, world);
  c.restore();

  if (world.phase === 'playing' || world.phase === 'paused') drawHud(c, world, muted);
  if (world.phase === 'title') drawTitle(c, world);
  else if (world.phase === 'paused') drawPaused(c, world);
  else if (world.phase === 'over') {
    drawHud(c, world, muted);
    drawOver(c, world);
  }
}
