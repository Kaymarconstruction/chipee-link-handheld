const FILES = {
  logo: "title_logo.png",
  blobs: "slime_blobs.png",
  shrooms: "shroom_pieces.png",
  mascots: "mascot_reactors.png",
  fx: "combo_fx.png",
  hud: "hud_ui.png",
  frame: "well_frame.png",
  bg0: "bg_drip_layer0_void.png",
  bg1: "bg_drip_layer1_shrooms.png",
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

export const MASCOTS = [
  { id: "squatch", name: "SQUATCH", idle: [0, 0], hyped: [48, 0], danger: [0, 48], fever: [48, 48] },
  { id: "dead_shift", name: "DEAD SHIFT", idle: [96, 0], hyped: [144, 0], danger: [96, 48], fever: [144, 48] },
  { id: "alien", name: "ALIEN", idle: [192, 0], hyped: [240, 0], danger: [192, 48], fever: [240, 48] },
];
