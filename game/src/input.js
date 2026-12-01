// Lumen Drift — keyboard, mouse and touch in one place.
// The game reads a drained event queue each step, so one press is one
// action even if the frame rate dips. Pointer coordinates are in the
// canvas's own 1280x720 space.

import { VIEW } from './config.js';

export const FLARE_BUTTON = { x: VIEW.w - 96, y: VIEW.h - 96, r: 56 };
export const PAUSE_BUTTON = { x: VIEW.w - 40, y: 40, r: 24 };

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.events = [];
    this.pointer = { x: VIEW.w / 2, y: VIEW.h / 2, active: false, down: false, movedAt: -10 };
    this.time = 0;
    this.attach(canvas);
  }

  attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code === 'KeyF') this.events.push('flare');
      else if (e.code === 'Enter') this.events.push('start');
      else if (e.code === 'KeyP' || e.code === 'Escape') this.events.push('pause');
      else if (e.code === 'KeyM') this.events.push('mute');
      else if (e.code === 'KeyR') this.events.push('restart');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.events.push('autopause');
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.events.push('autopause');
    });

    const toGame = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * VIEW.w,
        y: ((clientY - rect.top) / rect.height) * VIEW.h,
      };
    };
    canvas.addEventListener('pointermove', (e) => {
      const p = toGame(e.clientX, e.clientY);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
      this.pointer.active = true;
      this.pointer.movedAt = this.time;
    });
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const p = toGame(e.clientX, e.clientY);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
      this.pointer.active = true;
      this.pointer.down = true;
      this.pointer.movedAt = this.time;
      const dFlare = Math.hypot(p.x - FLARE_BUTTON.x, p.y - FLARE_BUTTON.y);
      const dPause = Math.hypot(p.x - PAUSE_BUTTON.x, p.y - PAUSE_BUTTON.y);
      if (dFlare <= FLARE_BUTTON.r) this.events.push('flare');
      else if (dPause <= PAUSE_BUTTON.r) this.events.push('pause');
      else this.events.push('tap');
    });
    canvas.addEventListener('pointerup', () => {
      this.pointer.down = false;
    });
    canvas.addEventListener('pointercancel', () => {
      this.pointer.down = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Movement axis from WASD / arrows: -1, 0 or 1 per axis. */
  axis() {
    const k = this.keys;
    const x = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    const y = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
    return { x, y };
  }

  get anyKey() {
    return this.keys.size > 0;
  }

  /** Pointer steering is fresh when the pointer moved in the last 2 s. */
  get pointerFresh() {
    return this.pointer.active && this.time - this.pointer.movedAt < 2;
  }

  /** Drain the queued events (call once per step). */
  drain() {
    const out = this.events;
    this.events = [];
    return out;
  }
}
