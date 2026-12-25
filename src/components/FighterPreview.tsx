import { useEffect, useRef } from "react";
import { Animator, type AnimIn } from "../game/animator";
import { Puppet } from "../game/puppet";
import type { SprKey } from "../game/assets";

/** a looping show-reel: stance, walk, combo, kicks, guard */
const REEL: { st: string; dur: number; hitAt?: number; move?: AnimIn["move"]; combo?: number; walk?: number }[] = [
  { st: "idle", dur: 1.6 },
  { st: "run", dur: 0.9, walk: -150 },
  { st: "run", dur: 0.55, walk: 250 },
  { st: "atk", dur: 0.55, hitAt: 0.22, move: "weapon", combo: 0 },
  { st: "atk", dur: 0.55, hitAt: 0.22, move: "weapon", combo: 1 },
  { st: "atk", dur: 0.85, hitAt: 0.38, move: "weapon", combo: 2 },
  { st: "idle", dur: 0.9 },
  { st: "atk", dur: 0.6, hitAt: 0.22, move: "kick", combo: 0 },
  { st: "atk", dur: 0.75, hitAt: 0.3, move: "kick", combo: 1 },
  { st: "idle", dur: 0.4 },
  { st: "block", dur: 0.8 },
];

export default function FighterPreview({ id, offset = 0, width = 300, height = 500 }: { id: SprKey; offset?: number; width?: number; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const res = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * res;
    canvas.height = height * res;
    const c = canvas.getContext("2d")!;
    const anm = new Animator(id);
    const pup = new Puppet(id);
    let raf = 0;
    let last = performance.now();
    let i = offset % REEL.length;
    let t = 0;
    let drift = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (t >= REEL[i].dur) {
        t = 0;
        i = (i + 1) % REEL.length;
      }
      const s = REEL[i];
      const move = ((s.walk ?? 0) * dt) / 1.05;
      drift = Math.max(-40, Math.min(40, (drift + move * 0.45) * (s.walk ? 1 : 0.97)));
      anm.update(
        { id, isP: true, st: s.st, t, dur: s.dur, hitAt: s.hitAt ?? 0, combo: s.combo ?? 0, atk: null, move: s.move ?? "weapon", vx: s.walk ?? 0, vy: 0, y: 0, face: 1, jumps: 0, dx: move, victory: false, frozen: false },
        dt,
      );
      const x = width * 0.46 + drift;
      const y = height - 26;
      pup.update(anm.cur, { x, y, face: 1, scale: 1.05, spin: anm.spin }, dt);
      pup.render(res * 1.1);
      c.setTransform(res, 0, 0, res, 0, 0);
      c.clearRect(0, 0, width, height);
      const g = c.createRadialGradient(x, y, 4, x, y, 130);
      g.addColorStop(0, "rgba(0,0,0,.55)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.save();
      c.translate(x, y);
      c.scale(1, 0.18);
      c.translate(-x, -y);
      c.fillStyle = g;
      c.fillRect(x - 130, y - 130, 260, 260);
      c.restore();
      pup.blit(c, x, y);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [id, offset, width, height]);

  return <canvas ref={ref} style={{ width, height }} className="block" />;
}
