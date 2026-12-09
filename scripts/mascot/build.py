"""
Build Hudhud's poses from the artist's sheets.

    scripts/mascot/build.py            # everything
    scripts/mascot/build.py --probe    # cut only, and report, writing nothing final

Reads only `assets/hudhud/raw`, which is never modified. Writes the 1024px
transparent masters to `assets/hudhud/master`, and the WebP the app ships to
`apps/learner/public/mascot`.

Every pose lands on the same square canvas at the same scale, and every pose
that is on the ground has its feet on one baseline, so the app can swap one
for another without Hudhud jumping or changing size.
"""

from __future__ import annotations

import argparse
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from cutout import background_mask, cut, pieces  # noqa: E402
from sheets import AIRBORNE, LOGO, SHEETS  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / 'assets' / 'hudhud' / 'raw'
MASTERS = ROOT / 'assets' / 'hudhud' / 'master'
SHIPPED = ROOT / 'apps' / 'learner' / 'public' / 'mascot'

#: The master canvas. Every pose is this square.
CANVAS = 1024
#: Room around the biggest pose, so nothing ever touches the edge.
PADDING = 24
#: The sizes the app is given. 1024 is for a full-screen moment, 256 for a row.
SHIPPED_SIZES = (256, 512, 1024)
#: Below this share of the biggest drawn thing, a shape is loose: a sparkle, a
#: scrap of confetti, or a speck of JPEG noise.
LOOSE = 0.10


def drawn_things(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray, list[int]]:
    """The page, the labelled shapes on it, and which shapes are worth keeping."""
    page = background_mask(rgb)
    foreground = ~page
    speck = max(64, rgb.shape[0] * rgb.shape[1] // 200_000)
    labels, keep = pieces(foreground, speck)
    return page, labels, keep


def centre_of(labels: np.ndarray, index: int) -> tuple[float, float]:
    ys, xs = np.nonzero(labels == index)
    return float(ys.mean()), float(xs.mean())


def cut_sheet(sheet, probe: bool) -> dict[str, Image.Image]:
    rgb = np.asarray(Image.open(RAW / sheet.file).convert('RGB'))
    page, labels, keep = drawn_things(rgb)
    if not keep:
        raise SystemExit(f'{sheet.file}: nothing found on the page')

    areas = {index: int((labels == index).sum()) for index in keep}
    biggest = max(areas.values())
    main = [index for index in keep if areas[index] >= biggest * LOOSE]
    loose = [index for index in keep if index not in set(main)]

    expected = sheet.columns * sheet.rows
    if len(main) != expected:
        print(
            f'  ! {sheet.file}: found {len(main)} figures, expected {expected}',
            file=sys.stderr,
        )

    # Which pose each figure is, by the cell of the grid it stands in.
    height, width = rgb.shape[:2]
    placed: dict[str, list[int]] = {}
    for index in main:
        y, x = centre_of(labels, index)
        column = min(int(x / (width / sheet.columns)), sheet.columns - 1)
        row = min(int(y / (height / sheet.rows)), sheet.rows - 1)
        pose = sheet.poses[row * sheet.columns + column]
        placed.setdefault(pose, []).append(index)

    # A sparkle belongs to whichever figure it is nearest.
    centres = {pose: centre_of(labels, indices[0]) for pose, indices in placed.items()}
    for index in loose:
        y, x = centre_of(labels, index)
        pose = min(centres, key=lambda p: (centres[p][0] - y) ** 2 + (centres[p][1] - x) ** 2)
        if pose in sheet.strip_loose:
            continue
        placed[pose].append(index)

    if probe:
        for pose in sheet.poses:
            kept = len(placed.get(pose, []))
            print(f'    {pose:<12} {kept} shape(s)')

    out: dict[str, Image.Image] = {}
    for pose, indices in placed.items():
        solid = np.isin(labels, indices)
        out[pose] = cut(rgb, solid, page)
    return out


def cut_logo() -> Image.Image:
    rgb = np.asarray(Image.open(RAW / LOGO).convert('RGB'))
    page, labels, keep = drawn_things(rgb)
    solid = np.isin(labels, keep[:1])
    return cut(rgb, solid, page)


def place(cutouts: dict[str, Image.Image]) -> dict[str, Image.Image]:
    """
    Every pose on the same canvas: one scale for all of them, and one baseline
    under the ones that are on the ground.
    """
    room = CANVAS - 2 * PADDING
    widest = max(image.width for image in cutouts.values())
    tallest = max(image.height for image in cutouts.values())
    scale = room / max(widest, tallest)

    placed: dict[str, Image.Image] = {}
    for pose, image in cutouts.items():
        width = max(1, round(image.width * scale))
        height = max(1, round(image.height * scale))
        drawing = image.resize((width, height), Image.LANCZOS)

        canvas = Image.new('RGBA', (CANVAS, CANVAS), (0, 0, 0, 0))
        left = (CANVAS - width) // 2
        # Feet on the baseline; a bird in the air is centred instead.
        top = (CANVAS - height) // 2 if pose in AIRBORNE else CANVAS - PADDING - height
        canvas.alpha_composite(drawing, (left, top))
        placed[pose] = canvas
    return placed


def export(pose: str, image: Image.Image) -> None:
    MASTERS.mkdir(parents=True, exist_ok=True)
    SHIPPED.mkdir(parents=True, exist_ok=True)
    image.save(MASTERS / f'hudhud-{pose}.png', 'PNG', optimize=True)
    for size in SHIPPED_SIZES:
        small = image if size == CANVAS else image.resize((size, size), Image.LANCZOS)
        small.save(SHIPPED / f'hudhud-{pose}-{size}.webp', 'WEBP', quality=88, method=6)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--probe', action='store_true', help='cut and report, write nothing')
    args = parser.parse_args()

    cutouts: dict[str, Image.Image] = {}
    for sheet in SHEETS:
        print(f'  {sheet.file}')
        cutouts.update(cut_sheet(sheet, args.probe))

    print('  trimmed sizes:')
    for pose, image in sorted(cutouts.items(), key=lambda kv: -max(kv[1].size)):
        print(f'    {pose:<12} {image.width}x{image.height}')

    if args.probe:
        return

    for pose, image in place(cutouts).items():
        export(pose, image)
        print(f'    wrote hudhud-{pose}')

    logo = cut_logo()
    MASTERS.mkdir(parents=True, exist_ok=True)
    logo.save(MASTERS / 'hudhud-head.png', 'PNG', optimize=True)
    print(f'    wrote hudhud-head master {logo.width}x{logo.height}')


if __name__ == '__main__':
    main()
