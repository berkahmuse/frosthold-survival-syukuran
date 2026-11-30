// Synthesised sound for FROSTHOLD. No audio files: every effect is
// an oscillator or filtered noise built in WebAudio, and the wind is
// a looping noise buffer whose gain follows the weather.
let ctx = null;
let master = null;
let windGain = null;
let windFilter = null;
let muted = false;
let fireNodes = null;

function ensure() {
  if (ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // Wind: looped white noise through a lowpass, gain driven by weather.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 420;
    windGain = ctx.createGain();
    windGain.gain.value = 0.05;
    src.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    src.start();
  } catch {
    return false;
  }
  return true;
}

export function unlockAudio() {
  if (ensure() && ctx.state === 'suspended') ctx.resume();
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

// Wind strength 0..1 (calm day -> howling blizzard).
export function setWind(strength) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  windGain.gain.linearRampToValueAtTime(0.03 + strength * 0.22, t + 0.4);
  windFilter.frequency.linearRampToValueAtTime(320 + strength * 900, t + 0.4);
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, freq) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
}

export const sfx = {
  chop() {
    noiseBurst(0.09, 0.5, 900);
    tone(140, 0.08, 'triangle', 0.25, 70);
  },
  mine() {
    tone(1200, 0.05, 'square', 0.12, 900);
    noiseBurst(0.06, 0.3, 2400);
  },
  pickup() {
    tone(660, 0.09, 'sine', 0.3, 990);
  },
  eat() {
    tone(300, 0.07, 'triangle', 0.25, 180);
    setTimeout(() => tone(260, 0.07, 'triangle', 0.22, 160), 90);
  },
  craft() {
    tone(520, 0.1, 'sine', 0.3, 780);
    setTimeout(() => tone(780, 0.12, 'sine', 0.28, 1040), 100);
  },
  swing() {
    noiseBurst(0.12, 0.25, 1400);
  },
  hit() {
    noiseBurst(0.1, 0.5, 700);
    tone(180, 0.1, 'sawtooth', 0.2, 90);
  },
  wolfDie() {
    tone(320, 0.35, 'sawtooth', 0.22, 60);
  },
  howl() {
    tone(420, 1.1, 'sine', 0.12, 640);
    setTimeout(() => tone(520, 0.9, 'sine', 0.09, 380), 350);
  },
  hurt() {
    tone(220, 0.15, 'sawtooth', 0.3, 110);
  },
  fire() {
    noiseBurst(0.2, 0.35, 500);
  },
  splash() {
    noiseBurst(0.18, 0.4, 1100);
    tone(500, 0.15, 'sine', 0.18, 240);
  },
  gameover() {
    tone(392, 0.4, 'triangle', 0.3, 370);
    setTimeout(() => tone(311, 0.5, 'triangle', 0.3, 294), 380);
    setTimeout(() => tone(233, 0.9, 'triangle', 0.3, 220), 800);
  },
};

// Crackling fire loop while the player stands near a lit fire.
export function setFireNear(on) {
  if (!ensure()) return;
  if (on && !fireNodes) {
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start();
    fireNodes = { src, g };
  } else if (!on && fireNodes) {
    try {
      fireNodes.src.stop();
    } catch {
      // already stopped
    }
    fireNodes.g.disconnect();
    fireNodes = null;
  }
}
