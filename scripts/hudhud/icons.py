"""The app icons: Hudhud's head, on the app's own green.

Taken from the three-quarter view on the character sheet rather than from
the rig, because an icon is one still picture and the painting is the truer
one — the rig exists to move, which an icon never does.

Two crops, not one. At 512 pixels the crest is the thing that says hoopoe,
so the whole head goes in. At 16 pixels a crest is four grey smudges and
the eye is one pixel, so the small sizes get a tighter crop of the face and
keep an eye you can actually see.

The maskable icon is the same picture with room around it: Android crops an
icon to whatever shape the launcher likes, and anything outside the middle
circle may simply be cut off.

Run:  .venv/bin/python scripts/hudhud/icons.py
"""

from __future__ import annotations

import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SHEET = ROOT / "assets" / "hudhud" / "raw" / "Character sheet.jpeg"
OUT = ROOT / "apps" / "learner" / "public"

# --night-deep, the green the app's dark side is built on.
GREEN = (0x0F, 0x3D, 0x2E)

# The three-quarter figure on the sheet, and the part of it each crop wants.
# Measured from the sheet once; the sheet is the thing that would change.
FIGURE = (523, 312, 1126, 1219)
WHOLE_HEAD = (0.02, 0.0, 1.0, 0.60)
JUST_FACE = (0.30, 0.26, 0.96, 0.58)

# file name, pixels, which crop, and how much of the square he fills.
ICONS = [
    ("favicon-16x16.png", 16, JUST_FACE, 0.98),
    ("favicon-32x32.png", 32, JUST_FACE, 0.98),
    ("apple-touch-icon.png", 180, WHOLE_HEAD, 0.88),
    ("pwa-192x192.png", 192, WHOLE_HEAD, 0.88),
    ("pwa-512x512.png", 512, WHOLE_HEAD, 0.88),
    # Room for the launcher's cookie cutter: everything that matters stays
    # inside the middle circle.
    ("pwa-512x512-maskable.png", 512, WHOLE_HEAD, 0.62),
]

PAPER = 238


def without_paper(rgb: np.ndarray) -> np.ndarray:
    """Alpha for everything the white of the sheet cannot be flooded into."""
    tall, wide = rgb.shape[:2]
    pale = (rgb[:, :, 0] > PAPER) & (rgb[:, :, 1] > PAPER) & (rgb[:, :, 2] > PAPER)
    seen = np.zeros((tall, wide), bool)
    queue: deque[tuple[int, int]] = deque()

    def push(y: int, x: int) -> None:
        if pale[y, x] and not seen[y, x]:
            seen[y, x] = True
            queue.append((y, x))

    for x in range(wide):
        push(0, x)
        push(tall - 1, x)
    for y in range(tall):
        push(y, 0)
        push(y, wide - 1)
    while queue:
        y, x = queue.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < tall and 0 <= nx < wide:
                push(ny, nx)
    return np.where(seen, 0, 255).astype(np.uint8)


def main() -> None:
    with Image.open(SHEET) as sheet:
        figure = sheet.convert("RGB").crop(FIGURE)
    rgb = np.asarray(figure)
    cut = np.dstack([rgb, without_paper(rgb)])
    him = Image.fromarray(cut, "RGBA")

    wide, tall = him.size
    for name, px, crop, fill in ICONS:
        left, top, right, bottom = (
            round(crop[0] * wide),
            round(crop[1] * tall),
            round(crop[2] * wide),
            round(crop[3] * tall),
        )
        head = him.crop((left, top, right, bottom))

        # Trim to what is actually drawn, so the framing does not depend on
        # how generously the crop above was written.
        box = head.getbbox()
        if box:
            head = head.crop(box)

        side = round(px * fill)
        head.thumbnail((side, side), Image.LANCZOS)
        plate = Image.new("RGBA", (px, px), (*GREEN, 255))
        plate.paste(
            head,
            ((px - head.width) // 2, (px - head.height) // 2),
            head,
        )
        plate.convert("RGB").save(OUT / name, "PNG", optimize=True)
        print(f"  {name:28} {px:4d}px   {(OUT / name).stat().st_size // 1024:3d}K")

    print(f"\n{len(ICONS)} icons in {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    sys.exit(main())
