// Ember Coast GP — the heads-up display. Big DOM readouts (lap, position,
// speed, time) that stay readable in a screenshot, centre messages, the
// start-light gantry, the results table and the live minimap.

import { formatTime, TOTAL_LAPS } from './track.js';

export function createHud() {
  const el = (id) => document.getElementById(id);
  const lapEl = el('lap');
  const posEl = el('pos');
  const timeEl = el('time');
  const bestEl = el('best');
  const speedEl = el('speed');
  const messageEl = el('message');
  const driftEl = el('drift');
  const minimap = el('minimap');
  const mctx = minimap.getContext('2d');
  let messageTimer = 0;

  function show(id, on) { el(id).classList.toggle('hidden', !on); }

  return {
    showRace() {
      show('hud', true);
      show('start-screen', false);
      show('finish-screen', false);
    },
    showTitle() {
      show('hud', false);
      show('start-screen', true);
      show('finish-screen', false);
    },
    showFinish(results, place, totalTime, bestLap) {
      show('hud', false);
      show('finish-screen', true);
      el('finish-title').textContent = place === 1 ? 'YOU WIN!' : 'FINISH!';
      el('finish-place').textContent = 'YOU FINISHED P' + place + '/6';
      el('results').innerHTML = results.map((r) =>
        '<tr class="' + (r.you ? 'you' : '') + '"><td>P' + r.place + '</td><td>' + r.name +
        '</td><td class="num">' + (r.gap === 0 ? 'WINNER' : '+' + r.gap.toFixed(1) + 's') + '</td></tr>',
      ).join('');
      el('finish-times').textContent =
        'TOTAL ' + formatTime(totalTime) + '  ·  BEST LAP ' + formatTime(bestLap);
    },
    setLap(lap) { lapEl.textContent = 'LAP ' + Math.min(lap, TOTAL_LAPS) + '/' + TOTAL_LAPS; },
    setPosition(pos, total) { posEl.textContent = 'P' + pos + '/' + total; },
    setSpeed(kmh) { speedEl.textContent = String(kmh); },
    setTime(ms) { timeEl.textContent = formatTime(ms); },
    setBest(ms) { bestEl.textContent = 'BEST ' + (ms ? formatTime(ms) : '—'); },
    setCheckpoints(done, total) {
      for (let i = 0; i < total; i++) el('cp' + i).classList.toggle('done', i < done);
    },
    flashMessage(text, ms) {
      messageEl.textContent = text;
      messageTimer = ms;
    },
    tickMessage(dt) {
      if (messageTimer > 0) {
        messageTimer -= dt * 1000;
        if (messageTimer <= 0) messageEl.textContent = '';
      }
    },
    setDrift(on) { driftEl.classList.toggle('on', on); },
    setLights(step) {
      // step 0..3: that many red lights; step 4: all green (GO); step 0 also
      // hides the gantry, so no dark circles linger over the race.
      el('lights').classList.toggle('hidden', step === 0);
      for (let i = 0; i < 3; i++) {
        const light = el('light' + i);
        light.className = 'light' + (step === 4 ? ' green' : i < step ? ' red' : '');
      }
    },
    selectCar(index) {
      document.querySelectorAll('.car-card').forEach((card, i) => {
        card.classList.toggle('selected', i === index);
      });
    },
    drawMinimap(track, cars) {
      const W = minimap.width;
      const H = minimap.height;
      const pts = track.minimapPoints;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of pts) {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1];
        if (p[1] > maxY) maxY = p[1];
      }
      const scale = Math.min((W - 24) / (maxX - minX), (H - 24) / (maxY - minY));
      const ox = (W - (maxX - minX) * scale) / 2 - minX * scale;
      const oy = (H - (maxY - minY) * scale) / 2 - minY * scale;
      mctx.clearRect(0, 0, W, H);
      mctx.beginPath();
      pts.forEach((p, i) => {
        const x = p[0] * scale + ox;
        const y = p[1] * scale + oy;
        if (i === 0) mctx.moveTo(x, y);
        else mctx.lineTo(x, y);
      });
      mctx.closePath();
      mctx.strokeStyle = 'rgba(255,255,255,.85)';
      mctx.lineWidth = 3;
      mctx.stroke();
      // Start/finish line marker.
      const s = pts[0];
      mctx.fillStyle = '#ffd23c';
      mctx.fillRect(s[0] * scale + ox - 4, s[1] * scale + oy - 4, 8, 8);
      for (const car of cars) {
        const idx = Math.floor(car.z / 200) % pts.length;
        const p = pts[idx];
        mctx.beginPath();
        mctx.arc(p[0] * scale + ox, p[1] * scale + oy, car.you ? 5 : 3.5, 0, Math.PI * 2);
        mctx.fillStyle = car.you ? '#ffd23c' : car.color;
        mctx.fill();
        if (car.you) {
          mctx.strokeStyle = '#fff';
          mctx.lineWidth = 1.5;
          mctx.stroke();
        }
      }
    },
  };
}
