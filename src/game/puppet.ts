/**
 * Articulated 2D fighter: solves the skeleton for a pose and paints it (cel-shaded limbs, costume,
 * weapons, simulated cloth) with the painted anime head / hair / wings cut from the original art.
 */
import { sprites, type SprKey } from "./assets";
import type { Pose } from "./animator";

export type V = { x: number; y: number };
const v = (x: number, y: number): V => ({ x, y });
const add = (a: V, b: V, s = 1) => v(a.x + b.x * s, a.y + b.y * s);
const mix = (a: V, b: V, t: number) => v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const down = (a: number) => v(Math.sin(a), Math.cos(a)); // limb direction
const up = (a: number) => v(Math.sin(a), -Math.cos(a)); // torso direction

const THIGH = 76, SHIN = 74, TORSO = 78, UPPER = 47, FORE = 44;

// ---------------------------------------------------------------- weapons
type WeaponKind = "katana" | "staff" | "dagger" | "greatsword" | "scythe";
/** tip = distance from grip to the striking end, inner = where the trail starts */
const WEAPONS: Record<WeaponKind, { tip: number; inner: number; grip: number }> = {
  katana: { tip: 128, inner: 46, grip: 17 },
  staff: { tip: 118, inner: 60, grip: 46 },
  dagger: { tip: 52, inner: 14, grip: 10 },
  greatsword: { tip: 160, inner: 52, grip: 22 },
  scythe: { tip: 124, inner: 62, grip: 52 },
};

// ---------------------------------------------------------------- costumes
type Tone = [string, string, string]; // shadow, base, light
interface Look {
  weapon: WeaponKind;
  off?: WeaponKind;
  skin: Tone;
  torso: Tone;
  trim: string;
  accent: Tone;
  upper: Tone;
  fore: Tone;
  hand: Tone;
  thigh: Tone;
  shin: Tone;
  boot: Tone;
  skirt: Tone;
  skirtLen: number;
  armor?: Tone;
  sleeve?: Tone;
  bulk: number;
  cloth?: { color: Tone; len: number; w0: number; w1: number; at: "back" | "neck" | "waist" };
  rim: string;
}

const SKIN: Tone = ["#d99a86", "#ffd5c2", "#fff0e4"];

const LOOKS: Record<SprKey, Look> = {
  sakura: {
    weapon: "katana", skin: SKIN, torso: ["#c9b7c4", "#f6eef2", "#ffffff"], trim: "#f2b83c", accent: ["#7d0f22", "#c81f36", "#ff5a66"],
    upper: ["#c9b7c4", "#f6eef2", "#ffffff"], fore: ["#6d0d1e", "#b81d32", "#f4545f"], hand: SKIN, thigh: ["#bcb4cc", "#f2eef8", "#ffffff"],
    shin: ["#bcb4cc", "#f2eef8", "#ffffff"], boot: ["#6d0d1e", "#c4223a", "#ff6a70"], skirt: ["#7d0f22", "#c81f36", "#f5505c"], skirtLen: 62,
    armor: ["#6d0d1e", "#b81d32", "#ff6a70"], sleeve: ["#c9b7c4", "#f6eef2", "#ffffff"], bulk: 1,
    cloth: { color: ["#8a1226", "#d4263e", "#ff6672"], len: 96, w0: 11, w1: 20, at: "waist" }, rim: "#ff8fb5",
  },
  luna: {
    weapon: "staff", skin: SKIN, torso: ["#10122e", "#242a5c", "#4a56a0"], trim: "#e8bd62", accent: ["#10122e", "#2b3270", "#5563b4"],
    upper: SKIN, fore: ["#0d0f28", "#1f244f", "#48539a"], hand: ["#0d0f28", "#242a58", "#48539a"], thigh: ["#0b0c22", "#1c2048", "#3b4588"],
    shin: ["#0b0c22", "#1a1d42", "#414c92"], boot: ["#0a0b1e", "#161938", "#4651a0"], skirt: ["#10122e", "#272e66", "#4d5aa8"], skirtLen: 64,
    bulk: 0.94, cloth: { color: ["#0c0e28", "#1f2556", "#3d4890"], len: 140, w0: 24, w1: 72, at: "back" }, rim: "#7fd0ff",
  },
  rogue: {
    weapon: "dagger", off: "dagger", skin: SKIN, torso: ["#0e0b14", "#221d2e", "#473c5c"], trim: "#8c4fc0", accent: ["#3c1a5c", "#6a2f98", "#9a58cc"],
    upper: ["#b98476", "#e9b9a6", "#ffe0d0"], fore: ["#0e0b14", "#231e30", "#514468"], hand: ["#0c0a12", "#1e1a28", "#40364f"], thigh: ["#0e0b14", "#27212f", "#484056"],
    shin: ["#0c0a12", "#1f1a29", "#463c58"], boot: ["#08070c", "#17131f", "#3d3350"], skirt: ["#2a1244", "#4f2276", "#7b41a8"], skirtLen: 30,
    armor: ["#111018", "#2b2838", "#6a6484"], bulk: 0.96, cloth: { color: ["#3c1a5c", "#6c319a", "#a062d0"], len: 138, w0: 15, w1: 24, at: "neck" }, rim: "#c28bff",
  },
  knight: {
    weapon: "greatsword", skin: SKIN, torso: ["#6b7488", "#b9c3d4", "#f4f8ff"], trim: "#3fd8cc", accent: ["#0d4a50", "#14767a", "#34b4ae"],
    upper: ["#0d3338", "#17555c", "#2a8088"], fore: ["#626b80", "#b4bed0", "#ffffff"], hand: ["#535a6c", "#99a3b6", "#e8eefa"], thigh: ["#626b80", "#aab5c8", "#eef4ff"],
    shin: ["#697287", "#bcc6d8", "#ffffff"], boot: ["#545c70", "#98a2b6", "#e6edf9"], skirt: ["#0d4a50", "#15777a", "#2fada8"], skirtLen: 70,
    armor: ["#656e83", "#bac4d6", "#ffffff"], bulk: 1.14, cloth: { color: ["#0a3c42", "#126a6e", "#2a9c98"], len: 150, w0: 26, w1: 70, at: "back" }, rim: "#7ffff0",
  },
  boss: {
    weapon: "scythe", skin: ["#c98a80", "#f8cfc2", "#ffece6"], torso: ["#100609", "#2a1015", "#5c2630"], trim: "#d02a3c", accent: ["#3c0610", "#8c1022", "#d8304a"],
    upper: ["#c98a80", "#f8cfc2", "#ffece6"], fore: ["#100609", "#2c141a", "#66303a"], hand: ["#0d0507", "#241016", "#522833"], thigh: ["#c08278", "#efc2b6", "#ffe6de"],
    shin: ["#0d0507", "#261116", "#5e2c36"], boot: ["#080304", "#190a0e", "#4a222b"], skirt: ["#1c0508", "#4a0d17", "#8c1c2e"], skirtLen: 118,
    armor: ["#140a0e", "#382028", "#7c5560"], bulk: 1.05, cloth: { color: ["#24040a", "#5e0a18", "#a01a30"], len: 132, w0: 16, w1: 50, at: "waist" }, rim: "#ff5068",
  },
};

/** darker palette for the far-side arm and leg (cheaper than canvas filters) */
const darken = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (x: number) => Math.round(x * 0.64);
  return "#" + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
};
const FAR = Object.fromEntries(
  Object.entries(LOOKS).map(([id, look]) => {
    const out = { ...look } as unknown as Record<string, unknown>;
    for (const [k, val] of Object.entries(look)) {
      if (Array.isArray(val)) out[k] = val.map(darken);
      else if (k === "trim") out[k] = darken(val as string);
    }
    return [id, out as unknown as Look];
  }),
) as Record<SprKey, Look>;

// ---------------------------------------------------------------- painted parts cut from the art
/**
 * Polygons & pivots were traced on a 1200px-wide preview of each sprite,
 * so source pixels = traced value * spriteWidth / 1200. `k` = source px -> rig units.
 */
const zoom = (id: SprKey) => 1200 / sprites[id].w;
interface Cut { poly: number[]; pivot: [number, number] }
interface HeadDef { k: number; native: 1 | -1; head: Cut; tail?: Cut; wingF?: Cut; wingB?: Cut }

const HEADS: Record<SprKey, HeadDef> = {
  sakura: {
    k: 0.66, native: 1,
    head: { pivot: [610, 248], poly: [545,42, 600,33, 660,18, 705,18, 735,40, 722,70, 750,120, 778,132, 747,150, 736,185, 718,196, 716,240, 706,285, 694,240, 668,264, 636,262, 618,244, 604,262, 588,222, 566,214, 548,180, 535,135, 520,100, 522,62] },
    tail: { pivot: [556, 80], poly: [562,48, 520,6, 476,62, 300,28, 255,58, 380,122, 200,148, 0,270, 0,322, 40,300, 70,442, 190,472, 132,385, 250,350, 252,442, 332,442, 345,385, 420,330, 462,290, 440,258, 520,232, 585,214, 548,150, 530,95] },
  },
  luna: {
    k: 0.67, native: 1,
    head: { pivot: [598, 258], poly: [470,108, 500,70, 545,48, 600,44, 655,70, 692,118, 697,170, 672,196, 676,250, 692,312, 678,322, 655,272, 636,262, 622,280, 604,300, 590,262, 560,232, 538,222, 518,185, 480,150] },
    tail: { pivot: [505, 128], poly: [500,88, 420,92, 286,122, 300,212, 372,192, 420,182, 340,240, 280,232, 190,282, 80,405, 88,442, 138,420, 140,520, 200,548, 292,502, 332,452, 362,390, 432,330, 448,276, 500,240, 565,235, 540,190, 492,150] },
  },
  rogue: {
    k: 0.52, native: -1,
    head: { pivot: [425, 335], poly: [236,100, 302,78, 318,28, 372,2, 368,42, 480,48, 562,90, 628,140, 588,152, 612,232, 560,216, 548,272, 505,300, 472,312, 462,352, 430,378, 392,350, 362,358, 348,326, 326,310, 322,385, 292,352, 268,286, 250,312, 258,240, 232,198, 252,142] },
  },
  knight: {
    k: 0.7, native: -1,
    head: { pivot: [628, 262], poly: [505,152, 548,108, 600,76, 640,64, 646,38, 690,52, 718,76, 712,178, 700,216, 680,218, 668,244, 660,268, 632,272, 620,252, 596,274, 584,288, 560,292, 544,250, 516,196, 528,170] },
    tail: { pivot: [695, 58], poly: [648,42, 668,4, 722,8, 802,48, 872,112, 922,90, 1042,82, 1052,120, 1002,112, 1070,150, 1134,205, 1100,215, 1108,312, 1062,240, 952,242, 862,212, 790,190, 730,168, 704,180, 712,90] },
  },
  boss: {
    k: 0.68, native: -1,
    head: { pivot: [492, 468], poly: [368,352, 372,264, 396,298, 408,272, 442,298, 470,218, 498,258, 536,286, 522,338, 560,336, 578,380, 566,450, 548,468, 512,464, 498,446, 484,488, 456,482, 432,462, 410,466, 394,420, 378,388] },
    tail: { pivot: [520, 365], poly: [500,296, 620,312, 700,336, 862,328, 848,380, 932,420, 900,470, 972,458, 902,520, 924,602, 862,562, 922,692, 820,602, 782,558, 722,582, 700,500, 690,450, 600,430, 552,450, 560,380, 530,340] },
    wingF: { pivot: [775, 315], poly: [720,338, 762,326, 800,232, 734,216, 800,166, 930,62, 1142,18, 1198,40, 1062,80, 1040,190, 1142,262, 1000,254, 940,290, 1022,436, 958,378, 880,368, 882,440, 850,344, 790,345] },
    wingB: { pivot: [660, 330], poly: [712,2, 622,80, 550,222, 526,252, 590,240, 622,335, 682,338, 700,292, 724,300, 692,232, 690,170, 726,160, 688,138, 662,62] },
  },
};

interface Piece { c: HTMLCanvasElement; ox: number; oy: number }
const pieceCache = new Map<string, Piece>();

/** Cuts a polygon out of the painted art. Offsets are relative to the given origin (source px). */
function piece(id: SprKey, name: string, cut: Cut): Piece {
  const key = id + name;
  let p = pieceCache.get(key);
  if (p) return p;
  const pts: [number, number][] = [];
  const z = zoom(id);
  for (let i = 0; i < cut.poly.length; i += 2) pts.push([cut.poly[i] / z, cut.poly[i + 1] / z]);
  const minX = Math.floor(Math.min(...pts.map((q) => q[0])));
  const minY = Math.floor(Math.min(...pts.map((q) => q[1])));
  const c = document.createElement("canvas");
  c.width = Math.ceil(Math.max(...pts.map((q) => q[0]))) - minX;
  c.height = Math.ceil(Math.max(...pts.map((q) => q[1]))) - minY;
  const x = c.getContext("2d")!;
  x.beginPath();
  pts.forEach(([px, py], i) => (i ? x.lineTo(px - minX, py - minY) : x.moveTo(px - minX, py - minY)));
  x.closePath();
  x.clip();
  x.drawImage(sprites[id].img, -minX, -minY);
  p = { c, ox: minX, oy: minY };
  pieceCache.set(key, p);
  return p;
}

// ---------------------------------------------------------------- skeleton
export interface Skel {
  hip: V; chest: V; neck: V;
  shF: V; elF: V; haF: V; shB: V; elB: V; haB: V;
  hipF: V; knF: V; anF: V; hipB: V; knB: V; anB: V;
  lean: number; headA: number;
  wA: number; w2A: number;
  pose: Pose;
}

function ik(root: V, target: V, l1: number, l2: number, bend: 1 | -1): [V, V] {
  const dx = target.x - root.x, dy = target.y - root.y;
  const raw = Math.hypot(dx, dy) || 0.001;
  const d = Math.max(Math.abs(l1 - l2) + 1, Math.min(l1 + l2 - 0.5, raw));
  const base = Math.atan2(dx, dy); // 0 = down, + = forward
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const mid = add(root, down(base + a * bend), l1);
  const end = add(root, down(base), d);
  return [mid, end];
}

export function solve(p: Pose): Skel {
  const hip = v(p.hx, -p.hy);
  const chest = add(hip, up(p.lean), TORSO * 0.62);
  const top = add(hip, up(p.lean), TORSO);
  const across = v(Math.cos(p.lean), Math.sin(p.lean));
  const shF = add(add(top, across, 7), up(p.lean), -6);
  const shB = add(add(top, across, -11), up(p.lean), -4);
  const neck = add(top, up(p.lean * 0.7), 7);
  const elF = add(shF, down(p.aF), UPPER);
  const haF = add(elF, down(p.aF + p.eF), FORE);
  let elB = add(shB, down(p.aB), UPPER);
  let haB = add(elB, down(p.aB + p.eB), FORE);
  if (p.two > 0.02) {
    const grip = add(haF, down(p.w), -19);
    const [e, h] = ik(shB, grip, UPPER, FORE, -1);
    elB = mix(elB, e, p.two);
    haB = mix(haB, h, p.two);
  }
  const hipF = add(hip, across, 8);
  const hipB = add(hip, across, -9);
  const [knF, anF] = ik(hipF, v(p.fx, -p.fy - 10), THIGH, SHIN, 1);
  const [knB, anB] = ik(hipB, v(p.bx, -p.by - 10), THIGH, SHIN, 1);
  return { hip, chest, neck, shF, elF, haF, shB, elB, haB, hipF, knF, anF, hipB, knB, anB, lean: p.lean, headA: p.lean * 0.45 + p.head, wA: p.w, w2A: p.w2, pose: p };
}

// ---------------------------------------------------------------- painting helpers
type Ctx = CanvasRenderingContext2D;
const OUT = "rgba(22,8,28,.92)";

/** tapered capsule with a three-tone cel shade */
function limb(c: Ctx, a: V, b: V, r0: number, r1: number, t: Tone, bulge = 0) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = -Math.sin(ang), ny = Math.cos(ang);
  const m = mix(a, b, 0.38);
  const rm = (r0 + r1) / 2 + bulge;
  c.beginPath();
  c.arc(a.x, a.y, r0, ang + Math.PI / 2, ang - Math.PI / 2);
  c.quadraticCurveTo(m.x - nx * rm, m.y - ny * rm, b.x - nx * r1, b.y - ny * r1);
  c.arc(b.x, b.y, r1, ang - Math.PI / 2, ang + Math.PI / 2);
  c.quadraticCurveTo(m.x + nx * rm, m.y + ny * rm, a.x + nx * r0, a.y + ny * r0);
  c.closePath();
  const s = nx > 0 || (nx === 0 && ny > 0) ? 1 : -1; // light from the front / above
  const g = c.createLinearGradient(m.x - nx * rm * s, m.y - ny * rm * s, m.x + nx * rm * s, m.y + ny * rm * s);
  g.addColorStop(0, t[0]);
  g.addColorStop(0.36, t[0]);
  g.addColorStop(0.42, t[1]);
  g.addColorStop(0.8, t[1]);
  g.addColorStop(1, t[2]);
  c.fillStyle = g;
  c.lineWidth = 2.6;
  c.strokeStyle = OUT;
  c.stroke();
  c.fill();
}

function poly(c: Ctx, pts: V[], fill: string | CanvasGradient, stroke = OUT, lw = 2.2) {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (lw) {
    c.lineWidth = lw;
    c.strokeStyle = stroke;
    c.stroke();
  }
}

function dot(c: Ctx, p: V, r: number, fill: string, stroke = OUT) {
  c.beginPath();
  c.arc(p.x, p.y, r, 0, 6.29);
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = 1.6;
  c.strokeStyle = stroke;
  c.stroke();
}

function line(c: Ctx, a: V, b: V, col: string, w: number) {
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = "round";
  c.stroke();
}

function grad(c: Ctx, a: V, b: V, t: Tone) {
  const g = c.createLinearGradient(a.x, a.y, b.x, b.y);
  g.addColorStop(0, t[0]);
  g.addColorStop(0.5, t[1]);
  g.addColorStop(1, t[2]);
  return g;
}

function leg(c: Ctx, L: Look, id: SprKey, hip: V, kn: V, an: V, pitch: number) {
  const b = L.bulk;
  limb(c, hip, kn, 15 * b, 9.5 * b, L.thigh, 2);
  if (id === "sakura" || id === "boss") {
    // bare upper thigh above the stocking / boot
    limb(c, hip, mix(hip, kn, 0.34), 15 * b, 12.5, L.skin, 1);
    line(c, add(mix(hip, kn, 0.36), v(-11, 0)), add(mix(hip, kn, 0.36), v(11, 0)), L.accent[1], 3.5);
  }
  limb(c, kn, an, 10.5 * b, 6 * b, L.shin, 3);
  // boot
  const cuff = mix(kn, an, id === "sakura" ? 0.8 : 0.3);
  limb(c, cuff, an, (id === "sakura" ? 7.5 : 10.5) * b, 7 * b, id === "sakura" ? L.shin : L.boot, 1);
  if (id !== "sakura") line(c, add(cuff, v(-9 * b, 1)), add(cuff, v(9 * b, -1)), L.trim, 3);
  if (id === "knight") {
    dot(c, kn, 10, L.armor![1]);
    dot(c, kn, 3.5, L.trim);
  }
  const f = v(Math.cos(pitch), Math.sin(pitch));
  const n = v(-f.y, f.x);
  const at = (x: number, y: number) => add(add(an, f, x), n, y);
  poly(c, [at(-8 * b, -3), at(5, -4), at(21 * b, 4), at(22 * b, 10), at(-6, 10), at(-9 * b, 4)], grad(c, at(0, 10), at(0, -5), L.boot));
  if (id === "sakura") {
    line(c, at(-7, 10), at(22, 10), "#c4223a", 4);
    line(c, at(3, -3), at(12, 6), "#c4223a", 3);
  } else line(c, at(-6, 9), at(20, 9), L.trim, 1.8);
}

function arm(c: Ctx, L: Look, id: SprKey, sh: V, el: V, ha: V, front: boolean) {
  const b = L.bulk;
  limb(c, sh, el, 9.5 * b, 7 * b, L.upper, 1);
  if (id === "luna") limb(c, mix(sh, el, 0.55), el, 8.5, 7.2, L.fore);
  if (id === "rogue") {
    for (let i = 1; i < 5; i++) {
      const m = mix(sh, el, 0.35 + i * 0.13);
      line(c, add(m, v(-6, -5)), add(m, v(6, 5)), "rgba(30,15,40,.55)", 1.2);
      line(c, add(m, v(6, -5)), add(m, v(-6, 5)), "rgba(30,15,40,.55)", 1.2);
    }
  }
  limb(c, el, ha, 7.5 * b, 5.2 * b, L.fore, 2);
  line(c, add(mix(el, ha, 0.78), v(-5, -2)), add(mix(el, ha, 0.78), v(5, 2)), L.trim, 3);
  if (L.sleeve) {
    // wide miko sleeve hanging from the upper arm
    const m = mix(sh, el, 0.92);
    const drop = v(m.x - 20, Math.max(m.y, sh.y) + 34);
    c.beginPath();
    c.moveTo(sh.x - 4, sh.y - 7);
    c.quadraticCurveTo((sh.x + m.x) / 2 + 9, (sh.y + m.y) / 2 - 9, m.x + 8, m.y - 3);
    c.quadraticCurveTo(m.x + 4, m.y + 18, drop.x, drop.y);
    c.quadraticCurveTo(drop.x - 2, (sh.y + drop.y) / 2, sh.x - 10, sh.y + 6);
    c.closePath();
    c.fillStyle = grad(c, drop, sh, L.sleeve);
    c.fill();
    c.strokeStyle = OUT;
    c.lineWidth = 2;
    c.stroke();
    line(c, add(drop, v(3, -5)), add(m, v(1, 7)), L.accent[1], 3);
  }
  if (front && L.armor) {
    const d = v(el.x - sh.x, el.y - sh.y);
    const a = Math.atan2(d.y, d.x);
    c.save();
    c.translate(sh.x, sh.y);
    c.rotate(a - Math.PI / 2);
    const big = id === "knight" ? 1.25 : 1;
    for (let i = 2; i >= 0; i--) {
      poly(c, [v(-14 * big, i * 9 - 8), v(0, i * 9 - 14 * big), v(14 * big, i * 9 - 8), v(12 * big, i * 9 + 8), v(-12 * big, i * 9 + 8)], grad(c, v(-14, 0), v(14, 0), L.armor));
      line(c, v(-11 * big, i * 9 + 6), v(11 * big, i * 9 + 6), id === "knight" ? L.trim : id === "sakura" ? "#f2b83c" : L.accent[1], 2);
    }
    if (id === "knight" || id === "boss") poly(c, [v(-10, -10), v(-22, -26), v(-2, -18)], L.armor[1]);
    c.restore();
  }
}

function hand(c: Ctx, L: Look, el: V, ha: V) {
  const d = v((ha.x - el.x) / FORE, (ha.y - el.y) / FORE);
  limb(c, ha, add(ha, d, 6), 5.8 * L.bulk, 4.8, L.hand, 1);
}

function weapon(c: Ctx, kind: WeaponKind, h: V, a: number, T: number) {
  const d = down(a);
  const n = v(d.y, -d.x);
  const at = (l: number, s = 0) => v(h.x + d.x * l + n.x * s, h.y + d.y * l + n.y * s);
  const steel = (s: number) => grad(c, at(40, -s), at(40, s), ["#7d879c", "#e9f0fb", "#ffffff"]);
  if (kind === "katana") {
    line(c, at(-30), at(10), OUT, 10);
    line(c, at(-29), at(9), "#2a1a26", 6.5);
    for (let i = -24; i < 8; i += 8) line(c, at(i, -3), at(i + 4, 3), "#d8a84a", 1.6);
    poly(c, [at(12, -4), at(60, -6), at(104, -3), at(132, 6), at(110, 6), at(62, 3), at(12, 4)], steel(6));
    line(c, at(16, 0), at(104, 1), "rgba(255,150,190,.9)", 1.4);
    poly(c, [at(8, -11), at(14, -11), at(14, 11), at(8, 11)], "#d8a84a");
  } else if (kind === "greatsword") {
    line(c, at(-42), at(14), OUT, 12);
    line(c, at(-41), at(13), "#3a2f3c", 8);
    dot(c, at(-44), 7, "#3fd8cc");
    poly(c, [at(22, -13), at(132, -12), at(164, 0), at(132, 12), at(22, 13)], steel(13), OUT, 2.6);
    poly(c, [at(28, -4), at(120, -3), at(132, 0), at(120, 3), at(28, 4)], "#15797c", "#7ffff0", 1.4);
    poly(c, [at(12, -30), at(26, -15), at(26, 15), at(12, 30), at(16, 8), at(16, -8)], grad(c, at(12, -30), at(12, 30), ["#626b80", "#c8d2e4", "#ffffff"]));
    dot(c, at(19), 5.5, "#3fd8cc");
  } else if (kind === "dagger") {
    line(c, at(-12), at(8), OUT, 8);
    line(c, at(-11), at(7), "#3b2150", 5);
    poly(c, [at(10, -5), at(38, -6), at(54, 2), at(36, 5), at(10, 4)], steel(6));
    poly(c, [at(7, -8), at(11, -8), at(11, 8), at(7, 8)], "#8b90a2");
  } else if (kind === "staff") {
    line(c, at(-62), at(96), OUT, 9);
    line(c, at(-61), at(95), "#b8874a", 5.5);
    line(c, at(-58, -1), at(92, -1), "#ffe0a0", 1.4);
    poly(c, [at(-62, -5), at(-76, 0), at(-62, 5)], "#e8bd62");
    c.beginPath();
    for (const s of [-1, 1]) {
      const p0 = at(86), p1 = at(94, s * 26), p2 = at(122, s * 17);
      c.moveTo(p0.x, p0.y);
      c.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
    }
    c.strokeStyle = "#e8bd62";
    c.lineWidth = 4.5;
    c.stroke();
    const bob = Math.sin(T * 4) * 1.5;
    poly(c, [at(96), at(112 + bob, -12), at(140 + bob), at(112 + bob, 12)], grad(c, at(110, -12), at(110, 12), ["#2b8fd6", "#8fe4ff", "#ffffff"]), "#dff8ff", 1.6);
    poly(c, [at(108, 9), at(120 + bob, 20), at(128 + bob, 10)], "#bff0ff", "#fff", 1);
  } else {
    line(c, at(-78), at(112), OUT, 9);
    line(c, at(-77), at(111), "#3a2830", 5.5);
    for (let i = -60; i < 90; i += 16) line(c, at(i, -3), at(i + 7, 3), "#8c1c2e", 1.6);
    poly(c, [at(-78, -5), at(-98, 0), at(-78, 5)], "#8a6d78");
    c.beginPath();
    const s0 = at(116, 8), s1 = at(140, -34), s2 = at(72, -82), s3 = at(112, -34), s4 = at(96, -6);
    c.moveTo(s0.x, s0.y);
    c.quadraticCurveTo(s1.x, s1.y, s2.x, s2.y);
    c.quadraticCurveTo(s3.x, s3.y, s4.x, s4.y);
    c.closePath();
    c.fillStyle = grad(c, s2, s0, ["#ff5068", "#8c1022", "#2a080d"]);
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = "#ff8a98";
    c.stroke();
    dot(c, at(106, -2), 7, "#ff2c48");
  }
}

function torso(c: Ctx, L: Look, id: SprKey, s: Skel) {
  const u = up(s.lean);
  const f = v(-u.y, u.x); // forward normal
  const at = (h: number, x: number) => v(s.hip.x + u.x * h + f.x * x, s.hip.y + u.y * h + f.y * x);
  const b = L.bulk;
  // neck
  limb(c, at(68, 0), at(90, 2), 8, 7, L.skin);
  c.beginPath();
  const pts = [at(-6, -15 * b), at(26, -11 * b), at(58, -20 * b), at(76, -17 * b), at(80, 2), at(72, 14 * b), at(55, 24 * b), at(40, 17 * b), at(24, 10 * b), at(8, 15 * b), at(-6, 14 * b)];
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i <= pts.length; i++) {
    const p = pts[i % pts.length], q = pts[(i + 1) % pts.length];
    c.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
  }
  c.closePath();
  c.fillStyle = grad(c, at(30, -22), at(50, 24), L.torso);
  c.fill();
  c.lineWidth = 2.6;
  c.strokeStyle = OUT;
  c.stroke();
  const belt = (h: number, col: string, w: number) => line(c, at(h, -11 * b), at(h, 11 * b), col, w);
  if (id === "sakura") {
    line(c, at(80, -9), at(40, 12), L.accent[1], 4.5);
    line(c, at(80, 10), at(56, 4), L.accent[1], 4.5);
    belt(14, L.accent[0], 17);
    belt(16, L.accent[1], 11);
    belt(16, L.trim, 3);
    dot(c, at(16, 11), 4, L.trim);
    line(c, at(15, 11), at(-12, 18), L.trim, 2.4);
  } else if (id === "luna") {
    line(c, at(58, 0), at(8, 5), L.trim, 2.4);
    for (let h = 18; h < 48; h += 9) line(c, at(h, -1), at(h, 10), L.trim, 2);
    line(c, at(60, -18), at(56, 23), L.trim, 2.8);
    belt(6, L.trim, 3);
    dot(c, at(62, 14), 4, "#8fe4ff", "#e8bd62");
  } else if (id === "rogue") {
    line(c, at(80, -10), at(16, 10), L.accent[1], 7);
    line(c, at(76, 10), at(50, 2), L.accent[1], 5);
    belt(12, L.accent[1], 13);
    belt(12, L.accent[0], 3);
  } else if (id === "knight") {
    poly(c, [at(66, 2), at(50, 22), at(28, 9), at(48, 0)], grad(c, at(30, 0), at(60, 20), L.armor!), L.trim, 2);
    poly(c, [at(66, -16), at(50, -2), at(64, 8), at(74, -4)], L.accent[1], L.trim, 1.5);
    for (let h = 8; h <= 26; h += 9) line(c, at(h, -12), at(h - 2, 13), "#636c82", 2);
    dot(c, at(56, 9), 5, L.trim);
    belt(0, "#4b3a30", 7);
  } else {
    poly(c, [at(76, -8), at(50, 8), at(68, 18)], L.skin[1], L.trim, 2);
    for (let h = 10; h <= 34; h += 8) line(c, at(h, -8), at(h + 6, 8), L.accent[1], 2);
    dot(c, at(72, 6), 4.5, "#ff2c48");
    belt(6, L.accent[0], 9);
    belt(6, L.trim, 2);
  }
}

/** pleated skirt / tabard that follows both thighs */
function skirt(c: Ctx, L: Look, id: SprKey, s: Skel, back: boolean, T: number, drift: number) {
  const len = L.skirtLen;
  const w0 = 14 * L.bulk;
  const waist = add(s.hip, up(s.lean), 9);
  const ang = (kn: V) => Math.atan2(kn.x - s.hip.x, Math.max(8, kn.y - s.hip.y));
  const a1 = ang(s.knF), a2 = ang(s.knB);
  const hi = Math.max(a1, a2, 0.34) + (back ? 0.02 : 0.1);
  const lo = Math.min(a1, a2, -0.34) - (back ? 0.2 : 0.06) - drift;
  const n = 7;
  const hem: V[] = [];
  for (let i = 0; i <= n; i++) {
    const a = lo + ((hi - lo) * i) / n;
    const zig = i % 2 ? 1 : 0.9;
    const l = len * zig * (back ? 1.06 : 1) * (id === "boss" || id === "knight" ? (i % 2 ? 1 : 0.82) : 1);
    const flutter = Math.sin(T * 5 + i * 1.7) * 2;
    const q = add(s.hip, down(a), l);
    hem.push(v(q.x + flutter, Math.min(q.y, -4)));
  }
  const tone: Tone = back ? [L.skirt[0], L.skirt[0], L.skirt[1]] : L.skirt;
  if (!back && (id === "knight" || id === "boss" || id === "rogue")) {
    // split front: a centre tabard that lets the legs show
    const a = (a1 + a2) / 2 - drift * 0.5;
    const tip = add(s.hip, down(a), len * 1.05);
    const pts = [v(waist.x - 4, waist.y), v(waist.x + w0, waist.y + 2), v(tip.x + 12, tip.y - 8), v(tip.x, Math.min(-4, tip.y + 10)), v(tip.x - 11, tip.y - 8)];
    poly(c, pts, grad(c, pts[4], pts[1], L.skirt));
    line(c, v(waist.x + 4, waist.y + 8), v(tip.x, tip.y - 6), L.trim, 2.4);
    return;
  }
  const pts = [v(waist.x - w0, waist.y), v(waist.x + w0, waist.y + 1), ...hem.slice().reverse()];
  poly(c, pts, grad(c, hem[0], v(waist.x + w0, waist.y), tone));
  for (let i = 1; i < n; i++) line(c, mix(waist, hem[i], 0.2), mix(waist, hem[i], 0.95), "rgba(20,4,24,.4)", 1.8);
  c.beginPath();
  hem.forEach((p, i) => (i ? c.lineTo(p.x, p.y - 4) : c.moveTo(p.x, p.y - 4)));
  c.strokeStyle = id === "sakura" ? "#fff2f6" : L.trim;
  c.lineWidth = 2.4;
  c.stroke();
}

// ---------------------------------------------------------------- cloth simulation
interface Node { x: number; y: number; px: number; py: number }
const CLOTH_N = 7;

// ---------------------------------------------------------------- puppet
export const BUF_W = 760, BUF_H = 660, BUF_OX = 380, BUF_OY = 520;

export interface Place {
  x: number; // feet, screen px
  y: number; // feet, screen px (ground - height)
  face: 1 | -1;
  scale: number;
  spin: number;
}

export class Puppet {
  readonly id: SprKey;
  readonly look: Look;
  skel!: Skel;
  private place: Place = { x: 0, y: 0, face: 1, scale: 1, spin: 0 };
  private nodes: Node[] = [];
  private tailA = 0;
  private tailV = 0;
  private lastX = 0;
  private lastY = 0;
  private vx = 0;
  private vy = 0;
  private T = 0;
  readonly buf: HTMLCanvasElement;
  private rim: HTMLCanvasElement;
  private res = 0;
  /** painted region of the buffer in device px (everything outside is transparent) */
  private box = { x: 0, y: 0, w: 0, h: 0 };

  constructor(id: SprKey) {
    this.id = id;
    this.look = LOOKS[id];
    this.buf = document.createElement("canvas");
    this.rim = document.createElement("canvas");
  }

  /** rig point (local, facing right) -> screen coordinates, including lying-down rotation and flips */
  world(p: V): V {
    const { x, y, face, scale, spin } = this.place;
    const s = this.skel;
    let q = p;
    const rot = s.pose.rot + spin;
    if (rot) {
      // pivot around the pelvis
      const dx = q.x - s.hip.x, dy = q.y - s.hip.y;
      const co = Math.cos(rot), si = Math.sin(rot);
      q = v(s.hip.x + dx * co - dy * si, s.hip.y + dx * si + dy * co);
    }
    return v(x + face * q.x * scale, y + q.y * scale);
  }

  /** grip and tip of weapon `i` in screen space (or the kicking leg) */
  blade(i: 0 | 1): { a: V; b: V } | null {
    const s = this.skel;
    const kind = i === 0 ? this.look.weapon : this.look.off;
    if (!kind) return null;
    const W = WEAPONS[kind];
    const h = i === 0 ? s.haF : s.haB;
    const d = down(i === 0 ? s.wA : s.w2A);
    return { a: this.world(add(h, d, W.inner)), b: this.world(add(h, d, W.tip)) };
  }

  foot(): { a: V; b: V } {
    return { a: this.world(this.skel.knF), b: this.world(add(this.skel.anF, v(20, 4))) };
  }

  update(pose: Pose, place: Place, dt: number) {
    const jumped = Math.abs(place.x - this.lastX) > 140;
    if (dt > 0) {
      const nvx = jumped ? 0 : (place.x - this.lastX) / dt;
      const nvy = jumped ? 0 : (place.y - this.lastY) / dt;
      this.vx += (nvx - this.vx) * Math.min(1, dt * 14);
      this.vy += (nvy - this.vy) * Math.min(1, dt * 14);
      this.T += dt;
      this.lastX = place.x;
      this.lastY = place.y;
    }
    this.place = place;
    this.skel = solve(pose);
    if (dt <= 0) return;

    // hair sway: damped spring driven by velocity
    const tgt = Math.max(-0.5, Math.min(0.65, this.vx * place.face * 0.00075 + this.vy * 0.00065)) + Math.sin(this.T * 2.2) * 0.05 - pose.lean * 0.25;
    let left = Math.min(dt, 0.05);
    while (left > 0) {
      const h = Math.min(left, 1 / 120);
      left -= h;
      this.tailV += ((tgt - this.tailA) * 90 - this.tailV * 9) * h;
      this.tailA += this.tailV * h;
    }

    // cape / scarf / sash
    const cl = this.look.cloth;
    if (!cl) return;
    const s = this.skel;
    const anchor = this.world(cl.at === "back" ? add(s.neck, v(-12, 8)) : cl.at === "neck" ? add(s.neck, v(-6, 4)) : add(s.hip, v(-13, -14)));
    const seg = (cl.len * place.scale) / (CLOTH_N - 1);
    if (!this.nodes.length || jumped) {
      this.nodes = Array.from({ length: CLOTH_N }, (_, i) => {
        const x = anchor.x - place.face * i * seg * 0.5, y = anchor.y + i * seg * 0.85;
        return { x, y, px: x, py: y };
      });
    }
    const step = Math.min(dt, 1 / 30);
    const gravity = cl.at === "neck" ? 260 : 1100;
    const wind = -place.face * (cl.at === "neck" ? 900 : 340);
    for (let i = 1; i < CLOTH_N; i++) {
      const n = this.nodes[i];
      const ax = wind + Math.sin(this.T * 4.2 - i * 0.9) * 260;
      const ay = gravity + Math.cos(this.T * 5.1 - i * 1.1) * 220;
      const nx = n.x + (n.x - n.px) * 0.9 + ax * step * step;
      const ny = n.y + (n.y - n.py) * 0.9 + ay * step * step;
      n.px = n.x;
      n.py = n.y;
      n.x = nx;
      n.y = ny;
    }
    this.nodes[0].x = anchor.x;
    this.nodes[0].y = anchor.y;
    const floor = 628 + 4;
    for (let it = 0; it < 2; it++) {
      for (let i = 1; i < CLOTH_N; i++) {
        const a = this.nodes[i - 1], n = this.nodes[i];
        const dx = n.x - a.x, dy = n.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        n.x = a.x + (dx / d) * seg;
        n.y = Math.min(floor, a.y + (dy / d) * seg);
      }
    }
  }

  private drawCloth(c: Ctx) {
    const cl = this.look.cloth;
    if (!cl || !this.nodes.length) return;
    const { x, y, scale } = this.place;
    const L: V[] = [], R: V[] = [];
    for (let i = 0; i < CLOTH_N; i++) {
      const n = this.nodes[i];
      const a = this.nodes[Math.max(0, i - 1)], b = this.nodes[Math.min(CLOTH_N - 1, i + 1)];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const w = ((cl.w0 + (cl.w1 - cl.w0) * (i / (CLOTH_N - 1))) / 2) * scale;
      L.push(v(n.x - x - (dy / d) * w, n.y - y + (dx / d) * w));
      R.push(v(n.x - x + (dy / d) * w, n.y - y - (dx / d) * w));
    }
    const end = this.nodes[CLOTH_N - 1];
    const prev = this.nodes[CLOTH_N - 2];
    const notch = v(end.x + (prev.x - end.x) * 0.7 - x, end.y + (prev.y - end.y) * 0.7 - y);
    const curve = (list: V[], first: boolean) => {
      if (first) c.moveTo(list[0].x, list[0].y);
      else c.lineTo(list[0].x, list[0].y);
      for (let i = 1; i < list.length - 1; i++) c.quadraticCurveTo(list[i].x, list[i].y, (list[i].x + list[i + 1].x) / 2, (list[i].y + list[i + 1].y) / 2);
      c.lineTo(list[list.length - 1].x, list[list.length - 1].y);
    };
    c.beginPath();
    curve(L, true);
    c.lineTo(notch.x, notch.y);
    curve([...R].reverse(), false);
    c.closePath();
    c.fillStyle = grad(c, L[0], v(end.x - x, end.y - y), [cl.color[2], cl.color[1], cl.color[0]]);
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = OUT;
    c.stroke();
    c.beginPath();
    curve(L, true);
    c.strokeStyle = this.id === "luna" ? this.look.trim : cl.color[2];
    c.lineWidth = 2.4;
    c.stroke();
    c.beginPath();
    this.nodes.forEach((n, i) => (i ? c.lineTo(n.x - x, n.y - y) : c.moveTo(n.x - x, n.y - y)));
    c.strokeStyle = "rgba(10,2,16,.3)";
    c.lineWidth = 3;
    c.stroke();
  }

  private art(c: Ctx, name: "head" | "tail" | "wingF" | "wingB", anchor: V, angle: number, origin: [number, number]) {
    const def = HEADS[this.id];
    const cut = def[name];
    if (!cut) return;
    const p = piece(this.id, name, cut);
    const k = (def.k * zoom(this.id)) / 2;
    c.save();
    c.translate(anchor.x, anchor.y);
    c.rotate(angle);
    c.scale(def.native * k, k);
    c.drawImage(p.c, p.ox - origin[0], p.oy - origin[1]);
    c.restore();
  }

  private headParts(c: Ctx, which: "tail" | "head") {
    const def = HEADS[this.id];
    const s = this.skel;
    const neck = s.neck;
    const z = zoom(this.id);
    const k = (def.k * z) / 2;
    const hp: [number, number] = [def.head.pivot[0] / z, def.head.pivot[1] / z];
    if (which === "head") return this.art(c, "head", neck, s.headA, hp);
    if (!def.tail) return;
    const tp: [number, number] = [def.tail.pivot[0] / z, def.tail.pivot[1] / z];
    // where the hair-tail joins, expressed in rig space after the head rotation
    const lx = (tp[0] - hp[0]) * def.native * k, ly = (tp[1] - hp[1]) * k;
    const co = Math.cos(s.headA), si = Math.sin(s.headA);
    const at = v(neck.x + lx * co - ly * si, neck.y + lx * si + ly * co);
    this.art(c, "tail", at, s.headA + this.tailA + Math.sin(this.T * 6) * 0.025, tp);
  }

  private wing(c: Ctx, name: "wingF" | "wingB", flapDir: number) {
    const def = HEADS[this.id];
    const cut = def[name];
    if (!cut) return;
    const flap = Math.sin(this.T * 3.4) * 0.16 + Math.max(-0.3, Math.min(0.3, this.vy * 0.0006));
    const at = add(this.skel.chest, v(-14, -8));
    const z = zoom(this.id);
    this.art(c, name, at, flap * flapDir, [cut.pivot[0] / z, cut.pivot[1] / z]);
  }

  /** bounding region of everything that will be painted this frame, in device px */
  private bounds(res: number) {
    const { x, y, scale } = this.place;
    const s = this.skel;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const grow = (p: V, r: number) => {
      const lx = p.x - x, ly = p.y - y;
      x0 = Math.min(x0, lx - r);
      y0 = Math.min(y0, ly - r);
      x1 = Math.max(x1, lx + r);
      y1 = Math.max(y1, ly + r);
    };
    for (const p of [s.hipF, s.knF, s.anF, s.knB, s.anB, s.elF, s.haF, s.elB, s.haB]) grow(this.world(p), 48 * scale);
    grow(this.world(s.hip), (this.look.skirtLen + 30) * scale);
    grow(this.world(s.neck), (HEADS[this.id].wingF ? 260 : HEADS[this.id].tail ? 190 : 110) * scale);
    for (const i of [0, 1] as const) {
      const bl = this.blade(i);
      if (bl) grow(bl.b, 75 * scale);
    }
    // the far end of long weapons, behind the grip
    grow(this.world(add(s.haF, down(s.wA), -100)), 16 * scale);
    for (const n of this.nodes) grow(n, 40 * scale);
    const W = this.buf.width, H = this.buf.height;
    const bx = Math.max(0, Math.floor((x0 + BUF_OX) * res));
    const by = Math.max(0, Math.floor((y0 + BUF_OY) * res));
    return { x: bx, y: by, w: Math.max(1, Math.min(W, Math.ceil((x1 + BUF_OX) * res)) - bx), h: Math.max(1, Math.min(H, Math.ceil((y1 + BUF_OY) * res)) - by) };
  }

  /** draw the painted region so that the fighter's feet land on (x, y) */
  blit(c: Ctx, x: number, y: number) {
    const b = this.box;
    if (!this.res || !b.w) return;
    c.drawImage(this.buf, b.x, b.y, b.w, b.h, x - BUF_OX + b.x / this.res, y - BUF_OY + b.y / this.res, b.w / this.res, b.h / this.res);
  }

  /** paint the fighter into its private buffer (world oriented), `res` = device px per logical px */
  render(res: number) {
    const { face, scale, spin } = this.place;
    if (res !== this.res) {
      this.res = res;
      this.buf.width = this.rim.width = Math.ceil(BUF_W * res);
      this.buf.height = this.rim.height = Math.ceil(BUF_H * res);
    }
    const c = this.buf.getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    const old = this.box;
    c.clearRect(old.x - 8, old.y - 8, old.w + 16, old.h + 16);
    const box = (this.box = this.bounds(res));
    const pad = Math.ceil(4 * res);
    box.x = Math.max(0, box.x - pad);
    box.y = Math.max(0, box.y - pad);
    box.w = Math.min(this.buf.width - box.x, box.w + pad * 2);
    box.h = Math.min(this.buf.height - box.y, box.h + pad * 2);
    c.setTransform(res, 0, 0, res, BUF_OX * res, BUF_OY * res);
    c.lineJoin = "round";
    c.lineCap = "round";
    const s = this.skel;
    const L = this.look;
    const id = this.id;
    const rot = s.pose.rot + spin;
    const body = () => {
      c.save();
      c.scale(face * scale, scale);
      if (rot) {
        c.translate(s.hip.x, s.hip.y);
        c.rotate(rot);
        c.translate(-s.hip.x, -s.hip.y);
      }
    };
    const drift = Math.max(0, Math.min(0.6, (this.vx * face) / 800));
    const clothBehind = L.cloth && L.cloth.at !== "neck";

    body();
    this.wing(c, "wingB", 1);
    this.wing(c, "wingF", -1);
    c.restore();
    if (clothBehind) this.drawCloth(c);
    body();
    this.headParts(c, "tail");
    // far-side limbs, darker for depth
    const D = FAR[id];
    arm(c, D, id, s.shB, s.elB, s.haB, false);
    if (L.off) weapon(c, L.off, s.haB, s.w2A, this.T);
    hand(c, D, s.elB, s.haB);
    leg(c, D, id, s.hipB, s.knB, s.anB, s.pose.ftB);
    skirt(c, L, id, s, true, this.T, drift);
    leg(c, L, id, s.hipF, s.knF, s.anF, s.pose.ftF);
    torso(c, L, id, s);
    skirt(c, L, id, s, false, this.T, drift);
    c.restore();
    if (L.cloth?.at === "neck") this.drawCloth(c);
    body();
    this.headParts(c, "head");
    weapon(c, L.weapon, s.haF, s.wA, this.T);
    if (s.pose.two > 0.6) hand(c, L, s.elB, s.haB);
    arm(c, L, id, s.shF, s.elF, s.haF, true);
    hand(c, L, s.elF, s.haF);
    c.restore();

    // rim light: tinted copy of the silhouette, offset behind the character
    const r = this.rim.getContext("2d")!;
    r.globalCompositeOperation = "source-over";
    r.clearRect(old.x - 8, old.y - 8, old.w + 16, old.h + 16);
    r.clearRect(box.x, box.y, box.w, box.h);
    r.drawImage(this.buf, box.x, box.y, box.w, box.h, box.x, box.y, box.w, box.h);
    r.globalCompositeOperation = "source-atop";
    r.fillStyle = L.rim;
    r.fillRect(box.x, box.y, box.w, box.h);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "destination-over";
    c.drawImage(this.rim, box.x, box.y, box.w, box.h, box.x - face * 3.2 * res, box.y - 2 * res, box.w, box.h);
    c.globalCompositeOperation = "source-over";
  }

  /** flat colour wash over the painted buffer (hit flash, freeze, telegraph) */
  wash(color: string, alpha: number) {
    const c = this.buf.getContext("2d")!;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-atop";
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.fillRect(this.box.x - 6, this.box.y - 6, this.box.w + 12, this.box.h + 12);
    c.restore();
  }
}
