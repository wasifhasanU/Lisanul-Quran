"""Hudhud, cut out of the finished drawing.

The source is assets/hudhud/raw/hero.jpeg: one picture of him standing in
three-quarter, which is the character. He is taken apart into the layers
that have to move and nothing else changes - at rest the rig puts them
back exactly where they came from, so the puppet standing still and the
drawing are the same picture.

He was built from a parts sheet before this. The sheet had been drawn
separately, so its pieces did not belong to one bird: assembled, the
proportions were a near miss everywhere at once. It is not used here at
all, not even for the hidden ground, because hero can say what is under
his own wing better than another drawing can.

Four ideas do the work.

Most layers are simply found. The drawing is flat colour, so the tail,
the wings, the bag, the strap, the eyes, the beak and the feet are each
a run of one colour in one place, and the piece of that colour sitting
in the right part of the picture is the layer, whole.

Five seams are not found but drawn, because the drawing has no line
there to find: head against crest, head against body, body against leg
and wing against tail are all one unbroken colour, and the two halves
of the beak meet along the open mouth. Each is written here as a curve.

Every layer then grows back under its neighbours, and only ever under
the ones drawn IN FRONT of it. That rule is the whole of it: ground
that is covered stays covered, so nothing a layer gains can be seen
until it moves and uncovers it. Let a layer grow under something drawn
behind it instead and it simply paints that thing out of the picture,
which is how the body once erased the far wing and the head painted
over the top of the belly.

The hidden ground is coloured by the nearest visible pixel of the same
layer, so the belly's cream carries on under the wing as cream and the
line between cream and orange keeps going the way it was going.

Checking is not by eye. draw_map writes two sheets of the layers in
false colour, and /?hudhud in the app stands the puppet next to hero
and subtracts one from the other.

Run:  .venv/bin/python scripts/hudhud/cut.py
"""

from __future__ import annotations

import re
import sys
from collections import deque
from pathlib import Path

import numpy as np
import vtracer
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
HERO = ROOT / "assets" / "hudhud" / "raw" / "hero.jpeg"
OUT = ROOT / "assets" / "hudhud" / "parts"
MODULE = ROOT / "apps" / "learner" / "src" / "ui" / "hudhud" / "parts.ts"

# Hero's own colours, measured off hero and not off anything else.
PALETTE: dict[str, tuple[int, int, int]] = {
    "orange": (0xF2, 0x7E, 0x36),
    "orange_shade": (0xD6, 0x62, 0x2A),
    "cream": (0xFE, 0xF6, 0xEC),
    "cream_shade": (0xE8, 0xD0, 0xB2),
    "black": (0x22, 0x22, 0x22),
    "black_soft": (0x34, 0x34, 0x32),
    "slate": (0x36, 0x46, 0x58),
    "slate_dark": (0x1A, 0x28, 0x38),
    "slate_light": (0x5E, 0x74, 0x88),
    "green": (0x20, 0x60, 0x48),
    "green_dark": (0x12, 0x3E, 0x2E),
    "gold": (0xDA, 0xB4, 0x64),
    "white": (0xFE, 0xFE, 0xFE),
    "pink": (0xEC, 0x6A, 0x6A),
}
NAMES = list(PALETTE)
SWATCH = np.array(list(PALETTE.values()), np.int32)

# Anything paler than this on every channel can be paper, if the flood
# reaches it from outside. His cream is #FEF6EC, so it clears this by two
# on the blue channel and no more: the margin is thin because he is drawn
# on white in near-white, and the flood is what actually saves him.
PAPER = 238

ORANGES = ("orange", "orange_shade")
FEATHER = ("black", "black_soft", "cream", "cream_shade")

# --- the three seams the drawing does not have ---------------------------
#
# Each is a curve across him, written as the points it passes through, in
# hero's own pixels, and what falls below it belongs to the lower layer.
# They exist because the drawing does not have them: head into crest, head
# into body and body into leg are one unbroken orange, and the tail leaves
# the wing without a line between them.


CREST_BASE = [
    (400, 800), (520, 848), (620, 802), (700, 742), (800, 702),
    (900, 645), (1020, 596), (1150, 564), (1270, 548), (1380, 640),
]
NECK = [(600, 1000), (780, 1075), (1000, 1105), (1200, 1092), (1400, 1010)]
HIPS = [(540, 1790), (760, 1672), (900, 1692), (1050, 1702), (1250, 1662), (1430, 1600)]
TAIL_TOP = [(380, 1556), (470, 1500), (560, 1496), (650, 1532), (760, 1626), (920, 1740)]

# And one more, along the open mouth, so the two halves of the beak can
# meet. Past the corner of his mouth it dives below him, because from
# there to the tip the beak is all upper.
BEAK_SPLIT = [(1100, 945), (1200, 955), (1300, 998), (1380, 1030), (1440, 1072), (1540, 1260)]

# His feet very nearly touch, and where they do the two legs come away as
# one piece. This is the line between them.
LEGS_APART = 1015

# Where each layer lives, as a box in hero's pixels: left, top, right,
# bottom. A piece of the drawing belongs to a layer when its middle falls
# inside the layer's box, which is steadier than naming a pixel to start
# from - a seed that drifts one bar of a wing over finds the wrong thing,
# a box that is roughly right cannot.
WHERE: dict[str, tuple[int, int, int, int]] = {
    "wing-near": (430, 1140, 940, 1620),
    "wing-far": (1280, 1140, 1460, 1580),
    "bag": (700, 1420, 1030, 1690),
    "strap": (960, 1090, 1370, 1540),
    "beak": (1080, 840, 1660, 1090),
    "eye-near": (900, 730, 1130, 950),
    "eye-far": (1240, 730, 1390, 910),
    "brow-near": (930, 630, 1070, 725),
    "brow-far": (1255, 630, 1370, 725),
    "leg-near": (1020, 1650, 1300, 1880),
    "leg-far": (770, 1660, 1040, 1910),
}

TRACE_AT = 0.42
QUALITY = dict(
    clustering="color-cluster",
    hierarchical="stacked",
    mode="spline",
    filter_speckle=8,
    color_precision=8,
    layer_difference=0,
    corner_threshold=58,
    length_threshold=3.5,
    splice_threshold=45,
    path_precision=1,
)


def paper_mask(rgb: np.ndarray) -> np.ndarray:
    """The white of the page: pale, and reachable from an edge.

    Never "every white pixel". His crest, wings and tail are banded cream
    and white and the whites of his eyes are white, so anything keying out
    white by its value alone would eat holes in him. What a flood cannot
    reach from outside the drawing is his, whatever colour it is.
    """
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


def nearest(rgb: np.ndarray) -> np.ndarray:
    """Every pixel to the nearest colour he is actually painted in.

    hero is a jpeg, so one flat orange arrives as a cloud of near-oranges.
    In int32 throughout: a squared channel difference reaches 65025, which
    wraps in int16 and turns the search into nonsense.
    """
    flat = rgb.astype(np.int32).reshape(-1, 3)
    near = np.argmin(((flat[:, None, :] - SWATCH[None, :, :]) ** 2).sum(2), axis=1)
    return near.reshape(rgb.shape[:2])


def below(curve: list[tuple[int, int]], shape: tuple[int, int]) -> np.ndarray:
    """True under one of the drawn seams, for every pixel of the picture."""
    tall, wide = shape
    xs = np.array([point[0] for point in curve], float)
    ys = np.array([point[1] for point in curve], float)
    line = np.interp(np.arange(wide), xs, ys)
    return np.arange(tall)[:, None] > line[None, :]


def grown(mask: np.ndarray, by: int) -> np.ndarray:
    """The mask fattened: how a layer reaches under the one covering it."""
    if by <= 0:
        return mask
    return ndimage.binary_dilation(mask, ndimage.generate_binary_structure(2, 2), by)


def solid(mask: np.ndarray) -> np.ndarray:
    """Holes closed. A layer with a hole in it shows the page through him."""
    return ndimage.binary_fill_holes(mask)


def raised(mask: np.ndarray, by: int) -> np.ndarray:
    """The mask smeared upwards, and only a little sideways.

    This is for the thighs. A leg has to carry on up under the body or it
    parts from him the moment it steps, but a plain dilation would grow it
    sideways just as far and give him a haunch the width of his belly.
    """
    out = mask.copy()
    for step in range(1, by + 1):
        out[:-step] |= mask[step:]
    return grown(out, 18)


def pick(mask: np.ndarray, box: tuple[int, int, int, int], most: int = 1) -> np.ndarray:
    """The biggest pieces of `mask` whose middle falls inside `box`."""
    left, top, right, bottom = box
    lab, _ = ndimage.label(mask)
    found = []
    for n, where in enumerate(ndimage.find_objects(lab), 1):
        piece = lab[where] == n
        area = int(piece.sum())
        if area < 400:
            continue
        ys, xs = where
        mid = ((xs.start + xs.stop) / 2, (ys.start + ys.stop) / 2)
        if left <= mid[0] <= right and top <= mid[1] <= bottom:
            found.append((area, n))
    if not found:
        raise SystemExit(f"nothing of the drawing sits inside {box}")
    found.sort(reverse=True)
    return np.isin(lab, [n for _, n in found[:most]])


def inpaint(rgb: np.ndarray, core: np.ndarray, full: np.ndarray) -> np.ndarray:
    """Hidden ground painted in the layer's own colour.

    Every pixel of a layer that nobody can see takes the colour of the
    nearest pixel of it that they can. The belly's cream carries on under
    the wing as cream and the back's orange as orange, and the line between
    them keeps going the way it was going - which is roughly what the
    drawing would have done had the wing not been in the way.
    """
    out = rgb.copy()
    hidden = full & ~core
    if not hidden.any():
        return out
    _, (iy, ix) = ndimage.distance_transform_edt(~core, return_indices=True)
    out[hidden] = rgb[iy[hidden], ix[hidden]]
    return out


def apart(mask: np.ndarray) -> np.ndarray:
    """Pieces that only touch at a corner, parted - a pupil is not a beak."""
    return ndimage.binary_opening(mask, ndimage.generate_binary_structure(2, 1), 2)


def take_apart(rgb: np.ndarray) -> tuple[np.ndarray, dict[str, tuple[np.ndarray, np.ndarray]]]:
    him = ~paper_mask(rgb)
    pal = np.where(him, nearest(rgb), -1)
    shape = him.shape

    def of(*names: str) -> np.ndarray:
        return np.isin(pal, [NAMES.index(name) for name in names])

    past_crest = below(CREST_BASE, shape)
    past_neck = below(NECK, shape)
    past_hips = below(HIPS, shape)
    past_tail = below(TAIL_TOP, shape)

    # --- found: a run of one colour in one place -------------------------
    #
    # The wing and the tail are one run of black and cream, because in the
    # drawing the tail simply leaves from under the wing. TAIL_TOP is where
    # one becomes the other.
    plume = pick(of(*FEATHER), WHERE["wing-near"])
    wing_near = plume & ~past_tail
    tail = plume & past_tail

    wing_far = pick(of(*ORANGES, "black", "black_soft"), WHERE["wing-far"], most=2)
    bag = pick(of("green", "green_dark"), WHERE["bag"], most=3)
    strap = pick(of("gold"), WHERE["strap"])

    # An eye is a white ring. On the near eye the pupil is the hole in it,
    # but on the far one the pupil runs off the edge of the white, so there
    # is no hole to find - both are taken as the dark piece sitting in the
    # eye's own patch of the drawing instead. The catchlight is a speck of
    # white adrift inside the pupil rather than part of the ring, so it
    # comes away with the pupil, which is where it belongs: it is painted
    # on his eye and should travel when he looks about.
    darkish = of("black", "black_soft", "slate_dark")

    def eye(box: tuple[int, int, int, int]) -> tuple[np.ndarray, np.ndarray]:
        pupil = solid(pick(darkish, box))
        return solid(pick(of("white"), box) | pupil), pupil

    eye_near, pupil_near = eye(WHERE["eye-near"])
    eye_far, pupil_far = eye(WHERE["eye-far"])
    sclera_near = eye_near & ~pupil_near
    sclera_far = eye_far & ~pupil_far

    beak = solid(
        pick(
            of("slate", "slate_light", "slate_dark", "pink") & ~eye_near & ~eye_far,
            WHERE["beak"],
            most=4,
        )
    )
    past_lip = below(BEAK_SPLIT, shape)
    beak_upper = beak & ~past_lip
    beak_lower = beak & past_lip

    brows = of("black", "black_soft") & past_crest & ~plume
    brow_near = pick(brows, WHERE["brow-near"])
    brow_far = pick(brows, WHERE["brow-far"])

    found = (
        plume | wing_far | bag | strap | beak
        | eye_near | eye_far | brow_near | brow_far
    )

    standing = him & past_hips & ~found
    right_of = np.arange(shape[1])[None, :] >= LEGS_APART
    leg_near = pick(standing & right_of, WHERE["leg-near"])
    leg_far = pick(standing & ~right_of, WHERE["leg-far"])
    legs = leg_near | leg_far

    # --- drawn: what the seams divide ------------------------------------
    # Grown by a hair before being taken out: every edge in the drawing is
    # a pixel or two of blend, and those rims snap to whatever colour they
    # land nearest. Left in, the rim around the beak becomes head, the head
    # closes around the beak, and he ends up with a second orange beak
    # underneath the real one.
    rimmed = grown(found, 3)
    crest = him & ~past_crest & ~rimmed
    head = him & past_crest & ~past_neck & ~rimmed & ~legs
    body = him & past_neck & ~rimmed & ~legs & ~tail

    # A feather is one thing. CREST_BASE is a curve through flat orange,
    # and where it happens to cross the black-and-cream feathers at the
    # left of the fan it would cut two of them in half and hand the lower
    # halves to the head - which then has cream in it, and spreads cream
    # down his neck when it grows. So any feather the curve catches goes
    # whole to whichever side holds most of it.
    feathers, count = ndimage.label(of(*FEATHER) & ~rimmed & ~plume)
    for n in range(1, count + 1):
        feather = feathers == n
        if feather.sum() < 400:
            continue
        if (feather & ~past_crest).sum() > (feather & past_crest).sum():
            crest |= feather
            head &= ~feather
        else:
            crest &= ~feather
            head |= feather & ~past_neck

    # --- grown back under whatever covers it ------------------------------
    #
    # A layer that stopped where its neighbour begins would open a gap the
    # moment it moved, so each one carries on underneath. The rule is that
    # it may only spread under layers drawn IN FRONT of it: ground that is
    # covered stays covered. Let the body spread under the far wing, which
    # is drawn behind it, and the body's new orange simply paints the far
    # wing out of the picture.
    #
    # The head and the body break that rule on purpose, in both directions.
    # They are the same orange, so neither can show over the other, and the
    # neck needs ground on both sides of the seam to stay shut when he nods.
    def whole(core: np.ndarray, room: np.ndarray, by: int) -> np.ndarray:
        return solid(core | (grown(core, by) & him & room))

    front = wing_near | strap | bag | head | crest
    parts = {
        "tail": (tail, whole(tail, body | wing_near, 70)),
        "wing-far": (wing_far, whole(wing_far, body, 60)),
        "leg-far": (leg_far, solid(leg_far | (raised(leg_far, 170) & him & body))),
        "leg-near": (leg_near, solid(leg_near | (raised(leg_near, 170) & him & body))),
        "body": (body, whole(body, front, 150)),
        "wing-near": (wing_near, whole(wing_near, strap | bag, 60)),
        "strap": (strap, whole(strap, bag, 40)),
        "bag": (bag, solid(bag)),
        # Only under the crest, and not a pixel into the body. The head is
        # in front of the body, so a skirt below the neck would not be
        # hidden ground at all - it would be head painted over belly. And
        # there is nothing to hide: the body has already grown up behind
        # the head, so a nod uncovers body, which is what is under a chin.
        "head": (head, whole(head, crest, 150) & ~beak),
        # Nothing covers the crest. It is the frontmost thing on him, and a
        # layer with nothing over it has nowhere to hide anything.
        "crest": (crest, solid(crest)),
        "brow-far": (brow_far, solid(brow_far)),
        "brow-near": (brow_near, solid(brow_near)),
        "eye-far": (sclera_far, eye_far),
        "eye-near": (sclera_near, eye_near),
        "pupil-far": (pupil_far, pupil_far),
        "pupil-near": (pupil_near, pupil_near),
        # Only the lower half grows, and only upwards under the other one.
        # Growing the upper half down instead would push it over the open
        # mouth and fill it in with beak.
        "beak-upper": (beak_upper, solid(beak_upper)),
        "beak-lower": (beak_lower, solid(beak_lower | (grown(beak_lower, 30) & beak_upper))),
    }
    # A speck enclosed by a layer, and belonging to no other layer, is
    # part of it: the gold stud on the bag is a hole in the green, and
    # filling the green over it loses the stud. So each layer takes back
    # anything it completely surrounds that nobody else has claimed, and
    # keeps hero's colours there instead of being painted over.
    claimed = np.zeros(shape, bool)
    for core, _ in parts.values():
        claimed |= core
    parts = {
        name: ((core | (solid(core) & ~claimed)) & full, full)
        for name, (core, full) in parts.items()
    }

    return him, parts


MAP_INK = [
    (0xE6, 0x19, 0x4B), (0x3C, 0xB4, 0x4B), (0xD9, 0xB8, 0x00), (0x43, 0x63, 0xD8),
    (0xF5, 0x82, 0x31), (0x91, 0x1E, 0xB4), (0x00, 0xA0, 0xC4), (0xF0, 0x32, 0xE6),
    (0x7A, 0x9E, 0x00), (0xE0, 0x7A, 0xA8), (0x46, 0x99, 0x90), (0x8A, 0x6A, 0xC8),
    (0x9A, 0x63, 0x24), (0x80, 0x00, 0x00), (0x2E, 0x8B, 0x57), (0x80, 0x80, 0x00),
    (0x00, 0x00, 0x75), (0x55, 0x55, 0x55),
]


def draw_map(rgb: np.ndarray, parts: dict[str, tuple[np.ndarray, np.ndarray]]) -> None:
    """Every layer in its own colour, to be looked at rather than shipped.

    Two sheets: what is visible of each layer, and the whole of it with the
    ground it has been grown back under its neighbours. The second is where
    a seam in the wrong place shows up.
    """
    for which, called in ((0, "seen"), (1, "whole")):
        sheet = (rgb * 0.2 + 196).astype(np.uint8)
        for n, masks in enumerate(parts.values()):
            ink = np.array(MAP_INK[n % len(MAP_INK)], float)
            mask = masks[which]
            sheet[mask] = (sheet[mask] * 0.3 + ink * 0.7).astype(np.uint8)
        page = Image.fromarray(sheet).resize((860, 860), Image.LANCZOS)
        draw = ImageDraw.Draw(page)
        for n, name in enumerate(parts):
            draw.rectangle([6, 8 + n * 16, 22, 22 + n * 16], fill=MAP_INK[n % len(MAP_INK)])
            draw.text((27, 10 + n * 16), name, fill=(10, 10, 10))
        page.save(OUT / f"_map-{called}.png")
    print(f"  maps in {OUT.relative_to(ROOT)}/_map-seen.png and _map-whole.png")


def write_layers(rgb: np.ndarray, parts: dict[str, tuple[np.ndarray, np.ndarray]]) -> None:
    boxes: dict[str, tuple[int, int, int, int]] = {}
    for name, (core, full) in parts.items():
        if not full.any():
            raise SystemExit(f"{name} came out empty")
        painted = inpaint(rgb, core, full)
        ys, xs = np.nonzero(full)
        top, bottom = int(ys.min()), int(ys.max()) + 1
        left, right = int(xs.min()), int(xs.max()) + 1
        boxes[name] = (left, top, right, bottom)

        cut = np.zeros((bottom - top, right - left, 4), np.uint8)
        cut[:, :, :3] = painted[top:bottom, left:right]
        cut[:, :, 3] = np.where(full[top:bottom, left:right], 255, 0)
        piece = Image.fromarray(cut, "RGBA").resize(
            (
                max(1, round((right - left) * TRACE_AT)),
                max(1, round((bottom - top) * TRACE_AT)),
            ),
            Image.LANCZOS,
        )
        # Snapped to his palette after the resize and never before it:
        # resizing first blends two flat colours along every border between
        # them, and the tracer then draws each of those seams as a band of
        # its own - which is the difference between 90K of paths and 340K.
        small = np.asarray(piece).copy()
        there = small[:, :, 3] > 128
        small[:, :, :3] = np.where(
            there[:, :, None], SWATCH[nearest(small[:, :, :3])].astype(np.uint8), 0
        )
        small[:, :, 3] = np.where(there, 255, 0)

        png = OUT / f"{name}.png"
        Image.fromarray(small, "RGBA").save(png)
        svg = OUT / f"{name}.svg"
        vtracer.convert_file(str(png), str(svg), config=vtracer.Config(**QUALITY))
        print(
            f"  {name:12} x {left:5d}-{right:5d}  y {top:5d}-{bottom:5d}"
            f"  {svg.stat().st_size // 1024:3d}K"
        )
    write_module(boxes)


MODULE_HEAD = '''/**
 * Hudhud, in layers.
 *
 * Generated by scripts/hudhud/cut.py from assets/hudhud/raw/hero.jpeg.
 * Do not edit by hand - run the script again instead.
 *
 * Every layer carries `at`: the box it was cut from, in hero's own pixels.
 * That is what lets the rig put him back exactly as he was drawn, with no
 * hand-chosen position in it anywhere - standing still, the puppet and the
 * drawing are the same picture.
 */

export interface Shape {
  readonly d: string;
  readonly fill: string;
}

export interface Part {
  readonly w: number;
  readonly h: number;
  /** Left, top, right, bottom in hero's pixels: where this was cut from. */
  readonly at: readonly [number, number, number, number];
  readonly shapes: readonly Shape[];
}

/** hero is square, and `at` is measured in its pixels. */
export const HERO = 2048;

export const PARTS = {'''

MODULE_TAIL = """} as const satisfies Record<string, Part>;

export type PartName = keyof typeof PARTS;
"""

SHAPE_RE = re.compile(r'<path d="([^"]+)" fill="(#[0-9A-Fa-f]{6})"', re.S)
BOX_RE = re.compile(r'width="(\d+)" height="(\d+)"')


def write_module(boxes: dict[str, tuple[int, int, int, int]]) -> None:
    MODULE.parent.mkdir(parents=True, exist_ok=True)
    blocks = []
    for name, (left, top, right, bottom) in boxes.items():
        text = (OUT / f"{name}.svg").read_text(encoding="utf8")
        box = BOX_RE.search(text)
        shapes = SHAPE_RE.findall(text)
        if not box or not shapes:
            raise SystemExit(f"{name}.svg traced to nothing")
        drawn = "\n".join(
            f"      {{ d: '{d}', fill: '{fill.upper()}' }}," for d, fill in shapes
        )
        key = name if name.isidentifier() else f"'{name}'"
        blocks.append(
            f"  {key}: {{\n    w: {box.group(1)},\n    h: {box.group(2)},\n"
            f"    at: [{left}, {top}, {right}, {bottom}],\n"
            f"    shapes: [\n{drawn}\n    ],\n  }},"
        )
    MODULE.write_text(f"{MODULE_HEAD}\n" + "\n".join(blocks) + f"\n{MODULE_TAIL}", encoding="utf8")
    print(f"\n{len(boxes)} layers -> {MODULE.relative_to(ROOT)}")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with Image.open(HERO) as drawing:
        rgb = np.asarray(drawing.convert("RGB"))
    _, parts = take_apart(rgb)
    draw_map(rgb, parts)
    write_layers(rgb, parts)


if __name__ == "__main__":
    sys.exit(main())
