/**
 * The paintings behind the path.
 *
 * One per place, 9:16, the framing they were painted in. They are large — a
 * megabyte between the three sizes of one place, nine for all fourteen — so
 * none of this is bundled or precached wholesale. A place's painting is
 * fetched when the path reaches it, and only the place a learner is in and
 * the one after it are kept for being offline (CLAUDE.md rule 5): that is
 * what they can walk to before there is a network again.
 */

/** Device-pixel widths the paintings were exported at. */
const WIDTHS = [720, 1080, 1530] as const;

export function regionArtSource(key: string, width: (typeof WIDTHS)[number] = 1080): string {
  return `/regions/${key}-${width}.webp`;
}

/** Every size, for the browser to choose from by how wide the screen is. */
export function regionArtSrcSet(key: string): string {
  return WIDTHS.map((width) => `${regionArtSource(key, width)} ${width}w`).join(', ');
}

/**
 * How wide a painting is actually drawn, for picking a file out of the
 * srcset. The path runs in a column a phone's width wide and stays that
 * width on a laptop, so the painting does too — telling the browser the
 * viewport instead would have a desktop fetch a size three times larger
 * than anything on screen, and would warm the wrong file for offline.
 */
export const DRAWN_AT = '(min-width: 28rem) 28rem, 100vw';

const warmed = new Set<string>();

/**
 * Pulls a painting into the browser's cache, and with it the service worker's.
 *
 * Used for the place the learner is in and the next one, so that walking on
 * with no network still arrives somewhere painted rather than somewhere black.
 */
export function warmRegionArt(key: string): void {
  if (typeof window === 'undefined' || warmed.has(key)) return;
  warmed.add(key);
  const image = new Image();
  image.decoding = 'async';
  image.srcset = regionArtSrcSet(key);
  image.sizes = DRAWN_AT;
  image.src = regionArtSource(key);
}

/** Used by tests. */
export function forgetWarmed(): void {
  warmed.clear();
}

/**
 * The places worth keeping for offline: where the learner is, and where they
 * are going. Not the whole journey — that is nine megabytes of painting for a
 * path most of which is still locked.
 */
export function regionsToKeep<T extends { key: string; state: string }>(
  journey: readonly T[],
): string[] {
  const at = journey.findIndex((region) => region.state === 'current');
  if (at < 0) return journey.slice(0, 2).map((region) => region.key);
  return journey.slice(at, at + 2).map((region) => region.key);
}
