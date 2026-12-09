"""
Taking Hudhud off his white page.

The one thing this must not do is key out white. His crest is banded white,
his belly is near-white, the streak flag is a white pennant, and his eyes have
white in them. Keying on colour would eat all of it.

So the background is found by where it is rather than by what colour it is:
the near-white region that reaches the edge of the sheet is background, and
every other near-white pixel — enclosed by his outline — is Hudhud. Flood fill
from the edges, in other words, done as a connected-component pass.

The edge itself is treated with some care. Art drawn on white has a ramp of
part-covered pixels along every outline; left opaque they read as a white
halo once the drawing is on the app's paper or on the emerald night. So the
pixels in the thin band against the background get an alpha from how far they
are from white, and the colour under the transparent part is bled outward from
the nearest real pixel, so nothing white is left to smear when the image is
scaled down.
"""

from __future__ import annotations

import numpy as np
from PIL import Image
from scipy import ndimage

#: A pixel this close to white, on every channel, can be background. The sheets
#: are JPEG, so the background is not quite 255 and ringing darkens it further
#: near an outline; 238 clears that without reaching into his pale belly.
WHITE = 238

#: How wide the softened band along an outline is, in pixels of the source.
EDGE_BAND = 2


def background_mask(rgb: np.ndarray) -> np.ndarray:
    """The near-white region that reaches the edge of the sheet."""
    near_white = rgb.min(axis=2) >= WHITE
    labels, count = ndimage.label(near_white)
    if count == 0:
        return np.zeros(near_white.shape, dtype=bool)

    # Whatever the border sits on is the page.
    border = np.concatenate(
        [labels[0], labels[-1], labels[:, 0], labels[:, -1]]
    )
    page = {int(value) for value in np.unique(border) if value}
    if not page:
        return np.zeros(near_white.shape, dtype=bool)
    return np.isin(labels, list(page))


def pieces(foreground: np.ndarray, min_area: int) -> tuple[np.ndarray, list[int]]:
    """Separate drawn things, largest first, with specks dropped."""
    labels, count = ndimage.label(foreground)
    areas = ndimage.sum_labels(foreground, labels, index=range(1, count + 1))
    keep = [index + 1 for index, area in enumerate(areas) if area >= min_area]
    keep.sort(key=lambda index: -areas[index - 1])
    return labels, keep


def feathered(
    rgb: np.ndarray, solid: np.ndarray, page: np.ndarray
) -> tuple[np.ndarray, np.ndarray]:
    """
    Alpha and colour for one drawn thing, including the ramp along its outline.

    Art drawn on white has a band of part-covered pixels down every edge: the
    outline shading into the page. Those pixels sit on the page side of the
    line, so taking the page away whole would cut them off and leave a hard,
    stepped edge.

    Instead they are read for what they are. The page is white and known, so a
    pixel of it holds `C = a*his colour + (1 - a)*white`: how far from white it
    is gives `a`, and the rest gives his colour back. Both are recovered here,
    which is why his edges stay soft and nothing of the page is left to go pale
    when the drawing is scaled down.
    """
    alpha = np.where(solid, 1.0, 0.0)

    band = ndimage.binary_dilation(solid, iterations=EDGE_BAND) & page
    lightest = rgb.min(axis=2).astype(np.float32)
    coverage = np.clip((255.0 - lightest) / float(255 - WHITE), 0.0, 1.0)
    alpha[band] = coverage[band]

    colour = rgb.astype(np.float32)
    # Under about a fifth covered there is too little of him in a pixel to read
    # a colour out of it, so those take a neighbour's instead, below.
    readable = band & (alpha >= 0.2)
    if readable.any():
        a = alpha[readable][:, None]
        taken = colour[readable]
        colour[readable] = np.clip((taken - (1.0 - a) * 255.0) / a, 0.0, 255.0)

    return (alpha * 255.0).astype(np.uint8), colour


def bleed(rgb: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    """
    Push his colours out under the transparent pixels.

    A pixel that is see-through still has a colour, and when the drawing is
    scaled down that colour is averaged into its neighbours. Left as page
    white, every edge grows a pale fringe — so each empty pixel takes the
    colour of the nearest one that is really his.
    """
    drawn = alpha > 0
    if drawn.all() or not drawn.any():
        return rgb
    _, nearest = ndimage.distance_transform_edt(~drawn, return_indices=True)
    return rgb[nearest[0], nearest[1]]


def cut(rgb: np.ndarray, solid: np.ndarray, page: np.ndarray) -> Image.Image:
    """One drawn thing, trimmed to itself, as RGBA."""
    alpha, colour = feathered(rgb, solid, page)
    colour = bleed(colour, np.where(alpha >= 51, alpha, 0))

    rows = np.flatnonzero(alpha.any(axis=1))
    cols = np.flatnonzero(alpha.any(axis=0))
    top, bottom = int(rows[0]), int(rows[-1]) + 1
    left, right = int(cols[0]), int(cols[-1]) + 1

    out = np.dstack([colour[top:bottom, left:right], alpha[top:bottom, left:right]])
    return Image.fromarray(out.astype(np.uint8), 'RGBA')
