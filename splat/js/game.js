import {
  ARENAS,
  MIN_LENGTH,
  RAINBOW,
  START_LENGTH,
  chargeDuration,
  comboBonus,
  enemyCount,
  finalScore,
  mulberry32,
  nibblerK,
  seekProbability,
  snapperK,
  speed,
  splatCount,
  splatLifetime,
  splatMinDistance,
  timeMultiplier,
} from "./rules.js";

const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const OPPOSITE = { up: "down", down: "up", left: "right", right: "left" };
const DIR_LIST = ["up", "down", "left", "right"];

function key(x, y) {
  return `${x},${y}`;
}

function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function createGame({ arenaId = "landscape", character = "chipee", seed = Date.now() } = {}) {
  const arena = ARENAS[arenaId] || ARENAS.landscape;
  const rand = mulberry32(seed >>> 0);
  const startX = arenaId === "round" ? 6 : 8;
  const startY = arenaId === "round" ? 8 : 8;
  const body = [];
  for (let i = 0; i < START_LENGTH; i++) body.push({ x: startX - i, y: startY });

  const state = {
    arena,
    arenaId: arena.id,
    character,
    seed,
    rand,
    t: 0,
    alive: true,
    crash: null,
    dir: "right",
    faceDir: "right",  // PB-59: last horizontal facing, used to draw the leader while moving up/down
    queued: [],
    body,
    stepAcc: 0,
    splatsCollected: 0,
    stuns: 0,
    comboStep: 0,
    comboTotal: 0,
    lastCollectAt: null,
    chargeUntil: -1,
    tEff: 0,
    colourIndex: 0,
    pickups: [],
    enemies: [],
    warnings: [],
    poofs: [],
    events: [],
  };

  ensurePickups(state);
  return state;
}

export function queueTurn(state, dir) {
  if (!state.alive || !DIRS[dir]) return;
  const last = state.queued.length ? state.queued[state.queued.length - 1] : state.dir;
  if (dir === last || dir === OPPOSITE[last]) return;
  if (state.queued.length >= 2) return;
  state.queued.push(dir);
}

export function tick(state, dt) {
  if (dt <= 0) return;
  // Integrate in small slices so the multiplier and timers stay accurate.
  let left = dt;
  while (left > 0) {
    const slice = Math.min(left, 1 / 120);
    stepSlice(state, slice);
    left -= slice;
  }
}

function stepSlice(state, dt) {
  if (!state.alive) {
    state.t += 0; // freeze survival clock on crash; FX still age below
    ageFx(state, dt);
    return;
  }

  const m = timeMultiplier(state.t, state.lastCollectAt);
  state.tEff += m * dt;
  state.t += dt;

  ensurePickups(state);
  updatePickups(state, dt);
  updateWarnings(state, dt);
  maybeSpawnEnemies(state);
  updateEnemies(state, dt);
  ageFx(state, dt);

  if (state.holdLeader) return;
  const v = speed(state.t, state.arena);
  state.stepAcc += dt * v;
  while (state.alive && state.stepAcc >= 1) {
    state.stepAcc -= 1;
    stepLeader(state);
  }
}

function ageFx(state, dt) {
  for (const poof of state.poofs) poof.age += dt;
  state.poofs = state.poofs.filter((p) => p.age < 0.45);
}

function insidePlay(state, x, y) {
  return x >= 1 && y >= 1 && x <= state.arena.cols - 2 && y <= state.arena.rows - 2;
}

function occupied(state, { ignorePickups = false, ignoreWarnings = false } = {}) {
  const set = new Set();
  for (const cell of state.body) set.add(key(cell.x, cell.y));
  if (!ignorePickups) {
    for (const p of state.pickups) set.add(key(p.x, p.y));
  }
  for (const e of state.enemies) set.add(key(e.x, e.y));
  if (!ignoreWarnings) {
    for (const w of state.warnings) set.add(key(w.x, w.y));
  }
  return set;
}

function playCells(state) {
  const cells = [];
  for (let y = 1; y <= state.arena.rows - 2; y++) {
    for (let x = 1; x <= state.arena.cols - 2; x++) cells.push({ x, y });
  }
  return cells;
}

function pickRandom(state, cells) {
  if (!cells.length) return null;
  return cells[Math.floor(state.rand() * cells.length)];
}

function nextColour(state) {
  const colour = RAINBOW[state.colourIndex % RAINBOW.length];
  state.colourIndex += 1;
  return colour;
}

function enemyAdjacent(state, cell) {
  const threats = [...state.enemies, ...state.warnings];
  return threats.some((e) => manhattan(e, cell) === 1);
}

function placePickup(state) {
  const head = state.body[0];
  const taken = occupied(state);
  const dMin = splatMinDistance(state.t);
  const open = playCells(state).filter((c) => !taken.has(key(c.x, c.y)));
  let choices = open.filter((c) => manhattan(c, head) >= dMin && !enemyAdjacent(state, c));
  if (!choices.length) choices = open.filter((c) => !enemyAdjacent(state, c));
  if (!choices.length) choices = open;
  const cell = pickRandom(state, choices);
  if (!cell) return;
  state.pickups.push({
    x: cell.x,
    y: cell.y,
    colour: nextColour(state),
    age: 0,
    life: splatLifetime(state.t),
    blink: 0,
    frame: 0,
  });
}

function ensurePickups(state) {
  const want = splatCount(state.t);
  while (state.pickups.length < want) placePickup(state);
}

function updatePickups(state, dt) {
  for (const p of state.pickups) {
    p.frame += dt;
    if (p.blink > 0) {
      p.blink -= dt;
      if (p.blink <= 0) {
        // Relocate: remove and place a fresh one of the next colour.
        p.dead = true;
      }
      continue;
    }
    p.age += dt;
    if (p.age >= p.life) p.blink = 0.5;
  }
  const before = state.pickups.length;
  state.pickups = state.pickups.filter((p) => !p.dead);
  if (state.pickups.length < before) ensurePickups(state);
}

function spawnCell(state) {
  const head = state.body[0];
  const taken = occupied(state);
  const choices = playCells(state).filter(
    (c) => !taken.has(key(c.x, c.y)) && manhattan(c, head) >= 6,
  );
  return pickRandom(state, choices);
}

function maybeSpawnEnemies(state) {
  const want = enemyCount(state.t);
  const have = state.enemies.length + state.warnings.length;
  if (have >= want) return;
  const cell = spawnCell(state);
  if (!cell) return;
  const nibblerPresent =
    state.enemies.some((e) => e.kind === "nibbler") || state.warnings.some((w) => w.kind === "nibbler");
  state.warnings.push({
    x: cell.x,
    y: cell.y,
    kind: nibblerPresent ? "snapper" : "nibbler",
    age: 0,
  });
}

function updateWarnings(state, dt) {
  for (const w of state.warnings) w.age += dt;
  const ready = state.warnings.filter((w) => w.age >= 1);
  state.warnings = state.warnings.filter((w) => w.age < 1);
  for (const w of ready) {
    state.enemies.push({
      kind: w.kind,
      x: w.x,
      y: w.y,
      dir: "down",
      stepAcc: 0,
      mode: "move",
      modeAge: 0,
      chopTarget: null,
      anim: 0,
      face: 1,
    });
  }
}

function leaderStepTime(state) {
  return 1 / speed(state.t, state.arena);
}

function enemyInterval(state, enemy) {
  const k = enemy.kind === "snapper" ? snapperK(state.t) : nibblerK(state.t);
  return k * leaderStepTime(state);
}

function trailCells(state) {
  return state.body.slice(1);
}

function adjacentTrail(state, enemy) {
  const hits = [];
  for (let i = 1; i < state.body.length; i++) {
    const cell = state.body[i];
    if (manhattan(enemy, cell) === 1) hits.push({ index: i, cell });
  }
  if (!hits.length) return null;
  // Bite the adjacent segment nearest the tail, so a graze is the telegraphed threat.
  hits.sort((a, b) => b.index - a.index);
  return hits[0];
}

function updateEnemies(state, dt) {
  for (const enemy of state.enemies) {
    enemy.anim += dt;
    if (enemy.mode === "stun") {
      enemy.modeAge += dt;
      if (enemy.modeAge >= 4) {
        enemy.mode = "recover";
        enemy.modeAge = 0;
      }
      continue;
    }
    if (enemy.mode === "recover") {
      enemy.modeAge += dt;
      if (enemy.modeAge >= 1) {
        enemy.mode = "move";
        enemy.modeAge = 0;
      }
      // Recovering enemies may move, but cannot chop.
    }
    if (enemy.mode === "windup") {
      enemy.modeAge += dt;
      if (enemy.modeAge >= 0.6) {
        const hit = adjacentTrail(state, enemy);
        if (hit) chopTrail(state, hit.index, enemy);
        enemy.mode = "move";
        enemy.modeAge = 0;
        enemy.chopTarget = null;
      }
      continue;
    }

    if (enemy.mode === "recover") {
      // fall through to movement
    }

    enemy.stepAcc += dt;
    const interval = enemyInterval(state, enemy);
    while (enemy.stepAcc >= interval && enemy.mode === "move") {
      enemy.stepAcc -= interval;
      stepEnemy(state, enemy);
      if (enemy.mode !== "move") break;
    }

    if (enemy.mode === "move" || enemy.mode === "recover") {
      if (enemy.mode === "move") {
        const hit = adjacentTrail(state, enemy);
        if (hit) {
          enemy.mode = "windup";
          enemy.modeAge = 0;
          enemy.chopTarget = hit.index;
        }
      }
    }
  }
}

function stepEnemy(state, enemy) {
  const options = [];
  for (const dir of DIR_LIST) {
    const nx = enemy.x + DIRS[dir].x;
    const ny = enemy.y + DIRS[dir].y;
    if (!insidePlay(state, nx, ny)) continue;
    if (state.enemies.some((e) => e !== enemy && e.x === nx && e.y === ny)) continue;
    if (state.warnings.some((w) => w.x === nx && w.y === ny)) continue;
    if (state.body.some((c) => c.x === nx && c.y === ny)) continue;
    if (state.pickups.some((p) => p.x === nx && p.y === ny)) continue;
    options.push(dir);
  }
  if (!options.length) return;

  let dir = options[Math.floor(state.rand() * options.length)];
  const trail = trailCells(state);
  if (trail.length && state.rand() < seekProbability(state.t)) {
    let best = trail[0];
    let bestD = manhattan(enemy, best);
    for (const cell of trail) {
      const d = manhattan(enemy, cell);
      if (d < bestD) {
        best = cell;
        bestD = d;
      }
    }
    let bestDir = null;
    let bestScore = Infinity;
    for (const cand of options) {
      const nx = enemy.x + DIRS[cand].x;
      const ny = enemy.y + DIRS[cand].y;
      const d = Math.abs(nx - best.x) + Math.abs(ny - best.y);
      if (d < bestScore) {
        bestScore = d;
        bestDir = cand;
      }
    }
    if (bestDir) dir = bestDir;
  } else if (options.includes(enemy.dir) && state.rand() < 0.7) {
    dir = enemy.dir;
  }

  enemy.dir = dir;
  enemy.x += DIRS[dir].x;
  enemy.y += DIRS[dir].y;
  if (dir === "left") enemy.face = -1;
  if (dir === "right") enemy.face = 1;
}

function chopTrail(state, index, enemy) {
  if (index < 1 || index >= state.body.length) return;
  const before = state.body.length;
  const keep = Math.max(MIN_LENGTH, index);
  if (keep >= before) return;
  const bitten = state.body[index];
  state.body = state.body.slice(0, keep);
  state.comboStep = 0;
  state.poofs.push({ x: bitten.x, y: bitten.y, age: 0 });
  state.events.push({ type: "chop", kind: enemy.kind, removed: before - state.body.length });
}

function stepLeader(state) {
  if (state.queued.length) state.dir = state.queued.shift();
  if (state.dir === "left" || state.dir === "right") state.faceDir = state.dir;  // PB-59
  const head = state.body[0];
  const next = { x: head.x + DIRS[state.dir].x, y: head.y + DIRS[state.dir].y };

  if (!insidePlay(state, next.x, next.y)) {
    crash(state, "wall");
    return;
  }

  const willGrow = state.pickups.some((p) => p.x === next.x && p.y === next.y && p.blink <= 0);
  const hitSelf = state.body.some((cell, i) => {
    if (cell.x !== next.x || cell.y !== next.y) return false;
    // The tail cell vacates this step unless the snake is growing.
    if (!willGrow && i === state.body.length - 1) return false;
    return true;
  });
  if (hitSelf) {
    crash(state, "trail");
    return;
  }

  const pickupIndex = state.pickups.findIndex((p) => p.x === next.x && p.y === next.y && p.blink <= 0);
  state.body.unshift(next);
  if (pickupIndex < 0) state.body.pop();

  if (pickupIndex >= 0) collectSplat(state, pickupIndex);

  const enemy = state.enemies.find((e) => e.x === next.x && e.y === next.y);
  if (enemy) bumpEnemy(state, enemy);
}

function collectSplat(state, index) {
  const pickup = state.pickups[index];
  state.pickups.splice(index, 1);
  state.splatsCollected += 1;

  if (state.lastCollectAt != null && state.t - state.lastCollectAt <= 6) {
    state.comboStep += 1;
  } else {
    state.comboStep = 0;
  }
  const bonus = comboBonus(state.comboStep);
  state.comboTotal += bonus;
  state.lastCollectAt = state.t;
  state.chargeUntil = state.t + chargeDuration(state.t);
  state.events.push({ type: "splat", colour: pickup.colour, bonus });
  ensurePickups(state);
}

function bumpEnemy(state, enemy) {
  if (enemy.mode === "stun" || enemy.mode === "recover") return;
  if (state.t > state.chargeUntil) return;
  enemy.mode = "stun";
  enemy.modeAge = 0;
  enemy.chopTarget = null;
  state.stuns += 1;
  state.events.push({ type: "stun", kind: enemy.kind });
}

function crash(state, reason) {
  state.alive = false;
  state.crash = reason;
  state.events.push({ type: "crash", reason });
}

export function charged(state) {
  return state.alive && state.t <= state.chargeUntil;
}

export function currentScore(state) {
  return finalScore({
    tEff: state.tEff,
    splats: state.splatsCollected,
    stuns: state.stuns,
    length: state.body.length,
    comboTotal: state.comboTotal,
  });
}

export function snapshot(state) {
  return {
    t: state.t,
    alive: state.alive,
    score: currentScore(state),
    splats: state.splatsCollected,
    stuns: state.stuns,
    length: state.body.length,
    enemies: state.enemies.length,
    warnings: state.warnings.length,
    pickups: state.pickups.length,
    speed: speed(state.t, state.arena),
    charged: charged(state),
    crash: state.crash,
    tEff: state.tEff,
    comboTotal: state.comboTotal,
  };
}
