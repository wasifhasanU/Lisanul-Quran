import { useState } from 'react';
import { regionArtSource, regionArtSrcSet } from './regionArt.ts';
import { NO_SCRIM, REGION_SCRIM } from './regionScrim.ts';

/**
 * A place, painted, behind its stretch of the path.
 *
 * Three things are going on here, and they pull against each other.
 *
 * It has to bleed to the edges of the screen, while the path it sits behind
 * is in a column no wider than a phone. So it is pinned to the middle of the
 * viewport and made a viewport wide, rather than to the column it is written
 * inside.
 *
 * It has to meet its neighbours without a seam. A painting that simply ended
 * where its region ended would draw a line across the path at every border.
 * So each one reaches past its own stretch, top and bottom, and is masked to
 * nothing at both ends — two neighbours therefore overlap and fade through
 * one another, and the walk from one place to the next has no edge in it.
 *
 * And the path has to stay readable on top. How much night that takes is not
 * the same for every painting — a cave at night needs none and a desert at
 * noon needs a great deal — so it is measured from each painting rather than
 * guessed at, and written down in regionScrim.ts by the build. What arrives
 * here is two numbers: a gentle wash over the whole picture, and a pool of
 * the same colour down the middle where the trail actually runs. The pool is
 * what does the heavy work, so the sides of a painting keep their colour and
 * only the part a star has to be read against is calmed.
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

export function RegionArt({ regionKey, eager = false }: Props) {
  // Each place on the path renders its own, under its own key, so a given
  // one of these is only ever the place it was built for. Nothing to reset.
  const [missing, setMissing] = useState(false);
  const [shown, setShown] = useState(false);

  if (missing) return null;

  const scrim = REGION_SCRIM[regionKey] ?? NO_SCRIM;

  // The fade is on the whole composite — painting and scrims together. Put
  // it on the painting alone and the scrims keep their rectangle, which
  // draws exactly the hard line across the path this is here to avoid.
  const fade = 'linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-24 -bottom-24 left-1/2 w-screen -translate-x-1/2 overflow-hidden"
      style={{ maskImage: fade, WebkitMaskImage: fade }}
      data-testid={`region-art-${regionKey}`}
    >
      <img
        src={regionArtSource(regionKey)}
        srcSet={regionArtSrcSet(regionKey)}
        sizes="100vw"
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => setShown(true)}
        onError={() => setMissing(true)}
        className="h-full w-full select-none object-cover transition-opacity duration-700"
        style={{ opacity: shown ? 1 : 0 }}
      />

      {/* The wash: the whole painting, brought into the night. */}
      {scrim.wash > 0 && (
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{ backgroundColor: `rgba(8,28,21,${scrim.wash})`, opacity: shown ? 1 : 0 }}
        />
      )}

      {/* The pool: the rest of the darkening, down the middle, under the
          trail and its stars. Gone well before the edges. */}
      {scrim.pool > 0 && (
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            background:
              `radial-gradient(62% 50% at 50% 50%, rgba(8,28,21,${scrim.pool}) 0%, ` +
              `rgba(8,28,21,${(scrim.pool * 0.6).toFixed(3)}) 48%, rgba(8,28,21,0) 80%)`,
            opacity: shown ? 1 : 0,
          }}
        />
      )}
    </div>
  );
}
