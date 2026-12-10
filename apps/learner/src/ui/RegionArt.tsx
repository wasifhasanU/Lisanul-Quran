import { useState } from 'react';
import { DRAWN_AT, regionArtSource, regionArtSrcSet } from './regionArt.ts';

/**
 * A place, painted, behind its stretch of the path.
 *
 * Three things are going on here, and they pull against each other.
 *
 * It fills the column the path runs in, and no more. The column is a phone's
 * width and stays a phone's width on a laptop, so the painting does too: a
 * 9:16 painting stretched across a desktop is a letterbox of mud, and the
 * plain emerald either side of the column is a better answer than that. The
 * negative inset is the column's own padding given back, so the painting
 * reaches the column's edges — on a phone, the screen's.
 *
 * It has to meet its neighbours without a seam. A painting that simply ended
 * where its region ended would draw a line across the path at every border.
 * So each one reaches past its own stretch, top and bottom, and is masked to
 * nothing at both ends — two neighbours therefore overlap and fade through
 * one another, and the walk from one place to the next has no edge in it.
 *
 * And the paintings are shown as they were painted. There is no tint over
 * them: the path is made to carry its own contrast instead — a cream line,
 * a gold rim, a shadow under each star — so that a noon desert can be a noon
 * desert. The one thing left over the painting is a narrow band of shade
 * down the middle, well short of either edge, which settles the ground under
 * the trail without touching the colour of the place.
 *
 * A place with no painting yet renders nothing at all, and the path looks as
 * it did before: no box, no spinner, no apology.
 */

interface Props {
  /** The region's key, which is the painting's name. */
  regionKey: string;
  /**
   * Fetch it now rather than when it scrolls near. For the place the learner
   * is in and the one after; everything further down waits.
   */
  eager?: boolean;
}

/** Down the middle, under the trail. Gone before it reaches either edge. */
const BAND =
  'linear-gradient(to right, rgba(11,36,27,0) 0%, rgba(11,36,27,0.1) 16%, ' +
  'rgba(11,36,27,0.26) 38%, rgba(11,36,27,0.26) 62%, rgba(11,36,27,0.1) 84%, ' +
  'rgba(11,36,27,0) 100%)';

export function RegionArt({ regionKey, eager = false }: Props) {
  // Each place on the path renders its own, under its own key, so a given
  // one of these is only ever the place it was built for. Nothing to reset.
  const [missing, setMissing] = useState(false);
  const [shown, setShown] = useState(false);

  if (missing) return null;

  // The fade is on the whole composite — painting and band together. Put it
  // on the painting alone and the band keeps its rectangle, which draws
  // exactly the hard line across the path this is here to avoid.
  const fade = 'linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-24 -left-4 -right-4 -top-24 overflow-hidden"
      style={{ maskImage: fade, WebkitMaskImage: fade }}
      data-testid={`region-art-${regionKey}`}
    >
      <img
        src={regionArtSource(regionKey)}
        srcSet={regionArtSrcSet(regionKey)}
        sizes={DRAWN_AT}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => setShown(true)}
        onError={() => setMissing(true)}
        className="h-full w-full select-none object-cover transition-opacity duration-700"
        style={{ opacity: shown ? 1 : 0 }}
      />

      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{ background: BAND, opacity: shown ? 1 : 0 }}
      />
    </div>
  );
}
