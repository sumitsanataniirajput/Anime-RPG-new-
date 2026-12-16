import { sprites, backgrounds, HALO_PAD, type Spr, type BgKey, type SprKey, type Pt } from "./assets";
import { PoseState, drawRig, rigPoint, stepPose, PIVOT_V, type Pose } from "./rig";
import { solvePose, type AnimIn } from "./anim";
import { SceneFx } from "./fx";
import { HEROES, ENEMIES, BATTLES, heroStats, type Profile, type BattleResult, type EnemyDef, type EnemyAtk, type HeroDef } from "./data";
import { sfx } from "./sfx";

// ---------------------------------------------------------------- constants
const W = 1280;
const H = 720;
const GROUND = 628;
const LEFT = 80;
const RIGHT = 1200;
const GRAV = 2700;
const BASE_H = 380; // on-screen sprite height (logical px)

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const sign = (v: number) => (v < 0 ? -1 : 1);

type St = "idle" | "run" | "atk" | "skill" | "ult" | "dash" | "hurt" | "dead" | "wind" | "act" | "rec";

interface Trail {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  life: number;
  brk: boolean;
}

const TRAIL_COL: Record<SprKey, string> = {
  sakura: "rgba(255,120,170,.9)",
  luna: "rgba(110,200,255,.9)",
  rogue: "rgba(190,120,255,.9)",
  knight: "rgba(90,240,225,.9)",
  boss: "rgba(255,50,80,.9)",
};

interface Fighter {
  id: SprKey;
  ps: PoseState;
  flipT: number;
  wasAir: boolean;
  lastVy: number;
  trail: Trail[];
  trail2: Trail[];
  trailBreak: boolean;
  isP: boolean;
  spr: Spr;
  native: 1 | -1;
  scale: number;
  x: number;
  y: number; // height above ground
  vx: number;
  vy: number;
  face: 1 | -1;
  hp: number;
  hpTrail: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  ult: number;
  st: St;
  t: number;
  dur: number;
  hitAt: number;
  fired: boolean;
  inv: number;
  flash: number;
  armorT: number;
  frozen: number;
  jumps: number;
  alpha: number;
  anim: number;
  // player
  combo: number;
  comboT: number;
  queued: boolean;
  dashCd: number;
  hitSet: Set<Fighter>;
  // enemy
  def?: EnemyDef;
  atk?: EnemyAtk | null;
  cd: number;
  phase2: boolean;
  tpX: number;
  jx: number; // visual jitter
  jy: number;
}

interface Proj {
  kind: "bolt" | "lance" | "kunai" | "wave" | "orb" | "meteor";
  x: number;
  h: number;
  vx: number;
  vh: number;
  r: number;
  dmg: number; // for player projectiles: multiplier. for enemy: absolute
  side: "p" | "e";
  life: number;
  pierce: boolean;
  hit: Set<Fighter>;
  color: string;
  kb: number;
  stun: number;
  tx: number;
  rot: number;
  tr: number;
}

interface Part {
  on: boolean;
  k: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  s: number;
  r: number;
  vr: number;
  c: string;
  txt: string;
}

interface Ghost {
  x: number;
  y: number;
  face: 1 | -1;
  spr: Spr;
  native: 1 | -1;
  scale: number;
  life: number;
  max: number;
  pose: Pose;
}

const SAK_COMBO = [
  { dur: 0.3, hitAt: 0.09, dmg: 1, range: 175, lunge: 520, kb: 170, stun: 0.22 },
  { dur: 0.3, hitAt: 0.09, dmg: 1.05, range: 175, lunge: 520, kb: 170, stun: 0.22 },
  { dur: 0.52, hitAt: 0.2, dmg: 1.9, range: 215, lunge: 800, kb: 560, stun: 0.45 },
];
const LUN_COMBO = [
  { dur: 0.34, hitAt: 0.12, dmg: 0.85, range: 0, lunge: -120, kb: 80, stun: 0.12 },
  { dur: 0.34, hitAt: 0.12, dmg: 0.85, range: 0, lunge: -120, kb: 80, stun: 0.12 },
  { dur: 0.55, hitAt: 0.22, dmg: 1.6, range: 0, lunge: -260, kb: 420, stun: 0.35 },
];

export interface GameOpts {
  profile: Profile;
  battleIndex: number;
  onEnd: (r: BattleResult) => void;
  onFps?: (fps: number, q: number) => void;
  onPause?: (p: boolean) => void;
  touch?: boolean;
}

export type QualityMode = "auto" | 0 | 1 | 2;

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private opts: GameOpts;
  private hero: HeroDef;
  private stats: ReturnType<typeof heroStats>;
  private bgKey: BgKey;
  private s = 1;
  private q = 0;
  private qMode: QualityMode = "auto";
  private pcap = 320;
  private lighter = true;
  private raf = 0;
  private last = 0;
  private alive = true;
  private paused = false;

  private player!: Fighter;
  private enemies: Fighter[] = [];
  private projs: Proj[] = [];
  private parts: Part[] = [];
  private pi = 0;
  private ghosts: Ghost[] = [];
  // Track gait cycles independently for each fighter so footfalls land on alternating beats.
  private footstepCycle = new WeakMap<Fighter, number>();

  private keys = new Set<string>();
  private edge = { jump: false, atk: false, skill: false, ult: false, dash: false };
  touch = { left: false, right: false };

  private phase: "intro" | "fight" | "win" | "lose" = "intro";
  private pt = 0;
  private time = 0;
  private hitstop = 0;
  private shake = 0;
  private screenFlash = 0;
  private flashColor = "#fff";
  private timeScale = 1;
  private cutin: { t: number; dur: number } | null = null;
  private dim = 0;
  private banner: { text: string; sub: string; t: number; dur: number; color: string } | null = null;
  private combo = 0;
  private comboTimer = 0;
  private comboPop = 0;
  private maxCombo = 0;
  private dmgDealt = 0;
  private xpGain = 0;
  private ended = false;
  private cam = { x: W / 2, zoom: 1 };
  private camT = { x: W / 2, zoom: 1 };
  private ambT = 0;
  private fpsAcc = 0;
  private fpsN = 0;
  private qCool = 3;
  private fpsReport = 0;
  private vignette: HTMLCanvasElement;
  private meteorT = 0;
  private fightShown = false;
  private clock = 0;
  private scene: SceneFx;
  private bloomA: HTMLCanvasElement;
  private bloomB: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, opts: GameOpts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.opts = opts;
    this.hero = HEROES[opts.profile.hero];
    this.stats = heroStats(opts.profile);
    const battle = BATTLES[opts.battleIndex];
    this.bgKey = battle.bg;
    this.parts = Array.from({ length: 360 }, () => ({ on: false, k: 0, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, s: 1, r: 0, vr: 0, c: "#fff", txt: "" }));
    this.vignette = this.makeVignette();
    this.scene = new SceneFx(this.bgKey);
    this.bloomA = Object.assign(document.createElement("canvas"), { width: 480, height: 270 });
    this.bloomB = Object.assign(document.createElement("canvas"), { width: 240, height: 135 });
    this.setup();
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    if (location.search.includes("debug")) (window as unknown as { __g: Game }).__g = this;
    this.resize();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  // ------------------------------------------------------------- setup
  private mk(id: SprKey, isP: boolean, spr: Spr, native: 1 | -1, scale: number, x: number, face: 1 | -1, hp: number): Fighter {
    return {
      id, ps: new PoseState(), flipT: -1, wasAir: false, lastVy: 0, trail: [], trail2: [], trailBreak: true,
      isP, spr, native, scale, x, y: 0, vx: 0, vy: 0, face, hp, hpTrail: hp, maxHp: hp, mp: 0, maxMp: 0, ult: 0,
      st: "idle", t: 0, dur: 0, hitAt: 0, fired: false, inv: 0, flash: 0, armorT: 0, frozen: 0, jumps: 0, alpha: 1, anim: Math.random() * 10,
      combo: -1, comboT: 0, queued: false, dashCd: 0, hitSet: new Set(), cd: 1.4, phase2: false, tpX: 0, atk: null, jx: 0, jy: 0,
    };
  }

  private setup() {
    const st = this.stats;
    const p = this.mk(this.hero.id, true, sprites[this.hero.id], 1, 1, 330, 1, st.maxHp);
    p.maxMp = st.maxMp;
    p.mp = st.maxMp * 0.5;
    this.player = p;
    const battle = BATTLES[this.opts.battleIndex];
    const n = battle.enemies.length;
    const bonus = 1 + this.opts.battleIndex * 0.04;
    battle.enemies.forEach((e, i) => {
      const def = ENEMIES[e.id];
      const f = this.mk(def.spr, false, sprites[def.spr], -1, def.scale, 900 + i * 150 - (n > 1 ? 0 : 0), -1, Math.round(def.hp * e.hpMul * bonus));
      f.def = def;
      f.cd = 1.8 + i * 1.2;
      this.enemies.push(f);
    });
    this.banner = { text: `BATTLE ${this.opts.battleIndex + 1}`, sub: battle.name, t: 0, dur: 1.55, color: "#ffd1e3" };
  }

  private makeVignette() {
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 180;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(160, 90, 60, 160, 90, 210);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(10,0,25,0.62)");
    x.fillStyle = g;
    x.fillRect(0, 0, 320, 180);
    return c;
  }

  // ------------------------------------------------------------- public api
  destroy() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
  }

  setPaused(p: boolean) {
    if (this.paused !== p) this.opts.onPause?.(p);
    this.paused = p;
    if (!p) this.last = performance.now();
  }
  isPaused() {
    return this.paused;
  }
  togglePause() {
    this.setPaused(!this.paused);
    return this.paused;
  }

  press(a: "jump" | "atk" | "skill" | "ult" | "dash") {
    this.edge[a] = true;
  }

  setQuality(m: QualityMode) {
    this.qMode = m;
    if (m !== "auto") this.applyQuality(m);
    this.resize();
  }
  getQualityLabel() {
    return this.qMode === "auto" ? "AUTO" : ["HIGH", "MED", "LOW"][this.qMode];
  }

  resize() {
    const r = this.canvas.parentElement?.getBoundingClientRect();
    const cw = r ? r.width : window.innerWidth;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const qs = [1, 0.8, 0.62][this.q];
    const pxW = Math.round(clamp(cw * dpr * qs, 480, 1920));
    this.canvas.width = pxW;
    this.canvas.height = Math.round((pxW * 9) / 16);
    this.s = pxW / W;
  }

  private applyQuality(q: number) {
    this.q = q;
    this.pcap = [360, 220, 110][q];
    this.lighter = q < 2;
  }

  // ------------------------------------------------------------- input
  private onKey = (e: KeyboardEvent) => {
    if (e.repeat) {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      return;
    }
    const c = e.code;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(c)) e.preventDefault();
    this.keys.add(c);
    if (c === "KeyW" || c === "ArrowUp") this.edge.jump = true;
    if (c === "KeyJ" || c === "KeyZ") this.edge.atk = true;
    if (c === "KeyK" || c === "KeyX") this.edge.skill = true;
    if (c === "KeyL" || c === "KeyC") this.edge.ult = true;
    if (c === "Space" || c === "ShiftLeft" || c === "ShiftRight") this.edge.dash = true;
    if (c === "Escape" || c === "KeyP") this.togglePause();
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };
  private onBlur = () => {
    this.keys.clear();
    this.touch.left = this.touch.right = false;
    if (this.phase === "fight") this.setPaused(true);
  };

  private axis() {
    const k = this.keys;
    const l = k.has("KeyA") || k.has("ArrowLeft") || this.touch.left;
    const r = k.has("KeyD") || k.has("ArrowRight") || this.touch.right;
    return (r ? 1 : 0) - (l ? 1 : 0);
  }

  // ------------------------------------------------------------- loop
  private loop = (now: number) => {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this.loop);
    let raw = (now - this.last) / 1000;
    this.last = now;
    if (raw <= 0) return;
    if (raw > 0.1) raw = 0.1;
    this.trackPerf(raw);
    if (!this.paused) this.update(raw);
    this.render(raw);
  };

  private trackPerf(dt: number) {
    this.fpsAcc += dt;
    this.fpsN++;
    if (this.fpsAcc >= 0.5) {
      const avg = this.fpsAcc / this.fpsN;
      this.qCool -= this.fpsAcc;
      if (this.qMode === "auto" && this.qCool <= 0 && avg > 1 / 44 && this.q < 2 && !this.paused) {
        this.applyQuality(this.q + 1);
        this.resize();
        this.qCool = 2.5;
      }
      this.fpsReport = Math.round(1 / avg);
      this.opts.onFps?.(this.fpsReport, this.q);
      this.fpsAcc = 0;
      this.fpsN = 0;
    }
  }

  // ------------------------------------------------------------- update
  private update(raw: number) {
    if (this.cutin) {
      this.cutin.t += raw;
      this.dim = Math.min(1, this.dim + raw * 6);
      if (this.cutin.t >= this.cutin.dur) this.cutin = null;
      this.updateParts(raw);
      return;
    }
    this.shake = Math.max(0, this.shake - raw * 40);
    this.screenFlash = Math.max(0, this.screenFlash - raw * 3);
    if (this.hitstop > 0) {
      this.hitstop -= raw;
      this.updateParts(raw * 0.15);
      return;
    }
    const dt = raw * this.timeScale;
    const ultActive = this.player.st === "ult";
    this.dim += ((ultActive ? 1 : 0) - this.dim) * Math.min(1, raw * 6);

    this.pt += raw;
    if (this.phase === "intro") {
      if (this.pt > 1.5 && !this.fightShown) {
        this.fightShown = true;
        this.banner = { text: "FIGHT!", sub: "", t: 0, dur: 0.9, color: "#fff4a8" };
      }
      if (this.pt > 2.0) {
        this.phase = "fight";
        this.pt = 0;
      }
    } else if (this.phase === "fight") {
      this.time += dt;
      if (this.player.hp <= 0) this.finish(false);
      else if (this.enemies.every((e) => e.hp <= 0)) this.finish(true);
    } else {
      if (this.pt > 1.2) this.timeScale += (1 - this.timeScale) * Math.min(1, raw * 3);
      if (this.pt > 2.8 && !this.ended) {
        this.ended = true;
        this.report();
      }
    }

    this.updatePlayer(this.player, dt);
    for (const e of this.enemies) this.updateEnemy(e, dt);
    this.separate();
    this.updateProjs(dt);
    this.updateGhosts(dt);
    this.ambient(raw);
    this.updateParts(raw);

    // combo
    if (this.comboTimer > 0) {
      this.comboTimer -= raw;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    this.comboPop = Math.max(0, this.comboPop - raw * 5);
    if (this.banner) {
      this.banner.t += raw;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    // camera
    const alive = this.enemies.filter((e) => e.hp > 0);
    let mid = this.player.x;
    if (alive.length) {
      const ne = this.nearest();
      if (ne) mid = (this.player.x + ne.x) / 2;
    }
    this.camT.x = W / 2 + (mid - W / 2) * 0.35;
    this.camT.zoom = 1.0;
    if (this.player.st === "ult") this.camT.zoom = 1.07;
    if (this.phase === "win" && this.pt < 1.6) {
      const last = this.enemies.reduce((a, b) => (b.t < a.t && b.hp <= 0 ? b : a), this.enemies[0]);
      this.camT.zoom = 1.14;
      this.camT.x = last.x;
    }
    if (this.phase === "intro") this.camT.zoom = 1.0 + Math.max(0, 1.6 - this.pt) * 0.05;
    const k = Math.min(1, raw * 6);
    this.cam.x += (this.camT.x - this.cam.x) * k;
    this.cam.zoom += (this.camT.zoom - this.cam.zoom) * k;
  }

  private nearest(): Fighter | null {
    let best: Fighter | null = null;
    let bd = 1e9;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.abs(e.x - this.player.x);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  private finish(win: boolean) {
    if (this.phase === "win" || this.phase === "lose") return;
    this.phase = win ? "win" : "lose";
    this.pt = 0;
    this.timeScale = 0.3;
    this.banner = { text: win ? "K.O.!" : "DEFEATED", sub: "", t: 0, dur: 2.4, color: win ? "#fff4a8" : "#ff6d8a" };
    if (win) {
      this.player.inv = 5;
      sfx("ko");
    }
  }

  private report() {
    const win = this.phase === "win";
    const timeBonus = win ? Math.max(0, Math.round(3000 - this.time * 25)) : 0;
    this.opts.onEnd({
      win,
      xp: win ? this.xpGain : Math.round(this.xpGain * 0.5),
      score: Math.round(this.dmgDealt * 10 + this.maxCombo * 120 + timeBonus + (win ? Math.round((this.player.hp / this.player.maxHp) * 2000) : 0)),
      maxCombo: this.maxCombo,
      time: this.time,
      dmg: this.dmgDealt,
    });
  }

  // ------------------------------------------------------------- player
  private updatePlayer(p: Fighter, dt: number) {
    p.anim += dt;
    p.inv -= dt;
    p.flash -= dt;
    p.comboT -= dt;
    p.dashCd -= dt;
    p.hpTrail += (p.hp - p.hpTrail) * Math.min(1, dt * 2.2);
    if (p.hpTrail < p.hp) p.hpTrail = p.hp;
    const canAct = this.phase === "fight" && p.hp > 0;
    const ax = canAct ? this.axis() : 0;
    const spd = 430 * this.stats.spd;
    const E = this.edge;

    if (p.st !== "ult" && p.st !== "dead") p.mp = Math.min(p.maxMp, p.mp + this.stats.mpRegen * dt);

    switch (p.st) {
      case "dead": {
        p.t += dt;
        p.vx *= Math.exp(-5 * dt);
        break;
      }
      case "hurt":
        p.t += dt;
        p.vx *= Math.exp(-9 * dt);
        if (p.t >= p.dur) p.st = "idle";
        break;
      case "atk":
        this.tickAttack(p, dt);
        break;
      case "skill":
        this.tickSkill(p, dt);
        break;
      case "ult":
        this.tickUlt(p, dt);
        break;
      case "dash":
        p.t += dt;
        if (p.t < 0.2) {
          this.ghostTick(p, dt, 0.016);
        } else p.vx *= Math.exp(-14 * dt);
        if (p.t >= p.dur) p.st = "idle";
        break;
      default: {
        const target = ax * spd;
        p.vx += (target - p.vx) * Math.min(1, dt * 16);
        if (ax !== 0 && canAct) p.face = ax as 1 | -1;
        p.st = ax !== 0 && p.y <= 0 ? "run" : "idle";
        if (canAct) {
          if (E.dash && p.dashCd <= 0) this.startDash(p, ax);
          else if (E.ult && p.ult >= 100) this.startUlt(p);
          else if (E.skill && p.mp >= 30) this.startSkill(p);
          else if (E.atk) this.startAttack(p);
          else if (E.jump && p.jumps < 2) {
            p.vy = p.jumps === 0 ? 930 : 800;
            p.jumps++;
            if (p.jumps === 2) p.flipT = 0;
            sfx("jump");
            for (let i = 0; i < 6; i++) this.spawn(1, p.x + rand(-20, 20), GROUND - p.y, rand(-80, 80), rand(-30, 30), 0.3, rand(3, 6), "#fff");
          }
        }
      }
    }
    E.jump = E.atk = E.skill = E.ult = E.dash = false;
    this.physics(p, dt);
    if (p.st === "run" && p.y <= 0 && Math.random() < dt * 14) this.spawn(1, p.x - p.face * 20, GROUND, rand(-30, 30), rand(-40, -10), 0.35, rand(3, 6), "rgba(255,255,255,.6)");
  }

  private physics(f: Fighter, dt: number) {
    f.x = clamp(f.x + f.vx * dt, LEFT, RIGHT);
    if (f.y > 0 || f.vy > 0) {
      f.vy -= GRAV * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        if (f.vy < -500 && f.hp > 0) for (let i = 0; i < 5; i++) this.spawn(1, f.x + rand(-30, 30), GROUND, rand(-80, 80), rand(-60, -10), 0.35, rand(3, 6), "rgba(255,255,255,.55)");
        f.vy = 0;
        f.jumps = 0;
      }
    }
  }

  private faceNearest(p: Fighter) {
    const n = this.nearest();
    if (n && Math.abs(n.x - p.x) < 520) p.face = n.x >= p.x ? 1 : -1;
  }

  private startAttack(p: Fighter) {
    this.faceNearest(p);
    const set = this.hero.id === "sakura" ? SAK_COMBO : LUN_COMBO;
    const idx = p.comboT > 0 && p.combo >= 0 && p.combo < 2 ? p.combo + 1 : 0;
    const c = set[idx];
    p.combo = idx;
    p.st = "atk";
    p.t = 0;
    p.dur = c.dur;
    p.hitAt = c.hitAt;
    p.fired = false;
    p.queued = false;
    p.comboT = c.dur + 0.4;
    if (this.hero.id === "sakura") p.vx = 0;
    sfx(this.hero.id === "sakura" ? "swing" : "magic");
  }

  private tickAttack(p: Fighter, dt: number) {
    const set = this.hero.id === "sakura" ? SAK_COMBO : LUN_COMBO;
    const c = set[p.combo];
    p.t += dt;
    if (this.edge.atk) p.queued = true;
    if (!p.fired && p.t >= p.hitAt) {
      p.fired = true;
      p.vx = p.face * c.lunge;
      if (this.hero.id === "sakura") {
        const hits = this.melee(p, c.range, c.dmg, { kb: c.kb, stun: c.stun, heavy: p.combo === 2 });
        const sx = p.x + p.face * 80;
        // A readable, luminous blade arc follows through after the hit frame.
        this.spawn(3, sx, GROUND - p.y - 120 + (p.combo === 1 ? 30 : 0), p.face, 0, 0.26, 170 + p.combo * 38, p.combo === 2 ? "#fff0a6" : "#ff9ec0", p.face > 0 ? (p.combo === 1 ? 0.6 : -0.5) : Math.PI + (p.combo === 1 ? -0.6 : 0.5), 0, "");
        if (!hits) sfx("swing");
      } else {
        const big = p.combo === 2;
        this.shoot({ kind: "bolt", x: p.x + p.face * 70, h: p.y + 125, vx: p.face * (big ? 1100 : 1500), vh: 0, r: big ? 34 : 22, dmg: c.dmg, side: "p", life: 0.9, pierce: false, color: big ? "#9fe1ff" : "#cdeeff", kb: c.kb, stun: c.stun });
        this.spawn(1, p.x + p.face * 70, GROUND - p.y - 125, 0, 0, 0.2, big ? 44 : 28, "#8fd8ff");
        this.spawn(2, p.x + p.face * 70, GROUND - p.y - 125, 0, 0, 0.3, 50, "#aee6ff");
      }
    }
    if (p.queued && p.t >= p.dur * 0.62 && p.combo < 2) {
      p.comboT = 0.3;
      this.startAttack(p);
      return;
    }
    p.vx *= Math.exp(-11 * dt);
    if (p.t >= p.dur) {
      p.st = "idle";
      if (p.queued) this.startAttack(p);
    }
  }

  private startDash(p: Fighter, ax: number) {
    p.st = "dash";
    p.t = 0;
    p.dur = 0.32;
    p.dashCd = 0.65;
    p.inv = Math.max(p.inv, 0.3);
    const d = ax !== 0 ? ax : p.face;
    p.vx = d * 1300;
    p.face = d as 1 | -1;
    sfx("dash");
    for (let i = 0; i < 8; i++) this.spawn(0, p.x, GROUND - p.y - rand(20, 160), -d * rand(300, 700), rand(-20, 20), 0.3, rand(2, 4), "#fff");
  }

  private startSkill(p: Fighter) {
    this.faceNearest(p);
    p.mp -= 30;
    p.st = "skill";
    p.t = 0;
    p.fired = false;
    p.queued = false;
    p.hitSet.clear();
    sfx("skill");
    if (this.hero.id === "sakura") {
      p.dur = 0.5;
      p.inv = Math.max(p.inv, 0.5);
      p.vx = p.face * 2300;
    } else {
      p.dur = 0.65;
      p.hitAt = 0.3;
      p.vx = 0;
      this.spawn(2, p.x + p.face * 60, GROUND - p.y - 120, 0, 0, 0.5, 90, "#9fe1ff");
    }
  }

  private tickSkill(p: Fighter, dt: number) {
    p.t += dt;
    if (this.hero.id === "sakura") {
      if (p.t < 0.17) {
        this.ghostTick(p, dt, 0.012);
        for (const e of this.enemies) {
          if (e.hp > 0 && !p.hitSet.has(e) && Math.abs(e.x - p.x) < 90 && Math.abs(e.y - p.y) < 130) {
            p.hitSet.add(e);
            this.hurtEnemy(e, 1.3, { kb: 100, stun: 0.5, heavy: true });
            this.spawn(3, e.x, GROUND - e.y - 130, p.face, 0, 0.22, 170, "#ffb3cf", rand(-0.4, 0.4) + (p.face > 0 ? 0 : Math.PI), 0, "");
          }
        }
      } else {
        p.vx *= Math.exp(-16 * dt);
        if (!p.fired) {
          p.fired = true;
          p.vx = 0;
          this.melee(p, 240, 1.8, { kb: 600, stun: 0.55, heavy: true });
          this.spawn(3, p.x + p.face * 30, GROUND - p.y - 120, p.face, 0, 0.3, 230, "#ffd0e0", p.face > 0 ? -1.1 : Math.PI + 1.1, 0, "");
          this.spawn(3, p.x + p.face * 30, GROUND - p.y - 120, p.face, 0, 0.3, 200, "#ff7aa6", p.face > 0 ? 1.0 : Math.PI - 1.0, 0, "");
          this.petalBurst(p.x, GROUND - p.y - 100, 22);
          this.shake = Math.max(this.shake, 9);
        }
      }
    } else {
      if (!p.fired && p.t >= p.hitAt) {
        p.fired = true;
        this.shoot({ kind: "lance", x: p.x + p.face * 90, h: p.y + 120, vx: p.face * 1700, vh: 0, r: 46, dmg: 2.4, side: "p", life: 1.0, pierce: true, color: "#b4e8ff", kb: 450, stun: 1.0 });
        p.vx = -p.face * 260;
        this.shake = Math.max(this.shake, 7);
        this.spawn(2, p.x + p.face * 80, GROUND - p.y - 120, 0, 0, 0.35, 110, "#d6f3ff");
      }
      p.vx *= Math.exp(-8 * dt);
    }
    if (p.t >= p.dur) p.st = "idle";
  }

  private startUlt(p: Fighter) {
    this.faceNearest(p);
    p.ult = 0;
    p.st = "ult";
    p.t = 0;
    p.dur = this.hero.id === "sakura" ? 2.0 : 2.4;
    p.fired = false;
    p.combo = 0;
    p.inv = p.dur + 0.4;
    p.vx = 0;
    this.meteorT = 0;
    this.cutin = { t: 0, dur: 1.0 };
    this.screenFlash = 0.8;
    this.flashColor = "#fff";
    sfx("ult");
    for (const e of this.enemies) if (e.hp > 0) e.frozen = Math.max(e.frozen, p.dur + 0.3);
    // sakura teleports to the target after the cut-in
    const n = this.nearest();
    if (this.hero.id === "sakura" && n) {
      p.x = clamp(n.x - sign(n.x - p.x) * 110, LEFT, RIGHT);
      p.face = n.x >= p.x ? 1 : -1;
    }
  }

  private tickUlt(p: Fighter, dt: number) {
    const prev = p.t;
    p.t += dt;
    if (this.hero.id === "sakura") {
      const n = this.nearest() || this.enemies[0];
      p.jx = rand(-45, 45);
      p.jy = rand(-25, 25);
      const hitsAt = (i: number) => 0.15 + i * 0.13;
      for (let i = 0; i < 9; i++) {
        const ta = hitsAt(i);
        if (prev < ta && p.t >= ta) {
          const last = i === 8;
          if (!last) p.face = i % 2 ? -1 : 1;
          let any = false;
          for (const e of this.enemies) {
            if (e.hp > 0 && Math.abs(e.x - p.x) < 380) {
              any = true;
              this.hurtEnemy(e, last ? 3.4 : 0.7, { kb: last ? 800 : 0, stun: last ? 0.8 : 0, heavy: last, from: sign(e.x - p.x) });
            }
          }
          if (!any && n) p.x = clamp(n.x - 100, LEFT, RIGHT);
          const cx = n ? n.x : p.x;
          this.spawn(3, cx + rand(-60, 60), GROUND - rand(80, 220), 1, 0, last ? 0.4 : 0.2, last ? 380 : rand(150, 260), i % 2 ? "#ffd0e0" : "#ff7aa6", rand(0, Math.PI * 2), 0, "");
          this.petalBurst(cx, GROUND - 130, last ? 40 : 8);
          this.shake = Math.max(this.shake, last ? 20 : 8);
          if (last) {
            this.screenFlash = 1;
            this.flashColor = "#ffe3ee";
            this.spawn(2, cx, GROUND - 120, 0, 0, 0.6, 320, "#ffb3cf");
            sfx("boom");
          } else sfx("heavy");
        }
      }
      if (p.t > 1.45) {
        p.jx = 0;
        p.jy = 0;
      }
    } else {
      p.jy = Math.sin(p.t * 6) * 8;
      if (p.t < 1.9) {
        this.meteorT -= dt;
        while (this.meteorT <= 0) {
          this.meteorT += 0.11;
          const n = this.nearest();
          const tx = Math.random() < 0.6 && n ? clamp(n.x + rand(-130, 130), LEFT, RIGHT) : rand(LEFT + 40, RIGHT - 40);
          this.shoot({ kind: "meteor", x: tx + 380, h: 1050, vx: -380 / 0.5, vh: -1050 / 0.5, r: 70, dmg: 1.15, side: "p", life: 0.55, pierce: false, color: "#ffb347", kb: 300, stun: 0.35, tx });
        }
      }
      if (!p.fired && p.t >= 1.95) {
        p.fired = true;
        const n = this.nearest();
        const tx = n ? n.x : 700;
        this.shoot({ kind: "meteor", x: tx + 300, h: 1300, vx: -300 / 0.65, vh: -1300 / 0.65, r: 140, dmg: 3.2, side: "p", life: 0.7, pierce: false, color: "#8fd8ff", kb: 800, stun: 0.9, tx });
      }
    }
    if (p.t >= p.dur) {
      p.st = "idle";
      p.jx = p.jy = 0;
    }
  }

  // ------------------------------------------------------------- combat
  private melee(p: Fighter, range: number, mul: number, o: { kb: number; stun: number; heavy?: boolean }): number {
    let n = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dx = (e.x - p.x) * p.face;
      if (dx > -50 && dx < range + 30 * e.scale && Math.abs(e.y - p.y) < 140) {
        if (this.hurtEnemy(e, mul, { ...o, from: p.face })) n++;
      }
    }
    return n;
  }

  private hurtEnemy(e: Fighter, mul: number, o: { kb?: number; stun?: number; from?: number; heavy?: boolean }): boolean {
    if (e.hp <= 0 || e.inv > 0) return false;
    const p = this.player;
    const st = this.stats;
    let dmg = st.atk * mul * rand(0.92, 1.08);
    const crit = Math.random() < st.crit;
    if (crit) dmg *= st.critDmg;
    dmg = Math.max(1, Math.round(dmg));
    e.hp -= dmg;
    this.dmgDealt += dmg;
    e.flash = 0.09;
    const dir = o.from ?? sign(e.x - p.x);
    const cy = GROUND - e.y - 140 * e.scale;
    this.spawn(5, e.x + rand(-25, 25), cy - 60, rand(-30, 30), -120, 0.8, crit ? 46 : 32, crit ? "#ffd23f" : "#ffffff", 0, 0, String(dmg));
    this.impact(e.x - dir * 20, cy + rand(-20, 20), crit || o.heavy ? "#ffe27a" : "#ffffff", !!o.heavy || crit);
    p.ult = Math.min(100, p.ult + (o.heavy ? 5 : 3));
    p.mp = Math.min(p.maxMp, p.mp + 2);
    this.combo++;
    this.comboTimer = 2.2;
    this.comboPop = 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.hitstop = Math.max(this.hitstop, o.heavy ? 0.075 : 0.035);
    this.shake = Math.max(this.shake, o.heavy ? 11 : 4);
    sfx(o.heavy ? "heavy" : "hit");
    if (e.hp <= 0) {
      e.hp = 0;
      e.st = "dead";
      e.t = 0;
      e.vx = dir * 520;
      e.vy = 620;
      this.xpGain += e.def!.xp;
      this.hitstop = 0.16;
      this.shake = 18;
      this.screenFlash = 0.6;
      this.flashColor = "#fff";
      this.impact(e.x, cy, "#ffe27a", true);
      this.spawn(2, e.x, cy, 0, 0, 0.5, 200, "#ffffff");
      for (let i = 0; i < 14; i++) this.spawn(0, e.x, cy, rand(-700, 700), rand(-700, 300), 0.6, rand(2, 5), e.def!.color);
      sfx("ko");
      return true;
    }
    // boss second phase
    if (e.def!.boss && !e.phase2 && e.hp < e.maxHp * 0.5) {
      e.phase2 = true;
      e.st = "rec";
      e.t = 0;
      e.dur = 1.3;
      e.atk = null;
      e.inv = 1.3;
      e.frozen = 0;
      e.vx = 0;
      this.banner = { text: "AWAKENED!", sub: "Morgana unleashes her true power", t: 0, dur: 1.8, color: "#ff6d8a" };
      this.screenFlash = 0.9;
      this.flashColor = "#ff2040";
      this.shake = 22;
      this.spawn(2, e.x, GROUND - 120, 0, 0, 0.9, 420, "#ff3b4e");
      this.spawn(2, e.x, GROUND - 120, 0, 0, 1.2, 300, "#ffb0b8");
      sfx("boom");
      return true;
    }
    const heavyArmor = e.def!.armor && (e.st === "wind" || e.st === "act");
    const stunTime = o.stun ?? 0;
    if (stunTime > 0 && e.armorT <= 0 && !heavyArmor) {
      e.st = "hurt";
      e.t = 0;
      e.dur = stunTime;
      e.atk = null;
      e.vx = dir * (o.kb ?? 0) * (e.def!.armor ? 0.5 : 1);
      if (o.heavy) e.vy = Math.max(e.vy, 260);
      if (stunTime >= 0.9) e.frozen = Math.max(e.frozen, stunTime);
      e.alpha = 1;
    } else if (o.kb) {
      e.vx += dir * o.kb * 0.15;
    }
    return true;
  }

  private hurtPlayer(dmg: number, fromX: number, kb: number, stun: number) {
    const p = this.player;
    if (p.inv > 0 || p.hp <= 0 || this.phase !== "fight") return;
    if (p.st === "ult" || p.st === "skill" || p.st === "dash") return;
    const d = Math.max(1, Math.round(dmg * rand(0.9, 1.1)));
    p.hp -= d;
    p.flash = 0.15;
    p.inv = 0.75;
    p.ult = Math.min(100, p.ult + 4);
    const dir = sign(p.x - fromX);
    this.spawn(5, p.x, GROUND - p.y - 270, rand(-20, 20), -100, 0.9, 36, "#ff5470", 0, 0, String(d));
    this.impact(p.x, GROUND - p.y - 140, "#ff9aa8", true);
    this.shake = Math.max(this.shake, 13);
    this.hitstop = Math.max(this.hitstop, 0.06);
    this.combo = 0;
    sfx("hurt");
    if (p.hp <= 0) {
      p.hp = 0;
      p.st = "dead";
      p.t = 0;
      p.vx = dir * 500;
      p.vy = 500;
      sfx("ko");
      return;
    }
    p.st = "hurt";
    p.t = 0;
    p.dur = stun;
    p.vx = dir * kb;
    p.queued = false;
  }

  private shoot(p: Partial<Proj> & Pick<Proj, "kind" | "x" | "h" | "vx" | "vh" | "r" | "dmg" | "side" | "life" | "color">) {
    this.projs.push({ pierce: false, kb: 0, stun: 0, tx: 0, rot: 0, tr: 0, hit: new Set(), ...p } as Proj);
  }

  private updateProjs(dt: number) {
    const pl = this.player;
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const q = this.projs[i];
      q.x += q.vx * dt;
      q.h += q.vh * dt;
      q.life -= dt;
      q.tr -= dt;
      let dead = q.life <= 0 || q.x < -200 || q.x > W + 200;
      const sy = GROUND - q.h;
      if (q.tr <= 0) {
        q.tr = q.kind === "meteor" ? 0.02 : 0.03;
        if (q.kind === "bolt" || q.kind === "lance") this.spawn(1, q.x, sy, rand(-40, 40), rand(-40, 40), 0.25, q.r * 0.5, q.color);
        else if (q.kind === "meteor") this.spawn(1, q.x + rand(-20, 20), sy + rand(-20, 20), rand(60, 160), rand(-80, 80), 0.3, rand(7, 16), q.color);
        else if (q.kind === "orb") this.spawn(1, q.x, sy, rand(-30, 30), rand(-30, 30), 0.3, 14, "#ff5a6e");
        else if (q.kind === "wave") this.spawn(0, q.x, GROUND - rand(0, 80), -q.vx * 0.3, rand(-200, -50), 0.3, 3, q.color);
      }
      if (q.kind === "orb") {
        // gentle homing
        const dy = pl.y + 100 - q.h;
        q.vh += clamp(dy, -1, 1) * 120 * dt;
      }
      if (q.kind === "meteor") {
        if (q.h <= 0 || dead) {
          this.explode(q);
          this.projs.splice(i, 1);
          continue;
        }
      } else if (q.side === "p") {
        for (const e of this.enemies) {
          if (e.hp <= 0 || q.hit.has(e)) continue;
          if (Math.abs(q.x - e.x) < q.r + 38 * e.scale && q.h > e.y - q.r && q.h < e.y + 280 * e.scale + q.r) {
            q.hit.add(e);
            this.hurtEnemy(e, q.dmg, { kb: q.kb, stun: q.stun, from: sign(q.vx), heavy: q.kind === "lance" || q.r > 30 });
            this.spawn(2, q.x, sy, 0, 0, 0.3, q.r * 2, q.color);
            if (!q.pierce) {
              dead = true;
              break;
            }
          }
        }
      } else {
        // enemy projectile vs player
        const dx = Math.abs(q.x - pl.x);
        const bodyY = pl.y + 95;
        const hitGround = q.kind === "wave" ? pl.y < 75 : Math.abs(q.h - bodyY) < q.r + 95;
        if (dx < q.r + 34 && hitGround) {
          if (pl.inv <= 0 && pl.st !== "dash" && pl.st !== "ult" && pl.st !== "skill") {
            this.hurtPlayer(q.dmg, q.x, 380, 0.3);
            if (q.kind !== "wave") dead = true;
          }
        }
      }
      if (dead) this.projs.splice(i, 1);
    }
  }

  private explode(q: Proj) {
    const x = q.x;
    this.shake = Math.max(this.shake, q.r > 100 ? 22 : 8);
    this.spawn(2, x, GROUND, 0, 0, 0.45, q.r * 2.2, q.color);
    this.spawn(2, x, GROUND - 20, 0, 0, 0.3, q.r * 1.4, "#fff");
    this.spawn(1, x, GROUND - 30, 0, 0, 0.35, q.r * 1.3, q.color);
    const cnt = q.r > 100 ? 26 : 10;
    for (let i = 0; i < cnt; i++) this.spawn(0, x, GROUND - 10, rand(-500, 500), rand(-800, -100), rand(0.3, 0.7), rand(2, 5), i % 2 ? "#fff" : q.color);
    sfx(q.r > 100 ? "boom" : "heavy");
    for (const e of this.enemies) {
      if (e.hp > 0 && Math.abs(e.x - x) < q.r + 40 && e.y < 160) {
        this.hurtEnemy(e, q.dmg, { kb: q.kb, stun: q.stun, from: sign(e.x - x), heavy: q.r > 100 });
      }
    }
  }

  // ------------------------------------------------------------- enemy AI
  private pickAtk(e: Fighter): EnemyAtk {
    const list = e.def!.attacks.filter((a) => !a.phase2 || e.phase2);
    let tot = 0;
    for (const a of list) tot += a.weight;
    let r = Math.random() * tot;
    for (const a of list) {
      r -= a.weight;
      if (r <= 0) return a;
    }
    return list[0];
  }

  private rangeFor(a: EnemyAtk): [number, number] {
    switch (a.type) {
      case "strike": return [0, a.range * 0.9];
      case "dash": return [230, a.range];
      case "throw": return [330, a.range];
      case "slam": return [200, a.range];
      case "orbs": return [380, a.range];
      default: return [160, a.range];
    }
  }

  private updateEnemy(e: Fighter, dt: number) {
    const p = this.player;
    const def = e.def!;
    e.anim += dt;
    e.flash -= dt;
    e.inv -= dt;
    e.armorT -= dt;
    e.hpTrail += (e.hp - e.hpTrail) * Math.min(1, dt * 2.2);
    if (e.hpTrail < e.hp) e.hpTrail = e.hp;
    const speed = def.speed * (e.phase2 ? 1.22 : 1);

    if (e.st === "dead") {
      e.t += dt;
      e.vx *= Math.exp(-3 * dt);
      this.physics(e, dt);
      e.alpha = e.t < 1.4 ? 1 : Math.max(0, 1 - (e.t - 1.4) / 0.8);
      return;
    }
    if (e.frozen > 0) {
      e.frozen -= dt;
      e.vx *= Math.exp(-10 * dt);
      if (e.st === "hurt") {
        e.t += dt;
        if (e.t >= e.dur && e.frozen <= 0) {
          e.st = "idle";
          e.armorT = 0.5;
        }
      }
      if (Math.random() < dt * 12) this.spawn(1, e.x + rand(-50, 50), GROUND - e.y - rand(20, 260), 0, -30, 0.5, rand(3, 6), "#aee6ff");
      this.physics(e, dt);
      return;
    }
    const canAct = this.phase === "fight" && p.hp > 0;
    const dist = Math.abs(p.x - e.x);

    switch (e.st) {
      case "hurt":
        e.t += dt;
        e.vx *= Math.exp(-8 * dt);
        if (e.t >= e.dur) {
          e.st = "idle";
          e.armorT = 0.55;
          e.cd = Math.max(e.cd, 0.3);
        }
        break;
      case "rec":
        e.t += dt;
        e.vx *= Math.exp(-10 * dt);
        e.alpha += (1 - e.alpha) * Math.min(1, dt * 10);
        if (e.t >= e.dur) {
          e.st = "idle";
          e.cd = rand(0.5, 1.1) * (e.phase2 ? 0.65 : 1) * (def.boss ? 0.85 : 1);
        }
        break;
      case "wind": {
        e.t += dt;
        e.vx *= Math.exp(-10 * dt);
        if (e.atk!.type === "teleport") e.alpha = Math.max(0, 1 - e.t / e.dur);
        if (e.t >= e.dur) this.beginAct(e);
        break;
      }
      case "act":
        this.tickAct(e, dt);
        break;
      default: {
        e.face = p.x >= e.x ? 1 : -1;
        if (!e.atk) e.atk = this.pickAtk(e);
        const [mn, mx] = this.rangeFor(e.atk);
        let dir = 0;
        if (canAct) {
          if (dist > mx) dir = 1;
          else if (dist < mn) dir = -1;
        }
        const tv = dir * (p.x >= e.x ? 1 : -1) * speed * (dir < 0 ? 0.85 : 1);
        e.vx += (tv - e.vx) * Math.min(1, dt * 9);
        e.st = Math.abs(e.vx) > 30 ? "run" : "idle";
        e.cd -= dt;
        if (canAct && e.cd <= 0 && dist >= mn - 10 && dist <= mx + 20) {
          const busy = this.enemies.some((o) => o !== e && o.hp > 0 && (o.st === "wind" || o.st === "act"));
          if (!busy) {
            e.st = "wind";
            e.t = 0;
            e.dur = e.atk.wind * (e.phase2 ? 0.8 : 1);
            e.vx = 0;
            e.fired = false;
            sfx("warn");
            if (e.atk.type === "teleport") e.alpha = 1;
          }
        }
      }
    }
    this.physics(e, dt);
  }

  private beginAct(e: Fighter) {
    const a = e.atk!;
    const p = this.player;
    e.st = "act";
    e.t = 0;
    e.fired = false;
    e.hitSet.clear();
    switch (a.type) {
      case "strike": e.dur = 0.45; e.hitAt = 0.12; e.vx = e.face * 260; break;
      case "dash": e.dur = 0.5; e.vx = e.face * 1350; sfx("dash"); break;
      case "throw": e.dur = 0.5; e.hitAt = 0.12; break;
      case "slam": e.dur = 0.8; e.hitAt = 0.28; break;
      case "orbs": e.dur = 0.9; e.hitAt = 0.25; break;
      case "teleport": {
        e.dur = 0.6;
        e.hitAt = 0.2;
        e.x = clamp(p.x - p.face * 120, LEFT, RIGHT);
        if (e.x === LEFT || e.x === RIGHT) e.x = clamp(p.x + p.face * 120, LEFT, RIGHT);
        e.face = p.x >= e.x ? 1 : -1;
        e.alpha = 1;
        this.spawn(2, e.x, GROUND - 120, 0, 0, 0.4, 200, "#ff4060");
        for (let i = 0; i < 12; i++) this.spawn(0, e.x, GROUND - rand(0, 250), rand(-300, 300), rand(-300, 100), 0.4, rand(2, 4), "#ff7a8a");
        break;
      }
    }
  }

  private tickAct(e: Fighter, dt: number) {
    const a = e.atk!;
    const p = this.player;
    const def = e.def!;
    const dmg = def.atk * a.dmg;
    e.t += dt;
    switch (a.type) {
      case "strike":
      case "teleport":
        if (!e.fired && e.t >= e.hitAt) {
          e.fired = true;
          const reach = a.type === "teleport" ? 260 : a.range + 40;
          const dx = (p.x - e.x) * e.face;
          this.spawn(3, e.x + e.face * 90, GROUND - e.y - 140 * e.scale, e.face, 0, 0.22, 170 * e.scale, def.color, e.face > 0 ? -0.6 : Math.PI + 0.6, 0, "");
          sfx("swing");
          if (dx > -40 && dx < reach && Math.abs(p.y - e.y) < 120) this.hurtPlayer(dmg, e.x, 420, 0.32);
          this.shake = Math.max(this.shake, 4);
        }
        e.vx *= Math.exp(-10 * dt);
        break;
      case "dash":
        if (e.t < 0.28) {
          if (Math.random() < 0.7) this.addGhost(e, 0.25);
          const dx = Math.abs(p.x - e.x);
          if (!e.fired && dx < 90 && Math.abs(p.y - e.y) < 110) {
            e.fired = true;
            this.hurtPlayer(dmg, e.x, 460, 0.34);
          }
        } else e.vx *= Math.exp(-14 * dt);
        break;
      case "throw":
        if (!e.fired && e.t >= e.hitAt) {
          e.fired = true;
          const n = e.phase2 ? 3 : 2;
          for (let i = 0; i < n; i++) {
            const ang = (i - (n - 1) / 2) * 0.12;
            const sp = 820;
            this.shoot({ kind: "kunai", x: e.x + e.face * 60, h: e.y + 130 * e.scale, vx: Math.cos(ang) * sp * e.face, vh: Math.sin(ang) * sp, r: 14, dmg, side: "e", life: 1.6, pierce: false, color: "#c88bff", rot: e.face > 0 ? 0 : Math.PI });
          }
          sfx("swing");
        }
        break;
      case "slam":
        if (!e.fired && e.t >= e.hitAt) {
          e.fired = true;
          this.shake = Math.max(this.shake, 14);
          this.spawn(2, e.x + e.face * 100, GROUND, 0, 0, 0.4, 160, def.color);
          for (let i = 0; i < 10; i++) this.spawn(1, e.x + e.face * rand(40, 160), GROUND - 5, rand(-120, 120), rand(-400, -100), 0.45, rand(4, 9), "#fff");
          this.shoot({ kind: "wave", x: e.x + e.face * 120, h: 40, vx: e.face * (def.boss ? 720 : 620), vh: 0, r: 40, dmg, side: "e", life: 1.1, pierce: true, color: def.color });
          sfx("boom");
        }
        break;
      case "orbs":
        if (!e.fired && e.t >= e.hitAt) {
          e.fired = true;
          for (let i = -1; i <= 1; i++) {
            const ang = i * 0.28;
            this.shoot({ kind: "orb", x: e.x + e.face * 70, h: e.y + 160, vx: Math.cos(ang) * 520 * e.face, vh: Math.sin(ang) * 520 - 80, r: 26, dmg, side: "e", life: 2.4, pierce: false, color: "#ff3b4e" });
          }
          this.spawn(2, e.x + e.face * 70, GROUND - e.y - 160, 0, 0, 0.4, 120, "#ff3b4e");
          sfx("magic");
        }
        break;
    }
    if (e.t >= e.dur) {
      e.st = "rec";
      e.t = 0;
      e.dur = a.type === "dash" ? 0.5 : 0.4 + Math.random() * 0.3;
      e.atk = null;
      e.cd = 0;
    }
  }

  private separate() {
    const p = this.player;
    const ghost = p.st === "dash" || p.st === "skill" || p.st === "ult";
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (!ghost && e.y < 60 && p.y < 60) {
        const dx = e.x - p.x;
        const min = 64;
        if (Math.abs(dx) < min) {
          const push = (min - Math.abs(dx)) * 0.5;
          const d = dx === 0 ? 1 : sign(dx);
          e.x = clamp(e.x + d * push, LEFT, RIGHT);
          p.x = clamp(p.x - d * push, LEFT, RIGHT);
        }
      }
      for (const o of this.enemies) {
        if (o === e || o.hp <= 0) continue;
        const dx = o.x - e.x;
        if (Math.abs(dx) < 90 && e.st !== "act" && o.st !== "act") {
          const d = dx === 0 ? 1 : sign(dx);
          o.x = clamp(o.x + d * 1.2, LEFT, RIGHT);
        }
      }
    }
  }

  private ghostTick(p: Fighter, dt: number, every: number) {
    if (this.q >= 2) return;
    if (Math.random() < dt / every / 3) this.addGhost(p, 0.28);
  }

  private updateGhosts(dt: number) {
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].life -= dt;
      if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    }
  }

  // ------------------------------------------------------------- particles
  private spawn(k: number, x: number, y: number, vx: number, vy: number, life: number, s: number, c: string, r = 0, vr = 0, txt = "") {
    const parts = this.parts;
    const cap = this.pcap;
    for (let n = 0; n < cap; n++) {
      this.pi = (this.pi + 1) % cap;
      const p = parts[this.pi];
      if (!p.on) {
        p.on = true;
        p.k = k; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.max = life; p.s = s; p.c = c; p.r = r; p.vr = vr; p.txt = txt;
        return;
      }
    }
  }

  private impact(x: number, y: number, color: string, big: boolean) {
    this.spawn(9, x, y, 0, 0, big ? 0.28 : 0.18, big ? 150 : 90, color, rand(0, 6.28));
    const n = this.q >= 2 ? (big ? 6 : 3) : big ? 14 : 7;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(300, big ? 1100 : 700);
      this.spawn(0, x, y, Math.cos(a) * v, Math.sin(a) * v, rand(0.15, 0.4), rand(2, big ? 5 : 3.5), i % 2 ? "#fff" : color);
    }
    if (big) this.spawn(2, x, y, 0, 0, 0.25, 110, color);
  }

  private petalBurst(x: number, y: number, n: number) {
    const m = this.q >= 2 ? Math.ceil(n / 3) : n;
    for (let i = 0; i < m; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(150, 800);
      this.spawn(4, x, y, Math.cos(a) * v, Math.sin(a) * v - 100, rand(0.6, 1.2), rand(7, 13), Math.random() < 0.5 ? "#ffb3cf" : "#ff7aa6", rand(0, 6), rand(-8, 8));
    }
  }

  private ambient(dt: number) {
    this.ambT += dt;
    const rate = this.q >= 2 ? 0.5 : 1;
    if (this.bgKey === "shrine") {
      while (this.ambT > 0.12 / rate) {
        this.ambT -= 0.12 / rate;
        this.spawn(4, rand(-100, W + 100), -20, rand(-90, -30), rand(60, 120), rand(5, 8), rand(5, 9), Math.random() < 0.5 ? "#ffc2d6" : "#ffffff", rand(0, 6), rand(-3, 3), "amb");
      }
    } else if (this.bgKey === "city") {
      while (this.ambT > 0.035 / rate) {
        this.ambT -= 0.035 / rate;
        this.spawn(6, rand(0, W + 300), -30, -260, 1500, 0.55, rand(14, 26), "rgba(190,220,255,.45)");
      }
    } else {
      while (this.ambT > 0.15 / rate) {
        this.ambT -= 0.15 / rate;
        this.spawn(7, rand(0, W), H + 10, rand(-30, 30), rand(-140, -60), rand(3, 5), rand(2, 4.5), Math.random() < 0.5 ? "#ff9a4a" : "#ff4a5a");
      }
    }
  }

  private updateParts(dt: number) {
    const cap = this.pcap;
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (!p.on) continue;
      if (i >= cap + 60 && p.k !== 5) {
        p.on = false;
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.on = false;
        continue;
      }
      switch (p.k) {
        case 0:
          p.vy += 900 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 1 - 2 * dt;
          break;
        case 4:
          p.vx += Math.sin(p.life * 3 + p.r) * 40 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.r += p.vr * dt;
          if (p.txt !== "amb") {
            p.vy += 500 * dt;
            p.vx *= 1 - 2.2 * dt;
          }
          break;
        case 5:
          p.y += p.vy * dt;
          p.vy *= 1 - 3 * dt;
          p.x += p.vx * dt;
          break;
        default:
          p.x += p.vx * dt;
          p.y += p.vy * dt;
      }
    }
  }

  // ------------------------------------------------------------- render
  // ------------------------------------------------------------- animation
  private animIn(f: Fighter): AnimIn {
    const dh = BASE_H * f.scale;
    return {
      id: f.id,
      isP: f.isP,
      st: f.st,
      t: f.t,
      dur: f.dur,
      hitAt: f.hitAt,
      combo: f.combo,
      atk: f.atk ? f.atk.type : null,
      vx: f.vx,
      vy: f.vy,
      y: f.y,
      face: f.face,
      anim: f.anim,
      jumps: f.jumps,
      flipT: f.flipT,
      phase2: f.phase2,
      victory: f.isP && this.phase === "win" && f.hp > 0,
      dw: (dh * f.spr.w) / f.spr.h,
    };
  }

  private stepAnim(dt: number) {
    const all = [this.player, ...this.enemies];
    for (const f of all) {
      const ps = f.ps;
      const { k, z } = solvePose(this.animIn(f), ps.tgt);
      const air = f.y > 3 || f.vy > 1;
      if (dt > 0) {
        if (!f.wasAir && air && f.vy > 300) {
          ps.kick("crouch", 0.2);
          ps.kick("sy", -0.1);
          ps.kick("sx", 0.06);
        }
        if (f.wasAir && !air && f.hp > 0) {
          const amt = clamp(Math.abs(f.lastVy) / 1100, 0.25, 1);
          ps.kick("crouch", 0.24 * amt);
          ps.kick("sx", 0.1 * amt);
          ps.kick("sy", -0.09 * amt);
          f.flipT = -1;
        }
        if (air) f.lastVy = f.vy;
        f.wasAir = air;
        if (f.flipT >= 0) f.flipT += dt;
      }
      const frozen = !f.isP && f.frozen > 0;
      stepPose(ps, frozen ? 0 : dt, k, z);
      // Put a visible dust puff exactly on each alternating foot plant rather than emitting
      // random particles around the fighter. This makes the run cycle read as locomotion.
      const gaitRate = f.id === "knight" ? 10.5 : f.id === "luna" ? 13 : f.id === "rogue" ? 17 : 15;
      const gaitBeat = Math.floor((f.anim * gaitRate) / Math.PI);
      const prevBeat = this.footstepCycle.get(f);
      if (f.st === "run" && f.y <= 1 && !frozen && prevBeat !== undefined && gaitBeat !== prevBeat) {
        const foot = (gaitBeat & 1) ? -1 : 1;
        const fx = f.x + foot * f.face * 17;
        const fy = GROUND - f.y - 3;
        this.spawn(2, fx, fy, 0, 0, 0.22, f.isP ? 25 : 19, f.isP ? "rgba(255,225,245,.55)" : "rgba(210,220,255,.38)");
        this.spawn(1, fx, fy - 2, -f.face * foot * 30, -18, 0.28, 4, "rgba(255,255,255,.6)");
      }
      this.footstepCycle.set(f, gaitBeat);
      this.sampleTrails(f, frozen ? 0 : dt);
    }
  }

  private trailActive(f: Fighter) {
    return f.st === "atk" || f.st === "skill" || f.st === "ult" || f.st === "dash" || (f.st === "act" && f.atk?.type !== "throw" && f.atk?.type !== "orbs");
  }

  private sampleTrails(f: Fighter, dt: number) {
    const lists = [f.trail, f.trail2];
    for (const l of lists) {
      for (const t of l) t.life -= dt;
      while (l.length && l[0].life <= 0) l.shift();
    }
    if (dt <= 0 || !this.trailActive(f)) {
      if (dt > 0) f.trailBreak = true;
      return;
    }
    const sp = f.spr;
    const an = sp.anchors;
    const dh = BASE_H * f.scale;
    const ox = f.x;
    const oy = GROUND - f.y;
    const sample = (list: Trail[], hand: Pt, tip: Pt) => {
      const a = rigPoint(f.ps.cur, sp, dh, f.face, f.native, tip[0], tip[1], f.scale);
      const bx = hand[0] + (tip[0] - hand[0]) * 0.3;
      const by = hand[1] + (tip[1] - hand[1]) * 0.3;
      const b = rigPoint(f.ps.cur, sp, dh, f.face, f.native, bx, by, f.scale);
      list.push({ ax: ox + a.x, ay: oy + a.y, bx: ox + b.x, by: oy + b.y, life: 0.22, brk: f.trailBreak });
      if (list.length > 16) list.shift();
    };
    sample(f.trail, an.hand, an.tip);
    if (an.tip2 && an.hand2) sample(f.trail2, an.hand2, an.tip2);
    f.trailBreak = false;
  }

  private addGhost(f: Fighter, life: number) {
    if (this.ghosts.length >= 7) return;
    this.ghosts.push({ x: f.x, y: f.y, face: f.face, spr: f.spr, native: f.native, scale: f.scale, life, max: life, pose: { ...f.ps.cur } });
  }

  // ------------------------------------------------------------- render
  private render(raw: number) {
    const c = this.ctx;
    const s = this.s;
    const frozenWorld = this.paused || this.hitstop > 0 || !!this.cutin;
    this.stepAnim(frozenWorld ? 0 : raw * this.timeScale);
    if (!this.paused) this.clock += raw;
    const T = this.clock;

    c.setTransform(s, 0, 0, s, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";

    const sh = this.shake;
    const shx = sh ? rand(-sh, sh) : 0;
    const shy = sh ? rand(-sh, sh) * 0.6 : 0;
    const cam = this.cam;
    c.save();
    c.translate(W / 2 + shx, H / 2 + shy);
    c.scale(cam.zoom, cam.zoom);
    const co = clamp((cam.x - W / 2) * 0.9, -130, 130);
    c.translate(-(W / 2 + co), -H / 2);

    // background (oversized so camera never reveals edges)
    const bg = backgrounds[this.bgKey];
    const bw = W * 1.3;
    const bh = Math.max(H * 1.12, bw * (bg.naturalHeight / bg.naturalWidth));
    c.drawImage(bg, W / 2 - bw / 2 + co * 0.3, H - bh + (bh - H) * 0.4, bw, bh);
    this.scene.back(c, T, co, GROUND, this.lighter);
    if (this.dim > 0.01) {
      c.fillStyle = `rgba(8,0,24,${0.55 * this.dim})`;
      c.fillRect(-300, -200, W + 600, H + 400);
    }

    // rune circles + shadows + reflections
    if (this.lighter) {
      for (const e of this.enemies) if (e.hp > 0 && e.phase2) this.drawRune(e, "255,60,90", 170, T, 0.55);
      const p = this.player;
      if (this.hero.id === "luna" && (p.st === "ult" || p.st === "skill")) this.drawRune(p, "120,200,255", p.st === "ult" ? 230 : 160, T, Math.min(1, p.t * 4) * 0.85);
    }
    for (const e of this.enemies) if (e.hp > 0 || e.alpha > 0.2) this.shadow(e);
    this.shadow(this.player);
    if (this.lighter) {
      for (const e of this.enemies) if (e.alpha > 0.2) this.drawFighter(e, true, T);
      this.drawFighter(this.player, true, T);
    }

    for (const g of this.ghosts) this.drawGhost(g, T);

    // fighters (boss behind player)
    for (const e of this.enemies) if (e.alpha > 0.01) this.drawFighter(e, false, T);
    this.drawFighter(this.player, false, T);
    this.drawTrails();

    for (const e of this.enemies) if (e.st === "wind") this.drawTelegraph(e);

    this.drawProjs();
    this.drawParts(false);
    this.drawParts(true);
    this.scene.front(c, T, co, GROUND, this.lighter);
    c.restore();

    // screen-space overlays
    c.setTransform(s, 0, 0, s, 0, 0);
    c.globalAlpha = 1;
    this.scene.grading(c);
    const p2 = this.enemies.some((e) => e.phase2 && e.hp > 0);
    if (p2) {
      const g = c.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 760);
      g.addColorStop(0, "rgba(160,0,30,0)");
      g.addColorStop(1, `rgba(160,0,30,${0.22 + Math.sin(T * 4) * 0.06})`);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    c.drawImage(this.vignette, 0, 0, W, H);
    if (this.q === 0) this.bloomPass();
    if (this.screenFlash > 0.01) {
      c.globalAlpha = Math.min(1, this.screenFlash);
      c.fillStyle = this.flashColor;
      c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
    }
    this.drawHUD();
    if (this.phase === "intro") this.drawIntroCards();
    if (this.cutin) this.drawCutin();
    this.drawBanner();
    if (this.paused) {
      c.fillStyle = "rgba(10,0,30,.62)";
      c.fillRect(0, 0, W, H);
    }
  }

  private bloomPass() {
    const c = this.ctx;
    const a = this.bloomA.getContext("2d")!;
    const b = this.bloomB.getContext("2d")!;
    a.drawImage(this.canvas, 0, 0, this.canvas.width, this.canvas.height, 0, 0, 480, 270);
    b.drawImage(this.bloomA, 0, 0, 480, 270, 0, 0, 240, 135);
    c.save();
    c.globalCompositeOperation = "screen";
    c.globalAlpha = 0.26;
    c.drawImage(this.bloomB, 0, 0, W, H);
    c.restore();
  }

  private shadow(f: Fighter) {
    const c = this.ctx;
    const k = Math.max(0.25, 1 - f.y / 380);
    const dead = f.st === "dead" ? 1.5 : 1;
    const r = 86 * f.scale * k * dead;
    c.save();
    c.globalAlpha = 0.5 * k * Math.min(1, f.alpha);
    c.translate(f.x, GROUND + 8);
    c.scale(1, 0.2);
    const g = c.createRadialGradient(0, 0, 2, 0, 0, r);
    g.addColorStop(0, "rgba(0,0,0,.95)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  private drawRune(f: Fighter, col: string, r: number, T: number, alpha: number) {
    const c = this.ctx;
    c.save();
    c.translate(f.x, GROUND + 6);
    c.scale(1, 0.24);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = alpha;
    c.strokeStyle = `rgba(${col},.9)`;
    c.fillStyle = `rgba(${col},.12)`;
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, 0, r, 0, 6.3);
    c.fill();
    c.stroke();
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, r * 0.82, 0, 6.3);
    c.stroke();
    c.rotate(T * 0.9);
    c.fillStyle = `rgba(${col},.85)`;
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      c.fillRect(r * 0.86, -4, r * 0.1, 8);
    }
    c.lineWidth = 3;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 4;
      const x = Math.cos(a) * r * 0.78;
      const y = Math.sin(a) * r * 0.78;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
    c.stroke();
    c.restore();
  }

  private drawGhost(g: Ghost, T: number) {
    const c = this.ctx;
    const dh = BASE_H * g.scale;
    const k = g.life / g.max;
    c.save();
    c.globalCompositeOperation = this.lighter ? "lighter" : "source-over";
    c.translate(g.x + g.face * g.pose.ox * g.scale, GROUND - g.y + g.pose.oy * g.scale);
    c.translate(0, -PIVOT_V * dh);
    c.rotate(g.pose.rot * g.face);
    c.translate(0, PIVOT_V * dh);
    c.scale(g.face * g.native, 1);
    drawRig(c, g.spr.rim, g.spr, dh, g.pose, { fwd: g.native, strips: 18, time: T, alpha: k * 0.5 });
    c.restore();
  }

  private drawFighter(f: Fighter, reflect: boolean, T: number) {
    const c = this.ctx;
    const sp = f.spr;
    const dh = BASE_H * f.scale;
    const dw = (dh * sp.w) / sp.h;
    const P = f.ps.cur;
    const kk = f.scale;
    let alpha = f.alpha;
    if (f.isP && f.inv > 0 && f.st !== "dash" && f.st !== "ult" && f.st !== "skill") alpha *= Math.sin(f.inv * 50) > 0 ? 1 : 0.55;
    if (f.st === "dead" && f.isP) alpha = 1;
    const strips = this.q >= 2 ? 14 : 26;
    const jx = f.jx;
    const jy = f.jy;

    if (reflect) {
      if (f.y > 220 || alpha < 0.2) return;
      c.save();
      c.translate(f.x + jx + f.face * P.ox * kk, GROUND + f.y + 4 - P.oy * kk - jy);
      c.scale(1, -1);
      c.translate(0, -PIVOT_V * dh);
      c.rotate(P.rot * f.face);
      c.translate(0, PIVOT_V * dh);
      if (P.spin) {
        c.translate(0, -0.5 * dh);
        c.rotate(P.spin * f.face);
        c.translate(0, 0.5 * dh);
      }
      c.scale(f.face * f.native, 1);
      drawRig(c, sp.img, sp, dh, P, { fwd: f.native, strips: 10, time: T, alpha: 0.2 * clamp(alpha, 0, 1), fadeBelow: 0.42 });
      c.restore();
      return;
    }

    // boss aura
    if (!f.isP && f.phase2 && f.hp > 0 && this.lighter) {
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 0.28 + Math.sin(f.anim * 6) * 0.08;
      const g = c.createRadialGradient(f.x, GROUND - f.y - 190, 20, f.x, GROUND - f.y - 190, 230);
      g.addColorStop(0, "rgba(255,60,80,.9)");
      g.addColorStop(1, "rgba(255,60,80,0)");
      c.fillStyle = g;
      c.fillRect(f.x - 240, GROUND - f.y - 430, 480, 480);
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = 1;
    }

    c.save();
    c.translate(f.x + jx + f.face * P.ox * kk, GROUND - f.y + P.oy * kk + jy);
    c.translate(0, -PIVOT_V * dh);
    c.rotate(P.rot * f.face);
    c.translate(0, PIVOT_V * dh);
    if (P.spin) {
      c.translate(0, -0.5 * dh);
      c.rotate(P.spin * f.face);
      c.translate(0, 0.5 * dh);
    }
    c.scale(f.face * f.native, 1);

    // coloured glow halo (character "presence")
    if (this.lighter && f.hp > 0) {
      let ga = f.isP ? 0.3 + Math.sin(f.anim * 2.2) * 0.07 : 0.2 + Math.sin(f.anim * 2.2) * 0.05;
      if (f.st === "ult") ga = 0.85;
      else if (f.st === "skill" || f.st === "dash") ga = 0.6;
      else if (f.st === "wind") ga = 0.4 + Math.abs(Math.sin(f.t * 22)) * 0.5;
      const pad = (HALO_PAD * dh) / sp.h;
      c.save();
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = clamp(alpha, 0, 1) * clamp(ga, 0, 1);
      c.scale(P.sx, P.sy);
      c.drawImage(sp.halo, -sp.ax * dw - pad, -dh - pad, dw + pad * 2, dh + pad * 2);
      c.restore();
    }

    drawRig(c, sp.img, sp, dh, P, { fwd: f.native, strips, time: T, alpha: clamp(alpha, 0, 1) });

    // hit flash / telegraph tint
    const fl = f.flash > 0 ? Math.min(1, f.flash / 0.08) * 0.65 : 0;
    if (fl > 0) drawRig(c, sp.flash, sp, dh, P, { fwd: f.native, strips, time: T, alpha: clamp(alpha, 0, 1) * fl });
    let tint = 0;
    if (f.st === "wind") tint = Math.abs(Math.sin(f.t * 24)) * 0.5;
    if (f.frozen > 0 && !f.isP) tint = Math.max(tint, 0.32);
    if (tint > 0) {
      const col = f.frozen > 0 && f.st !== "wind" ? sp.flash : sp.rim;
      drawRig(c, col, sp, dh, P, { fwd: f.native, strips, time: T, alpha: clamp(alpha, 0, 1) * tint });
    }
    c.restore();
    c.globalAlpha = 1;

    // weapon / focus glows that follow the posed art
    if (this.lighter && f.hp > 0) this.drawFocusFx(f, dh, T);

    // warning mark
    if (f.st === "wind") {
      c.font = "900 54px 'Russo One', sans-serif";
      c.textAlign = "center";
      c.lineWidth = 6;
      c.strokeStyle = "#300";
      c.fillStyle = "#ff3b4e";
      const yy = GROUND - f.y - dh - 18 - Math.abs(Math.sin(f.t * 18)) * 8 + P.oy * kk;
      c.strokeText("!", f.x, yy);
      c.fillText("!", f.x, yy);
    }
  }

  /** glints on the crystal / blades etc. that follow the animated pose */
  private drawFocusFx(f: Fighter, dh: number, T: number) {
    const c = this.ctx;
    const sp = f.spr;
    const an = sp.anchors;
    const ox = f.x;
    const oy = GROUND - f.y;
    const glow = (pt: Pt, r: number, rgb: string, a: number) => {
      const q = rigPoint(f.ps.cur, sp, dh, f.face, f.native, pt[0], pt[1], f.scale);
      const x = ox + q.x;
      const y = oy + q.y;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${rgb},${a})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
      return { x, y };
    };
    c.save();
    c.globalCompositeOperation = "lighter";
    const pulse = 0.75 + Math.sin(T * 5 + f.anim) * 0.25;
    const charge = f.st === "skill" || f.st === "ult" || f.st === "wind" ? 1.8 : 1;
    switch (f.id) {
      case "luna": {
        const q = glow(an.tip, 56 * charge, "140,220,255", 0.6 * pulse);
        if (Math.random() < 0.18) this.spawn(1, q.x + rand(-14, 14), q.y + rand(-14, 14), rand(-20, 20), rand(-60, -20), 0.6, rand(2, 4), "#bfeaff");
        break;
      }
      case "sakura": {
        const a = f.st === "atk" || f.st === "skill" || f.st === "ult" ? 1 : 0.35;
        glow(an.tip, 46, "255,170,205", 0.5 * a);
        glow(an.hand, 34, "255,200,220", 0.32 * a);
        if (Math.random() < 0.1) {
          const q = rigPoint(f.ps.cur, sp, dh, f.face, f.native, an.tip[0] - 0.12, an.tip[1] + 0.06, f.scale);
          this.spawn(4, ox + q.x, oy + q.y, rand(-30, 30), rand(10, 40), 1.1, rand(5, 8), "#ffc2d6", rand(0, 6), rand(-4, 4));
        }
        break;
      }
      case "rogue":
        glow(an.tip, 34, "200,140,255", 0.4 * pulse);
        if (an.tip2) glow(an.tip2, 34, "200,140,255", 0.4 * pulse);
        if (Math.random() < 0.2) {
          const q = rigPoint(f.ps.cur, sp, dh, f.face, f.native, 0.45, 0.62, f.scale);
          this.spawn(1, ox + q.x + rand(-30, 30), oy + q.y + rand(-30, 30), rand(-20, 20), rand(-40, -10), 0.7, rand(3, 6), "#7a3cc2");
        }
        break;
      case "knight":
        glow(an.tip, 52, "120,255,235", 0.45 * pulse * charge);
        glow(an.core, 60, "110,255,230", 0.12 * pulse);
        break;
      case "boss": {
        glow(an.tip, 60, "255,60,80", 0.5 * pulse * charge);
        glow(an.head, 36, "255,80,100", 0.22 * pulse);
        if (Math.random() < 0.3) this.spawn(7, ox + rand(-90, 90), oy - rand(60, 330), rand(-20, 20), rand(-90, -40), rand(1, 1.8), rand(2, 4), "#ff4a5a");
        break;
      }
    }
    c.restore();
  }

  private drawTrails() {
    const c = this.ctx;
    const all = [this.player, ...this.enemies];
    c.save();
    c.globalCompositeOperation = this.lighter ? "lighter" : "source-over";
    for (const f of all) {
      const col = TRAIL_COL[f.id];
      for (const list of [f.trail, f.trail2]) {
        if (list.length < 2) continue;
        for (let i = 1; i < list.length; i++) {
          const a = list[i - 1];
          const b = list[i];
          if (b.brk) continue;
          const k = clamp(b.life / 0.22, 0, 1);
          c.globalAlpha = k * 0.85;
          const g = c.createLinearGradient(b.bx, b.by, b.ax, b.ay);
          g.addColorStop(0, "rgba(255,255,255,0)");
          g.addColorStop(0.55, col);
          g.addColorStop(1, "#ffffff");
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(a.bx, a.by);
          c.lineTo(a.ax, a.ay);
          c.lineTo(b.ax, b.ay);
          c.lineTo(b.bx, b.by);
          c.closePath();
          c.fill();
        }
      }
    }
    c.restore();
    c.globalAlpha = 1;
  }

  private drawTelegraph(e: Fighter) {
    const c = this.ctx;
    const a = e.atk;
    if (!a) return;
    const k = Math.min(1, e.t / e.dur);
    let len = 0;
    if (a.type === "strike") len = a.range + 40;
    else if (a.type === "dash") len = 700;
    else if (a.type === "slam") len = 800;
    else if (a.type === "teleport") return;
    else return;
    c.globalAlpha = 0.14 + k * 0.22 + Math.abs(Math.sin(e.t * 20)) * 0.1;
    const g = c.createLinearGradient(e.x, 0, e.x + e.face * len, 0);
    g.addColorStop(0, "rgba(255,40,70,.9)");
    g.addColorStop(1, "rgba(255,40,70,0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(e.x, GROUND - 4);
    c.lineTo(e.x + e.face * len, GROUND - 4);
    c.lineTo(e.x + e.face * len * 0.9, GROUND + 22);
    c.lineTo(e.x, GROUND + 22);
    c.fill();
    c.globalAlpha = 1;
  }

  private drawProjs() {
    const c = this.ctx;
    for (const q of this.projs) {
      const y = GROUND - q.h;
      c.save();
      c.translate(q.x, y);
      switch (q.kind) {
        case "bolt": {
          c.globalCompositeOperation = this.lighter ? "lighter" : "source-over";
          c.fillStyle = "rgba(120,200,255,.35)";
          c.beginPath();
          c.arc(0, 0, q.r * 1.7, 0, 6.3);
          c.fill();
          c.globalCompositeOperation = "source-over";
          c.fillStyle = q.color;
          c.beginPath();
          c.arc(0, 0, q.r, 0, 6.3);
          c.fill();
          c.fillStyle = "#fff";
          c.beginPath();
          c.arc(0, 0, q.r * 0.55, 0, 6.3);
          c.fill();
          break;
        }
        case "lance": {
          const d = sign(q.vx);
          c.scale(d, 1);
          const g = c.createLinearGradient(-200, 0, 120, 0);
          g.addColorStop(0, "rgba(120,200,255,0)");
          g.addColorStop(0.6, "rgba(160,225,255,.8)");
          g.addColorStop(1, "#fff");
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(120, 0);
          c.lineTo(20, -q.r * 0.8);
          c.lineTo(-210, -q.r * 0.2);
          c.lineTo(-210, q.r * 0.2);
          c.lineTo(20, q.r * 0.8);
          c.closePath();
          c.fill();
          c.fillStyle = "#fff";
          c.beginPath();
          c.moveTo(120, 0);
          c.lineTo(10, -q.r * 0.25);
          c.lineTo(-100, 0);
          c.lineTo(10, q.r * 0.25);
          c.fill();
          break;
        }
        case "kunai": {
          c.rotate(Math.atan2(q.vh * -1, q.vx));
          c.rotate(0);
          c.fillStyle = "rgba(190,120,255,.5)";
          c.beginPath();
          c.arc(0, 0, 22, 0, 6.3);
          c.fill();
          c.fillStyle = "#e6e6f5";
          c.beginPath();
          c.moveTo(28, 0);
          c.lineTo(-10, -8);
          c.lineTo(-10, 8);
          c.closePath();
          c.fill();
          c.fillStyle = "#4b2a77";
          c.fillRect(-22, -3, 14, 6);
          break;
        }
        case "wave": {
          const d = sign(q.vx);
          c.scale(d, 1);
          const g = c.createLinearGradient(-90, 0, 40, 0);
          g.addColorStop(0, "rgba(255,255,255,0)");
          g.addColorStop(1, q.color);
          c.fillStyle = g;
          c.globalAlpha = 0.9;
          c.beginPath();
          c.moveTo(40, 0);
          c.lineTo(-10, -90);
          c.lineTo(-90, 0);
          c.closePath();
          c.fill();
          c.fillStyle = "#fff";
          c.globalAlpha = 0.85;
          c.beginPath();
          c.moveTo(34, 0);
          c.lineTo(0, -40);
          c.lineTo(-40, 0);
          c.closePath();
          c.fill();
          break;
        }
        case "orb": {
          c.globalCompositeOperation = this.lighter ? "lighter" : "source-over";
          c.fillStyle = "rgba(255,40,70,.4)";
          c.beginPath();
          c.arc(0, 0, q.r * 1.8, 0, 6.3);
          c.fill();
          c.globalCompositeOperation = "source-over";
          c.fillStyle = "#3a0010";
          c.beginPath();
          c.arc(0, 0, q.r, 0, 6.3);
          c.fill();
          c.strokeStyle = "#ff3b4e";
          c.lineWidth = 5;
          c.stroke();
          c.fillStyle = "#ff8a98";
          c.beginPath();
          c.arc(-5, -5, q.r * 0.3, 0, 6.3);
          c.fill();
          break;
        }
        case "meteor": {
          const ang = Math.atan2(-q.vh, q.vx);
          c.rotate(ang);
          const big = q.r > 100;
          c.globalCompositeOperation = this.lighter ? "lighter" : "source-over";
          const g = c.createLinearGradient(0, 0, 340, 0);
          g.addColorStop(0, q.color);
          g.addColorStop(1, "rgba(255,120,40,0)");
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(0, -q.r * 0.5);
          c.lineTo(340 * (big ? 1.5 : 1), 0);
          c.lineTo(0, q.r * 0.5);
          c.fill();
          c.globalCompositeOperation = "source-over";
          c.fillStyle = "#fff";
          c.beginPath();
          c.arc(0, 0, q.r * 0.42, 0, 6.3);
          c.fill();
          c.fillStyle = q.color;
          c.globalAlpha = 0.8;
          c.beginPath();
          c.arc(0, 0, q.r * 0.62, 0, 6.3);
          c.fill();
          break;
        }
      }
      c.restore();
    }
    // meteor landing markers
    for (const q of this.projs) {
      if (q.kind !== "meteor" || q.side !== "p") continue;
      c.globalAlpha = 0.25;
      c.strokeStyle = q.r > 100 ? "#8fd8ff" : "#ffb347";
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(q.tx, GROUND + 8, q.r * 0.9, q.r * 0.2, 0, 0, 6.3);
      c.stroke();
      c.globalAlpha = 1;
    }
  }

  private drawParts(text: boolean) {
    const c = this.ctx;
    const ps = this.parts;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (!p.on) continue;
      const isText = p.k === 5;
      if (isText !== text) continue;
      const t = p.life / p.max;
      switch (p.k) {
        case 0: {
          c.globalAlpha = Math.min(1, t * 1.5);
          c.strokeStyle = p.c;
          c.lineWidth = p.s;
          c.beginPath();
          c.moveTo(p.x, p.y);
          c.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
          c.stroke();
          break;
        }
        case 1:
        case 7: {
          if (this.lighter) c.globalCompositeOperation = "lighter";
          c.globalAlpha = t * (p.k === 7 ? 0.9 : 0.7);
          c.fillStyle = p.c;
          c.beginPath();
          c.arc(p.x, p.y, Math.max(0.5, p.s * (p.k === 7 ? 1 : 0.4 + t * 0.6)), 0, 6.3);
          c.fill();
          c.globalCompositeOperation = "source-over";
          break;
        }
        case 2: {
          const k = 1 - t;
          c.globalAlpha = t;
          c.strokeStyle = p.c;
          c.lineWidth = 10 * t + 1;
          c.beginPath();
          c.arc(p.x, p.y, p.s * (0.15 + k * 0.85), 0, 6.3);
          c.stroke();
          break;
        }
        case 3: {
          const k = 1 - t;
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.r);
          const sc = p.s * (0.7 + k * 0.5);
          c.globalAlpha = Math.min(0.9, t * 2.2);
          const ang = 1.05;
          c.fillStyle = p.c;
          c.beginPath();
          c.arc(0, 0, sc, -ang, ang);
          c.quadraticCurveTo(sc * (0.74 - k * 0.1), 0, sc * Math.cos(-ang), sc * Math.sin(-ang));
          c.fill();
          c.fillStyle = "#fff";
          c.globalAlpha *= 0.9;
          c.beginPath();
          c.arc(0, 0, sc * 0.97, -ang * 0.85, ang * 0.85);
          c.quadraticCurveTo(sc * 0.9, 0, sc * 0.97 * Math.cos(-ang * 0.85), sc * 0.97 * Math.sin(-ang * 0.85));
          c.fill();
          c.restore();
          break;
        }
        case 4: {
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.r);
          c.globalAlpha = Math.min(1, t * 3) * (p.txt === "amb" ? 0.85 : 1);
          c.fillStyle = p.c;
          c.beginPath();
          c.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, 6.3);
          c.fill();
          c.restore();
          break;
        }
        case 5: {
          const pop = Math.min(1, (1 - t) * 8);
          const sc = 0.6 + pop * 0.4 + (1 - t) * 0.0;
          c.globalAlpha = Math.min(1, t * 2.5);
          c.font = `italic 900 ${Math.round(p.s * sc)}px 'Russo One', Impact, sans-serif`;
          c.textAlign = "center";
          c.lineWidth = 6;
          c.strokeStyle = "rgba(30,0,40,.9)";
          c.strokeText(p.txt, p.x, p.y);
          c.fillStyle = p.c;
          c.fillText(p.txt, p.x, p.y);
          break;
        }
        case 6: {
          c.globalAlpha = 0.5;
          c.strokeStyle = p.c;
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(p.x, p.y);
          c.lineTo(p.x + 260 * 0.016 * (p.s / 14), p.y - 1500 * 0.016 * (p.s / 14));
          c.stroke();
          break;
        }
        case 9: {
          const k = 1 - t;
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.r);
          c.globalAlpha = t;
          c.fillStyle = p.c;
          const n = 8;
          const len = p.s * (0.35 + k * 0.65);
          for (let j = 0; j < n; j++) {
            const a = (j / n) * Math.PI * 2;
            const L = len * (j % 2 ? 0.55 : 1);
            c.beginPath();
            c.moveTo(Math.cos(a - 0.12) * 8, Math.sin(a - 0.12) * 8);
            c.lineTo(Math.cos(a) * L, Math.sin(a) * L);
            c.lineTo(Math.cos(a + 0.12) * 8, Math.sin(a + 0.12) * 8);
            c.fill();
          }
          c.fillStyle = "#fff";
          c.beginPath();
          c.arc(0, 0, 18 * t + 4, 0, 6.3);
          c.fill();
          c.restore();
          break;
        }
      }
    }
    c.globalAlpha = 1;
  }

  // ------------------------------------------------------------- HUD
  private para(x: number, y: number, w: number, h: number, skew: number) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(x + skew, y);
    c.lineTo(x + w + skew, y);
    c.lineTo(x + w, y + h);
    c.lineTo(x, y + h);
    c.closePath();
  }

  private bar(x: number, y: number, w: number, h: number, pct: number, trail: number, c1: string, c2: string, flip: boolean, ticks = 0) {
    const c = this.ctx;
    const skew = flip ? -h * 0.5 : h * 0.5;
    pct = clamp(pct, 0, 1);
    trail = clamp(trail, 0, 1);
    // frame
    c.fillStyle = "rgba(8,2,20,.82)";
    this.para(x - 4, y - 4, w + 8, h + 8, skew);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,.35)";
    c.lineWidth = 2;
    c.stroke();
    const fx = (p: number) => (flip ? x + w * (1 - p) : x);
    c.save();
    this.para(x, y, w, h, skew);
    c.clip();
    c.fillStyle = "rgba(255,255,255,.08)";
    c.fillRect(x - 20, y, w + 60, h);
    if (trail > pct) {
      c.fillStyle = "#fff2a8";
      c.fillRect(fx(trail), y, w * trail, h);
    }
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, c2);
    g.addColorStop(1, c1);
    c.fillStyle = g;
    c.fillRect(fx(pct), y, w * pct, h);
    c.fillStyle = "rgba(255,255,255,.3)";
    c.fillRect(fx(pct), y, w * pct, h * 0.38);
    if (pct > 0.02) {
      // moving sheen
      const sx = (this.clock * 160) % (w + 120) - 60;
      const sg = c.createLinearGradient(x + sx, 0, x + sx + 60, 0);
      sg.addColorStop(0, "rgba(255,255,255,0)");
      sg.addColorStop(0.5, "rgba(255,255,255,.28)");
      sg.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = sg;
      c.fillRect(flip ? x + w - sx - 60 : x + sx, y, 60, h);
    }
    if (ticks) {
      c.fillStyle = "rgba(8,2,20,.55)";
      for (let i = 1; i < ticks; i++) c.fillRect(x + (w * i) / ticks - 1, y, 2, h);
    }
    c.restore();
  }

  private portrait(f: Fighter, cx: number, cy: number, r: number, color: string, ring = -1) {
    const c = this.ctx;
    c.save();
    c.beginPath();
    c.arc(cx, cy, r, 0, 6.3);
    const g = c.createLinearGradient(cx, cy - r, cx, cy + r);
    g.addColorStop(0, "#4a2d82");
    g.addColorStop(1, "#150a2c");
    c.fillStyle = g;
    c.fill();
    c.clip();
    const hurt = f.flash > 0 ? 1 : 0;
    c.drawImage(f.spr.head, cx - r * 1.05, cy - r * 1.02, r * 2.1, r * 2.1);
    if (hurt) {
      c.globalAlpha = 0.45;
      c.fillStyle = "#ff3b4e";
      c.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    c.restore();
    c.lineWidth = 6;
    c.strokeStyle = color;
    c.beginPath();
    c.arc(cx, cy, r, 0, 6.3);
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.beginPath();
    c.arc(cx, cy, r + 5, 0, 6.3);
    c.stroke();
    if (ring >= 0) {
      const R = r + 13;
      c.lineCap = "round";
      c.lineWidth = 9;
      c.strokeStyle = "rgba(255,255,255,.16)";
      c.beginPath();
      c.arc(cx, cy, R, 0, 6.3);
      c.stroke();
      if (ring > 0.005) {
        const full = ring >= 1;
        c.save();
        if (full) {
          c.shadowColor = "#ffd23f";
          c.shadowBlur = 14 + Math.sin(this.clock * 8) * 6;
        }
        const gg = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
        gg.addColorStop(0, full ? "#fff7a8" : "#ffb02e");
        gg.addColorStop(1, full ? "#ff9a00" : "#ffd23f");
        c.strokeStyle = gg;
        c.beginPath();
        c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ring);
        c.stroke();
        c.restore();
      }
      c.lineCap = "butt";
    }
  }

  private label(t: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = "left", stroke = "rgba(20,0,40,.85)") {
    const c = this.ctx;
    c.font = `700 ${size}px Rajdhani, 'Segoe UI', sans-serif`;
    c.textAlign = align;
    c.lineJoin = "round";
    c.lineWidth = Math.max(3, size / 5);
    c.strokeStyle = stroke;
    c.strokeText(t, x, y);
    c.fillStyle = color;
    c.fillText(t, x, y);
  }

  private plate(x: number, y: number, w: number, h: number, color: string, flip: boolean) {
    const c = this.ctx;
    const skew = flip ? -h * 0.5 : h * 0.5;
    const g = c.createLinearGradient(x, 0, x + w, 0);
    if (flip) {
      g.addColorStop(0, "rgba(10,3,24,0)");
      g.addColorStop(1, color);
    } else {
      g.addColorStop(0, color);
      g.addColorStop(1, "rgba(10,3,24,0)");
    }
    c.fillStyle = g;
    this.para(x, y, w, h, skew);
    c.fill();
  }

  private icon(kind: "atk" | "skill" | "ult" | "dash", x: number, y: number, r: number, color: string) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineCap = "round";
    c.lineWidth = 5;
    if (kind === "atk") {
      c.beginPath();
      c.moveTo(-r * 0.5, r * 0.5);
      c.lineTo(r * 0.55, -r * 0.55);
      c.stroke();
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-r * 0.55, r * 0.05);
      c.lineTo(-r * 0.05, r * 0.55);
      c.stroke();
    } else if (kind === "skill") {
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 ? r * 0.2 : r * 0.62;
        c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
    } else if (kind === "ult") {
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rr = i % 2 ? r * 0.28 : r * 0.68;
        c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
    } else {
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(-r * 0.55 + i * r * 0.28, -r * 0.4);
        c.lineTo(-r * 0.2 + i * r * 0.28, 0);
        c.lineTo(-r * 0.55 + i * r * 0.28, r * 0.4);
        c.stroke();
      }
    }
    c.restore();
  }

  private slot(cx: number, cy: number, r: number, kind: "atk" | "skill" | "ult" | "dash", key: string, name: string, ready: number, color: string) {
    const c = this.ctx;
    const ok = ready >= 1;
    c.save();
    c.globalAlpha = ok ? 1 : 0.88;
    const g = c.createRadialGradient(cx, cy - r * 0.4, 4, cx, cy, r);
    g.addColorStop(0, "rgba(70,40,130,.95)");
    g.addColorStop(1, "rgba(14,5,32,.95)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, r, 0, 6.3);
    c.fill();
    this.icon(kind, cx, cy - 2, r, ok ? "#fff" : "rgba(255,255,255,.45)");
    if (!ok) {
      c.fillStyle = "rgba(5,0,15,.6)";
      c.beginPath();
      c.moveTo(cx, cy);
      c.arc(cx, cy, r - 2, -Math.PI / 2 + Math.PI * 2 * ready, Math.PI * 1.5);
      c.closePath();
      c.fill();
    }
    c.lineWidth = 4;
    c.strokeStyle = ok ? color : "rgba(255,255,255,.3)";
    if (ok && kind === "ult") {
      c.shadowColor = "#ffd23f";
      c.shadowBlur = 14 + Math.sin(this.clock * 8) * 6;
    }
    c.beginPath();
    c.arc(cx, cy, r, 0, 6.3);
    c.stroke();
    c.shadowBlur = 0;
    // key badge
    const bw = key.length > 1 ? 58 : 30;
    c.fillStyle = "rgba(10,3,24,.95)";
    c.beginPath();
    c.roundRect(cx - bw / 2, cy + r - 14, bw, 26, 7);
    c.fill();
    c.strokeStyle = ok ? color : "#777";
    c.lineWidth = 2;
    c.stroke();
    c.restore();
    this.label(key, cx, cy + r + 6, 20, "#fff", "center", "rgba(0,0,0,0)");
    this.label(name, cx, cy - r - 8, 17, ok ? "#fff" : "rgba(255,255,255,.55)", "center");
  }

  /** read-only snapshot used by the on-screen touch buttons */
  getStatus() {
    const p = this.player;
    return {
      skillReady: p.mp >= 30,
      skill: clamp(p.mp / 30, 0, 1),
      mp: p.mp / p.maxMp,
      ult: p.ult / 100,
      dash: clamp(1 - p.dashCd / 0.65, 0, 1),
    };
  }

  private drawHUD() {
    const c = this.ctx;
    const p = this.player;
    const hero = this.hero;
    const T = this.clock;
    c.globalAlpha = 1;

    // ---- player panel
    this.portrait(p, 100, 100, 58, hero.color, p.ult / 100);
    this.plate(184, 20, 380, 38, hero.color, false);
    this.label(hero.name.toUpperCase(), 206, 50, 28, "#fff");
    this.label(`LV ${this.opts.profile.level}`, 520, 50, 24, "#ffe9a8", "right");
    this.bar(184, 70, 400, 30, p.hp / p.maxHp, p.hpTrail / p.maxHp, "#d81b57", "#ff7aa0", false, 10);
    this.label(`${Math.ceil(p.hp)} / ${p.maxHp}`, 392, 94, 22, "#fff", "center");
    this.bar(178, 110, 300, 15, p.mp / p.maxMp, 0, "#1a62d6", "#74c8ff", false);
    this.label("MP", 500, 124, 18, "#9fd8ff");
    if (p.ult >= 100) {
      c.globalAlpha = 0.7 + Math.sin(T * 9) * 0.3;
      this.label(this.opts.touch ? "ULTIMATE READY!" : "ULTIMATE READY!  [L]", 184, 156, 24, "#fff27a");
      c.globalAlpha = 1;
    } else {
      this.label(`ULT ${Math.floor(p.ult)}%`, 184, 154, 19, "rgba(255,230,160,.85)");
    }

    // ---- enemy panels
    this.enemies.forEach((e, i) => {
      const y0 = 20 + i * 104;
      const boss = !!e.def!.boss;
      const w = boss ? 440 : 370;
      const right = W - 184;
      const x = right - w;
      this.plate(x - 40, y0, w + 40, 38, e.def!.color, true);
      this.label(e.def!.name.toUpperCase() + (boss ? "  ·  BOSS" : ""), right - 12, y0 + 30, 26, "#fff", "right");
      this.bar(x, y0 + 50, w, boss ? 32 : 26, e.hp / e.maxHp, e.hpTrail / e.maxHp, boss ? "#8b1030" : "#6a1dc2", boss ? "#ff4a6a" : "#c58bff", true, boss ? 2 : 0);
      if (boss) {
        c.fillStyle = "rgba(255,255,255,.9)";
        c.fillRect(x + w * 0.5 - 1.5, y0 + 44, 3, 44);
      }
      this.label(e.def!.title, right, y0 + (boss ? 108 : 100), 18, "#ffd1e3", "right");
      this.portrait(e, W - 100, y0 + 62, boss ? 60 : 50, e.def!.color);
      if (e.hp <= 0) {
        c.fillStyle = "rgba(10,0,20,.6)";
        c.beginPath();
        c.arc(W - 100, y0 + 62, boss ? 60 : 50, 0, 6.3);
        c.fill();
      }
    });

    // ---- stage / timer pill
    const tm = Math.floor(this.time);
    c.fillStyle = "rgba(10,3,24,.78)";
    this.para(W / 2 - 120, 14, 240, 62, 14);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,.3)";
    c.lineWidth = 2;
    c.stroke();
    this.label(BATTLES[this.opts.battleIndex].name.toUpperCase(), W / 2 + 7, 38, 18, "#ffd9e8", "center");
    this.label(`${Math.floor(tm / 60)}:${String(tm % 60).padStart(2, "0")}`, W / 2 + 7, 68, 30, "#fff", "center");

    // ---- combo
    if (this.combo >= 2) {
      const pop = 1 + this.comboPop * 0.35;
      c.save();
      c.translate(44, 300);
      c.rotate(-0.08);
      c.scale(pop, pop);
      c.font = "italic 900 92px 'Russo One', Impact, sans-serif";
      c.textAlign = "left";
      c.lineWidth = 9;
      c.strokeStyle = "rgba(30,0,50,.9)";
      c.lineJoin = "round";
      c.strokeText(String(this.combo), 0, 0);
      const g = c.createLinearGradient(0, -70, 0, 0);
      g.addColorStop(0, "#fff7a8");
      g.addColorStop(1, "#ff8fb1");
      c.fillStyle = g;
      c.fillText(String(this.combo), 0, 0);
      const tx = 10 + String(this.combo).length * 54;
      c.font = "italic 900 34px 'Russo One', Impact, sans-serif";
      c.strokeText("HITS", tx, 0);
      c.fillStyle = "#fff";
      c.fillText("HITS", tx, 0);
      c.fillStyle = "rgba(255,255,255,.25)";
      c.fillRect(0, 14, 190, 7);
      c.fillStyle = "#ffd23f";
      c.fillRect(0, 14, 190 * clamp(this.comboTimer / 2.2, 0, 1), 7);
      c.restore();
    }

    // ---- skill slots (keyboard play; touch play has real buttons)
    if (!this.opts.touch) {
      const r = 40;
      const y = H - 92;
      const sk = 34 / 34;
      void sk;
      this.slot(70, y, r, "atk", "J", "ATTACK", 1, hero.color);
      this.slot(200, y, r, "skill", "K", "SKILL", clamp(p.mp / 30, 0, 1), hero.color);
      this.slot(330, y, r, "ult", "L", "ULT", clamp(p.ult / 100, 0, 1), "#ffd23f");
      this.slot(460, y, r, "dash", "SPACE", "DASH", clamp(1 - p.dashCd / 0.65, 0, 1), "#6ee7b7");
      if (this.time < 12 && this.phase === "fight") {
        c.globalAlpha = clamp((12 - this.time) / 2, 0, 0.9);
        this.label("A / D  MOVE     W  JUMP (DOUBLE)", W - 40, H - 28, 22, "#fff", "right");
        c.globalAlpha = 1;
      }
    }
  }

  private drawIntroCards() {
    const c = this.ctx;
    const t = this.pt;
    const inK = clamp((t - 0.15) / 0.35, 0, 1);
    const outK = clamp((1.75 - t) / 0.25, 0, 1);
    const e = 1 - Math.pow(1 - inK, 3);
    const a = Math.min(inK, outK);
    if (a <= 0) return;
    c.save();
    c.globalAlpha = a;
    const card = (x: number, y: number, name: string, title: string, f: Fighter, color: string, flip: boolean) => {
      const w = 420;
      const h = 74;
      this.plate(x - (flip ? 20 : 0), y, w + 20, h, color, flip);
      c.fillStyle = "rgba(10,3,24,.55)";
      this.para(x, y, w, h, flip ? -20 : 20);
      c.fill();
      this.portrait(f, flip ? x + w - 48 : x + 52, y + h / 2, 38, color);
      if (flip) {
        this.label(name, x + w - 110, y + 34, 30, "#fff", "right");
        this.label(title, x + w - 110, y + 62, 20, "#ffd9e8", "right");
      } else {
        this.label(name, x + 104, y + 34, 30, "#fff");
        this.label(title, x + 104, y + 62, 20, "#ffd9e8");
      }
    };
    card(-460 + 500 * e, H - 140, this.hero.name.toUpperCase(), this.hero.title, this.player, this.hero.color, false);
    this.enemies.forEach((en, i) => card(W + 40 - 500 * e - 0, H - 140 - i * 88, en.def!.name.toUpperCase(), en.def!.title, en, en.def!.color, true));
    c.restore();
  }

  private drawBanner() {
    const b = this.banner;
    if (!b) return;
    const c = this.ctx;
    const k = b.t / b.dur;
    const inK = Math.min(1, b.t / 0.18);
    const outK = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
    const ease = 1 - Math.pow(1 - inK, 3);
    c.save();
    c.globalAlpha = Math.max(0, outK);
    // band
    c.fillStyle = "rgba(20,5,40,.55)";
    c.save();
    c.translate(W / 2, H / 2 - 40);
    c.transform(1, 0, -0.2, 1, 0, 0);
    c.fillRect(-W / 2 * ease - 40, -78, W * ease + 80, 156);
    c.restore();
    c.translate(W / 2 + (1 - ease) * -300, H / 2 - 30);
    c.rotate(-0.04);
    const size = b.text.length > 7 ? 92 : 118;
    c.font = `italic 900 ${size}px 'Russo One', Impact, sans-serif`;
    c.textAlign = "center";
    c.lineWidth = 12;
    c.strokeStyle = "#2a0a44";
    c.strokeText(b.text, 0, 0);
    const g = c.createLinearGradient(0, -size, 0, 0);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, b.color);
    c.fillStyle = g;
    c.fillText(b.text, 0, 0);
    if (b.sub) {
      c.font = "700 32px Rajdhani, sans-serif";
      c.lineWidth = 5;
      c.strokeStyle = "#2a0a44";
      c.strokeText(b.sub, 0, 48);
      c.fillStyle = "#fff";
      c.fillText(b.sub, 0, 48);
    }
    c.restore();
  }

  private drawCutin() {
    const ci = this.cutin!;
    const c = this.ctx;
    const k = ci.t / ci.dur;
    const slide = k < 0.2 ? 1 - k / 0.2 : k > 0.85 ? (k - 0.85) / 0.15 : 0;
    const hero = this.hero;
    const sp = this.player.spr;
    c.save();
    c.fillStyle = "rgba(10,0,30,.55)";
    c.fillRect(0, 0, W, H);
    // diagonal band
    c.save();
    c.translate(-slide * W, 0);
    c.beginPath();
    c.moveTo(-60, 150);
    c.lineTo(W + 60, 110);
    c.lineTo(W + 60, 560);
    c.lineTo(-60, 600);
    c.closePath();
    const g = c.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, hero.color);
    g.addColorStop(1, "#2a0a55");
    c.fillStyle = g;
    c.fill();
    c.clip();
    // speed lines
    c.strokeStyle = "rgba(255,255,255,.22)";
    c.lineWidth = 3;
    const off = (ci.t * 1800) % 400;
    for (let i = -2; i < 14; i++) {
      const x = i * 130 - off + 400;
      c.beginPath();
      c.moveTo(x, 100);
      c.lineTo(x - 260, 620);
      c.stroke();
    }
    // sprite
    const dh = 980;
    const dw = (dh * sp.w) / sp.h;
    c.drawImage(sp.img, 470 - dw * sp.ax * 0.9, 130 - dh * 0.02, dw, dh);
    c.restore();
    // text
    c.save();
    c.translate(W - 60 + slide * 600, 470);
    c.rotate(-0.05);
    c.textAlign = "right";
    c.font = "italic 900 74px 'Russo One', Impact, sans-serif";
    c.lineWidth = 12;
    c.strokeStyle = "#1d0538";
    c.strokeText(hero.ultName.toUpperCase(), 0, 0);
    const tg = c.createLinearGradient(0, -70, 0, 0);
    tg.addColorStop(0, "#fff");
    tg.addColorStop(1, hero.color2);
    c.fillStyle = tg;
    c.fillText(hero.ultName.toUpperCase(), 0, 0);
    c.font = "700 30px Rajdhani, sans-serif";
    c.lineWidth = 5;
    c.strokeText(hero.name + " — Ultimate Art", 0, 40);
    c.fillStyle = "#fff";
    c.fillText(hero.name + " — Ultimate Art", 0, 40);
    c.restore();
    c.restore();
  }
}
