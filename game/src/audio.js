// Emberfall — Survive the Ashen Vale
// audio.js — every sound is synthesized live with WebAudio: no audio
// files, no network, just oscillators and filtered noise. Safe to call
// before any gesture; it stays silent until the first one.

let ctx = null;
let master = null;
let wind = null;

function ensure() {
  if (ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio() {
  if (!ensure()) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  startWind();
}

function startWind() {
  if (wind || !ctx) return;
  try {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    wind = ctx.createGain();
    wind.gain.value = 0.045;
    src.connect(filter).connect(wind).connect(master);
    src.start();
  } catch {
    wind = null;
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ensure() || !ctx) return;
  try {
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  } catch {
    /* silent */
  }
}

function noise(dur, vol, filterFreq, type = "lowpass") {
  if (!ensure() || !ctx) return;
  try {
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
  } catch {
    /* silent */
  }
}

export const sfx = {
  chop() {
    noise(0.12, 0.5, 900);
    tone(140, 0.1, "triangle", 0.25, 70);
  },
  pickup() {
    tone(660, 0.09, "sine", 0.3, 990);
  },
  craft() {
    tone(392, 0.16, "triangle", 0.28);
    setTimeout(() => tone(523, 0.2, "triangle", 0.28), 90);
    setTimeout(() => tone(659, 0.26, "triangle", 0.24), 180);
  },
  hurt() {
    tone(110, 0.22, "sawtooth", 0.3, 55);
    noise(0.15, 0.3, 500);
  },
  wolfDie() {
    tone(320, 0.4, "sawtooth", 0.25, 60);
  },
  howl() {
    tone(520, 0.9, "sine", 0.12, 780);
    setTimeout(() => tone(780, 0.7, "sine", 0.08, 520), 500);
  },
  eat() {
    tone(300, 0.08, "sine", 0.25, 420);
    setTimeout(() => tone(420, 0.1, "sine", 0.22, 560), 80);
  },
  fireOut() {
    noise(0.5, 0.25, 3000, "highpass");
  },
  dawn() {
    tone(262, 0.3, "triangle", 0.2);
    setTimeout(() => tone(330, 0.3, "triangle", 0.2), 140);
    setTimeout(() => tone(392, 0.4, "triangle", 0.2), 280);
  },
  gameOver() {
    tone(220, 0.5, "triangle", 0.25, 110);
    setTimeout(() => tone(165, 0.8, "triangle", 0.22, 82), 400);
  },
};
