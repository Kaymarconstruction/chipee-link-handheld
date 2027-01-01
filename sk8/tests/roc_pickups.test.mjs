import assert from 'node:assert/strict';
import {
  BLOCK_SCORE,
  MEGA_DURATION,
  MEGA_POPUP,
  MEGA_SCORE,
  PICKUP_MEGA,
  applyMegaCollect,
  playerHitsPickup,
  spawnBlockMega,
  spawnLevelMega,
  tickPickup,
} from '../src/roc_pickups.js';
import { buildStage1_1, buildStage1_3 } from '../src/issues/issue1_data.js';
import { buildStage2_1, buildStage2_2 } from '../src/issues/issue2_data.js';
import { buildStage3_1 } from '../src/issues/issue3_data.js';
import { buildStage4_1 } from '../src/issues/issue4_data.js';
import { buildStage5_1, buildStage5_3 } from '../src/issues/issue5_data.js';
import { buildStage6_1, buildStage6_3 } from '../src/issues/issue6_data.js';

const LEVEL_STAGES = {
  1: [buildStage1_1, buildStage1_3],
  2: [buildStage2_1, buildStage2_2],
  3: [buildStage3_1],
  4: [buildStage4_1],
  5: [buildStage5_1, buildStage5_3],
  6: [buildStage6_1, buildStage6_3],
};

function questionBlocks(stage) {
  const out = [];
  for (let y = 0; y < stage.h; y++) {
    for (let x = 0; x < stage.w; x++) {
      if (stage.grid[y][x] === 4) out.push({ x, y });
    }
  }
  return out;
}

{
  const spawned = spawnBlockMega(14, 13);
  assert.equal(spawned.type, PICKUP_MEGA);
  assert.equal(spawned.x, 14 * 16);
  assert.equal(spawned.y, 12 * 16);
  assert.equal(spawned.vy, -2.0);
  assert.equal(spawned.emerge, 8);
  assert.equal(spawned.got, false);
  tickPickup(spawned);
  assert.equal(spawned.bob, 0.1);
}

{
  const player = { x: 14 * 16 + 8, y: 12 * 16 + 20, w: 16, h: 28, megaT: 0 };
  const pickup = spawnBlockMega(14, 13);
  assert.equal(playerHitsPickup(player, pickup), true);
  const got = applyMegaCollect(player);
  assert.equal(player.megaT, MEGA_DURATION);
  assert.equal(got.score, MEGA_SCORE);
  assert.equal(got.popup, MEGA_POPUP);
  assert.equal(BLOCK_SCORE, 50);
}

{
  const levelMega = spawnLevelMega(51, 7);
  assert.equal(levelMega.type, PICKUP_MEGA);
  assert.equal(levelMega.x, 51 * 16);
  assert.equal(levelMega.y, 7 * 16);
}

for (const [level, builders] of Object.entries(LEVEL_STAGES)) {
  for (const build of builders) {
    const stage = build();
    const blocks = questionBlocks(stage);
    assert.ok(blocks.length > 0, `Level ${level} stage ${stage.id} should contain ? blocks`);
  }
}

assert.deepEqual(buildStage5_1().megas, [{ x: 51, y: 7 }, { x: 111, y: 7 }]);
assert.deepEqual(buildStage5_3().megas, [{ x: 34, y: 9 }, { x: 61, y: 8 }]);
assert.deepEqual(buildStage6_1().megas, [{ x: 32, y: 9 }, { x: 68, y: 8 }]);
assert.deepEqual(buildStage6_3().megas, [{ x: 36, y: 9 }, { x: 66, y: 8 }]);

console.log('roc_pickups unit tests passed');
