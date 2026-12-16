import { useEffect, useRef, useState } from "react";
import { Game, type QualityMode } from "../game/engine";
import type { BattleResult, Profile } from "../game/data";
import { HEROES } from "../game/data";
import { setMuted } from "../game/sfx";

interface Props {
  profile: Profile;
  battleIndex: number;
  onEnd: (r: BattleResult) => void;
  onQuit: () => void;
}

const MODES: QualityMode[] = ["auto", 0, 1, 2];
const LABEL = ["AUTO", "HIGH", "MED", "LOW"];

export default function GameView({ profile, battleIndex, onEnd, onQuit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  const [fps, setFps] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState(0);
  const [muted, setMute] = useState(false);
  const [q, setQ] = useState(0);
  const touch = typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window);
  const hero = HEROES[profile.hero];

  useEffect(() => {
    const canvas = canvasRef.current!;
    const g = new Game(canvas, {
      profile,
      battleIndex,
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
    return () => {
      ro.disconnect();
      g.destroy();
      gameRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const g = () => gameRef.current;
  const hold = (side: "left" | "right") => ({
    onPointerDown: (e: React.PointerEvent) => {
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
  });
  const tap = (a: "jump" | "atk" | "skill" | "ult" | "dash") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      g()?.press(a);
    },
  });

  const cycleMode = () => {
    const n = (mode + 1) % MODES.length;
    setMode(n);
    g()?.setQuality(MODES[n]);
  };

  const btn =
    "touch-btn rounded-full flex items-center justify-center font-display text-white border-2 border-white/60 active:scale-90 transition-transform select-none";

  return (
    <div className="fixed inset-0 bg-black flex items-center justify-center">
      <div ref={boxRef} className="relative" style={{ width: "min(100vw, calc(100vh * 16 / 9))", aspectRatio: "16 / 9" }}>
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

        <div className="absolute left-1/2 -translate-x-1/2 top-[9.5%] flex gap-1.5 text-[11px] sm:text-xs font-bold">
          <button
            onClick={cycleMode}
            className="px-2 py-0.5 rounded bg-black/55 border border-white/25 hover:bg-black/75"
            title="Graphics quality (Auto lowers resolution automatically on slow devices)"
          >
            {fps} FPS · {LABEL[mode]}
            {mode === 0 && q > 0 ? ` (${["", "med", "low"][q]})` : ""}
          </button>
          <button
            onClick={() => {
              const m = !muted;
              setMute(m);
              setMuted(m);
            }}
            className="px-2 py-0.5 rounded bg-black/55 border border-white/25 hover:bg-black/75"
          >
            {muted ? "SFX OFF" : "SFX ON"}
          </button>
          <button onClick={() => g()?.togglePause()} className="px-2 py-0.5 rounded bg-black/55 border border-white/25 hover:bg-black/75">
            {paused ? "PLAY" : "PAUSE"}
          </button>
        </div>

        {paused && (
          <div className="absolute inset-0 flex items-end justify-center pb-[12%] gap-4">
            <button onClick={() => g()?.setPaused(false)} className="btn-anime px-8 py-3 bg-gradient-to-r from-pink-500 to-rose-500 font-display text-lg border border-white/40">
              <span>RESUME</span>
            </button>
            <button onClick={onQuit} className="btn-anime px-8 py-3 bg-slate-700 font-display text-lg border border-white/30">
              <span>QUIT</span>
            </button>
          </div>
        )}

        {touch && !paused && (
          <>
            <div className="absolute left-[2%] bottom-[5%] flex gap-3">
              <div {...hold("left")} className={`${btn} w-[11vmin] h-[11vmin] max-w-20 max-h-20 text-2xl bg-white/15`}>
                ◀
              </div>
              <div {...hold("right")} className={`${btn} w-[11vmin] h-[11vmin] max-w-20 max-h-20 text-2xl bg-white/15`}>
                ▶
              </div>
            </div>
            <div className="absolute right-[2%] bottom-[4%] grid grid-cols-3 gap-2 items-end">
              <div {...tap("jump")} className={`${btn} w-[9vmin] h-[9vmin] max-w-16 max-h-16 text-xs bg-sky-500/40`}>
                JUMP
              </div>
              <div {...tap("dash")} className={`${btn} w-[9vmin] h-[9vmin] max-w-16 max-h-16 text-xs bg-emerald-500/40`}>
                DASH
              </div>
              <div {...tap("ult")} className={`${btn} w-[10vmin] h-[10vmin] max-w-[72px] max-h-[72px] text-sm`} style={{ background: `${hero.color}aa` }}>
                ULT
              </div>
              <div {...tap("skill")} className={`${btn} w-[10vmin] h-[10vmin] max-w-[72px] max-h-[72px] text-sm bg-violet-500/50`}>
                SKILL
              </div>
              <div {...tap("atk")} className={`${btn} col-span-2 w-[14vmin] h-[14vmin] max-w-24 max-h-24 text-base justify-self-end bg-rose-500/60`}>
                ATK
              </div>
            </div>
          </>
        )}
      </div>
      <div className="hidden portrait:flex fixed bottom-2 left-0 right-0 justify-center text-xs text-white/70 pointer-events-none">Rotate your device for the best view</div>
    </div>
  );
}
