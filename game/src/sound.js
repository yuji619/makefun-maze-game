// Synthesised sound effects with WebAudio — no audio files at all.
// A tiny voice helper plays pitched notes with an envelope; each effect is
// a short figure of those notes (footsteps are filtered noise taps).
// Audio starts lazily on the first user gesture, as browsers require.

let ctx = null;
let master = null;
let muted = false;
let lastStepAt = 0;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

function tone(freq, { at = 0, dur = 0.18, type = 'sine', gain = 0.22, slideTo = null } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseTap({ at = 0, dur = 0.07, gain = 0.1, freq = 900 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + at;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const env = ctx.createGain();
  env.gain.value = gain;
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

export const sfx = {
  step(sprinting) {
    const now = performance.now();
    if (now - lastStepAt < (sprinting ? 210 : 290)) return;
    lastStepAt = now;
    noiseTap({ dur: 0.06, gain: 0.055, freq: 620 + Math.random() * 260 });
  },
  bump() {
    noiseTap({ dur: 0.09, gain: 0.12, freq: 240 });
    tone(82, { dur: 0.12, type: 'triangle', gain: 0.1 });
  },
  star() {
    tone(1318, { dur: 0.16, gain: 0.16 });
    tone(1760, { at: 0.07, dur: 0.22, gain: 0.16 });
  },
  flask() {
    tone(523, { dur: 0.14, type: 'triangle', gain: 0.18, slideTo: 784 });
    tone(1046, { at: 0.1, dur: 0.2, type: 'triangle', gain: 0.14 });
  },
  key() {
    tone(988, { dur: 0.14, type: 'triangle', gain: 0.2 });
    tone(1318, { at: 0.1, dur: 0.16, type: 'triangle', gain: 0.2 });
    tone(1975, { at: 0.2, dur: 0.34, gain: 0.18 });
    noiseTap({ at: 0.02, dur: 0.05, gain: 0.06, freq: 4200 });
  },
  unlock() {
    noiseTap({ dur: 0.08, gain: 0.14, freq: 1800 });
    tone(392, { at: 0.06, dur: 0.16, type: 'triangle', gain: 0.18 });
    tone(587, { at: 0.16, dur: 0.3, type: 'triangle', gain: 0.18 });
  },
  locked() {
    tone(196, { dur: 0.14, type: 'square', gain: 0.07 });
    tone(185, { at: 0.13, dur: 0.2, type: 'square', gain: 0.07 });
    noiseTap({ dur: 0.06, gain: 0.1, freq: 900 });
  },
  clear() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, { at: i * 0.11, dur: 0.34, type: 'triangle', gain: 0.2 }));
    tone(1318, { at: 0.46, dur: 0.5, gain: 0.16 });
  },
  win() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      tone(f, { at: i * 0.13, dur: 0.42, type: 'triangle', gain: 0.2 }));
    tone(1568, { at: 0.95, dur: 0.8, gain: 0.15 });
  },
  fail() {
    tone(330, { dur: 0.5, type: 'triangle', gain: 0.18, slideTo: 165 });
    tone(110, { at: 0.25, dur: 0.9, gain: 0.16, slideTo: 73 });
  },
  click() {
    tone(740, { dur: 0.07, type: 'triangle', gain: 0.12 });
  },
  waypoint() {
    tone(880, { dur: 0.1, gain: 0.1 });
    tone(1174, { at: 0.06, dur: 0.14, gain: 0.08 });
  },
};
