// Tiny WebAudio synth: every sound is generated, nothing is loaded.
// A soft plucked-string bed under cast whooshes, splashes, bite dings and catch jingles.

let ctx = null;
let muted = false;
let musicTimer = 0;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noiseBurst(dur, filterFreq, gain = 0.1, when = 0, sweepTo = null) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + when;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, t);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  cast() { noiseBurst(0.45, 500, 0.07, 0, 2200); },
  splash(big = false) { noiseBurst(big ? 0.5 : 0.28, big ? 700 : 1100, big ? 0.16 : 0.09, 0, 300); },
  nibble() { tone(880, 0.09, 'sine', 0.05); },
  bite() { tone(1320, 0.16, 'triangle', 0.14); tone(1760, 0.22, 'triangle', 0.12, 0.09); },
  strike() { noiseBurst(0.2, 1600, 0.1, 0, 600); tone(520, 0.18, 'triangle', 0.1, 0, 780); },
  reelTick() { tone(1900 + Math.random() * 500, 0.03, 'square', 0.015); },
  strain() { tone(140, 0.2, 'sawtooth', 0.03, 0, 110); },
  snap() { noiseBurst(0.12, 3000, 0.14, 0, 500); tone(220, 0.4, 'triangle', 0.08, 0.02, 90); },
  coin() { tone(1568, 0.1, 'triangle', 0.08); tone(2093, 0.18, 'triangle', 0.08, 0.07); },
  buy() { sfx.coin(); tone(1047, 0.2, 'triangle', 0.07, 0.14); },
  quest() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09, i * 0.09)); },
  catchJingle(rarity) {
    const base = [523, 587, 659, 784, 880];
    const steps = 3 + rarity;
    for (let i = 0; i < steps; i += 1) tone(base[i % base.length] * (i >= base.length ? 2 : 1), 0.26, 'triangle', 0.1, i * 0.1);
    if (rarity >= 3) tone(1568, 0.6, 'sine', 0.08, steps * 0.1);
  },
  ui() { tone(740, 0.06, 'sine', 0.04); },
  denied() { tone(196, 0.18, 'square', 0.04); },
};

// Gentle pentatonic plucks + occasional bird chirp; call once per frame with dt.
const SCALE = [392, 440, 523, 587, 659, 784];
export function updateAmbience(dt, night) {
  if (muted || !ctx) return;
  musicTimer -= dt;
  if (musicTimer <= 0) {
    musicTimer = 1.6 + Math.random() * 2.4;
    const f = SCALE[Math.floor(Math.random() * SCALE.length)] * (night ? 0.5 : 1);
    tone(f, 1.4, 'sine', 0.022);
    tone(f * 2, 0.8, 'sine', 0.008, 0.02);
    if (!night && Math.random() < 0.35) {
      const chirp = 2400 + Math.random() * 900;
      tone(chirp, 0.09, 'sine', 0.018, 0.4, chirp * 1.25);
      tone(chirp * 1.1, 0.08, 'sine', 0.014, 0.55, chirp * 0.9);
    }
  }
}

export function unlockAudio() { audio(); }
