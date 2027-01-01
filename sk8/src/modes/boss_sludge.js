// Stage 6-4 BOSS SLUDGEZILLA — ported from ROC sk8_game.cpp GM_BOSS_SLUDGE
import { drawFrame, PAL } from '../sprites.js';
import { drawTextShadow } from '../font.js';
import { sfx } from '../audio.js';

const FLOOR = 252;
const CATWALK = 150;
const CHAN_X = [40, 152, 280, 392];
const PAINT = ['#8CFF18', '#FF7918', '#FF2CB5', '#18E7FF'];

export function createSludgeBossArena(charId, onClear, onLoseLife) {
  const SZ = {
    px: 86, py: FLOOR, pvx: 0, pvy: 0, pface: 1, pinvuln: 0, throwCd: 0, onGround: true,
    paintCol: 0, fragShieldAvail: true, shieldFlashT: 0,
    bx: 340, by: FLOOR, bvx: 0,
    phase: 1, hits: 0, attackKind: 0, stateT: 70, flashT: 0, beamActiveT: 0, winT: 0,
    shots: [], puddles: [], bubbles: [],
  };
  let tick = 0, scoreHint = 0, tokens = 0;

  function paintColor(idx) { return PAINT[(idx - 1 + 4) % 4] || PAL.lime; }

  function hurt() {
    if (SZ.pinvuln > 0) return;
    if (SZ.fragShieldAvail) {
      SZ.fragShieldAvail = false; SZ.shieldFlashT = 30; SZ.pinvuln = 55; sfx.mega();
      return;
    }
    SZ.pinvuln = 60; sfx.hurt(); onLoseLife();
  }

  function update(inp, addScore) {
    tick++;
    if (SZ.phase === 4) {
      if (SZ.winT > 0 && --SZ.winT === 0) onClear();
      return;
    }
    if (SZ.pinvuln > 0) SZ.pinvuln--;
    if (SZ.throwCd > 0) SZ.throwCd--;
    if (SZ.flashT > 0) SZ.flashT--;
    if (SZ.shieldFlashT > 0) SZ.shieldFlashT--;
    if (SZ.beamActiveT > 0) SZ.beamActiveT--;
    let ax = 0;
    if (inp.held('left')) { ax = -0.55; SZ.pface = -1; }
    if (inp.held('right')) { ax = 0.55; SZ.pface = 1; }
    SZ.pvx = Math.max(-3.8, Math.min(3.8, SZ.pvx * 0.84 + ax));
    SZ.px = Math.max(20, Math.min(460, SZ.px + SZ.pvx));
    const onCatwalkX = SZ.px <= 112 || SZ.px >= 368;
    if (inp.hit('ollie') && SZ.onGround) {
      SZ.pvy = (SZ.px < 126 || SZ.px > 354) ? -10.8 : -8.2;
      SZ.onGround = false; sfx.ollie();
    }
    const dropDown = inp.hit('down');
    SZ.pvy += 0.42;
    const prevY = SZ.py;
    SZ.py += SZ.pvy;
    SZ.onGround = false;
    if (!dropDown && onCatwalkX && SZ.pvy >= 0 && prevY <= CATWALK + 6 && SZ.py >= CATWALK) {
      SZ.py = CATWALK; SZ.pvy = 0; SZ.onGround = true;
    } else if (SZ.py >= FLOOR) {
      SZ.py = FLOOR; SZ.pvy = 0; SZ.onGround = true;
    }
    if (SZ.onGround && SZ.py >= FLOOR - 2) {
      for (let c = 0; c < 4; c++) {
        if (SZ.px >= CHAN_X[c] && SZ.px <= CHAN_X[c] + 48 && SZ.paintCol !== (c + 1)) {
          SZ.paintCol = c + 1; sfx.token();
        }
      }
    }
    if (inp.hit('splat') && SZ.throwCd <= 0 && SZ.shots.length < 10) {
      const dir = SZ.bx >= SZ.px ? 1 : -1;
      SZ.pface = dir;
      const vy = SZ.py < FLOOR - 40 ? 1.8 : -0.4;
      SZ.shots.push({ x: SZ.px + dir * 16, y: SZ.py - 20, vx: dir * 7.2, vy, col: SZ.paintCol ? paintColor(SZ.paintCol) : PAL.lime, life: 64 });
      SZ.throwCd = 14;
    }
    for (let i = SZ.shots.length - 1; i >= 0; i--) {
      const s = SZ.shots[i];
      s.x += s.vx; s.y += s.vy; s.life--;
      const hitBoss = Math.abs(s.x - SZ.bx) < 46 && Math.abs(s.y - (SZ.by - 58)) < 54;
      if (hitBoss) {
        SZ.flashT = 12;
        const boosted = SZ.paintCol !== 0 || SZ.phase === 3;
        if (boosted) {
          if (SZ.phase < 3) SZ.paintCol = 0;
          SZ.hits++; addScore(350); sfx.splatHit();
          if (SZ.hits >= 3) {
            SZ.hits = 0; SZ.phase++; SZ.beamActiveT = 0; SZ.stateT = 60;
            if (SZ.phase === 4) { SZ.winT = 95; addScore(2000); sfx.win(); }
            else sfx.checkpoint();
          }
        }
        SZ.shots.splice(i, 1);
      } else if (s.life <= 0 || s.x < -10 || s.x > 490 || s.y > FLOOR + 10) {
        SZ.shots.splice(i, 1);
      }
    }
    if (SZ.phase === 1 || SZ.phase === 2) {
      const spd = SZ.phase === 2 ? 1.85 : 1.25;
      if (--SZ.stateT <= 0) {
        SZ.attackKind = (SZ.attackKind + 1) % 3;
        SZ.stateT = SZ.phase === 2 ? 68 : 84;
        if (SZ.attackKind === 1) SZ.beamActiveT = 34;
        else if (SZ.attackKind === 2 && SZ.puddles.length < 4) SZ.puddles.push({ x: SZ.bx + (SZ.px < SZ.bx ? -46 : 46), life: 170 });
      }
      if (SZ.beamActiveT <= 0) {
        const tgt = SZ.attackKind === 0 ? SZ.px : (240 + Math.sin(tick * 0.03) * 115);
        SZ.bvx = (tgt > SZ.bx ? 1 : -1) * spd;
        SZ.bx = Math.max(108, Math.min(372, SZ.bx + SZ.bvx));
      }
      if (SZ.beamActiveT > 0 && SZ.py >= FLOOR - 24) {
        const faceL = SZ.px < SZ.bx;
        const bx0 = faceL ? SZ.bx - 120 : SZ.bx + 20;
        if (SZ.px >= bx0 && SZ.px <= bx0 + 100) hurt();
      }
      if (Math.abs(SZ.px - SZ.bx) < 34 && Math.abs(SZ.py - SZ.by) < 52) hurt();
    } else if (SZ.phase === 3) {
      SZ.bx += (240 - SZ.bx) * 0.08;
      if (tick % 14 === 0 && SZ.bubbles.length < 12) {
        const h = (((tick * 2654435761) ^ (scoreHint * 40503) ^ (tokens * 12289)) >>> 8) % 96;
        SZ.bubbles.push({ x: SZ.bx + h - 48, y: SZ.by - 40, vy: -1.3, life: 80 });
      }
    }
    for (let i = SZ.puddles.length - 1; i >= 0; i--) {
      if (--SZ.puddles[i].life <= 0) { SZ.puddles.splice(i, 1); continue; }
      if (SZ.onGround && SZ.py >= FLOOR - 4 && Math.abs(SZ.px - SZ.puddles[i].x) < 22) hurt();
    }
    for (let i = SZ.bubbles.length - 1; i >= 0; i--) {
      SZ.bubbles[i].y += SZ.bubbles[i].vy;
      if (--SZ.bubbles[i].life <= 0) SZ.bubbles.splice(i, 1);
    }
    scoreHint++;
  }

  function draw(ctx, art, i1, i2, i3, i4, i5, i6) {
    if (i6 && i6.arena) ctx.drawImage(i6.arena, 0, 0);
    else { ctx.fillStyle = '#081018'; ctx.fillRect(0, 0, 480, 320); }
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = paintColor(c + 1);
      ctx.fillRect(CHAN_X[c] + 2, FLOOR - 2, 44, 4);
      if (SZ.paintCol === c + 1) { ctx.strokeStyle = '#fff'; ctx.strokeRect(CHAN_X[c], FLOOR - 4, 48, 8); }
    }
    if (i6) {
      for (const p of SZ.puddles) i6.drawProp(ctx, 112, 32, 48, 32, Math.round(p.x) - 24, FLOOR - 24);
      const brow = SZ.phase === 4 ? 3 : (SZ.phase === 3 ? 2 : ((SZ.beamActiveT > 0 || SZ.attackKind === 1) ? 1 : 0));
      const bcol = Math.floor(tick / 7) % 6;
      const flipBoss = SZ.px < SZ.bx;
      if (!(SZ.flashT > 0 && (SZ.flashT & 1))) {
        i6.drawSheet(ctx, 'boss_sludzilla.png', bcol * 128, brow * 128, 128, 128, Math.round(SZ.bx) - 64, Math.round(SZ.by) - 124, flipBoss);
      }
      if (SZ.beamActiveT > 0) {
        const bx = flipBoss ? Math.round(SZ.bx) - 118 : Math.round(SZ.bx) + 42;
        i6.drawProp(ctx, 48, 32, 64, 32, bx, Math.round(SZ.by) - 48, flipBoss);
      }
      for (const b of SZ.bubbles) i6.drawProp(ctx, 192, 32, 32, 32, Math.round(b.x) - 16, Math.round(b.y) - 16);
    }
    for (const s of SZ.shots) { ctx.fillStyle = s.col; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill(); }
    if (!(SZ.pinvuln > 0 && Math.floor(tick / 3) % 2 === 0)) {
      const sh = art.sheets[charId];
      if (sh) drawFrame(ctx, sh, !SZ.onGround ? 'ollie' : (Math.abs(SZ.pvx) < 0.2 ? 'idle' : 'skate'), Math.round(SZ.px) - 24, Math.round(SZ.py) - 46, SZ.pface < 0, tick / 8);
      if (SZ.paintCol) { ctx.fillStyle = paintColor(SZ.paintCol); ctx.beginPath(); ctx.arc(SZ.px, SZ.py - 50, 4, 0, Math.PI * 2); ctx.fill(); }
    }
    if (SZ.shieldFlashT > 0 && i6) i6.drawProp(ctx, 224, 32, 32, 32, Math.round(SZ.px) - 16, Math.round(SZ.py) - 36);
    let hud = 'SLUDGEZILLA';
    if (SZ.phase === 1) hud = 'SLUDGEZILLA P1: COAT ' + SZ.hits + '/3';
    else if (SZ.phase === 2) hud = 'SLUDGEZILLA P2: FRENZY ' + SZ.hits + '/3';
    else if (SZ.phase === 3) hud = 'SELF-SCRUB OVERLOAD! ' + SZ.hits + '/3';
    else hud = 'SCRUBBER RESTORED! 5/8 FRAGS';
    drawTextShadow(ctx, hud, 240, 28, SZ.phase === 4 ? PAL.cyan : PAL.yellow, '#07060d', 1, 'center');
  }

  return { update, draw, getCombo: () => 1, getBossState: () => ({ phase: SZ.phase, hits: SZ.hits }) };
}
