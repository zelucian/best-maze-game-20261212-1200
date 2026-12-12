// Every sound synthesised live with WebAudio — no audio files, no network.
// Footsteps on stone, an ember's sparkle, a key's chime, a gate's groan, a
// wisp's cold sting, the dawn fanfare, and a low ambient pad under it all.

let ctx = null;
let master = null;
let muted = false;
let ambientNodes = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ensureAudio()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, { gain = 0.12, freq = 900, q = 0.8, delay = 0 } = {}) {
  if (!ensureAudio()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

export const sfx = {
  step(sprinting) { noiseBurst(0.07, { gain: sprinting ? 0.05 : 0.035, freq: 420 + Math.random() * 160, q: 1.4 }); },
  bump() { tone(90, 0.09, { type: 'triangle', gain: 0.10, slideTo: 60 }); },
  ember() { tone(1320, 0.16, { gain: 0.12 }); tone(1980, 0.22, { gain: 0.08, delay: 0.05 }); },
  key() {
    tone(880, 0.14, { type: 'triangle', gain: 0.16 });
    tone(1174, 0.18, { type: 'triangle', gain: 0.16, delay: 0.09 });
    tone(1568, 0.30, { type: 'triangle', gain: 0.14, delay: 0.18 });
  },
  gate() {
    tone(140, 0.7, { type: 'sawtooth', gain: 0.06, slideTo: 90 });
    noiseBurst(0.55, { gain: 0.10, freq: 300, q: 2 });
    tone(523, 0.35, { type: 'triangle', gain: 0.12, delay: 0.45 });
  },
  locked() { tone(196, 0.12, { type: 'square', gain: 0.05 }); tone(185, 0.16, { type: 'square', gain: 0.05, delay: 0.11 }); },
  wisp() {
    tone(740, 0.4, { type: 'sine', gain: 0.14, slideTo: 220 });
    noiseBurst(0.35, { gain: 0.08, freq: 2400, q: 3 });
  },
  click() { tone(660, 0.06, { type: 'triangle', gain: 0.08 }); },
  win() {
    [523, 659, 784, 1046].forEach((f, i) =>
      tone(f, 0.55, { type: 'triangle', gain: 0.16, delay: i * 0.13 }));
    tone(1318, 0.9, { gain: 0.10, delay: 0.55 });
    noiseBurst(0.8, { gain: 0.04, freq: 5200, q: 0.6, delay: 0.3 });
  },
};

// A two-oscillator drone a fifth apart, filtered dark — the hill breathing.
export function startAmbient() {
  if (!ensureAudio() || ambientNodes) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.0;
  gain.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 2.5);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  const a = ctx.createOscillator(); a.type = 'sine'; a.frequency.value = 110;
  const b = ctx.createOscillator(); b.type = 'sine'; b.frequency.value = 164.8;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 90;
  lfo.connect(lfoGain).connect(filter.frequency);
  a.connect(filter); b.connect(filter);
  filter.connect(gain).connect(master);
  a.start(); b.start(); lfo.start();
  ambientNodes = { a, b, lfo, gain };
}
