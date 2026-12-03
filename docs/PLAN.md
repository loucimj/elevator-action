# Plan

Working title "Shaft Runner", released as **Thirty Down**.

An agent drops onto the roof of a 30-floor tower and has to reach the getaway
car in the garage. Pink-marked doors hide files; every file must be collected
before the garage exit unlocks. Elevators, stairs and escalators connect the
floors. Grey-coat guards come out of the plain doors.

## Build order

1. Loop (fixed 60 Hz, interpolated render) and input (keyboard + gamepad)
2. Player movement (walk, jump, crouch, gravity, slabs)
3. Elevators (ride inside, ride on top, call up/down, crush above/below)
4. Doors and items, exit lock
5. Enemies (spawn from plain doors, walk, crouch, shoot, ride elevators), shooting, jump-kick, lights
6. Scoring, lives, high score, difficulty per building
7. Audio (Web Audio SFX + looping original tune)
8. Title, pause, level clear, game over screens
9. Polish, tests, single-file build, README
10. Optional: Tauri macOS workflow

## File structure

```
index.html              Vite entry
vite.config.ts          single-file inlining plugin + vitest config
src/
  main.ts               bootstrap: canvas, loop, state machine, audio wiring
  core/constants.ts     resolution, physics and geometry constants
  core/rng.ts           seeded RNG (mulberry32)
  core/loop.ts          fixed-timestep loop with interpolation alpha
  core/types.ts         shared types (Rect, Body, Facing)
  input/input.ts        keyboard + Gamepad API -> action snapshot
  world/level.ts        seeded building generation (floors, shafts, stairs, doors, lights)
  world/geometry.ts     floor/slab coordinates, solids per floor
  entities/player.ts    player state + movement
  entities/enemy.ts     enemy state
  entities/elevator.ts  elevator car movement, riders, crush rules
  entities/bullet.ts    bullets
  entities/door.ts      doors (marked/plain), item pickup
  entities/light.ts     ceiling lights and darkness
  logic/collision.ts    AABB overlap + axis-separated resolution
  logic/physics.ts      body integration against solids
  logic/ai.ts           enemy decisions
  logic/spawn.ts        enemy spawn rules
  logic/game.ts         world step (pure, no DOM), events for audio/score
  logic/difficulty.ts   per-building tuning
  render/palette.ts     colours
  render/sprites.ts     pixel-array sprites, pre-rendered to canvases
  render/font.ts        3x5 pixel font
  render/renderer.ts    world + camera drawing, integer scaling
  ui/hud.ts             HUD and overlay screens
  audio/audio.ts        Web Audio SFX + sequencer for the loop tune
  state/machine.ts      title / playing / paused / levelClear / gameOver
  state/storage.ts      high score (localStorage, try/catch)
tests/                  vitest unit tests
```
