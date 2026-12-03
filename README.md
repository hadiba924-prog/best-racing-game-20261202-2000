# Ember Coast GP — Sunset Sprint

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/hadiba924-prog/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/hadiba924-prog/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

An original pseudo-3D sunset coastal circuit racer. One coastal loop at
sunset, 3 laps against 5 AI rivals — no libraries, no images, no network:
every car, palm, billboard and the sunset itself is drawn in code.

## The race

The 860-segment coastal loop runs through Palm Sweeper, Dune Rise, a tight
hairpin, an S-bend through town, the Sunset Straight, Cliff Sweeper and the
run home. Checkpoints sit at every quarter lap, and the race ends under a
checkered FINISH gantry after a 3-red-lights countdown to green and "GO!".

Corners reward braking early: centrifugal push throws the car wide onto the
sand if you carry too much speed in. Hold Space to drift through the
hairpin — smoke and a "DRIFT!" callout included. Rivals rubber-band gently
and slow for corners, so the field stays close to the flag.

## The cars

Pick your car on the title screen with ←/→ or the mouse. Each one drives
differently:

- **SUNSET GT** — balanced, the all-rounder.
- **COASTAL S** — highest top speed, slowest launch.
- **DUNE RALLY** — quickest launch, grippiest in the corners.

## HUD and sound

The HUD stays big and readable at speed: lap (LAP 2/3), position (P3/6),
speed in km/h, race time, best lap, checkpoint dots and a live minimap
showing every car. Sound is 100% synthesised with WebAudio — engine hum
that rises with speed, skid and sand noise, countdown beeps, checkpoint
chimes and a finish fanfare. Press M to mute.

## Controls

| Input | Action |
| --- | --- |
| Arrow keys / WASD | Drive (steer, accelerate, brake) |
| Space | Drift (smoke + "DRIFT!" callout) |
| Enter | Start the race |
| R | Restart |
| M | Mute |
| Mouse | Pick a car, press START RACE |

## Driving tips

- **Brake before the corner, not in it.** Carry too much speed into
  Palm Sweeper or Cliff Sweeper and the centrifugal push throws you
  onto the sand.
- **Drift the hairpin.** A Space drift through the tight hairpin keeps
  your speed up where braking would kill it.
- **Pick the car for the track.** DUNE RALLY's grip pays off in the
  S-bend through town; COASTAL S stretches its legs on the Sunset
  Straight. SUNSET GT is the safe pick if you are learning the loop.
- **Watch the checkpoint dots.** They mark every quarter lap and chime
  as you pass them, so they tell you how far through the lap you are —
  three dots lit means the finish gantry is just ahead.

## How to run

Open `game/index.html` in any modern browser — the game runs entirely
locally. Or run the entry program, which copies the game and the
screenshots into the output directory and writes the entry dossier:

```sh
node main.ts
```

`main.ts` is Node 22, standard library only. It copies `game/` and
`screenshots/` to `$MAKEFUN_OUTPUT_DIR` (default `/output`) and writes
`dossier.json` there.

## Files

- `main.ts` — entry program (Node 22 stdlib-only).
- `game/index.html`, `game/style.css` — the game shell.
- `game/src/` — `track.js`, `car.js`, `render.js`, `audio.js`,
  `input.js`, `hud.js`, `main.js`, `shots.js`, one clear job each.
  `shots.js` stages the screenshot states: it starts the real game,
  drives it with the real autopilot for a fixed number of steps, then
  renders one frame and freezes — every pixel in a screenshot comes
  from the game's own renderer, nothing drawn by hand.
- `screenshots/` — 4 real renders of the game's own code: the cover
  (lap 2, chasing the pack on the sweeper), the title screen, a hairpin
  drift, and the finish results.
- `vendor/makefun-game.ts` — kit dossier builder (unmodified kit copy).

## Verified

- Full autodrive race in headless Chrome, zero console errors: finished
  P3/6 in 57.0 s, best lap 17.6 s, top speed 274 km/h; lap counter,
  speed, position, checkpoints and finish line all confirmed live.
- `main.ts` run twice with different output directories — byte-identical
  output (deterministic).
- 4 screenshots, each 1280×480 JPEG, all renders of the game itself.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Aldi Sopa.
