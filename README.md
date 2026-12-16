# Arcana Blossom — Anime Fighting RPG (Upgraded)

Landscape-first anime fighting RPG built with React, TypeScript, Vite and Canvas 2D.

## What's new in this version
- **Real character animation** – a procedural mesh-warp rig (`src/game/rig.ts`) slices each painted sprite so it can bend at the hips, crouch, twist, breathe and flutter. Spring-driven poses (`src/game/anim.ts`) give idle breathing, run cycles, jump / double-jump flip, squash-and-stretch landings, 3 different combo strokes per hero, skills, ultimates, hurt, death, victory pose, and per-attack enemy telegraphs.
- **Weapon trails, auras & glows** that follow the animated pose (blade sweeps, crystal glow, rune circles, boss aura).
- **Upgraded graphics** – parallax foreground silhouettes, light shafts, drifting fog, colour grading, floor reflections, soft bloom, glow halos, rim tints.
- **Redesigned UI for landscape** – all menus are authored on a 1280x720 stage that scales to any device; new HUD (ULT ring, skill slots with cooldowns, boss phase marker, intro name cards); thumb-friendly touch controls with cooldown rings; rotate-device gate and fullscreen / orientation lock.
- Richer character cards (element, weapon, lore, skills) and an enemy preview.

## Run locally
```sh
npm install
npm run dev
```
Build: `npm run build`

## Controls
A/D move · W jump (x2) · J attack combo · K skill · L ultimate · SPACE dash · ESC pause. Touch buttons appear automatically on touch devices.

## Structure
- `src/game/engine.ts` – combat engine, renderer, HUD
- `src/game/rig.ts`, `anim.ts` – animation rig & pose director
- `src/game/fx.ts` – scene effects
- `src/components/` – menus (`screens.tsx`), `Stage.tsx`, `GameView.tsx`
