import { describe, expect, it } from 'vitest';
import { borderFor, optionState } from './states.ts';

/**
 * The lesson's feedback vocabulary.
 *
 * The rule being held in place is the one the whole app is built on: a lesson
 * is not a test, so being wrong is never punished on screen (spec 2.3).
 * Nothing here may reach for the colour this app keeps for a real mistake,
 * and a learner who got it wrong is always shown what the answer was.
 */

describe('what an answer looks like', () => {
  it('says nothing at all until something has been answered', () => {
    expect(optionState('a', 'a', null)).toBe('idle');
    expect(borderFor('idle')).toBe('border-line');
  });

  it('marks what was chosen, right or wrong', () => {
    expect(optionState('a', 'a', { value: 'a', correct: true })).toBe('chosen-right');
    expect(optionState('b', 'a', { value: 'b', correct: false })).toBe('chosen-wrong');
  });

  it('shows the right answer to somebody who missed it', () => {
    // The point of the exercise is the word, not the score.
    expect(optionState('a', 'a', { value: 'b', correct: false })).toBe('reveal');
  });

  it('leaves the untouched answers alone either way', () => {
    expect(optionState('c', 'a', { value: 'a', correct: true })).toBe('idle');
    expect(optionState('c', 'a', { value: 'b', correct: false })).toBe('idle');
  });

  it('gives the right answer and the revealed one the same look', () => {
    // A learner who was wrong sees the answer dressed exactly as it would
    // have been had they found it: nothing says "you missed this".
    expect(borderFor('reveal')).toBe(borderFor('chosen-right'));
    expect(borderFor('chosen-right')).toContain('bg-green-soft');
  });

  it('steps a wrong answer back rather than colouring it', () => {
    expect(borderFor('chosen-wrong')).toBe('border-line opacity-60');
  });

  it('never reaches for red, in any state there is', () => {
    const everyState = ['idle', 'picked', 'chosen-right', 'chosen-wrong', 'reveal'] as const;
    for (const state of everyState) {
      expect(borderFor(state)).not.toMatch(/red|wrong|flame/);
    }
  });

  it('uses gold for a word still waiting for its pair', () => {
    expect(borderFor('picked')).toContain('gold');
  });
});
