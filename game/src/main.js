// Ember Coast GP — the game itself. The state machine (title with an attract
// mode, countdown lights, race, finish), the fixed-step loop, lap and
// checkpoint logic, collisions, particles and the wiring between the modules.
// The game is also the demo driver: ?shot= stages a screenshot state and
// ?autodrive=1 lets the car drive itself for testing.

import {
  buildTrack, segmentAt, SEGMENT_LENGTH, TOTAL_LAPS,
} from './track.js';
import {
  PLAYER_CARS, createPlayer, createRivals, updatePlayer, updateRival,
  rankCars, displaySpeed,
} from './car.js';
import { createRenderer } from './render.js';
import { createAudioEngine } from './audio.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { applyShot } from './shots.js';

const STEP = 1 / 60;

const params = new URLSearchParams(window.location.search);
const SHOT = params.get('shot');
const AUTODRIVE = params.get('autodrive') === '1';

window.addEventListener('error', (e) => { window.__gameError = String(e.message); });
window.addEventListener('unhandledrejection', (e) => { window.__gameError = String(e.reason); });

const track = buildTrack();
const renderer = createRenderer(document.getElementById('game'));
const audio = createAudioEngine();
const input = createInput();
const hud = createHud();

const game = {
  phase: 'title',
  time: 0,
  player: createPlayer(PLAYER_CARS[0]),
  rivals: createRivals(track),
  particles: [],
  raceTime: 0,
  lapStart: 0,
  lapTimes: [],
  bestLap: 0,
  checkpointsDone: 0,
  checkpointSplits: [],
  countdownT: 0,
  countdownStep: 0,
  selectedCar: 0,
  results: [],
  place: 6,
  totalTime: 0,
  spriteHitCooldown: 0,
  rivalHitCooldown: 0,
};

function resetRace() {
  game.player = createPlayer(PLAYER_CARS[game.selectedCar]);
  game.rivals = createRivals(track);
  game.particles = [];
  game.raceTime = 0;
  game.lapStart = 0;
  game.lapTimes = [];
  game.bestLap = 0;
  game.checkpointsDone = 0;
  game.checkpointSplits = [];
  game.spriteHitCooldown = 0;
  game.rivalHitCooldown = 0;
  hud.setLap(1);
  hud.setPosition(6, 6);
  hud.setSpeed(0);
  hud.setTime(0);
  hud.setBest(0);
  hud.setCheckpoints(0, 3);
}

function startRace() {
  audio.ensure();
  resetRace();
  game.phase = 'countdown';
  game.countdownT = 3.3;
  game.countdownStep = 0;
  hud.showRace();
  hud.setLights(0);
  hud.flashMessage('', 0);
}

function finishRace() {
  game.phase = 'finished';
  game.totalTime = game.raceTime;
  const ranking = rankCars(game.player, game.rivals);
  const winnerProgress = ranking[0].progress;
  // Gaps are measured from the winner's progress, not the player's.
  game.results = ranking.map((entry, i) => ({
    place: i + 1,
    name: entry.name,
    you: entry.you,
    gap: Math.max(0, (winnerProgress - entry.progress) / 8000),
  }));
  game.place = ranking.findIndex((r) => r.you) + 1;
  audio.stopEngine();
  audio.fanfare();
  hud.showFinish(game.results, game.place, game.totalTime, game.bestLap);
}

function emitParticles(kind, count) {
  const p = game.player;
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    game.particles.push({
      x: 640 + side * 78 + (Math.random() - 0.5) * 24,
      y: 452 + (Math.random() - 0.5) * 8,
      vx: side * (20 + Math.random() * 40),
      vy: -(20 + Math.random() * 50),
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      size: 5 + Math.random() * 9,
      color: kind === 'spark' ? '#ffb13c' : kind === 'dust' ? '#d8c49a' : '#cfcfcf',
    });
  }
}

function updateParticles(dt) {
  for (const pt of game.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy -= 12 * dt;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
}

// Autopilot: steer toward the road centre, brake early for sharp corners.
// Drives the attract mode, the autodrive test flag and the staged shots.
function autopilot() {
  const p = game.player;
  const ahead = segmentAt(track, p.z + SEGMENT_LENGTH * 9);
  const curveAhead = ahead.curve;
  const speedRatio = p.speed / p.spec.maxSpeed;
  // Aim into the corner: on a right-hander the inside line is to the right,
  // which also counters the centrifugal push throwing the car outward.
  const targetX = Math.max(-0.6, Math.min(0.6, curveAhead * 0.16));
  const steer = Math.max(-1, Math.min(1, (targetX - p.x) * 2.2));
  return {
    up: true,
    down: Math.abs(curveAhead) > 3.6 && speedRatio > 0.55,
    left: steer < -0.12,
    right: steer > 0.12,
    drift: Math.abs(curveAhead) > 4.4 && speedRatio > 0.6,
  };
}

function readInput() {
  if (game.phase === 'title' || AUTODRIVE || SHOT) return autopilot();
  return {
    up: input.up, down: input.down, left: input.left, right: input.right, drift: input.drift,
  };
}

function checkLapAndCheckpoints(prevZ) {
  const p = game.player;
  const frac = p.z / track.trackLength;
  const prevFrac = prevZ / track.trackLength;
  const thresholds = [0.25, 0.5, 0.75];
  thresholds.forEach((t, i) => {
    if (prevFrac < t && frac >= t && game.checkpointsDone === i) {
      game.checkpointsDone = i + 1;
      game.checkpointSplits.push(game.raceTime - game.lapStart);
      hud.setCheckpoints(game.checkpointsDone, 3);
      hud.flashMessage('CHECKPOINT', 900);
      audio.checkpoint();
    }
  });
  if (p.z >= track.trackLength) {
    p.z -= track.trackLength;
    const lapTime = game.raceTime - game.lapStart;
    game.lapTimes.push(lapTime);
    if (!game.bestLap || lapTime < game.bestLap) game.bestLap = lapTime;
    game.lapStart = game.raceTime;
    game.checkpointsDone = 0;
    game.checkpointSplits = [];
    hud.setCheckpoints(0, 3);
    if (p.lap >= TOTAL_LAPS) {
      finishRace();
      return;
    }
    p.lap += 1;
    hud.setLap(p.lap);
    hud.flashMessage(p.lap === TOTAL_LAPS ? 'FINAL LAP' : 'LAP ' + p.lap, 1400);
    audio.checkpoint();
  }
}

function checkCollisions() {
  const p = game.player;
  if (game.spriteHitCooldown > 0) game.spriteHitCooldown -= STEP;
  if (game.rivalHitCooldown > 0) game.rivalHitCooldown -= STEP;
  // Solid roadside scenery.
  if (game.spriteHitCooldown <= 0) {
    const seg = segmentAt(track, p.z + SEGMENT_LENGTH / 2);
    for (const sprite of seg.sprites) {
      if (!sprite.solid) continue;
      if (Math.abs(sprite.offset - p.x) < 0.3) {
        p.speed *= 0.35;
        p.x += p.x < sprite.offset ? -0.5 : 0.5;
        p.crashed = 0.6;
        game.spriteHitCooldown = 0.8;
        audio.crash();
        emitParticles('spark', 14);
        break;
      }
    }
  }
  // Rival cars: a nudge costs speed and throws sparks.
  if (game.rivalHitCooldown <= 0) {
    for (const rival of game.rivals) {
      const dz = Math.abs(rival.z - p.z);
      const dzWrapped = Math.min(dz, track.trackLength - dz);
      if (dzWrapped < SEGMENT_LENGTH * 0.9 && Math.abs(rival.x - p.x) < 0.34) {
        p.speed *= 0.55;
        p.x += p.x < rival.x ? -0.3 : 0.3;
        p.crashed = 0.4;
        game.rivalHitCooldown = 0.9;
        audio.crash();
        emitParticles('spark', 12);
        break;
      }
    }
  }
}

function updateHud() {
  const p = game.player;
  hud.setLap(p.lap);
  const ranking = rankCars(p, game.rivals);
  hud.setPosition(ranking.findIndex((r) => r.you) + 1, 6);
  hud.setSpeed(displaySpeed(p));
  hud.setTime(game.raceTime);
  hud.setBest(game.bestLap);
  hud.setDrift(p.drifting);
  hud.tickMessage(STEP);
  hud.drawMinimap(track, [
    { z: p.z, you: true, color: p.spec.color },
    ...game.rivals.map((r) => ({ z: r.z, you: false, color: r.color })),
  ]);
}

function step() {
  game.time += STEP;
  const p = game.player;

  if (game.phase === 'title') {
    const inputState = autopilot();
    const seg = segmentAt(track, p.z);
    updatePlayer(p, inputState, seg, STEP);
    for (const rival of game.rivals) updateRival(rival, track, p.distance, STEP, game.raceTime);
    if (p.z >= track.trackLength) { p.z -= track.trackLength; p.lap = 1; }
    updateParticles(STEP);
    return;
  }

  if (game.phase === 'countdown') {
    game.countdownT -= STEP;
    const stepNow = game.countdownT > 2.2 ? 1 : game.countdownT > 1.1 ? 2 : game.countdownT > 0 ? 3 : 4;
    if (stepNow !== game.countdownStep) {
      game.countdownStep = stepNow;
      if (stepNow <= 3) {
        hud.setLights(stepNow);
        audio.countBeep(false);
      }
      if (stepNow === 4) {
        game.phase = 'race';
        hud.setLights(4);
        hud.flashMessage('GO!', 900);
        audio.countBeep(true);
      }
    }
    audio.setEngine(0.12 + (1 - game.countdownT / 3.3) * 0.1, true, false, false);
    return;
  }

  if (game.phase === 'race') {
    game.raceTime += STEP * 1000;
    const inputState = readInput();
    const prevZ = p.z;
    const seg = segmentAt(track, p.z);
    updatePlayer(p, inputState, seg, STEP);
    for (const rival of game.rivals) updateRival(rival, track, p.distance, STEP, game.raceTime);
    checkLapAndCheckpoints(prevZ);
    if (game.phase !== 'race') return; // finishRace ran.
    checkCollisions();
    if (p.drifting) emitParticles('smoke', 2);
    if (p.offroad && p.speed > 1500) emitParticles('dust', 1);
    updateParticles(STEP);
    // The start lights go dark shortly after GO.
    if (game.raceTime > 1200) hud.setLights(0);
    audio.setEngine(p.speed / p.spec.maxSpeed, inputState.up, p.drifting, p.offroad);
    updateHud();
    return;
  }

  // Finished: rivals keep cruising past the line behind the results.
  for (const rival of game.rivals) updateRival(rival, track, p.distance, STEP, game.raceTime);
  updateParticles(STEP);
}

function render() {
  renderer.render({
    track,
    player: game.player,
    rivals: game.rivals,
    particles: game.particles,
    time: game.time,
    braking: input.down,
  });
}

let last = 0;
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!last) last = now;
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  accumulator += dt;
  let n = 0;
  while (accumulator >= STEP && n < 5) {
    step();
    accumulator -= STEP;
    n++;
  }
  render();
}

// --- Menu wiring. ---
input.onConfirm(() => {
  if (game.phase === 'title') startRace();
});
input.onRestart(() => {
  if (game.phase === 'race' || game.phase === 'countdown' || game.phase === 'finished') startRace();
});
input.onMute(() => audio.toggleMute());
input.onCarPick((index) => {
  game.selectedCar = index;
  hud.selectCar(index);
});
window.addEventListener('keydown', (e) => {
  if (game.phase !== 'title') return;
  if (e.code === 'ArrowLeft') {
    game.selectedCar = (game.selectedCar + PLAYER_CARS.length - 1) % PLAYER_CARS.length;
    hud.selectCar(game.selectedCar);
  }
  if (e.code === 'ArrowRight') {
    game.selectedCar = (game.selectedCar + 1) % PLAYER_CARS.length;
    hud.selectCar(game.selectedCar);
  }
});

hud.selectCar(0);
input.bind();

// Test hook: read the live state from the console or a driver.
window.__game = {
  state() {
    const ranking = rankCars(game.player, game.rivals);
    return {
      phase: game.phase,
      lap: game.player.lap,
      speedKmh: displaySpeed(game.player),
      speed: Math.round(game.player.speed),
      x: Math.round(game.player.x * 100) / 100,
      offroad: game.player.offroad,
      drifting: game.player.drifting,
      position: ranking.findIndex((r) => r.you) + 1,
      z: Math.round(game.player.z),
      raceTimeMs: Math.round(game.raceTime),
      checkpoints: game.checkpointsDone,
      bestLapMs: Math.round(game.bestLap),
      results: game.results,
      place: game.place,
    };
  },
  start: startRace,
  step,
  render,
};

// Staged screenshot states run synchronously and freeze on one frame.
if (SHOT) {
  applyShot(SHOT, { state: game, track, startRace, step, render, hud, finishRace });
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
