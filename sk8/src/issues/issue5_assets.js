// SK8 SPL@ Level 5 (Mushroom Mayhem) assets decoded from ROC sk8_issue5_assets.h
const FILES = [
  'boss_king_spore.png',
  'enemy_blank_cap.png',
  'npc_mushroom_folk.png',
  'portraits_48x48.png',
  'props_mushroom_mayhem.png',
  'tileset_world04_mushroom_mayhem.png',
  'parallax_world04_sky.png',
  'parallax_world04_mid.png',
  'parallax_world04_near.png',
];

function loadImg(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function loadIssue5Assets() {
  const images = {};
  await Promise.all(FILES.map(async (f) => {
    images[f] = (await loadImg('./art_issue5/' + f)) || (await loadImg('../art_issue5/' + f));
  }));
  const bg = [
    { img: images['parallax_world04_sky.png'], factor: 0.08 },
    { img: images['parallax_world04_mid.png'], factor: 0.32 },
    { img: images['parallax_world04_near.png'], factor: 0.62 },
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
    drawTile(ctx, col, row, dx, dy) { blit(ctx, 'tileset_world04_mushroom_mayhem.png', col * 16, row * 16, 16, 16, dx, dy); },
    drawProp(ctx, col, row, dx, dy, pw = 32, ph = 32) { blit(ctx, 'props_mushroom_mayhem.png', col * 32, row * 32, pw, ph, dx, dy); },
    drawSheet(ctx, file, sx, sy, sw, sh, dx, dy, flip = false) { blit(ctx, file, sx, sy, sw, sh, dx, dy, flip); },
  };
}
