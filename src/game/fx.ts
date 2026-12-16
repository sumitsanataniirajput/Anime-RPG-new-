import type { BgKey } from "./assets";

const W = 1280;
const H = 720;
const FGW = 1720; // foreground canvas width (wider than the screen so it can parallax)
const FG_X = (W - FGW) / 2;
const M = 300; // inset of edge props from the foreground canvas edge

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

interface Theme {
  tint: string; // fog / shaft colour (rgb)
  gradeTop: string;
  gradeBot: string;
  shafts: number;
  shaftAlpha: number;
  fogAlpha: number;
}

const THEMES: Record<BgKey, Theme> = {
  shrine: { tint: "255,214,230", gradeTop: "rgba(255,190,140,.16)", gradeBot: "rgba(150,50,140,.20)", shafts: 4, shaftAlpha: 0.2, fogAlpha: 0.3 },
  city: { tint: "150,200,255", gradeTop: "rgba(60,120,255,.14)", gradeBot: "rgba(200,40,170,.18)", shafts: 0, shaftAlpha: 0, fogAlpha: 0.32 },
  castle: { tint: "255,150,110", gradeTop: "rgba(255,110,60,.12)", gradeBot: "rgba(150,10,50,.24)", shafts: 3, shaftAlpha: 0.16, fogAlpha: 0.34 },
};

function makeShaft(rgb: string) {
  const c = canvas(260, 760);
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 260, 0);
  g.addColorStop(0, `rgba(${rgb},0)`);
  g.addColorStop(0.5, `rgba(${rgb},1)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, 260, 760);
  x.globalCompositeOperation = "destination-in";
  const v = x.createLinearGradient(0, 0, 0, 760);
  v.addColorStop(0, "rgba(0,0,0,1)");
  v.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = v;
  x.fillRect(0, 0, 260, 760);
  return c;
}

function makeFog(rgb: string, seed: number) {
  const c = canvas(1024, 200);
  const x = c.getContext("2d")!;
  const r = rng(seed);
  for (let i = 0; i < 26; i++) {
    const cx = r() * 1024;
    const cy = 70 + r() * 90;
    const rad = 60 + r() * 110;
    for (const off of [-1024, 0, 1024]) {
      const g = x.createRadialGradient(cx + off, cy, 0, cx + off, cy, rad);
      g.addColorStop(0, `rgba(${rgb},.34)`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = g;
      x.fillRect(cx + off - rad, cy - rad, rad * 2, rad * 2);
    }
  }
  return c;
}

// -------------------------------------------------------------- foreground art
function branch(x: CanvasRenderingContext2D, r: () => number, sx: number, sy: number, ang: number, len: number, w: number, depth: number, blossoms: { x: number; y: number; s: number }[]) {
  const ex = sx + Math.cos(ang) * len;
  const ey = sy + Math.sin(ang) * len;
  x.strokeStyle = "#1f0a18";
  x.lineWidth = w;
  x.lineCap = "round";
  x.beginPath();
  x.moveTo(sx, sy);
  x.quadraticCurveTo((sx + ex) / 2 + (r() - 0.5) * len * 0.35, (sy + ey) / 2 + (r() - 0.5) * len * 0.35, ex, ey);
  x.stroke();
  if (depth <= 0 || w < 2) {
    for (let i = 0; i < 4; i++) blossoms.push({ x: ex + (r() - 0.5) * 50, y: ey + (r() - 0.5) * 44, s: 4 + r() * 6 });
    return;
  }
  const n = 2 + (r() < 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) branch(x, r, ex, ey, ang + (r() - 0.5) * 1.3, len * (0.62 + r() * 0.15), w * 0.62, depth - 1, blossoms);
  if (r() < 0.6) {
    const mx = (sx + ex) / 2;
    const my = (sy + ey) / 2;
    for (let i = 0; i < 2; i++) blossoms.push({ x: mx + (r() - 0.5) * 36, y: my + (r() - 0.5) * 36, s: 4 + r() * 5 });
  }
}

function makeForeground(key: BgKey): HTMLCanvasElement {
  const c = canvas(FGW, H);
  const x = c.getContext("2d")!;
  const r = rng(key === "shrine" ? 7 : key === "city" ? 21 : 33);
  if (key === "shrine") {
    const blossoms: { x: number; y: number; s: number }[] = [];
    branch(x, r, M - 70, 10, 0.75, 170, 20, 3, blossoms);
    branch(x, r, M - 70, 120, 0.35, 120, 10, 2, blossoms);
    branch(x, r, FGW - M + 70, 10, Math.PI - 0.75, 175, 20, 3, blossoms);
    branch(x, r, FGW - M + 70, 120, Math.PI - 0.35, 120, 10, 2, blossoms);
    for (const b of blossoms) {
      const big = b.s > 8;
      x.save();
      x.shadowColor = "rgba(255,150,190,.9)";
      x.shadowBlur = big ? 18 : 8;
      const g = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.s * 1.5);
      g.addColorStop(0, "#fff0f6");
      g.addColorStop(0.55, "#ffb3cf");
      g.addColorStop(1, "rgba(255,120,170,.0)");
      x.globalAlpha = big ? 0.6 : 0.85;
      x.fillStyle = g;
      x.beginPath();
      x.arc(b.x, b.y, b.s * 1.5, 0, 6.3);
      x.fill();
      x.restore();
    }
    // grass silhouettes along the bottom edge
    x.fillStyle = "#12050f";
    for (let i = 0; i < 160; i++) {
      const gx = r() * FGW;
      const gh = 14 + r() * 36;
      const lean = (r() - 0.5) * 18;
      x.beginPath();
      x.moveTo(gx - 4, H + 2);
      x.quadraticCurveTo(gx + lean * 0.3, H - gh * 0.5, gx + lean, H - gh);
      x.quadraticCurveTo(gx + 3 + lean * 0.3, H - gh * 0.5, gx + 5, H + 2);
      x.fill();
    }
  } else if (key === "city") {
    // lamp posts
    for (const px of [M, FGW - M]) {
      const dir = px < FGW / 2 ? 1 : -1;
      const g = x.createLinearGradient(px - 14, 0, px + 14, 0);
      g.addColorStop(0, "#07050f");
      g.addColorStop(0.5, "#1c1a33");
      g.addColorStop(1, "#07050f");
      x.fillStyle = g;
      x.fillRect(px - 13, 150, 26, H);
      x.fillRect(px - 19, H - 90, 38, 90);
      x.beginPath();
      x.moveTo(px - 8, 160);
      x.quadraticCurveTo(px + dir * 20, 90, px + dir * 120, 96);
      x.lineTo(px + dir * 120, 106);
      x.quadraticCurveTo(px + dir * 34, 108, px + 9, 190);
      x.fill();
      x.fillStyle = "#0a0816";
      x.fillRect(px + dir * 104 - 24, 100, 48, 14);
    }
    // cables
    x.strokeStyle = "rgba(5,3,14,.9)";
    x.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      x.moveTo(-20, 30 + i * 22);
      x.quadraticCurveTo(FGW / 2, 80 + i * 40 + r() * 20, FGW + 20, 20 + i * 24);
      x.stroke();
    }
    // neon signs, out of focus
    const signs: [number, number, number, number, string][] = [
      [M + 60, 36, 150, 46, "#ff4fa3"],
      [FGW - M - 230, 30, 170, 40, "#3fe0ff"],
    ];
    for (const [sx, sy, sw, sh, col] of signs) {
      x.save();
      x.shadowColor = col;
      x.shadowBlur = 36;
      x.fillStyle = col;
      x.globalAlpha = 0.55;
      x.fillRect(sx, sy, sw, sh);
      x.restore();
      x.fillStyle = "rgba(255,255,255,.8)";
      x.fillRect(sx + 6, sy + 6, sw - 12, 4);
    }
  } else {
    // castle pillars
    for (const px of [M - 40, FGW - M + 40]) {
      const w = 150;
      const left = px - w / 2;
      const g = x.createLinearGradient(left, 0, left + w, 0);
      g.addColorStop(0, "#0a0410");
      g.addColorStop(0.35, "#2a1a38");
      g.addColorStop(0.55, "#1a0f26");
      g.addColorStop(1, "#06020b");
      x.fillStyle = g;
      x.fillRect(left, 0, w, H);
      x.fillStyle = "rgba(255,150,110,.16)";
      x.fillRect(px < FGW / 2 ? left + w - 4 : left, 0, 4, H);
      x.fillStyle = "#0a0410";
      x.fillRect(left - 16, H - 80, w + 32, 80);
      x.fillRect(left - 12, 0, w + 24, 50);
      x.strokeStyle = "rgba(180,120,255,.14)";
      x.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        x.beginPath();
        x.moveTo(left + 20 + i * 28, 60);
        x.lineTo(left + 20 + i * 28, H - 90);
        x.stroke();
      }
    }
  }
  return c;
}

const TORCHES: Record<string, [number, number][]> = {
  castle: [
    [FG_X + M - 40 + 100, 250],
    [FG_X + FGW - M + 40 - 100, 250],
  ],
  city: [
    [FG_X + M + 104, 108],
    [FG_X + FGW - M - 104, 108],
  ],
};

export class SceneFx {
  private fg: HTMLCanvasElement;
  private shaft: HTMLCanvasElement;
  private fogA: HTMLCanvasElement;
  private fogB: HTMLCanvasElement;
  private th: Theme;
  private key: BgKey;
  private grade: CanvasGradient | null = null;

  constructor(key: BgKey) {
    this.key = key;
    this.th = THEMES[key];
    this.fg = makeForeground(key);
    this.shaft = makeShaft(this.th.tint);
    this.fogA = makeFog(this.th.tint, 5);
    this.fogB = makeFog(this.th.tint, 9);
  }

  /** drawn behind the fighters (inside the camera transform) */
  back(c: CanvasRenderingContext2D, t: number, co: number, ground: number, lighter: boolean) {
    const th = this.th;
    if (lighter && th.shafts) {
      c.save();
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < th.shafts; i++) {
        const base = 220 + i * 300 + Math.sin(t * 0.25 + i * 2) * 40;
        c.globalAlpha = th.shaftAlpha * (0.55 + 0.45 * Math.sin(t * 0.6 + i * 1.7));
        c.save();
        c.translate(base + co * 0.2, -30);
        c.transform(1, 0, -0.32, 1, 0, 0);
        c.drawImage(this.shaft, -130, 0, 260 + i * 30, 780);
        c.restore();
      }
      c.restore();
    }
    // low fog behind fighters
    c.globalAlpha = th.fogAlpha * 0.4;
    const off = (t * 14) % 1024;
    for (let x0 = -1024 - off + co * 0.4; x0 < W + 400; x0 += 1024) c.drawImage(this.fogA, x0 - 100, ground - 150, 1024, 200);
    c.globalAlpha = 1;
  }

  /** drawn in front of the fighters (inside the camera transform) */
  front(c: CanvasRenderingContext2D, t: number, co: number, ground: number, lighter: boolean) {
    // fog in front of the feet
    c.globalAlpha = this.th.fogAlpha * 0.3;
    const off = (t * 26) % 1024;
    for (let x0 = off - 2048 + co * 0.2; x0 < W + 400; x0 += 1024) c.drawImage(this.fogB, x0 - 100, ground - 70, 1024, 200);
    c.globalAlpha = 1;

    // parallax foreground silhouettes
    c.drawImage(this.fg, FG_X - co * 0.32, 0);

    // animated glows on torches / lamps
    const spots = TORCHES[this.key];
    if (spots && lighter) {
      c.save();
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < spots.length; i++) {
        const fl = 0.8 + Math.sin(t * 11 + i * 3) * 0.12 + Math.sin(t * 23 + i) * 0.08;
        const x0 = spots[i][0] - co * 0.32;
        const y0 = spots[i][1];
        if (this.key === "castle") {
          const g = c.createRadialGradient(x0, y0 - 16, 4, x0, y0 - 16, 260 * fl);
          g.addColorStop(0, "rgba(255,190,90,.75)");
          g.addColorStop(0.3, "rgba(255,110,40,.28)");
          g.addColorStop(1, "rgba(255,60,20,0)");
          c.fillStyle = g;
          c.fillRect(x0 - 280, y0 - 300, 560, 560);
          // flame
          c.fillStyle = "rgba(255,220,130,.95)";
          c.beginPath();
          c.moveTo(x0 - 12, y0);
          c.quadraticCurveTo(x0 - 16, y0 - 28 * fl, x0 + Math.sin(t * 9 + i) * 5, y0 - 54 * fl);
          c.quadraticCurveTo(x0 + 16, y0 - 26 * fl, x0 + 12, y0);
          c.closePath();
          c.fill();
        } else {
          const g = c.createRadialGradient(x0, y0 + 10, 4, x0, y0 + 10, 300);
          g.addColorStop(0, "rgba(255,220,160,.65)");
          g.addColorStop(0.35, "rgba(255,170,110,.18)");
          g.addColorStop(1, "rgba(255,150,100,0)");
          c.fillStyle = g;
          c.fillRect(x0 - 310, y0 - 300, 620, 640);
        }
      }
      c.restore();
    }
  }

  /** screen-space colour grading */
  grading(c: CanvasRenderingContext2D) {
    if (!this.grade) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, this.th.gradeTop);
      g.addColorStop(1, this.th.gradeBot);
      this.grade = g;
    }
    c.globalCompositeOperation = "overlay";
    c.fillStyle = this.grade;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "source-over";
  }
}
