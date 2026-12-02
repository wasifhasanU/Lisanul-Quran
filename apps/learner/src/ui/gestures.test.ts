import { describe, expect, it } from 'vitest';
import { isBackSwipe, SWIPE_DISTANCE, SWIPE_MINIMUM, SWIPE_VELOCITY } from './gestures.ts';

/**
 * A swipe cannot be simulated usefully in jsdom — there is no real pointer and
 * no real velocity — so the rule it feeds is checked directly instead. The
 * component wires the back button and the swipe to the same handler, so this
 * covers the gesture's decision and the component test covers the effect.
 */

describe('swiping back to the previous word', () => {
  it('goes back on a long drag to the right', () => {
    expect(isBackSwipe(SWIPE_DISTANCE, 0)).toBe(true);
    expect(isBackSwipe(SWIPE_DISTANCE + 50, 0)).toBe(true);
  });

  it('goes back on a short, fast flick', () => {
    expect(isBackSwipe(SWIPE_MINIMUM, SWIPE_VELOCITY)).toBe(true);
    expect(isBackSwipe(30, SWIPE_VELOCITY + 400)).toBe(true);
  });

  it('ignores a short, slow drag — the finger was probably resting', () => {
    expect(isBackSwipe(SWIPE_MINIMUM, SWIPE_VELOCITY - 1)).toBe(false);
    expect(isBackSwipe(SWIPE_DISTANCE - 1, 0)).toBe(false);
  });

  it('ignores a tap, however fast', () => {
    expect(isBackSwipe(0, 5_000)).toBe(false);
    expect(isBackSwipe(SWIPE_MINIMUM - 1, 5_000)).toBe(false);
  });

  it('never goes back on a leftward swipe', () => {
    // Left is forward in the lesson, and forward is not this gesture's job.
    expect(isBackSwipe(-200, -2_000)).toBe(false);
    expect(isBackSwipe(-SWIPE_DISTANCE, 0)).toBe(false);
  });
});
