import { drawTextShadow, textWidth } from "./font.js";
import { loadAssets, MASCOTS } from "./assets.js";
import {
  COLS, ROWS, KIND, blobCol, createGame, fallInterval, ghostPair, highestOccupied,
  loadHigh, neighbors, pairCells, saveHigh, startRound, stepGame,
} from "./rules.js";

const W = 480;
const H = 320;
const STEP = 1000 / 60;
const WELL_X = 160;
const WELL_Y = 44;
const CELL = 20;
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
const KEYMAP = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
  Space: "a", KeyZ: "a", Enter: "start",
  KeyX: "b", ShiftLeft: "b", ShiftRight: "b", KeyK: "b",
  KeyP: "start", Escape: "start", Tab: "select", Backspace: "select", KeyC: "select",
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

function consume(name) { return pressed.has(name); }
function down(name) { return keys.has(name); }
function endFrameInput() { pressed.clear(); }

let images = null;
let audioCtx = null;
const game = createGame();
game.high = loadHigh();

const ui = {
  screen: "title",
  tick: 0,
  paused: false,
  dasDir: 0,
  dasT: 0,
  mascot: 1,
  toast: "",
  toastT: 0,
};

function beep(freq, ms, type = "square", gain = 0.04) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + ms / 1000);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + ms / 1000 + 0.02);
  } catch {}
}

function blit(img, sx, sy, sw, sh, dx, dy) {
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, sw, sh);
}

function drawBlob(piece, x, y, opts = {}) {
  const row = Math.max(0, Math.min(5, piece.kind === KIND.GARBAGE ? 5 : piece.color));
  let col = 0;
  if (opts.ghost) {
    blit(images.blobs, row * 20, 120, 20, 20, x, y);
    return;
  }
  if (opts.pop) col = opts.pop === 1 ? 14 : 15;
  else if (opts.hyped) col = 13;
  else if (opts.fever && piece.kind !== KIND.GARBAGE) {
    blit(images.blobs, (6 + (piece.color % 5)) * 20, 140, 20, 20, x, y);
    return;
  } else if (opts.blink) {
    blit(images.blobs, row * 20, 140, 20, 20, x, y);
    return;
  } else col = blobCol(opts.conn || { u: 0, d: 0, l: 0, r: 0 });
  blit(images.blobs, col * 20, row * 20, 20, 20, x, y);
}

function shroomOrigin(piece, frame) {
  if (piece.kind === KIND.RAINBOW) return { sx: (3 + (frame % 4)) * 20, sy: 20 };
  if (piece.kind === KIND.BOMB) return { sx: (7 + (frame % 2)) * 20, sy: 20 };
  if (piece.color === 4) return { sx: (frame % 3) * 20, sy: 20 };
  return { sx: (piece.color * 3 + (frame % 3)) * 20, sy: 0 };
}

function drawPiece(piece, x, y, opts = {}) {
  if (!piece) return;
  if (piece.kind === KIND.BLOB || piece.kind === KIND.GARBAGE) {
    drawBlob(piece, x, y, opts);
    return;
  }
  if (opts.ghost) {
    ctx.globalAlpha = 1;
    const o = shroomOrigin(piece, 0);
    blit(images.shrooms, o.sx, o.sy, 20, 20, x, y);
    ctx.fillStyle = "rgba(8,4,16,0.35)";
    ctx.fillRect(x, y, 20, 20);
    return;
  }
  if (opts.pop) {
    if (piece.kind === KIND.BOMB) {
      blit(images.shrooms, (9 + (opts.pop % 3)) * 20, 20, 20, 20, x, y);
      return;
    }
    if (piece.kind === KIND.RAINBOW) {
      blit(images.shrooms, (10 + (opts.pop % 2)) * 20, 40, 20, 20, x, y);
      return;
    }
    const o = shroomOrigin(piece, 2);
    blit(images.shrooms, o.sx, o.sy, 20, 20, x, y);
    return;
  }
  const pulse = opts.hyped ? 1 : (Math.floor(ui.tick / 12) % 2);
  const o = shroomOrigin(piece, pulse);
  blit(images.shrooms, o.sx, o.sy, 20, 20, x, y);
}

function padScore(n) {
  return String(Math.max(0, n | 0)).padStart(6, "0").slice(-6);
}

function drawHudDigits(str, x, y, colorRow) {
  const glyphs = "0123456789%:+x!-";
  for (let i = 0; i < str.length; i++) {
    const idx = glyphs.indexOf(str[i]);
    if (idx < 0) continue;
    blit(images.hud, 2 + idx * 6, 36 + colorRow * 10, 5, 7, x + i * 8, y);
  }
}

function mascotState() {
  if (game.feverTime > 0) return "fever";
  if (game.gameOver || highestOccupied(game.board) <= 3) return "danger";
  if (game.phase === "pop" || game.lastChain >= 2) return "hyped";
  return "idle";
}

function drawBackground() {
  ctx.drawImage(images.bg0, 0, 0);
  ctx.drawImage(images.bg1, 0, 0);
}

function drawTitle() {
  drawBackground();
  ctx.drawImage(images.logo, 80, 36);
  const mascot = MASCOTS[ui.mascot];
  blit(images.mascots, mascot.idle[0], mascot.idle[1], 48, 48, 216, 148);
  drawTextShadow(ctx, mascot.name, W / 2, 200, PAL.cyan, PAL.ink, 1, "center");
  drawTextShadow(ctx, "PUYO DROP  ·  8x12 WELL", W / 2, 222, PAL.lime, PAL.ink, 1, "center");
  drawTextShadow(ctx, "HIGH " + padScore(game.high), W / 2, 242, PAL.gold, PAL.ink, 1, "center");
  if ((ui.tick >> 4) & 1) drawTextShadow(ctx, "PRESS START  OR  A", W / 2, 272, PAL.magL, PAL.ink, 1, "center");
  drawTextShadow(ctx, "ARROWS MOVE   A/B ROTATE   SELECT HOLD", W / 2, 296, PAL.boneS, PAL.ink, 1, "center");
}

function drawWellPieces() {
  const popping = new Set(game.poppedCells.map((c) => c.x + "," + c.y));
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const piece = game.board[y][x];
      if (!piece) continue;
      const px = WELL_X + x * CELL;
      const py = WELL_Y + y * CELL;
      const pop = popping.has(x + "," + y);
      drawPiece(piece, px, py, {
        conn: neighbors(game.board, x, y),
        pop: pop ? (game.phaseT < 8 ? 1 : 2) : 0,
        hyped: pop,
        fever: game.feverTime > 0 && !pop,
        blink: !pop && piece.kind === KIND.BLOB && (ui.tick % 90) < 6,
      });
    }
  }
  if (game.pair && game.phase === "fall") {
    const ghost = ghostPair(game.board, game.pair);
    for (const c of pairCells(ghost)) {
      if (c.y < 0) continue;
      drawPiece(c.piece, WELL_X + c.x * CELL, WELL_Y + c.y * CELL, { ghost: true });
    }
    for (const c of pairCells(game.pair)) {
      if (c.y < 0) continue;
      drawPiece(c.piece, WELL_X + c.x * CELL, WELL_Y + c.y * CELL, { conn: { u: 0, d: 0, l: 0, r: 0 } });
    }
  }
}

function drawSidePanels() {
  const mascot = MASCOTS[(ui.mascot + game.level - 1) % MASCOTS.length];
  const pose = mascot[mascotState()] || mascot.idle;
  blit(images.mascots, pose[0], pose[1], 48, 48, 70, 48);
  drawTextShadow(ctx, mascot.name, 94, 104, PAL.cyan, PAL.ink, 1, "center");

  const chain = game.phase === "pop" || game.lastChain ? Math.max(game.chain, game.lastChain) : 0;
  if (chain > 0) {
    drawTextShadow(ctx, "x" + chain, 94, 148, PAL.lime, PAL.ink, 2, "center");
    drawTextShadow(ctx, chain >= 2 ? "COMBO!" : "CHAIN", 94, 168, PAL.orange, PAL.ink, 1, "center");
  } else {
    drawTextShadow(ctx, "x0", 94, 150, PAL.boneS, PAL.ink, 2, "center");
  }

  const segs = game.feverTime > 0 ? 14 : game.fever;
  const cols = ["#39107B", "#6B1CD6", "#9C4DFF", "#00698C", "#18E7FF", "#9CF7FF", "#297900", "#8CFF18", "#CEFF6B", "#FFEB39", "#FF7918", "#FFB242", "#FF2CB5", "#FF79DE"];
  ctx.fillStyle = PAL.void;
  ctx.fillRect(48, 231, 92, 12);
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i < segs ? cols[i] : "#100821";
    ctx.fillRect(52 + i * 6, 233, 5, 8);
  }
  const pct = Math.round((segs / 14) * 100);
  drawTextShadow(ctx, pct + "% HOT!", 94, 254, PAL.gold, PAL.ink, 1, "center");
  drawTextShadow(ctx, game.feverTime > 0 ? "FEVER!" : segs >= 12 ? "READY!" : "DRIP...", 94, 268, game.feverTime > 0 ? PAL.mag : PAL.lime, PAL.ink, 1, "center");

  if (game.next) {
    drawPiece(game.next.child, 350, 56);
    drawPiece(game.next.axis, 350, 78);
  }
  if (game.hold) {
    drawPiece(game.hold.child, 404, 56);
    drawPiece(game.hold.axis, 404, 78);
  }

  drawHudDigits(padScore(game.score), 351, 145, 0);
  drawHudDigits(padScore(Math.max(game.high, game.score)), 351, 203, 2);
  blit(images.hud, 2, 2, 12, 12, 357, 262);
  drawHudDigits(String(game.level).padStart(2, "0"), 379, 260, 1);
}

function drawPopFx() {
  if (game.phase !== "pop" || !game.poppedCells.length) return;
  const mid = game.poppedCells[Math.floor(game.poppedCells.length / 2)];
  const x = WELL_X + mid.x * CELL;
  const y = WELL_Y + mid.y * CELL;
  blit(images.fx, 0, 16, 32, 16, x - 6, y - 10);
  blit(images.fx, 80, 0, 16, 16, x + 8, y - 18);
  blit(images.fx, 1, 33, 38, 10, WELL_X + 28, WELL_Y + 70);
  if (game.chain >= 2) {
    const chain = Math.min(5, game.chain);
    blit(images.fx, 2 + (chain - 2) * 16, 44, 14, 10, WELL_X + 78, WELL_Y + 70);
  }
  if (game.pendingScore) {
    const label = "+" + game.pendingScore;
    drawTextShadow(ctx, label, WELL_X + 80, WELL_Y + 52, PAL.gold, PAL.ink, 1, "center");
  }
  if (game.feverTime > 0) blit(images.fx, 81, 33, 36, 10, WELL_X + 62, WELL_Y + 88);
}

function drawPlay() {
  drawBackground();
  ctx.fillStyle = PAL.void;
  ctx.fillRect(WELL_X, WELL_Y, COLS * CELL, ROWS * CELL);
  drawWellPieces();
  ctx.drawImage(images.frame, 0, 0);
  drawSidePanels();
  drawPopFx();
  if (ui.paused) {
    ctx.fillStyle = "rgba(8,4,16,0.72)";
    ctx.fillRect(160, 140, 160, 40);
    drawTextShadow(ctx, "PAUSED", W / 2, 154, PAL.gold, PAL.ink, 2, "center");
  }
  if (ui.screen === "over") {
    ctx.fillStyle = "rgba(8,4,16,0.78)";
    ctx.fillRect(150, 118, 180, 84);
    drawTextShadow(ctx, "GAME OVER", W / 2, 130, PAL.mag, PAL.ink, 2, "center");
    drawTextShadow(ctx, "SCORE " + padScore(game.score), W / 2, 156, PAL.bone, PAL.ink, 1, "center");
    drawTextShadow(ctx, "START TO RETRY", W / 2, 176, PAL.lime, PAL.ink, 1, "center");
  }
}

function beginPlay() {
  startRound(game);
  game.high = loadHigh();
  ui.screen = game.gameOver ? "over" : "play";
  ui.paused = false;
  ui.mascot = (ui.mascot + 1) % MASCOTS.length;
  beep(660, 80);
}

function handleMeta() {
  if (ui.screen === "title") {
    if (consume("start") || consume("a")) beginPlay();
    return true;
  }
  if (ui.screen === "over") {
    if (consume("start") || consume("a")) beginPlay();
    return true;
  }
  if (consume("start")) {
    ui.paused = !ui.paused;
    beep(ui.paused ? 220 : 520, 50);
    return true;
  }
  return ui.paused;
}

function collectInput() {
  const input = { left: false, right: false, down: false, rotCW: false, rotCCW: false, hold: false, hard: false };
  if (consume("up") || consume("a")) input.rotCW = true;
  if (consume("b")) input.rotCCW = true;
  if (consume("select")) input.hold = true;
  input.down = down("down");

  const left = down("left");
  const right = down("right");
  const dir = left && !right ? -1 : right && !left ? 1 : 0;
  if (dir !== ui.dasDir) {
    ui.dasDir = dir;
    ui.dasT = 0;
    if (dir < 0) input.left = true;
    if (dir > 0) input.right = true;
  } else if (dir !== 0) {
    ui.dasT++;
    if (ui.dasT > 12 && (ui.dasT % 3) === 0) {
      if (dir < 0) input.left = true;
      if (dir > 0) input.right = true;
    }
  }
  return input;
}

function update() {
  ui.tick++;
  if (!images) return;
  if (handleMeta()) {
    endFrameInput();
    return;
  }
  const beforePhase = game.phase;
  const beforeScore = game.score;
  const input = collectInput();
  stepGame(game, input);
  if (game.phase === "pop" && beforePhase !== "pop") beep(420 + game.chain * 40, 70);
  if (game.score > beforeScore && game.score > game.high) game.high = saveHigh(game.score);
  if (game.gameOver && ui.screen === "play") {
    ui.screen = "over";
    game.high = saveHigh(game.score);
    beep(140, 220, "sawtooth", 0.05);
  }
  endFrameInput();
}

function draw() {
  ctx.imageSmoothingEnabled = false;
  if (!images) {
    ctx.fillStyle = PAL.void;
    ctx.fillRect(0, 0, W, H);
    drawTextShadow(ctx, "LOADING DRIP DROP", W / 2, 150, PAL.cyan, PAL.ink, 1, "center");
    return;
  }
  if (ui.screen === "title") drawTitle();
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

window.DD = {
  game,
  ui,
  start: beginPlay,
  snapshot() {
    return {
      screen: ui.screen,
      paused: ui.paused,
      score: game.score,
      high: game.high,
      level: game.level,
      chain: game.chain,
      fever: game.fever,
      phase: game.phase,
      gameOver: game.gameOver,
      pieces: game.pieces,
      hold: game.hold,
      next: game.next,
      pair: game.pair,
      board: game.board,
    };
  },
  forceOver() {
    game.gameOver = true;
    game.phase = "over";
    ui.screen = "over";
    game.high = saveHigh(game.score);
  },
  fillDanger() {
    for (let y = 0; y < 2; y++) for (let x = 0; x < COLS; x++) game.board[y][x] = { kind: KIND.BLOB, color: 0 };
    game.pair = null;
    game.gameOver = true;
    game.phase = "over";
    ui.screen = "over";
  },
  plantPop() {
    game.board[11][2] = { kind: KIND.BLOB, color: 0 };
    game.board[11][3] = { kind: KIND.BLOB, color: 0 };
    game.board[10][2] = { kind: KIND.SHROOM, color: 0 };
    game.board[10][3] = { kind: KIND.BLOB, color: 0 };
    game.pair = null;
    game.phase = "settle";
    game.phaseT = 0;
  },
};

loadAssets().then((imgs) => {
  images = imgs;
  ui.screen = "title";
  requestAnimationFrame(loop);
}).catch((err) => {
  console.error(err);
});
