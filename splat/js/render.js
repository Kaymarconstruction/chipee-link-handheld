import { CHARACTERS, RAINBOW } from "./rules.js";
import { charged, currentScore } from "./game.js";
import { drawText, drawTextCentered } from "./font.js";
import { leaderSprite, splatSprite } from "./assets.js";
import { bestScore, loadScores } from "./scores.js";
import { drawSelectV2, selectV2Cards, selectV2Layout } from "./select_v2.js";

const C = {
  void: "#000000",
  ink: "#080410",
  nightDeep: "#100821",
  night: "#21104A",
  uvDeep: "#39107B",
  uv: "#6B1CD6",
  uvBright: "#9C4DFF",
  magDeep: "#8C085A",
  mag: "#FF2CB5",
  magLight: "#FF79DE",
  orangeDeep: "#AD3800",
  orange: "#FF7918",
  orangeLight: "#FFB242",
  limeDeep: "#297900",
  lime: "#8CFF18",
  limeGlow: "#CEFF6B",
  cyanDeep: "#00698C",
  cyan: "#18E7FF",
  cyanGlow: "#9CF7FF",
  gold: "#FFEB39",
  bone: "#F7F3E7",
  boneShade: "#BDBAAD",
  concreteDark: "#181821",
  concrete: "#31344A",
  concreteLight: "#5A597B",
};

const RAINBOW_DRAW = {
  orange: { base: C.orange, shade: C.orangeDeep, hi: C.orangeLight },
  purple: { base: C.uv, shade: C.uvDeep, hi: C.uvBright },
  lime: { base: C.lime, shade: C.limeDeep, hi: C.limeGlow },
  pink: { base: C.mag, shade: C.magDeep, hi: C.magLight },
};

export function buttonLayout(arenaId) {
  if (arenaId === "round") {
    // Kept inside the 466 circle: centres and corners stay within r=228 of (233,233).
    return [
      { id: "left", dir: "left", x: 168, y: 400, w: 28, h: 28 },
      { id: "up", dir: "up", x: 219, y: 386, w: 28, h: 28 },
      { id: "down", dir: "down", x: 219, y: 418, w: 28, h: 28 },
      { id: "right", dir: "right", x: 270, y: 400, w: 28, h: 28 },
    ];
  }
  return [
    { id: "left", dir: "left", x: 8, y: 286, w: 26, h: 26 },
    { id: "up", dir: "up", x: 36, y: 272, w: 26, h: 26 },
    { id: "down", dir: "down", x: 36, y: 292, w: 26, h: 20 },
    { id: "right", dir: "right", x: 64, y: 286, w: 26, h: 26 },
  ];
}

export function hitButton(arenaId, x, y) {
  return buttonLayout(arenaId).find((b) => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) || null;
}

function cellOrigin(arena, x, y) {
  return { px: arena.originX + x * arena.cell, py: arena.originY + y * arena.cell };
}

function drawSprite(ctx, img, x, y) {
  if (!img) return;
  ctx.drawImage(img, Math.round(x), Math.round(y));
}

export function render(ctx, view) {
  const { arenaId, arena, screen, images } = view;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = C.void;
  ctx.fillRect(0, 0, arena.width, arena.height);

  if (screen === "select") drawSelect(ctx, view);
  else if (screen === "scores") drawScores(ctx, view);
  else if (screen === "play" || screen === "over") {
    drawArena(ctx, view);
    drawHud(ctx, view);
    if (screen === "play") drawPad(ctx, view);
    if (screen === "over") drawGameOver(ctx, view);
  }

  if (arenaId === "round") maskRound(ctx, arena);
}

function maskRound(ctx, arena) {
  const cx = arena.width / 2;
  const cy = arena.height / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, arena.width, arena.height);
  ctx.arc(cx, cy, 233, 0, Math.PI * 2, true);
  ctx.fillStyle = C.void;
  ctx.fill("evenodd");
  ctx.restore();
}

function drawSelect(ctx, view) {
  const { arena, arenaId, images, selected, bestFlash } = view;
  const v2 = selectV2Layout(arenaId, view.coreEmbed);
  if (v2) {
    drawSelectV2(ctx, v2, view);
    return;
  }
  drawStars(ctx, arena);
  drawTextCentered(ctx, "SPL@ TRAIL", arena.width / 2, arenaId === "round" ? 48 : 16, C.cyan, arenaId === "round" ? 2 : 3);
  drawTextCentered(ctx, "PICK YOUR SKATER", arena.width / 2, arenaId === "round" ? 72 : 46, C.magLight, 1);

  const cards = characterCards(arenaId);
  cards.forEach((card, i) => {
    const ch = CHARACTERS[i];
    const on = selected === ch.id;
    ctx.fillStyle = C.nightDeep;
    ctx.fillRect(card.x, card.y, card.w, card.h);
    ctx.strokeStyle = on ? ch.accent : C.uvDeep;
    ctx.lineWidth = on ? 2 : 1;
    ctx.strokeRect(card.x + 0.5, card.y + 0.5, card.w - 1, card.h - 1);
    if (on) {
      ctx.fillStyle = ch.accent;
      ctx.fillRect(card.x, card.y, 4, 4);
      ctx.fillRect(card.x + card.w - 4, card.y, 4, 4);
      ctx.fillRect(card.x, card.y + card.h - 4, 4, 4);
      ctx.fillRect(card.x + card.w - 4, card.y + card.h - 4, 4, 4);
    }
    const spr = leaderSprite(images, ch.id, "right");
    const scale = arenaId === "round" ? 2 : 2;
    const sx = card.x + Math.floor((card.w - 40 * scale) / 2);
    const sy = card.y + (arenaId === "round" ? 8 : 16);
    ctx.drawImage(spr, sx, sy, 40 * scale, 40 * scale);
    drawTextCentered(ctx, ch.name, card.x + card.w / 2, card.y + card.h - (arenaId === "round" ? 22 : 28), on ? C.bone : C.boneShade, 1);
    const best = bestScore(ch.id);
    drawTextCentered(ctx, best ? `BEST ${best}` : "BEST 0", card.x + card.w / 2, card.y + card.h - 12, C.gold, 1);
  });

  const screenY = arenaId === "round" ? 400 : 292;
  drawTextCentered(ctx, arenaId === "round" ? "SCREEN 466" : "SCREEN 480", arena.width / 2, screenY, C.cyan, 1);
  drawTextCentered(ctx, "ARROWS OR TAP", arena.width / 2, screenY + 12, C.boneShade, 1);
  void bestFlash;
}

export function characterCards(arenaId, coreEmbed = false) {
  const v2 = selectV2Layout(arenaId, coreEmbed);
  if (v2) return selectV2Cards(v2);
  if (arenaId === "round") {
    return [
      { x: 118, y: 96, w: 108, h: 118 },
      { x: 240, y: 96, w: 108, h: 118 },
      { x: 118, y: 226, w: 108, h: 118 },
      { x: 240, y: 226, w: 108, h: 118 },
    ];
  }
  return [
    { x: 16, y: 68, w: 104, h: 176 },
    { x: 128, y: 68, w: 104, h: 176 },
    { x: 240, y: 68, w: 104, h: 176 },
    { x: 352, y: 68, w: 104, h: 176 },
  ];
}

export function hitCard(arenaId, x, y, coreEmbed = false) {
  return characterCards(arenaId, coreEmbed).findIndex((c) => x >= c.x && y >= c.y && x < c.x + c.w && y < c.y + c.h);
}

export function hitScreenToggle(arenaId, x, y) {
  const cy = arenaId === "round" ? 408 : 300;
  return Math.abs(x - (arenaId === "round" ? 233 : 240)) < 70 && Math.abs(y - cy) < 10;
}

function drawStars(ctx, arena) {
  ctx.fillStyle = C.night;
  for (let i = 0; i < 28; i++) {
    const x = (i * 47 + 13) % arena.width;
    const y = (i * 29 + 9) % arena.height;
    ctx.fillRect(x, y, 1, 1);
  }
}

function drawArena(ctx, view) {
  const { arena, game, images } = view;
  // ground
  for (let y = 0; y < arena.rows; y++) {
    for (let x = 0; x < arena.cols; x++) {
      const { px, py } = cellOrigin(arena, x, y);
      const wall = x === 0 || y === 0 || x === arena.cols - 1 || y === arena.rows - 1;
      if (wall) drawWall(ctx, px, py, x, y, arena, game && !game.alive && view.flashWalls);
      else {
        ctx.fillStyle = C.void;
        ctx.fillRect(px, py, 16, 16);
        ctx.fillStyle = C.night;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }

  if (!game) return;

  // trail behind the leader; first segment behind the leader is orange
  for (let i = game.body.length - 1; i >= 1; i--) {
    const colour = RAINBOW[(i - 1) % RAINBOW.length];
    drawSegment(ctx, arena, game.body, i, colour);
  }

  for (const p of game.pickups) {
    const { px, py } = cellOrigin(arena, p.x, p.y);
    if (p.blink > 0 && Math.floor(p.blink * 10) % 2 === 0) continue;
    const frame = Math.floor(p.frame * 6);
    drawSprite(ctx, splatSprite(images, p.colour, frame), px, py);
  }

  for (const w of game.warnings) {
    const { px, py } = cellOrigin(arena, w.x, w.y);
    const pulse = Math.floor(w.age * 8) % 2 === 0;
    ctx.fillStyle = pulse ? C.uvBright : C.uv;
    ctx.fillRect(px + 4, py + 4, 8, 8);
    ctx.fillStyle = C.ink;
    ctx.fillRect(px + 6, py + 6, 4, 4);
  }

  for (const enemy of game.enemies) drawEnemy(ctx, arena, images, enemy);

  for (const poof of game.poofs) {
    const { px, py } = cellOrigin(arena, poof.x, poof.y);
    const frame = Math.min(3, Math.floor(poof.age / 0.11));
    drawSprite(ctx, images[`poof${frame}`], px - 8, py - 8);
  }

  const head = game.body[0];
  const { px, py } = cellOrigin(arena, head.x, head.y);
  const bob = game.alive && Math.floor(game.t * speedBob(game)) % 2 === 0 ? 0 : 1;
  // PB-59: no up/down views while playing; up/down movement keeps the last left/right view.
  const moveDir = (game.dir === "left" || game.dir === "right") ? game.dir : (game.faceDir || "right");
  const spr = leaderSprite(images, game.character, game.alive ? moveDir : "down");
  if (charged(game)) {
    ctx.fillStyle = C.gold;
    ctx.fillRect(px - 2, py - 2, 20, 1);
    ctx.fillRect(px - 2, py + 17, 20, 1);
    ctx.fillRect(px - 2, py - 2, 1, 20);
    ctx.fillRect(px + 17, py - 2, 1, 20);
  }
  drawSprite(ctx, spr, px - 16, py - 16 + bob);

  if (!game.alive) {
    ctx.fillStyle = C.mag;
    ctx.fillRect(px + 2, py + 6, 12, 4);
  }
}

function speedBob(game) {
  return Math.max(2, Math.round(4));
  void game;
}

function drawWall(ctx, px, py, x, y, arena, flash) {
  ctx.fillStyle = flash ? C.bone : C.concreteDark;
  ctx.fillRect(px, py, 16, 16);
  ctx.fillStyle = flash ? C.boneShade : C.concrete;
  ctx.fillRect(px + 1, py + 1, 14, 14);
  ctx.fillStyle = C.uv;
  if (y === 0) ctx.fillRect(px, py + 14, 16, 2);
  if (y === arena.rows - 1) ctx.fillRect(px, py, 16, 2);
  if (x === 0) ctx.fillRect(px + 14, py, 2, 16);
  if (x === arena.cols - 1) ctx.fillRect(px, py, 2, 16);
  ctx.fillStyle = C.concreteLight;
  ctx.fillRect(px + 3, py + 3, 2, 2);
}

function drawSegment(ctx, arena, body, index, colour) {
  const cell = body[index];
  const prev = body[index - 1];
  const next = body[index + 1] || cell;
  const { px, py } = cellOrigin(arena, cell.x, cell.y);
  const pal = RAINBOW_DRAW[colour];
  const horiz = prev.y === cell.y && next.y === cell.y;
  const vert = prev.x === cell.x && next.x === cell.x;

  ctx.fillStyle = C.ink;
  if (horiz || (!vert && prev.y === cell.y)) {
    ctx.fillRect(px, py + 3, 16, 10);
    ctx.fillStyle = pal.shade;
    ctx.fillRect(px, py + 4, 16, 8);
    ctx.fillStyle = pal.base;
    ctx.fillRect(px, py + 5, 16, 6);
    ctx.fillStyle = pal.hi;
    ctx.fillRect(px, py + 5, 16, 2);
  } else if (vert || prev.x === cell.x) {
    ctx.fillRect(px + 3, py, 10, 16);
    ctx.fillStyle = pal.shade;
    ctx.fillRect(px + 4, py, 8, 16);
    ctx.fillStyle = pal.base;
    ctx.fillRect(px + 5, py, 6, 16);
    ctx.fillStyle = pal.hi;
    ctx.fillRect(px + 5, py, 2, 16);
  } else {
    ctx.fillRect(px + 3, py + 3, 10, 10);
    ctx.fillStyle = pal.shade;
    ctx.fillRect(px + 4, py + 4, 8, 8);
    ctx.fillStyle = pal.base;
    ctx.fillRect(px + 5, py + 5, 6, 6);
    ctx.fillStyle = pal.hi;
    ctx.fillRect(px + 5, py + 5, 3, 2);
  }

  // connect toward neighbours so bands meet edge to edge
  const link = (other) => {
    ctx.fillStyle = pal.base;
    if (other.x === cell.x + 1) ctx.fillRect(px + 10, py + 5, 6, 6);
    if (other.x === cell.x - 1) ctx.fillRect(px, py + 5, 6, 6);
    if (other.y === cell.y + 1) ctx.fillRect(px + 5, py + 10, 6, 6);
    if (other.y === cell.y - 1) ctx.fillRect(px + 5, py, 6, 6);
  };
  link(prev);
  if (body[index + 1]) link(next);

  if (!body[index + 1]) {
    // tail drip
    ctx.fillStyle = pal.shade;
    if (prev.x < cell.x) ctx.fillRect(px + 12, py + 11, 2, 3);
    else if (prev.x > cell.x) ctx.fillRect(px + 2, py + 11, 2, 3);
    else ctx.fillRect(px + 7, py + 12, 2, 3);
  }
}

function drawEnemy(ctx, arena, images, enemy) {
  const { px, py } = cellOrigin(arena, enemy.x, enemy.y);
  let frame = "move1";
  if (enemy.mode === "windup") frame = "chop";
  else if (enemy.mode === "stun") frame = "stun";
  else if (enemy.mode === "recover") frame = "recover";
  else frame = Math.floor(enemy.anim * 6) % 2 === 0 ? "move1" : "move2";
  const img = images[`enemy_${enemy.kind}_${frame}`];
  const dx = px - 8;
  const dy = py - 8;
  if (enemy.face < 0 && frame.startsWith("move")) {
    ctx.save();
    ctx.translate(dx + 32, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  } else {
    drawSprite(ctx, img, dx, dy);
  }
}

function drawHud(ctx, view) {
  const { arena, arenaId, game } = view;
  if (!game) return;
  const time = formatClock(game.t);
  const splats = String(game.splatsCollected).padStart(3, "0");
  const score = String(currentScore(game)).padStart(5, "0");
  const best = String(bestScore(game.character)).padStart(5, "0");

  if (arenaId === "landscape") {
    ctx.fillStyle = C.nightDeep;
    ctx.fillRect(0, 0, 480, 32);
    ctx.fillStyle = C.uv;
    ctx.fillRect(0, 30, 480, 2);
    const icon = leaderSprite(view.images, game.character, "right");
    ctx.drawImage(icon, 4, 4, 24, 24);
    drawText(ctx, `TIME ${time}`, 34, 8, C.bone, 1);
    drawText(ctx, `SPLATS ${splats}`, 130, 8, C.lime, 1);
    drawText(ctx, `SCORE ${score}`, 230, 8, C.cyan, 1);
    drawText(ctx, `BEST ${best}`, 340, 8, C.gold, 1);
    drawText(ctx, `LEN ${game.body.length}`, 34, 18, C.boneShade, 1);
  } else {
    drawTextCentered(ctx, `TIME ${time}`, 233, 36, C.bone, 2);
    drawTextCentered(ctx, `SPLATS ${splats}  SCORE ${score}`, 233, 56, C.lime, 1);
    drawTextCentered(ctx, `BEST ${best}`, 233, 448, C.gold, 1);
  }
}

function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function drawPad(ctx, view) {
  const buttons = buttonLayout(view.arenaId);
  for (const b of buttons) {
    ctx.fillStyle = C.nightDeep;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = C.uvBright;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    ctx.fillStyle = C.bone;
    const cx = b.x + Math.floor(b.w / 2);
    const cy = b.y + Math.floor(b.h / 2);
    if (b.dir === "left") {
      ctx.fillRect(cx - 4, cy - 1, 8, 2);
      ctx.fillRect(cx - 4, cy - 3, 2, 6);
    } else if (b.dir === "right") {
      ctx.fillRect(cx - 4, cy - 1, 8, 2);
      ctx.fillRect(cx + 2, cy - 3, 2, 6);
    } else if (b.dir === "up") {
      ctx.fillRect(cx - 1, cy - 4, 2, 8);
      ctx.fillRect(cx - 3, cy - 4, 6, 2);
    } else {
      ctx.fillRect(cx - 1, cy - 4, 2, 8);
      ctx.fillRect(cx - 3, cy + 2, 6, 2);
    }
  }
}

function drawGameOver(ctx, view) {
  const { arena, arenaId, game, lastResult } = view;
  const boxW = arenaId === "round" ? 220 : 280;
  const boxH = arenaId === "round" ? 168 : 150;
  const x = Math.round((arena.width - boxW) / 2);
  const y = Math.round((arena.height - boxH) / 2);
  ctx.fillStyle = C.nightDeep;
  ctx.fillRect(x, y, boxW, boxH);
  ctx.strokeStyle = C.mag;
  ctx.strokeRect(x + 0.5, y + 0.5, boxW - 1, boxH - 1);
  drawTextCentered(ctx, "SPLAT OUT!", arena.width / 2, y + 10, C.mag, 2);
  const lines = [
    [`TIME ${formatClock(game.t)}`, C.bone],
    [`SPLATS ${game.splatsCollected}`, C.lime],
    [`SCORE ${currentScore(game)}`, C.cyan],
    [`BEST ${lastResult?.best?.score ?? bestScore(game.character)}`, C.gold],
  ];
  lines.forEach((line, i) => drawTextCentered(ctx, line[0], arena.width / 2, y + 36 + i * 12, line[1], 1));
  if (lastResult?.isBest) drawTextCentered(ctx, "NEW BEST!", arena.width / 2, y + 86, C.gold, 1);
  drawTextCentered(ctx, "RETRY", arena.width / 2 - 50, y + boxH - 28, C.lime, 1);
  drawTextCentered(ctx, "SKATERS", arena.width / 2 + 50, y + boxH - 28, C.cyan, 1);
  drawTextCentered(ctx, "TAP RETRY OR SKATERS", arena.width / 2, y + boxH - 14, C.boneShade, 1);
}

export function hitGameOver(arenaId, arena, x, y) {
  const boxW = arenaId === "round" ? 220 : 280;
  const boxH = arenaId === "round" ? 168 : 150;
  const bx = Math.round((arena.width - boxW) / 2);
  const by = Math.round((arena.height - boxH) / 2);
  if (y < by + boxH - 48 || y > by + boxH) return null;
  if (x < arena.width / 2) return "retry";
  return "select";
}

function drawScores(ctx, view) {
  const { arena, arenaId } = view;
  drawStars(ctx, arena);
  drawTextCentered(ctx, "LEADERBOARD", arena.width / 2, arenaId === "round" ? 52 : 18, C.gold, 2);
  const board = loadScores();
  const top = arenaId === "round" ? 84 : 48;
  if (!board.runs.length) {
    drawTextCentered(ctx, "NO RUNS YET", arena.width / 2, top + 20, C.boneShade, 1);
  } else {
    board.runs.slice(0, arenaId === "round" ? 6 : 8).forEach((run, i) => {
      const name = (CHARACTERS.find((c) => c.id === run.character)?.name || run.character).slice(0, 10);
      const line = `${i + 1} ${name} ${run.score}`;
      drawTextCentered(ctx, line, arena.width / 2, top + i * 14, i === 0 ? C.lime : C.bone, 1);
    });
  }
  const byY = arenaId === "round" ? 300 : 180;
  drawTextCentered(ctx, "BEST BY SKATER", arena.width / 2, byY, C.cyan, 1);
  CHARACTERS.forEach((ch, i) => {
    const best = board.bestByCharacter[ch.id]?.score ?? 0;
    drawTextCentered(ctx, `${ch.name} ${best}`, arena.width / 2, byY + 16 + i * 12, C.bone, 1);
  });
  drawTextCentered(ctx, "TAP TO GO BACK", arena.width / 2, arenaId === "round" ? 400 : 292, C.magLight, 1);
}

