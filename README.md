# Lumen Drift

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Alutmoon/lumen-drift/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Alutmoon/lumen-drift/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Lumen Drift** — a lantern-moth arcade game. Your light is your life, your weapon and your score.

You are Pip, a lantern-moth in a lightless cavern. Your lantern glow shrinks
every second. Gather glow-spores to feed it. Shadow wisps hunt you — hold
flare to burn them in a nova of light, but every flare feeds the dark.
Chain burns into a combo, survive the waves, and don't let the light die.

## Why it is original

No shooting, no falling blocks, no snake, no maze. The single resource —
light — is health, ammunition and score multiplier at the same time, so
every decision is a trade: flare now and burn three wisps, or save the
light and dodge. A near miss pays, a burn chains, and the dark always wins
if you stand still.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — `game/index.html` plays offline in a desktop browser,
no network request, no build step.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Fly |
| Mouse | Steer toward the pointer |
| Space / click | Flare (burns nearby wisps, costs light) |
| Touch drag | Fly · on-screen FLARE button |
| P / Esc | Pause |
| M | Mute |
| R | Restart |

## Rules

- Score: spore +10, wisp burned +25 × combo (up to ×8), darter +40, gloomfiend +60, near miss +5.
- 3 lantern-flames (lives). A wisp touch costs one flame and 45 light.
- Game over when the flames run out or the light reaches zero.
- Every 22 seconds a new wave: faster wisps, more of them; darters from
  wave 2, gloomfiends (which split into three) every 3rd wave.

## Tech

- Canvas 2D at 60 fps, fixed-step simulation, zero dependencies.
- All sound synthesized live with the Web Audio API (pickups, flares,
  hits, wave chimes, ambient drone) — no audio files.
- All art drawn in code (gradients, particles, screen shake, hitstop,
  damage floats) — no image assets.
- `main.ts` (Node 22) hands the game in: it copies `game/` and
  `screenshots/` to the output and writes `dossier.json` with the kit's
  `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=alutmoon&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
