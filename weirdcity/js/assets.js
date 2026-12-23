const FILES = {
  tiles: "tileset_neon_strip.png",
  chipee: "hero_chipee_topdown.png",
  squatch: "hero_squatch_topdown.png",
  deadshift: "hero_deadshift_topdown.png",
  stardust: "hero_stardust_topdown.png",
  blank: "enemy_blank_patrol.png",
  sweeper: "enemy_sludge_sweeper.png",
  peds: "npcs_pedestrians.png",
  boss: "boss_high_score.png",
  bossReveal: "boss_high_score_reveal.png",
  props: "props_neon_strip.png",
  hud: "hud_weird_city_97.png",
  scene1: "scene_01_ninth_gate.png",
  scene2: "scene_02_payphone_mission.png",
  scene3: "scene_03_neon_strip_run.png",
  scene4: "scene_04_sludge_sweepers.png",
  scene5: "scene_05_pixel_palace_high_score.png",
  scene6: "scene_06_rooftop_finale.png",
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load " + src));
    img.src = src;
  });
}

export async function loadAssets() {
  const images = {};
  await Promise.all(Object.entries(FILES).map(async ([key, file]) => {
    images[key] = await loadImage("./art/" + file);
  }));
  return images;
}

export const HEROES = [
  { id: "chipee", name: "CHIPEE", sheet: "chipee", portrait: 0, splat: 0 },
  { id: "squatch", name: "SQUATCH", sheet: "squatch", portrait: 1, splat: 3 },
  { id: "deadshift", name: "DEAD SHIFT", sheet: "deadshift", portrait: 2, splat: 1 },
  { id: "stardust", name: "STARDUST", sheet: "stardust", portrait: 3, splat: 2 },
];
