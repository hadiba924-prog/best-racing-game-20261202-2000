// Ember Coast GP — the cars. Three player cars that play differently (top
// speed vs launch vs grip), five AI rivals with their own colours, silhouettes
// and pace, plus the physics that moves them all and the ranking by progress.

import { SEGMENT_LENGTH } from './track.js';

// Speeds are world units per second; display speed maps the fastest car to
// about 300 km/h. Off-road, curves and drift all cost speed, so braking
// early for a corner is faster than carrying speed into it.
export const PLAYER_CARS = [
  {
    id: 'sunset-gt', name: 'SUNSET GT', body: 'coupe', color: '#ff5a3c',
    accent: '#ffd23c', maxSpeed: 11800, accel: 11800 / 3.6, grip: 1.0,
    blurb: 'Balanced · the all-rounder',
  },
  {
    id: 'coastal-s', name: 'COASTAL S', body: 'wedge', color: '#2fb7ff',
    accent: '#ffffff', maxSpeed: 12900, accel: 12900 / 5.2, grip: 0.92,
    blurb: 'Top speed · slow off the line',
  },
  {
    id: 'dune-rally', name: 'DUNE RALLY', body: 'hatch', color: '#ffd23c',
    accent: '#2b2b2b', maxSpeed: 10900, accel: 10900 / 2.9, grip: 1.14,
    blurb: 'Quick launch · grips the corners',
  },
];

export const RIVAL_DEFS = [
  { name: 'VEX', body: 'coupe', color: '#b04dff', pace: 0.965, wander: 0.55 },
  { name: 'ORLA', body: 'wedge', color: '#37e08b', pace: 0.945, wander: 0.8 },
  { name: 'KAI', body: 'hatch', color: '#ff8ad8', pace: 0.93, wander: 0.65 },
  { name: 'MILO', body: 'truck', color: '#ff9a3c', pace: 0.905, wander: 0.5 },
  { name: 'JUNO', body: 'coupe', color: '#8ad8ff', pace: 0.885, wander: 0.9 },
];

export const MAX_DISPLAY_SPEED = 300;

export function createPlayer(spec) {
  return {
    spec,
    z: 0,               // distance along the current lap
    x: 0,               // lateral offset in road half-widths (-1..1 is on road)
    speed: 0,
    lap: 1,
    steer: 0,           // smoothed steering input -1..1
    drifting: false,
    offroad: false,
    crashed: 0,         // crash flash timer
    distance: 0,        // total distance driven (for ranking)
  };
}

export function createRivals(track) {
  // Staggered grid ahead of the player, slowest at the back. Spacing is wide
  // enough that the nearest rival stays beyond the player's own car.
  return RIVAL_DEFS.map((def, i) => ({
    def,
    name: def.name,
    color: def.color,
    body: def.body,
    z: (RIVAL_DEFS.length - i) * SEGMENT_LENGTH * 7,
    x: (i % 2 === 0 ? -0.45 : 0.45) + (i % 3) * 0.12,
    speed: 0,
    lap: 1,
    phase: i * 1.37,
    distance: (RIVAL_DEFS.length - i) * SEGMENT_LENGTH * 7,
    finished: false,
    finishTime: 0,
  }));
}

// Keep the field close: a rival far ahead eases off, one far behind pushes on.
function rubberBand(rival, playerDistance) {
  const gap = playerDistance - rival.distance;
  if (gap > 9000) return 1.06;
  if (gap < -9000) return 0.94;
  return 1.0;
}

export function updateRival(rival, track, playerDistance, dt, raceTime) {
  const spec = { maxSpeed: 11800 * rival.def.pace * rubberBand(rival, playerDistance) };
  const target = spec.maxSpeed * (0.92 + 0.08 * Math.sin(raceTime / 900 + rival.phase));
  rival.speed += (target - rival.speed) * Math.min(1, dt * 0.55);
  rival.z += rival.speed * dt;
  rival.distance += rival.speed * dt;
  // Wander across the road; slow through corners like a driver would.
  const seg = track.segments[Math.floor(rival.z / SEGMENT_LENGTH) % track.totalSegments];
  const corner = Math.abs(seg.curve);
  rival.speed = Math.min(rival.speed, 11800 * rival.def.pace * (corner > 3.5 ? 0.72 : 1));
  rival.x = Math.sin(raceTime / 1400 + rival.phase) * 0.5 * rival.def.wander;
  if (rival.z >= track.trackLength) {
    rival.z -= track.trackLength;
    rival.lap += 1;
  }
}

export function updatePlayer(player, input, segment, dt) {
  const spec = player.spec;
  const maxSpeed = spec.maxSpeed;
  const speedRatio = player.speed / maxSpeed;

  // Throttle / brake / coast.
  if (input.up) player.speed += spec.accel * dt;
  else if (input.down) player.speed -= maxSpeed * 0.9 * dt;
  else player.speed -= maxSpeed * 0.22 * dt;

  // Steering: sharper at low speed, looser at full speed; the handbrake
  // (Space) trades grip for a bigger slide and a puff of smoke.
  const steerTarget = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  player.steer += (steerTarget - player.steer) * Math.min(1, dt * 8);
  const driftKey = input.drift && speedRatio > 0.35;
  player.drifting = driftKey && Math.abs(player.steer) > 0.25;
  const steerRate = (2.1 - speedRatio * 0.9) * (player.drifting ? 1.65 : 1) * spec.grip;
  player.x += dt * steerRate * player.steer * speedRatio;

  // A corner throws the car outward; grip and early braking fight it.
  const centrifugal = 0.32 * segment.curve * speedRatio;
  player.x -= dt * centrifugal * (player.drifting ? 1.5 : 1) * (2 - spec.grip);

  // Off the road: sand drags, dust flies, and the car slows hard.
  player.offroad = Math.abs(player.x) > 1.02;
  if (player.offroad) {
    player.speed -= maxSpeed * 0.85 * dt;
    if (player.speed < maxSpeed * 0.22) player.speed = Math.max(0, player.speed);
  }
  // The scenery is a soft wall: scrape along it, don't pass through it.
  if (player.x < -2.4) { player.x = -2.4; player.speed *= 1 - Math.min(1, dt * 2); }
  if (player.x > 2.4) { player.x = 2.4; player.speed *= 1 - Math.min(1, dt * 2); }

  player.speed = Math.max(0, Math.min(maxSpeed, player.speed));
  player.z += player.speed * dt;
  player.distance += player.speed * dt;
  if (player.crashed > 0) player.crashed -= dt;
}

// Rank every car by total progress: distance driven is cumulative across
// laps, so it already orders the field — no lap term is needed, and gaps
// measured from it stay in seconds, not in lap-sized jumps.
export function rankCars(player, rivals) {
  const all = [
    { name: 'YOU', you: true, progress: player.distance, color: player.spec.color },
    ...rivals.map((r) => ({ name: r.name, you: false, progress: r.distance, color: r.color })),
  ];
  all.sort((a, b) => b.progress - a.progress);
  return all;
}

export function displaySpeed(player) {
  return Math.round((player.speed / 12900) * MAX_DISPLAY_SPEED);
}
