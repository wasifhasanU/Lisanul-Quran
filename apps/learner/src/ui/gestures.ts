/**
 * When a drag counts as "go back".
 *
 * Kept apart from the component so the rule can be checked directly: a real
 * swipe cannot be simulated usefully in jsdom, but the decision it leads to
 * can.
 *
 * A swipe goes back if the finger travelled far enough, or if it was a short
 * but decisive flick. A leftward drag is never a back gesture, however fast.
 */

/** How far right a slow drag must travel, in pixels. */
export const SWIPE_DISTANCE = 72;
/** How fast a short drag must be flicked, in pixels per second. */
export const SWIPE_VELOCITY = 420;
/** A flick still has to move this far, so a stationary tap never counts. */
export const SWIPE_MINIMUM = 16;

export function isBackSwipe(offsetX: number, velocityX: number): boolean {
  if (offsetX <= 0) return false;
  if (offsetX >= SWIPE_DISTANCE) return true;
  return offsetX >= SWIPE_MINIMUM && velocityX >= SWIPE_VELOCITY;
}
