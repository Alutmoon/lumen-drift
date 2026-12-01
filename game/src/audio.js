// Lumen Drift — every sound is synthesized with the Web Audio API.
// No audio files are shipped; the game makes no network request.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.pad = null;
    this.muted = false;
    this.noiseBuf = null;
  }

  /** Create the context on a user gesture; safe to call repeatedly. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.startPad();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
    }
  }

  /** Quiet two-oscillator drone under the game; starts once, stays quiet. */
  startPad() {
    if (!this.ctx || this.pad) return;
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.045;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = 55;
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = 82.41;
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    o1.connect(filter);
    o2.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    o1.start();
    o2.start();
    lfo.start();
    this.pad = { o1, o2, lfo, gain };
  }

  /** Short sine blip gliding from f0 to f1. */
  blip(f0, f1, dur, vol, type = 'sine', when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Filtered noise burst, for whooshes and thuds. */
  noise(dur, vol, f0, f1, type = 'bandpass', when = 0) {
    if (!this.ctx || !this.noiseBuf) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(f0, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  pickup() {
    this.blip(880, 1318, 0.09, 0.22);
    this.blip(1318, 1760, 0.08, 0.14, 'sine', 0.05);
  }

  flare() {
    this.noise(0.45, 0.3, 400, 2600);
    this.blip(220, 660, 0.3, 0.16, 'triangle');
  }

  burn(combo) {
    const base = 520 + Math.min(combo, 8) * 60;
    this.blip(base, base * 0.5, 0.12, 0.2, 'square');
    this.noise(0.12, 0.18, 1800, 500);
  }

  hit() {
    this.blip(130, 48, 0.28, 0.4, 'sine');
    this.noise(0.2, 0.3, 300, 90, 'lowpass');
  }

  wave() {
    this.blip(523, 523, 0.12, 0.16);
    this.blip(659, 659, 0.12, 0.16, 'sine', 0.09);
    this.blip(784, 784, 0.2, 0.18, 'sine', 0.18);
  }

  gameOver() {
    this.blip(392, 392, 0.25, 0.22, 'triangle');
    this.blip(311, 311, 0.25, 0.22, 'triangle', 0.22);
    this.blip(233, 220, 0.6, 0.24, 'triangle', 0.44);
  }

  click() {
    this.blip(660, 660, 0.05, 0.12, 'square');
  }
}
