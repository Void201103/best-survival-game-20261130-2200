// EMBERHOLLOW — procedural sound, no audio assets.
// Every sound is synthesised with WebAudio oscillators and filtered
// noise, so the game ships no sound files and loads nothing. The
// AudioContext is created lazily on the first user gesture (browsers
// refuse audio before one) and every call is a no-op while muted or
// before that first gesture.

let ctx = null;
let master = null;
let muted = false;

function ensure() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return true;
  }
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = value ? 0 : 0.35;
}

export function isMuted() {
  return muted;
}

// Call once from a user gesture so later sounds are allowed.
export function unlockAudio() {
  ensure();
}

// A short oscillator blip that slides from one frequency to another.
function blip(freqFrom, freqTo, dur, type = 'sine', vol = 0.5) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// A burst of filtered noise (chops, sizzles, footsteps in leaves).
function noiseBurst(dur, filterFreq, vol = 0.4, type = 'bandpass') {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t);
}

export const sfx = {
  chop() {
    noiseBurst(0.09, 900, 0.5);
    blip(140, 70, 0.08, 'triangle', 0.4);
  },
  pickup() {
    blip(620, 920, 0.09, 'sine', 0.4);
  },
  craft() {
    blip(440, 440, 0.1, 'triangle', 0.4);
    setTimeout(() => blip(660, 660, 0.12, 'triangle', 0.4), 90);
  },
  cook() {
    noiseBurst(0.35, 3200, 0.25, 'highpass');
  },
  eat() {
    blip(300, 520, 0.12, 'sine', 0.4);
  },
  swing() {
    noiseBurst(0.12, 1800, 0.25);
  },
  hit() {
    blip(200, 90, 0.12, 'square', 0.35);
    noiseBurst(0.08, 500, 0.4);
  },
  hurt() {
    blip(240, 110, 0.18, 'square', 0.45);
  },
  wolfDie() {
    blip(520, 90, 0.55, 'sawtooth', 0.3);
  },
  growl() {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 68;
    lfo.type = 'sine';
    lfo.frequency.value = 9;
    lfoGain.gain.value = 22;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.75);
    lfo.stop(t + 0.75);
  },
  wisp() {
    blip(980, 1400, 0.25, 'sine', 0.18);
  },
  fireOut() {
    noiseBurst(0.5, 300, 0.4, 'lowpass');
  },
  dawn() {
    blip(392, 392, 0.15, 'triangle', 0.3);
    setTimeout(() => blip(523, 523, 0.2, 'triangle', 0.3), 130);
  },
  gameOver() {
    blip(330, 330, 0.25, 'triangle', 0.35);
    setTimeout(() => blip(262, 196, 0.5, 'triangle', 0.35), 220);
  },
  // A single fire crackle pop, called at random while near a lit fire.
  crackle() {
    noiseBurst(0.03, 2400, 0.12);
  },
};
