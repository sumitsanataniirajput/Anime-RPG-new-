/**
 * Skeletal animation: keyframed clips + procedural locomotion.
 *
 * Rig units: x = forward, limb angles measured from "straight down", positive = swinging forward
 * (PI/2 = pointing forward, PI = straight up). Heights (hy, fy, by) are positive upwards.
 */
import type { SprKey } from "./assets";

export interface Pose {
  hx: number; hy: number; // pelvis
  lean: number; // torso lean, + = forward
  head: number; // extra head tilt
  aF: number; eF: number; // front arm: shoulder angle, elbow bend
  aB: number; eB: number; // back arm
  w: number; w2: number; // weapon angles (main / off-hand)
  two: number; // 1 = back hand grips the main weapon
  fx: number; fy: number; // front ankle
  bx: number; by: number; // back ankle
  ftF: number; ftB: number; // foot pitch (+ = toe down)
  rot: number; // whole body rotation (+ = falls forward)
}
type P = Partial<Pose>;

const KEYS = ["hx", "hy", "lean", "head", "aF", "eF", "aB", "eB", "w", "w2", "two", "fx", "fy", "bx", "by", "ftF", "ftB", "rot"] as const;
const ZERO: Pose = { hx: 0, hy: 140, lean: 0, head: 0, aF: 0, eF: 0, aB: 0, eB: 0, w: 1.6, w2: 1.6, two: 0, fx: 30, fy: 0, bx: -30, by: 0, ftF: 0, ftB: 0, rot: 0 };

const STANCE: Record<SprKey, Pose> = {
  sakura: { ...ZERO, hy: 130, lean: 0.14, aF: 0.45, eF: 0.85, aB: 0.2, eB: 1.1, w: 2.05, two: 1, fx: 46, bx: -46 },
  luna: { ...ZERO, hy: 138, lean: 0.06, aF: 0.9, eF: 0.55, aB: 0.15, eB: 0.8, w: 2.75, two: 0, fx: 34, bx: -34 },
  rogue: { ...ZERO, hy: 116, lean: 0.34, head: -0.18, aF: 0.6, eF: 1.35, aB: -0.5, eB: 1.5, w: 1.25, w2: 0.5, fx: 54, bx: -50 },
  knight: { ...ZERO, hy: 132, lean: 0.1, aF: 0.35, eF: 0.8, aB: 0.2, eB: 1.0, w: 2.3, two: 1, fx: 48, bx: -50 },
  boss: { ...ZERO, hy: 138, lean: 0.05, aF: 0.5, eF: 0.9, aB: 0.15, eB: 1.0, w: 2.6, two: 1, fx: 38, bx: -40 },
};

const c01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => { const t = c01(v); return t * t * (3 - 2 * t); };
const easeIn = (v: number) => { const t = c01(v); return t * t * (1.6 * t - 0.6 + 0.0001) || 0; };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const PI2 = Math.PI * 2;

/** A clip is defined on a normalised time line: 0 = start, 1 = impact, 2 = fully recovered. */
type Key = [number, P, ("snap" | "soft")?];
type Clip = Key[];

function sample(base: Pose, clip: Clip, u: number, out: Pose) {
  let prevT = 0;
  let prev: P = {};
  for (const [t, pose, ease] of clip) {
    if (u <= t) {
      const r = c01((u - prevT) / Math.max(1e-4, t - prevT));
      const e = ease === "snap" ? c01(easeIn(r)) : smooth(r);
      for (const k of KEYS) out[k] = lerp(prev[k] ?? base[k], pose[k] ?? base[k], e);
      return out;
    }
    prevT = t;
    prev = pose;
  }
  for (const k of KEYS) out[k] = prev[k] ?? base[k];
  return out;
}

/** windup -> impact -> follow-through -> recover */
const strike = (wind: P, hit: P, follow: P): Clip => [[0.62, wind], [1, hit, "snap"], [1.3, follow], [1.55, follow], [2, {}]];

// ---------------------------------------------------------------- hero clips
const SAKURA: Clip[] = [
  // 1. kesa-giri: diagonal downward cut
  strike(
    { aF: 2.75, eF: 0.55, w: 3.85, lean: -0.14, hx: -14, hy: 138, head: -0.1, two: 1 },
    { aF: 1.35, eF: 0.1, w: 1.2, lean: 0.38, hx: 32, hy: 118, fx: 86, bx: -52, two: 1 },
    { aF: 0.55, eF: 0.25, w: 0.25, lean: 0.46, hx: 36, hy: 114, fx: 86, bx: -52, two: 1 },
  ),
  // 2. kiri-age: rising cut
  strike(
    { aF: -0.35, eF: 0.45, w: -0.75, lean: 0.4, hx: -6, hy: 106, fx: 56, two: 1 },
    { aF: 1.7, eF: 0.1, w: 1.9, lean: 0.06, hx: 34, hy: 134, fx: 80, two: 1 },
    { aF: 2.85, eF: 0.35, w: 3.55, lean: -0.18, hx: 30, hy: 146, fx: 70, by: 14, ftB: 0.7, two: 1 },
  ),
  // 3. leaping overhead finisher
  [
    [0.4, { aF: 3.0, eF: 0.9, w: 4.5, lean: -0.28, hy: 118, hx: -16, two: 1 }],
    [0.72, { aF: 3.2, eF: 0.6, w: 4.3, lean: -0.3, hy: 185, hx: 14, fx: 54, fy: 68, bx: -36, by: 52, ftF: 0.5, ftB: 0.8, head: -0.15, two: 1 }],
    [1, { aF: 1.0, eF: 0.1, w: 0.7, lean: 0.62, hy: 94, hx: 52, fx: 112, bx: -58, head: 0.1, two: 1 }, "snap"],
    [1.45, { aF: 0.65, eF: 0.15, w: 0.35, lean: 0.66, hy: 90, hx: 52, fx: 112, bx: -58, two: 1 }],
    [2, {}],
  ],
];

const LUNA: Clip[] = [
  strike(
    { aF: -0.5, eF: 1.9, w: 1.7, lean: -0.12, hx: -14, aB: -0.6, eB: 0.6 },
    { aF: 1.55, eF: 0.05, w: 1.57, lean: 0.24, hx: 20, fx: 62, aB: -0.9, eB: 0.3 },
    { aF: 1.6, eF: 0.15, w: 1.72, lean: 0.2, hx: 18, fx: 62, aB: -0.8, eB: 0.4 },
  ),
  strike(
    { aF: -0.2, eF: 0.5, w: 0.25, lean: 0.3, hy: 118, aB: 0.9, eB: 0.8 },
    { aF: 1.55, eF: 0.15, w: 1.75, lean: 0.05, hx: 14, aB: -0.5, eB: 0.6 },
    { aF: 2.5, eF: 0.3, w: 2.9, lean: -0.14, hx: 8, hy: 144, aB: -0.9, eB: 0.4 },
  ),
  strike(
    { aF: 3.0, eF: 0.25, w: 3.3, lean: -0.26, hy: 150, fy: 26, ftF: 0.5, aB: 2.6, eB: 0.5, head: -0.2 },
    { aF: 1.35, eF: 0.05, w: 1.2, lean: 0.42, hy: 108, hx: 24, fx: 82, bx: -56, aB: -1.0, eB: 0.2 },
    { aF: 1.0, eF: 0.1, w: 0.95, lean: 0.46, hy: 104, hx: 24, fx: 82, bx: -56, aB: -1.1, eB: 0.2 },
  ),
];

const KICKS: Clip[] = [
  // high front kick
  strike(
    { fx: 34, fy: 96, lean: -0.08, hx: -10, hy: 138, bx: -14, ftF: 0.6, aF: -0.75, eF: 0.35, aB: -0.4, eB: 1.4, w: -1.25, two: 0 },
    { fx: 142, fy: 196, lean: -0.55, hx: 14, hy: 142, bx: -6, by: 3, ftF: -0.25, ftB: 0.15, aF: -0.75, eF: 0.35, aB: -1.3, eB: 0.5, w: -1.25, two: 0, head: 0.3 },
    { fx: 128, fy: 172, lean: -0.45, hx: 12, hy: 142, bx: -6, ftF: 0, aF: -0.75, eF: 0.35, aB: -1.1, eB: 0.6, w: -1.25, two: 0, head: 0.2 },
  ),
  // spinning heel / side kick
  strike(
    { fx: -6, fy: 46, bx: 6, lean: 0.35, hx: -12, hy: 124, aF: -0.75, eF: 0.35, aB: 0.9, eB: 1.8, w: -1.25, two: 0, head: -0.25 },
    { fx: 150, fy: 128, lean: -0.78, hx: 24, hy: 132, bx: 0, ftF: -0.4, aF: -0.75, eF: 0.35, aB: -1.7, eB: 0.3, w: -1.25, two: 0, head: 0.55 },
    { fx: 136, fy: 104, lean: -0.6, hx: 22, hy: 130, bx: 0, aF: -0.75, eF: 0.35, aB: -1.4, eB: 0.4, w: -1.25, two: 0, head: 0.4 },
  ),
];

const AIR_KICK: Clip = strike(
  { fx: 30, fy: 92, bx: -20, by: 70, hy: 142, lean: 0.1, two: 0 },
  { fx: 132, fy: 62, bx: -24, by: 96, hy: 140, lean: -0.45, ftF: -0.3, aF: -0.75, eF: 0.35, aB: -1.7, eB: 0.5, w: -1.25, two: 0, head: 0.35 },
  { fx: 126, fy: 58, bx: -24, by: 90, hy: 140, lean: -0.4, aF: -0.75, eF: 0.35, aB: -1.5, eB: 0.5, w: -1.25, two: 0, head: 0.3 },
);
const AIR_SLASH: Clip = strike(
  { aF: 2.9, eF: 0.6, w: 4.2, lean: -0.2, fy: 60, by: 46, fx: 40, bx: -30 },
  { aF: 1.0, eF: 0.1, w: 0.6, lean: 0.55, fy: 40, by: 70, fx: 60, bx: -56 },
  { aF: 0.4, eF: 0.2, w: -0.1, lean: 0.6, fy: 34, by: 66, fx: 56, bx: -56 },
);

// ---------------------------------------------------------------- enemy clips
type ET = "strike" | "dash" | "throw" | "slam" | "teleport" | "orbs";

function enemyClip(id: SprKey, type: ET): Clip {
  if (type === "throw")
    return strike(
      { aF: -2.2, eF: 1.4, w: -0.8, lean: -0.28, hx: -24, aB: 1.5, eB: 0.3, head: 0.15 },
      { aF: 1.7, eF: 0.05, w: 1.6, lean: 0.46, hx: 26, fx: 82, aB: -1.3, eB: 0.6 },
      { aF: 0.5, eF: 0.2, w: 0.4, lean: 0.5, hx: 26, fx: 82, aB: -1.4, eB: 0.6 },
    );
  if (type === "orbs")
    return strike(
      { aF: 2.7, eF: 0.4, w: 3.2, aB: -2.5, eB: -0.4, two: 0, lean: -0.22, hy: 152, fy: 22, by: 14, head: -0.2 },
      { aF: 1.55, eF: 0.05, w: 2.7, aB: 1.4, eB: 0.1, two: 0, lean: 0.24, hx: 16, fx: 62 },
      { aF: 1.4, eF: 0.15, w: 2.6, aB: 1.25, eB: 0.2, two: 0, lean: 0.24, hx: 16, fx: 62 },
    );
  if (type === "slam")
    return [
      [0.62, { aF: 3.15, eF: 0.5, w: 4.3, lean: -0.34, hy: 148, hx: -18, two: 1, head: -0.15, aB: 3.0, eB: 0.5 }],
      [1, { aF: 0.85, eF: 0.1, w: 0.42, lean: 0.7, hy: 88, hx: 40, fx: 100, bx: -62, two: 1, aB: 0.8 }, "snap"],
      [1.55, { aF: 0.8, eF: 0.1, w: 0.38, lean: 0.72, hy: 86, hx: 40, fx: 100, bx: -62, two: 1, aB: 0.8 }],
      [2, {}],
    ];
  if (type === "dash")
    return [
      [0.62, { aF: -1.0, eF: 0.6, w: -1.35, lean: 0.55, hy: 92, hx: -28, fx: 58, bx: -66, head: -0.35, aB: -0.3, eB: 1.6, w2: -1.2, two: 0 }],
      [1, { aF: 1.75, eF: 0.05, w: 1.75, lean: 0.62, hy: 106, hx: 44, fx: 106, bx: -74, head: -0.35, aB: -1.6, eB: 0.2, w2: -1.6, ftB: 0.6, two: 0 }, "snap"],
      [1.55, { aF: 2.4, eF: 0.3, w: 3.0, lean: 0.4, hy: 110, hx: 40, fx: 100, bx: -70, aB: -1.5, eB: 0.3, w2: -1.5, two: 0 }],
      [2, {}],
    ];
  // strike / teleport
  if (id === "rogue")
    return [
      [0.55, { aF: 2.7, eF: 1.0, w: 3.6, aB: -1.2, eB: 1.2, w2: -0.6, lean: 0.06, hx: -20 }],
      [1, { aF: 1.2, eF: 0.1, w: 0.9, lean: 0.5, hx: 34, fx: 90, aB: -1.5, eB: 1.0 }, "snap"],
      [1.2, { aF: 0.4, eF: 0.3, w: 0.1, lean: 0.4, hx: 34, fx: 90, aB: 0.2, eB: 1.6, w2: 1.2 }],
      [1.45, { aF: -0.6, eF: 0.8, w: -0.4, lean: 0.55, hx: 44, fx: 96, aB: 1.75, eB: 0.05, w2: 1.8 }, "snap"],
      [2, {}],
    ];
  if (id === "boss")
    return strike(
      { aF: -1.3, eF: 0.5, w: -2.0, aB: -0.8, eB: 0.9, lean: -0.15, hx: -22, hy: 144, two: 1 },
      { aF: 1.55, eF: 0.1, w: 1.45, lean: 0.4, hx: 34, hy: 114, fx: 88, two: 1 },
      { aF: 2.5, eF: 0.4, w: 3.7, lean: 0.1, hx: 30, fx: 80, two: 1 },
    );
  return strike(
    { aF: 2.9, eF: 0.8, w: 4.4, lean: -0.25, hx: -18, hy: 140, two: 1, head: -0.1 },
    { aF: 1.2, eF: 0.1, w: 0.95, lean: 0.46, hx: 34, hy: 110, fx: 92, two: 1 },
    { aF: 0.4, eF: 0.25, w: 0.1, lean: 0.52, hx: 36, hy: 106, fx: 92, two: 1 },
  );
}

// ---------------------------------------------------------------- animator
export interface AnimIn {
  id: SprKey;
  isP: boolean;
  st: string;
  t: number;
  dur: number;
  hitAt: number;
  combo: number;
  atk: ET | null;
  move: "weapon" | "kick" | "air" | "airkick";
  vx: number;
  vy: number;
  y: number;
  face: number;
  jumps: number;
  dx: number; // distance moved this frame, rig units, + = forward
  victory: boolean;
  frozen: boolean;
}

export class Animator {
  cur: Pose;
  private tgt: Pose;
  private base: Pose;
  private time = Math.random() * 10;
  private phase = 0;
  private land = 0;
  private wasAir = false;
  private flip = -1;
  private back = -1; // backflip timer
  private prevSt = "idle";
  private lastAtk: ET = "strike";
  private hurtVar = 0;
  private lastJumps = 0;
  /** total spin for flips (not smoothed) */
  spin = 0;
  /** true while a blade / foot should leave a motion trail */
  slashing = false;
  kicking = false;
  /** set for one frame when a foot touches the ground */
  stepped = false;

  constructor(id: SprKey) {
    this.base = STANCE[id];
    this.cur = { ...this.base };
    this.tgt = { ...this.base };
  }

  update(a: AnimIn, dt: number) {
    this.stepped = false;
    if (dt <= 0) return;
    this.time += dt;
    const T = this.time;
    const g = this.tgt;
    const B = this.base;
    Object.assign(g, B);
    let rate = 16;
    this.slashing = false;
    this.kicking = false;
    this.spin = 0;

    const entered = a.st !== this.prevSt;
    if (entered && a.st === "hurt") this.hurtVar = (this.hurtVar + 1) % 3;
    if (entered && a.st === "dash" && a.vx * a.face < 0) this.back = 0;
    this.prevSt = a.st;
    if (a.atk) this.lastAtk = a.atk;

    const air = a.y > 4 || a.vy > 1;
    if (this.wasAir && !air) this.land = 1;
    if (!air) this.flip = -1;
    if (a.jumps >= 2 && this.lastJumps < 2) this.flip = 0;
    this.lastJumps = a.jumps;
    this.wasAir = air;
    this.land = Math.max(0, this.land - dt * 5.5);

    const breathe = Math.sin(T * 2.6);

    // ----- base locomotion
    if (air) {
      rate = 18;
      if (a.vy > 200) Object.assign(g, { hy: 146, fx: 38, fy: 58, bx: -46, by: 16, ftB: 0.9, ftF: 0.4, lean: 0.12, aB: -0.9, eB: 0.8 });
      else if (a.vy > -250) Object.assign(g, { hy: 134, fx: 44, fy: 72, bx: -26, by: 58, ftB: 0.7, ftF: 0.3, lean: 0.18, aB: -1.2, eB: 0.6 });
      else Object.assign(g, { hy: 140, fx: 34, fy: 22, bx: -44, by: 40, ftF: 0.4, ftB: 0.6, lean: 0.08, aB: -2.0, eB: 0.4 });
      if (a.id !== "luna") g.two = 0;
    } else if (a.st === "run") {
      const forward = a.dx >= 0;
      const floaty = a.id === "boss";
      const run = forward && !floaty;
      const heavy = a.id === "knight";
      const S = run ? (heavy ? 100 : 128) : 78; // stride length per half cycle
      const old = this.phase;
      this.phase += a.dx / (S * 2);
      const ph = ((this.phase % 1) + 1) % 1;
      if (Math.floor(old * 2) !== Math.floor(this.phase * 2)) this.stepped = true;
      const foot = (p: number): [number, number, number] => {
        p = ((p % 1) + 1) % 1;
        if (p < 0.5) return [S / 2 - S * (p / 0.5), 0, p > 0.38 ? (p - 0.38) * 4 : 0];
        const r = (p - 0.5) / 0.5;
        const lift = Math.sin(r * Math.PI);
        return [-S / 2 + S * smooth(r), lift * (run ? (heavy ? 42 : 66) : 28), run ? lerp(1.1, -0.35, r) : lift * 0.3];
      };
      const [fx, fy, ftF] = foot(ph);
      const [bx, by, ftB] = foot(ph + 0.5);
      const bob = Math.abs(Math.sin(ph * PI2));
      const sw = Math.cos(ph * PI2); // +1 = front foot is ahead
      g.fx = fx + (run ? 8 : 6);
      g.fy = fy;
      g.ftF = ftF;
      g.bx = bx - (run ? 8 : 6);
      g.by = by;
      g.ftB = ftB;
      rate = 28;
      if (run) {
        g.hy = (heavy ? 126 : 126) + bob * (heavy ? 8 : 13);
        g.lean = (heavy ? 0.25 : a.id === "rogue" ? 0.55 : 0.34) + 0.03 * Math.cos(ph * PI2 * 2);
        g.head = -g.lean * 0.55;
        if (a.id === "rogue") Object.assign(g, { aF: -1.0 + sw * 0.15, eF: 0.4, aB: -1.3 - sw * 0.15, eB: 0.4, w: -1.3, w2: -1.6 });
        else if (a.id === "knight") Object.assign(g, { aF: -0.35 - sw * 0.2, eF: 0.7, w: -1.9, two: 0, aB: sw * 0.9, eB: 1.1 });
        else if (a.id === "luna") Object.assign(g, { aF: 0.35 - sw * 0.35, eF: 0.8, w: 2.1, aB: sw * 0.95, eB: 1.1 });
        else Object.assign(g, { aF: -0.45 - sw * 0.35, eF: 0.7, w: -1.15, two: 0, aB: sw * 1.0, eB: 1.25 });
      } else {
        g.hy = (floaty ? 150 : B.hy - 3) + bob * 6;
        g.lean = B.lean * 0.3 - 0.02 + (forward ? 0.12 : -0.04);
        g.aF = B.aF + 0.18 + sw * 0.08;
        g.eF = B.eF + 0.12;
        g.w = B.w + 0.15 + sw * 0.05;
        g.aB = B.aB - sw * 0.25;
      }
      if (floaty) {
        g.fy += 12;
        g.by += 12;
      }
    } else {
      // idle: breathing, weight shift, blade bob
      rate = 12;
      g.hy += breathe * 2.6;
      g.hx += Math.sin(T * 1.3) * 3;
      g.lean += breathe * 0.018;
      g.head += Math.sin(T * 1.3) * 0.02;
      g.aF += breathe * 0.05;
      g.eF += Math.sin(T * 2.6 - 0.8) * 0.07;
      g.w += Math.sin(T * 2.6 - 1.2) * 0.06;
      g.aB += breathe * 0.07;
      g.w2 += breathe * 0.08;
      if (a.id === "boss") {
        g.hy = 152 + Math.sin(T * 2) * 8;
        g.fy = 20 + Math.sin(T * 2) * 8;
        g.by = 14 + Math.sin(T * 2) * 8;
        g.ftF = g.ftB = 0.55;
      }
      if (a.victory) Object.assign(g, { hy: 142, lean: -0.06, head: -0.1, aF: 2.85 + breathe * 0.05, eF: 0.15, w: 3.05, two: 0, aB: -0.3, eB: 1.6, fx: 26, bx: -26 });
    }

    // ----- landing squash
    if (this.land > 0 && !air && (a.st === "idle" || a.st === "run")) {
      const l = smooth(this.land);
      g.hy -= 36 * l;
      g.lean += 0.22 * l;
      g.head -= 0.1 * l;
      g.aB -= 0.6 * l;
      rate = 30;
    }

    // ----- actions
    const phaseT = () => (a.t < a.hitAt ? a.t / Math.max(0.01, a.hitAt) : 1 + (a.t - a.hitAt) / Math.max(0.01, a.dur - a.hitAt));
    const play = (clip: Clip, u: number, foot = false) => {
      sample(B, clip, u, g);
      rate = 55;
      const on = u > 0.58 && u < 1.4;
      if (foot) this.kicking = on;
      else this.slashing = on;
    };

    switch (a.st) {
      case "atk": {
        const u = phaseT();
        if (a.move === "kick") play(KICKS[a.combo % 2], u, true);
        else if (a.move === "airkick") play(AIR_KICK, u, true);
        else if (a.move === "air") play(AIR_SLASH, u);
        else play((a.id === "luna" ? LUNA : SAKURA)[a.combo % 3], u);
        break;
      }
      case "block": {
        rate = 34;
        Object.assign(g, { hy: 118, lean: -0.08, hx: -12, head: 0.12, fx: 52, bx: -54 });
        if (a.id === "luna") Object.assign(g, { aF: 1.5, eF: 0.35, w: 3.1, aB: 1.1, eB: 1.0 });
        else Object.assign(g, { aF: 1.0, eF: 1.1, w: 3.25, two: 1 });
        break;
      }
      case "skill": {
        rate = 45;
        if (a.id === "sakura") {
          if (a.t < 0.17) {
            Object.assign(g, { aF: -1.1, eF: 0.4, w: -1.5, two: 0, aB: -1.4, eB: 0.5, lean: 0.75, head: -0.45, hy: 96, hx: 20, fx: 100, bx: -80, ftB: 0.8 });
            this.slashing = true;
          } else {
            const u = c01((a.t - 0.17) / 0.12);
            Object.assign(g, { aF: lerp(0.3, 2.6, u), eF: 0.1, w: lerp(-0.6, 3.9, u), two: 0, aB: -1.3, eB: 0.3, lean: 0.35, hy: 108, hx: 36, fx: 104, bx: -66 });
            this.slashing = a.t < 0.34;
          }
        } else {
          play(
            strike(
              { aF: -0.6, eF: 2.0, w: 1.7, two: 1, lean: -0.3, hx: -26, hy: 122, fx: 56, bx: -58 },
              { aF: 1.57, eF: 0, w: 1.57, two: 1, lean: 0.32, hx: 30, hy: 118, fx: 84, bx: -64 },
              { aF: 1.75, eF: 0.1, w: 1.9, two: 1, lean: 0.14, hx: 4, hy: 122, fx: 70, bx: -64 },
            ),
            phaseT(),
          );
        }
        break;
      }
      case "ult": {
        rate = 50;
        if (a.id === "sakura") {
          const raw = (a.t - 0.02) / 0.13;
          const i = Math.max(0, Math.floor(raw));
          if (a.t > 1.45) {
            Object.assign(g, { aF: -0.55, eF: 0.3, w: -0.7, two: 0, lean: 0.3, hy: 108, fx: 80, bx: -64, head: 0.15, aB: 0.3, eB: 1.8 });
          } else {
            const u = c01(raw - i);
            const clip = SAKURA[i >= 8 ? 2 : i % 3];
            sample(B, clip, u < 0.45 ? (u / 0.45) * 0.62 : 0.62 + ((u - 0.45) / 0.55) * 0.68, g);
            this.slashing = u > 0.4;
          }
        } else if (a.t < 1.9) {
          Object.assign(g, { hy: 178, fy: 62, by: 40, fx: 24, bx: -28, ftF: 0.9, ftB: 1.0, lean: -0.14, head: -0.28, aF: 2.8 + Math.sin(T * 9) * 0.12, eF: 0.2, w: 3.14 + Math.sin(T * 7) * 0.2, aB: -2.1 + Math.sin(T * 9) * 0.2, eB: -0.4 });
          rate = 14;
        } else play(LUNA[2], 0.62 + c01((a.t - 1.9) / 0.14) * 0.38);
        break;
      }
      case "dash": {
        rate = 30;
        if (this.back >= 0) {
          this.back += dt;
          this.spin = -PI2 * smooth(this.back / 0.32);
          Object.assign(g, { hy: 150, fx: 46, fy: 76, bx: -6, by: 62, lean: 0.25, aF: 1.3, eF: 1.3, aB: 0.9, eB: 1.5, two: 0 });
        } else {
          Object.assign(g, { hy: 104, lean: 0.72, head: -0.45, fx: 92, fy: 14, bx: -88, by: 24, ftB: 1.0, aF: -0.9, eF: 0.4, w: -1.45, two: 0, aB: -1.3, eB: 0.4, w2: -1.6 });
        }
        break;
      }
      case "wind": {
        const u = a.t / Math.max(0.01, a.dur);
        sample(B, enemyClip(a.id, this.lastAtk), Math.min(0.62, u * 0.85), g);
        const shake = Math.sin(a.t * 60) * 0.025 * c01(u * 1.5);
        g.w += shake;
        g.aF += shake;
        rate = 26;
        break;
      }
      case "act": {
        const t = this.lastAtk;
        let u: number;
        if (t === "dash") u = a.t < 0.28 ? 0.62 + c01(a.t / 0.09) * 0.38 : 1 + (a.t - 0.28) / 0.3;
        else u = phaseT();
        play(enemyClip(a.id, t), u);
        if (t === "dash") this.slashing = a.t < 0.3;
        break;
      }
      case "rec": {
        sample(B, enemyClip(a.id, this.lastAtk), 1.55 + c01(a.t / Math.max(0.01, a.dur)) * 0.45, g);
        rate = 10;
        break;
      }
      case "hurt": {
        rate = 34;
        const k = 1 - smooth(a.t / Math.max(0.05, a.dur));
        const v = this.hurtVar;
        const hit: P =
          v === 0
            ? { lean: -0.5, head: -0.55, aF: -0.3, eF: 0.4, aB: -1.6, eB: 0.5, hx: -30, hy: 126, fx: 56, bx: -52, w: 0.2 }
            : v === 1
              ? { lean: 0.75, head: 0.4, aF: 0.3, eF: 1.4, aB: 0.4, eB: 1.8, hx: -36, hy: 104, fx: 34, bx: -56, w: 0.5 }
              : { lean: -0.25, head: 0.45, aF: 1.9, eF: 0.8, aB: 0.9, eB: 0.6, hx: -34, hy: 112, fx: 44, bx: -62, w: 3.4 };
        for (const key of KEYS) if (hit[key] !== undefined) g[key] = lerp(B[key], hit[key]!, k);
        g.two = 0;
        if (air) {
          g.rot = -0.75;
          g.fy = 70;
          g.by = 30;
          rate = 16;
        }
        break;
      }
      case "dead": {
        const k = c01(a.t / 0.55);
        Object.assign(g, {
          rot: -1.52 * k * k,
          lean: -0.12, head: -0.3,
          hy: air ? 140 : lerp(B.hy, 26, k * k),
          hx: -20 * k,
                    ftF: -0.9 * k, ftB: -0.9 * k,
          aF: lerp(1.8, -0.15, k), eF: 0.3, aB: lerp(-1.8, 0.2, k), eB: 0.2, w: 0.1, w2: 0.2, two: 0,
        });
        // pre-rotation, the legs hang below the pelvis so they rest on the floor once she lies down
        g.fx = lerp(B.fx, -20 + 46, k);
        g.fy = lerp(0, -100, k * k);
        g.bx = lerp(B.bx, -20 + 8, k);
        g.by = lerp(0, -118, k * k);
        rate = 20;
        break;
      }
    }
    if (a.st !== "dash") this.back = -1;

    if (this.flip >= 0 && air && a.st !== "hurt" && a.st !== "dead") {
      this.flip += dt;
      if (this.flip < 0.46) {
        this.spin = PI2 * smooth(this.flip / 0.46);
        if (a.st !== "atk") Object.assign(g, { fx: 40, fy: 84, bx: 4, by: 72, lean: 0.4, aF: 1.0, eF: 1.4, aB: 0.6, eB: 1.6, two: 0 });
      }
    }

    const m = 1 - Math.exp(-rate * dt);
    for (const k of KEYS) this.cur[k] += (g[k] - this.cur[k]) * m;
  }
}
