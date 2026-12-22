const FILES = {
  select_chipee: "assets/select_chipee.png",
  select_dead_shift: "assets/select_dead_shift.png",
  select_squatch: "assets/select_squatch.png",
  select_stardust: "assets/select_stardust.png",
  leader_chipee_right: "assets/preview/leader_chipee_right.png",
  leader_chipee_left: "assets/preview/leader_chipee_left.png",
  leader_dead_shift_right: "assets/preview/leader_dead_shift_right.png",
  leader_dead_shift_left: "assets/preview/leader_dead_shift_left.png",
  leader_squatch_right: "assets/preview/leader_squatch_right.png",
  leader_squatch_left: "assets/preview/leader_squatch_left.png",
  leader_stardust_right: "assets/preview/leader_stardust_right.png",
  leader_stardust_left: "assets/preview/leader_stardust_left.png",
  leader_chipee_down: "assets/placeholder/leader_chipee_down.png",
  leader_chipee_up: "assets/placeholder/leader_chipee_up.png",
  leader_dead_shift_down: "assets/placeholder/leader_dead_shift_down.png",
  leader_dead_shift_up: "assets/placeholder/leader_dead_shift_up.png",
  leader_squatch_down: "assets/placeholder/leader_squatch_down.png",
  leader_squatch_up: "assets/placeholder/leader_squatch_up.png",
  leader_stardust_down: "assets/placeholder/leader_stardust_down.png",
  leader_stardust_up: "assets/placeholder/leader_stardust_up.png",
  splat_lime_0: "assets/preview/splat_lime_0.png",
  splat_lime_1: "assets/preview/splat_lime_1.png",
  splat_lime_2: "assets/preview/splat_lime_2.png",
  splat_lime_3: "assets/preview/splat_lime_3.png",
  splat_orange_0: "assets/placeholder/splat_orange_0.png",
  splat_orange_1: "assets/placeholder/splat_orange_1.png",
  splat_orange_2: "assets/placeholder/splat_orange_2.png",
  splat_orange_3: "assets/placeholder/splat_orange_3.png",
  splat_purple_0: "assets/placeholder/splat_purple_0.png",
  splat_purple_1: "assets/placeholder/splat_purple_1.png",
  splat_purple_2: "assets/placeholder/splat_purple_2.png",
  splat_purple_3: "assets/placeholder/splat_purple_3.png",
  splat_pink_0: "assets/placeholder/splat_pink_0.png",
  splat_pink_1: "assets/placeholder/splat_pink_1.png",
  splat_pink_2: "assets/placeholder/splat_pink_2.png",
  splat_pink_3: "assets/placeholder/splat_pink_3.png",
};

for (const kind of ["nibbler", "snapper"]) {
  for (const frame of ["move1", "move2", "chop", "stun", "recover"]) {
    FILES[`enemy_${kind}_${frame}`] = `assets/preview/enemy_${kind}_${frame}.png`;
  }
}
for (let i = 0; i < 4; i++) FILES[`poof${i}`] = `assets/preview/poof${i}.png`;

export async function loadAssets() {
  const images = {};
  await Promise.all(
    Object.entries(FILES).map(
      ([key, src]) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            images[key] = img;
            resolve();
          };
          img.onerror = () => reject(new Error(`Missing sprite ${src}`));
          img.src = src;
        }),
    ),
  );
  return images;
}

export function leaderSprite(images, character, dir) {
  return images[`leader_${character}_${dir}`] || images[`leader_${character}_right`];
}

export function splatSprite(images, colour, frame) {
  const i = Math.abs(Math.floor(frame)) % 4;
  return images[`splat_${colour}_${i}`];
}
