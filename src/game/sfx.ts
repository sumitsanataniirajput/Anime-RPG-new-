// Tiny synthesized SFX (no audio files, zero load cost)
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
export let muted = false;
export const setMuted = (m: boolean) => (muted = m);

function ac(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function hiss(dur: number, vol: number, freq: number, delay = 0, q = 1) {
  const a = ac();
  if (!a || !noise) return;
  const t = a.currentTime + delay;
  const s = a.createBufferSource();
  s.buffer = noise;
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(100, freq * 0.3), t + dur);
  f.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f).connect(g).connect(a.destination);
  s.start(t);
  s.stop(t + dur + 0.02);
}

export type Sfx = "swing" | "hit" | "heavy" | "hurt" | "jump" | "dash" | "magic" | "skill" | "ult" | "ko" | "warn" | "ui" | "boom" | "levelup" | "step" | "block";

export function sfx(k: Sfx) {
  switch (k) {
    case "step": hiss(0.06, 0.09, 420, 0, 0.8); break;
    case "block": tone("square", 1500, 700, 0.09, 0.09); hiss(0.1, 0.25, 4800, 0, 2); break;
    case "swing": hiss(0.14, 0.18, 5000, 0, 0.8); break;
    case "hit": hiss(0.09, 0.3, 2400, 0, 0.7); tone("square", 220, 70, 0.08, 0.12); break;
    case "heavy": hiss(0.2, 0.4, 1800, 0, 0.6); tone("sawtooth", 150, 40, 0.2, 0.25); break;
    case "hurt": tone("sawtooth", 300, 90, 0.2, 0.2); hiss(0.12, 0.25, 1200); break;
    case "jump": tone("sine", 280, 620, 0.12, 0.1); break;
    case "dash": hiss(0.2, 0.22, 3500, 0, 0.5); break;
    case "magic": tone("triangle", 900, 1500, 0.15, 0.12); tone("sine", 1800, 900, 0.2, 0.06); break;
    case "skill": hiss(0.3, 0.3, 4200, 0, 0.5); tone("sawtooth", 400, 1200, 0.25, 0.1); break;
    case "ult": tone("sawtooth", 100, 800, 0.6, 0.15); tone("triangle", 400, 1600, 0.6, 0.12, 0.05); hiss(0.6, 0.3, 3000); break;
    case "ko": tone("sawtooth", 400, 40, 0.8, 0.25); hiss(0.6, 0.4, 1500); break;
    case "warn": tone("square", 880, 880, 0.07, 0.07); tone("square", 1100, 1100, 0.07, 0.07, 0.09); break;
    case "ui": tone("triangle", 700, 1100, 0.08, 0.1); break;
    case "boom": tone("sine", 120, 30, 0.35, 0.35); hiss(0.35, 0.35, 900, 0, 0.4); break;
    case "levelup": [523, 659, 784, 1047].forEach((f, i) => tone("triangle", f, f, 0.18, 0.12, i * 0.09)); break;
  }
}
