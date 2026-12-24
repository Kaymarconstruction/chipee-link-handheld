# Drip Drop v2 — Sprite & Tile Specification (Sk8 Spl@ v4 Glossy Blacklight Standard)

## Playfield & Cabinet Geometry (480×320)
- **Central Drop Well:** `160×240` at `(160, 44)` — classic Puyo **8 columns × 12 rows** of **`20×20`** cells (+56% pixels per cell vs v1).
- **Danger Line:** Row 2 (`y = 84`), marked with dashed magenta ticks inside the well and glowing `#FF2CB5` inner rail nodes.
- **Left Panel (`x=42..145`):**
  - `REACTOR` bevelled neon frame with `52×52` inner window at `(68, 46)` displaying a native `48×48` illustration-derived mascot portrait at `(70, 48)` + nameplate.
  - `CHAIN` box: `(42, 128, 104, 56)`.
  - `FEVER` / `DRIP GAUGE` box: `(42, 192, 104, 96)` with 14-segment slot at `(47, 230, 94, 14)`.
- **Right Panel (`x=335..438`):**
  - `NEXT` inner box: `(342, 48, 36, 60)` (holds vertical `20×40` pair).
  - `HOLD` inner box: `(396, 48, 36, 60)`.
  - `SCORE` `(335, 124, 104, 50)`, `HIGH` `(335, 182, 104, 50)`, `LEVEL` `(335, 240, 104, 48)`.

## Asset Sheets (All Illustration-Derived & Locked to 34-Colour RGB565 Palette)
1. **`title_logo.png` (320×96, transparent):** Reference-matched dripping blacklight neon graffiti `DRIP DROP` title logo.
2. **`slime_blobs.png` (320×160, 20×20 cells, 16 cols × 8 rows):** Illustration-derived glossy melting slime blobs across 5 neon colourways + chrome garbage, with idle/squish, full connected-goo cluster links, hyped-pop, 2-frame splat bursts, landing ghosts, danger pulses, droplets, blink, fever, and T-junctions.
3. **`shroom_pieces.png` (240×80, 20×20 cells, 12 cols × 4 rows):** Illustration-derived glossy spotted neon toadstools with glowing contrasting gills & stems across all 5 colourways, 4-frame Wildcard Rainbow Shroom, 2-frame Splat-Bomb Shroom + 3-frame 3×3 blast, squish/hyped frames, spores, and fever-crowned variants.
4. **`mascot_reactors.png` (288×96, 48×48 portraits, 6 cols × 2 rows):** Lush on-model glossy illustration-derived portraits of Squatch, Dead Shift, and Alien in Idle, Hyped, Danger, and Fever states.
5. **`combo_fx.png` (128×64)** & **`hud_ui.png` (192×64):** Splat bursts, chain lightning arcs, sparkle rings, outlined arcade callouts, 14-segment FEVER meter, icons, labels, and 5×7 digits.
6. **`well_frame.png` (480×320, transparent well interior):** Bevelled neon cabinet rails, glossy corner bolts, dripping multi-colour Chipee slime tendrils over the `DRIP DROP` header, subtle `20×20` grid ticks, and danger line.
7. **`bg_drip_layer0_void.png` (480×320, opaque, 0.0% H-seam)** & **`bg_drip_layer1_shrooms.png` (480×320, transparent, 0.0% H-seam):** Moody underground neon grid void + illustration-derived dark blacklight psychedelic mushroom & glowing vine clusters flanking the outer screen edges.
