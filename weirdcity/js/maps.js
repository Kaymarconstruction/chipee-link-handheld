export const TILE = 16;

// Tile ids packed as col + row * 16 from tileset_neon_strip.png.
export const T = {
  ASPH: 0,
  ASPH2: 1,
  CRACK: 2,
  LANE_H: 3,
  LANE_V: 4,
  CROSS_H: 5,
  CROSS_V: 6,
  ARR_E: 8,
  EDGE_N: 11,
  EDGE_S: 12,
  EDGE_W: 13,
  EDGE_E: 14,
  MANHOLE: 15,
  SW: 16,
  SW_N: 17,
  SW_S: 19,
  SW_MAG: 29,
  SW_CYAN: 30,
  ROOF: 32,
  ROOF_N: 33,
  ROOF_E: 34,
  ROOF_S: 35,
  ROOF_W: 36,
  ROOF_NW: 37,
  ROOF_NE: 38,
  ROOF_SE: 39,
  ROOF_SW: 40,
  VENT: 41,
  SKYLIGHT: 42,
  AC: 43,
  CROWN: 47,
  AWN_M: 48,
  AWN_C: 49,
  MAT: 50,
  CRT: 53,
  SIGN_SK8: 54,
  SIGN_DRP: 55,
  SIGN_97: 56,
  SIGN_ARC: 57,
  SIGN_VHS: 59,
  SIGN_REC: 60,
  RAMP_E: 65,
  RAIL_H: 74,
  DUMP: 80,
  CRATE: 81,
  FENCE_H: 82,
  PUDDLE: 84,
  PHONE: 85,
  PHONE_LIT: 86,
  TAG0: 93,
  TAG1: 94,
  RACK: 95,
  STATIC_A1: 97,
  STATIC_A2: 98,
  STATIC_A3: 99,
  STATIC_S1: 113,
  PULSE0: 120,
  CARPET: 128,
  NEONFL: 129,
  BOARDFL: 130,
  STEPS: 131,
  BLOCK_M: 136,
  BLOCK_C: 137,
  BLOCK_L: 138,
  BLOCK_O: 139,
  LAMP: 140,
  BOOM: 141,
};

const SOLID = new Set([
  T.ROOF, T.ROOF_N, T.ROOF_E, T.ROOF_S, T.ROOF_W, T.ROOF_NW, T.ROOF_NE, T.ROOF_SE, T.ROOF_SW,
  T.VENT, T.SKYLIGHT, T.AC, T.CROWN, T.AWN_M, T.AWN_C, T.CRT, T.SIGN_SK8, T.SIGN_DRP, T.SIGN_97,
  T.SIGN_ARC, T.SIGN_VHS, T.SIGN_REC, T.DUMP, T.CRATE, T.FENCE_H, T.RACK, T.LAMP,
]);

export function tileSolid(id) {
  return SOLID.has(id);
}

function fill(map, x, y, w, h, id) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      if (xx >= 0 && yy >= 0 && xx < map.w && yy < map.h) map.tiles[yy * map.w + xx] = id;
    }
  }
}

function set(map, x, y, id) {
  if (x >= 0 && y >= 0 && x < map.w && y < map.h) map.tiles[y * map.w + x] = id;
}

function makeMap(w, h, fillId) {
  return { w, h, tiles: new Uint16Array(w * h).fill(fillId) };
}

export function buildStreet() {
  const w = 96;
  const h = 24;
  const map = makeMap(w, h, T.ROOF);
  map.kind = "street";

  // North and south building masses with readable roof edges.
  for (let x = 0; x < w; x++) {
    set(map, x, 0, T.ROOF_N);
    set(map, x, 4, T.ROOF_S);
    set(map, x, 19, T.ROOF_N);
    set(map, x, 23, T.ROOF_S);
  }
  for (let y = 1; y <= 3; y++) {
    set(map, 0, y, T.ROOF_W);
    set(map, w - 1, y, T.ROOF_E);
  }
  for (let y = 20; y <= 22; y++) {
    set(map, 0, y, T.ROOF_W);
    set(map, w - 1, y, T.ROOF_E);
  }
  set(map, 0, 0, T.ROOF_NW); set(map, w - 1, 0, T.ROOF_NE);
  set(map, 0, 4, T.ROOF_SW); set(map, w - 1, 4, T.ROOF_SE);
  set(map, 0, 19, T.ROOF_NW); set(map, w - 1, 19, T.ROOF_NE);
  set(map, 0, 23, T.ROOF_SW); set(map, w - 1, 23, T.ROOF_SE);

  fill(map, 0, 5, w, 1, T.SW);
  fill(map, 0, 6, w, 1, T.EDGE_N);
  fill(map, 0, 7, w, 6, T.ASPH);
  fill(map, 0, 13, w, 1, T.EDGE_S);
  fill(map, 0, 14, w, 1, T.SW);

  for (let x = 1; x < w - 1; x += 2) {
    set(map, x, 9, T.LANE_H);
    set(map, x, 10, T.ASPH2);
  }
  set(map, 8, 10, T.MANHOLE);
  set(map, 22, 8, T.ARR_E);
  set(map, 50, 11, T.MANHOLE);
  set(map, 70, 8, T.ARR_E);

  // Crossroads in the middle of the Strip.
  const cx0 = 38, cx1 = 42;
  fill(map, cx0 + 1, 1, cx1 - cx0 - 1, h - 2, T.ASPH);
  for (let y = 1; y < h - 1; y++) {
    set(map, cx0, y, T.EDGE_W);
    set(map, cx1, y, T.EDGE_E);
    if (y < 7 || y > 12) set(map, 40, y, T.LANE_V);
  }
  for (let x = cx0 + 1; x < cx1; x++) {
    set(map, x, 6, T.CROSS_H);
    set(map, x, 13, T.CROSS_H);
  }
  set(map, 40, 0, T.ROOF);
  set(map, 40, h - 1, T.ROOF);

  // Neon shop signs along the roofs.
  const signs = [T.SIGN_SK8, T.SIGN_DRP, T.SIGN_97, T.SIGN_ARC, T.SIGN_VHS, T.SIGN_REC];
  for (let i = 0; i < 12; i++) {
    const x = 4 + i * 7;
    if (x >= cx0 && x <= cx1) continue;
    set(map, x, 3, signs[i % signs.length]);
    set(map, x + 2, 2, i % 2 ? T.VENT : T.AC);
    set(map, x, 21, signs[(i + 2) % signs.length]);
    set(map, x + 2, 22, i % 2 ? T.SKYLIGHT : T.VENT);
  }

  // Ninth gate plaza at the west end.
  fill(map, 1, 7, 5, 6, T.ASPH2);
  set(map, 2, 5, T.SW_MAG);
  set(map, 3, 5, T.PULSE0);
  set(map, 4, 5, T.SW_CYAN);
  set(map, 3, 14, T.SW_MAG);

  // Payphone corner, Mission 01.
  set(map, 14, 14, T.PHONE_LIT);
  set(map, 15, 14, T.SW_MAG);
  set(map, 13, 15, T.AWN_M);
  set(map, 16, 3, T.SIGN_ARC);

  // Rails, ramps, dumpsters, crates.
  set(map, 26, 5, T.RAIL_H);
  set(map, 27, 5, T.RAIL_H);
  set(map, 28, 5, T.RAIL_H);
  set(map, 32, 11, T.RAMP_E);
  set(map, 46, 14, T.DUMP);
  set(map, 47, 14, T.CRATE);
  set(map, 52, 5, T.PUDDLE);
  set(map, 54, 14, T.LAMP);

  // Forgotten shop and tag wall.
  set(map, 58, 21, T.SIGN_REC);
  set(map, 58, 14, T.MAT);
  set(map, 64, 5, T.TAG0);
  set(map, 65, 5, T.STATIC_S1);
  set(map, 66, 5, T.TAG0);
  set(map, 64, 4, T.AWN_C);
  set(map, 66, 4, T.AWN_C);
  for (let x = 62; x <= 68; x++) set(map, x, 8, T.STATIC_A1);

  // Second payphone and Pixel Palace front.
  set(map, 74, 14, T.PHONE);
  set(map, 75, 14, T.SW_CYAN);
  fill(map, 84, 19, 10, 5, T.ROOF);
  set(map, 86, 19, T.CROWN);
  set(map, 88, 19, T.CROWN);
  set(map, 85, 20, T.SIGN_ARC);
  set(map, 90, 20, T.SIGN_97);
  set(map, 87, 14, T.STEPS);
  set(map, 88, 14, T.MAT);
  set(map, 89, 14, T.STEPS);
  set(map, 86, 15, T.AWN_M);
  set(map, 90, 15, T.AWN_C);
  set(map, 88, 16, T.BOOM);

  map.spawn = { x: 3 * TILE + 8, y: 10 * TILE };
  map.phones = [
    { id: 1, tx: 14, ty: 14 },
    { id: 2, tx: 74, ty: 14 },
  ];
  map.shop = { tx: 58, ty: 14 };
  map.tags = [{ tx: 64, ty: 5 }, { tx: 66, ty: 5 }];
  map.palace = { tx: 88, ty: 14 };
  map.ramps = [{ tx: 32, ty: 11 }];
  map.rails = [{ tx: 26, ty: 5 }, { tx: 27, ty: 5 }, { tx: 28, ty: 5 }];
  return map;
}

export function buildPalace() {
  const w = 30;
  const h = 20;
  const map = makeMap(w, h, T.CARPET);
  map.kind = "palace";
  for (let x = 0; x < w; x++) {
    set(map, x, 0, T.ROOF_N);
    set(map, x, h - 1, T.NEONFL);
  }
  for (let y = 0; y < h; y++) {
    set(map, 0, y, T.ROOF_W);
    set(map, w - 1, y, T.ROOF_E);
  }
  for (let x = 2; x < w - 2; x += 3) {
    set(map, x, 2, T.CRT);
    set(map, x, 17, T.AWN_C);
  }
  for (let x = 11; x <= 18; x++) set(map, x, 4, T.BOARDFL);
  set(map, 14, 18, T.MAT);
  set(map, 15, 18, T.MAT);
  map.spawn = { x: 15 * TILE, y: 16 * TILE };
  map.pads = [
    { id: "SQK", tx: 8, ty: 12 },
    { id: "SQT", tx: 12, ty: 14 },
    { id: "DSH", tx: 18, ty: 14 },
    { id: "STR", tx: 22, ty: 12 },
  ];
  return map;
}

export function tileAt(map, px, py) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return T.ROOF;
  return map.tiles[ty * map.w + tx];
}

export function blocked(map, px, py, radius = 10) {
  const points = [
    [px - radius, py - radius], [px + radius, py - radius],
    [px - radius, py + radius], [px + radius, py + radius],
    [px, py],
  ];
  return points.some(([x, y]) => tileSolid(tileAt(map, x, y)));
}
