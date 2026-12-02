// Ember Coast GP — the track. One closed coastal loop: a start straight with a
// checkered gantry, a palm sweeper, a dune climb, a tight hairpin, an S-bend,
// a long sunset straight, a cliff sweeper and a downhill run home.
// Segments are the unit the renderer and the physics share: each one is
// SEGMENT_LENGTH long and carries its curve, height and roadside dressing.

export const SEGMENT_LENGTH = 200;
export const ROAD_WIDTH = 2100;
export const DRAW_DISTANCE = 210;
export const TOTAL_LAPS = 3;

// Roadside scenery kinds. Solid ones (palm, cactus, rock, lamp) can be hit;
// billboards and the gantry stand further back and are only for show.
export const SPRITE_KINDS = {
  palm: { solid: true, offset: 1.6 },
  cactus: { solid: true, offset: 1.7 },
  rock: { solid: true, offset: 1.5 },
  lamp: { solid: true, offset: 1.35 },
  billboard: { solid: false, offset: 2.6 },
  sign: { solid: false, offset: 1.9 },
};

const THEMES = {
  coast: { groundA: '#e8c98a', groundB: '#dfc07e', roadA: '#3a3f4d', roadB: '#363b48' },
  dunes: { groundA: '#e3b96a', groundB: '#d9ad5c', roadA: '#3a3f4d', roadB: '#363b48' },
  town: { groundA: '#b8c98a', groundB: '#aec27e', roadA: '#3a3f4d', roadB: '#363b48' },
};

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

export function buildTrack() {
  const segments = [];
  let lastY = 0;

  function addSegment(curve, y, theme) {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      p1: { world: { x: 0, y: lastY, z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { x: 0, y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      sprites: [],
      theme: THEMES[theme] || THEMES.coast,
      themeName: theme,
      clip: 0,
      fog: 0,
    });
    lastY = y;
  }

  // enter/hold/leave counts ease the curve and the height in and out.
  function addRoad(enter, hold, leave, curve, y, theme) {
    const startY = lastY;
    const endY = startY + y * SEGMENT_LENGTH;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total), theme);
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total), theme);
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total), theme);
  }

  function addStraight(n, theme) { addRoad(n, 0, 0, 0, 0, theme); }
  function addHill(n, height, theme) { addRoad(n, 0, 0, 0, height, theme); }

  function addSprite(index, kind, side) {
    const seg = segments[index % segments.length];
    if (!seg) return;
    const def = SPRITE_KINDS[kind];
    seg.sprites.push({ kind, offset: def.offset * side, solid: def.solid });
  }

  // --- The loop, in driving order. ---
  addStraight(60, 'coast');                       // start / finish straight
  addRoad(30, 60, 30, 3, 0, 'coast');             // Palm Sweeper (right)
  addHill(70, 14, 'dunes');                       // Dune Rise (climb)
  addRoad(25, 40, 25, -5, 0, 'dunes');            // Hairpin (tight left)
  addRoad(25, 0, 0, 3, 0, 'town');                // S-bend right
  addRoad(0, 0, 25, -3, 0, 'town');               // S-bend left
  addStraight(100, 'coast');                      // Sunset Straight
  addRoad(30, 50, 30, 4, 0, 'coast');             // Cliff Sweeper (right)
  addHill(60, -14, 'dunes');                      // drop back to sea level
  addRoad(30, 60, 30, -3, 0, 'coast');            // Home Sweeper (left)
  addStraight(80, 'coast');                       // run to the line

  // The road's lateral position lives in the renderer, not in the segments:
  // render.js accumulates each curve at draw time, relative to the camera's
  // segment, so world x stays 0 here and the road always centres on camera.

  // --- Roadside dressing, deterministic by segment index. ---
  const total = segments.length;
  for (let i = 0; i < total; i++) {
    const theme = segments[i].themeName;
    if (i % 14 === 0 && theme === 'coast') addSprite(i, 'palm', i % 28 === 0 ? 1 : -1);
    if (i % 18 === 0 && theme === 'dunes') addSprite(i, 'cactus', i % 36 === 0 ? -1 : 1);
    if (i % 22 === 0 && theme === 'dunes') addSprite(i, 'rock', i % 44 === 0 ? 1 : -1);
    if (i % 12 === 0 && theme === 'town') addSprite(i, 'lamp', i % 24 === 0 ? 1 : -1);
    if (i % 46 === 10 && theme === 'town') addSprite(i, 'billboard', i % 92 === 10 ? 1 : -1);
    if (i % 60 === 30) addSprite(i, 'sign', i % 120 === 30 ? -1 : 1);
  }
  // The finish gantry stands over the start line.
  segments[2].sprites.push({ kind: 'gantry', offset: 0, solid: false });

  const trackLength = total * SEGMENT_LENGTH;
  const checkpoints = [0.25, 0.5, 0.75].map((f) => Math.floor(total * f));

  // --- Minimap: a stylised closed loop. The road is a straight ribbon in
  // world space (its curves live in the camera), so the map is drawn as a
  // wobbly circuit and each car's dot is placed by its progress fraction.
  const points = [];
  for (let i = 0; i < total; i++) {
    const t = i / total;
    const a = t * Math.PI * 2;
    const r = 1 + 0.16 * Math.sin(a * 3 + 0.6) + 0.09 * Math.sin(a * 5 + 1.7);
    points.push([Math.cos(a) * r, Math.sin(a) * r]);
  }

  return { segments, trackLength, checkpoints, totalSegments: total, minimapPoints: points };
}

export function segmentAt(track, z) {
  const n = Math.floor(z / SEGMENT_LENGTH) % track.totalSegments;
  return track.segments[(n + track.totalSegments) % track.totalSegments];
}

export function formatTime(ms) {
  if (!ms && ms !== 0) return '—';
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const cs = Math.floor((total % 1000) / 10);
  return m + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
}
