"""The region paintings, prepared for the app.

Fourteen places, painted, one per region of Journey 1. They go behind that
region's stretch of path, so scrolling the path walks through the places.

What this does is small on purpose: resize and encode. The paintings arrive
at 1530x2720, which is 9:16 exactly, and 9:16 is the framing they were made
in — so nothing here crops, pads or re-frames, and what the app shows is the
whole painting. Every output is the same picture at a different size.

The raws in assets/regions/raw are never written to. Read, and nothing else.

Run:  .venv/bin/python scripts/regions/build.py
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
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

# --- how much night each painting needs over it ---------------------------
#
# The trail, its stars and Hudhud are drawn on top of these and have to stay
# readable. One setting for all fourteen cannot do that: the darkest painting
# (Cave Thawr, a cave at night) averages 0.28 brightness down the middle and
# the lightest (Badr, open desert) 0.68. A veil heavy enough to calm Badr
# would turn Thawr to mud.
#
# So each painting is measured and gets its own. The band measured is the
# middle 60% of the width, because that is where the trail runs; the edges
# are left alone and keep their colour.
#
# Two layers come out of it: a gentle wash over the whole painting, so it
# belongs to the app night rather than glowing out of it, and a pool of the
# same colour behind the trail, which takes the rest. The arithmetic is alpha
# compositing solved backwards - given where a painting starts and where it
# has to end up, what alpha gets it there.

# The app night these are composited against: --night-bg.
NIGHT = (8, 28, 21)
# Where the middle of a painting should land. Dark enough for a gold star and
# a small bird to read against, light enough that it is plainly a painting.
TARGET = 0.30
# However bright the painting, the wash stops here: past it the colour starts
# to go, and these are meant to be seen.
MOST_WASH = 0.30


def luminance(rgb):
    r, g, b = (channel / 255.0 for channel in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


NIGHT_LUMA = luminance(NIGHT)


def scrim(art):
    """How much wash, and how much pool, this painting needs."""
    pixels = np.asarray(art.convert("RGB"), dtype=np.float32) / 255.0
    luma = 0.2126 * pixels[..., 0] + 0.7152 * pixels[..., 1] + 0.0722 * pixels[..., 2]
    wide = luma.shape[1]
    middle = float(luma[:, int(wide * 0.20) : int(wide * 0.80)].mean())

    # Already dark enough: left entirely alone.
    if middle <= TARGET:
        return 0.0, 0.0, middle

    total = min((middle - TARGET) / (middle - NIGHT_LUMA), 0.80)
    wash = min(MOST_WASH, total)
    # What the wash did not do, the pool does: (1-total) = (1-wash)(1-pool).
    pool = 1.0 - (1.0 - total) / (1.0 - wash)
    return round(wash, 3), round(max(pool, 0.0), 3), middle


def prepare(file: Path, key: str):
    """Writes one painting at every width. Returns what it wrote, and its scrim."""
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
        return written, scrim(art)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    missing = [name for name in PLACES if not (RAW / f"{name}.jpeg").exists()]
    if missing:
        raise SystemExit(f"no painting for: {', '.join(sorted(missing))}")

    total = 0
    scrims = {}
    for name, key in PLACES.items():
        written, (wash, pool, lit) = prepare(RAW / f"{name}.jpeg", key)
        scrims[key] = (wash, pool)
        sizes = "  ".join(f"{w}px {size / 1024:.0f}K" for w, size in written)
        total += sum(size for _, size in written)
        print(f"  {key:22} {sizes}   lit {lit:.2f} -> wash {wash:.2f} pool {pool:.2f}")

    write_scrims(scrims)
    print(f"\n{len(PLACES)} places, {total / 1024 / 1024:.1f} MB in {OUT.relative_to(ROOT)}")
    print(f"Wrote {SCRIMS.relative_to(ROOT)}")


SCRIMS = ROOT / "apps" / "learner" / "src" / "ui" / "regionScrim.ts"

HEAD = """/**\n * How much night each painting needs over it, measured from the painting.\n *\n * Generated by scripts/regions/build.py. Do not edit by hand - run the\n * script again instead. The reasoning, and the arithmetic, are there.\n *\n * `wash` is a gentle layer over the whole painting, so it belongs to the\n * app's night instead of glowing out of it. `pool` is the extra darkness\n * behind the trail itself, where the stars and Hudhud have to read. A\n * painting dark enough already gets neither.\n */\n\nexport interface Scrim {\n  wash: number;\n  pool: number;\n}\n\nexport const REGION_SCRIM: Record<string, Scrim> = {"""

TAIL = """};\n\n/** A place with no painting measured yet is left as it is. */\nexport const NO_SCRIM: Scrim = { wash: 0, pool: 0 };\n"""


def write_scrims(scrims) -> None:
    rows = "\n".join(
        f"  '{key}': {{ wash: {wash}, pool: {pool} }}," for key, (wash, pool) in scrims.items()
    )
    SCRIMS.write_text(f"{HEAD}\n{rows}\n{TAIL}", encoding="utf8")


if __name__ == "__main__":
    sys.exit(main())
