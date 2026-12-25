# Arcana Blossom — Anime Fighting RPG (Upgraded)

Landscape-first anime fighting RPG built with React, TypeScript, Vite and Canvas 2D.

## What's new in this version
- **Skeletal animation** – every fighter is a jointed puppet (`src/game/puppet.ts`) with separate thighs, shins, arms, hands and weapons, wearing the painted anime head and hair from the original art.
- **Keyframed combat** (`src/game/animator.ts`) – planted footsteps (run forward, guarded back-step), 3-hit weapon combos, 2 kicks, air slash, flying kick, block / parry, backflip, double-jump flip, hit reactions and knockdowns.
- **Motion detail** – cloth and scarf simulation, swaying hair, flapping wings, blade trails, afterimages, floor reflections.

## Run locally
```sh
npm install
npm run dev
```
Build: `npm run build`

## Controls
A/D move · W jump (x2) · J weapon combo · I kick · hold S block (press just before a hit to parry) · K skill · L ultimate · SPACE dash / backflip · ESC pause. Touch buttons appear automatically on touch devices.

## Structure
- `src/game/engine.ts` – combat engine, renderer, HUD
- `src/game/animator.ts`, `puppet.ts` – animation clips & skeletal renderer
- `src/game/fx.ts` – scene effects
- `src/components/` – menus (`screens.tsx`), `Stage.tsx`, `GameView.tsx`
