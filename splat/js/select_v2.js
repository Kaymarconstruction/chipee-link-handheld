/* Spl@ Trail character select v2 (Game Art Director, select_upgrade/v2).
 * Port of build_v2.py procedural drawing. Used for the 480x320 landscape select
 * (handheld, drawn 1x) and the 640x332 core select canvas (embed=core, shown 3x).
 * The round 466 layout is unchanged and still uses the original select screen.
 */
import { drawText, textWidth } from "./font.js";

/* Python textc(): x = int(round(cx - tw / 2)) with round-half-to-even, unlike JS Math.round. */
function drawTextCentered(ctx, text, cx, y, color, scale = 1) {
  drawText(ctx, text, rint(cx - textWidth(text, scale) / 2), y, color, scale);
}
import { bestScore } from "./scores.js";

const PAL = {
  K: "#000000", I: "#080410", N0: "#100821", N1: "#21104A", U0: "#39107B", U1: "#6B1CD6", U2: "#9C4DFF",
  M0: "#8C085A", M1: "#FF2CB5", M2: "#FF79DE", O0: "#AD3800", O1: "#FF7918", O2: "#FFB242",
  L0: "#297900", L1: "#8CFF18", L2: "#CEFF6B", C1: "#18E7FF", C2: "#9CF7FF", Y: "#FFEB39",
  W: "#F7F3E7", W0: "#BDBAAD", S1: "#31344A", S2: "#5A597B",
};
const RGB = {};
for (const [k, v] of Object.entries(PAL)) RGB[k] = [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];

const ACC = { chipee: ["L1", "L0", "L2"], dead_shift: ["M1", "M0", "M2"], squatch: ["O1", "O0", "O2"], stardust: ["U2", "U0", "U2"] };
const CHARS = [["chipee", "CHIPEE"], ["dead_shift", "DEAD SHIFT"], ["squatch", "SQUATCH"], ["stardust", "STARDUST"]];
const RAINBOW = ["O1", "U1", "L1", "M1"];
const DEEP = { O1: "O0", U1: "U0", L1: "L0", M1: "M0" };

export const LAYOUTS = {
  handheld: { name: "handheld", W: 480, H: 320, cards: [0, 1, 2, 3].map((i) => [4 + i * 119, 58, 115, 212]),
    title_y: 8, title_sc: 3, pick_y: 42, foot_y: 280, plate_h: 46, char_bottom: 160, spot: [46, 70],
    bracket: 14, bt: 2, name_sc: 1, best_sc: 1, u: 1, bgstars: 46 },
  core: { name: "core", W: 640, H: 332, cards: [0, 1, 2, 3].map((i) => [14 + i * 155, 60, 147, 222]),
    title_y: 6, title_sc: 4, pick_y: 44, foot_y: 292, plate_h: 50, char_bottom: 166, spot: [58, 66],
    bracket: 20, bt: 3, name_sc: 2, best_sc: 1, u: 1, bgstars: 70 },
};

export function selectV2Layout(arenaId, coreEmbed) {
  if (arenaId === "round") return null;
  return coreEmbed ? "core" : "handheld";
}

export function selectV2Cards(layoutName) {
  return LAYOUTS[layoutName].cards.map(([x, y, w, h]) => ({ x, y, w, h }));
}

/* numpy rint: round half to even */
function rint(v) {
  const f = Math.floor(v);
  const d = v - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

class Cv {
  constructor(ctx, w, h) {
    this.ctx = ctx; this.w = w; this.h = h;
    this.img = ctx.getImageData(0, 0, w, h);
    this.a = this.img.data;
  }
  put(x, y, k) {
    x = Math.trunc(x); y = Math.trunc(y);
    if (x >= 0 && x < this.w && y >= 0 && y < this.h) {
      const o = (y * this.w + x) * 4; const c = RGB[k];
      this.a[o] = c[0]; this.a[o + 1] = c[1]; this.a[o + 2] = c[2]; this.a[o + 3] = 255;
    }
  }
  isOneOf(x, y, keys) {
    const o = (y * this.w + x) * 4;
    return keys.some((k) => RGB[k][0] === this.a[o] && RGB[k][1] === this.a[o + 1] && RGB[k][2] === this.a[o + 2]);
  }
  rect(x, y, w, h, k) { for (let yy = Math.trunc(y); yy < Math.trunc(y + h); yy++) for (let xx = Math.trunc(x); xx < Math.trunc(x + w); xx++) this.put(xx, yy, k); }
  hline(x0, x1, y, k) { for (let x = Math.trunc(x0); x <= Math.trunc(x1); x++) this.put(x, y, k); }
  blit(img, x, y) {
    const W = img.w, H = img.h, d = img.data;
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
      const o = (yy * W + xx) * 4;
      const tx = x + xx, ty = y + yy;
      if (d[o + 3] > 0 && tx >= 0 && tx < this.w && ty >= 0 && ty < this.h) {
        const t = (ty * this.w + tx) * 4;
        this.a[t] = d[o]; this.a[t + 1] = d[o + 1]; this.a[t + 2] = d[o + 2]; this.a[t + 3] = 255;
      }
    }
  }
  flush() { this.ctx.putImageData(this.img, 0, 0); }
}

function splat(cv, cx, cy, r, k, seed, clip) {
  const pts = [];
  for (let yy = -r - 2; yy < r + 3; yy++) for (let xx = -r - 2; xx < r + 3; xx++) {
    const d = (xx / r) ** 2 + (yy / (r * 0.8)) ** 2;
    const wob = 0.25 * Math.sin(xx * 1.7 + seed) + 0.2 * Math.cos(yy * 2.1 + seed * 0.7);
    if (d + wob <= 1.0) pts.push([xx, yy]);
  }
  const drops = [[r + 2, -r + 1], [-r - 1, r], [r + 1, r + 2], [-r - 2, -r + 2]];
  drops.forEach(([dx, dy], i) => { if ((i + seed) % 2 === 0) pts.push([dx, dy]); });
  for (const [dx, dy] of pts) {
    const x = cx + dx, y = cy + dy;
    if (clip && !clip(x, y)) continue;
    cv.put(x, y, k);
  }
}

function star4(cv, x, y, k, core, size) {
  cv.put(x, y, core || k);
  for (let i = 1; i <= size; i++) { cv.put(x + i, y, k); cv.put(x - i, y, k); cv.put(x, y + i, k); cv.put(x, y - i, k); }
}

function ellipseBand(cv, cx, cy, rx, ry, k, clip) {
  for (let yy = Math.trunc(cy - ry); yy <= Math.trunc(cy + ry); yy++) for (let xx = Math.trunc(cx - rx); xx <= Math.trunc(cx + rx); xx++) {
    const d = ((xx - cx + 0.5) / rx) ** 2 + ((yy - cy + 0.5) / ry) ** 2;
    if (d <= 1.0) {
      if (clip && !clip(xx, yy)) continue;
      cv.put(xx, yy, k);
    }
  }
}

function cardClip(x, y, w, h, inset = 1) {
  return (xx, yy) => x + inset <= xx && xx < x + w - inset && y + inset <= yy && yy < y + h - inset;
}

function bgStars(cv, L) {
  const W = L.W, H = L.H;
  for (let i = 0; i < L.bgstars; i++) {
    const x = (i * 97 + 31) % W, y = (i * 53 + 17) % H;
    cv.put(x, y, ["N1", "N1", "U0", "S1", "N1"][i % 5]);
  }
  for (const [x, y, k] of [[5, 30, "S2"], [W - 6, 24, "U2"], [4, 200, "U0"], [W - 5, 230, "S2"], [Math.floor(W / 2) + 150, 4, "N1"]]) cv.put(x, y, k);
}

function rainbowTrail(cv, x, y, w, plateTop, L) {
  const u = L.u;
  const base = plateTop - 4 * u;
  const seglen = Math.floor((w - 10 * u) / 8);
  const x0 = x + 5 * u;
  for (let i = 0; i < 8; i++) {
    const deep = DEEP[RAINBOW[i % 4]];
    const yy = base - rint(2.2 * u * Math.sin(i * 0.9));
    for (let xx = x0 + i * seglen; xx < x0 + (i + 1) * seglen - u; xx++) {
      cv.put(xx, yy, deep);
      if (u > 1) cv.put(xx, yy + 1, deep);
    }
  }
}

function drawIdleCorners(cv, L, x, y, w, h) {
  const Lq = 3 * L.u;
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]]) {
    for (let i = 0; i < Lq; i++) { cv.put(cx + sx * i, cy, "U0"); cv.put(cx, cy + sy * i, "U0"); }
  }
}

function drawBrackets(cv, L, x, y, w, h, k) {
  const [acc, deep, glow] = ACC[k];
  const Lb = L.bracket, t = L.bt, u = L.u;
  const o = 2 * u;
  for (const [cx, cy, sx, sy] of [[x - o, y - o, 1, 1], [x + w - 1 + o, y - o, -1, 1], [x - o, y + h - 1 + o, 1, -1], [x + w - 1 + o, y + h - 1 + o, -1, -1]]) {
    for (let i = -u; i < Lb + u; i++) for (let j = -u; j < t + u; j++) {
      const px = cx + sx * i, py = cy - sy * j;
      if (j < 0 || j >= t || i < 0 || i >= Lb) {
        if (px >= 0 && px < cv.w && py >= 0 && py < cv.h && cv.isOneOf(px, py, ["K", "N1", "N0"])) cv.put(px, py, deep);
      }
    }
    for (let j = -u; j < t + u; j++) for (let i = -u; i < Lb + u; i++) {
      const px = cx - sx * j, py = cy + sy * i;
      if (j < 0 || j >= t || i < 0 || i >= Lb) {
        if (px >= 0 && px < cv.w && py >= 0 && py < cv.h && cv.isOneOf(px, py, ["K", "N1", "N0", deep])) cv.put(px, py, deep);
      }
    }
    for (let j = 0; j < t; j++) for (let i = 0; i < Lb; i++) {
      cv.put(cx + sx * i, cy + sy * j, acc);
      cv.put(cx + sx * j, cy + sy * i, acc);
    }
    for (let j = 0; j < t; j++) {
      cv.put(cx + sx * (Lb - 1 - j), cy + sy * j, j === 0 ? glow : acc);
      cv.put(cx + sx * j, cy + sy * (Lb - 1 - j), j === 0 ? glow : acc);
    }
    cv.put(cx, cy, glow);
  }
}

function drawCard(cv, L, i, k, name, on, sprite) {
  const [x, y, w, h] = L.cards[i];
  const [acc, deep, glow] = ACC[k];
  const u = L.u;
  const plateTop = y + h - L.plate_h;
  const clip = cardClip(x, y, w, h, 1);
  cv.rect(x, y, w, h, "N0");
  const cx = x + Math.floor(w / 2);
  const sr = 5 * u + (L.name === "core" ? 2 : 0);
  splat(cv, x + 12 * u, y + 16 * u, sr, "U0", i, clip);
  splat(cv, x + w - 11 * u, y + h - L.plate_h - 30 * u, sr - u, ["M0", "O0", "U0", "L0"][i], i + 1, clip);
  splat(cv, x + 9 * u, y + h - L.plate_h - 22 * u, sr - 2 * u, ["L0", "U0", "M0", "O0"][i], i + 2, clip);
  for (const [sx, sy, kk] of [[w - 14 * u, 8 * u, "S2"], [8 * u, 40 * u, "U2"], [w - 8 * u, 52 * u, "C1"], [14 * u, 70 * u, "S1"], [w - 12 * u, 90 * u, "U1"]]) {
    if (clip(x + sx, y + sy)) cv.put(x + sx, y + sy, kk);
  }
  star4(cv, x + w - 16 * u, y + 30 * u, "U0", "S2", u);
  star4(cv, x + 10 * u, y + 8 * u, "N1", "U1", u);
  const scy = y + L.char_bottom - Math.floor((L.char_bottom - 6) / 2);
  const [rx, ry] = L.spot;
  if (on) {
    ellipseBand(cv, cx, scy, rx + 4 * u, ry + 3 * u, "N1", clip);
    ellipseBand(cv, cx, scy, rx, ry, "U0", clip);
    ellipseBand(cv, cx, scy, Math.trunc(rx * 0.62), Math.trunc(ry * 0.7), "U1", clip);
  } else {
    ellipseBand(cv, cx, scy, rx, ry, "N1", clip);
  }
  rainbowTrail(cv, x, y, w, plateTop, L);
  // character: the v2 sprite PNG is the Scale3x frame cropped to its opaque bounds
  const chw = sprite.w;
  const sx = cx - Math.floor(chw / 2);
  const sy = y + L.char_bottom - (sprite.h - 1);
  const gy = y + L.char_bottom + 3 * u;
  const gw = Math.trunc(chw * 0.46);
  if (on) {
    ellipseBand(cv, cx, gy, gw + 4 * u, 3 * u, deep, clip);
    ellipseBand(cv, cx, gy, gw, 2 * u, acc, clip);
    ellipseBand(cv, cx, gy, Math.floor(gw / 2), 1 * u, glow, clip);
  } else {
    ellipseBand(cv, cx, gy, gw, 2 * u, deep, clip);
    ellipseBand(cv, cx, gy, Math.floor(gw / 2), 1 * u, acc, clip);
  }
  cv.blit(sprite, sx, sy);
  for (let yy = plateTop + 1; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) cv.put(xx, yy, "N1");
  for (let xx = x; xx < x + w; xx++) {
    if (on) cv.put(xx, plateTop, deep);
    else {
      const seg = Math.floor(((xx - x) * 4) / w);
      cv.put(xx, plateTop, DEEP[RAINBOW[seg]]);
    }
  }
  const ns = L.name_sc;
  let ny = plateTop + (ns === 1 ? 8 * u : 7);
  if (L.name === "core") ny = plateTop + 8;
  plates.push({ name, cx, ny, ns, on, cxbest: cx, byy: ny + 7 * ns + (ns === 1 ? 6 : 7), bsc: L.best_sc, id: k });
  if (on) {
    const uy = ny + 7 * ns + 2;
    const half = Math.floor(textWidth(name, ns) / 2) + 3 * u;
    const th = u + (ns === 2 ? 1 : 0);
    cv.rect(cx - half, uy, 2 * half, th, acc);
    cv.rect(cx - half - 2 * u, uy, 2 * u, th, deep);
    cv.rect(cx + half, uy, 2 * u, th, deep);
    for (let d = 0; d < 2 * u; d++) cv.hline(cx - 2 * u + d, cx + 2 * u - 1 - d, uy + th + d, acc);
  }
  if (on) drawBrackets(cv, L, x, y, w, h, k);
  else drawIdleCorners(cv, L, x, y, w, h);
}

let plates = [];
const spriteData = {};
function spritePixels(img) {
  const key = img.src;
  if (!spriteData[key]) {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    spriteData[key] = { w: c.width, h: c.height, data: d.data };
  }
  return spriteData[key];
}

const cache = {};

export function drawSelectV2(ctx, layoutName, view) {
  const L = LAYOUTS[layoutName];
  const sel = Math.max(0, CHARS.findIndex(([id]) => id === view.selected));
  ctx.imageSmoothingEnabled = false;
  const key = layoutName + ":" + sel;
  if (!cache[key]) {
    plates = [];
    ctx.fillStyle = PAL.K;
    ctx.fillRect(0, 0, L.W, L.H);
    const cv = new Cv(ctx, L.W, L.H);
    bgStars(cv, L);
    CHARS.forEach(([k, name], i) => drawCard(cv, L, i, k, name, i === sel, spritePixels(view.images[`select_${k}`])));
    cv.flush();
    cache[key] = { canvas: copyCanvas(ctx, L.W, L.H), plates: plates.slice() };
  }
  const c = cache[key];
  ctx.drawImage(c.canvas, 0, 0);
  drawTitle(ctx, L);
  const fsc = L.name === "handheld" ? 1 : 2;
  for (const p of c.plates) {
    drawTextCentered(ctx, p.name, p.cx + 1, p.ny + 1, PAL.I, p.ns);
    drawTextCentered(ctx, p.name, p.cx, p.ny, p.on ? PAL.W : PAL.W0, p.ns);
    const best = bestScore(p.id);
    drawTextCentered(ctx, best ? `BEST ${best}` : "BEST 0", p.cxbest, p.byy, PAL.Y, p.bsc);
  }
  // footer (unchanged wording)
  drawTextCentered(ctx, "SCREEN 480", L.W / 2, L.foot_y, PAL.C1, fsc);
  drawTextCentered(ctx, "ARROWS OR TAP", L.W / 2, L.foot_y + (L.name === "handheld" ? 12 : 16), PAL.W0, fsc);
}

function copyCanvas(ctx, w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d").putImageData(ctx.getImageData(0, 0, w, h), 0, 0);
  return c;
}

/* Title: cyan with ink/uv shadow and cyan-glow top edge, rainbow bars both sides. */
function drawTitle(ctx, L) {
  const W = L.W, sc = L.title_sc, y = L.title_y;
  const t = "SPL@ TRAIL";
  drawTextCentered(ctx, t, W / 2 + Math.floor(sc / 2), y + Math.floor(sc / 2), PAL.U0, sc);
  drawTextCentered(ctx, t, W / 2, y, PAL.C1, sc);
  const tw = textWidth(t, sc);
  const x0 = Math.round(W / 2 - tw / 2);
  // top edge highlight, from the same 5x7 glyphs the font draws
  highlightTop(ctx, t, x0, y, sc);
  const bh = Math.max(2, sc - 1), by = y + Math.floor((7 * sc) / 2) - Math.floor(bh / 2);
  const gap = 4 * sc;
  for (const side of [-1, 1]) {
    let xEnd, segs;
    if (side < 0) { xEnd = x0 - gap; segs = [...RAINBOW].reverse(); }
    else { xEnd = x0 + tw + gap; segs = RAINBOW; }
    const seglen = 3 * sc;
    segs.forEach((k, i) => {
      const xa = side < 0 ? xEnd - (i + 1) * (seglen + sc) + sc : xEnd + i * (seglen + sc);
      ctx.fillStyle = PAL[k];
      ctx.fillRect(xa, by + (i % 2), seglen, bh);
    });
  }
  drawTextCentered(ctx, "PICK YOUR SKATER", W / 2, L.pick_y, PAL.M2, L.name === "handheld" ? 1 : 2);
}

const TOPROW = { S: 0x0e, P: 0x1e, L: 0x10, "@": 0x0e, " ": 0, T: 0x1f, R: 0x1e, A: 0x0e, I: 0x0e };
function highlightTop(ctx, t, x0, y, sc) {
  ctx.fillStyle = PAL.C2;
  let cx = x0;
  for (const ch of t) {
    const g = TOPROW[ch] || 0;
    for (let c = 0; c < 5; c++) if (g & (1 << (4 - c))) ctx.fillRect(cx + c * sc, y, sc, Math.max(1, Math.floor(sc / 3)));
    cx += 6 * sc;
  }
}
