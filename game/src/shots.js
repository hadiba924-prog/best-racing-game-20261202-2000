// Ember Coast GP — staged screenshot states. Each shot starts the real game,
// drives it with the real autopilot for a fixed number of fixed steps, then
// renders one frame and freezes. Nothing here draws anything by hand: every
// pixel in a screenshot comes from the game's own renderer.
//
// api: { state, track, startRace, step, render, hud, finishRace }

import { SEGMENT_LENGTH } from './track.js';

function runSteps(api, n) {
  for (let i = 0; i < n; i++) api.step();
}

// Place rivals in a little pack around the player so the shot shows a race,
// not an empty road: two ahead to chase, three behind — the player sits P3/6.
function packRivals(api, lead) {
  const s = api.state;
  s.rivals.forEach((rival, i) => {
    const ahead = i < 2 ? lead * (i + 1) : -lead * (i - 1);
    rival.z = s.player.z + ahead;
    rival.x = (i % 2 === 0 ? -0.5 : 0.5) + (i % 3) * 0.1;
    rival.speed = s.player.speed * (0.97 - i * 0.01);
    rival.distance = s.player.distance + ahead;
  });
}

function stageRace(api, lap, segmentIndex, speed, steps) {
  const s = api.state;
  s.selectedCar = 0;
  api.startRace();
  s.phase = 'race';
  s.player.lap = lap;
  s.player.z = segmentIndex * SEGMENT_LENGTH;
  s.player.distance = (lap - 1) * api.track.trackLength + s.player.z;
  s.player.speed = speed;
  s.raceTime = (lap - 1) * 52000 + 8000;
  s.lapStart = (lap - 1) * 52000;
  s.checkpointsDone = lap > 1 ? 2 : 0;
  api.hud.setLap(lap);
  api.hud.setCheckpoints(s.checkpointsDone, 3);
  api.hud.setLights(4);
  packRivals(api, 1500);
  runSteps(api, steps);
  api.render();
}

export function applyShot(mode, api) {
  const s = api.state;
  if (mode === 'cover') {
    // Mid-race on the Home Sweeper: the player chasing a pack through a
    // left-hander at speed, lap 2, sun low over the coast.
    stageRace(api, 2, 700, 9800, 60);
  } else if (mode === 'drift') {
    // Hairpin, handbrake on: the car sliding with smoke. Few steps from deep
    // inside the hairpin's hold, so the car is still sliding and the smoke is
    // still in the air when the frame freezes.
    stageRace(api, 2, 285, 7600, 25);
  } else if (mode === 'start') {
    // Title screen over the attract mode: the road rolls by behind the menu.
    api.hud.showTitle();
    runSteps(api, 260);
    api.render();
  } else if (mode === 'finish') {
    // Results screen after a close race: a rival just ahead on progress.
    s.selectedCar = 0;
    api.startRace();
    s.phase = 'race';
    s.player.lap = 3;
    s.player.z = api.track.trackLength - SEGMENT_LENGTH * 2;
    s.player.distance = 2 * api.track.trackLength + s.player.z;
    s.player.speed = 10800;
    s.raceTime = 2 * 52000 + 47000;
    s.lapStart = 2 * 52000;
    s.rivals[0].distance = s.player.distance + 900;
    s.rivals[0].lap = 3;
    s.rivals[0].z = s.player.z + 900;
    s.rivals[0].speed = 11000;
    // The rest of the field is staged a believable few seconds behind.
    for (let i = 1; i < s.rivals.length; i++) {
      const gap = i * 6000;
      s.rivals[i].distance = s.player.distance - gap;
      s.rivals[i].z = s.player.z - gap;
      s.rivals[i].speed = 10800;
      s.rivals[i].lap = 3;
    }
    runSteps(api, 40);
    // The player crosses the line a few steps in, which already finishes the
    // race; only force it if that crossing somehow did not happen.
    if (s.phase === 'race') api.finishRace();
    api.render();
  } else {
    // Unknown shot name: fall back to the title screen.
    api.hud.showTitle();
    runSteps(api, 120);
    api.render();
  }
}
