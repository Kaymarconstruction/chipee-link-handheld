import test from "node:test";
import assert from "node:assert/strict";
import {
  ARENAS,
  SPEED_CHECKPOINTS_480,
  chargeDuration,
  comboBonus,
  enemyCount,
  finalScore,
  nibblerK,
  seekProbability,
  snapperK,
  speed,
  splatCount,
  splatLifetime,
  splatMinDistance,
  timeMultiplier,
} from "../js/rules.js";
import { createGame, currentScore, queueTurn, snapshot, tick } from "../js/game.js";

test("480x320 speed stays at the ROC landscape speed", () => {
  for (const [t, expected] of SPEED_CHECKPOINTS_480) {
    const got = Number(speed(t, ARENAS.landscape).toFixed(2));
    assert.equal(got, expected, `t=${t}`);
  }
});

test("round speed uses the ROC round start speed", () => {
  assert.equal(Number(speed(0, ARENAS.round).toFixed(4)), 3.9375);
  assert.equal(speed(0, ARENAS.round) < speed(0, ARENAS.landscape), true);
  assert.ok(speed(1000, ARENAS.round) < 8.5);
  assert.equal(speed(1000, ARENAS.landscape), 4.5);
});

test("enemy counts and spawn gates", () => {
  assert.equal(enemyCount(0), 0);
  assert.equal(enemyCount(19.999), 0);
  assert.equal(enemyCount(20), 1);
  assert.equal(enemyCount(69.999), 1);
  assert.equal(enemyCount(70), 2);
  assert.equal(enemyCount(200), 2);
});

test("enemy step multiples, seek chance, splat timers", () => {
  assert.equal(nibblerK(0), 2);
  assert.equal(nibblerK(60), 1.75);
  assert.equal(nibblerK(120), 1.5);
  assert.equal(nibblerK(180), 1.25);
  assert.equal(snapperK(70), 1.3 - 70 / 300);
  assert.equal(snapperK(120), 0.9);
  assert.equal(seekProbability(0), 0);
  assert.equal(seekProbability(150), 0.5);
  assert.equal(seekProbability(300), 0.6);
  assert.equal(splatCount(44.9), 1);
  assert.equal(splatCount(45), 2);
  assert.equal(splatLifetime(0), 12);
  assert.equal(splatLifetime(60), 10);
  assert.equal(splatLifetime(210), 5);
  assert.equal(chargeDuration(0), 6);
  assert.equal(chargeDuration(60), 5);
  assert.equal(chargeDuration(210), 2.5);
  assert.equal(splatMinDistance(0), 3);
  assert.equal(splatMinDistance(45), 4);
  assert.equal(splatMinDistance(180), 7);
});

test("time multiplier holds, then decays, then floors", () => {
  assert.equal(timeMultiplier(3, null), 0.25);
  assert.equal(timeMultiplier(10, 4), 1);
  assert.equal(timeMultiplier(12, 4), 1);
  assert.equal(timeMultiplier(13, 4), 1 - 0.75 * 0.1);
  assert.equal(timeMultiplier(22, 4), 0.25);
  assert.equal(timeMultiplier(40, 4), 0.25);
});

test("scoring formula and combo cap", () => {
  assert.equal(comboBonus(0), 0);
  assert.equal(comboBonus(1), 10);
  assert.equal(comboBonus(5), 50);
  assert.equal(comboBonus(6), 50);
  // 10s idle, no splats, length 4: floor(8*2.5 + 20) = 40
  assert.equal(finalScore({ tEff: 2.5, splats: 0, stuns: 0, length: 4, comboTotal: 0 }), 40);
  assert.equal(finalScore({ tEff: 10, splats: 2, stuns: 1, length: 6, comboTotal: 10 }), 80 + 200 + 25 + 30 + 10);
});

const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function autopilot(game) {
  const order = ["right", "down", "left", "up"];
  const head = game.body[0];
  const ahead = {
    x: head.x + DIRS[game.dir].x,
    y: head.y + DIRS[game.dir].y,
  };
  const blocked = (cell) =>
    cell.x < 1 ||
    cell.y < 1 ||
    cell.x > game.arena.cols - 2 ||
    cell.y > game.arena.rows - 2 ||
    game.body.some((b, i) => i < game.body.length - 1 && b.x === cell.x && b.y === cell.y);
  if (!blocked(ahead)) return;
  for (const dir of order) {
    const next = { x: head.x + DIRS[dir].x, y: head.y + DIRS[dir].y };
    if (!blocked(next)) {
      queueTurn(game, dir);
      return;
    }
  }
}

function survive(game, seconds) {
  const end = game.t + seconds;
  while (game.alive && game.t < end) {
    autopilot(game);
    tick(game, 0.05);
  }
  assert.equal(game.alive, true, `crashed at ${game.t.toFixed(2)}s`);
}

test("a run stays enemy-free before 20s and warns at 20s", () => {
  const game = createGame({ arenaId: "landscape", seed: 7 });
  game.holdLeader = true;
  tick(game, 19.5);
  assert.equal(game.enemies.length, 0);
  assert.equal(game.warnings.length, 0);
  tick(game, 0.6);
  assert.equal(game.warnings.length + game.enemies.length, 1);
  tick(game, 1.1);
  assert.equal(game.enemies.length, 1);
  assert.equal(game.enemies[0].kind, "nibbler");
  tick(game, 70 - game.t + 0.05);
  assert.equal(game.enemies.length + game.warnings.length, 2);
  const kinds = [...game.enemies, ...game.warnings].map((e) => e.kind).sort();
  assert.deepEqual(kinds, ["nibbler", "snapper"]);
});

test("splats cycle colours and a second pickup appears at 45s", () => {
  const game = createGame({ arenaId: "landscape", seed: 11 });
  game.holdLeader = true;
  assert.equal(game.pickups.length, 1);
  assert.equal(game.pickups[0].colour, "orange");
  tick(game, 44.5);
  assert.equal(game.pickups.length, 1);
  tick(game, 0.6);
  assert.equal(game.pickups.length, 2);
});

test("wall crash ends the run and score uses the approved formula", () => {
  const game = createGame({ arenaId: "round", seed: 3 });
  // Drive into the left wall by turning around is blocked; go up into the top wall.
  queueTurn(game, "up");
  for (let i = 0; i < 40 && game.alive; i++) tick(game, 0.25);
  assert.equal(game.alive, false);
  assert.equal(game.crash, "wall");
  const expected = finalScore({
    tEff: game.tEff,
    splats: game.splatsCollected,
    stuns: game.stuns,
    length: game.body.length,
    comboTotal: game.comboTotal,
  });
  assert.equal(currentScore(game), expected);
});

test("a telegraphed chop shortens the tail and keeps at least 2 segments", () => {
  const game = createGame({ arenaId: "landscape", seed: 4 });
  game.holdLeader = true;
  game.body = [
    { x: 10, y: 8 },
    { x: 9, y: 8 },
    { x: 8, y: 8 },
    { x: 7, y: 8 },
    { x: 6, y: 8 },
  ];
  game.enemies = [{
    kind: "nibbler",
    x: 8,
    y: 9,
    dir: "up",
    stepAcc: 0,
    mode: "windup",
    modeAge: 0.59,
    chopTarget: 2,
    anim: 0,
    face: 1,
  }];
  game.comboStep = 3;
  tick(game, 0.05);
  assert.equal(game.body.length, 2);
  assert.equal(game.comboStep, 0);
  assert.equal(game.alive, true);
});

test("collecting a splat grows the trail and refreshes charge", () => {
  const game = createGame({ arenaId: "landscape", seed: 21 });
  const startLen = game.body.length;
  // Place a splat directly ahead and step onto it.
  game.pickups = [{ x: game.body[0].x + 1, y: game.body[0].y, colour: "orange", age: 0, life: 12, blink: 0, frame: 0 }];
  tick(game, 0.3);
  assert.equal(game.splatsCollected, 1);
  assert.equal(game.body.length, startLen + 1);
  assert.ok(game.chargeUntil > game.t);
  assert.equal(game.lastCollectAt != null, true);
});
