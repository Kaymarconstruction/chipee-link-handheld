// Stage 5-4 BOSS KING SPORE — ported from ROC sk8_game.cpp GM_BOSS_SPORE
import { drawFrame, PAL } from '../sprites.js';
import { drawTextShadow } from '../font.js';
import { sfx } from '../audio.js';

const FLOOR = 264;
const STAND_X = [126, 240, 354];
const STAND_Y = [150, 108, 150];

export function createSporeBossArena(charId, onClear, onLoseLife) {
  const KS = {
    px: 112, py: FLOOR, pvx: 0, pvy: 0, pdir: 1, pinvuln: 0, pcd: 0, boingT: 0,
    pground: true, pgrind: false,
    bx: 340, by: FLOOR, bvx: 0,
    phase: 1, attackKind: 0, stateT: 70, flashT: 0, clearT: 0,
    standAwake: [false, false, false], crowdAwake: 0,
    jamBeats: 0, jamWindow: 0, jamHitThisBeat: false,
    shots: [], rings: [],
  };
  let tick = 0;

  function wakeStand(idx, addScore) {
    if (idx < 0 || idx >= 3 || KS.standAwake[idx]) return;
    KS.standAwake[idx] = true; KS.crowdAwake++;
    addScore(500); sfx.mega();
    if (KS.crowdAwake >= 3) {
      KS.phase = 2; KS.stateT = 60; KS.flashT = 30; KS.rings = [];
      sfx.win();
    }
  }

  function update(inp, addScore) {
    tick++;
    if (KS.clearT > 0) { if (--KS.clearT === 0) onClear(); return; }
    if (KS.pinvuln > 0) KS.pinvuln--;
    if (KS.pcd > 0) KS.pcd--;
    if (KS.flashT > 0) KS.flashT--;
    if (KS.boingT > 0) KS.boingT--;
    const dir = (inp.held('right') ? 1 : 0) - (inp.held('left') ? 1 : 0);
    if (dir !== 0) { KS.pdir = dir; KS.pvx = Math.max(-3.6, Math.min(3.6, KS.pvx + dir * 0.42)); }
    else KS.pvx *= 0.80;
    const ollieHit = inp.hit('ollie');
    if (ollieHit && (KS.pground || KS.pgrind)) {
      KS.pvy = -7.6; KS.pground = false; KS.pgrind = false; sfx.ollie();
    }
    if (inp.hit('splat') && KS.pcd <= 0 && KS.shots.length < 10) {
      KS.shots.push({ x: KS.px + KS.pdir * 14, y: KS.py - 20, vx: KS.pdir * 6.4, vy: -0.8 });
      KS.pcd = 14;
    }
    const prevPy = KS.py;
    KS.pvy = Math.min(9, KS.pvy + 0.36);
    KS.px += KS.pvx; KS.py += KS.pvy;
    if (KS.px < 64) KS.px = 64;
    if (KS.px > 416) KS.px = 416;
    KS.pground = false; KS.pgrind = false;
    if (!inp.held('down') && KS.pvy >= 0) {
      if ((KS.px >= 82 && KS.px <= 190 && prevPy <= 170 && KS.py >= 164) ||
          (KS.px >= 290 && KS.px <= 398 && prevPy <= 170 && KS.py >= 164)) {
        KS.py = 166; KS.pvy = 0; KS.pground = true; KS.pgrind = true;
      } else if (KS.px >= 194 && KS.px <= 286 && prevPy <= 128 && KS.py >= 122) {
        KS.py = 124; KS.pvy = 0; KS.pground = true; KS.pgrind = true;
      }
    }
    if (KS.py >= FLOOR) { KS.py = FLOOR; KS.pvy = 0; KS.pground = true; }
    if (KS.py >= FLOOR - 6 && KS.pvy >= 0) {
      if (Math.abs(KS.px - 112) < 18 || Math.abs(KS.px - 368) < 18 || Math.abs(KS.px - 240) < 28) {
        KS.pvy = Math.abs(KS.px - 240) < 28 ? -10.8 : -9.8;
        KS.pground = false; KS.boingT = 12; sfx.ollie();
        if (KS.phase === 3 && KS.jamWindow > 0 && !KS.jamHitThisBeat) {
          KS.jamHitThisBeat = true; KS.jamBeats++; KS.flashT = 14;
          addScore(600); sfx.splatHit();
          if (KS.jamBeats >= 5) { KS.phase = 4; KS.clearT = 75; addScore(2500); sfx.win(); }
        }
      }
    }
    if (KS.phase === 1) {
      for (let s = 0; s < 3; s++) {
        if (!KS.standAwake[s] && Math.abs(KS.px - STAND_X[s]) < 42 && Math.abs((KS.py - 18) - STAND_Y[s]) < 36) wakeStand(s, addScore);
      }
      if (--KS.stateT <= 0) {
        KS.attackKind = (KS.attackKind + 1) % 3; KS.stateT = 78;
        if (KS.attackKind === 2 && KS.rings.length < 3) {
          KS.rings.push({ x: KS.bx - 20, vx: -3.4, life: 110 });
          KS.rings.push({ x: KS.bx + 20, vx: 3.4, life: 110 });
        }
      }
      const targetX = KS.attackKind === 0 ? KS.px : (240 + Math.sin(tick * 0.03) * 110);
      KS.bvx = (targetX > KS.bx ? 1 : -1) * (KS.attackKind === 0 ? 2.1 : 1.1);
      KS.bx = Math.max(92, Math.min(388, KS.bx + KS.bvx));
      KS.by = FLOOR;
      if (KS.pinvuln <= 0 && Math.abs(KS.px - KS.bx) < 24 && Math.abs(KS.py - KS.by) < 34) {
        KS.pinvuln = 60; sfx.hurt(); onLoseLife();
      }
    } else if (KS.phase === 2) {
      KS.bx += (240 - KS.bx) * 0.12;
      KS.by = FLOOR - Math.abs(Math.sin(KS.stateT * 0.15)) * 26;
      if (--KS.stateT <= 0) {
        KS.phase = 3; KS.bx = 240; KS.by = FLOOR; KS.stateT = 25; KS.jamWindow = 0; KS.jamHitThisBeat = false;
      }
    } else if (KS.phase === 3) {
      if (KS.jamWindow > 0) {
        KS.jamWindow--;
        KS.by = FLOOR - Math.sin((1 - KS.jamWindow / 46) * Math.PI) * 76;
        if ((ollieHit || inp.hit('splat')) && !KS.jamHitThisBeat) {
          KS.jamHitThisBeat = true; KS.jamBeats++; KS.flashT = 14;
          addScore(600); sfx.splatHit();
          if (KS.jamBeats >= 5) { KS.phase = 4; KS.clearT = 75; addScore(2500); sfx.win(); }
        }
      } else {
        KS.by = FLOOR;
        if (--KS.stateT <= 0) { KS.jamWindow = 46; KS.jamHitThisBeat = false; KS.stateT = 36; sfx.ollie(); }
      }
    } else if (KS.phase === 4) {
      KS.by = FLOOR - Math.abs(Math.sin(tick * 0.16)) * 28;
    }
    for (let i = KS.rings.length - 1; i >= 0; i--) {
      const r = KS.rings[i];
      r.x += r.vx; r.life--;
      if (KS.pinvuln <= 0 && Math.abs(r.x - KS.px) < 22 && KS.py > FLOOR - 22) {
        KS.pinvuln = 60; sfx.hurt(); onLoseLife();
      }
      if (r.life <= 0 || r.x < 40 || r.x > 440) KS.rings.splice(i, 1);
    }
    for (let i = KS.shots.length - 1; i >= 0; i--) {
      const s = KS.shots[i];
      s.x += s.vx; s.y += s.vy; s.vy += 0.08;
      let dead = s.x < 44 || s.x > 436 || s.y > FLOOR;
      if (!dead && KS.phase === 1) {
        for (let st = 0; st < 3; st++) {
          if (!KS.standAwake[st] && Math.abs(s.x - STAND_X[st]) < 34 && Math.abs(s.y - STAND_Y[st]) < 26) {
            wakeStand(st, addScore); dead = true; break;
          }
        }
        if (!dead && Math.abs(s.x - KS.bx) < 26 && Math.abs(s.y - (KS.by - 24)) < 28) dead = true;
      }
      if (dead) KS.shots.splice(i, 1);
    }
  }

  function draw(ctx, art, i1, i2, i3, i4, i5) {
    if (i5) {
      for (const l of i5.bg) {
        if (!l.img) continue;
        const ox = -((tick * 0.25 * l.factor) % 480 + 480) % 480;
        ctx.drawImage(l.img, Math.round(ox), 0);
        ctx.drawImage(l.img, Math.round(ox + 480), 0);
      }
      for (let x = 56; x <= 392; x += 64) {
        for (const y of [112, 144, 176, 208, 232]) i5.drawSheet(ctx, 'tileset_world04_mushroom_mayhem.png', 0, 32, 32, 32, x, y);
        if (x < 360) i5.drawSheet(ctx, 'tileset_world04_mushroom_mayhem.png', 64, 32, 32, 32, x + 32, 136);
      }
      for (let x = 0; x < 480; x += 16) {
        i5.drawTile(ctx, 8 + ((x / 16) & 7), 0, x, FLOOR);
        i5.drawTile(ctx, 12 + ((x / 16) & 3), 0, x, FLOOR + 16);
      }
      i5.drawSheet(ctx, 'props_mushroom_mayhem.png', 192, 32, 64, 32, 208, 232);
      for (let s = 0; s < 3; s++) {
        const sx = STAND_X[s], sy = STAND_Y[s];
        ctx.fillStyle = KS.standAwake[s] ? PAL.lime : '#3a3458';
        ctx.fillRect(sx - 40, sy + 14, 80, 6);
        for (let m = -1; m <= 1; m++) {
          const mrow = KS.standAwake[s] ? 1 : 0;
          const mcol = KS.standAwake[s] ? ((Math.floor(tick / 8) + s + m + 3) & 3) : (4 + ((Math.floor(tick / 10) + s + m + 3) & 3));
          i5.drawSheet(ctx, 'npc_mushroom_folk.png', mcol * 32, mrow * 32, 32, 32, sx + m * 22 - 16, sy - 16);
        }
      }
      for (let x = 84; x <= 180; x += 16) i5.drawTile(ctx, 1 + ((x / 16) & 1), 1, x, 164);
      for (let x = 292; x <= 388; x += 16) i5.drawTile(ctx, 1 + ((x / 16) & 1), 1, x, 164);
      for (let x = 196; x <= 276; x += 16) i5.drawTile(ctx, 5 + ((x / 16) & 1), 1, x, 122);
      i5.drawProp(ctx, KS.boingT > 0 ? 1 : 0, 0, 96, FLOOR - 28);
      i5.drawSheet(ctx, 'props_mushroom_mayhem.png', 128, 32, 64, 32, 208, FLOOR - 28);
      i5.drawProp(ctx, KS.boingT > 0 ? 1 : 0, 0, 352, FLOOR - 28);
      for (const r of KS.rings) i5.drawSheet(ctx, 'props_mushroom_mayhem.png', 96, 64, 64, 32, Math.round(r.x) - 32, FLOOR - 28);
      if (!(KS.flashT > 0 && Math.floor(KS.flashT / 2) % 2)) {
        let brow = 0, bcol = Math.floor(tick / 8) % 6;
        if (KS.phase === 4) { brow = 3; bcol = Math.floor(tick / 7) % 6; }
        else if (KS.phase === 3) { brow = KS.jamWindow > 0 ? 3 : 0; bcol = Math.floor(tick / 6) % 6; }
        else if (KS.attackKind === 0) { brow = 1; bcol = Math.floor(tick / 5) % 3; }
        else if (KS.attackKind === 1) { brow = 1; bcol = 3 + (Math.floor(tick / 6) % 3); }
        else { brow = 2; bcol = Math.floor(tick / 6) % 6; }
        i5.drawSheet(ctx, 'boss_king_spore.png', bcol * 48, brow * 48, 48, 48, Math.round(KS.bx) - 24, Math.round(KS.by) - 46, KS.px < KS.bx);
      }
    } else {
      ctx.fillStyle = '#1a0824'; ctx.fillRect(0, 0, 480, 320);
    }
    if (!(KS.pinvuln > 0 && Math.floor(tick / 3) % 2 === 0)) {
      const sh = art.sheets[charId];
      if (sh) drawFrame(ctx, sh, KS.pgrind ? 'grind' : (!KS.pground ? 'ollie' : (Math.abs(KS.pvx) > 0.2 ? 'skate' : 'idle')), Math.round(KS.px) - 24, Math.round(KS.py) - 46, KS.pdir < 0, tick / 8);
    }
    for (const s of KS.shots) { ctx.fillStyle = PAL.lime; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill(); }
    let hud = 'KING SPORE';
    if (KS.phase === 1) hud = 'KING SPORE - WAKE CROWD ' + KS.crowdAwake + '/3';
    else if (KS.phase === 3) hud = 'BOUNCE JAM! ' + KS.jamBeats + '/5';
    else if (KS.phase === 4) hud = 'KING SPORE RESTORED!';
    else hud = 'SHIELD SHATTERED!';
    drawTextShadow(ctx, hud, 240, 30, PAL.yellow, '#07060d', 1, 'center');
  }

  return { update, draw, getCombo: () => 1, getBossState: () => ({ phase: KS.phase, crowd: KS.crowdAwake, jam: KS.jamBeats }) };
}
