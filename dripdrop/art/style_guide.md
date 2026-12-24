# Drip Drop v1 — Style Guide

## Brand & Target Hardware
- **Brand:** Chipee Originals (6-game retro handheld lineup)
- **Target Device:** WT32-SC01 Plus — 480×320 landscape, RGB565 (16-bit colour)
- **Palette:** Locked 34-colour RGB565-exact blacklight neon palette (`palette.json` / `palette.gpl`), shared across Sk8 Spl@ v4, Cosmic Drift v2, Squatch Smash v1, Dead Shift Dash v1, and Splat Breaker v1.
- **Transparency Rule:** Binary alpha only (strictly `0` or `255`). Zero anti-aliasing or semi-transparent fringes.

## Visual Pillars
1. **True-Black Blacklight Contrast:** Pure `#000000` void anchors the well interior and underground lab backdrop so glossy neon slime blobs and glowing shrooms pop with instant readability on a 3.5" display.
2. **Bold `#080410` Ink Outlines:** Every foreground sprite, callout, and mascot portrait carries a crisp 1px `#080410` dark ink outline; connected slime blobs omit the outline strictly along fused edges so matching clusters merge into glossy neon puddles.
3. **High-Contrast Colour + Silhouette Separation:**
   - **Slime Blobs (5 neon colourways + chrome garbage):** Round glossy jelly silhouettes with upper-left white specular highlights and distinct cheeky Chipee eyes per colourway.
   - **Glowing Shrooms (5 colour-matched + Rainbow Wildcard + Splat-Bomb):** Distinct chunky toadstool cap + stem silhouette with glowing spots and pulsing spore frames so power pieces never get confused with regular blobs.
4. **On-Model Chipee Mascot Reactors:** 32×32 portraits of Squatch (striped neon beanie, peach face, silver headphones), Dead Shift (bone-white skull in neon-drip purple/dark hood), and Alien (acid-lime head in backwards ultraviolet cap), rendered at crisp 2× (64×64) in the left cabinet reactor frame.
5. **Low-Contrast Trippy-Lab Backdrop:** Underground perspective grid and glowing blacklight mushroom silhouettes stay dark (`N0`, `N1`, `U0`, `M0`, `C0`, `L0`) and hug the outer screen flanks so the central 10×16 well remains 100% uncluttered.
