import { ARENAS, CHARACTERS } from "./rules.js";
import { createGame, queueTurn, snapshot, tick } from "./game.js";
import { loadAssets } from "./assets.js";
import { recordRun } from "./scores.js";
import {
  characterCards,
  hitButton,
  hitCard,
  hitGameOver,
  hitScreenToggle,
  render,
} from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const params = new URLSearchParams(location.search);
const coreEmbed = params.get("embed") === "core";
const view = {
  arenaId: params.get("screen") === "round" ? "round" : "landscape",
  arena: null,
  screen: "select",
  images: null,
  selected: "chipee",
  game: null,
  lastResult: null,
  flashWalls: false,
  coreEmbed,
};

view.arena = ARENAS[view.arenaId];

const keys = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};

let last = performance.now();
let pointer = null;

// Core select screen: dedicated 640x332 canvas shown at 3x (1920x996) under the 84 px shell header.
function coreSelectActive() {
  return coreEmbed && view.arenaId !== "round" && view.screen === "select";
}

function fitCanvas() {
  const arena = view.arena;
  if (coreSelectActive()) {
    if (canvas.width !== 640 || canvas.height !== 332) {
      canvas.width = 640;
      canvas.height = 332;
    }
    canvas.style.setProperty("width", "1920px", "important");
    canvas.style.setProperty("height", "996px", "important");
    canvas.style.setProperty("max-width", "none", "important");
    canvas.style.setProperty("aspect-ratio", "auto", "important");
    canvas.style.setProperty("image-rendering", "pixelated", "important");
    return;
  }
  if (coreEmbed) {
    for (const p of ["width", "height", "max-width", "aspect-ratio", "image-rendering"]) canvas.style.removeProperty(p);
  }
  canvas.width = arena.width;
  canvas.height = arena.height;
  if (window !== window.top) {
    canvas.style.width = arena.width + "px";
    canvas.style.height = arena.height + "px";
    return;
  }
  const maxW = Math.max(160, window.innerWidth - 24);
  const maxH = Math.max(160, window.innerHeight - 64);
  const scale = Math.max(1, Math.floor(Math.min(maxW / arena.width, maxH / arena.height)));
  canvas.style.width = arena.width * scale + "px";
  canvas.style.height = arena.height * scale + "px";
}

function setArena(id) {
  view.arenaId = id;
  view.arena = ARENAS[id];
  fitCanvas();
}

function startRun() {
  view.game = createGame({
    arenaId: view.arenaId,
    character: view.selected,
    seed: (Math.random() * 0xffffffff) >>> 0,
  });
  view.screen = "play";
  view.lastResult = null;
  view.flashWalls = false;
}

function finishRun() {
  if (!view.game || view.lastResult) return;
  view.lastResult = recordRun({
    character: view.game.character,
    score: snapshot(view.game).score,
    time: view.game.t,
    splats: view.game.splatsCollected,
  });
  view.screen = "over";
  view.flashWalls = true;
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const src = event.changedTouches ? event.changedTouches[0] : event;
  return {
    x: ((src.clientX - rect.left) / rect.width) * canvas.width,
    y: ((src.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function onPointerDown(event) {
  event.preventDefault();
  const p = canvasPoint(event);
  pointer = { ...p, x0: p.x, y0: p.y, t: performance.now() };

  if (view.screen === "select") {
    const card = hitCard(view.arenaId, p.x, p.y, coreEmbed);
    if (card >= 0) {
      view.selected = CHARACTERS[card].id;
      startRun();
      return;
    }
    if (hitScreenToggle(view.arenaId, p.x, p.y)) {
      setArena(view.arenaId === "round" ? "landscape" : "round");
    }
    return;
  }

  if (view.screen === "scores") {
    view.screen = "select";
    return;
  }

  if (view.screen === "over") {
    const action = hitGameOver(view.arenaId, view.arena, p.x, p.y);
    if (action === "retry") startRun();
    else if (action === "select") view.screen = "select";
    return;
  }

  if (view.screen === "play") {
    const button = hitButton(view.arenaId, p.x, p.y);
    if (button) queueTurn(view.game, button.dir);
  }
}

function onPointerUp(event) {
  if (!pointer || view.screen !== "play" || !view.game?.alive) {
    pointer = null;
    return;
  }
  const p = canvasPoint(event);
  const dx = p.x - pointer.x0;
  const dy = p.y - pointer.y0;
  pointer = null;
  if (Math.hypot(dx, dy) < 18) return;
  if (Math.abs(dx) > Math.abs(dy)) queueTurn(view.game, dx > 0 ? "right" : "left");
  else queueTurn(view.game, dy > 0 ? "down" : "up");
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (view.screen === "play" && view.game) {
    tick(view.game, dt);
    if (!view.game.alive) finishRun();
  }
  if (coreEmbed) fitCanvas();
  if (view.images) render(ctx, view);
  requestAnimationFrame(frame);
}

window.addEventListener("keydown", (event) => {
  if (event.code === "KeyL" && view.screen === "select") {
    view.screen = "scores";
    return;
  }
  if (view.screen === "select") {
    const index = CHARACTERS.findIndex((c) => c.id === view.selected);
    if (event.code === "ArrowRight" || event.code === "KeyD") {
      view.selected = CHARACTERS[(index + 1) % CHARACTERS.length].id;
    } else if (event.code === "ArrowLeft" || event.code === "KeyA") {
      view.selected = CHARACTERS[(index + CHARACTERS.length - 1) % CHARACTERS.length].id;
    } else if (event.code === "Enter" || event.code === "Space") {
      startRun();
    } else if (event.code === "KeyR") {
      setArena("round");
    } else if (event.code === "Digit1") {
      setArena("landscape");
    }
    return;
  }
  if (view.screen === "scores" && (event.code === "Escape" || event.code === "Enter")) {
    view.screen = "select";
    return;
  }
  if (view.screen === "over") {
    if (event.code === "Enter" || event.code === "Space") startRun();
    if (event.code === "Escape") view.screen = "select";
    return;
  }
  const dir = keys[event.code];
  if (dir && view.game) {
    event.preventDefault();
    queueTurn(view.game, dir);
  }
});

canvas.addEventListener("pointerdown", onPointerDown);
canvas.addEventListener("pointerup", onPointerUp);
window.addEventListener("resize", fitCanvas);

window.SplatTrail = {
  view,
  startRun,
  setArena,
  snapshot: () => (view.game ? snapshot(view.game) : null),
  cards: () => characterCards(view.arenaId, coreEmbed),
};

fitCanvas();
loadAssets()
  .then((images) => {
    view.images = images;
    if (params.get("demo") === "1") {
      view.selected = params.get("skater") || "chipee";
      startRun();
    }
    requestAnimationFrame(frame);
  })
  .catch((err) => {
    document.getElementById("help").textContent = String(err);
  });
