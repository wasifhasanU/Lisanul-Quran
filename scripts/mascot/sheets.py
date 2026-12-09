"""
Where each pose sits on the artist's sheets.

The raw files in `assets/hudhud/raw` are never written to. Everything the app
ships is built from them by `build.py`, so the cut can be redone from the
originals at any time.

Poses read left to right, top row then bottom row, exactly as the sheets are
drawn. The character sheet (front, three-quarter, side, three-quarter-back,
back) is reference for a human and is not cut: nothing in the app shows it.
"""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Sheet:
    file: str
    columns: int
    rows: int
    poses: tuple[str, ...]
    #: Poses to strip loose confetti and sparkles from, so the app can animate
    #: its own. Only parts that do not touch the bird are ever removed.
    strip_loose: frozenset[str] = field(default_factory=frozenset)


SHEETS: tuple[Sheet, ...] = (
    Sheet(
        file='Sheet 1 .jpeg',
        columns=3,
        rows=2,
        poses=('wave', 'walk-1', 'walk-2', 'fly-up', 'fly-down', 'land'),
    ),
    Sheet(
        file='sheet 2.jpeg',
        columns=3,
        rows=2,
        poses=('celebrate', 'excited', 'encourage', 'think', 'read', 'welcome'),
        strip_loose=frozenset({'celebrate', 'excited'}),
    ),
    Sheet(
        file='shet 3 n.jpeg',
        columns=3,
        rows=2,
        poses=('letter', 'feather', 'gift', 'point-down', 'rest', 'streak-flag'),
    ),
)

LOGO = 'logo.jpeg'

#: Poses drawn off the ground. Everything else stands (or sits) on the shared
#: baseline, so swapping one for another never makes him jump.
AIRBORNE = frozenset({'fly-up', 'fly-down'})

ALL_POSES: tuple[str, ...] = tuple(pose for sheet in SHEETS for pose in sheet.poses)
