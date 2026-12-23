# Weird City '97 (Volume 2) — Level 1: Neon Strip Art Audit Report

- **Date:** 2026-12-24 (AEDT)
- **Palette:** Locked 34-colour SK8 SPL@ Neon-on-True-Black RGB565 (`/workspace/sk8-splat/art/palette.json`)
- **Files audited:** 20 / 20
- **Total off-palette pixels:** 0
- **Total semi-transparent pixels (alpha not 0 or 255):** 0
- **Seamless tile check:** 14 / 14 passed (0 periodic diff pixels)
- **High Score CRT eye check (cyan/magenta pixels in CRT face):** 0 (PASS — strictly white pixel-square eyes)

## Per-File Audit Table

| File | Type | Dimensions | Frame Size | Frames | Palette Colours Used | Off-Palette | Semi-Alpha | Notes |
|---|---|---:|---|---:|---:|---:|---:|---|
| `tileset_neon_strip.png` | tileset | 256x192 | 16x16 | 144 | 29 | 0 | 0 | 16x12 grid (9 rows populated, 3 reserved) |
| `hero_chipee_topdown.png` | hero_sheet | 384x288 | 48x48 | 48 | 11 | 0 | 0 | 8 dirs x 6 rows (idle 2, skate 4); missing trick/grind/fall/splat (12 rows) |
| `hero_squatch_topdown.png` | hero_sheet | 384x288 | 48x48 | 48 | 15 | 0 | 0 | 8 dirs x 6 rows (idle 2, skate 4); missing trick/grind/fall/splat (12 rows) |
| `hero_deadshift_topdown.png` | hero_sheet | 384x288 | 48x48 | 48 | 14 | 0 | 0 | 8 dirs x 6 rows (idle 2, skate 4); missing trick/grind/fall/splat (12 rows) |
| `hero_stardust_topdown.png` | hero_sheet | 384x288 | 48x48 | 48 | 13 | 0 | 0 | 8 dirs x 6 rows (idle 2, skate 4); missing trick/grind/fall/splat (12 rows) |
| `enemy_blank_patrol.png` | enemy_sheet | 384x384 | 48x48 | 64 | 13 | 0 | 0 | 8 dirs x 8 rows (idle 2, skate 4, stunned 2); missing chase (4 rows) |
| `enemy_sludge_sweeper.png` | enemy_sheet | 384x288 | 48x48 | 48 | 16 | 0 | 0 | 8 dirs x 6 rows (drive 2, sweep 2, stunned 2) |
| `npcs_pedestrians.png` | npc_sheet | 128x352 | 32x32 | 44 | 12 | 0 | 0 | 4 dirs x 11 rows (rem walk2/idle2, forg walk2/flicker2, restore 3) |
| `boss_high_score.png` | boss_sheet | 384x96 | 96x96 | 4 | 20 | 0 | 0 | 4 gameplay frames (idle, slam, beam, defeated) |
| `boss_high_score_reveal.png` | boss_reveal | 128x160 | 128x160 | 1 | 20 | 0 | 0 | Monumental reveal sprite for Pixel Palace |
| `props_neon_strip.png` | prop_atlas | 256x160 | atlas | 37 | 24 | 0 | 0 | Payphone 4, CRT 2, Mission card 2, Splat burst 4, Boards 4, Tape 4, Proj 4, Decals 3, Pager 2, Can 1, Tag 2, Icons 5 |
| `hud_weird_city_97.png` | hud_atlas | 256x128 | atlas | 1 | 20 | 0 | 0 | Score, Trick/Combo, Heat pips, Pager bar, Minimap, 48x48 Dr. Void silhouette, 4x 24x24 hero portraits |
| `scene_01_ninth_gate.png` | scene | 480x320 | 480x320 | 1 | 31 | 0 | 0 | Pages 01-02: Ninth Gate arrival & Forgotten right half |
| `scene_02_payphone_mission.png` | scene | 480x320 | 480x320 | 1 | 29 | 0 | 0 | Pages 04-05: Ringing payphone, Mission 01 card, Dr. Void silhouette |
| `scene_03_neon_strip_run.png` | scene | 480x320 | 480x320 | 1 | 33 | 0 | 0 | Pages 06-07: Top-down gameplay run, Blanks & Heat HUD |
| `scene_04_sludge_sweepers.png` | scene | 480x320 | 480x320 | 1 | 31 | 0 | 0 | Pages 08-09 & 11: Sludge Sweepers, Splat stun, Static creep, Shopkeeper restore |
| `scene_05_pixel_palace_high_score.png` | scene | 480x320 | 480x320 | 1 | 32 | 0 | 0 | Pages 13-15: Pixel Palace interior & High Score boss reveal |
| `scene_06_rooftop_finale.png` | scene | 480x320 | 480x320 | 1 | 30 | 0 | 0 | Page 24: Rooftop finale, District 01 Cleared, Tapes 1 |
| `weird_city_97_level1_scenes_2x.png` | contact_sheet | 1992x2116 | atlas | 6 | 34 | 0 | 0 | 2x nearest-neighbour contact sheet of all 6 scenes |
| `weird_city_97_level1_sheets_2x.png` | contact_sheet | 1620x3040 | atlas | 12 | 34 | 0 | 0 | 2x nearest-neighbour contact sheet of all asset sheets |

## Seam Check Details (`tileset_neon_strip.png`)

| Tile | Slot (col, row) | Fully Opaque | Periodic Diff px | Result |
|---|---|---|---:|---|
| `asphalt_plain` | (0, 0) | True | 0 | PASS |
| `asphalt_speckle` | (1, 0) | True | 0 | PASS |
| `sidewalk_centre` | (0, 1) | True | 0 | PASS |
| `roof_fill` | (0, 2) | True | 0 | PASS |
| `arcade_carpet` | (0, 8) | True | 0 | PASS |
| `static_asphalt_s1_a` | (1, 6) | True | 0 | PASS |
| `static_asphalt_s2_a` | (2, 6) | True | 0 | PASS |
| `static_asphalt_s3_a` | (3, 6) | True | 0 | PASS |
| `static_asphalt_s1_b` | (5, 6) | True | 0 | PASS |
| `static_asphalt_s2_b` | (6, 6) | True | 0 | PASS |
| `static_asphalt_s3_b` | (7, 6) | True | 0 | PASS |
| `static_sidewalk_s1_a` | (1, 7) | True | 0 | PASS |
| `static_sidewalk_s2_a` | (2, 7) | True | 0 | PASS |
| `static_sidewalk_s3_a` | (3, 7) | True | 0 | PASS |
