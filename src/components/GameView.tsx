import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Game, type QualityMode } from "../game/engine";
import type { BattleResult, Profile } from "../game/data";
import { HEROES } from "../game/data";
import { setMuted } from "../game/sfx";
import { FullscreenBtn, SH, SW, useViewport } from "./Stage";

interface Props {
  profile: Profile;
  battleIndex: number;
  onEnd: (r: BattleResult) => void;
  onQuit: () => void;
}

const MODES: QualityMode[] = ["auto", 0, 1, 2];
const LABEL = ["AUTO", "HIGH", "MED", "LOW"];

type Act = "jump" | "atk" | "kick" | "skill" | "ult" | "dash";

function isTouchDevice() {
  if (typeof window === "undefined") return false;
  if (location.search.includes("touch")) return true;
  return !!(window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window);
}

/** circular touch button with a conic cooldown ring */
function PadBtn({ size, label, color, pct = 1, glow, style, ...ev }: { size: string; label: ReactNode; color: string; pct?: number; glow?: boolean; style?: CSSProperties } & React.HTMLAttributes<HTMLDivElement>) {
  const ready = pct >= 1;
  return (
    <div
      {...ev}
      className="touch-btn absolute rounded-full flex items-center justify-center font-display text-white select-none active:scale-90 transition-transform"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 35% 30%, ${color}ee, ${color}55 70%, rgba(10,3,24,.7))`,
        border: `0.45vh solid ${ready ? "rgba(255,255,255,.85)" : "rgba(255,255,255,.35)"}`,
        boxShadow: glow ? `0 0 3vh ${color}, inset 0 0 2vh ${color}88` : "0 0.6vh 1.6vh rgba(0,0,0,.45)",
        opacity: ready ? 1 : 0.62,
        ...style,
      }}
    >
      {!ready && <div className="absolute inset-0 rounded-full" style={{ background: `conic-gradient(transparent ${pct * 360}deg, rgba(5,0,15,.62) 0)` }} />}
      <span className="relative" style={{ fontSize: `calc(${size} * 0.24)`, textShadow: "0 2px 4px rgba(0,0,0,.7)" }}>
        {label}
      </span>
    </div>
  );
}

export default function GameView({ profile, battleIndex, onEnd, onQuit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  const { w, h } = useViewport();
  const [fps, setFps] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState(0);
  const [muted, setMute] = useState(false);
  const [q, setQ] = useState(0);
  const [st, setSt] = useState({ skillReady: true, skill: 1, mp: 1, ult: 0, dash: 1 });
  const touch = useRef(isTouchDevice()).current;
  const hero = HEROES[profile.hero];
  const k = Math.min(w / SW, h / SH);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const g = new Game(canvas, {
      profile,
      battleIndex,
      touch,
      onEnd: (r) => endRef.current(r),
      onFps: (f, qq) => {
        setFps(f);
        setQ(qq);
      },
      onPause: setPaused,
    });
    gameRef.current = g;
    const ro = new ResizeObserver(() => g.resize());
    ro.observe(boxRef.current!);
    const iv = window.setInterval(() => setSt(g.getStatus()), 90);
    return () => {
      clearInterval(iv);
      ro.disconnect();
      g.destroy();
      gameRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // pause automatically when the phone is turned to portrait
  useEffect(() => {
    if (h > w && w <= 700) gameRef.current?.setPaused(true);
  }, [w, h]);

  const g = () => gameRef.current;
  const hold = (side: "left" | "right") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const t = g();
      if (t) t.touch[side] = true;
    },
    onPointerUp: () => {
      const t = g();
      if (t) t.touch[side] = false;
    },
    onPointerCancel: () => {
      const t = g();
      if (t) t.touch[side] = false;
    },
    onContextMenu: (e: React.SyntheticEvent) => e.preventDefault(),
  });
  const guard = (on: boolean) => () => {
    const t = g();
    if (t) t.touch.block = on;
  };
  const tap = (a: Act) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      g()?.press(a);
    },
    onContextMenu: (e: React.SyntheticEvent) => e.preventDefault(),
  });

  const cycleMode = () => {
    const n = (mode + 1) % MODES.length;
    setMode(n);
    g()?.setQuality(MODES[n]);
  };

  const sysBtn = "h-[46px] min-w-[58px] px-3 rounded-lg bg-black/55 border border-white/30 text-[20px] font-bold text-white hover:bg-black/75 active:scale-95";
  const u = (n: number) => `${n}vh`;

  return (
    <div className="fixed inset-0 bg-black overflow-hidden touch-none" onContextMenu={(e) => e.preventDefault()}>
      {/* game canvas + design-space overlays (1280×720 scaled to fit) */}
      <div
        ref={boxRef}
        className="absolute"
        style={{ width: SW, height: SH, left: (w - SW * k) / 2, top: (h - SH * k) / 2, transform: `scale(${k})`, transformOrigin: "0 0" }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

        <div className="absolute flex gap-2 justify-center" style={{ left: 490, width: 300, top: 88 }}>
          <button onClick={() => g()?.togglePause()} className={sysBtn} title="Pause (ESC)">
            {paused ? "▶" : "❚❚"}
          </button>
          <button
            onClick={() => {
              const m = !muted;
              setMute(m);
              setMuted(m);
            }}
            className={sysBtn}
            title="Sound effects"
          >
            {muted ? "🔇" : "🔊"}
          </button>
          <button onClick={cycleMode} className={`${sysBtn} text-[16px]`} title="Graphics quality (Auto lowers resolution on slow devices)">
            {fps} · {LABEL[mode]}
            {mode === 0 && q > 0 ? `·${["", "M", "L"][q]}` : ""}
          </button>
        </div>

        {paused && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-6">
            <div className="font-display italic text-[110px] leading-none text-white" style={{ textShadow: "0 0 30px rgba(255,90,150,.7), 0 6px 0 #4a0f3a" }}>
              PAUSED
            </div>
            <div className="flex gap-5">
              <button onClick={() => g()?.setPaused(false)} className="btn-anime px-12 py-4 bg-gradient-to-r from-pink-500 to-rose-500 font-display text-3xl border-2 border-white/50">
                <span>RESUME</span>
              </button>
              <button onClick={onQuit} className="btn-anime px-12 py-4 bg-slate-700 font-display text-3xl border-2 border-white/30">
                <span>QUIT</span>
              </button>
            </div>
            <FullscreenBtn className="text-xl" />
            {!touch && <div className="text-xl text-white/70">A/D move · J weapon · I kick · hold S block (tap late to parry) · SPACE dash / backflip · W jump · K skill · L ultimate</div>}
          </div>
        )}
      </div>

      {/* touch controls live in viewport space so they use the side bars on wide phones */}
      {touch && !paused && (
        <>
          <div className="absolute" style={{ left: "calc(2.5vw + env(safe-area-inset-left))", bottom: u(5), width: u(50), height: u(42) }}>
            <PadBtn size={u(20)} label="◀" color="#6b7cff" style={{ left: 0, bottom: 0 }} {...hold("left")} />
            <PadBtn size={u(20)} label="▶" color="#6b7cff" style={{ left: u(23), bottom: 0 }} {...hold("right")} />
            <PadBtn size={u(15)} label="BLOCK" color="#8a93b8" style={{ left: u(4), bottom: u(24) }} onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); guard(true)(); }} onPointerUp={guard(false)} onPointerCancel={guard(false)} />
            <PadBtn size={u(17)} label="JUMP" color="#2aa8ff" style={{ left: u(25), bottom: u(24) }} {...tap("jump")} />
          </div>
          <div className="absolute" style={{ right: "calc(2.5vw + env(safe-area-inset-right))", bottom: u(4), width: u(48), height: u(46) }}>
            <PadBtn size={u(25)} label="ATK" color="#ff3d71" style={{ right: 0, bottom: 0 }} {...tap("atk")} />
            <PadBtn size={u(16)} label="KICK" color="#ff8a2a" style={{ right: u(21), bottom: u(20) }} {...tap("kick")} />
            <PadBtn size={u(17)} label="SKILL" color={hero.color} pct={st.skill} glow={st.skillReady} style={{ right: u(27), bottom: u(1) }} {...tap("skill")} />
            <PadBtn size={u(17)} label="ULT" color="#ffb020" pct={st.ult >= 1 ? 1 : st.ult} glow={st.ult >= 1} style={{ right: u(21), bottom: u(39) }} {...tap("ult")} />
            <PadBtn size={u(17)} label="DASH" color="#19c37d" pct={st.dash} style={{ right: u(1), bottom: u(28) }} {...tap("dash")} />
          </div>
        </>
      )}
    </div>
  );
}
