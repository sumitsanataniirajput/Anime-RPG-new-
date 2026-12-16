import type { ReactNode } from "react";
import { sprites, backgrounds } from "../game/assets";
import { BATTLES, ENEMIES, HEROES, heroStats, xpNeed, type BattleResult, type HeroId, type Profile } from "../game/data";
import { sfx } from "../game/sfx";
import { FullscreenBtn, Petals, Stage, goFullscreen } from "./Stage";

export function Btn({ children, onClick, variant = "pink", className = "", disabled }: { children: ReactNode; onClick?: () => void; variant?: "pink" | "ghost" | "blue" | "gold"; className?: string; disabled?: boolean }) {
  const v = {
    pink: "bg-gradient-to-r from-pink-500 to-rose-500 border-white/50 shadow-[0_6px_24px_rgba(255,60,120,.45)]",
    blue: "bg-gradient-to-r from-sky-500 to-indigo-500 border-white/50 shadow-[0_6px_24px_rgba(60,120,255,.4)]",
    gold: "bg-gradient-to-r from-amber-400 to-orange-500 border-white/60 shadow-[0_6px_24px_rgba(255,170,40,.45)] text-[#2a1000]",
    ghost: "bg-white/10 border-white/30",
  }[variant];
  return (
    <button
      disabled={disabled}
      onClick={() => {
        sfx("ui");
        onClick?.();
      }}
      className={`btn-anime font-display tracking-wider px-9 py-3 text-2xl border-2 disabled:opacity-40 disabled:pointer-events-none ${v} ${className}`}
    >
      <span>{children}</span>
    </button>
  );
}

/** Looping "living" idle for static artwork: breathing, weight shift and a soft glow. */
function Alive({ src, h, left, right, color, delay = 0, flip, opacity = 1, className = "" }: { src: string; h: number; left?: number; right?: number; color: string; delay?: number; flip?: boolean; opacity?: number; className?: string }) {
  return (
    <div className={`absolute bottom-0 ${className}`} style={{ left, right, height: h, opacity, animation: `float-y 6s ease-in-out ${delay}s infinite` }}>
      <img
        src={src}
        alt=""
        draggable={false}
        className="h-full w-auto max-w-none"
        style={{
          transformOrigin: "50% 100%",
          animation: `breathe 3.8s ease-in-out ${delay}s infinite`,
          filter: `drop-shadow(0 0 26px ${color}99) drop-shadow(0 12px 14px rgba(0,0,0,.5))`,
          transform: flip ? "scaleX(-1)" : undefined,
        }}
      />
    </div>
  );
}

export function Loading({ p }: { p: number }) {
  return (
    <Stage bg={<div className="absolute inset-0 bg-gradient-to-b from-[#1a0838] to-[#07020f]" />}>
      <Petals n={10} />
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="font-display italic text-8xl bg-gradient-to-r from-pink-300 to-sky-300 bg-clip-text text-transparent" style={{ filter: "drop-shadow(0 0 24px rgba(255,90,150,.5))" }}>
          ARCANA BLOSSOM
        </div>
        <div className="mt-10 w-[520px] h-4 rounded-full bg-white/10 overflow-hidden border border-white/20">
          <div className="h-full bg-gradient-to-r from-pink-400 to-sky-400 transition-all" style={{ width: `${Math.round(p * 100)}%` }} />
        </div>
        <div className="mt-4 text-xl text-white/60 tracking-[0.4em]">LOADING ASSETS…</div>
      </div>
    </Stage>
  );
}

function Key({ k }: { k: string }) {
  return <b className="inline-block min-w-[30px] text-center rounded-md bg-white/15 border border-white/30 px-1.5 mr-1 text-pink-100">{k}</b>;
}

export function Title({ onStart, best }: { onStart: () => void; best: number }) {
  return (
    <Stage
      bg={
        <>
          <img src={backgrounds.shrine.src} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ animation: "slow-zoom 24s ease-in-out infinite alternate" }} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#12062a] via-[#12062a]/25 to-[#12062a]/60" />
        </>
      }
    >
      <Petals n={18} />
      <Alive src={sprites.luna.url} h={500} left={-40} color="#58b6ff" delay={-1} />
      <Alive src={sprites.sakura.url} h={560} left={170} color="#ff5c8a" delay={-2.4} />
      <Alive src={sprites.rogue.url} h={470} right={230} color="#b46cff" delay={-0.5} opacity={0.95} />
      <Alive src={sprites.boss.url} h={540} right={-10} color="#ff3b4e" delay={-3} />

      <div className="absolute left-0 right-0 top-[40px] text-center anim-fade-up">
        <div className="text-pink-200 tracking-[0.6em] text-xl font-bold mb-1">ANIME FIGHTING RPG</div>
        <h1 className="font-display italic text-[108px] leading-[0.95]" style={{ filter: "drop-shadow(0 0 28px rgba(255,90,150,.65)) drop-shadow(0 6px 0 #4a0f3a)" }}>
          <span className="bg-gradient-to-b from-white to-pink-300 bg-clip-text text-transparent">ARCANA</span>{" "}
          <span className="bg-gradient-to-b from-white to-sky-300 bg-clip-text text-transparent">BLOSSOM</span>
        </h1>
      </div>

      <div className="absolute left-0 right-0 bottom-[44px] flex flex-col items-center">
        <div className="flex gap-5 items-center anim-fade-up" style={{ animationDelay: ".25s" }}>
          <Btn
            onClick={() => {
              goFullscreen();
              onStart();
            }}
            className="!px-20 !py-4 !text-4xl animate-[pulse-glow_2s_infinite]"
          >
            START GAME
          </Btn>
        </div>
        <div className="mt-5 glass rounded-2xl px-7 py-3 text-lg text-white/90 anim-fade-up" style={{ animationDelay: ".4s" }}>
          <Key k="A/D" /> Move <span className="mx-2 text-white/30">|</span>
          <Key k="W" /> Jump ×2 <span className="mx-2 text-white/30">|</span>
          <Key k="J" /> Combo <span className="mx-2 text-white/30">|</span>
          <Key k="K" /> Skill <span className="mx-2 text-white/30">|</span>
          <Key k="L" /> Ultimate <span className="mx-2 text-white/30">|</span>
          <Key k="SPACE" /> Dash
        </div>
        <div className="mt-2 text-base text-white/55 anim-fade-up" style={{ animationDelay: ".5s" }}>
          Touch controls appear automatically on phones &amp; tablets
          {best > 0 && <span className="ml-4 text-amber-200 tracking-widest">★ BEST SCORE {best.toLocaleString()}</span>}
        </div>
      </div>
      <FullscreenBtn className="absolute right-6 top-5 text-base" />
    </Stage>
  );
}

function Stars({ n, color }: { n: number; color: string }) {
  return (
    <div className="flex gap-1.5">
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className="h-3 w-9 -skew-x-12 rounded-sm" style={{ background: i < n ? color : "rgba(255,255,255,.15)", boxShadow: i < n ? `0 0 8px ${color}88` : "none" }} />
      ))}
    </div>
  );
}

function SkillChip({ icon, name, desc, color }: { icon: string; name: string; desc: string; color: string }) {
  return (
    <div className="flex gap-3 items-start">
      <div className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-lg border-2" style={{ borderColor: color, background: `${color}33` }}>
        {icon}
      </div>
      <div className="leading-tight">
        <div className="font-bold text-base leading-tight" style={{ color }}>
          {name}
        </div>
        <div className="text-white/70 text-[13px] leading-tight">{desc}</div>
      </div>
    </div>
  );
}

export function Select({ onPick, onBack }: { onPick: (h: HeroId) => void; onBack: () => void }) {
  const ids = Object.keys(HEROES) as HeroId[];
  return (
    <Stage
      bg={
        <>
          <img src={backgrounds.castle.src} alt="" className="absolute inset-0 w-full h-full object-cover opacity-35" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#10051f]/80 to-[#10051f]/95" />
        </>
      }
    >
      <Petals n={8} />
      <div className="absolute left-8 right-8 top-5 flex items-center justify-between">
        <button onClick={() => { sfx("ui"); onBack(); }} className="text-white/75 hover:text-white text-xl font-bold px-3 py-1 rounded-lg hover:bg-white/10">
          ← BACK
        </button>
        <h2 className="font-display italic text-5xl bg-gradient-to-r from-pink-200 to-sky-200 bg-clip-text text-transparent">CHOOSE YOUR HEROINE</h2>
        <div className="w-24" />
      </div>

      <div className="absolute left-7 right-7 top-[96px] flex gap-6">
        {ids.map((id, idx) => {
          const h = HEROES[id];
          const sp = sprites[id];
          return (
            <div key={id} className="relative flex-1 h-[500px] glass rounded-3xl anim-fade-up group" style={{ animationDelay: `${idx * 0.12}s`, boxShadow: `0 0 50px ${h.color}33`, borderColor: `${h.color}66` }}>
              <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none" style={{ background: `radial-gradient(circle at 22% 45%, ${h.color}77, transparent 60%)` }} />
              <div className="absolute left-[-14px] bottom-0 w-[300px]" style={{ height: 560 }}>
                <img
                  src={sp.url}
                  alt={h.name}
                  draggable={false}
                  className="absolute bottom-0 left-0 h-full w-full object-contain object-bottom transition-transform duration-500 group-hover:scale-105"
                  style={{ filter: `drop-shadow(0 0 20px ${h.color}aa)`, transformOrigin: "50% 100%", animation: `breathe 3.8s ease-in-out ${idx * -1.2}s infinite` }}
                />
              </div>
              <div className="absolute left-[292px] right-5 top-4 bottom-4 flex flex-col">
                <div className="flex items-center gap-2 text-sm tracking-[0.25em] font-bold" style={{ color: h.color2 }}>
                  <span className="px-2 py-0.5 rounded bg-white/10">{h.style.toUpperCase()}</span>
                  <span className="text-white/50">{h.element.toUpperCase()}</span>
                </div>
                <div className="font-display italic text-[40px] leading-none mt-1">{h.name}</div>
                <div className="text-white/75 text-lg leading-tight">{h.title}</div>
                <p className="text-white/70 text-[14px] leading-tight mt-1">{h.lore}</p>
                <div className="text-[13px] text-white/45 mt-1 mb-2">⚔ {h.weapon}</div>
                <div className="grid grid-cols-[84px_1fr] gap-y-1 items-center text-sm font-bold text-white/80 mb-2.5">
                  <span>POWER</span><Stars n={h.rating.power} color={h.color} />
                  <span>SPEED</span><Stars n={h.rating.speed} color={h.color} />
                  <span>RANGE</span><Stars n={h.rating.range} color={h.color} />
                  <span>DEFENSE</span><Stars n={h.rating.defense} color={h.color} />
                </div>
                <div className="space-y-1.5">
                  <SkillChip icon="✦" name={`K · ${h.skillName}`} desc={h.skillDesc} color={h.color2} />
                  <SkillChip icon="✺" name={`L · ${h.ultName}`} desc={h.ultDesc} color="#ffd23f" />
                </div>
                <div className="mt-auto">
                  <Btn onClick={() => onPick(id)} variant={id === "sakura" ? "pink" : "blue"} className="!text-xl !py-2">
                    SELECT {h.name.toUpperCase()}
                  </Btn>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="absolute left-7 right-7 bottom-3 glass rounded-2xl px-6 py-2 flex items-center gap-5">
        <div className="font-display text-lg tracking-wider text-pink-200 shrink-0">FOES AWAIT</div>
        <div className="flex gap-6 flex-1 justify-around">
          {Object.values(ENEMIES).map((e) => (
            <div key={e.id} className="flex items-center gap-3">
              <img src={sprites[e.spr].headUrl} alt="" className="w-12 h-12 rounded-full border-[3px] object-cover bg-black/40" style={{ borderColor: e.color, boxShadow: `0 0 14px ${e.color}88` }} />
              <div className="leading-tight">
                <div className="font-bold text-lg">{e.name}{e.boss ? " ★" : ""}</div>
                <div className="text-sm text-white/60 max-w-[220px]">{e.title}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Stage>
  );
}

const UPS: { key: keyof Profile["up"]; name: string; desc: string; icon: string }[] = [
  { key: "pow", name: "Power", desc: "+10% attack", icon: "⚔️" },
  { key: "vit", name: "Vitality", desc: "+12% max HP", icon: "❤️" },
  { key: "spi", name: "Spirit", desc: "+12 MP, faster regen", icon: "💧" },
  { key: "crt", name: "Precision", desc: "+4% crit, +crit dmg", icon: "✨" },
];

export function UpgradePanel({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const st = heroStats(profile);
  return (
    <div className="glass rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="font-display italic text-2xl">UPGRADE SKILLS</div>
        <div className={`px-4 py-1 rounded-full font-bold text-lg ${profile.points > 0 ? "bg-amber-400 text-black animate-pulse" : "bg-white/10 text-white/60"}`}>{profile.points} points</div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {UPS.map((u) => (
          <div key={u.key} className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
            <div className="text-3xl">{u.icon}</div>
            <div className="flex-1 leading-tight">
              <div className="font-bold text-xl">
                {u.name} <span className="text-pink-300">Lv.{profile.up[u.key]}</span>
              </div>
              <div className="text-[15px] text-white/60">{u.desc}</div>
            </div>
            <button
              disabled={profile.points <= 0}
              onClick={() => {
                sfx("ui");
                onChange({ ...profile, points: profile.points - 1, up: { ...profile.up, [u.key]: profile.up[u.key] + 1 } });
              }}
              className="w-12 h-12 rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 font-bold text-3xl disabled:opacity-30 hover:brightness-110 active:scale-90"
            >
              +
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
        {[
          ["HP", st.maxHp],
          ["MP", st.maxMp],
          ["ATK", Math.round(st.atk)],
          ["CRIT", Math.round(st.crit * 100) + "%"],
        ].map(([k, v]) => (
          <div key={k as string} className="bg-black/30 rounded-lg py-1.5">
            <div className="text-white/50 font-bold text-sm">{k}</div>
            <div className="font-display text-xl">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface ResultInfo {
  r: BattleResult;
  levels: number;
  prevLevel: number;
}

export function Result({ info, profile, onChange, onNext, final, onTitle }: { info: ResultInfo; profile: Profile; onChange: (p: Profile) => void; onNext: () => void; final: boolean; onTitle: () => void }) {
  const { r } = info;
  const next = BATTLES[profile.battle];
  const need = xpNeed(profile.level);
  const h = HEROES[profile.hero];
  return (
    <Stage
      bg={
        <>
          <img src={backgrounds[final ? "castle" : BATTLES[Math.max(0, profile.battle - 1)].bg].src} alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0e0420] via-[#0e0420]/55 to-[#0e0420]/80" />
        </>
      }
    >
      <Petals n={10} />
      <Alive src={sprites[profile.hero].url} h={690} left={-40} color={h.color} />
      <div className="absolute left-[400px] right-8 top-5 bottom-5 flex flex-col justify-center">
        <div className="anim-fade-up">
          <div className="text-lg tracking-[0.5em] text-pink-200 font-bold">{final ? "FINAL BATTLE CLEARED" : "BATTLE CLEARED"}</div>
          <h2 className="font-display italic text-[88px] leading-none bg-gradient-to-b from-white to-amber-300 bg-clip-text text-transparent" style={{ filter: "drop-shadow(0 4px 0 #5a2a00)" }}>
            {final ? "LEGENDARY!" : "VICTORY!"}
          </h2>
        </div>
        <div className="grid grid-cols-4 gap-3 mt-3 anim-fade-up" style={{ animationDelay: ".1s" }}>
          {[
            ["SCORE", r.score.toLocaleString()],
            ["MAX COMBO", r.maxCombo],
            ["TIME", `${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, "0")}`],
            ["DAMAGE", r.dmg.toLocaleString()],
          ].map(([k, v]) => (
            <div key={k as string} className="glass rounded-xl py-2 text-center">
              <div className="text-sm text-white/55 font-bold tracking-wider">{k}</div>
              <div className="font-display text-3xl">{v}</div>
            </div>
          ))}
        </div>
        <div className="glass rounded-xl px-4 py-3 mt-3 anim-fade-up" style={{ animationDelay: ".2s" }}>
          <div className="flex justify-between items-center font-bold text-xl">
            <span>
              {h.name} <span className="text-pink-300">Lv.{profile.level}</span>
              {info.levels > 0 && <span className="ml-3 text-amber-300 animate-pulse">LEVEL UP! +{info.levels * 2} pts</span>}
            </span>
            <span className="text-lg text-sky-200">+{r.xp} XP · {profile.xp} / {need}</span>
          </div>
          <div className="h-3.5 rounded-full bg-white/10 mt-2 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-sky-400 to-pink-400" style={{ width: `${Math.min(100, (profile.xp / need) * 100)}%` }} />
          </div>
        </div>
        <div className="mt-3 anim-fade-up" style={{ animationDelay: ".3s" }}>
          <UpgradePanel profile={profile} onChange={onChange} />
        </div>
        <div className="mt-4 flex items-center gap-5 anim-fade-up" style={{ animationDelay: ".4s" }}>
          {final ? (
            <>
              <Btn onClick={onTitle} variant="gold">
                PLAY AGAIN
              </Btn>
              <div className="text-white/85 text-lg">
                Morgana is defeated and the realm is saved! Total score: <b className="text-amber-300">{profile.score.toLocaleString()}</b>
              </div>
            </>
          ) : (
            <>
              <Btn onClick={onNext}>NEXT: {next.name.toUpperCase()} ▶</Btn>
              <div className="flex items-center gap-2 text-lg text-white/75">
                {next.enemies.map((e, i) => (
                  <img key={i} src={sprites[ENEMIES[e.id].spr].headUrl} className="w-12 h-12 rounded-full border-[3px] object-cover bg-black/40" style={{ borderColor: ENEMIES[e.id].color }} alt="" />
                ))}
                <span className="max-w-[260px] leading-tight">{next.sub}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </Stage>
  );
}

export function Defeat({ info, profile, onChange, onRetry, onTitle }: { info: ResultInfo; profile: Profile; onChange: (p: Profile) => void; onRetry: () => void; onTitle: () => void }) {
  return (
    <Stage
      bg={
        <>
          <img src={backgrounds[BATTLES[profile.battle].bg].src} alt="" className="absolute inset-0 w-full h-full object-cover opacity-30 grayscale" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#12020a] via-[#12020a]/70 to-[#12020a]/85" />
        </>
      }
    >
      <div className="absolute bottom-0 left-[-40px] h-[640px] opacity-60 grayscale-[0.7]">
        <img src={sprites[profile.hero].url} alt="" className="h-full w-auto max-w-none" style={{ filter: "drop-shadow(0 0 20px rgba(255,40,80,.5))" }} />
      </div>
      <div className="absolute left-[420px] right-10 top-6 bottom-6 flex flex-col justify-center">
        <div className="anim-fade-up">
          <h2 className="font-display italic text-[100px] leading-none text-rose-400" style={{ textShadow: "0 0 30px rgba(255,40,80,.6)" }}>
            DEFEATED
          </h2>
          <p className="text-white/75 text-xl mt-1">
            Don't give up! You earned {info.r.xp} XP{info.levels > 0 ? ` and reached Lv.${profile.level}!` : "."} Spend your points and try again.
          </p>
        </div>
        <div className="mt-4 anim-fade-up" style={{ animationDelay: ".15s" }}>
          <UpgradePanel profile={profile} onChange={onChange} />
        </div>
        <div className="mt-6 flex gap-5 anim-fade-up" style={{ animationDelay: ".3s" }}>
          <Btn onClick={onRetry}>RETRY BATTLE</Btn>
          <Btn onClick={onTitle} variant="ghost">
            TITLE
          </Btn>
        </div>
      </div>
    </Stage>
  );
}
