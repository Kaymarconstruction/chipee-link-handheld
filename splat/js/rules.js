/** Approved Spl@ Trail difficulty and scoring constants.
 *  Source: design/splat_trail_difficulty_scoring.md (Mark approved as written).
 *  Do not retune these numbers.
 */

export const TAU = 75;

export const ARENAS = {
  landscape: {
    id: "landscape",
    label: "480×320",
    width: 480,
    height: 320,
    cell: 16,
    cols: 30,
    rows: 18,
    originX: 0,
    originY: 32,
    v0: 4.5,  // PB-59: was 4.0
    vMax: 4.5,  // ROC PB-68: landscape speed holds steady at 4.5
    tau: TAU,
  },
  round: {
    id: "round",
    label: "466×466",
    width: 466,
    height: 466,
    cell: 16,
    cols: 18,
    rows: 18,
    originX: 89,
    originY: 89,
    v0: 3.9375,  // PB-59: was 3.5 (same +12.5% as landscape)
    vMax: 8.5,
    tau: TAU,
  },
};

export const RAINBOW = ["orange", "purple", "lime", "pink"];

export const CHARACTERS = [
  { id: "chipee", name: "CHIPEE", accent: "#8CFF18" },
  { id: "dead_shift", name: "DEAD SHIFT", accent: "#FF2CB5" },
  { id: "squatch", name: "SQUATCH", accent: "#FF7918" },
  { id: "stardust", name: "STARDUST", accent: "#9C4DFF" },
];

/** Starting snake length, including the leader. Not specified in the scoring doc. */
export const START_LENGTH = 4;
/** Minimum cells left after a chop, including the leader. Scoring doc: minimum 2 segments. */
export const MIN_LENGTH = 2;

export function speed(t, arena) {
  return arena.vMax - (arena.vMax - arena.v0) * Math.exp(-t / arena.tau);
}

export function enemyCount(t) {
  if (t < 20) return 0;
  if (t < 70) return 1;
  return 2;
}

export function nibblerK(t) {
  return Math.max(1.25, 2.0 - t / 240);
}

export function snapperK(t) {
  return Math.max(0.9, 1.3 - t / 300);
}

export function seekProbability(t) {
  return Math.min(0.6, t / 300);
}

export function splatCount(t) {
  return t < 45 ? 1 : 2;
}

export function splatLifetime(t) {
  return Math.max(5, 12 - t / 30);
}

export function chargeDuration(t) {
  return Math.max(2.5, 6 - t / 60);
}

export function splatMinDistance(t) {
  return Math.min(7, 3 + Math.floor(t / 45));
}

/** Time-score multiplier. Before any splat, and after the decay, m = 0.25. */
export function timeMultiplier(t, lastCollectAt) {
  if (lastCollectAt == null) return 0.25;
  const dt = t - lastCollectAt;
  if (dt <= 8) return 1.0;
  if (dt >= 18) return 0.25;
  return 1.0 - 0.75 * ((dt - 8) / 10);
}

export function comboBonus(comboStep) {
  if (comboStep <= 0) return 0;
  return Math.min(50, 10 * comboStep);
}

export function finalScore({ tEff, splats, stuns, length, comboTotal }) {
  return Math.floor(8 * tEff + 100 * splats + 25 * stuns + 5 * length) + comboTotal;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SPEED_CHECKPOINTS_480 = [
  [0, 4.5],
  [30, 4.5],
  [60, 4.5],
  [90, 4.5],
  [120, 4.5],
  [180, 4.5],
  [240, 4.5],
];
