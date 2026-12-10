"""Hudhud, cut into his parts and vectorised.

The parts sheet is one flat illustration of every piece of him laid out on
white. This takes it apart and turns each piece into an SVG, which is what
the app rigs together and animates.

Two things it is careful about.

The white is removed by flooding in from the edges of the sheet, never by
matching colour. Hudhud has cream and white bands through his crest, wings
and tail, and the whites of his eyes are white: anything that keyed out
white by value would eat them. What the flood cannot reach from outside is
his, whatever colour it is.

And the right leg on the sheet is drawn misshapen about the thigh. It is
not cut at all. The left leg is used for both, mirrored for the far side,
which is also how the far wing would be done if the sheet did not already
have one drawn properly.

Run:  .venv/bin/python scripts/hudhud/cut.py
"""

from __future__ import annotations

import re
import sys
from collections import deque
from pathlib import Path

import numpy as np
import vtracer
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
SHEET = ROOT / "assets" / "hudhud" / "raw" / "Parts sheet.jpeg"
OUT = ROOT / "assets" / "hudhud" / "parts"

# Where each piece sits on the sheet, by the box the flood leaves around it.
# Written down rather than guessed: the pieces are not in a grid, and a
# script that sorted them by position would rename them all the first time
# somebody redraws the sheet.
PARTS: dict[str, tuple[int, int, int, int]] = {
    "head": (131, 175, 517, 610),
    "crest": (613, 132, 1065, 556),
    "eye": (1183, 321, 1292, 448),
    "brow": (1500, 330, 1600, 390),
    "beak-closed": (1913, 326, 2223, 425),
    "beak-open": (2296, 326, 2618, 468),
    "body": (127, 753, 575, 1267),
    "wing-near": (738, 671, 1285, 1043),
    "wing-far": (1438, 671, 1985, 1043),
    "tail": (2129, 702, 2502, 1052),
    "leg": (809, 1175, 978, 1397),
    "bag": (1434, 1191, 1646, 1381),
    "strap": (1793, 1070, 2104, 1393),
}

# Anything paler than this on every channel can be paper, if the flood
# reaches it. Below it, it is Hudhud: his creams sit around 0xF0EADA.
PAPER = 238

# The flat palette the art is actually drawn in. Every pixel is snapped to
# the nearest of these before tracing, which is the difference between a
# clean shape and a hundred shards: the sheet is a jpeg, so a flat orange
# arrives as a cloud of near-oranges, and a tracer told to respect colour
# faithfully draws every one of them.
PALETTE: dict[str, tuple[int, int, int]] = {
    "orange": (0xF2, 0x79, 0x2F),
    "orange-shade": (0xD8, 0x5E, 0x22),
    "cream": (0xF7, 0xEF, 0xE1),
    "cream-shade": (0xE8, 0xCE, 0xAE),
    "black": (0x1C, 0x1C, 0x1C),
    "slate": (0x37, 0x45, 0x5A),
    "slate-dark": (0x12, 0x20, 0x32),
    "slate-light": (0x51, 0x68, 0x8A),
    "green": (0x18, 0x60, 0x40),
    "green-dark": (0x0A, 0x3A, 0x2A),
    "gold": (0xD8, 0xB4, 0x5C),
    "white": (0xF9, 0xF9, 0xF9),
    "pink": (0xE6, 0x68, 0x6F),
}


def flatten(rgb: np.ndarray, keep: np.ndarray) -> np.ndarray:
    """Every pixel of his to the nearest colour he is actually painted in."""
    # int32 throughout: a squared channel difference reaches 65025, which
    # wraps in int16 and quietly matches every pixel to the wrong colour.
    swatches = np.array(list(PALETTE.values()), np.int32)
    flat = rgb.astype(np.int32).reshape(-1, 3)
    near = np.argmin(((flat[:, None, :] - swatches[None, :, :]) ** 2).sum(2), axis=1)
    out = swatches[near].astype(np.uint8).reshape(rgb.shape)
    return np.where(keep[:, :, None], out, rgb)


# Flat art, so the tracer is told to expect flat art: few colours, long
# smooth runs, and speckle thrown away rather than drawn. The jpeg it is
# reading has noise in it that a photo tracer would faithfully reproduce
# as a hundred little shards of near-orange.
TRACE = vtracer.Config(
    clustering="color-cluster",
    hierarchical="stacked",
    mode="spline",
    filter_speckle=10,
    color_precision=8,
    layer_difference=0,
    corner_threshold=58,
    length_threshold=3.5,
    splice_threshold=45,
    path_precision=1,
)

# The parts are traced smaller than they are drawn on the sheet. Nothing is
# lost — the output is vector, and he is shown at 56 to 96 pixels — but the
# coordinates come out a third as long, and the jpeg's noise is averaged
# away before the tracer can mistake it for detail.
TRACE_AT = 0.55


def paper_mask(rgb: np.ndarray) -> np.ndarray:
    """The white the sheet is printed on: reachable from an edge, and pale."""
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
    return seen


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with Image.open(SHEET) as sheet:
        rgb = np.asarray(sheet.convert("RGB"))

    his = ~paper_mask(rgb)
    # Close the hairline seams jpeg leaves inside a flat shape, so one piece
    # stays one piece and is not cut into a dozen.
    whole = ndimage.binary_closing(his, structure=np.ones((5, 5)))
    labels, _ = ndimage.label(whole)

    for name, (x0, y0, x1, y1) in PARTS.items():
        here = labels[y0:y1, x0:x1]
        found = np.bincount(here[here > 0].ravel())
        if found.size == 0:
            raise SystemExit(f"nothing inside the box given for {name}")
        # The piece is the largest thing in the box; a neighbour clipping the
        # corner of it is not.
        tag = int(found.argmax())
        mine = labels == tag
        ys, xs = np.nonzero(mine)
        top, bottom, left, right = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1

        patch = rgb[top:bottom, left:right]
        keep = mine[top:bottom, left:right]
        cut = np.zeros((bottom - top, right - left, 4), np.uint8)
        cut[:, :, :3] = patch
        cut[:, :, 3] = np.where(keep, 255, 0)

        # Shrink first, snap second. The other way round, the resize mixes
        # two flat colours into a new one along every border between them,
        # and the tracer draws that seam as a band of its own.
        piece = Image.fromarray(cut, "RGBA").resize(
            (
                max(1, round((right - left) * TRACE_AT)),
                max(1, round((bottom - top) * TRACE_AT)),
            ),
            Image.LANCZOS,
        )
        small = np.asarray(piece).copy()
        solid = small[:, :, 3] > 128
        small[:, :, :3] = flatten(small[:, :, :3], solid)
        small[:, :, 3] = np.where(solid, 255, 0)
        png = OUT / f"{name}.png"
        Image.fromarray(small, "RGBA").save(png)

        svg = OUT / f"{name}.svg"
        vtracer.convert_file(str(png), str(svg), config=TRACE)
        print(f"  {name:12} {right - left:4d}x{bottom - top:4d}  svg {svg.stat().st_size // 1024:3d}K")

    write_module()
    print(f"\n{len(PARTS)} parts in {OUT.relative_to(ROOT)}")
    print(f"Wrote {MODULE.relative_to(ROOT)}")


MODULE = ROOT / "apps" / "learner" / "src" / "ui" / "hudhud" / "parts.ts"

SHAPE = re.compile(r'<path d="([^"]+)" fill="(#[0-9A-Fa-f]{6})"', re.S)
BOX = re.compile(r'width="(\d+)" height="(\d+)"')

HEAD = """/**
 * Hudhud, in pieces.
 *
 * Generated by scripts/hudhud/cut.py from assets/hudhud/raw/Parts sheet.jpeg.
 * Do not edit by hand - run the script again instead.
 *
 * Each piece is a box and a list of flat shapes, back to front, in the
 * colours of the sheet. The rig in Hudhud.tsx is what decides where they go
 * and what turns about what; nothing here knows it is a bird.
 */

export interface Shape {
  readonly d: string;
  readonly fill: string;
}

export interface Part {
  readonly w: number;
  readonly h: number;
  readonly shapes: readonly Shape[];
}

export const PARTS = {"""

TAIL = """} as const satisfies Record<string, Part>;

export type PartName = keyof typeof PARTS;
"""


def write_module() -> None:
    """The pieces, as something the app can render and turn."""
    MODULE.parent.mkdir(parents=True, exist_ok=True)
    blocks = []
    for name in PARTS:
        text = (OUT / f"{name}.svg").read_text(encoding="utf8")
        box = BOX.search(text)
        if not box:
            raise SystemExit(f"{name}.svg has no size")
        shapes = SHAPE.findall(text)
        if not shapes:
            raise SystemExit(f"{name}.svg has no shapes")
        drawn = "\n".join(
            f"      {{ d: '{d}', fill: '{fill.upper()}' }}," for d, fill in shapes
        )
        key = name if name.isidentifier() else f"'{name}'"
        blocks.append(
            f"  {key}: {{\n    w: {box.group(1)},\n    h: {box.group(2)},\n"
            f"    shapes: [\n{drawn}\n    ],\n  }},"
        )
    MODULE.write_text(f"{HEAD}\n" + "\n".join(blocks) + f"\n{TAIL}", encoding="utf8")


if __name__ == "__main__":
    sys.exit(main())
