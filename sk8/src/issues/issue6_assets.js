// SK8 SPL@ Level 6 (Toxic Dripworks) assets decoded from ROC sk8_issue6_assets.h
const FILES = [
  'boss_sludzilla.png',
  'enemy_sludge_drone.png',
  'npc_paint_crew.png',
  'portraits_48x48.png',
  'props_toxic_dripworks.png',
  'tileset_world05_toxic_dripworks.png',
  'parallax_world05_sky.png',
  'parallax_world05_mid.png',
  'parallax_world05_near.png',
  'parallax_world05_under.png',
  'bg_sludzilla_arena.png',
  'prop_alien_kids_mural.png',
];

function loadImg(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function loadIssue6Assets() {
  const images = {};
  await Promise.all(FILES.map(async (f) => {
    images[f] = (await loadImg('./art_issue6/' + f)) || (await loadImg('../art_issue6/' + f));
  }));
  const bg = [
    { img: images['parallax_world05_sky.png'], factor: 0.08 },
    { img: images['parallax_world05_mid.png'], factor: 0.32 },
    { img: images['parallax_world05_near.png'], factor: 0.62 },
  ];
  function blit(ctx, file, sx, sy, sw, sh, dx, dy, flip = false) {
    const img = images[file];
    if (!img) return;
    ctx.save();
    if (flip) {
      ctx.translate(dx + sw, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    } else {
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, sw, sh);
    }
    ctx.restore();
  }
  return {
    images,
    bg,
    underBg: [{ img: images['parallax_world05_under.png'], factor: 0.2 }],
    arena: images['bg_sludzilla_arena.png'],
    mural: images['prop_alien_kids_mural.png'],
    drawTile(ctx, col, row, dx, dy) { blit(ctx, 'tileset_world05_toxic_dripworks.png', col * 16, row * 16, 16, 16, dx, dy); },
    drawProp(ctx, sx, sy, sw, sh, dx, dy, flip = false) { blit(ctx, 'props_toxic_dripworks.png', sx, sy, sw, sh, dx, dy, flip); },
    drawSheet(ctx, file, sx, sy, sw, sh, dx, dy, flip = false) { blit(ctx, file, sx, sy, sw, sh, dx, dy, flip); },
  };
}
