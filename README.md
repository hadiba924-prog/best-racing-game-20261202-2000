# Ember Coast GP — Sunset Sprint

![bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)
![rank](https://make.fun/badge/best-racing-game-20261202-2000/hadiba924-prog/best-racing-game-20261202-2000/rank.svg)
![reward](https://make.fun/badge/best-racing-game-20261202-2000/hadiba924-prog/best-racing-game-20261202-2000/reward.svg)

A complete pseudo-3D racing game that runs offline in a desktop browser from
static files. One coastal loop at sunset, six cars, three laps — no network,
no libraries, all art and sound drawn and synthesised in code.

## The race

**Ember Coast GP** is a sunset sprint around a coastal loop: the Palm Sweeper,
the Dune Rise, a tight hairpin, an S-bend through town, the long Sunset
Straight and the Cliff Sweeper home. Three laps, five AI rivals, checkpoints
at every quarter of the lap, and a checkered finish gantry that means
something.

- **Three cars that play differently** — pick on the title screen:
  SUNSET GT (balanced), COASTAL S (highest top speed, slow off the line),
  DUNE RALLY (quick launch, grips the corners).
- **Corners reward braking early** — carry too much speed in and the
  centrifugal push throws you wide onto the sand; brake early, hold the line,
  and you keep your speed.
- **Drift** with Space: a bigger slide, a puff of smoke and a "DRIFT!" callout,
  at the cost of speed — use it to rotate the car through the hairpin.
- **A field that stays close** — rivals rubber-band gently, wander across the
  road and slow for corners, so the pack is still together on the last lap.
- **Full HUD**: lap counter, live position (P1/6 … P6/6), speed in km/h,
  race time, best lap, checkpoint dots, and a live minimap with every car.
- **A start that feels like a start**: three red lights, beeps, then green
  and "GO!".
- **Synth sound**: engine hum that follows your speed, skid and sand noise,
  checkpoint chimes and a finish fanfare. M to mute.

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake |
| ← → / A D | Steer |
| Space | Drift (handbrake) |
| Enter | Start race |
| R | Restart race |
| M | Mute |

Mouse works too: click a car card, then START RACE.

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome, for example:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

## How it is built

- `game/src/track.js` — the coastal loop: curves, hills, themes, checkpoints,
  roadside dressing and the minimap centreline.
- `game/src/car.js` — the three player cars, five AI rivals, physics and
  ranking by progress.
- `game/src/render.js` — the pseudo-3D road renderer, sunset sky, vector car
  art and roadside sprites.
- `game/src/audio.js` — WebAudio synth: engine, skids, beeps, chimes, fanfare.
- `game/src/input.js` — keyboard and mouse input.
- `game/src/hud.js` — lap, position, speed, time, minimap, messages, results.
- `game/src/main.js` — state machine, fixed-step loop, laps, collisions.
- `game/src/shots.js` — staged screenshot states (real game, frozen frames).
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored make.fun
  library.

## Screenshots

1. `1-cover.jpg` — lap 2 on the Palm Sweeper, chasing the pack.
2. `2-start.jpg` — title screen over the attract mode.
3. `3-drift.jpg` — the hairpin, drifting with smoke.
4. `4-finish.jpg` — the results screen after a close race.

## License

MIT — see [LICENSE](LICENSE).
