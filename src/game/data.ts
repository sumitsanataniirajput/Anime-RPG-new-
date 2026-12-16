import type { BgKey, SprKey } from "./assets";

export type HeroId = "sakura" | "luna";

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  blurb: string;
  style: "Melee" | "Ranged";
  weapon: string;
  element: string;
  lore: string;
  color: string;
  color2: string;
  skillName: string;
  skillDesc: string;
  ultName: string;
  ultDesc: string;
  base: { hp: number; mp: number; atk: number; spd: number };
  rating: { power: number; speed: number; range: number; defense: number };
}

export const HEROES: Record<HeroId, HeroDef> = {
  sakura: {
    id: "sakura",
    name: "Sakura",
    title: "Blossom Blade Maiden",
    blurb: "A shrine swordswoman who dances through enemies with lightning-fast katana combos.",
    style: "Melee",
    weapon: "Katana · Hanazakura",
    element: "Blossom · Wind",
    lore: "Raised in the Whispering Shrine, Sakura carries a blade that blooms with every strike.",
    color: "#ff5c8a",
    color2: "#ffd0e0",
    skillName: "Crescent Dash",
    skillDesc: "Phase-dash through foes with an invulnerable piercing slash.",
    ultName: "Cherry Blossom Storm",
    ultDesc: "Teleports to the enemy and unleashes a flurry of 9 slashes.",
    base: { hp: 340, mp: 100, atk: 22, spd: 1 },
    rating: { power: 4, speed: 5, range: 2, defense: 3 },
  },
  luna: {
    id: "luna",
    name: "Luna",
    title: "Moonlit Arcanist",
    blurb: "A prodigy mage who controls the battlefield with crystal bolts and falling stars.",
    style: "Ranged",
    weapon: "Crystal Staff · Selene",
    element: "Frost · Star",
    lore: "The youngest arcanist of the Moonlit Court. Her staff channels the light of fallen stars.",
    color: "#58b6ff",
    color2: "#d6efff",
    skillName: "Frost Lance",
    skillDesc: "A huge piercing lance of ice that freezes enemies in place.",
    ultName: "Starfall Requiem",
    ultDesc: "Calls down a rain of explosive meteors across the arena.",
    base: { hp: 280, mp: 130, atk: 20, spd: 0.95 },
    rating: { power: 5, speed: 3, range: 5, defense: 2 },
  },
};

export type AtkType = "strike" | "dash" | "throw" | "slam" | "teleport" | "orbs";

export interface EnemyAtk {
  type: AtkType;
  wind: number; // telegraph duration
  range: number; // distance at which AI starts it
  dmg: number; // multiplier
  weight: number;
  phase2?: boolean;
}

export interface EnemyDef {
  id: string;
  name: string;
  title: string;
  spr: SprKey;
  hp: number;
  atk: number;
  speed: number;
  scale: number;
  xp: number;
  armor: boolean; // super armour while attacking
  color: string;
  desc: string;
  attacks: EnemyAtk[];
  boss?: boolean;
}

export const ENEMIES: Record<string, EnemyDef> = {
  rogue: {
    id: "rogue",
    name: "Kage",
    title: "Shadow Kunoichi",
    spr: "rogue",
    hp: 420,
    atk: 22,
    speed: 330,
    scale: 0.92,
    xp: 70,
    armor: false,
    color: "#b46cff",
    desc: "Fast and slippery. Dashes through you and hurls kunai from range.",
    attacks: [
      { type: "strike", wind: 0.38, range: 150, dmg: 1, weight: 3 },
      { type: "dash", wind: 0.45, range: 420, dmg: 1.2, weight: 3 },
      { type: "throw", wind: 0.35, range: 560, dmg: 0.7, weight: 2 },
    ],
  },
  knight: {
    id: "knight",
    name: "Brunhild",
    title: "Crystal Knight",
    spr: "knight",
    hp: 760,
    atk: 30,
    speed: 220,
    scale: 1.02,
    xp: 130,
    armor: true,
    color: "#4fd1c5",
    desc: "Slow but armoured. Her greatsword shockwaves cross the whole arena.",
    attacks: [
      { type: "strike", wind: 0.55, range: 200, dmg: 1.3, weight: 3 },
      { type: "slam", wind: 0.8, range: 480, dmg: 1.5, weight: 2 },
    ],
  },
  boss: {
    id: "boss",
    name: "Morgana",
    title: "Queen of the Crimson Moon",
    spr: "boss",
    hp: 1500,
    atk: 36,
    speed: 270,
    scale: 1.12,
    xp: 400,
    armor: true,
    boss: true,
    color: "#ff3b4e",
    desc: "The final boss. Awakens at half health with blood orbs and teleport strikes.",
    attacks: [
      { type: "strike", wind: 0.5, range: 230, dmg: 1.2, weight: 3 },
      { type: "slam", wind: 0.7, range: 520, dmg: 1.4, weight: 2 },
      { type: "dash", wind: 0.5, range: 460, dmg: 1.3, weight: 2 },
      { type: "orbs", wind: 0.6, range: 650, dmg: 0.8, weight: 3, phase2: true },
      { type: "teleport", wind: 0.4, range: 600, dmg: 1.6, weight: 2, phase2: true },
    ],
  },
};

export interface Battle {
  name: string;
  sub: string;
  bg: BgKey;
  enemies: { id: string; hpMul: number }[];
}

export const BATTLES: Battle[] = [
  { name: "Shrine of Whispers", sub: "A lone shadow blocks the torii gate.", bg: "shrine", enemies: [{ id: "rogue", hpMul: 0.8 }] },
  { name: "Neon Alley", sub: "A crystal knight guards the city.", bg: "city", enemies: [{ id: "knight", hpMul: 0.9 }] },
  { name: "Rainy Ambush", sub: "Two shadow blades strike together!", bg: "city", enemies: [{ id: "rogue", hpMul: 0.75 }, { id: "rogue", hpMul: 0.75 }] },
  { name: "Gates of the Citadel", sub: "Steel and shadow stand united.", bg: "castle", enemies: [{ id: "knight", hpMul: 0.8 }, { id: "rogue", hpMul: 0.8 }] },
  { name: "Crimson Throne", sub: "Morgana awaits, the Queen of the Crimson Moon.", bg: "castle", enemies: [{ id: "boss", hpMul: 1 }] },
];

export interface Profile {
  hero: HeroId;
  level: number;
  xp: number;
  points: number;
  up: { pow: number; vit: number; spi: number; crt: number };
  battle: number;
  score: number;
}

export const xpNeed = (lvl: number) => 80 + (lvl - 1) * 55;

export function heroStats(p: Profile) {
  const b = HEROES[p.hero].base;
  const L = p.level - 1;
  return {
    maxHp: Math.round((b.hp + L * 36) * (1 + p.up.vit * 0.12)),
    maxMp: Math.round(b.mp + p.up.spi * 12 + L * 4),
    mpRegen: 5 + p.up.spi * 1.6,
    atk: (b.atk + L * 3.2) * (1 + p.up.pow * 0.1),
    crit: 0.08 + p.up.crt * 0.04,
    critDmg: 1.6 + p.up.crt * 0.08,
    spd: b.spd,
  };
}

export function newProfile(hero: HeroId): Profile {
  return { hero, level: 1, xp: 0, points: 0, up: { pow: 0, vit: 0, spi: 0, crt: 0 }, battle: 0, score: 0 };
}

export interface BattleResult {
  win: boolean;
  xp: number;
  score: number;
  maxCombo: number;
  time: number;
  dmg: number;
}
