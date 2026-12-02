// Ember Coast GP — the renderer. A pseudo-3D road drawn on a 2D canvas: a
// sunset sky with sun and ridges, a curving climbing road with rumble strips,
// roadside palms, billboards and the checkered finish gantry, rival cars as
// vector sprites, and the player's car with drift smoke and sparks. All art
// is drawn from code; there are no image files.

import { SEGMENT_LENGTH, ROAD_WIDTH, DRAW_DISTANCE } from './track.js';

const WIDTH = 1280;
const HEIGHT = 480;
const CAMERA_HEIGHT = 1050;
const CAMERA_DEPTH = 0.84;
const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
const FOG_COLOR = '#e0784f';

function interpolate(a, b, t) { return a + (b - a) * t; }
function exponentialFog(distance, density) { return 1 / Math.exp(distance * distance * density); }

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = p.world.x - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAMERA_DEPTH / p.camera.z;
  p.screen.x = Math.round(WIDTH / 2 + p.screen.scale * p.camera.x * WIDTH / 2);
  p.screen.y = Math.round(HEIGHT / 2 - p.screen.scale * p.camera.y * HEIGHT / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * WIDTH / 2);
}

// --- Vector car art. Rear view, drawn at (cx, baseY) with width w. Each
// body style has its own silhouette so rivals read apart at a glance. ---
export function drawCar(ctx, cx, baseY, w, body, color, accent, opts) {
  const o = opts || {};
  const h = w * 0.58;
  const tilt = (o.steer || 0) * 0.05 + (o.drift ? (o.steer || 0) * 0.1 : 0);
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.rotate(tilt);
  ctx.translate(0, o.bounce || 0);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, w * 0.52, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  const bodyH = body === 'truck' ? h * 0.78 : h * 0.62;
  const topY = -bodyH;
  const shade = shadeColor(color, -28);
  // Wheels.
  ctx.fillStyle = '#151515';
  ctx.fillRect(-w * 0.52, -h * 0.3, w * 0.1, h * 0.3);
  ctx.fillRect(w * 0.42, -h * 0.3, w * 0.1, h * 0.3);
  // Body.
  ctx.fillStyle = color;
  ctx.beginPath();
  if (body === 'wedge') {
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.46, -h * 0.42);
    ctx.lineTo(-w * 0.3, topY);
    ctx.lineTo(w * 0.3, topY);
    ctx.lineTo(w * 0.46, -h * 0.42);
    ctx.lineTo(w * 0.5, 0);
  } else if (body === 'hatch') {
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.48, -h * 0.5);
    ctx.lineTo(-w * 0.34, topY);
    ctx.lineTo(w * 0.34, topY);
    ctx.lineTo(w * 0.48, -h * 0.5);
    ctx.lineTo(w * 0.5, 0);
  } else if (body === 'truck') {
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.5, topY);
    ctx.lineTo(w * 0.5, topY);
    ctx.lineTo(w * 0.5, 0);
  } else {
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.47, -h * 0.4);
    ctx.quadraticCurveTo(-w * 0.32, topY, 0, topY);
    ctx.quadraticCurveTo(w * 0.32, topY, w * 0.47, -h * 0.4);
    ctx.lineTo(w * 0.5, 0);
  }
  ctx.closePath();
  ctx.fill();
  // Lower shade.
  ctx.fillStyle = shade;
  ctx.fillRect(-w * 0.5, -h * 0.16, w, h * 0.16);
  // Rear window.
  ctx.fillStyle = '#101828';
  if (body === 'truck') {
    ctx.fillRect(-w * 0.36, topY + h * 0.1, w * 0.72, h * 0.2);
  } else {
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, topY + h * 0.06);
    ctx.lineTo(w * 0.3, topY + h * 0.06);
    ctx.lineTo(w * 0.38, -h * 0.3);
    ctx.lineTo(-w * 0.38, -h * 0.3);
    ctx.closePath();
    ctx.fill();
  }
  // Accent stripe.
  ctx.fillStyle = accent;
  ctx.fillRect(-w * 0.5, -h * 0.34, w, h * 0.05);
  // Spoiler for wedge and coupe.
  if (body === 'wedge' || body === 'coupe') {
    ctx.fillStyle = '#1c1c22';
    ctx.fillRect(-w * 0.54, -h * 0.52, w * 1.08, h * 0.07);
    ctx.fillRect(-w * 0.5, -h * 0.5, w * 0.05, h * 0.16);
    ctx.fillRect(w * 0.45, -h * 0.5, w * 0.05, h * 0.16);
  }
  // Taillights (brake glow when braking).
  ctx.fillStyle = o.braking ? '#ff2d2d' : '#c22';
  ctx.fillRect(-w * 0.44, -h * 0.26, w * 0.16, h * 0.07);
  ctx.fillRect(w * 0.28, -h * 0.26, w * 0.16, h * 0.07);
  if (o.braking) {
    ctx.fillStyle = 'rgba(255,45,45,.35)';
    ctx.fillRect(-w * 0.5, -h * 0.32, w * 0.24, h * 0.16);
    ctx.fillRect(w * 0.26, -h * 0.32, w * 0.24, h * 0.16);
  }
  // Exhaust puffs are particles; the plate reads the car.
  ctx.restore();
}

function shadeColor(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

// --- Roadside sprites, drawn at (x, y) with width w. ---
function drawSprite(ctx, kind, x, y, w, index) {
  const h = w;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'palm') {
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = Math.max(2, w * 0.07);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(w * 0.1, -h * 0.6, w * 0.22, -h * 0.95);
    ctx.stroke();
    ctx.strokeStyle = '#2f9e44';
    ctx.lineWidth = Math.max(2, w * 0.09);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * (0.08 + i * 0.16);
      ctx.beginPath();
      ctx.moveTo(w * 0.22, -h * 0.95);
      ctx.quadraticCurveTo(
        w * 0.22 + Math.cos(a) * w * 0.55, -h * 0.95 + Math.sin(a) * h * 0.4,
        w * 0.22 + Math.cos(a) * w * 0.75, -h * 0.95 + Math.sin(a) * h * 0.75,
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.arc(w * 0.22, -h * 0.92, w * 0.09, 0, Math.PI * 2);
    ctx.arc(w * 0.34, -h * 0.88, w * 0.07, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'cactus') {
    ctx.fillStyle = '#2f9e44';
    ctx.beginPath();
    ctx.roundRect(-w * 0.14, -h, w * 0.28, h, w * 0.12);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-w * 0.42, -h * 0.62, w * 0.2, h * 0.3, w * 0.08);
    ctx.fill();
    ctx.fillRect(-w * 0.42, -h * 0.42, w * 0.3, h * 0.14);
    ctx.beginPath();
    ctx.roundRect(w * 0.22, -h * 0.5, w * 0.2, h * 0.26, w * 0.08);
    ctx.fill();
    ctx.fillRect(w * 0.12, -h * 0.36, w * 0.3, h * 0.12);
  } else if (kind === 'rock') {
    ctx.fillStyle = '#8d8578';
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.3, -h * 0.7);
    ctx.lineTo(w * 0.15, -h * 0.9);
    ctx.lineTo(w * 0.5, -h * 0.25);
    ctx.lineTo(w * 0.45, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a89f8d';
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, -h * 0.7);
    ctx.lineTo(w * 0.15, -h * 0.9);
    ctx.lineTo(w * 0.05, -h * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'lamp') {
    ctx.strokeStyle = '#2b2b33';
    ctx.lineWidth = Math.max(2, w * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -h);
    ctx.lineTo(w * 0.5, -h * 1.05);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(w * 0.55, -h * 1.02, w * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,.25)';
    ctx.beginPath();
    ctx.arc(w * 0.55, -h * 1.02, w * 0.34, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'sign') {
    ctx.fillStyle = '#2b2b33';
    ctx.fillRect(-w * 0.04, -h * 0.6, w * 0.08, h * 0.6);
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h, w, h * 0.42, w * 0.06);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold ' + Math.round(w * 0.24) + 'px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(index % 2 === 0 ? 'COAST →' : '← DUNES', 0, -h * 0.79);
  } else if (kind === 'billboard') {
    const ads = ['EMBER COAST', 'SUNSET GP', 'DRIFT ZONE', 'PIT STOP →'];
    ctx.fillStyle = '#2b2b33';
    ctx.fillRect(-w * 0.42, -h * 0.42, w * 0.09, h * 0.42);
    ctx.fillRect(w * 0.33, -h * 0.42, w * 0.09, h * 0.42);
    ctx.fillStyle = index % 2 === 0 ? '#123a6b' : '#5b1a1a';
    ctx.fillRect(-w * 0.55, -h, w * 1.1, h * 0.6);
    ctx.strokeStyle = '#ffd23c';
    ctx.lineWidth = Math.max(2, w * 0.03);
    ctx.strokeRect(-w * 0.55, -h, w * 1.1, h * 0.6);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold ' + Math.round(w * 0.16) + 'px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ads[index % ads.length], 0, -h * 0.7);
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function renderSky(playerX, z) {
    const g = ctx.createLinearGradient(0, 0, 0, HEIGHT * 0.62);
    g.addColorStop(0, '#2b1055');
    g.addColorStop(0.45, '#7597de');
    g.addColorStop(0.75, '#ff9a5a');
    g.addColorStop(1, '#ff6b35');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WIDTH, HEIGHT * 0.62);
    // Sun with glow.
    const sunX = WIDTH * 0.68 - playerX * 30;
    const sunY = HEIGHT * 0.34;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 120);
    glow.addColorStop(0, 'rgba(255,236,170,.95)');
    glow.addColorStop(0.35, 'rgba(255,190,90,.55)');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 130, sunY - 130, 260, 260);
    ctx.fillStyle = '#ffedb0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    // Clouds drifting with distance.
    ctx.fillStyle = 'rgba(255,220,200,.5)';
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 317 + z * 0.02) % (WIDTH + 240)) - 120;
      const cy = 42 + (i % 3) * 34;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 44, cy + 6, 44, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Two mountain ridges, parallaxed.
    drawRidge(z * 0.012, HEIGHT * 0.42, 46, '#5a3a78');
    drawRidge(z * 0.03 + 500, HEIGHT * 0.48, 30, '#3d2358');
  }

  function drawRidge(offset, baseY, amp, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT * 0.62);
    for (let x = 0; x <= WIDTH; x += 16) {
      const y = baseY + Math.sin((x + offset) * 0.008) * amp * 0.5
        + Math.sin((x + offset) * 0.021) * amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(WIDTH, HEIGHT * 0.62);
    ctx.closePath();
    ctx.fill();
  }

  function renderSegment(segment, basePercent) {
    const p1 = segment.p1.screen;
    const p2 = segment.p2.screen;
    const alt = Math.floor(segment.index / 3) % 2 === 0;
    const theme = segment.theme;
    // Ground.
    ctx.fillStyle = alt ? theme.groundA : theme.groundB;
    ctx.fillRect(0, p2.y, WIDTH, p1.y - p2.y);
    // Rumble strips.
    const r1 = p1.w / 5.5;
    const r2 = p2.w / 5.5;
    polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, alt ? '#e23b3b' : '#f2f2f2');
    polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, alt ? '#e23b3b' : '#f2f2f2');
    // Road.
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, alt ? theme.roadA : theme.roadB);
    // Centre dashes.
    if (alt) {
      const l1 = p1.w * 0.02;
      const l2 = p2.w * 0.02;
      polygon(ctx, p1.x - l1, p1.y, p1.x + l1, p1.y, p2.x + l2, p2.y, p2.x - l2, p2.y, '#ffd23c');
    }
    // Fog wash.
    if (segment.fog < 1) {
      ctx.fillStyle = FOG_COLOR;
      ctx.globalAlpha = (1 - segment.fog) * 0.75;
      ctx.fillRect(0, p2.y, WIDTH, p1.y - p2.y);
      ctx.globalAlpha = 1;
    }
  }

  function renderGantry(segment) {
    const p1 = segment.p1.screen;
    const w = p1.w;
    const y = p1.y;
    const x = p1.x;
    // Posts.
    ctx.fillStyle = '#1c1c22';
    ctx.fillRect(x - w * 1.28, y - w * 0.62, w * 0.09, w * 0.62);
    ctx.fillRect(x + w * 1.19, y - w * 0.62, w * 0.09, w * 0.62);
    // Checkered beam.
    const beamH = w * 0.16;
    const squares = 14;
    for (let i = 0; i < squares; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(x - w * 1.28 + (i * w * 2.56) / squares, y - w * 0.62, (w * 2.56) / squares, beamH);
    }
    // FINISH plate.
    ctx.fillStyle = '#ffd23c';
    ctx.fillRect(x - w * 0.42, y - w * 0.62 + beamH, w * 0.84, beamH * 1.15);
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold ' + Math.max(10, Math.round(w * 0.11)) + 'px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH', x, y - w * 0.62 + beamH * 1.6);
  }

  function renderSprite(sprite, segment, index) {
    const p1 = segment.p1.screen;
    const scale = p1.scale;
    const destW = scale * 1100 * WIDTH / 2;
    const destX = p1.x + scale * sprite.offset * ROAD_WIDTH * WIDTH / 2;
    const destY = p1.y;
    if (destW < 4 || destY < 0 || destY > HEIGHT) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WIDTH, segment.clip);
    ctx.clip();
    if (sprite.kind === 'gantry') renderGantry(segment);
    else drawSprite(ctx, sprite.kind, destX, destY, destW, index);
    ctx.restore();
  }

  function renderRivalCar(rival, segment) {
    const p1 = segment.p1.screen;
    const scale = p1.scale;
    const destW = scale * 950 * WIDTH / 2;
    const destX = p1.x + scale * rival.x * ROAD_WIDTH * WIDTH / 2;
    const destY = p1.y;
    if (destW < 6 || destY < 0 || destY > HEIGHT) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WIDTH, segment.clip);
    ctx.clip();
    drawCar(ctx, destX, destY, destW, rival.body, rival.color, '#ffffff', {});
    ctx.restore();
  }

  function renderParticles(particles) {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + (1 - p.life / p.maxLife) * 1.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function renderSpeedLines(speedRatio) {
    if (speedRatio < 0.72) return;
    const alpha = (speedRatio - 0.72) * 1.6;
    ctx.strokeStyle = 'rgba(255,255,255,' + alpha.toFixed(2) + ')';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = (i * 53 + 31) % HEIGHT;
      const len = 40 + speedRatio * 120;
      const x = i % 2 === 0 ? 12 : WIDTH - 12 - len;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
  }

  return {
    render(view) {
      const { track, player, rivals, particles } = view;
      const position = player.z;
      const baseSegment = track.segments[Math.floor(position / SEGMENT_LENGTH) % track.totalSegments];
      const basePercent = (position % SEGMENT_LENGTH) / SEGMENT_LENGTH;
      const playerSegment = track.segments[Math.floor((position + PLAYER_Z) / SEGMENT_LENGTH) % track.totalSegments];
      const playerPercent = ((position + PLAYER_Z) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
      const playerY = interpolate(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
      const cameraY = playerY + CAMERA_HEIGHT;

      renderSky(player.x, position);

      // The road curves by accumulating the curve at render time, relative to
      // the camera's segment — the classic pseudo-3D approach. x is the road's
      // lateral offset so far, dx the heading change carried into this segment.
      let maxy = HEIGHT;
      let x = 0;
      let dx = -(baseSegment.curve * basePercent);
      for (let n = 0; n < DRAW_DISTANCE; n++) {
        const segment = track.segments[(baseSegment.index + n) % track.totalSegments];
        segment.looped = segment.index < baseSegment.index;
        segment.fog = exponentialFog(n / DRAW_DISTANCE, 4.5);
        segment.clip = maxy;
        const camZ = position - (segment.looped ? track.trackLength : 0);
        project(segment.p1, player.x * ROAD_WIDTH - x, cameraY, camZ);
        project(segment.p2, player.x * ROAD_WIDTH - x - dx, cameraY, camZ);
        x = x + dx;
        dx = dx + segment.curve;
        if (segment.p1.camera.z <= CAMERA_DEPTH || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxy) continue;
        renderSegment(segment, basePercent);
        maxy = segment.p1.screen.y;
      }

      // Sprites and rivals, far to near so nearer ones paint over.
      for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
        const segment = track.segments[(baseSegment.index + n) % track.totalSegments];
        for (let i = 0; i < segment.sprites.length; i++) {
          renderSprite(segment.sprites[i], segment, segment.index);
        }
        for (const rival of rivals) {
          const rivalSeg = Math.floor(rival.z / SEGMENT_LENGTH) % track.totalSegments;
          if (rivalSeg === segment.index) renderRivalCar(rival, segment);
        }
      }

      // The player's car, centred, with bounce, lean and drift.
      const speedRatio = player.speed / player.spec.maxSpeed;
      const bounce = player.offroad
        ? Math.sin(view.time * 0.09) * 4 * speedRatio
        : Math.sin(view.time * 0.05) * 1.2 * speedRatio;
      drawCar(ctx, WIDTH / 2, HEIGHT - 26, 250, player.spec.body, player.spec.color, player.spec.accent, {
        steer: player.steer,
        drift: player.drifting,
        braking: view.braking,
        bounce,
      });

      renderParticles(particles);
      renderSpeedLines(speedRatio);
    },
  };
}
