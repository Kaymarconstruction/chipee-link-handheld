# Drip Drop

Blacklight neon Puyo-style falling-pair puzzle for the Chipee Link handheld (WT32-SC01 Plus, 480×320).

Art is the delivered Drip Drop v2 pack, copied unchanged.

## Run

From the repo root:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080/dripdrop/`.

On the handheld simulator, ARCADE → DRIP DROP.

## Controls

| Action | Keyboard | Handheld |
|---|---|---|
| Move | Left/Right or A/D | D-Pad |
| Soft drop | Down or S | D-Pad Down |
| Rotate clockwise | Up, W, Space, Z, A | D-Pad Up / A |
| Rotate counter-clockwise | X, Shift, K, B | B |
| Hold | C, Tab, Backspace | SELECT |
| Pause / start / restart | Enter, P, Esc | START |

EXIT on the simulator returns to ARCADE.
