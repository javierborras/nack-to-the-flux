# Prompt Engineering Recipes for `image-generator` (Stage 3)

## 1. Golden Rules Before Calling `image-generator`

1. **Always Pass the Reference Image:** Provide the exact absolute path of the user's uploaded image when redrawing people, props, or landscapes so likeness/silhouette stays anchored.
2. **Solid Chroma-Key Background (Never Checkerboards):**
   - For transparent sprites/icons, instruct: `"isolated on a 100% flat solid pure magenta (#FF00FF) studio background with zero shadows, zero floor cast shadow, zero gradients, and zero checkerboard pattern"`.
   - If the subject has magenta/pink/violet clothing or neon glow, switch the background to `"100% flat solid pure lime green (#00FF00)"`.
3. **Never Bake Text or UI Labels:** Explicitly state `"no text, no labels, no watermarks, no frame borders"`.
4. **Match Post-Processing Scale:** Generate pixel art clean and centered so `process-game-asset.ps1 -Mode pixel` can downsample crisply with `NearestNeighbor`.

---

## 2. Prompt Templates by Output Type

### A. Pixel-Art Character Sprite (Static or Pose)
> "Redraw the person from the reference image as a crisp 16-bit pixel-art game sprite, retaining facial likeness, hairstyle, and key silhouette. Style: clean dark 1px outline, limited cohesive palette (~16–24 colors), subtle top-left cel shading, zero anti-aliasing blur, zero pillow shading. Pose: [full-body idle facing right / dynamic action stance], centered with clear margin on all four sides. Equipment/Outfit: [adapted game gear]. Background: 100% flat solid pure #FF00FF magenta, zero ground shadow, zero checkerboard, no text."

### B. Multi-Frame Sprite Sheet (Grid-Aligned)
> "Create a clean uniform sprite sheet grid of [4 columns x 1 row] depicting the exact same pixel-art character performing [idle / walk cycle / attack]: frame 1 [pose], frame 2 [pose], frame 3 [pose], frame 4 [pose]. Strict constraints: identical head-to-foot scale across every cell, shared horizontal ground baseline, wide spacing so limbs never cross cell boundaries, same palette and outline weight in all frames. Background: 100% flat solid pure #FF00FF magenta, zero drop shadows, no grid lines or numbers."

*(Tip: For complex animations where grid drift hurts alignment, generate 2–4 clean single-pose passes with the same character prompt and combine or slice cleanly.)*

### C. HUD Portrait / Avatar (Illustrated or Pixel Bust)
> "Redraw the person from the reference image as a stylized [illustrated / 16-bit pixel-art] game dialogue portrait from the shoulders up, centered with comfortable headroom for a circular avatar crop. Preserve recognizable facial features and expression. Outfit: [lore gear]. Lighting: [era rim light, e.g. cool cyan + warm amber bounce] against a dark moody gradient background [#0b1220] (or flat #FF00FF if transparent cutout is requested). No text or UI borders."

### D. Item / Prop / Vehicle Cutout
> "Transform the object in the reference image into a clean [pixel-art / stylized 2D game art] asset viewed from [top-down / 3/4 isometric / side profile]. Crisp silhouette, readable highlights, [material/palette details]. Centered with margin on a 100% flat solid pure #FF00FF magenta background, zero floor shadow, no text."

### E. Environment / Seamless Parallax Layer / PBR Albedo
- **Parallax Layer:** `"Redraw the landscape from the reference into a [horizon sky / distant mountains / midground city] 2D game parallax layer in [style], horizontally seamless left-to-right edges, muted mid-contrast atmospheric haze so foreground gameplay entities stand out clearly, no characters, no UI, no text."`
- **Seamless Ground/Wall Texture:** `"Convert the surface from the reference into a flat top-down orthographic seamless tileable game texture (equal edge wrapping on all 4 sides), even diffuse unlit lighting with zero directional cast shadows so Three.js/WebGL lights handle shading."`

### F. 3D Turnaround Blueprint (For Three.js Procedural / `.glb` Modeling)
> "Create a clean orthographic 2-view turnaround reference sheet (strict front view on the left, strict side profile on the right, aligned horizontally at identical scale) based on the reference image. Neutral T-pose / A-pose [or vehicle side/front elevation], unlit flat shading showing clear armor seams, silhouette proportions, and joint pivots on a neutral dark gray #1e293b background, zero perspective distortion, no text labels."
