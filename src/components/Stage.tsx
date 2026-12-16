import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { sfx } from "../game/sfx";

export const SW = 1280;
export const SH = 720;

function viewport() {
  const vv = window.visualViewport;
  return { w: vv?.width ?? window.innerWidth, h: vv?.height ?? window.innerHeight };
}

export function useViewport() {
  const [v, setV] = useState(viewport);
  useEffect(() => {
    const on = () => setV(viewport());
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    window.visualViewport?.addEventListener("resize", on);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
      window.visualViewport?.removeEventListener("resize", on);
    };
  }, []);
  return v;
}

/**
 * Every menu screen is authored on a fixed 1280×720 landscape canvas and scaled to fit any device,
 * so the layout is identical on a phone, tablet or desktop.
 */
export function Stage({ children, bg, className = "" }: { children: ReactNode; bg?: ReactNode; className?: string }) {
  const { w, h } = useViewport();
  const k = Math.min(w / SW, h / SH);
  const style: CSSProperties = {
    width: SW,
    height: SH,
    left: (w - SW * k) / 2,
    top: (h - SH * k) / 2,
    transform: `scale(${k})`,
    transformOrigin: "0 0",
  };
  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0c0418]">
      {bg}
      <div className={`absolute ${className}`} style={style}>
        {children}
      </div>
    </div>
  );
}

export function Petals({ n = 14 }: { n?: number }) {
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

/** Blocks the app in portrait and nudges the player to rotate. */
export function RotateGate() {
  const { w, h } = useViewport();
  if (h <= w * 1.0 || w > 700) return null;
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-8 bg-gradient-to-b from-[#1a0838] to-[#07020f] text-center px-8">
      <svg viewBox="0 0 100 100" className="w-40 h-40" style={{ animation: "rotate-hint 2.6s ease-in-out infinite" }}>
        <rect x="30" y="12" width="40" height="76" rx="8" fill="none" stroke="#ff9ec0" strokeWidth="4" />
        <circle cx="50" cy="80" r="3" fill="#ff9ec0" />
        <path d="M20 40 q-8 10 0 20" stroke="#8fd8ff" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M80 60 q8 -10 0 -20" stroke="#8fd8ff" strokeWidth="4" fill="none" strokeLinecap="round" />
      </svg>
      <div>
        <div className="font-display text-3xl bg-gradient-to-r from-pink-300 to-sky-300 bg-clip-text text-transparent">ARCANA BLOSSOM</div>
        <div className="mt-3 text-xl text-white/85 font-bold tracking-wide">Rotate your device to landscape</div>
        <div className="mt-1 text-white/55">This game is played in widescreen mode</div>
      </div>
    </div>
  );
}

export async function goFullscreen() {
  try {
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
    if (!document.fullscreenElement) await (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.());
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o?.lock?.("landscape");
  } catch {
    /* not supported – ignore */
  }
}

export function FullscreenBtn({ className = "" }: { className?: string }) {
  const [on, setOn] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const f = () => setOn(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  if (!document.documentElement.requestFullscreen) return null;
  return (
    <button
      onClick={() => {
        sfx("ui");
        if (on) document.exitFullscreen();
        else goFullscreen();
      }}
      className={`rounded-lg bg-black/50 border border-white/30 px-3 py-1.5 font-bold text-white/90 hover:bg-black/70 ${className}`}
      title="Toggle fullscreen"
    >
      {on ? "⤡ EXIT FULLSCREEN" : "⤢ FULLSCREEN"}
    </button>
  );
}
