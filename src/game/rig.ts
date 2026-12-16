import type { Spr } from "./assets";

/**
 * Procedural "mesh-warp" rig.
 *
 * Each full-body sprite is sliced into horizontal strips. Every strip can be shifted, scaled and
 * squashed independently, which lets a single painted pose bend at the hips, crouch at the knees,
 * twist, breathe and flutter. Poses are driven by springs so every state change eases in and
 * overshoots (follow-through) instead of snapping.
 *
 * Units: bend/crouch/twist/breathe are fractions, rot/spin radians, ox/oy/stride/wave in "base px"
 * (the sprite is BASE_H = 380 px tall at scale 1).
 */
export interface Pose {
  bend: number; // upper body leans forward (+) / back (-)
  rot: number; // whole-body lean (rad, + = forward)
  crouch: number; // legs compress (+) / extend (-)
  sx: number;
  sy: number;
  ox: number; // forward offset
  oy: number; // vertical offset (+ = down)
  twist: number; // upper body width (turning the torso toward / away from camera)
  stride: number; // feet slide (running / lunging)
  wave: number; // cloth + hair ripple amplitude
  breathe: number; // chest expansion
  spin: number; // free rotation around the body centre (flips) – not sprung
}

export const POSE_KEYS: (keyof Pose)[] = ["bend", "rot", "crouch", "sx", "sy", "ox", "oy", "twist", "stride", "wave", "breathe"];

export const newPose = (): Pose => ({ bend: 0, rot: 0, crouch: 0, sx: 1, sy: 1, ox: 0, oy: 0, twist: 0, stride: 0, wave: 0, breathe: 0, spin: 0 });
export const resetPose = (p: Pose) => {
  p.bend = p.rot = p.crouch = p.ox = p.oy = p.twist = p.stride = p.wave = p.breathe = p.spin = 0;
  p.sx = p.sy = 1;
  return p;
};

export class PoseState {
  cur = newPose();
  vel = newPose();
  tgt = newPose();
  constructor() {
    this.vel.sx = this.vel.sy = 0;
  }
  /** instant impulse on the *position* (spring then pulls it back, giving squash / stretch pops) */
  kick(k: keyof Pose, amount: number) {
    this.cur[k] += amount;
  }
  push(k: keyof Pose, amount: number) {
    this.vel[k] += amount;
  }
}

/** Damped spring integration. `k` = stiffness, `z` = damping ratio (<1 overshoots). */
export function stepPose(s: PoseState, dt: number, k: number, z: number) {
  if (dt <= 0) return;
  const c = 2 * z * Math.sqrt(k);
  let left = Math.min(dt, 0.05);
  while (left > 0) {
    const h = Math.min(left, 1 / 120);
    left -= h;
    for (const key of POSE_KEYS) {
      const a = (s.tgt[key] - s.cur[key]) * k - s.vel[key] * c;
      s.vel[key] += a * h;
      s.cur[key] += s.vel[key] * h;
    }
  }
  s.cur.spin = s.tgt.spin;
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// weight of the spine bend at height v (0 = feet, 1 = top of head)
const bendW = (v: number) => Math.pow(Math.min(1, Math.max(0, (v - 0.28) / 0.72)), 1.55);
const legW = (v: number) => 1 - smooth(0.4, 0.56, v);
const footW = (v: number) => Math.max(0, 1 - v / 0.5);
const chestW = (v: number) => Math.max(0, 1 - Math.abs(v - 0.62) / 0.2);

export const PIVOT_V = 0.28; // body rotates around the knees/hips
const BASE_H = 380;

function lateral(p: Pose, dh: number, k: number, v: number, t: number, fwd: number) {
  const bw = bendW(v);
  let dx = p.bend * dh * bw + p.stride * k * footW(v);
  if (p.wave) dx += p.wave * k * Math.sin(t * 4.6 - v * 7.5) * (0.35 + 0.65 * (1 - Math.abs(v - 0.5)));
  const sx = 1 + p.twist * smooth(0.3, 0.8, v) + p.breathe * chestW(v);
  return { dx: dx * fwd, dyDown: p.bend * p.bend * dh * 0.42 * bw, sxs: sx };
}

export interface RigOpts {
  fwd: 1 | -1; // direction the source art faces (+1 right / -1 left)
  strips: number;
  time: number;
  fadeBelow?: number; // for reflections: fade out strips as they get further from the feet
  alpha?: number;
}

/** Draws the sprite (or a same-sized silhouette canvas) with the pose applied. Origin = feet, art already flipped. */
export function drawRig(c: CanvasRenderingContext2D, img: CanvasImageSource, sp: Spr, dh: number, p: Pose, o: RigOpts) {
  const dw = (dh * sp.w) / sp.h;
  const k = dh / BASE_H;
  const N = o.strips;
  const sh = sp.h / N;
  const th0 = dh / N;
  const baseA = o.alpha ?? 1;
  c.save();
  c.globalAlpha = baseA;
  c.scale(p.sx, p.sy);
  // build bottom-up
  let cum = 0;
  const maxV = o.fadeBelow ? o.fadeBelow : 2;
  for (let i = N - 1; i >= 0; i--) {
    const v = 1 - (i + 0.5) / N;
    const th = th0 * (1 - p.crouch * legW(v));
    const top = cum + th;
    const bottom = cum;
    cum = top;
    if (v > maxV) continue;
    const L = lateral(p, dh, k, v, o.time, o.fwd);
    const w = dw * L.sxs;
    c.globalAlpha = o.fadeBelow ? baseA * Math.max(0, 1 - v / o.fadeBelow) : baseA;
    const sy0 = i * sh;
    const sh1 = i < N - 1 ? sh + 1 : sh;
    // dest: canvas y grows downwards, feet at 0
    c.drawImage(img, 0, sy0, sp.w, sh1, -sp.ax * w + L.dx, -top + L.dyDown - 0.35, w, top - bottom + 0.8);
  }
  c.restore();
}

/** World offset (canvas coords, relative to the fighter origin) of a point on the source art after posing. */
export function rigPoint(p: Pose, sp: Spr, dh: number, face: number, native: number, fx: number, fy: number, scaleK: number): { x: number; y: number } {
  const dw = (dh * sp.w) / sp.h;
  const k = dh / BASE_H;
  const v = 1 - fy;
  // integrate height up to v
  const steps = 18;
  let up = 0;
  const dv = v / steps;
  for (let i = 0; i < steps; i++) up += dh * dv * (1 - p.crouch * legW((i + 0.5) * dv));
  const L = lateral(p, dh, k, v, 0, native);
  let x = ((fx - sp.ax) * dw * L.sxs + L.dx) * p.sx;
  let y = -(up - L.dyDown) * p.sy;
  x *= face * native;
  if (p.spin) {
    const a = p.spin * face;
    const cy = -0.5 * dh;
    const ry = y - cy;
    const nx = x * Math.cos(a) - ry * Math.sin(a);
    const ny = x * Math.sin(a) + ry * Math.cos(a);
    x = nx;
    y = ny + cy;
  }
  const a = p.rot * face;
  const pv = -PIVOT_V * dh;
  const ry = y - pv;
  const nx = x * Math.cos(a) - ry * Math.sin(a);
  const ny = x * Math.sin(a) + ry * Math.cos(a);
  return { x: nx + face * p.ox * scaleK, y: ny + pv + p.oy * scaleK };
}
