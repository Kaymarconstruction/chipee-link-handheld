import { drawTextShadow, textWidth } from "./font.js";
import { HEROES, loadAssets } from "./assets.js";
import { TILE, T, blocked, buildPalace, buildStreet, tileAt } from "./maps.js";

const W = 480;
const H = 320;
const STEP = 1000 / 60;
const PAL = {
  void: "#000000", ink: "#080410", night: "#100821", uv: "#6B1CD6",
  mag: "#FF2CB5", magL: "#FF79DE", lime: "#8CFF18", limeL: "#CEFF6B",
  cyan: "#18E7FF", cyanL: "#9CF7FF", gold: "#FFEB39", bone: "#F7F3E7",
  boneS: "#BDBAAD", orange: "#FF7918",
};

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;
const params = new URLSearchParams(location.search);
if (params.get("embed") === "handheld" || params.get("embed") === "arcade") document.body.classList.add("embed");

const keys = new Set();
const pressed = new Set();
const held = {
  up: false, down: false, left: false, right: false,
  a: false, b: false, start: false, select: false,
};

const KEYMAP = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
  Space: "a", KeyZ: "a", Enter: "start",
  KeyX: "b", ShiftLeft: "b", ShiftRight: "b", KeyK: "b",
  KeyP: "start", Escape: "start", Tab: "select", Backspace: "select",
};

window.addEventListener("keydown", (e) => {
  const k = KEYMAP[e.code] || KEYMAP[e.key];
  if (!k) return;
  e.preventDefault();
  if (!keys.has(k)) pressed.add(k);
  keys.add(k);
});
window.addEventListener("keyup", (e) => {
  const k = KEYMAP[e.code] || KEYMAP[e.key];
  if (!k) return;
  e.preventDefault();
  keys.delete(k);
});
window.addEventListener("blur", () => keys.clear());

function consume(name) {
  const hit = pressed.has(name) || (name === "a" && pressed.has("start") && state.screen !== "play" && state.screen !== "palace");
  return hit;
}
function endFrameInput() { pressed.clear(); }
function down(name) { return keys.has(name); }

let images = null;
let street = null;
let palace = null;

const state = {
  screen: "boot",
  heroIdx: 0,
  tick: 0,
  score: 0,
  heat: 0,
  tapes: 0,
  combo: 1,
  mission: "ARRIVE AT THE NINTH GATE",
  toast: "",
  toastT: 0,
  paused: false,
  scene: null,
  afterScene: null,
  camX: 0,
  camY: 0,
  map: null,
  player: null,
  blanks: [],
  sweepers: [],
  peds: [],
  shots: [],
  bursts: [],
  decals: [],
  blocks: [],
  flags: {
    sawGate: false,
    phone1: false,
    runStarted: false,
    sawRun: false,
    sweepers: false,
    shop: false,
    tagged: 0,
    phone2: false,
    palace: false,
    initials: { SQK: false, SQT: false, DSH: false, STR: false },
    bossDown: false,
    tapeOut: false,
  },
  boss: null,
  idleStop: 0,
  beamT: 0,
  slamT: 0,
  forgottenFlash: 0,
};

function hero() { return HEROES[state.heroIdx]; }

function toast(msg, frames = 120) {
  state.toast = msg;
  state.toastT = frames;
}

function dirFromVec(dx, dy, fallback = 4) {
  if (!dx && !dy) return fallback;
  const ang = Math.atan2(dy, dx);
  const oct = Math.round(ang / (Math.PI / 4));
  const map = { 0: 2, 1: 3, 2: 4, 3: 5, 4: 6, "-4": 6, "-3": 7, "-2": 0, "-1": 1 };
  return map[oct] ?? fallback;
}

function dirVec(dir) {
  const table = [
    [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1],
  ];
  return table[dir] || [0, 1];
}

function spawnPlayer(map) {
  state.player = {
    x: map.spawn.x, y: map.spawn.y, dir: 2, moving: false,
    anim: 0, cool: 0, stun: 0, inv: 0,
  };
}

function resetLevel() {
  street = buildStreet();
  palace = buildPalace();
  state.score = 0;
  state.heat = 0;
  state.tapes = 0;
  state.combo = 1;
  state.mission = "ARRIVE AT THE NINTH GATE";
  state.paused = false;
  state.flags = {
    sawGate: false, phone1: false, runStarted: false, sawRun: false,
    sweepers: false, shop: false, tagged: 0, phone2: false, palace: false,
    initials: { SQK: false, SQT: false, DSH: false, STR: false },
    bossDown: false, tapeOut: false,
  };
  state.blanks = [];
  state.sweepers = [];
  state.peds = [];
  state.shots = [];
  state.bursts = [];
  state.decals = [];
  state.blocks = [];
  state.boss = null;
  state.idleStop = 0;
  state.beamT = 0;
  state.slamT = 0;
  state.forgottenFlash = 0;
  state.map = street;
  spawnPlayer(street);
  seedStreetActors();
  showScene("scene1", "street");
}

function seedStreetActors() {
  state.peds = [
    { x: 10 * TILE, y: 5 * TILE + 8, dir: 1, forgotten: true, restore: 0, shop: false },
    { x: 20 * TILE, y: 14 * TILE + 8, dir: 3, forgotten: true, restore: 0, shop: false },
    { x: 58 * TILE + 8, y: 14 * TILE + 8, dir: 2, forgotten: true, restore: 0, shop: true },
    { x: 70 * TILE, y: 5 * TILE + 8, dir: 1, forgotten: false, restore: 3, shop: false },
  ];
}

function showScene(id, next) {
  state.screen = "scene";
  state.scene = id;
  state.afterScene = next;
}

function enterStreet() {
  state.screen = "play";
  state.map = street;
  if (!state.player) spawnPlayer(street);
  state.camX = 0;
  state.camY = 0;
}

function enterPalace() {
  state.screen = "palace";
  state.map = palace;
  spawnPlayer(palace);
  state.player.dir = 0;
  state.shots = [];
  state.bursts = [];
  state.blocks = [];
  state.boss = {
    x: 15 * TILE, y: 6 * TILE, hp: 12, frame: 0, timer: 0, hurt: 0,
  };
  state.mission = "BEAT HIGH SCORE";
  toast("HIGH SCORE: INSERT COIN");
}

function addScore(n) {
  state.score += n * state.combo;
}

function bumpHeat(n) {
  state.heat = Math.max(0, Math.min(5, state.heat + n));
}

function fireSplat() {
  const p = state.player;
  if (!p || p.cool > 0 || p.stun > 0) return;
  const [dx, dy] = dirVec(p.dir);
  const len = Math.hypot(dx, dy) || 1;
  state.shots.push({
    x: p.x + (dx / len) * 10,
    y: p.y + (dy / len) * 10,
    vx: (dx / len) * 4.2,
    vy: (dy / len) * 4.2,
    life: 36,
    color: hero().splat,
  });
  p.cool = 14;
}

function spawnBurst(x, y) {
  state.bursts.push({ x, y, t: 0 });
  state.decals.push({ x, y, v: (state.tick >> 3) % 3 });
  if (state.decals.length > 40) state.decals.shift();
}

function tryMove(ent, nx, ny, radius) {
  const map = state.map;
  if (!blocked(map, nx, ent.y, radius)) ent.x = nx;
  if (!blocked(map, ent.x, ny, radius)) ent.y = ny;
  ent.x = Math.max(radius, Math.min(map.w * TILE - radius, ent.x));
  ent.y = Math.max(radius, Math.min(map.h * TILE - radius, ent.y));
}

function nearTile(ent, tx, ty, dist = 34) {
  const x = tx * TILE + 8;
  const y = ty * TILE + 8;
  return Math.hypot(ent.x - x, ent.y - y) <= dist;
}

function updateCamera() {
  const map = state.map;
  const p = state.player;
  const maxX = Math.max(0, map.w * TILE - W);
  const maxY = Math.max(0, map.h * TILE - H);
  state.camX = Math.max(0, Math.min(maxX, Math.round(p.x - W / 2)));
  state.camY = Math.max(0, Math.min(maxY, Math.round(p.y - H / 2)));
}

function spawnBlanks() {
  if (state.blanks.length) return;
  state.blanks = [
    { x: 40 * TILE, y: 4 * TILE, dir: 4, stun: 0, anim: 0, homeX: 40 * TILE },
    { x: 40 * TILE, y: 16 * TILE, dir: 0, stun: 0, anim: 0, homeX: 40 * TILE },
    { x: 36 * TILE, y: 10 * TILE, dir: 2, stun: 0, anim: 0, homeX: 36 * TILE },
  ];
}

function spawnSweepers() {
  if (state.sweepers.length) return;
  state.sweepers = [
    { x: 50 * TILE, y: 8 * TILE, dir: 2, stun: 0, anim: 0, sweep: 0 },
    { x: 56 * TILE, y: 12 * TILE, dir: 6, stun: 0, anim: 0, sweep: 0 },
  ];
}

function updatePlayer() {
  const p = state.player;
  if (p.cool > 0) p.cool--;
  if (p.stun > 0) p.stun--;
  if (p.inv > 0) p.inv--;
  let dx = 0, dy = 0;
  if (p.stun <= 0) {
    if (down("left")) dx -= 1;
    if (down("right")) dx += 1;
    if (down("up")) dy -= 1;
    if (down("down")) dy += 1;
  }
  p.moving = !!(dx || dy);
  if (p.moving) {
    const len = Math.hypot(dx, dy);
    const speed = state.screen === "palace" ? 1.7 : 1.85;
    tryMove(p, p.x + (dx / len) * speed, p.y + (dy / len) * speed, 10);
    p.dir = dirFromVec(dx, dy, p.dir);
    p.anim++;
    state.idleStop = 0;
  } else {
    p.anim++;
    if (state.flags.runStarted && state.screen === "play") {
      state.idleStop++;
      if (state.idleStop === 90) {
        bumpHeat(1);
        toast("THE CITY NOTICES. KEEP MOVING.");
      }
    }
  }
  if (consume("b")) fireSplat();
}

function updateShots() {
  for (const s of state.shots) {
    s.x += s.vx;
    s.y += s.vy;
    s.life--;
    if (blocked(state.map, s.x, s.y, 3)) s.life = 0;
  }
  state.shots = state.shots.filter((s) => {
    if (s.life > 0) return true;
    spawnBurst(s.x, s.y);
    return false;
  });
  for (const b of state.bursts) b.t++;
  state.bursts = state.bursts.filter((b) => b.t < 16);
}

function hitBySplat(ent, radius = 16) {
  for (const s of state.shots) {
    if (Math.hypot(s.x - ent.x, s.y - ent.y) <= radius) {
      s.life = 0;
      return true;
    }
  }
  return false;
}

function chase(ent, speed, radius) {
  const p = state.player;
  const dx = p.x - ent.x;
  const dy = p.y - ent.y;
  const dist = Math.hypot(dx, dy) || 1;
  tryMove(ent, ent.x + (dx / dist) * speed, ent.y + (dy / dist) * speed, radius);
  ent.dir = dirFromVec(dx, dy, ent.dir);
}

function updateBlanks() {
  const p = state.player;
  for (const e of state.blanks) {
    e.anim++;
    if (e.stun > 0) { e.stun--; continue; }
    if (hitBySplat(e, 18)) {
      e.stun = 150;
      addScore(150);
      bumpHeat(-1);
      toast("SPLAT!");
      continue;
    }
    const dist = Math.hypot(p.x - e.x, p.y - e.y);
    // Chase art is not in the pack; skate frames are used while closing in.
    if (state.heat > 0 && dist < 150) chase(e, 1.15 + state.heat * 0.08, 10);
    else {
      const [vx, vy] = dirVec(e.dir);
      tryMove(e, e.x + vx * 0.7, e.y + vy * 0.7, 10);
      if (blocked(state.map, e.x + vx * 8, e.y + vy * 8, 10) || Math.random() < 0.01) {
        e.dir = (e.dir + 2) % 8;
      }
    }
    if (dist < 16 && p.inv <= 0 && e.stun <= 0) {
      bumpHeat(1);
      p.inv = 40;
      p.stun = 12;
      toast("BLANK PATROL");
    }
  }
}

function updateSweepers() {
  const p = state.player;
  for (const e of state.sweepers) {
    e.anim++;
    e.sweep++;
    if (e.stun > 0) { e.stun--; continue; }
    if (hitBySplat(e, 18)) {
      e.stun = 160;
      addScore(200);
      bumpHeat(-1);
      toast("SPLAT!");
      continue;
    }
    const [vx, vy] = dirVec(e.dir);
    tryMove(e, e.x + vx * 0.85, e.y + vy * 0.85, 12);
    if (blocked(state.map, e.x + vx * 10, e.y + vy * 10, 12)) e.dir = (e.dir + 4) % 8;
    if (e.sweep % 50 === 0) {
      const tx = Math.floor(e.x / TILE);
      const ty = Math.floor(e.y / TILE);
      if (tx >= 0 && ty >= 0 && tx < street.w && ty < street.h) {
        const id = street.tiles[ty * street.w + tx];
        if (id === T.ASPH || id === T.ASPH2) street.tiles[ty * street.w + tx] = T.STATIC_A1;
      }
    }
    if (Math.hypot(p.x - e.x, p.y - e.y) < 16 && p.inv <= 0) {
      bumpHeat(1);
      p.inv = 36;
      toast("SLUDGE SWEEP");
    }
  }
}

function updatePeds() {
  for (const n of state.peds) {
    if (n.restore > 0 && n.restore < 3) n.restore++;
    const closeSplat = consume("b") && Math.hypot(state.player.x - n.x, state.player.y - n.y) < 28;
    if (n.forgotten && (hitBySplat(n, 22) || closeSplat)) {
      n.forgotten = false;
      n.restore = 1;
      addScore(250);
      toast(n.shop ? "WHO... AM I?" : "COLOUR RETURNS");
      if (n.shop) state.flags.shop = true;
    }
  }
}

function updateStreetLogic() {
  const p = state.player;
  const f = state.flags;
  if (!f.phone1 && nearTile(p, 14, 14, 36) && consume("a")) {
    f.phone1 = true;
    showScene("scene2", "afterPhone1");
    return;
  }
  if (f.runStarted && !f.sawRun && p.x > 24 * TILE) {
    f.sawRun = true;
    spawnBlanks();
    bumpHeat(1);
    showScene("scene3", "street");
    return;
  }
  if (f.sawRun && !f.sweepers && p.x > 46 * TILE) {
    f.sweepers = true;
    spawnSweepers();
    bumpHeat(1);
    state.mission = "MISSION 02: TAG THE WALL";
    showScene("scene4", "street");
    return;
  }
  if (f.sweepers && f.tagged < 2) {
    for (const tag of street.tags) {
      const id = street.tiles[tag.ty * street.w + tag.tx];
      if (id === T.TAG0 && nearTile(p, tag.tx, tag.ty, 28) && consume("a")) {
        street.tiles[tag.ty * street.w + tag.tx] = T.TAG1;
        f.tagged++;
        addScore(300);
        toast("TAG THE WALL");
        if (f.tagged >= 2) state.mission = "FIND THE SECOND PAYPHONE";
      }
    }
  }
  if (f.tagged >= 2 && !f.phone2 && nearTile(p, 74, 14, 36) && consume("a")) {
    f.phone2 = true;
    street.tiles[14 * street.w + 74] = T.PHONE_LIT;
    state.mission = "MISSION 03: PIXEL PALACE";
    toast("IT'S IN THE PIXEL PALACE");
  }
  if (f.phone2 && nearTile(p, 88, 14, 32)) {
    f.palace = true;
    showScene("scene5", "palace");
    return;
  }
  for (const ramp of street.ramps) {
    if (nearTile(p, ramp.tx, ramp.ty, 14) && p.moving) {
      addScore(10);
    }
  }
  if (consume("a") && !nearTile(p, 14, 14, 28) && !nearTile(p, 74, 14, 28)) {
    // A is interact / confirm. Trick frames are not in the pack, so a rail pass scores as a callout only.
    for (const rail of street.rails) {
      if (nearTile(p, rail.tx, rail.ty, 16)) {
        addScore(80);
        state.combo = Math.min(8, state.combo + 1);
        toast("TRICK X" + state.combo);
      }
    }
  }
}

function updatePalaceLogic() {
  const p = state.player;
  const boss = state.boss;
  if (!boss) return;
  boss.timer++;
  if (boss.hurt > 0) boss.hurt--;
  if (!state.flags.bossDown) {
    const cycle = boss.timer % 180;
    if (cycle < 70) boss.frame = 0;
    else if (cycle < 110) {
      boss.frame = 1;
      if (cycle === 80) {
        state.blocks.push({ x: 40 + Math.random() * 400, y: -16, vy: 1.6 + Math.random(), kind: (state.tick >> 2) % 4 });
        state.blocks.push({ x: 40 + Math.random() * 400, y: -40, vy: 1.8, kind: (state.tick >> 3) % 4 });
      }
    } else {
      boss.frame = 2;
      state.beamT = 18;
    }
    if (hitBySplat(boss, 36)) {
      boss.hp--;
      boss.hurt = 10;
      addScore(120);
      toast("SPLAT!");
    }
    if (state.beamT > 0) {
      state.beamT--;
      if (Math.abs(p.x - boss.x) < 18 && p.inv <= 0) {
        p.stun = 28;
        p.inv = 50;
        state.forgottenFlash = 40;
        toast("GAME OVER BEAM");
      }
    }
    if (boss.hp <= 0) {
      state.flags.bossDown = true;
      boss.frame = 3;
      state.mission = "PUT YOUR NAMES BACK";
      toast("SAY HIS NAME. SKATE YOUR INITIALS.");
    }
  } else {
    boss.frame = 3;
    for (const pad of palace.pads) {
      if (!state.flags.initials[pad.id] && nearTile(p, pad.tx, pad.ty, 16)) {
        state.flags.initials[pad.id] = true;
        addScore(400);
        toast(pad.id);
      }
    }
    const all = Object.values(state.flags.initials).every(Boolean);
    if (all && !state.flags.tapeOut) {
      state.flags.tapeOut = true;
      toast("TAPE 01");
    }
    if (state.flags.tapeOut && Math.hypot(p.x - boss.x, p.y - (boss.y + 28)) < 22 && consume("a")) {
      state.tapes = 1;
      addScore(1000);
      showScene("scene6", "finale");
    }
  }

  for (const b of state.blocks) {
    b.y += b.vy;
    if (Math.hypot(p.x - b.x, p.y - b.y) < 14 && p.inv <= 0) {
      p.inv = 30;
      p.stun = 10;
      bumpHeat(1);
    }
  }
  state.blocks = state.blocks.filter((b) => b.y < H + 20);
}

function updateScene() {
  if (consume("a") || consume("start")) {
    const next = state.afterScene;
    if (next === "street") {
      enterStreet();
      if (!state.flags.phone1) state.mission = "FIND THE PAYPHONE";
    }
    else if (next === "afterPhone1") {
      state.flags.runStarted = true;
      state.heat = 1;
      state.mission = "MISSION 01: PIXEL PALACE";
      enterStreet();
      toast("DON'T STOP. THE CITY NOTICES.");
    } else if (next === "palace") enterPalace();
    else if (next === "finale") state.screen = "finale";
  }
}

function updateSelect() {
  if (consume("left")) state.heroIdx = (state.heroIdx + 3) % 4;
  if (consume("right") || consume("select")) state.heroIdx = (state.heroIdx + 1) % 4;
  if (consume("a") || consume("start")) resetLevel();
}

function updateFinale() {
  if (consume("a") || consume("start")) {
    state.screen = "select";
  }
}

function update() {
  state.tick++;
  if (state.toastT > 0) state.toastT--;
  if (state.forgottenFlash > 0) state.forgottenFlash--;

  if (state.screen === "select") updateSelect();
  else if (state.screen === "scene") updateScene();
  else if (state.screen === "finale") updateFinale();
  else if (state.screen === "play" || state.screen === "palace") {
    if (consume("start")) state.paused = !state.paused;
    if (!state.paused) {
      updatePlayer();
      updateShots();
      if (state.screen === "play") {
        updateBlanks();
        updateSweepers();
        updatePeds();
        updateStreetLogic();
      } else {
        updatePalaceLogic();
      }
      updateCamera();
    }
  }
  endFrameInput();
}

function drawTile(id, dx, dy) {
  const col = id & 15;
  const row = id >> 4;
  ctx.drawImage(images.tiles, col * 16, row * 16, 16, 16, dx, dy, 16, 16);
}

function drawMap() {
  const map = state.map;
  const x0 = Math.floor(state.camX / TILE);
  const y0 = Math.floor(state.camY / TILE);
  const x1 = Math.min(map.w - 1, x0 + 31);
  const y1 = Math.min(map.h - 1, y0 + 21);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      let id = map.tiles[ty * map.w + tx];
      if (map.kind === "street") {
        const phone = map.phones.find((p) => p.tx === tx && p.ty === ty);
        if (phone && phone.id === 1 && !state.flags.phone1 && (state.tick >> 3) % 2) id = T.PHONE_LIT;
        if (phone && phone.id === 2 && state.flags.tagged >= 2 && !state.flags.phone2 && (state.tick >> 3) % 2) id = T.PHONE_LIT;
      }
      drawTile(id, tx * TILE - state.camX, ty * TILE - state.camY);
    }
  }
  if (map.kind === "street") {
    for (const phone of map.phones) {
      const ringing = (phone.id === 1 && !state.flags.phone1) || (phone.id === 2 && state.flags.tagged >= 2 && !state.flags.phone2);
      const fr = ringing ? Math.floor(state.tick / 8) % 4 : 0;
      ctx.drawImage(images.props, fr * 32, 0, 32, 32, phone.tx * TILE - 8 - state.camX, phone.ty * TILE - 8 - state.camY, 32, 32);
    }
  }
}

function drawSheet(img, col, row, fw, fh, x, y) {
  ctx.drawImage(img, col * fw, row * fh, fw, fh, Math.round(x - fw / 2), Math.round(y - fh / 2), fw, fh);
}

function drawHeroAt(x, y, dir, moving, anim, sheet) {
  const row = moving ? 2 + (Math.floor(anim / 6) % 4) : Math.floor(anim / 16) % 2;
  drawSheet(images[sheet], dir, row, 48, 48, x, y);
}

function drawProp(sx, sy, sw, sh, x, y) {
  ctx.drawImage(images.props, sx, sy, sw, sh, Math.round(x - sw / 2), Math.round(y - sh / 2), sw, sh);
}

function drawWorldActors() {
  const camX = state.camX, camY = state.camY;
  for (const d of state.decals) {
    ctx.drawImage(images.props, 128 + d.v * 16, 64, 16, 16, Math.round(d.x - camX - 8), Math.round(d.y - camY - 8), 16, 16);
  }
  if (state.map.kind === "street") {
    for (const n of state.peds) {
      let row = 2;
      const col = n.dir === 0 ? 0 : n.dir === 2 ? 1 : n.dir === 4 ? 2 : 3;
      if (n.forgotten) row = 6 + (Math.floor(state.tick / 12) % 2);
      else if (n.restore > 0 && n.restore < 3) row = 7 + n.restore;
      else row = 2 + (Math.floor(state.tick / 16) % 2);
      drawSheet(images.peds, col, row, 32, 32, n.x - camX, n.y - camY);
    }
    for (const e of state.blanks) {
      const row = e.stun > 0 ? 6 + (Math.floor(e.anim / 10) % 2) : 2 + (Math.floor(e.anim / 6) % 4);
      drawSheet(images.blank, e.dir, row, 48, 48, e.x - camX, e.y - camY);
    }
    for (const e of state.sweepers) {
      const row = e.stun > 0 ? 4 + (Math.floor(e.anim / 10) % 2) : (e.sweep % 40 < 20 ? Math.floor(e.anim / 8) % 2 : 2 + (Math.floor(e.anim / 8) % 2));
      drawSheet(images.sweeper, e.dir, row, 48, 48, e.x - camX, e.y - camY);
    }
  }
  if (state.screen === "palace" && state.boss) {
    const b = state.boss;
    ctx.drawImage(images.boss, b.frame * 96, 0, 96, 96, Math.round(b.x - camX - 48), Math.round(b.y - camY - 48), 96, 96);
    if (state.flags.tapeOut) {
      const fr = Math.floor(state.tick / 8) % 4;
      drawProp(fr * 16, 64, 16, 16, b.x - camX, b.y - camY + 36);
    }
    if (state.flags.bossDown) {
      for (const pad of palace.pads) {
        const lit = state.flags.initials[pad.id];
        drawTextShadow(ctx, pad.id, pad.tx * TILE + 8 - camX, pad.ty * TILE + 4 - camY, lit ? PAL.lime : PAL.gold, PAL.ink, 1, "center");
      }
    }
    for (const blk of state.blocks) {
      const ids = [T.BLOCK_M, T.BLOCK_C, T.BLOCK_L, T.BLOCK_O];
      drawTile(ids[blk.kind], Math.round(blk.x - camX - 8), Math.round(blk.y - camY - 8));
    }
    if (state.beamT > 0) {
      ctx.fillStyle = "#F7F3E7";
      ctx.fillRect(Math.round(b.x - camX - 8), Math.round(b.y - camY + 20), 16, 220);
    }
  }
  for (const s of state.shots) {
    const fr = Math.floor(state.tick / 4) % 4;
    ctx.drawImage(images.props, 64 + ((s.color + fr) % 4) * 16, 64, 16, 16, Math.round(s.x - camX - 8), Math.round(s.y - camY - 8), 16, 16);
  }
  for (const b of state.bursts) {
    const fr = Math.min(3, Math.floor(b.t / 4));
    ctx.drawImage(images.props, fr * 32, 32, 32, 32, Math.round(b.x - camX - 16), Math.round(b.y - camY - 16), 32, 32);
  }
  const p = state.player;
  if (p) {
    if (state.forgottenFlash > 0 && (state.tick >> 2) % 2) ctx.globalAlpha = 1;
    drawHeroAt(p.x - camX, p.y - camY, p.dir, p.moving, p.anim, hero().sheet);
  }
}

function drawHud() {
  ctx.drawImage(images.hud, 2, 2, 180, 26, 4, 4, 180, 26);
  ctx.fillStyle = PAL.night;
  ctx.fillRect(10, 10, 168, 16);
  drawTextShadow(ctx, "SCORE " + String(state.score).padStart(5, "0"), 12, 10, PAL.gold);
  drawTextShadow(ctx, "TRICK X" + state.combo + "  TAPES: " + state.tapes, 12, 19, PAL.cyanL);

  ctx.fillStyle = PAL.night;
  ctx.fillRect(4, 32, 118, 18);
  ctx.strokeStyle = PAL.mag;
  ctx.strokeRect(4, 32, 118, 18);
  drawTextShadow(ctx, "HEAT", 8, 37, PAL.magL);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < state.heat ? PAL.lime : "#31344A";
    ctx.fillRect(42 + i * 14, 37, 10, 8);
  }

  ctx.drawImage(images.hud, 2, 54, 180, 18, 4, 292, 180, 18);
  ctx.fillStyle = PAL.night;
  ctx.fillRect(8, 296, 172, 10);
  drawTextShadow(ctx, state.mission.slice(0, 28), 10, 297, PAL.lime);

  ctx.drawImage(images.hud, 4 + hero().portrait * 28, 78, 24, 24, 188, 6, 24, 24);
  ctx.drawImage(images.hud, 188, 2, 64, 48, 412, 248, 64, 48);
  if (state.map) {
    const mw = 56, mh = 40;
    const sx = 416, sy = 252;
    const px = sx + Math.round((state.player.x / (state.map.w * TILE)) * mw);
    const py = sy + Math.round((state.player.y / (state.map.h * TILE)) * mh);
    ctx.fillStyle = PAL.lime;
    ctx.fillRect(px, py, 2, 2);
  }

  if (state.toastT > 0) {
    const tw = Math.min(300, textWidth(state.toast) + 16);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(Math.round((W - tw) / 2), 54, tw, 14);
    drawTextShadow(ctx, state.toast, W / 2, 57, PAL.gold, PAL.ink, 1, "center");
  }
}

function drawSelect() {
  ctx.fillStyle = PAL.void;
  ctx.fillRect(0, 0, W, H);
  drawTextShadow(ctx, "WEIRD CITY '97", W / 2, 16, PAL.mag, PAL.ink, 2, "center");
  drawTextShadow(ctx, "ISSUE 001  NEON STRIP", W / 2, 40, PAL.cyan, PAL.ink, 1, "center");
  drawTextShadow(ctx, "PICK YOUR SKATER", W / 2, 58, PAL.gold, PAL.ink, 1, "center");
  HEROES.forEach((h, i) => {
    const x = 60 + i * 110;
    const sel = i === state.heroIdx;
    ctx.strokeStyle = sel ? PAL.gold : PAL.uv;
    ctx.strokeRect(x - 36, 80, 72, 150);
    ctx.drawImage(images.hud, 4 + h.portrait * 28, 78, 24, 24, x - 12, 90, 24, 24);
    drawHeroAt(x, 160, 4, sel && (state.tick >> 3) % 2, state.tick, h.sheet);
    drawTextShadow(ctx, h.name, x, 206, sel ? PAL.gold : PAL.bone, PAL.ink, 1, "center");
  });
  drawTextShadow(ctx, "LEFT/RIGHT  A OR START", W / 2, 250, PAL.cyanL, PAL.ink, 1, "center");
  drawTextShadow(ctx, "B SPLAT   A INTERACT   START PAUSE", W / 2, 270, PAL.boneS, PAL.ink, 1, "center");
  drawTextShadow(ctx, "TOP-DOWN HEROES USE IDLE + SKATE FRAMES", W / 2, 292, PAL.boneS, PAL.ink, 1, "center");
}

function drawScene() {
  ctx.drawImage(images[state.scene], 0, 0);
  ctx.fillStyle = "rgba(8,4,16,0.72)";
  ctx.fillRect(120, 300, 240, 16);
  drawTextShadow(ctx, "A / START TO CONTINUE", W / 2, 304, PAL.gold, PAL.ink, 1, "center");
}

function drawPlay() {
  ctx.fillStyle = PAL.void;
  ctx.fillRect(0, 0, W, H);
  drawMap();
  drawWorldActors();
  drawHud();
  if (state.paused) {
    ctx.fillStyle = "rgba(8,4,16,0.7)";
    ctx.fillRect(140, 130, 200, 50);
    drawTextShadow(ctx, "PAUSED", W / 2, 142, PAL.gold, PAL.ink, 2, "center");
    drawTextShadow(ctx, "START TO SKATE", W / 2, 164, PAL.cyan, PAL.ink, 1, "center");
  }
  if (state.screen === "play") {
    const p = state.player;
    if (!state.flags.phone1 && nearTile(p, 14, 14, 36)) {
      drawTextShadow(ctx, "A: ANSWER PAYPHONE", W / 2, 72, PAL.magL, PAL.ink, 1, "center");
    } else if (state.flags.tagged < 2 && state.flags.sweepers) {
      for (const tag of street.tags) {
        if (nearTile(p, tag.tx, tag.ty, 28) && street.tiles[tag.ty * street.w + tag.tx] === T.TAG0) {
          drawTextShadow(ctx, "A: TAG THE WALL", W / 2, 72, PAL.magL, PAL.ink, 1, "center");
        }
      }
    } else if (state.flags.tagged >= 2 && !state.flags.phone2 && nearTile(p, 74, 14, 36)) {
      drawTextShadow(ctx, "A: ANSWER PAYPHONE", W / 2, 72, PAL.magL, PAL.ink, 1, "center");
    } else if (state.flags.phone2 && nearTile(p, 88, 14, 28)) {
      drawTextShadow(ctx, "PIXEL PALACE", W / 2, 72, PAL.gold, PAL.ink, 1, "center");
    }
  }
  if (state.screen === "palace" && state.flags.tapeOut) {
    drawTextShadow(ctx, "A: TAKE TAPE 01", W / 2, 72, PAL.gold, PAL.ink, 1, "center");
  }
}

function drawFinale() {
  ctx.drawImage(images.scene6, 0, 0);
  ctx.fillStyle = "rgba(8,4,16,0.72)";
  ctx.fillRect(90, 300, 300, 16);
  drawTextShadow(ctx, "DISTRICT 01 CLEARED  A: SKATERS", W / 2, 304, PAL.gold, PAL.ink, 1, "center");
}

function draw() {
  ctx.imageSmoothingEnabled = false;
  if (!images) {
    ctx.fillStyle = PAL.void;
    ctx.fillRect(0, 0, W, H);
    drawTextShadow(ctx, "LOADING WEIRD CITY '97", W / 2, 150, PAL.cyan, PAL.ink, 1, "center");
    return;
  }
  if (state.screen === "select") drawSelect();
  else if (state.screen === "scene") drawScene();
  else if (state.screen === "finale") drawFinale();
  else drawPlay();
}

let last = performance.now();
let acc = 0;
function loop(now) {
  acc += now - last;
  last = now;
  if (acc > 250) acc = 250;
  while (acc >= STEP) {
    update();
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(loop);
}

window.WC = {
  state,
  snapshot() {
    return {
      screen: state.screen,
      scene: state.scene,
      hero: hero().id,
      score: state.score,
      heat: state.heat,
      tapes: state.tapes,
      mission: state.mission,
      flags: state.flags,
      player: state.player,
    };
  },
};

loadAssets().then((imgs) => {
  images = imgs;
  state.screen = "select";
  requestAnimationFrame(loop);
}).catch((err) => {
  console.error(err);
  state.screen = "boot";
});
