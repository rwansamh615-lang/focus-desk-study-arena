// Browser-only sound: the warning alarm and the ambient loops are synthesised with Web Audio,
// so nothing has to download. Call these from event handlers or effects, never during render.

let ctx: AudioContext | null = null;

export function getAudio(): AudioContext | null {
  if (typeof window === "undefined" || typeof window.AudioContext === "undefined") return null;
  if (!ctx) ctx = new window.AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function noiseBuffer(ac: AudioContext, seconds: number, brown: boolean): AudioBuffer {
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * seconds), ac.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else {
      data[i] = white;
    }
  }
  return buffer;
}

/** Schedules one alert beep pair per second up front, so it keeps time in a hidden tab. */
export function startAlarm(seconds: number): () => void {
  const ac = getAudio();
  if (!ac) return () => {};
  const master = ac.createGain();
  master.gain.value = 0.22;
  master.connect(ac.destination);
  const oscillators: OscillatorNode[] = [];
  const t0 = ac.currentTime + 0.05;
  for (let i = 0; i < seconds; i++) {
    const urgent = i >= seconds - 3;
    for (let k = 0; k < (urgent ? 3 : 2); k++) {
      const at = t0 + i + k * 0.17;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "square";
      osc.frequency.value = urgent ? 1175 : 880;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(1, at + 0.01);
      gain.gain.linearRampToValueAtTime(0, at + 0.11);
      osc.connect(gain).connect(master);
      osc.start(at);
      osc.stop(at + 0.13);
      oscillators.push(osc);
    }
  }
  return () => {
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setValueAtTime(0, ac.currentTime);
    for (const osc of oscillators) {
      try {
        osc.stop();
      } catch {
        // already finished
      }
    }
    window.setTimeout(() => master.disconnect(), 200);
  };
}

export type Ambient = "off" | "rain" | "library" | "lofi";

function fadeOutAndDisconnect(ac: AudioContext, master: GainNode) {
  master.gain.cancelScheduledValues(ac.currentTime);
  master.gain.setValueAtTime(master.gain.value, ac.currentTime);
  master.gain.linearRampToValueAtTime(0, ac.currentTime + 0.4);
  window.setTimeout(() => master.disconnect(), 600);
}

function startRain(ac: AudioContext): () => void {
  const master = ac.createGain();
  master.gain.setValueAtTime(0, ac.currentTime);
  master.gain.linearRampToValueAtTime(1, ac.currentTime + 1.2);
  master.connect(ac.destination);

  const hiss = ac.createBufferSource();
  hiss.buffer = noiseBuffer(ac, 4, false);
  hiss.loop = true;
  const hp = ac.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 900;
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 6500;
  const hissGain = ac.createGain();
  hissGain.gain.value = 0.09;
  hiss.connect(hp).connect(lp).connect(hissGain).connect(master);

  const rumble = ac.createBufferSource();
  rumble.buffer = noiseBuffer(ac, 5, true);
  rumble.loop = true;
  const rumbleLp = ac.createBiquadFilter();
  rumbleLp.type = "lowpass";
  rumbleLp.frequency.value = 500;
  const rumbleGain = ac.createGain();
  rumbleGain.gain.value = 0.35;
  rumble.connect(rumbleLp).connect(rumbleGain).connect(master);

  hiss.start();
  rumble.start();
  return () => {
    fadeOutAndDisconnect(ac, master);
    window.setTimeout(() => {
      hiss.stop();
      rumble.stop();
    }, 600);
  };
}

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
const CHORDS: number[][] = [
  [53, 57, 60, 64], // Fmaj7
  [52, 55, 59, 62], // Em7
  [50, 53, 57, 60], // Dm7
  [48, 52, 55, 59], // Cmaj7
];

// A quiet library: soft pink-ish page-turn shuffles over a warm low room tone.
function startLibrary(ac: AudioContext): () => void {
  const master = ac.createGain();
  master.gain.setValueAtTime(0, ac.currentTime);
  master.gain.linearRampToValueAtTime(1, ac.currentTime + 1.2);
  master.connect(ac.destination);

  const tone = ac.createBufferSource();
  tone.buffer = noiseBuffer(ac, 6, true);
  tone.loop = true;
  const toneLp = ac.createBiquadFilter();
  toneLp.type = "lowpass";
  toneLp.frequency.value = 320;
  const toneGain = ac.createGain();
  toneGain.gain.value = 0.4;
  tone.connect(toneLp).connect(toneGain).connect(master);
  tone.start();

  const shuffle = noiseBuffer(ac, 1, false);
  const pageTurn = () => {
    const src = ac.createBufferSource();
    src.buffer = shuffle;
    src.playbackRate.value = 0.7 + Math.random() * 0.3;
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2200 + Math.random() * 1200;
    bp.Q.value = 0.8;
    const g = ac.createGain();
    const at = ac.currentTime + 0.01;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.05 + Math.random() * 0.03, at + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
    src.connect(bp).connect(g).connect(master);
    src.start(at);
    src.stop(at + 0.55);
  };
  const pageTimer = window.setInterval(() => {
    if (Math.random() < 0.55) pageTurn();
    if (Math.random() < 0.2) window.setTimeout(pageTurn, 180);
  }, 2600);

  return () => {
    window.clearInterval(pageTimer);
    fadeOutAndDisconnect(ac, master);
    window.setTimeout(() => tone.stop(), 600);
  };
}

function startLofi(ac: AudioContext): () => void {
  const master = ac.createGain();
  master.gain.setValueAtTime(0, ac.currentTime);
  master.gain.linearRampToValueAtTime(0.9, ac.currentTime + 1);
  const tone = ac.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 1700;
  master.connect(tone).connect(ac.destination);

  const noise = noiseBuffer(ac, 1, false);
  const beat = 60 / 72;
  let bar = 0;
  let next = ac.currentTime + 0.1;

  const hit = (at: number, filter: BiquadFilterType, freq: number, len: number, vol: number) => {
    const src = ac.createBufferSource();
    src.buffer = noise;
    const f = ac.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(f).connect(g).connect(master);
    src.start(at);
    src.stop(at + len + 0.02);
  };

  const note = (at: number, freq: number, len: number, vol: number, type: OscillatorType) => {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = (Math.random() - 0.5) * 14;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.06);
    g.gain.linearRampToValueAtTime(vol * 0.45, at + len * 0.6);
    g.gain.linearRampToValueAtTime(0, at + len);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + len + 0.05);
  };

  const scheduleBar = (at: number, index: number) => {
    const chord = CHORDS[index % CHORDS.length] ?? [];
    for (const n of chord) note(at, midi(n), beat * 4, 0.06, "triangle");
    const root = chord[0];
    if (root !== undefined) note(at, midi(root - 12), beat * 3.5, 0.12, "sine");
    for (let b = 0; b < 4; b++) {
      const t = at + b * beat;
      if (b % 2 === 0) {
        const kick = ac.createOscillator();
        const g = ac.createGain();
        kick.frequency.setValueAtTime(120, t);
        kick.frequency.exponentialRampToValueAtTime(42, t + 0.18);
        g.gain.setValueAtTime(0.32, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
        kick.connect(g).connect(master);
        kick.start(t);
        kick.stop(t + 0.3);
      } else {
        hit(t, "bandpass", 1700, 0.14, 0.09);
      }
      hit(t, "highpass", 7000, 0.04, 0.03);
      hit(t + beat / 2 + 0.03, "highpass", 7000, 0.04, 0.02);
      if (Math.random() < 0.45) {
        const pick = chord[Math.floor(Math.random() * chord.length)];
        if (pick !== undefined) note(t + beat / 2, midi(pick + 12), beat * 1.2, 0.045, "sine");
      }
    }
  };

  const pump = () => {
    while (next < ac.currentTime + 4) {
      scheduleBar(next, bar);
      next += beat * 4;
      bar += 1;
    }
  };
  pump();
  const timer = window.setInterval(pump, 700);
  return () => {
    window.clearInterval(timer);
    fadeOutAndDisconnect(ac, master);
  };
}

/** Gentle harp-like chime for room-wide notices such as the prayer call. */
export function playChime(): void {
  const ac = getAudio();
  if (!ac) return;
  const notes: Array<[number, number]> = [
    [1046.5, 0], // C6
    [1318.5, 0.18], // E6
    [1568, 0.36], // G6
  ];
  for (const [freq, delay] of notes) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const at = ac.currentTime + 0.02 + delay;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.18, at + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
    osc.connect(gain).connect(ac.destination);
    osc.start(at);
    osc.stop(at + 1.5);
  }
}

let stopAmbient: (() => void) | null = null;

export function setAmbient(mode: Ambient): void {
  stopAmbient?.();
  stopAmbient = null;
  if (mode === "off") return;
  const ac = getAudio();
  if (!ac) return;
  stopAmbient =
    mode === "rain" ? startRain(ac) : mode === "library" ? startLibrary(ac) : startLofi(ac);
}
