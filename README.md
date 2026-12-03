# Thirty Down

An original 2D arcade elevator spy platform-shooter for the browser and macOS,
written in strict TypeScript with an HTML5 Canvas renderer, Web Audio sound and
no runtime dependencies. (Repository working title: **Shaft Runner**.)

You are Agent Wren, a courier in a teal coat and orange scarf. You drop onto the
roof of a 30-floor tower at night and have to reach the getaway car in the
garage. Pink doors hide stolen files: step inside every one of them before the
garage exit unlocks. Wardens in maroon coats and glowing visors keep coming out of
the plain blue doors.

## Name

Final name: **Thirty Down**. Three original alternatives that were considered:

1. **Thirty Down** (chosen): thirty floors, one way out
2. **Lobby Zero**
3. **Dead Drop Tower**

All characters, sprites, palette, sound effects, music and level layouts are
original and generated in code. No assets from any existing game are used.

## Run it

```sh
npm install
npm run dev       # dev server with hot reload (http://localhost:5173)
npm run build     # type-checks, then writes dist/index.html
npm test          # Vitest unit tests
npm run lint      # ESLint + Prettier check
npm run typecheck # tsc --noEmit
```

`npm run build` produces a single self-contained `dist/index.html`: JavaScript
and CSS are inlined, there are no other files and no network requests.

### Opening the built game on macOS

1. Run `npm run build`.
2. In Finder, open the `dist` folder and double-click `index.html`. It opens in
   your default browser (Safari or Chrome both work) straight from `file://`.
   If another app claims `.html` files, right-click the file, choose
   **Open With**, then Safari or Google Chrome.
3. Click the page once if the keyboard does not respond, then press **Enter**.

You can copy `dist/index.html` anywhere (or rename it, e.g. `thirty-down.html`);
it is the whole game.

## Controls

| Action                    | Keyboard                          | Gamepad (standard mapping) |
| ------------------------- | --------------------------------- | -------------------------- |
| Move                      | Arrow keys or A / D               | D-pad or left stick        |
| Jump (kick when airborne) | Z or Space                        | A (or Y)                   |
| Shoot                     | X                                 | B (or X)                   |
| Crouch                    | Down or S                         | D-pad down                 |
| Enter a pink door         | Up or W                           | D-pad up                   |
| Ride an elevator          | Up / Down while inside            | D-pad up / down            |
| Use stairs or escalator   | Down at the top, Up at the bottom | D-pad                      |
| Pause                     | P                                 | Start                      |
| Load your own music       | L (title or pause)                |                            |
| Back to built-in music    | K (title or pause)                |                            |
| Mute                      | M                                 | Select / Back              |
| Start / continue          | Enter                             | Start                      |

The game pauses itself when the window loses focus.

## How to play

- **Files.** Each building has 6 to 10 pink doors spread through the tower. Stand
  in front of one and press Up to slip inside and grab the file (+500). The HUD
  shows `FILES n/total`. The garage exit stays locked (red) until you have them
  all, so you may need to ride back up.
- **Elevators.** Step into a parked car and hold Up or Down to move it a floor at
  a time. You can also ride on the roof of a car. Shafts are open holes wherever
  the car is not, so you can drop down them, onto a car roof or into the pit.
  - A rider on the **roof** is crushed when the car reaches the top of its shaft.
  - Anyone standing **under** a descending car (in the pit or in the shaft) is
    crushed. Wardens can be crushed too (+300).
  - **Falls hurt.** Dropping one floor (onto the floor below or a car roof) is
    fine; a fall of more than about 1.7 floors (`FALL_DEATH_HEIGHT`, 80 px from
    the highest point of the fall) costs a life. Riding a moving car is never
    a fall. No route requires a long drop: every floor links to the next by an
    elevator, stairs or an escalator.
  - Cars patrol on their own when nobody is driving, and Wardens ride them to
    reach your floor. Small lamps next to each landing show where a car waits.
- **Stairs and escalators** replace elevators in some sections. Press Down at the
  top landing or Up at the bottom. Escalators carry you on their own.
- **Wardens** step out of blue doors on and around your floor, walk, crouch and
  fire. Standing shots fly high (crouch under them); crouching shots fly low
  (jump over them). Crouch-shoot to hit a crouching Warden. Shot +100.
- **Jump-kick** a Warden at close range (+150).
- **Lights.** Shoot a ceiling lamp (jump and fire) to black the floor out for a
  few seconds: Wardens cannot see you unless you are right next to them, and a
  falling lamp knocks out anyone below it (+300).
- **Lives and score.** 3 lives, an extra life every 20 000 points, building bonus
  of 1000 x building number. The high score is kept in `localStorage` (if the
  browser blocks storage the game still runs).
- **Difficulty.** Every building you clear is a new seeded layout with more
  files, faster Wardens, faster bullets, longer bursts and more Wardens at once.

## Sound

The audio imitates an early-80s arcade sound chip (AY-3-8910 style) in software:

- Three square-wave voices and one noise voice. Pitches are quantised the way
  the chip does it, `1 789 772.5 Hz / (16 x integer period)`, so notes carry the
  slightly-off chip tuning.
- 4-bit logarithmic volume, stepped once per 60 Hz driver tick; levels glide over
  about 1 ms so steps never click.
- A 17-bit LFSR noise generator for gunshots, kicks, the light-shatter crackle,
  crushes and drums, plus a light 8 kHz lowpass and a touch of 8-bit crush.
- Effects and music are stored as 60 Hz register tracks, like an arcade sound
  driver: player and Warden gunshots (distinct), jump, kick, enemy down, lamp
  shatter, door, file pickup arpeggio, elevator hum while a car moves near you,
  arrival ding, crush, death jingle, a whistle-down on a fatal fall, stage-clear
  fanfare, game over, extra life, locked exit.
- Music is an original spy-flavoured loop for two square voices and noise
  percussion, with a separate intro jingle on the title screen. Music ducks
  under effects.
- The chip runs on the main thread and streams through a tiny AudioWorklet
  (loaded from a `data:` URL so it works from `file://`), with a scheduled-buffer
  fallback. Audio starts on the first key or gamepad press; M mutes.

`npm run audio:demo -- out.wav` renders the intro, every effect and a few bars
of the loop offline to a WAV file (no browser needed).

### Your own music

On the title screen (or while paused) press **L** and pick any audio file your
browser can decode (MP3, AAC/M4A, WAV, and OGG in Chrome). It loops in place of
the built-in tune, ducks under effects the same way and follows M (mute). Press
**K** to go back to the built-in loop. The file is decoded in memory only: it is
never uploaded, copied or stored. The game only remembers (in `localStorage`)
that you used a custom track, so the hint changes to "L: change music, K:
built-in music". If a file cannot be decoded, a message appears and the
built-in loop plays.

## Tech and architecture

- TypeScript (strict), Vite, Canvas 2D, Web Audio. No game engine, no runtime deps.
- Internal resolution 256x224, integer-scaled to the window with nearest-neighbour
  sampling, letterboxed, sized in device pixels so it stays crisp on Retina.
- Fixed 60 Hz simulation with interpolated rendering (`src/core/loop.ts`).
- Game logic is pure and DOM-free (`src/logic`, `src/entities`, `src/world`), so it
  runs in Vitest under Node. Rendering and audio only read state and the per-tick
  event list.
- Each building is generated from a seeded RNG (`src/world/level.ts`), so the same
  seed and building number always give the same tower.

```
src/
  main.ts               bootstrap: canvas, loop, state machine, audio wiring
  core/                 constants, seeded RNG, fixed-timestep loop, math, types
  input/input.ts        keyboard + Gamepad API -> per-tick action snapshot
  world/level.ts        seeded tower generation (shafts, stairs, escalators, doors, lights)
  world/geometry.ts     floor/slab coordinates and static collision geometry
  entities/             player, enemy, elevator (movement + crush rules), bullet, door, light
  logic/collision.ts    AABB helpers
  logic/physics.ts      axis-separated movement with step-up
  logic/ai.ts           Warden behaviour
  logic/spawn.ts        enemy spawn rules
  logic/difficulty.ts   per-building tuning
  logic/game.ts         one fixed tick of the world
  logic/state.ts        game state type, events, scoring helpers
  render/               palette, pixel font, pixel-array sprites, world renderer
  ui/                   HUD and title / pause / clear / game-over screens
  audio/                chip model (psg), envelopes, SFX tracks, music sequencer, driver,
                        Web Audio output, custom-music state
  state/                screen state machine, high-score storage
tests/                  Vitest: collision, elevator + crush, spawn, level, game, falls, audio, music choice
```

`vite.config.ts` contains a small plugin that inlines the built script (as a
classic, non-module IIFE) and the CSS into `index.html`, which is what makes it
work from `file://`.

## macOS app (optional, Tauri)

`.github/workflows/macos-app.yml` runs on `macos-latest`: it installs Rust with the
`aarch64-apple-darwin` and `x86_64-apple-darwin` targets, builds `dist/`, wraps it
with Tauri 2 (`src-tauri/`, `frontendDist: ../dist`) using
`tauri build --target universal-apple-darwin`, and uploads
`ThirtyDown-macos-universal-unsigned` (a zip of `Thirty Down.app`) as a build
artifact, along with the single-file HTML.

The app is **not signed or notarised**. The first time you open it, macOS will
refuse a normal double-click: **right-click (or Control-click) the app and choose
Open**, then confirm. After that it opens normally. On recent macOS versions you
may instead need System Settings > Privacy & Security > **Open Anyway**.

To build locally on a Mac with Rust installed:

```sh
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm run build
npm run tauri -- build --target universal-apple-darwin --bundles app
```

## Testing aid

`VITE_START_FLOOR=28 npm run build` makes a build whose first building starts on
floor index 28 (near the garage) for quick visual checks. Release builds start on
the roof.

## Not implemented / simplified

- Wardens use elevators but not stairs or escalators.
- Escalators carry you in the direction you stepped on, rather than having fixed
  up and down lanes.
- Gamepad support targets the browser "standard" mapping only; there is no
  rebinding screen.
- The Tauri app is an unsigned wrapper around the web build (no native menus,
  no code signing or notarisation).
