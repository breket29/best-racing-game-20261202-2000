// Synthesised sound: no audio files, everything is generated with WebAudio.
// Engine hum follows speed, the countdown beeps, and a short scrape plays
// when the car runs off the tarmac. Audio starts only after the first user
// gesture, as browsers require.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
  } catch {
    ctx = null;
  }
}

export function setEngine(speedRatio, racing) {
  if (!ctx || !engineOsc || muted) return;
  const target = racing ? 0.035 + speedRatio * 0.05 : 0;
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, ctx.currentTime, 0.06);
}

function beep(freq, duration, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export function countdownBeep(final) {
  beep(final ? 880 : 440, final ? 0.45 : 0.18);
}

export function lapBeep() {
  beep(660, 0.12);
  beep(880, 0.2, 0.12);
}

export function finishFanfare() {
  beep(523, 0.15);
  beep(659, 0.15, 0.15);
  beep(784, 0.15, 0.3);
  beep(1047, 0.4, 0.45);
}

export function toggleMute() {
  muted = !muted;
  if (engineGain) engineGain.gain.value = 0;
  return muted;
}
