#!/usr/bin/env python3
"""Build Spl@ Trail prototype sprites from the plan-preview sources.

Preview art (copied or recoloured from plan/_work):
  - 40x40 little skaters, right and left
  - 32x32 enemy frames and tail-poof frames
  - 16x16 lime snot-ball frames, keyed off the 10x preview sheet

Placeholder art drawn here on the locked palette:
  - recoloured orange / purple / pink snot balls (same silhouette as the lime preview)
  - front and back little-skater poses (up/down were not planned yet)
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = Path("/tmp/splat_sources")
PREVIEW = ROOT / "assets" / "preview"
PLACEHOLDER = ROOT / "assets" / "placeholder"
PALETTE_PATH = SRC / "sk8_art" / "palette.json"

LEADERS = ("chipee", "dead_shift", "squatch", "stardust")
ENEMY_FRAMES = ("move1", "move2", "chop", "stun", "recover")

LIME = {
    (41, 121, 0): "shade",
    (140, 255, 24): "base",
    (206, 255, 107): "hi",
    (247, 243, 231): "shine",
    (8, 4, 16): "ink",
}
RAMPS = {
    "lime": {"shade": (41, 121, 0), "base": (140, 255, 24), "hi": (206, 255, 107)},
    "orange": {"shade": (173, 56, 0), "base": (255, 121, 24), "hi": (255, 178, 66)},
    "purple": {"shade": (57, 16, 123), "base": (107, 28, 214), "hi": (156, 77, 255)},
    "pink": {"shade": (140, 8, 90), "base": (255, 44, 181), "hi": (255, 121, 222)},
}


def load_palette():
    data = json.loads(PALETTE_PATH.read_text())
    return {tuple(c["rgb"]) for c in data["colors"]}


def audit(path: Path, allowed: set[tuple[int, int, int]]) -> None:
    im = Image.open(path).convert("RGBA")
    off = 0
    semi = 0
    for r, g, b, a in im.getdata():
        if a == 0:
            continue
        if a != 255:
            semi += 1
        if (r, g, b) not in allowed:
            off += 1
    if off or semi:
        raise SystemExit(f"{path.name}: off-palette={off} semi={semi}")


def copy_preview() -> None:
    PREVIEW.mkdir(parents=True, exist_ok=True)
    work = SRC / "plan" / "_work"
    for name in LEADERS:
        shutil.copy2(work / "v2" / f"little40_{name}.png", PREVIEW / f"leader_{name}_right.png")
        shutil.copy2(work / "v2" / f"little40_{name}_left.png", PREVIEW / f"leader_{name}_left.png")
    enemies = work / "enemies"
    for kind in ("nibbler", "snapper"):
        for frame in ENEMY_FRAMES:
            shutil.copy2(enemies / f"{kind}_{frame}.png", PREVIEW / f"enemy_{kind}_{frame}.png")
    for i in range(4):
        shutil.copy2(enemies / f"poof{i}.png", PREVIEW / f"poof{i}.png")


def extract_snot_frames() -> list[Image.Image]:
    sheet = Image.open(SRC / "plan" / "_work" / "snot_tokens_10x.png").convert("RGBA")
    frames = []
    for i in range(4):
        tile = Image.new("RGBA", (16, 16))
        src = sheet.load()
        dst = tile.load()
        ox = i * 160
        for y in range(16):
            for x in range(16):
                r, g, b, a = src[ox + x * 10 + 5, y * 10 + 5]
                if r < 8 and g < 8 and b < 8:
                    dst[x, y] = (0, 0, 0, 0)
                else:
                    dst[x, y] = (r, g, b, 255)
        frames.append(tile)
    return frames


def recolor(frame: Image.Image, colour: str) -> Image.Image:
    ramp = RAMPS[colour]
    out = Image.new("RGBA", frame.size)
    src = frame.load()
    dst = out.load()
    for y in range(frame.size[1]):
        for x in range(frame.size[0]):
            px = src[x, y]
            if px[3] == 0:
                dst[x, y] = (0, 0, 0, 0)
                continue
            role = LIME.get(px[:3])
            if role in ("shade", "base", "hi"):
                rgb = ramp[role]
            else:
                rgb = px[:3]
            dst[x, y] = (*rgb, 255)
    return out


def put(im: Image.Image, x: int, y: int, rgb: tuple[int, int, int]) -> None:
    if 0 <= x < im.size[0] and 0 <= y < im.size[1]:
        im.putpixel((x, y), (*rgb, 255))


def fill(im, x0, y0, x1, y1, rgb) -> None:
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            put(im, x, y, rgb)


def outline_opaque(im: Image.Image, ink=(8, 4, 16)) -> None:
    w, h = im.size
    src = im.copy()
    sp = src.load()
    for y in range(h):
        for x in range(w):
            if sp[x, y][3] == 0:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if not (0 <= nx < w and 0 <= ny < h) or sp[nx, ny][3] == 0:
                    # outline sits outside the fill when the neighbour is empty
                    if 0 <= nx < w and 0 <= ny < h and im.getpixel((nx, ny))[3] == 0:
                        put(im, nx, ny, ink)


def draw_board(im, deck, wheel_a, wheel_b) -> None:
    # Board under the skater: deck, 2 trucks, 4 wheels.
    fill(im, 6, 32, 33, 35, deck)
    fill(im, 8, 36, 12, 37, (49, 52, 74))
    fill(im, 27, 36, 31, 37, (49, 52, 74))
    for x, col in ((7, wheel_a), (12, wheel_a), (26, wheel_b), (31, wheel_b)):
        fill(im, x, 36, x + 2, 38, col)
        put(im, x + 1, 37, (247, 243, 231))


def draw_front_back(name: str, facing: str) -> Image.Image:
    """Placeholder front/back poses. Side views come from the plan-preview sprites."""
    im = Image.new("RGBA", (40, 40), (0, 0, 0, 0))
    ink = (8, 4, 16)
    specs = {
        "chipee": {
            "skin": (140, 255, 24),
            "skin_d": (24, 56, 41),
            "cloth": (57, 16, 123),
            "cloth_d": (33, 16, 74),
            "hat": (107, 28, 214),
            "hat_d": (57, 16, 123),
            "deck": (49, 52, 74),
            "wheels": ((107, 28, 214), (24, 231, 255)),
            "eye": (8, 4, 16),
        },
        "dead_shift": {
            "skin": (247, 243, 231),
            "skin_d": (189, 186, 173),
            "cloth": (41, 40, 49),
            "cloth_d": (16, 8, 33),
            "hat": (41, 40, 49),
            "hat_d": (16, 8, 33),
            "deck": (49, 52, 74),
            "wheels": ((24, 231, 255), (24, 231, 255)),
            "eye": (24, 231, 255),
        },
        "squatch": {
            "skin": (247, 178, 123),
            "skin_d": (173, 101, 41),
            "cloth": (123, 69, 33),
            "cloth_d": (57, 32, 16),
            "hat": (24, 231, 255),
            "hat_d": (0, 105, 140),
            "deck": (123, 69, 33),
            "wheels": ((24, 231, 255), (24, 231, 255)),
            "eye": (8, 4, 16),
        },
        "stardust": {
            "skin": (247, 178, 123),
            "skin_d": (214, 138, 66),
            "cloth": (222, 219, 231),
            "cloth_d": (156, 77, 255),
            "hat": (107, 28, 214),
            "hat_d": (255, 44, 181),
            "deck": (107, 28, 214),
            "wheels": ((24, 231, 255), (255, 44, 181)),
            "eye": (8, 4, 16),
        },
    }
    s = specs[name]

    # legs and shoes
    fill(im, 15, 27, 18, 32, s["cloth_d"])
    fill(im, 21, 27, 24, 32, s["cloth_d"])
    fill(im, 14, 31, 18, 33, (24, 231, 255) if name != "stardust" else (255, 44, 181))
    fill(im, 21, 31, 25, 33, (24, 231, 255))
    # torso
    fill(im, 13, 20, 26, 28, s["cloth"])
    fill(im, 13, 25, 26, 28, s["cloth_d"])
    # arms
    fill(im, 9, 21, 12, 27, s["cloth"])
    fill(im, 27, 21, 30, 27, s["cloth"])
    fill(im, 9, 26, 12, 28, s["skin"])
    fill(im, 27, 26, 30, 28, s["skin"])

    # big readable head, matching the side-view preview proportions
    fill(im, 12, 7, 27, 20, s["skin"])
    fill(im, 13, 18, 26, 20, s["skin_d"])

    if name == "chipee":
        fill(im, 11, 3, 28, 9, s["hat"])
        fill(im, 11, 8, 28, 10, s["hat_d"])
        fill(im, 26, 5, 31, 8, s["hat"])  # backwards brim
        put(im, 14, 4, (156, 77, 255))
    elif name == "dead_shift":
        fill(im, 10, 4, 29, 18, s["hat"])
        fill(im, 13, 9, 26, 19, s["skin"])
        fill(im, 18, 1, 21, 4, (255, 44, 181))
        put(im, 19, 0, (255, 121, 222))
    elif name == "squatch":
        fill(im, 11, 3, 28, 9, s["hat"])
        fill(im, 11, 5, 28, 6, (255, 44, 181))
        fill(im, 11, 8, 28, 9, s["hat_d"])
        fill(im, 10, 10, 12, 16, s["cloth"])
        fill(im, 27, 10, 29, 16, s["cloth"])
    else:
        fill(im, 11, 4, 28, 10, s["hat"])
        fill(im, 11, 8, 28, 10, s["hat_d"])
        fill(im, 10, 8, 13, 16, (255, 44, 181))
        fill(im, 26, 8, 29, 16, (140, 255, 24))
        fill(im, 16, 1, 16, 4, (156, 77, 255))
        fill(im, 23, 1, 23, 4, (156, 77, 255))
        put(im, 16, 0, (255, 235, 57))
        put(im, 23, 0, (24, 231, 255))

    if facing == "down":
        if name == "dead_shift":
            fill(im, 15, 12, 17, 14, (8, 4, 16))
            fill(im, 22, 12, 24, 14, (8, 4, 16))
            put(im, 16, 13, s["eye"])
            put(im, 23, 13, s["eye"])
            fill(im, 18, 16, 21, 17, (189, 186, 173))
        else:
            fill(im, 15, 12, 17, 14, s["eye"])
            fill(im, 22, 12, 24, 14, s["eye"])
            put(im, 16, 12, (247, 243, 231))
            put(im, 23, 12, (247, 243, 231))
            fill(im, 18, 16, 21, 16, s["skin_d"])
    else:
        fill(im, 12, 8, 27, 18, s["hat_d"] if name != "squatch" else s["cloth"])
        if name == "stardust":
            fill(im, 13, 10, 26, 17, (255, 121, 222))
            fill(im, 14, 12, 25, 16, (140, 255, 24))
        if name == "chipee":
            fill(im, 12, 4, 27, 10, s["hat"])
            fill(im, 8, 6, 13, 9, s["hat"])
        if name == "dead_shift":
            fill(im, 18, 1, 21, 5, (255, 44, 181))

    draw_board(im, s["deck"], s["wheels"][0], s["wheels"][1])
    outline_opaque(im, ink)
    if facing == "down" and name != "dead_shift":
        fill(im, 15, 12, 17, 14, s["eye"])
        fill(im, 22, 12, 24, 14, s["eye"])
    return im


def main() -> None:
    allowed = load_palette()
    copy_preview()
    PLACEHOLDER.mkdir(parents=True, exist_ok=True)

    frames = extract_snot_frames()
    for i, frame in enumerate(frames):
        frame.save(PREVIEW / f"splat_lime_{i}.png")
        for colour in ("orange", "purple", "pink"):
            recolor(frame, colour).save(PLACEHOLDER / f"splat_{colour}_{i}.png")

    for name in LEADERS:
        draw_front_back(name, "down").save(PLACEHOLDER / f"leader_{name}_down.png")
        draw_front_back(name, "up").save(PLACEHOLDER / f"leader_{name}_up.png")

    shutil.copy2(PALETTE_PATH, ROOT / "assets" / "palette.json")

    for folder in (PREVIEW, PLACEHOLDER):
        for path in sorted(folder.glob("*.png")):
            audit(path, allowed)
    print(f"wrote {len(list(PREVIEW.glob('*.png')))} preview and {len(list(PLACEHOLDER.glob('*.png')))} placeholder sprites")


if __name__ == "__main__":
    main()
