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

export interface Spr {
  img: HTMLImageElement; // transparent full body art
  flash: HTMLCanvasElement; // white silhouette for hit flashes
  head: HTMLImageElement;
  url: string;
  headUrl: string;
  w: number;
  h: number;
  ax: number; // anchor x (0..1) = visual centre of mass
}

export type SprKey = "sakura" | "luna" | "rogue" | "knight" | "boss";
export type BgKey = "shrine" | "city" | "castle";

const SPRITES: Record<SprKey, { url: string; head: string; w: number; h: number; ax: number }> = {
  sakura: { url: sakura, head: sakuraHead, w: 568, h: 620, ax: 0.4287 },
  luna: { url: luna, head: lunaHead, w: 549, h: 620, ax: 0.4227 },
  rogue: { url: rogue, head: rogueHead, w: 483, h: 620, ax: 0.518 },
  knight: { url: knight, head: knightHead, w: 590, h: 620, ax: 0.5796 },
  boss: { url: boss, head: bossHead, w: 520, h: 620, ax: 0.5563 },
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

function makeFlash(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const x = c.getContext("2d")!;
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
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
      sprites[k] = { img, head, flash: makeFlash(img), url: d.url, headUrl: d.head, w: d.w, h: d.h, ax: d.ax };
    }),
    ...bk.map(async (k) => {
      backgrounds[k] = await load(BGS[k]);
      tick();
    }),
  ]);
  loaded = true;
}
