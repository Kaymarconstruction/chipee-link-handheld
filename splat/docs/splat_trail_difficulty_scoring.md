# Spl@ Trail — Difficulty curve & scoring maths (PROPOSAL, 22 Dec 2026)

All constants are PROPOSED and need Mark's yes. t = seconds survived. Arenas: 480×320 inside 28×16 = 448 cells; round 466×466 inside 16×16 = 256 cells.

## 1. Speed (leader steps per second)
v(t) = v_max - (v_max - v_0) * exp(-t / tau)
- 480×320: v_0 = 4.0, v_max = 10.0, tau = 75
- Round:   v_0 = 3.5, v_max = 8.5,  tau = 75   (smaller arena, so a lower cap)
Checkpoints (480×320): 0s 4.0 · 30s 5.98 · 60s 7.30 · 90s 8.19 · 120s 8.79 · 180s 9.46 · 240s 9.76 cells/s
Rule: speed is a function of time only (not splat count), so collecting never secretly speeds you up.

## 2. Enemies
Count:  n(t) = 0 for t < 20; 1 for 20 <= t < 70; 2 for t >= 70. Max 2 (matches plan D11).
Mix: first enemy is a Nibbler; the second (from 70s) is a Snapper.
Enemy step interval, as a multiple of the leader's step time:
- Nibbler: k_N(t) = max(1.25, 2.0 - t/240)  -> 0s 2.0, 60s 1.75, 120s 1.5, 180s+ 1.25
- Snapper: k_S(t) = max(0.9, 1.3 - t/300)   -> 70s 1.07, 120s 0.9 then holds
Behaviour: wander, but with probability p_seek(t) = min(0.6, t/300) a step turns toward the nearest trail segment. Telegraphed chop: when adjacent to the trail, the enemy winds up for 0.6 s (visible chomp pose) before biting, so a chop is avoidable.
Spawn: on an empty cell at least 6 cells (Manhattan) from the leader, with a 1 s warning blob.
Stunned: 4 s, then 1 s recover; a stunned enemy can't chop.

## 3. Splat pickups
Splats on the board at once: 1 while t < 45, 2 from 45s.
Lifetime: L(t) = max(5, 12 - t/30) s -> 0s 12, 60s 10, 120s 8, 180s 6, 210s+ 5. When it expires it relocates with a 0.5 s blink.
Placement: empty cell at least d_min(t) = min(7, 3 + floor(t/45)) cells (Manhattan) from the leader, and never adjacent to an enemy.
Colour: cycles orange -> purple -> lime -> pink (predictable, fair).

## 4. Splat charge (lets you stun an enemy by bumping it)
Each collected splat grants a charge lasting C(t) = max(2.5, 6 - t/60) s -> 0s 6, 60s 5, 120s 4, 180s 3, 210s+ 2.5.
Collecting again refreshes the charge. HUD shows the charge as a small glow on the leader.

## 5. Tail chop
Keeps plan D13: bitten segment plus everything behind it is removed, minimum 2 segments left. Each chop resets the combo.

## 6. Scoring
score = floor( 8 * T_eff + 100 * S + 25 * E + 5 * L_final ) + combo bonuses
- T_eff = integral of m(t) dt, where m = 1.0 while a splat was collected within the last 8 s, then falls linearly to 0.25 over the next 10 s, and stays 0.25 until the next splat. This stops idle circling from farming time.
- S = splats collected (100 each).
- E = enemies stunned by bumping (25 each).
- L_final = trail length when the run ends (5 each), so a late chop costs points.
- Combo: splats collected within 6 s of the previous one add 10 * combo_step (capped at +50 per splat). A chop or a gap over 6 s resets the combo.

Rough targets (480×320, skilled play): ~90 s run ≈ 2,500–3,500; ~3 min run ≈ 6,000–8,000; top-board runs 4–5+ min with few chops ≈ 10,000+. These are estimates to tune in playtesting, not measured results.

## 7. Fairness rules
- No enemy before 20 s; max 2 enemies.
- Chops are telegraphed (0.6 s wind-up) and never end the run; only walls or your own trail do.
- Fixed-seed-free but predictable splat colours; splats never spawn next to enemies or on the trail.
- Same rules for all 4 characters (no stat differences), so leaderboards compare skill.
