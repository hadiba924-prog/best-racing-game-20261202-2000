// Ember Coast GP — sound. Everything is synthesised with WebAudio: an engine
// hum that follows the speed, wind and skid noise, countdown beeps, a
// checkpoint chime and a finish fanfare. No audio files, no network.

export function createAudioEngine() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidSource = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
      // Looping noise buffer for skids and sand.
      const len = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      skidSource = ctx.createBufferSource();
      skidSource.buffer = buffer;
      skidSource.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1400;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSource.start();
    } catch (err) {
      ctx = null;
      return false;
    }
    return true;
  }

  function tone(freq, start, dur, type, vol) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime + start);
    gain.gain.linearRampToValueAtTime(vol || 0.18, ctx.currentTime + start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + dur + 0.05);
  }

  return {
    ensure,
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
      return muted;
    },
    // speedRatio 0..1, throttle true while accelerating, surface 'road'|'sand'.
    setEngine(speedRatio, throttle, drifting, offroad) {
      if (!ctx || muted) return;
      const freq = 55 + speedRatio * 165 + (throttle ? 14 : 0);
      engineOsc.frequency.value = freq;
      engineOsc2.frequency.value = freq * 1.5 + 3;
      engineGain.gain.value = 0.028 + speedRatio * 0.05 + (throttle ? 0.012 : 0);
      const skid = drifting || offroad;
      skidGain.gain.value = skid ? (drifting ? 0.075 : 0.045) : 0;
    },
    stopEngine() {
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
    },
    countBeep(final) {
      tone(final ? 880 : 440, 0, final ? 0.5 : 0.22, 'square', 0.16);
    },
    checkpoint() {
      tone(660, 0, 0.12, 'sine', 0.18);
      tone(990, 0.1, 0.2, 'sine', 0.18);
    },
    crash() {
      tone(140, 0, 0.25, 'sawtooth', 0.22);
      tone(90, 0.05, 0.3, 'square', 0.16);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.34, 'triangle', 0.2));
      tone(1319, 0.55, 0.6, 'triangle', 0.2);
    },
  };
}
