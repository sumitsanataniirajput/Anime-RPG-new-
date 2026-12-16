import { resetPose, type Pose } from "./rig";

export interface AnimIn {
  id: "sakura" | "luna" | "rogue" | "knight" | "boss";
  isP: boolean;
  st: string;
  t: number;
  dur: number;
  hitAt: number;
  combo: number;
  atk: string | null;
  vx: number;
  vy: number;
  y: number;
  face: number;
  anim: number;
  jumps: number;
  flipT: number;
  phase2: boolean;
  victory: boolean;
  dw: number; // drawn width (for lying-down offset)
}

const c01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const out3 = (x: number) => 1 - Math.pow(1 - c01(x), 3);
const inOut = (x: number) => {
  const t = c01(x);
  return t * t * (3 - 2 * t);
};
const PI2 = Math.PI * 2;

/** Writes the target pose for the fighter's current state and returns spring {k: stiffness, z: damping ratio}. */
export function solvePose(a: AnimIn, p: Pose): { k: number; z: number } {
  resetPose(p);
  const mage = a.id === "luna";
  const heavy = a.id === "knight";
  const floaty = a.id === "boss";
  const s = a.anim;
  let k = 150;
  let z = 0.8;

  // ---------------------------------------------------------------- base locomotion (idle / run / air)
  const base = () => {
    const air = a.y > 3 || a.vy > 1;
    if (air) {
      k = 170;
      z = 0.7;
      p.wave = 6;
      if (a.vy > 220) {
        // rising: body stretches, legs trail
        p.sy = 1 + Math.min(a.vy / 9000, 0.07);
        p.sx = 0.96;
        p.crouch = -0.07;
        p.bend = 0.05;
        p.rot = 0.03;
        p.stride = -12;
      } else if (a.vy > -240) {
        // apex: tuck
        p.crouch = 0.11;
        p.bend = 0.03;
        p.rot = 0.01;
        p.stride = 6;
      } else {
        // falling
        p.crouch = 0.05;
        p.bend = 0.08;
        p.rot = 0.045;
        p.sy = 1.03;
        p.sx = 0.98;
        p.stride = -8;
      }
      if (a.jumps >= 2 && a.flipT >= 0 && a.flipT < 0.5) p.spin = PI2 * out3(a.flipT / 0.5);
      if (floaty) p.oy -= 10;
      return;
    }
    const moving = a.st === "run";
    if (moving) {
      const rate = heavy ? 10.5 : mage ? 13 : a.id === "rogue" ? 17 : 15;
      const ph = s * rate;
      const sn = Math.sin(ph);
      const back = a.vx * a.face < 0 ? -1 : 1; // retreating
      k = 260;
      z = 0.75;
      if (floaty) {
        p.bend = 0.07 * back;
        p.oy = -16 + Math.sin(s * 5) * 5;
        p.wave = 8;
        p.rot = 0.03 * back;
        p.sx = 1.02;
        return;
      }
      const amp = heavy ? 1.25 : 1;
      // Exaggerated but spring-smoothed stride: the whole painted pose now clearly
      // pitches into each step, lifts between plants, and stretches through the hips.
      p.bend = (back > 0 ? 0.14 : -0.06) + 0.025 * Math.sin(ph * 2);
      p.oy = -Math.abs(sn) * 15 * amp;
      p.crouch = 0.09 * (1 - Math.abs(sn)) * amp + (back > 0 ? 0.04 : 0);
      p.stride = sn * 27 * amp * back;
      p.rot = sn * 0.025 + (back > 0 ? 0.028 : -0.015);
      p.twist = 0.05 * sn;
      p.wave = 5.5;
      p.sx = 1 + 0.02 * Math.cos(ph);
      p.sy = 1 - 0.018 * (1 - Math.abs(sn));
      p.ox = heavy ? 0 : 0;
      return;
    }
    // idle – layered breathing, weight shift and cloth sway
    const b = Math.sin(s * 2.4);
    k = 90;
    z = 0.9;
    p.breathe = b * 0.014;
    p.sy = 1 + b * 0.007;
    p.bend = 0.012 + b * 0.007 + Math.sin(s * 0.9) * 0.006;
    p.ox = Math.sin(s * 1.15) * 2.4;
    p.rot = Math.sin(s * 1.15) * 0.006;
    p.crouch = 0.012 - b * 0.008;
    p.wave = 2.4;
    p.twist = Math.sin(s * 1.6) * 0.008;
    if (floaty) {
      p.oy = -15 + Math.sin(s * 2.0) * 9;
      p.wave = 7;
      p.bend = 0.02 + Math.sin(s * 1.4) * 0.01;
    }
    if (a.victory) {
      p.crouch = -0.03;
      p.bend = -0.05;
      p.rot = -0.025;
      p.wave = 5;
      p.oy = -Math.max(0, Math.sin(s * 3.2)) * 3;
    }
    if (!a.isP) {
      p.crouch += 0.02;
      p.bend += 0.02;
    }
  };

  switch (a.st) {
    // ---------------------------------------------------------------- hero basic attack combos
    case "atk": {
      const w = Math.max(0.01, a.hitAt);
      const u = out3(a.t / w);
      const kk = c01((a.t - a.hitAt) / Math.max(0.01, a.dur - a.hitAt));
      const e = 1 - kk;
      k = 760;
      z = 0.62;
      p.wave = 4;
      if (mage) {
        // cast: draw the staff back, thrust it forward, recoil
        const idx = Math.max(0, a.combo);
        if (a.t < w) {
          p.bend = -0.09 * u;
          p.rot = -0.045 * u;
          p.crouch = 0.04 * u + (idx === 2 ? 0.08 * u : 0);
          p.ox = -8 * u;
          p.oy = -(idx === 2 ? 14 : 4) * u;
          p.twist = -0.05 * u;
        } else {
          p.bend = (-0.13 + 0.05 * kk) * e;
          p.rot = -0.07 * e;
          p.ox = -20 * e * (idx === 2 ? 1.5 : 1);
          p.sx = 1 + 0.05 * e;
          p.oy = -(idx === 2 ? 14 : 4) * e;
          p.twist = 0.06 * e;
          p.crouch = -0.03 * e;
        }
        break;
      }
      // Sakura: three different sword strokes
      const idx = Math.max(0, a.combo);
      if (idx === 0) {
        // horizontal slash
        if (a.t < w) {
          p.bend = -0.11 * u;
          p.rot = -0.055 * u;
          p.crouch = 0.07 * u;
          p.ox = -16 * u;
          p.twist = -0.06 * u;
          p.stride = -8 * u;
        } else {
          p.bend = 0.42 * e * e + 0.025;
          p.rot = 0.22 * e;
          p.ox = 44 * e;
          p.crouch = 0.13 * e;
          p.sx = 1 + 0.1 * e;
          p.sy = 1 - 0.025 * e;
          p.twist = 0.09 * e;
          p.stride = 27 * e;
          p.wave = 7;
        }
      } else if (idx === 1) {
        // rising reverse slash
        if (a.t < w) {
          p.bend = 0.05 * u;
          p.rot = 0.05 * u;
          p.crouch = 0.15 * u;
          p.ox = -8 * u;
          p.twist = 0.05 * u;
        } else {
          p.bend = 0.2 * e - 0.03;
          p.rot = -0.07 * e;
          p.oy = -22 * Math.sin(kk * Math.PI);
          p.ox = 26 * e;
          p.crouch = -0.07 * e;
          p.sy = 1 + 0.05 * e;
          p.sx = 1 - 0.02 * e;
          p.stride = 10 * e;
        }
      } else {
        // finisher: big wind-up, flying forward spin-slash
        if (a.t < w) {
          p.crouch = 0.22 * u;
          p.bend = -0.24 * u;
          p.rot = -0.11 * u;
          p.ox = -26 * u;
          p.twist = -0.08 * u;
          p.sy = 1 - 0.03 * u;
        } else {
          p.oy = -40 * Math.sin(kk * Math.PI);
          p.bend = 0.42 * Math.pow(e, 1.2);
          p.rot = 0.22 * e;
          p.ox = 52 * e;
          p.sx = 1 + 0.1 * e;
          p.crouch = 0.05 * e;
          p.spin = PI2 * inOut(kk * 1.15);
          if (kk > 0.9) p.spin = PI2;
          p.stride = 24 * e;
          z = 0.7;
        }
        if (p.spin >= PI2 - 0.0001) p.spin = 0;
      }
      break;
    }
    case "skill": {
      k = 700;
      z = 0.62;
      p.wave = 6;
      if (mage) {
        const w = Math.max(0.01, a.hitAt);
        const u = out3(a.t / w);
        if (a.t < w) {
          p.crouch = 0.08 * u;
          p.bend = -0.14 * u;
          p.oy = -12 * u;
          p.rot = -0.07 * u;
          p.twist = -0.06 * u;
          p.wave = 9;
        } else {
          const e = 1 - c01((a.t - w) / Math.max(0.01, a.dur - w));
          p.ox = -34 * e;
          p.bend = -0.22 * e;
          p.rot = -0.1 * e;
          p.sx = 1 + 0.07 * e;
          p.oy = -12 * e;
          p.twist = 0.08 * e;
        }
      } else if (a.t < 0.17) {
        // phase-dash
        p.bend = 0.56;
        p.rot = 0.36;
        p.sx = 1.16;
        p.sy = 0.92;
        p.crouch = 0.14;
        p.stride = 28;
        z = 0.8;
      } else {
        const e = 1 - c01((a.t - 0.17) / 0.33);
        p.bend = 0.3 * e * e;
        p.rot = 0.16 * e;
        p.ox = 26 * e;
        p.crouch = 0.15 * e;
        p.twist = 0.08 * e;
        p.sx = 1 + 0.06 * e;
        p.oy = -10 * (1 - e) * e * 4;
      }
      break;
    }
    case "ult": {
      k = 500;
      z = 0.55;
      p.wave = 10;
      if (mage) {
        const rise = out3(a.t / 0.5);
        p.oy = -58 * rise + Math.sin(a.t * 5) * 7;
        p.crouch = -0.1 * rise;
        p.bend = -0.06 + Math.sin(a.t * 3) * 0.02;
        p.sy = 1 + 0.03 * rise;
        p.rot = -0.05;
        p.twist = 0.04 * Math.sin(a.t * 4);
        if (a.t > 1.9) {
          const e = c01((a.t - 1.9) / 0.5);
          p.ox = -30 * (1 - e);
          p.bend = -0.2 * (1 - e);
        }
      } else {
        const ph = (a.t - 0.15) / 0.13;
        const i = Math.floor(ph);
        const fr = ph - i;
        const sgn = i % 2 ? -1 : 1;
        if (ph < 0) {
          p.crouch = 0.15;
          p.bend = -0.14;
        } else {
          p.bend = 0.28 * (1 - fr) + 0.04;
          p.rot = 0.22 * (1 - fr) * sgn * 0.8 + 0.05;
          p.crouch = 0.08;
          p.sx = 1 + 0.12 * (1 - fr);
          p.twist = 0.1 * sgn * (1 - fr);
          p.stride = 18 * (1 - fr);
          p.spin = 0;
        }
        if (a.t > 1.5) {
          p.bend = -0.02;
          p.rot = -0.04;
          p.crouch = 0.04;
        }
      }
      break;
    }
    case "dash": {
      k = 650;
      z = 0.75;
      const e = 1 - c01((a.t - 0.2) / 0.12);
      p.bend = 0.46 * (a.t < 0.2 ? 1 : e * 0.7);
      p.rot = 0.29 * (a.t < 0.2 ? 1 : e * 0.5);
      p.sx = 1 + 0.14 * e;
      p.sy = 1 - 0.07 * e;
      p.crouch = 0.12;
      p.stride = 26 * e;
      p.wave = 10;
      break;
    }
    case "hurt": {
      const kk = 1 - c01(a.t / Math.max(0.05, a.dur));
      k = 520;
      z = 0.5;
      p.bend = -0.3 * (0.4 + 0.6 * kk);
      p.rot = -0.14 * (0.4 + 0.6 * kk);
      p.ox = -20 * kk;
      p.crouch = 0.07;
      p.sy = 0.97;
      p.twist = -0.07;
      p.wave = 7;
      if (floaty) p.oy = -10;
      break;
    }
    case "dead": {
      const kk = c01(a.t / 0.7);
      k = 120;
      z = 0.42; // bouncy: overshoots then settles
      p.rot = -1.52 * (a.isP ? 1 : 1);
      p.bend = -0.08;
      p.crouch = 0.05;
      p.oy = -a.dw * 0.2 * Math.min(1, kk * 1.5);
      p.wave = 3;
      break;
    }
    // ---------------------------------------------------------------- enemy telegraphs
    case "wind": {
      const u = out3(a.t / Math.max(0.05, a.dur));
      k = 380;
      z = 0.7;
      p.wave = 6;
      switch (a.atk) {
        case "dash":
          p.crouch = 0.22 * u;
          p.bend = 0.2 * u;
          p.rot = 0.1 * u;
          p.ox = -22 * u;
          p.sx = 1 + 0.04 * u;
          p.stride = -14 * u;
          break;
        case "throw":
          p.bend = -0.07 * u;
          p.rot = -0.05 * u;
          p.ox = -12 * u;
          p.twist = -0.07 * u;
          p.crouch = 0.04 * u;
          break;
        case "slam":
          p.crouch = -0.06 * u;
          p.bend = -0.3 * u;
          p.rot = -0.11 * u;
          p.oy = -(floaty ? 34 : 22) * u;
          p.sy = 1 + 0.04 * u;
          break;
        case "orbs":
          p.oy = -38 * u;
          p.bend = -0.1 * u;
          p.crouch = -0.08 * u;
          p.wave = 12;
          p.twist = 0.05 * u;
          break;
        case "teleport":
          p.crouch = 0.12 * u;
          p.sx = 1 - 0.28 * u;
          p.sy = 1 + 0.1 * u;
          break;
        default:
          p.bend = -0.17 * u;
          p.rot = -0.085 * u;
          p.crouch = 0.09 * u;
          p.ox = -18 * u;
          p.twist = -0.06 * u;
          p.stride = -8 * u;
      }
      break;
    }
    case "act": {
      const kk = c01(a.t / Math.max(0.05, a.dur));
      const e = 1 - kk;
      k = 720;
      z = 0.62;
      p.wave = 7;
      switch (a.atk) {
        case "dash":
          p.bend = 0.5;
          p.rot = 0.3;
          p.sx = 1.16;
          p.sy = 0.91;
          p.crouch = 0.14;
          p.stride = 28 * (kk < 0.6 ? 1 : 0.3);
          break;
        case "throw":
          p.bend = -0.1 * e;
          p.ox = -14 * e;
          p.twist = 0.07 * e;
          p.rot = 0.04 * e;
          p.sx = 1 + 0.05 * e;
          break;
        case "slam": {
          const w = Math.max(0.01, a.hitAt);
          if (a.t < w) {
            const u = a.t / w;
            p.bend = -0.3 + 0.8 * u * u;
            p.crouch = -0.06 + 0.26 * u;
            p.oy = -(floaty ? 34 : 22) * (1 - u);
            p.rot = -0.1 + 0.3 * u;
          } else {
            const e2 = 1 - c01((a.t - w) / Math.max(0.01, a.dur - w));
            p.bend = 0.5 * e2;
            p.crouch = 0.2 * e2;
            p.rot = 0.2 * e2;
            p.ox = 24 * e2;
            p.sy = 1 - 0.06 * e2;
            p.sx = 1 + 0.08 * e2;
          }
          break;
        }
        case "orbs":
          p.oy = -38;
          p.bend = -0.15 * e;
          p.ox = -16 * e;
          p.sx = 1 + 0.05 * e;
          p.wave = 12;
          break;
        default:
          // strike / teleport slash
          p.bend = 0.33 * e * e + 0.02;
          p.rot = 0.17 * e;
          p.ox = 38 * e;
          p.crouch = 0.1 * e;
          p.sx = 1 + 0.07 * e;
          p.stride = 14 * e;
          p.twist = 0.06 * e;
      }
      break;
    }
    case "rec": {
      k = 110;
      z = 0.8;
      p.bend = -0.04;
      p.rot = -0.04;
      p.crouch = 0.05;
      p.wave = 4;
      if (floaty) p.oy = -12;
      break;
    }
    default:
      base();
  }
  return { k, z };
}
