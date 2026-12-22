# Spl@ Trail

Playable browser prototype of Spl@ Trail, a Snake-style pass-time game for Chipee Originals / SK8 SPL@.

Pick Chipee, Dead Shift, Squatch, or Stardust. A little skater leads a rainbow trail. Collect orange, purple, lime, and pink snot-ball splats. Sludge Nibblers and Sludge Snappers can chop the tail unless the skater bumps them while carrying a fresh splat charge. A wall or your own trail ends the run.

## Run

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173).

- `?screen=landscape` — 480×320
- `?screen=round` — 466×466 round watch
- `?demo=1&skater=chipee` — skip character select

Rule checks:

```bash
npm test
```

## Controls

- Keyboard: arrows or WASD
- On-screen pad on both screens
- Touch swipe
- Enter starts or retries, Escape returns to skater select, L opens the local leaderboard

## Screens

- 480×320: 16×16 cells, HUD strip, arena inside 28×16
- 466×466 round: arena 18×18 at (89, 89), inside 16×16, art kept inside the circle

Difficulty, spawn timing, and scoring follow `docs/splat_trail_difficulty_scoring.md`. Those numbers are the approved baseline.

## Art

Production art does not exist yet. See `docs/ART_STATUS.md`.

- Plan-preview sprites: little skaters facing right and left, enemy frames, tail poofs, lime snot-ball frames
- Placeholder: orange, purple, and pink snot balls recoloured from the lime preview; front and back skater poses; trail, walls, HUD, and logo drawn in the locked 34-colour palette

## Scores

The browser stores a top-10 local leaderboard and the best score for each character in `localStorage`.
