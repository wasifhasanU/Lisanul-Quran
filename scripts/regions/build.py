"""The region paintings, prepared for the app.

Fourteen places, painted, one per region of Journey 1. They go behind that
region's stretch of path, so scrolling the path walks through the places.

What this does is small on purpose: resize and encode. The paintings arrive
at 1530x2720, which is 9:16 exactly, and 9:16 is the framing they were made
in — so nothing here crops, pads or re-frames, and what the app shows is the
whole painting. Every output is the same picture at a different size.

Nothing is darkened, either. The app shows these at the colour and
brightness they were painted at, and the path is what carries its own
contrast over them — a cream line, a gold rim, a shadow under each star.

The raws in assets/regions/raw are never written to. Read, and nothing else.

Run:  .venv/bin/python scripts/regions/build.py
"""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "assets" / "regions" / "raw"
OUT = ROOT / "apps" / "learner" / "public" / "regions"

# The painting's file, and the region key it belongs to. The two are spelled
# differently — the paintings are named for the place, the regions for the key
# the database uses — so the pairing is written down rather than guessed.
PLACES: dict[str, str] = {
    "cave-hira": "hira",
    "madinah": "madinah",
    "river-nile": "nile",
    "mount-judi": "judi",
    "cave-sleepers": "cave-of-the-sleepers",
    "aqsa": "aqsa",
    "arafah": "arafah",
    "well-egypt": "well-of-yusuf",
    "cave-thawr": "thawr",
    "red-sea": "red-sea",
    "mount-tur": "tur",
    "badr": "badr",
    "kaaba": "kaaba",
    "sheba": "sheba",
}

# Widths, in device pixels. A phone at 2x wants about 750 and at 3x about
# 1125; a tablet at 2x wants more than the painting has, so the largest is
# the painting's own width and nothing is ever enlarged.
WIDTHS = (720, 1080, 1530)

# High enough that the brushwork survives, low enough that a region is not a
# megabyte. Checked by eye at phone size against the original.
QUALITY = 80
RATIO = 9 / 16

def prepare(file: Path, key: str):
    """Writes one painting at every width. Returns the files it wrote."""
    with Image.open(file) as painting:
        art = painting.convert("RGB")

        wide, tall = art.size
        if abs(wide / tall - RATIO) > 0.002:
            raise SystemExit(
                f"{file.name} is {wide}x{tall} ({wide / tall:.4f}); the app frames "
                f"these at 9:16 ({RATIO:.4f}) and this script does not crop."
            )

        written = []
        for width in WIDTHS:
            if width > wide:
                continue
            height = round(width / RATIO)
            # Lanczos down, which keeps an edge an edge rather than smearing it.
            small = art.resize((width, height), Image.LANCZOS)
            out = OUT / f"{key}-{width}.webp"
            small.save(out, "WEBP", quality=QUALITY, method=6)
            written.append((width, out.stat().st_size))
        return written


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    missing = [name for name in PLACES if not (RAW / f"{name}.jpeg").exists()]
    if missing:
        raise SystemExit(f"no painting for: {', '.join(sorted(missing))}")

    total = 0
    for name, key in PLACES.items():
        written = prepare(RAW / f"{name}.jpeg", key)
        sizes = "  ".join(f"{w}px {size / 1024:.0f}K" for w, size in written)
        total += sum(size for _, size in written)
        print(f"  {key:22} {sizes}")

    print(f"\n{len(PLACES)} places, {total / 1024 / 1024:.1f} MB in {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    sys.exit(main())
