/**
 * Hudhud's feather, drawn once.
 *
 * The paths live apart from the component because the same feather is drawn
 * twice: as an SVG on screen, and on a canvas when a gift is shared.
 * Both are in a 40×40 box.
 */

/** The body of the feather: filled softly, outlined in gold. */
export const FEATHER_BODY =
  'M30 6c3 6.5 1.5 15-4.5 20.5C21 30.5 16 32 12 32c-.5-4 .5-9.5 4-14C20 12.5 25 7.5 30 6Z';

/** The shaft running down it. */
export const FEATHER_SHAFT = 'M27 9C22 14 16 21 10 34';

/** The barbs, four of them, lighter than the rest. */
export const FEATHER_BARBS = [0, 1, 2, 3].map(
  (index) => `M${24 - index * 3.2} ${12 + index * 3.6}c2.4.4 4.6-.3 6.2-2`,
);
