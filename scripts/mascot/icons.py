"""
The app's icon: Hudhud's head on the emerald of the app's own night.

Two crops of the same drawing. The whole head, crest and all, for the sizes
with room for it — the launcher icon, the home-screen icon. And a closer one,
eyes and beak, for the favicon: at sixteen pixels the crest is most of the
icon and the bird is unrecognisable, so at that size the face is the subject
and the crest is only a hint above it.
"""

from __future__ import annotations

import pathlib

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
HEAD = ROOT / 'assets' / 'hudhud' / 'master' / 'hudhud-head.png'
PUBLIC = ROOT / 'apps' / 'learner' / 'public'

#: `--night-deep`, the green the app's own night is made of.
EMERALD = (15, 61, 46)

#: The whole head, trimmed below the chin so the square is not mostly chest.
FULL = (0.00, 0.00, 1.00, 0.82)
#: Eyes and beak, for anything too small to read a crest. Square, so nothing
#: is clipped off the sides when it fills the icon.
FACE = (0.13, 0.29, 1.00, 0.91)


def crop(box: tuple[float, float, float, float]) -> Image.Image:
    head = Image.open(HEAD).convert('RGBA')
    left, top, right, bottom = box
    return head.crop(
        (
            round(left * head.width),
            round(top * head.height),
            round(right * head.width),
            round(bottom * head.height),
        )
    )


def icon(drawing: Image.Image, size: int, fill: float, drop: float = 0.0) -> Image.Image:
    """
    One square icon: emerald, with the drawing as tall as `fill` of the square.

    `drop` pushes it down past the bottom edge, so the head rises out of the
    frame as a portrait does rather than floating in the middle of it.
    """
    canvas = Image.new('RGBA', (size, size), (*EMERALD, 255))
    height = round(size * fill)
    width = max(1, round(drawing.width * height / drawing.height))
    scaled = drawing.resize((width, height), Image.LANCZOS)
    left = (size - width) // 2
    top = size - height + round(size * drop)
    canvas.alpha_composite(scaled, (left, top))
    return canvas


def main() -> None:
    full, face = crop(FULL), crop(FACE)

    # Home screen and launcher: the head nearly fills the square.
    for size in (192, 512):
        icon(full, size, fill=0.92, drop=0.03).convert('RGB').save(
            PUBLIC / f'pwa-{size}x{size}.png', 'PNG', optimize=True
        )
    icon(full, 180, fill=0.92, drop=0.03).convert('RGB').save(
        PUBLIC / 'apple-touch-icon.png', 'PNG', optimize=True
    )

    # Maskable: Android may crop this to a circle, so everything that matters
    # stays inside the middle four fifths and the emerald does the rest.
    icon(full, 512, fill=0.68, drop=0.12).convert('RGB').save(
        PUBLIC / 'pwa-512x512-maskable.png', 'PNG', optimize=True
    )

    # Favicon: too small for a crest, so this is his face.
    for size in (16, 32):
        icon(face, size, fill=0.96, drop=0.00).convert('RGB').save(
            PUBLIC / f'favicon-{size}x{size}.png', 'PNG', optimize=True
        )

    print('  icons written to', PUBLIC)


if __name__ == '__main__':
    main()
