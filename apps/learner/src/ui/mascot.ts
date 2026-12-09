/**
 * Hudhud, the hoopoe — which drawing, at what size.
 *
 * The one character in the app: the bird of Sulayman, who carried word
 * between him and the queen of Sheba, which is as good a job description as a
 * vocabulary companion could want. There are no others, and no faces.
 *
 * Every pose is a square, drawn at the same scale, with the ones on the
 * ground standing on a shared baseline — so one can be swapped for another
 * mid-screen and he neither jumps nor changes size.
 */

export type MascotPose =
  // Sheet one: about, and on his way.
  | 'wave'
  | 'walk-1'
  | 'walk-2'
  | 'fly-up'
  | 'fly-down'
  | 'land'
  // Sheet two: how an answer went, and what he is doing with you.
  | 'celebrate'
  | 'excited'
  | 'encourage'
  | 'think'
  | 'read'
  | 'welcome'
  // Sheet three: what he is carrying.
  | 'letter'
  | 'feather'
  | 'gift'
  | 'point-down'
  | 'rest'
  | 'streak-flag';

/** The widths he is exported at, smallest first. */
const WIDTHS = [256, 512, 1024] as const;

/**
 * Two drawn pixels per rendered one is as much as a soft illustration repays;
 * past that a phone with a dense screen would spend bytes on nothing anyone
 * can see.
 */
const MOST_DENSITY = 2;

export function screenDensity(): number {
  if (typeof window === 'undefined') return 1;
  return Math.min(window.devicePixelRatio || 1, MOST_DENSITY);
}

/** The smallest drawing that still covers `size` css pixels. */
export function mascotSource(pose: MascotPose, size: number, density = 1): string {
  const wanted = size * density;
  const width = WIDTHS.find((candidate) => candidate >= wanted) ?? WIDTHS[WIDTHS.length - 1];
  return `/mascot/hudhud-${pose}-${width}.webp`;
}

/** What has already been asked for, so nothing is fetched twice. */
const asked = new Set<string>();

/**
 * Fetch a pose before it is needed.
 *
 * Called where the next pose is a near certainty — a lesson is about to be
 * answered right or wrong, a flight is about to land — so the drawing is
 * already there when the moment comes and nothing pops in late.
 */
export function preloadMascot(pose: MascotPose, size = 96): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  const source = mascotSource(pose, size, screenDensity());
  if (asked.has(source)) return;
  asked.add(source);
  const image = new Image();
  image.decoding = 'async';
  image.src = source;
}

/** For tests, which want each one to start from nothing. */
export function forgetPreloads(): void {
  asked.clear();
}
