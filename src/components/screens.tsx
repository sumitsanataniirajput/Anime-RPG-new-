import { useMemo, type ReactNode } from "react";
import { sprites, backgrounds } from "../game/assets";
import { BATTLES, ENEMIES, HEROES, heroStats, xpNeed, type BattleResult, type HeroId, type Profile } from "../game/data";
import { sfx } from "../game/sfx";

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
      className={`btn-anime font-display tracking-wider px-8 py-3 text-base sm:text-lg border-2 disabled:opacity-40 disabled:pointer-events-none ${v} ${className}`}
    >
      <span>{children}</span>
    </button>
  );
}

function Petals({ n = 14 }: { n?: number }) {
  const items = useMemo(
    () => Array.from({ length: n }, (_, i) => ({ left: Math.random() * 130, d: 7 + Math.random() * 7, delay: -Math.random() * 14, s: 0.7 + Math.random() * 0.9, i })),
    [n]
  );
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {items.map((p) => (
        <span key={p.i} className="petal" style={{ left: `${p.left}%`, animationDuration: `${p.d}s`, animationDelay: `${p.delay}s`, transform: `scale(${p.s})` }} />
      ))}
    </div>
  );
}

export function Loading({ p }: { p: number }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#1a0838] to-[#07020f]">
      <div className="font-display text-4xl sm:text-5xl bg-gradient-to-r from-pink-300 to-sky-300 bg-clip-text text-transparent">ARCANA BLOSSOM</div>
      <div className="mt-6 w-64 sm:w-96 h-3 rounded-full bg-white/10 overflow-hidden border border-white/20">
        <div className="h-full bg-gradient-to-r from-pink-400 to-sky-400 transition-all" style={{ width: `${Math.round(p * 100)}%` }} />
      </div>
      <div className="mt-3 text-sm text-white/60 tracking-widest">LOADING ASSETS…</div>
    </div>
  );
}

export function Title({ onStart, best }: { onStart: () => void; best: number }) {
  return (
    <div className="fixed inset-0 overflow-hidden bg-black">
      <img src={backgrounds.shrine.src} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ animation: "slow-zoom 24s ease-in-out infinite alternate" }} />
      <div className="absolute inset-0 bg-gradient-to-t from-[#12062a] via-[#12062a]/30 to-[#12062a]/55" />
      <Petals n={16} />
      <img src={sprites.luna.url} alt="" className="absolute bottom-0 left-[-4%] h-[78%] sm:h-[88%] object-contain drop-shadow-[0_0_30px_rgba(90,170,255,.5)]" style={{ animation: "float-y 5s ease-in-out infinite" }} />
      <img src={sprites.sakura.url} alt="" className="absolute bottom-0 left-[14%] sm:left-[17%] h-[86%] sm:h-[96%] object-contain drop-shadow-[0_0_34px_rgba(255,80,140,.6)]" style={{ animation: "float-y 6s ease-in-out -2s infinite" }} />
      <img src={sprites.boss.url} alt="" className="absolute bottom-0 right-[-6%] h-[80%] sm:h-[90%] object-contain drop-shadow-[0_0_34px_rgba(255,40,70,.55)] hidden md:block" style={{ animation: "float-y 7s ease-in-out -1s infinite" }} />
      <div className="absolute inset-0 flex flex-col items-center justify-end pb-[7vh] sm:pb-[9vh] text-center px-4">
        <div className="text-pink-200 tracking-[0.5em] text-xs sm:text-sm font-bold mb-1 anim-fade-up">ANIME FIGHTING RPG</div>
        <h1 className="font-display italic text-5xl sm:text-7xl lg:text-8xl leading-none anim-fade-up" style={{ filter: "drop-shadow(0 0 22px rgba(255,90,150,.65)) drop-shadow(0 5px 0 #4a0f3a)", animationDelay: ".1s" }}>
          <span className="bg-gradient-to-b from-white to-pink-300 bg-clip-text text-transparent">ARCANA</span>
          <br className="sm:hidden" />
          <span className="sm:ml-4 bg-gradient-to-b from-white to-sky-300 bg-clip-text text-transparent">BLOSSOM</span>
        </h1>
        <div className="mt-6 flex gap-4 anim-fade-up" style={{ animationDelay: ".25s" }}>
          <Btn onClick={onStart} className="!px-12 !py-4 text-xl animate-[pulse-glow_2s_infinite]">
            START GAME
          </Btn>
        </div>
        <div className="mt-5 glass rounded-xl px-5 py-3 text-[11px] sm:text-sm text-white/85 max-w-2xl anim-fade-up" style={{ animationDelay: ".4s" }}>
          <b className="text-pink-200">A / D</b> Move · <b className="text-pink-200">W</b> Jump (x2) · <b className="text-pink-200">J</b> Attack combo · <b className="text-pink-200">K</b> Skill · <b className="text-pink-200">L</b> Ultimate ·{" "}
          <b className="text-pink-200">SPACE</b> Dash (i-frames) · <b className="text-pink-200">ESC</b> Pause
          <div className="text-white/55 mt-0.5">Touch controls appear automatically on mobile. Graphics auto-scale to keep the game smooth.</div>
        </div>
        {best > 0 && <div className="mt-2 text-xs text-amber-200/90 tracking-widest">BEST SCORE {best.toLocaleString()}</div>}
      </div>
    </div>
  );
}

function Stars({ n, color }: { n: number; color: string }) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className="h-2 w-6 -skew-x-12 rounded-sm" style={{ background: i < n ? color : "rgba(255,255,255,.15)" }} />
      ))}
    </div>
  );
}

export function Select({ onPick, onBack }: { onPick: (h: HeroId) => void; onBack: () => void }) {
  const ids = Object.keys(HEROES) as HeroId[];
  return (
    <div className="fixed inset-0 overflow-y-auto overflow-x-hidden bg-[#10051f]">
      <img src={backgrounds.castle.src} alt="" className="fixed inset-0 w-full h-full object-cover opacity-30" />
      <div className="fixed inset-0 bg-gradient-to-b from-[#10051f]/80 to-[#10051f]/95" />
      <Petals n={8} />
      <div className="relative min-h-full flex flex-col items-center px-3 py-5">
        <div className="w-full max-w-6xl flex items-center justify-between">
          <button onClick={onBack} className="text-white/70 hover:text-white text-sm font-bold">← BACK</button>
          <h2 className="font-display italic text-2xl sm:text-4xl bg-gradient-to-r from-pink-200 to-sky-200 bg-clip-text text-transparent">CHOOSE YOUR HEROINE</h2>
          <div className="w-12" />
        </div>
        <div className="mt-4 grid md:grid-cols-2 gap-5 w-full max-w-6xl">
          {ids.map((id, idx) => {
            const h = HEROES[id];
            const sp = sprites[id];
            return (
              <div key={id} className="glass rounded-2xl overflow-hidden relative anim-fade-up group" style={{ animationDelay: `${idx * 0.12}s`, boxShadow: `0 0 40px ${h.color}33` }}>
                <div className="absolute inset-0 opacity-40" style={{ background: `radial-gradient(circle at 25% 40%, ${h.color}88, transparent 60%)` }} />
                <div className="relative flex flex-row">
                  <div className="w-[48%] flex items-end justify-center pt-2 -ml-2">
                    <img src={sp.url} alt={h.name} className="h-[300px] sm:h-[470px] w-full object-contain transition-transform duration-300 group-hover:scale-105" style={{ filter: `drop-shadow(0 0 18px ${h.color}99)` }} />
                  </div>
                  <div className="w-[52%] p-4 sm:p-5 flex flex-col">
                    <div className="text-[11px] tracking-[0.3em] font-bold" style={{ color: h.color2 }}>
                      {h.style.toUpperCase()}
                    </div>
                    <div className="font-display text-3xl sm:text-4xl italic">{h.name}</div>
                    <div className="text-white/70 text-sm sm:text-base mb-2">{h.title}</div>
                    <p className="text-white/80 text-xs sm:text-sm leading-snug mb-3">{h.blurb}</p>
                    <div className="grid grid-cols-[70px_1fr] gap-y-1.5 items-center text-xs font-bold text-white/80 mb-3">
                      <span>POWER</span><Stars n={h.rating.power} color={h.color} />
                      <span>SPEED</span><Stars n={h.rating.speed} color={h.color} />
                      <span>RANGE</span><Stars n={h.rating.range} color={h.color} />
                      <span>DEFENSE</span><Stars n={h.rating.defense} color={h.color} />
                    </div>
                    <div className="text-xs sm:text-sm space-y-1.5 mb-4">
                      <div><b style={{ color: h.color2 }}>K · {h.skillName}</b> <span className="text-white/65">– {h.skillDesc}</span></div>
                      <div><b className="text-amber-300">L · {h.ultName}</b> <span className="text-white/65">– {h.ultDesc}</span></div>
                    </div>
                    <div className="mt-auto">
                      <Btn onClick={() => onPick(id)} variant={id === "sakura" ? "pink" : "blue"}>
                        SELECT {h.name.toUpperCase()}
                      </Btn>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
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
    <div className="glass rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="font-display italic text-lg sm:text-xl">UPGRADE SKILLS</div>
        <div className={`px-3 py-1 rounded-full font-bold text-sm ${profile.points > 0 ? "bg-amber-400 text-black animate-pulse" : "bg-white/10 text-white/60"}`}>{profile.points} points</div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {UPS.map((u) => (
          <div key={u.key} className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
            <div className="text-2xl">{u.icon}</div>
            <div className="flex-1 leading-tight">
              <div className="font-bold">
                {u.name} <span className="text-pink-300">Lv.{profile.up[u.key]}</span>
              </div>
              <div className="text-xs text-white/60">{u.desc}</div>
            </div>
            <button
              disabled={profile.points <= 0}
              onClick={() => {
                sfx("ui");
                onChange({ ...profile, points: profile.points - 1, up: { ...profile.up, [u.key]: profile.up[u.key] + 1 } });
              }}
              className="w-9 h-9 rounded-lg bg-gradient-to-br from-pink-500 to-rose-500 font-bold text-xl disabled:opacity-30 hover:brightness-110 active:scale-90"
            >
              +
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
        {[
          ["HP", st.maxHp],
          ["MP", st.maxMp],
          ["ATK", Math.round(st.atk)],
          ["CRIT", Math.round(st.crit * 100) + "%"],
        ].map(([k, v]) => (
          <div key={k as string} className="bg-black/30 rounded-lg py-1.5">
            <div className="text-white/50 font-bold">{k}</div>
            <div className="font-display text-base">{v}</div>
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
    <div className="fixed inset-0 overflow-y-auto bg-[#0e0420]">
      <img src={backgrounds[final ? "castle" : BATTLES[Math.max(0, profile.battle - 1)].bg].src} alt="" className="fixed inset-0 w-full h-full object-cover opacity-35" />
      <div className="fixed inset-0 bg-gradient-to-t from-[#0e0420] via-[#0e0420]/60 to-[#0e0420]/80" />
      <img src={sprites[profile.hero].url} alt="" className="fixed bottom-0 left-0 h-[85%] object-contain opacity-90 hidden lg:block" style={{ filter: `drop-shadow(0 0 30px ${h.color}88)` }} />
      <div className="relative min-h-full flex flex-col items-center justify-center px-4 py-6">
        <div className="w-full max-w-2xl lg:ml-[28%] lg:mr-auto lg:w-[min(42rem,60vw)]">
          <div className="text-center lg:text-left anim-fade-up">
            <div className="text-xs tracking-[0.5em] text-pink-200 font-bold">{final ? "FINAL BATTLE CLEARED" : "BATTLE CLEARED"}</div>
            <h2 className="font-display italic text-5xl sm:text-6xl bg-gradient-to-b from-white to-amber-300 bg-clip-text text-transparent" style={{ filter: "drop-shadow(0 4px 0 #5a2a00)" }}>
              {final ? "LEGENDARY!" : "VICTORY!"}
            </h2>
          </div>
          <div className="grid grid-cols-4 gap-2 mt-4 anim-fade-up" style={{ animationDelay: ".1s" }}>
            {[
              ["SCORE", r.score.toLocaleString()],
              ["MAX COMBO", r.maxCombo],
              ["TIME", `${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, "0")}`],
              ["DAMAGE", r.dmg.toLocaleString()],
            ].map(([k, v]) => (
              <div key={k as string} className="glass rounded-xl py-2 text-center">
                <div className="text-[10px] sm:text-xs text-white/55 font-bold tracking-wider">{k}</div>
                <div className="font-display text-lg sm:text-2xl">{v}</div>
              </div>
            ))}
          </div>
          <div className="glass rounded-xl p-3 mt-3 anim-fade-up" style={{ animationDelay: ".2s" }}>
            <div className="flex justify-between items-center font-bold">
              <span>
                {h.name} <span className="text-pink-300">Lv.{profile.level}</span>
                {info.levels > 0 && <span className="ml-2 text-amber-300 animate-pulse">LEVEL UP! +{info.levels * 2} pts</span>}
              </span>
              <span className="text-sm text-sky-200">+{r.xp} XP</span>
            </div>
            <div className="h-3 rounded-full bg-white/10 mt-2 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-sky-400 to-pink-400" style={{ width: `${Math.min(100, (profile.xp / need) * 100)}%` }} />
            </div>
            <div className="text-right text-xs text-white/50 mt-0.5">
              {profile.xp} / {need}
            </div>
          </div>
          <div className="mt-3 anim-fade-up" style={{ animationDelay: ".3s" }}>
            <UpgradePanel profile={profile} onChange={onChange} />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4 justify-center lg:justify-start anim-fade-up" style={{ animationDelay: ".4s" }}>
            {final ? (
              <>
                <div className="w-full text-center lg:text-left text-white/80">
                  You defeated Morgana and saved the realm! Total score: <b className="text-amber-300">{profile.score.toLocaleString()}</b>
                </div>
                <Btn onClick={onTitle} variant="gold">
                  PLAY AGAIN
                </Btn>
              </>
            ) : (
              <>
                <Btn onClick={onNext}>NEXT: {next.name.toUpperCase()} ▶</Btn>
                <div className="flex items-center gap-2 text-sm text-white/70">
                  {next.enemies.map((e, i) => (
                    <img key={i} src={sprites[ENEMIES[e.id].spr].headUrl} className="w-10 h-10 rounded-full border-2 object-cover bg-black/40" style={{ borderColor: ENEMIES[e.id].color }} alt="" />
                  ))}
                  <span>{next.sub}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Defeat({ info, profile, onChange, onRetry, onTitle }: { info: ResultInfo; profile: Profile; onChange: (p: Profile) => void; onRetry: () => void; onTitle: () => void }) {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#12020a]">
      <img src={backgrounds[BATTLES[profile.battle].bg].src} alt="" className="fixed inset-0 w-full h-full object-cover opacity-25 grayscale" />
      <div className="fixed inset-0 bg-gradient-to-t from-[#12020a] via-[#12020a]/70 to-[#12020a]/85" />
      <div className="relative min-h-full flex flex-col items-center justify-center px-4 py-6">
        <div className="w-full max-w-2xl">
          <div className="text-center anim-fade-up">
            <h2 className="font-display italic text-6xl text-rose-400" style={{ textShadow: "0 0 30px rgba(255,40,80,.6)" }}>DEFEATED</h2>
            <p className="text-white/70 mt-1">Don't give up! You earned {info.r.xp} XP{info.levels > 0 ? ` and reached Lv.${profile.level}!` : "."} Spend your points and try again.</p>
          </div>
          <div className="mt-4 anim-fade-up" style={{ animationDelay: ".15s" }}>
            <UpgradePanel profile={profile} onChange={onChange} />
          </div>
          <div className="mt-5 flex gap-4 justify-center anim-fade-up" style={{ animationDelay: ".3s" }}>
            <Btn onClick={onRetry}>RETRY BATTLE</Btn>
            <Btn onClick={onTitle} variant="ghost">
              TITLE
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
