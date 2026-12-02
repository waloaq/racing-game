// Synthesised sound only: engine tone, skid noise, countdown beeps and a
// finish jingle. No audio files, no network. Safe to call before any
// user gesture — the context is created lazily and resumes on input.

let ctx = null;
let engineOsc = null, engineGain = null, skidGain = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(lp); lp.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start();
    // Looping noise buffer for skids.
    const len = ctx.sampleRate * 1;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.8;
    skidGain = ctx.createGain(); skidGain.gain.value = 0;
    src.connect(bp); bp.connect(skidGain); skidGain.connect(ctx.destination);
    src.start();
  } catch (e) { ctx = null; }
  return ctx;
}

export function resumeAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setMuted(m) { muted = m; if (muted) setEngine(0, false); }
export function isMuted() { return muted; }

// Engine pitch follows speed; skidGain follows drifting.
export function setEngine(speed01, drifting) {
  if (muted) return;
  const c = ensure();
  if (!c || !engineOsc) return;
  const t = c.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + speed01 * 165, t, 0.08);
  engineGain.gain.setTargetAtTime(0.028 + speed01 * 0.05, t, 0.1);
  if (skidGain) skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, t, 0.06);
}

export function beep(freq, seconds, when = 0) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + when;
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'square'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.06, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + seconds + 0.02);
}

export function finishJingle() {
  [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.22, i * 0.14));
}

export function wallThud() { beep(90, 0.12); }
