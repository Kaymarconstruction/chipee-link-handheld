// Stage 5-2 MYCELIUM RAIL RUSH — ported from ROC sk8_game.cpp GM_MYCELIUM_RAIL
import { drawFrame, PAL } from '../sprites.js';
import { drawTextShadow } from '../font.js';
import { sfx } from '../audio.js';

const W = 480, H = 320;
const TIER_Y = [118, 178, 238];

export function createMyceliumRail(charId, onClear, onLoseLife) {
  const MR = {
    x: 112, y: TIER_Y[1], vy: 0, dist: 0, goal: 2100, scroll: 0,
    tier: 1, invuln: 0, throwCd: 0, whistleT: 0, clearT: 0,
    airborne: false, whistled: false,
    objs: [], shots: [],
  };
  for (let i = 0; i < 26; i++) {
    let kind = 0;
    if (i % 5 === 1) kind = 1;
    else if (i % 5 === 3) kind = 3;
    else if (i % 7 === 4) kind = 2;
    MR.objs.push({ x: 340 + i * 115, tier: (i * 2 + Math.floor(i / 3)) % 3, kind, dead: false, deadT: 0 });
  }
  let tick = 0, combo = 1;

  function update(inp, addScore) {
    tick++;
    if (MR.clearT > 0) {
      if (--MR.clearT === 0) onClear();
      return;
    }
    const spd = 3.4 + (MR.dist / MR.goal) * 1.1;
    MR.dist += spd;
    MR.scroll += spd * 1.35;
    if (MR.invuln > 0) MR.invuln--;
    if (MR.throwCd > 0) MR.throwCd--;
    if (MR.whistleT > 0) MR.whistleT--;
    if (!MR.whistled && MR.dist >= MR.goal * 0.82) {
      MR.whistled = true; MR.whistleT = 90; sfx.checkpoint();
    }
    if (MR.dist >= MR.goal) {
      addScore(1200); sfx.win(); MR.clearT = 45; return;
    }
    if (inp.held('left')) MR.x = Math.max(78, MR.x - 2.4);
    if (inp.held('right')) MR.x = Math.min(184, MR.x + 2.4);
    if (inp.hit('ollie') && !MR.airborne) {
      if (MR.tier > 0) MR.tier--;
      MR.vy = -6.8; MR.airborne = true; sfx.ollie();
    }
    if (inp.hit('down') && MR.tier < 2) {
      MR.tier++; MR.airborne = true; MR.vy = 2.4; sfx.ui();
    }
    if (inp.hit('splat') && MR.throwCd <= 0 && MR.shots.length < 8) {
      MR.shots.push({ x: MR.x + 16, y: MR.y - 14, vx: 7.6, life: 54 });
      MR.throwCd = 14; sfx.splatThrow ? sfx.splatThrow() : sfx.throw ? sfx.throw() : sfx.ui();
    }
    const tgtY = TIER_Y[MR.tier];
    if (MR.airborne) {
      MR.vy += 0.36; MR.y += MR.vy;
      if (MR.vy >= 0 && MR.y >= tgtY) { MR.y = tgtY; MR.vy = 0; MR.airborne = false; }
    } else {
      MR.y = tgtY;
      if (tick % 6 === 0) addScore(5);
    }
    for (let i = MR.shots.length - 1; i >= 0; i--) {
      const s = MR.shots[i];
      s.x += s.vx; s.life--;
      let hitE = false;
      for (const o of MR.objs) {
        if (o.dead || o.kind !== 3) continue;
        const oy = TIER_Y[o.tier];
        if (Math.abs(s.x - o.x) < 22 && Math.abs(s.y - (oy - 16)) < 26) {
          o.dead = true; o.deadT = 18; hitE = true;
          combo = Math.min(8, combo + 1); addScore(300 * combo); sfx.splatHit();
          break;
        }
      }
      if (hitE || s.life <= 0 || s.x > W + 20) MR.shots.splice(i, 1);
    }
    for (const o of MR.objs) {
      if (o.dead) { if (o.deadT > 0) o.deadT--; continue; }
      o.x -= (o.kind === 3 ? spd * 1.15 : spd);
      if (o.x < -40) { o.dead = true; continue; }
      const oy = TIER_Y[o.tier];
      if (Math.abs(o.x - MR.x) < 18 && Math.abs((oy - 12) - (MR.y - 12)) < 22) {
        if (o.kind === 0) {
          o.dead = true; addScore(100); sfx.token();
        } else if (o.kind === 1) {
          o.dead = true; MR.tier = 0; MR.airborne = true; MR.vy = -8.6;
          addScore(200); sfx.ollie();
        } else if (o.kind === 3 && MR.vy > 0.5 && MR.y < oy - 6) {
          o.dead = true; o.deadT = 18; MR.vy = -6.5; MR.airborne = true;
          addScore(350); sfx.splatHit();
        } else if (MR.invuln <= 0) {
          MR.invuln = 60; combo = 1; sfx.hurt(); onLoseLife();
        }
      }
    }
  }

  function draw(ctx, art, i1, i2, i3, i4, i5) {
    if (i5) {
      for (const l of i5.bg) {
        if (!l.img) continue;
        const ox = -((MR.scroll * l.factor) % W + W) % W;
        ctx.drawImage(l.img, Math.round(ox), 0);
        ctx.drawImage(l.img, Math.round(ox + W), 0);
      }
    } else {
      ctx.fillStyle = '#14081f'; ctx.fillRect(0, 0, W, H);
    }
    for (let t = 0; t < 3; t++) {
      const ry = TIER_Y[t];
      const tileColBase = t === 1 ? 4 : 0;
      const off = Math.floor(MR.scroll) & 15;
      for (let x = -16; x < W + 16; x += 16) {
        if (i5) i5.drawTile(ctx, tileColBase + (((x / 16) & 1) + 1), 1, x - off, ry - 4);
      }
    }
    for (let i = 0; i < MR.objs.length; i++) {
      const o = MR.objs[i];
      if (o.dead && o.deadT <= 0) continue;
      const ox = Math.round(o.x), oy = TIER_Y[o.tier];
      if (ox < -48 || ox > W + 48) continue;
      if (!i5) continue;
      if (o.kind === 0) i5.drawProp(ctx, i % 3, 2, ox - 16, oy - 30);
      else if (o.kind === 1) i5.drawProp(ctx, 0, 0, ox - 16, oy - 28);
      else if (o.kind === 2) i5.drawProp(ctx, 4, 0, ox - 16, oy - 28);
      else {
        const row = o.dead ? 3 : 1;
        const col = o.dead ? Math.floor((18 - o.deadT) / 4) % 6 : Math.floor(tick / 5) % 6;
        i5.drawSheet(ctx, 'enemy_blank_cap.png', col * 48, row * 48, 48, 48, ox - 24, oy - 44, true);
      }
    }
    if (!(MR.invuln > 0 && Math.floor(tick / 3) % 2 === 0)) {
      const sh = art.sheets[charId];
      if (sh) drawFrame(ctx, sh, MR.airborne ? 'ollie' : 'grind', Math.round(MR.x) - 24, Math.round(MR.y) - 46, false, tick / 8);
    }
    for (const s of MR.shots) {
      ctx.fillStyle = PAL.lime; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill();
    }
    drawTextShadow(ctx, '5-2 MYCELIUM RAIL RUSH', 240, 30, PAL.cyan, '#07060d', 1, 'center');
    ctx.fillStyle = '#080410'; ctx.fillRect(150, 41, 180, 7);
    ctx.fillStyle = PAL.lime; ctx.fillRect(151, 42, Math.round(178 * Math.min(1, MR.dist / MR.goal)), 5);
  }

  return { update, draw, getCombo: () => combo, getProgress: () => Math.min(1, MR.dist / MR.goal) };
}
