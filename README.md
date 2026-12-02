# Ember Coast Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/waloaq/racing-game/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/waloaq/racing-game/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A top-down 2D circuit racer, built from scratch for the Make.Fun
"Make the best racing game" bounty. Static files only — no network, no
libraries, no build step. Open `game/index.html` from any static server
(`node serve.ts` serves it at http://localhost:8080).

## The game

Two original circuits — the flowing seaside **Ember Coast** and the tight
**Harbor Hairpins** — each a closed spline track with boost pads, red/white
curbs, sand runoff, grandstands and palms. Three laps, four cars: you
against Mara, Juno and Theo, rubber-banded so the field stays close.

Pick your car: the balanced **Comet GT**, the fastest-but-twitchy
**Kestrel S**, or the grippy launching **Bison 4x4**. Each has its own
silhouette, top speed, acceleration and grip.

Driving is arcade: throttle and brake, steering that tightens as you slow,
Space to handbrake-drift (smoke, skid marks, tighter rotation), grass that
saps your speed, walls that push back and spin you on a hard hit, boost
pads that fire you down the straight, and car-to-car bumps. Laps only
count when you pass all three checkpoints in order; positions are ranked
by distance travelled, with a wrong-way warning if you turn around.

The HUD shows lap, position, track, race time, last and best laps, a big
speed readout with DRIFT! / BOOST! / OFF TRACK calls, a progress strip for
all four cars and a live minimap. Countdown lights, GO!, lap calls,
FINAL LAP and FINISH! mark the race; the results table shows every
driver's best lap and total. Sound is synthesised WebAudio — engine tone,
skid noise, countdown beeps and a finish jingle.

## Controls

- **Arrows / WASD** — drive
- **Space** — handbrake drift
- **R** — reset to track
- **P / Esc** — pause
- **M** — mute
- **Enter** — start / race again
- **Mouse** — pick a car or track, start the race, race again

## Layout

- `game/index.html` — the page
- `game/src/config.js` — cars, tracks, tuning
- `game/src/random.js` — seeded RNG and math helpers
- `game/src/track.js` — spline, arc length, curvature, scenery
- `game/src/physics.js` — car movement, drift, walls, laps
- `game/src/ai.js` — opponent drivers
- `game/src/render.js` — world, cars, HUD, menus
- `game/src/audio.js` — synthesised sound
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — screenshot staging (`?shot=title|race|finish|results`)
- `game/src/main.js` — states, loop, timing
- `main.ts` — the entry program (Node 22 stdlib only)
- `serve.ts` — local static server for play-testing
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
