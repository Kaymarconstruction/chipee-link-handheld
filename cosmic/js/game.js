// Cosmic Drift — JS port of ROC src/cosmic_game.cpp (480x320 landscape).
// Fixed 60 Hz steps; speeds stay in the ROC units (px/s with dt seconds).
const W = 480, H = 320;
const STEP = 1000 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const C = {
  space: '#050510', panel: '#0e1026', card: '#161838',
  lime: '#8cff18', limeLt: '#ceff6b', cyan: '#18e7ff', cyanLt: '#9cf7ff',
  magenta: '#ff2cb5', pink: '#ff8ad8', purple: '#9c4dff', orange: '#ff942a',
  yellow: '#ffd23f', red: '#ff4060', white: '#f7f3e7', muted: '#8c98c0',
};

const LEVELS = [
  { num: 1, name: 'NEBULA DRIFT', tag: 'WARM-UP', tint: '#200c38', accent: '#c79bff', scrollMul: 1.00, diveMax: 1, diveGapMin: 2.0, diveGapMax: 3.3, fireMul: 0.85, shotSpdMul: 0.90, hasAsteroids: false, hasBoss: false, waveCount: 2 },
  { num: 2, name: 'RINGED ASTEROID BELT', tag: 'DIVE-BOMBERS', tint: '#30160a', accent: '#ffb35c', scrollMul: 1.65, diveMax: 2, diveGapMin: 1.5, diveGapMax: 2.5, fireMul: 1.00, shotSpdMul: 1.00, hasAsteroids: true, hasBoss: false, waveCount: 2 },
  { num: 3, name: 'NEON RIFT AMBUSH', tag: 'CROSS FORMATIONS', tint: '#320a2a', accent: '#ff8ad8', scrollMul: 1.25, diveMax: 3, diveGapMin: 1.4, diveGapMax: 2.3, fireMul: 1.12, shotSpdMul: 1.08, hasAsteroids: false, hasBoss: false, waveCount: 3 },
  { num: 4, name: 'MOTHERSHIP VANGUARD', tag: 'ELITE GAUNTLET', tint: '#0a2434', accent: '#6bf0ff', scrollMul: 1.45, diveMax: 3, diveGapMin: 1.1, diveGapMax: 1.9, fireMul: 1.28, shotSpdMul: 1.16, hasAsteroids: false, hasBoss: false, waveCount: 3 },
  { num: 5, name: 'DEAD SHIFT DREADNOUGHT', tag: 'FINAL BOSS ARENA', tint: '#340a12', accent: '#ff6b8a', scrollMul: 1.30, diveMax: 2, diveGapMin: 1.3, diveGapMax: 2.1, fireMul: 1.20, shotSpdMul: 1.12, hasAsteroids: false, hasBoss: true, waveCount: 1 },
];

let rngState = 0xC05A1C42;
function xorshift32() {
  let x = rngState >>> 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  rngState = x >>> 0;
  return rngState;
}
function frand(a, b) { return a + (xorshift32() & 0xffff) * (1 / 65535) * (b - a); }
function irand(a, b) { return b <= a ? a : a + (xorshift32() % (b - a + 1)); }
function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }

const keys = {};
const pressed = {};
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'ollie', KeyZ: 'ollie', Enter: 'start',
  KeyX: 'splat', ShiftLeft: 'splat', KeyB: 'splat',
};
window.addEventListener('keydown', (e) => {
  const a = KEYMAP[e.code];
  if (!a) return;
  e.preventDefault();
  if (!e.repeat) pressed[a] = true;
  keys[a] = true;
});
window.addEventListener('keyup', (e) => {
  const a = KEYMAP[e.code];
  if (a) keys[a] = false;
});

let touchDown = false, touchPressed = false, tx = 0, ty = 0;
function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const p = canvasPoint(e);
  touchDown = true; touchPressed = true; tx = p.x; ty = p.y;
});
canvas.addEventListener('pointermove', (e) => {
  if (!touchDown) return;
  const p = canvasPoint(e); tx = p.x; ty = p.y;
});
window.addEventListener('pointerup', () => { touchDown = false; });

const playMinX = 22, playMaxX = W - 22, playMinY = 126, playMaxY = H - 22;
const formCenterX = W * 0.5, formTopY = 56;

let scene = 'title', sceneT = 0, globalT = 0;
let curLvl = 1, selectedLvl = 1, curWave = 0;
let score = 0, highScore = Number(localStorage.getItem('cosmic_drift_hi') || 0) || 0, newHighScore = false;
let lives = 3, bombs = 2, shieldOn = false;
let shakeT = 0, flashT = 0, bombRingT = 0, bombRingX = 0, bombRingY = 0;
let diveTimer = 2, asteroidTimer = 1.5, formSwayT = 0;
let bannerTitle = '', bannerSub = '';
let px = 240, py = 276, pvx = 0, pInvT = 0, pFireCd = 0.1, pRapidT = 0, pWeapon = 0;
let pTouchActive = false, pTargetX = 240, pTargetY = 276;

const stars = Array.from({ length: 56 }, (_, i) => ({ x: 0, y: 0, speed: 24, layer: i % 3, col: C.muted }));
const pShots = [], eShots = [], enemies = [], pickups = [], parts = [], lasers = [];
const boss = { active: false, state: 0, phase: 1, hp: 78, maxHp: 78, x: 240, y: -46, dir: 1, t: 0, flashT: 0, fireCd: 1.5, laserCd: 4.2, spawnCd: 6.5, dyingT: 0, boomT: 0, phaseBannerT: 0, phaseBannerText: '' };

function saveHi() {
  if (score > highScore) {
    highScore = score; newHighScore = true;
    try { localStorage.setItem('cosmic_drift_hi', String(highScore)); } catch {}
  }
}
function addScore(pts) { score += pts; if (score > highScore) { highScore = score; newHighScore = true; } }

function initStars() {
  const cols = ['#5a6094', '#a0bef5', '#f5f8ff'];
  for (let i = 0; i < stars.length; i++) {
    stars[i].layer = i % 3;
    stars[i].x = frand(0, W); stars[i].y = frand(0, H);
    stars[i].speed = stars[i].layer === 0 ? 24 : (stars[i].layer === 1 ? 54 : 102);
    stars[i].col = (i % 11 === 0) ? C.cyan : ((i % 13 === 0) ? C.magenta : cols[stars[i].layer]);
  }
}

function spawnBurst(x, y, count, speed, c1, c2, life = 0.45) {
  let spawned = 0;
  for (let i = 0; i < 72 && spawned < count; i++) {
    if (parts[i] && parts[i].active) continue;
    const ang = frand(0, 6.28318), spd = frand(speed * 0.28, speed);
    parts[i] = { active: true, x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: frand(life * 0.55, life), col: (spawned & 1) ? c2 : c1, sz: (xorshift32() % 3 === 0) ? 3 : 2 };
    spawned++;
  }
}
function spawnPShot(x, y, vx, vy, kind) { if (pShots.length < 24) pShots.push({ x, y, vx, vy, kind }); }
function spawnEShot(x, y, vx, vy, kind) { if (eShots.length < 40) eShots.push({ x, y, vx, vy, kind }); }
function spawnPickup(x, y, kind) { if (pickups.length < 10) pickups.push({ kind, x, y, vy: 68, t: 0 }); }
function clearFx() { pShots.length = 0; eShots.length = 0; pickups.length = 0; lasers.length = 0; }

function clampPlayer() {
  px = clampf(px, playMinX, playMaxX);
  py = clampf(py, playMinY, playMaxY);
}

function spawnFormationWave(lvlIdx, waveIdx) {
  enemies.length = 0;
  const cols = 8, rows = 3, spanX = 336, stepX = spanX / 7, startX = formCenterX - spanX * 0.5, stepY = 28;
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let ek = 0;
      if (lvlIdx === 0) {
        if (r === 0) ek = waveIdx === 0 ? 1 : ((c === 1 || c === cols - 2) ? 2 : 1);
        else if (r === 1) ek = (c === 0 || c === cols - 1) ? 0 : 1;
        else ek = (c === 1 || c === cols - 2) ? 2 : 0;
      } else if (lvlIdx === 1) {
        if (r === 0) ek = (waveIdx === 1 && (c === 0 || c === cols - 1)) ? 3 : 2;
        else if (r === 1) ek = (c === 1 || c === cols - 2) ? 3 : 2;
        else ek = (c === cols / 2 - 1 || c === cols / 2) ? 3 : 1;
      } else if (lvlIdx === 2) {
        if (waveIdx === 0) {
          const cross = (r === 1) || (c === cols / 2 - 1 || c === cols / 2);
          ek = cross ? ((r === 2) ? 2 : 1) : 0;
        } else if (waveIdx === 1) ek = r === 0 ? 3 : (r === 1 ? 1 : 2);
        else ek = ((r + c) % 2 === 0) ? 3 : 2;
      } else if (lvlIdx === 3) {
        if (r === 0) ek = (c % 2 === 0) ? 3 : 2;
        else if (r === 1) ek = waveIdx === 1 ? 2 : ((c % 2 === 0) ? 2 : 1);
        else ek = (c === 0 || c === cols - 1) ? 0 : 3;
      } else {
        if (r === 0) ek = (c === 0 || c === cols - 1) ? 2 : 3;
        else if (r === 1) ek = (c === 0 || c === cols - 1) ? 0 : 2;
        else ek = 0;
      }
      if (!ek) continue;
      const side = c < cols / 2 ? -1 : 1;
      enemies.push({
        kind: ek, hp: ek === 3 ? 2 : 1, maxHp: ek === 3 ? 2 : 1, state: 0,
        slotX: startX + c * stepX, slotY: formTopY + r * stepY,
        x: formCenterX + side * (W * 0.45 + r * 24 + c * 10),
        y: formTopY - 60 - r * 28, vx: 0, vy: 0, t: -0.06 * idx,
        fireCd: frand(1.2, 3.2), flashT: 0, rot: 0,
      });
      idx++;
    }
  }
}

function spawnAsteroid() {
  if (enemies.length >= 32) return;
  enemies.push({
    kind: 4, hp: 2, maxHp: 2, state: 3,
    x: frand(40, W - 40), y: -18, vx: frand(-28, 28), vy: frand(88, 132),
    flashT: 0, rot: frand(0, 6.28), slotX: 0, slotY: 0, t: 0, fireCd: 0,
  });
}

function startBossStage() {
  enemies.length = 0; clearFx();
  Object.assign(boss, { active: true, state: 0, phase: 1, maxHp: 78, hp: 78, x: formCenterX, y: -46, dir: 1, t: 0, flashT: 0, fireCd: 1.5, laserCd: 4.2, spawnCd: 6.5, dyingT: 0, boomT: 0, phaseBannerT: 0, phaseBannerText: '' });
  scene = 'intro'; sceneT = 0;
  bannerTitle = 'WARNING! BOSS'; bannerSub = 'DEAD SHIFT DREADNOUGHT';
}

function startWave(lvlNum, waveIdx) {
  curLvl = lvlNum; curWave = waveIdx; boss.active = false; clearFx();
  const L = LEVELS[curLvl - 1];
  spawnFormationWave(curLvl - 1, waveIdx);
  diveTimer = frand(L.diveGapMin, L.diveGapMax);
  asteroidTimer = 1.4; formSwayT = 0;
  scene = 'intro'; sceneT = 0;
  if (waveIdx === 0) { bannerTitle = 'L-0' + L.num + ' ' + L.tag; bannerSub = L.name; }
  else { bannerTitle = 'L-0' + L.num + ' WAVE ' + (waveIdx + 1) + '/' + (L.waveCount + (L.hasBoss ? 1 : 0)); bannerSub = L.name; }
}

function startCampaign(startLevel) {
  score = 0; newHighScore = false; lives = 3; bombs = 2; shieldOn = false;
  pWeapon = 0; pRapidT = 0; pInvT = 2; pFireCd = 0.1;
  px = formCenterX; py = 276; pTargetX = px; pTargetY = py; pvx = 0; pTouchActive = false;
  shakeT = 0; flashT = 0; bombRingT = 0; parts.length = 0;
  startWave(startLevel, 0);
}

function firePlayerWeapon() {
  const rapid = pRapidT > 0;
  pFireCd = rapid ? 0.105 : 0.175;
  const spd = -360;
  if (pWeapon === 0) spawnPShot(px, py - 16, 0, spd, rapid ? 1 : 0);
  else if (pWeapon === 1) { spawnPShot(px - 8, py - 14, 0, spd, rapid ? 1 : 0); spawnPShot(px + 8, py - 14, 0, spd, rapid ? 1 : 0); }
  else { spawnPShot(px, py - 17, 0, spd * 1.05, 3); spawnPShot(px - 7, py - 13, -82, spd * 0.94, 2); spawnPShot(px + 7, py - 13, 82, spd * 0.94, 2); }
}

function damageEnemy(e, dmg) {
  if (e.hp > dmg) { e.hp -= dmg; e.flashT = 0.10; spawnBurst(e.x, e.y, 4, 90, C.white, C.cyan, 0.22); return; }
  e.dead = true;
  let pts = e.kind === 1 ? 100 : (e.kind === 2 ? 250 : (e.kind === 3 ? 500 : 150));
  if (e.state === 2) pts += 50;
  addScore(pts);
  const c1 = e.kind === 1 ? C.lime : (e.kind === 2 ? C.magenta : (e.kind === 3 ? C.cyan : C.orange));
  spawnBurst(e.x, e.y, 12, 150, c1, C.yellow, 0.45);
  const roll = xorshift32() % 100;
  const thresh = e.kind === 3 ? 28 : 13;
  if (roll < thresh) {
    const r2 = xorshift32() % 10;
    spawnPickup(e.x, e.y, r2 < 3 ? 0 : (r2 < 6 ? 1 : (r2 < 8 ? 2 : 3)));
  }
}

function damageBoss(dmg, hx, hy) {
  if (!boss.active || boss.state !== 1) return;
  boss.hp -= dmg; boss.flashT = 0.08;
  spawnBurst(hx, hy, 5, 110, C.white, C.magenta, 0.25);
  if (boss.hp <= 0) {
    boss.hp = 0; boss.state = 2; boss.dyingT = 2; boss.boomT = 0;
    eShots.length = 0; lasers.length = 0; shakeT = 0.65; flashT = 0.35; addScore(5000);
  }
}

function triggerSmartBomb() {
  if (bombs === 0 || (scene !== 'play' && scene !== 'intro')) return;
  bombs--; shakeT = 0.35; flashT = 0.22; bombRingT = 0.50; bombRingX = px; bombRingY = py;
  eShots.length = 0; lasers.length = 0;
  for (const e of enemies) if (!e.dead) damageEnemy(e, 3);
  if (boss.active && boss.state === 1) damageBoss(8, boss.x, boss.y + 12);
}

function hurtPlayer() {
  if (pInvT > 0) return;
  if (shieldOn) { shieldOn = false; pInvT = 1.4; shakeT = 0.22; spawnBurst(px, py, 16, 170, C.cyan, C.white, 0.40); return; }
  shakeT = 0.35; flashT = 0.22; spawnBurst(px, py, 24, 190, C.magenta, C.yellow, 0.55);
  if (pWeapon > 0) pWeapon--;
  pRapidT = 0;
  if (lives > 1) { lives--; pInvT = 2.4; }
  else { lives = 0; saveHi(); scene = 'over'; sceneT = 0; }
}

function inBox(x, y, b) { return x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h; }
const bombBtn = { x: 8, y: 288, w: 72, h: 24 };

function updateBoss(dt) {
  if (!boss.active) return;
  boss.t += dt;
  if (boss.flashT > 0) boss.flashT -= dt;
  if (boss.phaseBannerT > 0) boss.phaseBannerT -= dt;
  const targetY = 72;
  if (boss.state === 0) {
    boss.y += (targetY - boss.y) * clampf(dt * 2.8, 0, 1);
    if (Math.abs(boss.y - targetY) < 1.5) { boss.y = targetY; boss.state = 1; }
    return;
  }
  if (boss.state === 2) {
    boss.dyingT -= dt; boss.boomT -= dt;
    if (boss.boomT <= 0) { boss.boomT = 0.14; spawnBurst(boss.x + frand(-44, 44), boss.y + frand(-20, 20), 14, 175, C.magenta, C.yellow, 0.45); }
    if (boss.dyingT <= 0) { boss.active = false; saveHi(); scene = 'victory'; sceneT = 0; }
    return;
  }
  const ratio = boss.hp / boss.maxHp;
  const newPhase = ratio <= 0.34 ? 3 : (ratio <= 0.67 ? 2 : 1);
  if (newPhase !== boss.phase) {
    boss.phase = newPhase; boss.phaseBannerT = 2;
    boss.phaseBannerText = newPhase === 3 ? 'PHASE 3: CORE ENRAGED!' : 'PHASE 2: BEAM ONLINE!';
    shakeT = 0.32; flashT = 0.22;
  }
  const minBX = 76, maxBX = 404;
  const spd = boss.phase === 3 ? 95 : (boss.phase === 2 ? 72 : 52);
  boss.x += boss.dir * spd * dt;
  if (boss.x < minBX) { boss.x = minBX; boss.dir = 1; }
  if (boss.x > maxBX) { boss.x = maxBX; boss.dir = -1; }
  boss.y = targetY + Math.sin(boss.t * 2.2) * 8;
  boss.fireCd -= dt;
  if (boss.fireCd <= 0) {
    if (boss.phase === 1) {
      boss.fireCd = 1.15;
      spawnEShot(boss.x - 30, boss.y + 18, -20, 155, 2);
      spawnEShot(boss.x + 30, boss.y + 18, 20, 155, 2);
      const dx = px - boss.x, dy = py - boss.y, d = Math.hypot(dx, dy) + 0.001;
      spawnEShot(boss.x, boss.y + 22, dx / d * 170, dy / d * 170, 1);
    } else if (boss.phase === 2) {
      boss.fireCd = 0.95;
      for (let k = -2; k <= 2; k++) {
        const ang = 1.5708 + k * 0.24;
        spawnEShot(boss.x, boss.y + 20, Math.cos(ang) * 165, Math.sin(ang) * 165, 2);
      }
    } else {
      boss.fireCd = 0.68;
      const baseAng = 1.5708 + Math.sin(boss.t * 4.5) * 0.35;
      for (let k = -2; k <= 2; k++) {
        const ang = baseAng + k * 0.28;
        spawnEShot(boss.x, boss.y + 20, Math.cos(ang) * 190, Math.sin(ang) * 190, 2);
      }
    }
  }
  if (boss.phase >= 2) {
    boss.laserCd -= dt;
    if (boss.laserCd <= 0) {
      boss.laserCd = boss.phase === 3 ? 3.4 : 4.6;
      lasers.push({ x: boss.x, t: 0, warnDur: boss.phase === 3 ? 0.65 : 0.85, totalDur: 1.85, sweeping: boss.phase === 2, sweepDir: px > boss.x ? 1 : -1 });
      if (boss.phase === 3) lasers.push({ x: clampf(px, minBX - 20, maxBX + 20), t: -0.25, warnDur: 0.70, totalDur: 1.80, sweeping: false, sweepDir: 0 });
    }
  }
  for (let i = lasers.length - 1; i >= 0; i--) {
    const L = lasers[i];
    L.t += dt;
    if (L.t >= L.totalDur) { lasers.splice(i, 1); continue; }
    if (L.t >= L.warnDur) {
      if (L.sweeping) L.x += L.sweepDir * 68 * dt;
      if (Math.abs(px - L.x) < 14 && py > boss.y + 12) hurtPlayer();
    }
  }
  boss.spawnCd -= dt;
  if (boss.spawnCd <= 0 && boss.phase >= 2) {
    boss.spawnCd = 6;
    const dx = px - boss.x, dy = py - (boss.y + 20), d = Math.hypot(dx, dy) + 0.001;
    enemies.push({ kind: 2, hp: 1, maxHp: 1, state: 2, x: boss.x + ((xorshift32() & 1) ? -34 : 34), y: boss.y + 20, vx: dx / d * 135, vy: dy / d * 135, fireCd: 1, flashT: 0, slotX: 0, slotY: 0, t: 0, rot: 0 });
  }
}

function updateGameplay(dt) {
  const L = LEVELS[curLvl - 1];
  formSwayT += dt;
  if (pInvT > 0) pInvT -= dt;
  if (pRapidT > 0) pRapidT -= dt;
  if (shakeT > 0) shakeT -= dt;
  if (flashT > 0) flashT -= dt;
  if (bombRingT > 0) bombRingT -= dt;
  const tappedBomb = touchPressed && inBox(tx, ty, bombBtn);
  if (tappedBomb) triggerSmartBomb();
  if (touchDown && !tappedBomb && !inBox(tx, ty, bombBtn)) {
    pTouchActive = true; pTargetX = tx; pTargetY = ty - 26;
  } else if (!touchDown) pTouchActive = false;
  const kbSpeed = 240;
  if (keys.left) { px -= kbSpeed * dt; pvx = -1; pTouchActive = false; }
  if (keys.right) { px += kbSpeed * dt; pvx = 1; pTouchActive = false; }
  if (keys.up) { py -= kbSpeed * dt; pTouchActive = false; }
  if (keys.down) { py += kbSpeed * dt; pTouchActive = false; }
  if (keys.splat || pressed.splat) triggerSmartBomb();
  if (pTouchActive) {
    const dx = pTargetX - px, dy = pTargetY - py, follow = clampf(dt * 15, 0, 1);
    px += dx * follow; py += dy * follow; pvx = clampf(dx * 0.08, -1, 1);
  } else pvx *= 0.85;
  clampPlayer();
  if (scene === 'play') { pFireCd -= dt; if (pFireCd <= 0) firePlayerWeapon(); }

  for (let i = pShots.length - 1; i >= 0; i--) {
    const s = pShots[i];
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.y < -12 || s.x < -12 || s.x > W + 12) { pShots.splice(i, 1); continue; }
    let hit = false;
    for (const e of enemies) {
      if (e.dead) continue;
      if (Math.abs(s.x - e.x) < 14 && Math.abs(s.y - e.y) < 13) { damageEnemy(e, s.kind === 3 ? 2 : 1); hit = true; break; }
    }
    if (!hit && boss.active && boss.state === 1 && Math.abs(s.x - boss.x) < 46 && Math.abs(s.y - boss.y) < 24) {
      damageBoss(s.kind === 3 ? 2 : 1, s.x, s.y); hit = true;
    }
    if (hit) pShots.splice(i, 1);
  }

  let activeCount = 0, divingCount = 0;
  const swayX = Math.sin(formSwayT * 1.45) * 32;
  for (const e of enemies) {
    if (e.dead) continue;
    activeCount++;
    if (e.flashT > 0) e.flashT -= dt;
    if (e.state === 3) {
      e.x += e.vx * dt; e.y += e.vy * dt; e.rot += 2.6 * dt;
      if (e.y > H + 20) { e.dead = true; continue; }
    } else if (e.state === 0) {
      e.t += dt;
      if (e.t > 0) {
        const tx2 = e.slotX + swayX, ty2 = e.slotY;
        e.x += (tx2 - e.x) * clampf(dt * 4.5, 0, 1);
        e.y += (ty2 - e.y) * clampf(dt * 4.5, 0, 1);
        if (Math.abs(tx2 - e.x) < 2 && Math.abs(ty2 - e.y) < 2) e.state = 1;
      }
    } else if (e.state === 1) {
      e.x = e.slotX + swayX;
      e.y = e.slotY + Math.sin(formSwayT * 2.5 + e.slotX * 0.04) * 3;
      e.fireCd -= dt * L.fireMul;
      if (e.fireCd <= 0 && scene === 'play') {
        e.fireCd = frand(2.2, 4.4);
        if ((xorshift32() % 100) < 35) {
          const dx = px - e.x, dy = py - e.y, d = Math.hypot(dx, dy) + 0.001;
          const spd = 135 * L.shotSpdMul;
          spawnEShot(e.x, e.y + 10, dx / d * spd * 0.45, spd, 0);
        }
      }
    } else if (e.state === 2) {
      divingCount++;
      e.x += e.vx * dt; e.y += e.vy * dt;
      e.vx += clampf((px - e.x) * 0.55, -90, 90) * dt;
      e.fireCd -= dt * L.fireMul;
      if (e.fireCd <= 0 && e.y < py - 35) {
        e.fireCd = 1.6;
        const dx = px - e.x, dy = py - e.y, d = Math.hypot(dx, dy) + 0.001;
        const spd = 155 * L.shotSpdMul;
        spawnEShot(e.x, e.y + 10, dx / d * spd, dy / d * spd, 1);
      }
      if (e.y > H + 18) {
        if (boss.active) { e.dead = true; continue; }
        e.y = -16; e.x = e.slotX + swayX; e.state = 0; e.t = 0.01;
      }
    }
    if (Math.abs(e.x - px) < 16 && Math.abs(e.y - py) < 15) {
      if (e.kind === 4) e.dead = true; else damageEnemy(e, 2);
      hurtPlayer();
    }
  }
  for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);

  if (scene === 'play' && !boss.active && activeCount > 0) {
    diveTimer -= dt;
    if (diveTimer <= 0 && divingCount < L.diveMax) {
      diveTimer = frand(L.diveGapMin, L.diveGapMax);
      const start = irand(0, Math.max(0, enemies.length - 1));
      for (let k = 0; k < enemies.length; k++) {
        const e = enemies[(start + k) % enemies.length];
        if (!e.dead && e.state === 1) {
          e.state = 2;
          const dx = px - e.x, dy = py - e.y, d = Math.hypot(dx, dy) + 0.001;
          const spd = e.kind === 2 ? 168 : 132;
          e.vx = dx / d * spd * 0.7; e.vy = spd; e.fireCd = 0.55;
          break;
        }
      }
    }
    if (L.hasAsteroids) {
      asteroidTimer -= dt;
      if (asteroidTimer <= 0) { asteroidTimer = frand(1.2, 2.2); spawnAsteroid(); }
    }
  }
  if (boss.active && scene === 'play') updateBoss(dt);

  for (let i = eShots.length - 1; i >= 0; i--) {
    const s = eShots[i];
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.y > H + 12 || s.y < -12 || s.x < -12 || s.x > W + 12) { eShots.splice(i, 1); continue; }
    if (Math.abs(s.x - px) < 12 && Math.abs(s.y - py) < 11) { eShots.splice(i, 1); hurtPlayer(); }
  }
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.t += dt; p.y += p.vy * dt;
    if (p.y > H + 14) { pickups.splice(i, 1); continue; }
    if (Math.abs(p.x - px) < 18 && Math.abs(p.y - py) < 18) {
      pickups.splice(i, 1); addScore(200);
      if (p.kind === 0) { if (pWeapon < 2) pWeapon++; else addScore(300); }
      else if (p.kind === 1) pRapidT = 8;
      else if (p.kind === 2) shieldOn = true;
      else if (bombs < 4) bombs++; else if (lives < 4) lives++;
    }
  }
  if (scene === 'play' && !boss.active) {
    const nonAst = enemies.filter((e) => e.kind !== 4).length;
    if (nonAst === 0) {
      if (curWave + 1 < L.waveCount) startWave(curLvl, curWave + 1);
      else if (L.hasBoss) startBossStage();
      else { addScore(500 * curLvl); saveHi(); scene = 'clear'; sceneT = 0; }
    }
  }
}

function text(str, x, y, col, scale = 1, align = 'left') {
  ctx.fillStyle = col;
  ctx.font = (8 * scale) + 'px monospace';
  ctx.textAlign = align;
  ctx.fillText(str, x, y + 7 * scale);
  ctx.textAlign = 'left';
}
function textC(str, x, y, col, scale = 1) { text(str, x, y, col, scale, 'center'); }

function drawSaucer(cx, cy) {
  if (pInvT > 0 && ((pInvT * 16) & 1)) return;
  const bank = pvx * 3;
  ctx.fillStyle = C.cyan; ctx.fillRect(cx - 5, cy + 9, 3, 8); ctx.fillRect(cx + 2, cy + 9, 3, 8);
  ctx.fillStyle = C.purple; ctx.beginPath(); ctx.arc(cx, cy + 2, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.cyan; ctx.fillRect(cx - 16, cy + 1 + bank / 2, 32, 6);
  ctx.fillStyle = C.lime; ctx.beginPath(); ctx.arc(cx, cy - 3, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pWeapon >= 2 ? C.magenta : C.cyan; ctx.fillRect(cx - 2, cy - 13, 4, 5);
  if (shieldOn) { ctx.strokeStyle = C.cyan; ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.stroke(); }
}

function drawEnemy(e) {
  const cx = e.x, cy = e.y, fl = e.flashT > 0;
  if (e.kind === 1) {
    ctx.fillStyle = fl ? C.white : C.purple; ctx.beginPath(); ctx.arc(cx, cy - 2, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.white; ctx.fillRect(cx - 5, cy + 3, 10, 6);
  } else if (e.kind === 2) {
    ctx.fillStyle = fl ? C.white : C.magenta; ctx.fillRect(cx - 13, cy - 3, 26, 6);
    ctx.fillStyle = fl ? C.white : C.yellow; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 3) {
    ctx.fillStyle = fl ? C.white : (e.hp === 1 ? C.pink : C.cyan);
    ctx.beginPath(); ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx, cy + 11); ctx.lineTo(cx - 12, cy); ctx.fill();
  } else {
    ctx.fillStyle = fl ? C.white : C.orange; ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBoss() {
  if (!boss.active) return;
  const cx = boss.x, cy = boss.y, fl = boss.flashT > 0;
  ctx.fillStyle = fl ? C.white : '#2e1248';
  ctx.fillRect(cx - 48, cy - 12, 96, 24);
  ctx.strokeStyle = boss.phase === 3 ? C.red : (boss.phase === 2 ? C.cyan : C.magenta);
  ctx.strokeRect(cx - 48, cy - 12, 96, 24);
  ctx.fillStyle = '#180e2a'; ctx.fillRect(cx - 24, cy - 20, 48, 38);
  ctx.fillStyle = boss.phase === 3 ? C.red : (boss.phase === 2 ? C.cyan : C.lime);
  ctx.fillRect(cx - 13, cy - 10, 8, 6); ctx.fillRect(cx + 5, cy - 10, 8, 6);
  ctx.beginPath(); ctx.arc(cx, cy + 6, 7, 0, Math.PI * 2); ctx.fill();
}

function render() {
  const L = LEVELS[curLvl - 1];
  ctx.fillStyle = scene === 'title' ? C.space : L.tint;
  ctx.fillRect(0, 0, W, H);
  if (flashT > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.5, flashT) + ')'; ctx.fillRect(0, 0, W, H); }
  for (const s of stars) {
    ctx.fillStyle = s.col;
    if (s.layer === 2) ctx.fillRect(s.x, s.y, 2, 2); else ctx.fillRect(s.x, s.y, 1, 1);
  }
  if (scene === 'title') {
    textC('COSMIC DRIFT', 240, 34, C.cyan, 3);
    textC('5-LEVEL NEON SPACE ARCADE', 240, 72, C.magenta, 1);
    drawSaucer(240 + Math.sin(globalT * 2.2) * 56, 112);
    textC('L-0' + selectedLvl + ': ' + LEVELS[selectedLvl - 1].name, 240, 144, LEVELS[selectedLvl - 1].accent, 1);
    for (let i = 0; i < 5; i++) {
      const x = 65 + i * 72, sel = selectedLvl === i + 1;
      ctx.fillStyle = sel ? C.purple : C.panel; ctx.fillRect(x, 162, 62, 30);
      ctx.strokeStyle = sel ? C.cyan : C.muted; ctx.strokeRect(x, 162, 62, 30);
      textC('L-0' + (i + 1), x + 31, 173, sel ? C.white : C.muted, 1);
    }
    ctx.fillStyle = C.lime; ctx.fillRect(150, 210, 180, 44);
    textC('LAUNCH!', 240, 225, C.space, 2);
    textC('HIGH SCORE: ' + String(highScore).padStart(6, '0') + '   DRAG TO STEER', 240, 272, C.yellow, 1);
    return;
  }
  const shx = shakeT > 0 ? irand(-4, 4) : 0, shy = shakeT > 0 ? irand(-4, 4) : 0;
  for (const BL of lasers) {
    const lx = BL.x + shx, ly = boss.y + 18 + shy;
    if (BL.t < BL.warnDur) { if (((BL.t * 18) & 1) === 0) { ctx.fillStyle = 'rgba(255,64,96,0.6)'; ctx.fillRect(lx - 2, ly, 4, H - ly); } }
    else { ctx.fillStyle = BL.sweeping ? 'rgba(24,231,255,0.55)' : 'rgba(255,44,181,0.55)'; ctx.fillRect(lx - 11, ly, 22, H - ly); ctx.fillStyle = C.white; ctx.fillRect(lx - 5, ly, 10, H - ly); }
  }
  for (const p of pickups) {
    const col = p.kind === 0 ? C.magenta : (p.kind === 1 ? C.lime : (p.kind === 2 ? C.cyan : C.yellow));
    ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(p.x + shx, p.y + shy, 9, 0, Math.PI * 2); ctx.stroke();
    textC(p.kind === 0 ? 'W' : (p.kind === 1 ? 'R' : (p.kind === 2 ? 'S' : 'B')), p.x + shx, p.y + shy - 4, col, 1);
  }
  for (const e of enemies) drawEnemy(e);
  drawBoss();
  for (const s of pShots) { ctx.fillStyle = s.kind === 1 ? C.cyan : (s.kind === 2 ? C.magenta : (s.kind === 3 ? C.yellow : C.lime)); ctx.fillRect(s.x + shx - 1, s.y + shy - 6, 3, 12); }
  for (const s of eShots) { ctx.fillStyle = s.kind === 2 ? C.magenta : (s.kind === 1 ? C.orange : C.red); ctx.beginPath(); ctx.arc(s.x + shx, s.y + shy, 4, 0, Math.PI * 2); ctx.fill(); }
  if (lives > 0) drawSaucer(px + shx, py + shy);
  for (const p of parts) if (p.active) { ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, p.sz, p.sz); }
  text(String(score).padStart(6, '0'), 12, 8, C.yellow, 2);
  text('L-0' + curLvl, 12, 28, L.accent, 1);
  text('HP ' + lives, 400, 8, C.lime, 1);
  ctx.fillStyle = C.panel; ctx.fillRect(bombBtn.x, bombBtn.y, bombBtn.w, bombBtn.h);
  ctx.strokeStyle = bombs > 0 ? C.magenta : C.muted; ctx.strokeRect(bombBtn.x, bombBtn.y, bombBtn.w, bombBtn.h);
  textC('BOMB x' + bombs, bombBtn.x + 36, bombBtn.y + 8, bombs > 0 ? C.pink : C.muted, 1);
  if (boss.active && boss.state === 1) {
    ctx.fillStyle = '#080410'; ctx.fillRect(140, 18, 200, 8);
    ctx.fillStyle = C.magenta; ctx.fillRect(141, 19, Math.round(198 * boss.hp / boss.maxHp), 6);
  }
  if (scene === 'intro') {
    ctx.fillStyle = 'rgba(14,16,38,0.86)'; ctx.fillRect(115, 130, 250, 62);
    textC(bannerTitle, 240, 142, boss.active ? C.red : C.yellow, 2);
    textC(bannerSub, 240, 168, C.white, 1);
  } else if (scene === 'clear') {
    ctx.fillStyle = 'rgba(14,16,38,0.9)'; ctx.fillRect(118, 126, 244, 70);
    textC('SECTOR CLEAR!', 240, 138, C.lime, 2);
    textC('BONUS +' + (500 * curLvl) + '  NEXT: L-0' + (curLvl + 1), 240, 170, C.yellow, 1);
  } else if (scene === 'over' || scene === 'victory') {
    ctx.fillStyle = 'rgba(14,16,38,0.92)'; ctx.fillRect(114, 74, 252, 174);
    textC(scene === 'victory' ? 'VICTORY!' : 'GAME OVER', 240, 90, scene === 'victory' ? C.lime : C.red, 2);
    textC('SCORE: ' + String(score).padStart(6, '0'), 240, 142, C.yellow, 2);
    textC(newHighScore ? 'NEW HIGH SCORE!' : 'BEST: ' + String(highScore).padStart(6, '0'), 240, 168, newHighScore ? C.magenta : C.white, 1);
    ctx.fillStyle = C.lime; ctx.fillRect(132, 192, 102, 38);
    textC(scene === 'victory' ? 'PLAY AGAIN' : 'RETRY', 183, 206, C.space, 1);
    ctx.fillStyle = C.card; ctx.fillRect(246, 192, 102, 38);
    textC('LEVELS', 297, 206, C.white, 1);
  }
}

function tick() {
  const dt = 1 / 60;
  globalT += dt; sceneT += dt;
  const scrollMul = scene === 'title' ? 0.85 : LEVELS[curLvl - 1].scrollMul;
  for (const s of stars) {
    s.y += s.speed * scrollMul * dt;
    if (s.y >= H) { s.y -= H; s.x = frand(0, W); }
  }
  for (const p of parts) {
    if (!p || !p.active) continue;
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) p.active = false;
  }
  if (scene === 'title') {
    if (touchPressed) {
      for (let i = 0; i < 5; i++) if (inBox(tx, ty, { x: 65 + i * 72, y: 162, w: 62, h: 30 })) selectedLvl = i + 1;
      if (inBox(tx, ty, { x: 150, y: 210, w: 180, h: 44 })) startCampaign(selectedLvl);
    }
    if (pressed.start || pressed.ollie) startCampaign(selectedLvl);
    if (pressed.left) selectedLvl = selectedLvl === 1 ? 5 : selectedLvl - 1;
    if (pressed.right) selectedLvl = selectedLvl === 5 ? 1 : selectedLvl + 1;
  } else if (scene === 'intro') {
    updateGameplay(dt);
    if (sceneT >= 1.55) { scene = 'play'; sceneT = 0; }
  } else if (scene === 'play') {
    updateGameplay(dt);
  } else if (scene === 'clear') {
    if (sceneT >= 1.85) {
      if (curLvl < 5) startWave(curLvl + 1, 0);
      else { scene = 'victory'; sceneT = 0; }
    }
  } else if (scene === 'over' || scene === 'victory') {
    if (sceneT > 0.45) {
      if ((touchPressed && inBox(tx, ty, { x: 132, y: 192, w: 102, h: 38 })) || pressed.start) startCampaign(scene === 'victory' ? 1 : curLvl);
      else if (touchPressed && inBox(tx, ty, { x: 246, y: 192, w: 102, h: 38 })) { scene = 'title'; sceneT = 0; }
    }
  }
  touchPressed = false;
  for (const k of Object.keys(pressed)) pressed[k] = false;
}

initStars();
let last = performance.now(), acc = 0;
function loop(now) {
  acc += now - last; last = now;
  if (acc > 250) acc = 250;
  while (acc >= STEP) { tick(); acc -= STEP; }
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.COSMIC = {
  snapshot: () => ({ scene, score, lives, curLvl, selectedLvl, highScore }),
  start: () => startCampaign(selectedLvl),
};
