// ROC SK8 SPL@ pickup rules from src/sk8_game.cpp.
// Type 0 = drip token, type 1 = MEGA SPLAT power-up.
// ? blocks always spawn type 1 at (tx*TS, (hy-1)*TS) with vy -2 and emerge 8.
// Runtime update matches ROC: bob += 0.1, collect on 14x14 overlap. vx/vy/emerge
// are stored on spawn the same way ROC stores them; ROC does not integrate them.

export const PICKUP_TOKEN = 0;
export const PICKUP_MEGA = 1;
export const PICKUP_W = 14;
export const PICKUP_H = 14;
export const MEGA_DURATION = 480;
export const MEGA_SCORE = 1000;
export const BLOCK_SCORE = 50;
export const TOKEN_SCORE = 100;
export const GLOW_MEGA_MIN = 240;
export const MEGA_POPUP = 'MEGA SPLAT!';

export function overlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function makePickup(type, x, y, extra = {}) {
  return {
    type,
    x,
    y,
    vx: extra.vx ?? 0,
    vy: extra.vy ?? 0,
    bob: extra.bob ?? 0,
    got: false,
    emerge: extra.emerge ?? 0,
    pop: extra.pop ?? 0,
  };
}

export function spawnBlockMega(tx, hy, ts = 16) {
  return makePickup(PICKUP_MEGA, tx * ts, (hy - 1) * ts, { vy: -2.0, emerge: 8 });
}

export function spawnLevelMega(tx, ty, ts = 16, bob = 0) {
  return makePickup(PICKUP_MEGA, tx * ts, ty * ts, { bob });
}

export function tickPickup(k) {
  if (!k || k.got) return;
  k.bob += 0.1;
}

export function playerHitsPickup(player, pickup) {
  if (!pickup || pickup.got) return false;
  const px = player.x - player.w / 2;
  const py = player.y - player.h;
  return overlap(px, py, player.w, player.h, pickup.x, pickup.y, PICKUP_W, PICKUP_H);
}

export function applyMegaCollect(player) {
  player.megaT = MEGA_DURATION;
  return { score: MEGA_SCORE, popup: MEGA_POPUP };
}
