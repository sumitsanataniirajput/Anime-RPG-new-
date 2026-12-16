import sakura from "../assets/hero_sakura.webp";
import sakuraHead from "../assets/hero_sakura_head.webp";
import luna from "../assets/hero_luna.webp";
import lunaHead from "../assets/hero_luna_head.webp";
import rogue from "../assets/enemy_rogue.webp";
import rogueHead from "../assets/enemy_rogue_head.webp";
import knight from "../assets/enemy_knight.webp";
import knightHead from "../assets/enemy_knight_head.webp";
import boss from "../assets/enemy_boss.webp";
import bossHead from "../assets/enemy_boss_head.webp";
import bgShrine from "../assets/bg_shrine.jpg";
import bgCity from "../assets/bg_city.jpg";
import bgCastle from "../assets/bg_castle.jpg";

/** Point on the source art, as fractions (0..1) of width / height (from top-left). */
export type Pt = [number, number];

export interface Anchors {
  head: Pt; // face centre
  hand: Pt; // main weapon grip
  tip: Pt; // weapon tip / crystal / blade end
  tip2?: Pt; // optional second blade (dual daggers)
  hand2?: Pt;
  core: Pt; // chest – used for auras and impact spawns
}

export interface Spr {
  img: HTMLImageElement; // transparent full body art
  flash: HTMLCanvasElement; // white silhouette for hit flashes
  halo: HTMLCanvasElement; // soft coloured glow (padded by HALO_PAD on each side)
  rim: HTMLCanvasElement; // tinted silhouette used for rim light / telegraph tint
  head: HTMLImageElement;
  url: string;
  headUrl: string;
  w: number;
  h: number;
  ax: number; // anchor x (0..1) = visual centre of mass
  anchors: Anchors;
  color: string;
}

export const HALO_PAD = 36;

export type SprKey = "sakura" | "luna" | "rogue" | "knight" | "boss";
export type BgKey = "shrine" | "city" | "castle";

const SPRITES: Record<SprKey, { url: string; head: string; w: number; h: number; ax: number; color: string; anchors: Anchors }> = {
  sakura: {
    url: sakura, head: sakuraHead, w: 568, h: 620, ax: 0.4287, color: "#ff5c8a",
    anchors: { head: [0.55, 0.17], hand: [0.62, 0.42], tip: [0.97, 0.2], core: [0.5, 0.33] },
  },
  luna: {
    url: luna, head: lunaHead, w: 549, h: 620, ax: 0.4227, color: "#58b6ff",
    anchors: { head: [0.52, 0.2], hand: [0.8, 0.25], tip: [0.93, 0.05], core: [0.48, 0.36] },
  },
  rogue: {
    url: rogue, head: rogueHead, w: 483, h: 620, ax: 0.518, color: "#b46cff",
    anchors: { head: [0.3, 0.17], hand: [0.2, 0.37], tip: [0.02, 0.47], hand2: [0.55, 0.42], tip2: [0.85, 0.48], core: [0.45, 0.35] },
  },
  knight: {
    url: knight, head: knightHead, w: 590, h: 620, ax: 0.5796, color: "#4fd1c5",
    anchors: { head: [0.55, 0.2], hand: [0.42, 0.5], tip: [0.01, 0.18], core: [0.52, 0.36] },
  },
  boss: {
    url: boss, head: bossHead, w: 520, h: 620, ax: 0.5563, color: "#ff3b4e",
    anchors: { head: [0.37, 0.3], hand: [0.3, 0.45], tip: [0.5, 0.93], core: [0.45, 0.45] },
  },
};

const BGS: Record<BgKey, string> = { shrine: bgShrine, city: bgCity, castle: bgCastle };

export const sprites = {} as Record<SprKey, Spr>;
export const backgrounds = {} as Record<BgKey, HTMLImageElement>;

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => res(im);
    im.onerror = () => rej(new Error("failed " + url.slice(0, 40)));
    im.src = url;
  });
}

function silhouette(img: HTMLImageElement, color: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const x = c.getContext("2d")!;
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Soft coloured glow around the silhouette, painted once with shadowBlur (works in every browser). */
function makeHalo(img: HTMLImageElement, color: string): HTMLCanvasElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const sil = silhouette(img, color);
  const c = document.createElement("canvas");
  c.width = w + HALO_PAD * 2;
  c.height = h + HALO_PAD * 2;
  const x = c.getContext("2d")!;
  const off = c.width + 50; // draw the silhouette off-canvas, keep only its shadow
  x.shadowColor = color;
  x.shadowBlur = 26;
  x.shadowOffsetX = off;
  for (let i = 0; i < 2; i++) x.drawImage(sil, HALO_PAD - off, HALO_PAD);
  return c;
}

let loaded = false;
export async function loadAssets(onProgress?: (p: number) => void): Promise<void> {
  if (loaded) return;
  const sk = Object.keys(SPRITES) as SprKey[];
  const bk = Object.keys(BGS) as BgKey[];
  const total = sk.length * 2 + bk.length;
  let done = 0;
  const tick = () => onProgress?.(++done / total);
  await Promise.all([
    ...sk.map(async (k) => {
      const d = SPRITES[k];
      const [img, head] = await Promise.all([
        load(d.url).then((i) => (tick(), i)),
        load(d.head).then((i) => (tick(), i)),
      ]);
      sprites[k] = {
        img, head, flash: silhouette(img, "#fff"), halo: makeHalo(img, d.color), rim: silhouette(img, d.color),
        url: d.url, headUrl: d.head, w: d.w, h: d.h, ax: d.ax, anchors: d.anchors, color: d.color,
      };
    }),
    ...bk.map(async (k) => {
      backgrounds[k] = await load(BGS[k]);
      tick();
    }),
  ]);
  if (document.fonts?.ready) await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
  loaded = true;
}
