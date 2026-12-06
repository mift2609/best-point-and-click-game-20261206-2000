// Tiny synthesized soundscape: waves, gulls, clicks, a cat, and a lighthouse bell.
// No audio files, no network — everything is WebAudio oscillators and filtered noise.
let ctx = null, master = null, muted = false, waveTimer = 0;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    startWaves();
  } catch { ctx = null; }
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noiseBurst(dur, vol, freq, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(master); src.start(t);
}
function startWaves() {
  // Looping filtered noise whose gain swells like surf on the rocks below.
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; d[i] = last * 3.2; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
  const lfoG = ctx.createGain(); lfoG.gain.value = 0.035;
  lfo.connect(lfoG).connect(g.gain);
  src.connect(f).connect(g).connect(master); src.start(); lfo.start();
}
export const sfx = {
  click: () => tone(660, 0.07, 'triangle', 0.08, 440),
  step: () => noiseBurst(0.05, 0.03, 300),
  pickup: () => { tone(880, 0.12, 'triangle', 0.12); tone(1318, 0.18, 'triangle', 0.1, null, 0.08); },
  unlock: () => { noiseBurst(0.08, 0.12, 2400); tone(392, 0.15, 'square', 0.05, null, 0.1); tone(587, 0.2, 'square', 0.05, null, 0.2); },
  denied: () => tone(196, 0.18, 'triangle', 0.1, 147),
  meow: () => { tone(720, 0.35, 'sawtooth', 0.045, 980); tone(980, 0.3, 'sawtooth', 0.04, 560, 0.3); },
  purr: () => { for (let i = 0; i < 6; i++) tone(58, 0.09, 'sine', 0.16, null, i * 0.13); },
  splash: () => noiseBurst(0.35, 0.12, 900),
  match: () => { noiseBurst(0.18, 0.14, 3200); tone(1568, 0.4, 'sine', 0.03, 2093, 0.15); },
  oil: () => { tone(300, 0.3, 'sine', 0.08, 180); noiseBurst(0.25, 0.05, 700, 0.05); },
  crank: () => { for (let i = 0; i < 5; i++) noiseBurst(0.06, 0.1, 1500, i * 0.16); },
  bell: () => { tone(659, 1.6, 'sine', 0.16); tone(1318, 1.1, 'sine', 0.06); tone(494, 1.8, 'sine', 0.1, null, 0.5); },
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.13, null, i * 0.16)),
  gull: () => tone(1240, 0.22, 'sawtooth', 0.025, 830),
};
export function ambientTick(now) {
  if (!ctx || muted) return;
  if (now > waveTimer) { waveTimer = now + 9000 + Math.random() * 9000; if (Math.random() < 0.5) sfx.gull(); }
}
