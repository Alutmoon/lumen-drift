// Lumen Drift — every tunable number and colour in one place.
// The game is a lantern-moth arcade game: your light is your life, your
// ammo and your score multiplier all at once.

export const VIEW = { w: 1280, h: 720 };

export const PALETTE = {
  bgTop: '#0b0a24',
  bgMid: '#141133',
  bgBottom: '#1d1440',
  cavern: '#0a0820',
  amber: '#ffc857',
  amberHot: '#ffe9a8',
  gold: '#ffb703',
  cyan: '#7df9e8',
  spore: '#8affc1',
  wispBody: '#2a1a4d',
  wispRim: '#e04df0',
  wispEye: '#ffffff',
  darterRim: '#ff5d8f',
  fiendRim: '#b388ff',
  text: '#f4f1ff',
  dim: '#9d94c7',
  danger: '#ff5964',
  hudPanel: 'rgba(8, 6, 26, 0.55)',
};

export const TUNE = {
  // Player
  accel: 2600,
  maxSpeed: 430,
  damping: 0.9, // velocity kept per 60 Hz step (0.9 => snappy but smooth)
  radius: 14,
  // Light — the resource that is health, ammo and multiplier fuel.
  lightMax: 320,
  lightStart: 250,
  lightDrain: 5.5, // per second, plus wave * lightDrainPerWave
  lightDrainPerWave: 0.45,
  sporeLight: 42,
  hitLightLoss: 45,
  flareCost: 38,
  flareRadius: 250,
  flareTime: 0.5,
  flareCooldown: 1.1,
  // Lives
  flames: 3,
  invulnTime: 1.6,
  // Scoring
  sporeScore: 10,
  burnScore: 25,
  miniScore: 10,
  darterScore: 40,
  fiendScore: 60,
  nearMissScore: 5,
  nearMissRadius: 52,
  comboWindow: 3.0,
  comboMax: 8,
  // Spawning
  sporeCap: 7,
  sporeInterval: 1.6,
  wispIntervalBase: 1.5,
  wispIntervalPerWave: 0.09,
  wispIntervalMin: 0.55,
  wispCapBase: 5,
  wispCapPerWave: 2,
  wispCapMax: 22,
  wispSpeedBase: 55,
  wispSpeedPerWave: 9,
  darterFromWave: 2,
  fiendEveryWaves: 3,
  // Waves
  waveLength: 22, // seconds per wave
  // Juice
  shakeOnHit: 13,
  shakeOnBurn: 3,
  hitstopBurn: 0.05,
  hitstopHit: 0.09,
  knockback: 380,
};
