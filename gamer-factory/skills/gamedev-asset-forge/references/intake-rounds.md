# Adaptive Guided Intake Rounds (Stage 2)

## Visual Analysis Summary Template (Print Before Round 1)

```markdown
**[Visual Analysis Summary]**
- **Category:** CHARACTER | ITEM_PROP | ENVIRONMENT | UI_MOCKUP
- **Subject & Traits:** <brief description of pose, silhouette, key colors, lighting>
- **Detected Stack:** <e.g., Vite + TypeScript + Canvas 2D / PixiJS / Three.js + React>
- **Clarifying:** Round <X> of <N>
```

## Adaptive Skip Rule

1. Check what the user already stated in their prompt (e.g., *"convert this photo into a 32x32 16-bit pixel-art player spritesheet"* already answers Art Style, Framing/Format, Role, and Spritesheet).
2. Omit already-answered questions and consolidate remaining open questions (max 2 per `ask_question` call, max 3 rounds).
3. Always confirm **Art Style**, **Framing/Output Format**, and **Target Engine Role/Integration** before generating.

---

## Category A: `CHARACTER` (Photos of People / Character Sketches)

| Round | Question 1 | Question 2 |
| --- | --- | --- |
| **1. Style & Framing** | **Art style:** 16-bit pixel-art, crisp 2D vector/illustration, stylized chibi/arcade, or 3D orthographic turnaround? | **Framing & output:** Full-body transparent sprite, shoulders-up HUD portrait/avatar, or action pose from photo? |
| **2. Role & Animation** | **Gameplay role & states:** Playable hero, friendly NPC/merchant, or enemy/boss (and need hit-flash/damaged/talking states)? | **Motion format:** Static single sprite, multi-frame sprite sheet (`idle/walk/attack`), or separate HUD bust? |
| **3. Lore & Palette** | **Equipment & adaptation:** Keep real outfit adapted, or equip with game gear (sci-fi suit, fantasy armor, cyberpunk jacket)? | **Palette & lighting:** Match active game era/palette (`lore.config.ts`) or specific rim light (neon cyan, warm torch, studio)? |

---

## Category B: `ITEM_PROP` (Objects, Weapons, Power-Ups, Vehicles)

| Round | Question 1 | Question 2 |
| --- | --- | --- |
| **1. Style & Angle** | **Art style:** Pixel-art icon/sprite, painterly 2D illustration, or 3D orthographic blueprint/texture? | **Perspective:** Side-view, top-down, 3/4 isometric, or front+side turnaround for 3D modeling? |
| **2. Role & States** | **Gameplay role:** Collectible pickup/icon, equippable weapon/tool, interactive prop, or enemy/player vehicle? | **Visual variants:** Single clean cutout, multi-state sheet (idle/active/broken), or white hit-flash variant needed? |
| **3. Cohesion & Spec** | **Target size & scale:** HUD icon (`32x32`–`64x64`), world sprite (`64x64`–`256x256`), or high-res 3D texture (`512`/`1024`)? | **Material & palette:** Match game palette, metallic/emissive accents, or keep exact colors from reference? |

---

## Category C: `ENVIRONMENT` (Landscapes, Room Photos, City Skylines)

| Round | Question 1 | Question 2 |
| --- | --- | --- |
| **1. Format & Style** | **Output format:** Multi-layer parallax backdrop, seamless tileable texture/floor, single static screen, or 3D skybox/horizon backdrop? | **Art style:** Pixel-art, retro synthwave/arcade, painterly 2D, or clean unlit PBR surface texture? |
| **2. Motion & Framing** | **Scrolling / tiling:** Horizontal seamless loop, full 2D tileable (X & Y), or static framed arena? | **Aspect & resolution:** Widescreen `16:9` (`1280x720` / `1920x1080`), square texture (`512x512` / `1024x1024`), or pixel-art (`320x180` / `480x270`)? |
| **3. Readability & Mood** | **Time & atmosphere:** Match active era palette (`lore.config.ts`) or shift mood (rainy night, sunset, neon storm)? | **Gameplay contrast:** Keep mid-ground low-contrast/hazy so foreground characters and projectiles pop clearly? |

---

## Category D: `UI_MOCKUP` (Hand-Drawn Wireframes, Screenshots, Figma/AI UI Mockups)

| Round | Question 1 | Question 2 |
| --- | --- | --- |
| **1. Target Stack & Feel** | **Implementation stack:** React + Tailwind overlay (`pointer-events-none`) or Vanilla TS + CSS + `HudStore`? | **Visual theme:** Glassmorphic LED/sci-fi, crisp pixel-art RPG frame, minimal flat HUD, or faithful recreation of mockup colors? |
| **2. Behavior & Layout** | **Live data bindings:** Which elements are interactive buttons (`pointer-events-auto`) vs 60 Hz continuous meters (CSS vars)? | **Viewport discipline:** Enforce 70% clear center viewport + mobile touch-safe layout, or full-screen modal/menu? |
| **3. Lore & Assets** | **Copy & strings:** Extract all visible titles/labels into `src/config/lore.config.ts`? | **Custom slices:** Pure CSS/SVG reproduction, or also generate custom PNG frames/avatars via `image-generator`? |
