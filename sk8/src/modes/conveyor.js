// Stage 6-2 CONVEYOR ESCAPE — ported from ROC sk8_game.cpp GM_CONVEYOR_RUN
import { drawFrame, PAL } from '../sprites.js';
import { drawTextShadow } from '../font.js';
import { sfx } from '../audio.js';

const W = 480, H = 320;
const TIER_Y = [154, 222];

export function createConveyorRun(charId, onClear, onLoseLife) {
  const CV = {
    x: 138, y: TIER_Y[1], vy: 0, scroll: 0, dist: 0, goal: 2200,
    tier: 1, airborne: false, invuln: 0, throwCd: 0, clearT: 0,
    fragShieldAvail: true, shieldFlashT: 0, beamState: 0, beamT: 130, spawnT: 26,
    objs: [], shots: [],
  };
  let tick = 0, combo = 1, scoreHint = 0, tokens = 0;

  function hash() {
    return (((tick * 2654435761) ^ (scoreHint * 40503) ^ (tokens * 12289)) >>> 8);
  }

  function update(inp, addScore, addToken) {
    tick++;
    if (CV.clearT > 0) { if (--CV.clearT === 0) onClear(); return; }
    if (CV.invuln > 0) CV.invuln--;
    if (CV.throwCd > 0) CV.throwCd--;
    if (CV.shieldFlashT > 0) CV.shieldFlashT--;
    CV.scroll += 4.3; CV.dist += 4.3;
    if (CV.dist >= CV.goal) { addScore(1200); sfx.win(); CV.clearT = 42; return; }
    if (inp.held('left')) CV.x = Math.max(86, CV.x - 2.6);
    if (inp.held('right')) CV.x = Math.min(240, CV.x + 2.6);
    if (inp.hit('ollie') && !CV.airborne) {
      if (CV.tier === 1) { CV.tier = 0; CV.vy = -7.6; CV.airborne = true; }
      else { CV.vy = -6.2; CV.airborne = true; }
      sfx.ollie();
    }
    if (inp.hit('down') && CV.tier === 0) { CV.tier = 1; CV.airborne = true; CV.vy = 2.6; sfx.ui(); }
    if (inp.hit('splat') && CV.throwCd <= 0 && CV.shots.length < 8) {
      CV.shots.push({ x: CV.x + 18, y: CV.y - 16, vx: 7.8, life: 52 });
      CV.throwCd = 14;
    }
    const tgtY = TIER_Y[CV.tier];
    if (CV.airborne) {
      CV.vy += 0.36; CV.y += CV.vy;
      if (CV.vy >= 0 && CV.y >= tgtY) { CV.y = tgtY; CV.vy = 0; CV.airborne = false; }
    } else {
      CV.y = tgtY;
      if (CV.tier === 0 && tick % 6 === 0) addScore(5);
    }
    if (--CV.beamT <= 0) {
      if (CV.beamState === 0) { CV.beamState = 1; CV.beamT = 48; }
      else if (CV.beamState === 1) { CV.beamState = 2; CV.beamT = 36; }
      else { CV.beamState = 0; CV.beamT = 145; }
    }
    if (CV.beamState === 2 && CV.tier === 1 && !CV.airborne && CV.x < 176 && CV.invuln <= 0) {
      if (CV.fragShieldAvail) {
        CV.fragShieldAvail = false; CV.shieldFlashT = 34; CV.invuln = 55;
        CV.beamState = 0; CV.beamT = 140; sfx.mega();
      } else {
        CV.invuln = 60; sfx.hurt(); onLoseLife();
      }
    }
    if (--CV.spawnT <= 0 && CV.objs.length < 16) {
      CV.spawnT = 30 + (hash() % 22);
      const k = hash() % 4;
      const tr = (k === 0 || k === 3) ? (hash() & 1) : 1;
      CV.objs.push({ x: W + 24, tier: tr, kind: k, dead: false, deadT: 0 });
    }
    for (let i = CV.shots.length - 1; i >= 0; i--) {
      const s = CV.shots[i];
      s.x += s.vx; s.life--;
      let hitE = false;
      for (const o of CV.objs) {
        if (o.dead || (o.kind !== 3 && o.kind !== 1)) continue;
        const oy = TIER_Y[o.tier];
        if (Math.abs(s.x - o.x) < 22 && Math.abs(s.y - (oy - 16)) < 26) {
          o.dead = true; o.deadT = 18; hitE = true;
          addScore(o.kind === 3 ? 300 : 150); sfx.splatHit();
          break;
        }
      }
      if (hitE || s.life <= 0 || s.x > W + 20) CV.shots.splice(i, 1);
    }
    for (let i = CV.objs.length - 1; i >= 0; i--) {
      const o = CV.objs[i];
      o.x -= (o.kind === 1 ? 5.2 : 4.3);
      if (o.dead) { if (--o.deadT <= 0) CV.objs.splice(i, 1); continue; }
      const oy = TIER_Y[o.tier];
      if (Math.abs(CV.x - o.x) < 18 && Math.abs(CV.y - oy) < 24) {
        if (o.kind === 0) {
          o.dead = true; o.deadT = 0; addScore(100); tokens++; if (addToken) addToken(); sfx.token();
        } else if (CV.invuln <= 0) {
          CV.invuln = 55; sfx.hurt(); onLoseLife();
        }
      }
      if (o.x < -48) CV.objs.splice(i, 1);
    }
    scoreHint += 1;
  }

  function draw(ctx, art, i1, i2, i3, i4, i5, i6) {
    if (i6) {
      for (const l of i6.bg) {
        if (!l.img) continue;
        const ox = -((CV.scroll * l.factor) % W + W) % W;
        ctx.drawImage(l.img, Math.round(ox), 0);
        ctx.drawImage(l.img, Math.round(ox + W), 0);
      }
    } else {
      ctx.fillStyle = '#071018'; ctx.fillRect(0, 0, W, H);
    }
    const pipeOff = Math.floor(CV.scroll) & 15;
    for (let x = -pipeOff; x < W + 16; x += 16) {
      if (i6) i6.drawTile(ctx, ((x + Math.floor(CV.scroll)) / 16) & 3, 2, x, TIER_Y[0] - 4);
    }
    const beltOff = Math.floor(CV.scroll * 1.3) & 15;
    for (let x = -beltOff; x < W + 16; x += 16) {
      const col = ((x + Math.floor(CV.scroll * 1.3)) / 16) & 3;
      if (i6) {
        i6.drawTile(ctx, col, 0, x, TIER_Y[1] - 2);
        i6.drawTile(ctx, 12 + col, 0, x, TIER_Y[1] + 14);
        i6.drawTile(ctx, 12 + col, 0, x, TIER_Y[1] + 30);
      }
    }
    if (CV.beamState === 1 && (Math.floor(tick / 4) & 1)) {
      ctx.fillStyle = 'rgba(255,44,181,0.45)';
      ctx.fillRect(0, TIER_Y[1] - 28, 176, 26);
      drawTextShadow(ctx, 'SCRUB BEAM!', 88, TIER_Y[1] - 20, PAL.yellow, '#07060d', 1, 'center');
    } else if (CV.beamState === 2 && i6) {
      for (let bx = 0; bx < 160; bx += 48) i6.drawProp(ctx, 48, 32, 64, 32, bx, TIER_Y[1] - 32);
    }
    for (const o of CV.objs) {
      const ox = Math.round(o.x), oy = TIER_Y[o.tier];
      if (!i6) continue;
      if (o.kind === 0) i6.drawProp(ctx, 208, 0, 24, 32, ox - 12, oy - 30);
      else if (o.kind === 1) i6.drawProp(ctx, o.dead ? 0 : 32, 0, 32, 32, ox - 16, oy - 30);
      else if (o.kind === 2) i6.drawProp(ctx, 160, 32, 32, 32, ox - 16, oy - 32 - (Math.floor(tick / 2) % 6));
      else {
        const row = o.dead ? 3 : 1;
        const col = o.dead ? Math.floor((18 - o.deadT) / 4) % 6 : Math.floor(tick / 4) % 6;
        i6.drawSheet(ctx, 'enemy_sludge_drone.png', col * 48, row * 48, 48, 48, ox - 24, oy - 44, true);
      }
    }
    for (const s of CV.shots) {
      ctx.fillStyle = PAL.lime; ctx.beginPath(); ctx.arc(s.x, s.y, 4, 0, Math.PI * 2); ctx.fill();
    }
    if (!(CV.invuln > 0 && Math.floor(tick / 3) % 2 === 0)) {
      const sh = art.sheets[charId];
      if (sh) drawFrame(ctx, sh, CV.airborne ? 'ollie' : (CV.tier === 0 ? 'grind' : 'skate'), Math.round(CV.x) - 24, Math.round(CV.y) - 46, false, tick / 8);
    }
    if (CV.shieldFlashT > 0 && i6) i6.drawProp(ctx, 224, 32, 32, 32, Math.round(CV.x) - 16, Math.round(CV.y) - 36);
    ctx.fillStyle = '#080410'; ctx.fillRect(150, 32, 180, 8);
    ctx.fillStyle = PAL.lime; ctx.fillRect(151, 33, Math.round(178 * Math.min(1, CV.dist / CV.goal)), 6);
    drawTextShadow(ctx, CV.fragShieldAvail ? 'CONVEYOR ESCAPE  [SHIELD READY]' : 'CONVEYOR ESCAPE', 240, 18, PAL.cyan, '#07060d', 1, 'center');
  }

  return { update, draw, getCombo: () => combo, getProgress: () => Math.min(1, CV.dist / CV.goal) };
}
