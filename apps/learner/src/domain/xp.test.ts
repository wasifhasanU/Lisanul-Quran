import { describe, expect, it } from 'vitest';
import {
  accuracy,
  goalMet,
  goalProgress,
  goalXp,
  lessonXp,
  XP_LESSON_COMPLETE,
  XP_PER_CORRECT,
  XP_PER_NEW_WORD,
} from './xp.ts';
import { computeCoverage, TOTAL_QURAN_SEGMENTS } from './coverage.ts';

describe('XP', () => {
  it('pays for correct answers, new words and finishing', () => {
    expect(lessonXp({ correct: 8, wrong: 2, newWords: 5 })).toBe(
      8 * XP_PER_CORRECT + 5 * XP_PER_NEW_WORD + XP_LESSON_COMPLETE,
    );
  });

  it('never subtracts for wrong answers', () => {
    const noMistakes = lessonXp({ correct: 5, wrong: 0, newWords: 0 });
    const someMistakes = lessonXp({ correct: 5, wrong: 9, newWords: 0 });
    expect(someMistakes).toBe(noMistakes);
  });

  it('treats a lesson with no answers as perfect accuracy, not zero', () => {
    expect(accuracy({ correct: 0, wrong: 0, newWords: 0 })).toBe(1);
    expect(accuracy({ correct: 3, wrong: 1, newWords: 0 })).toBe(0.75);
  });

  it('caps the daily ring at full', () => {
    expect(goalProgress(0, 10)).toBe(0);
    expect(goalProgress(goalXp(10) / 2, 10)).toBe(0.5);
    expect(goalProgress(goalXp(10) * 5, 10)).toBe(1);
  });

  it('meets the goal exactly at the target', () => {
    expect(goalMet(goalXp(5) - 1, 5)).toBe(false);
    expect(goalMet(goalXp(5), 5)).toBe(true);
  });
});

describe('Quran coverage', () => {
  it('sums occurrences of learned words', () => {
    const coverage = computeCoverage({ counts: [2265, 1010, 664] });
    expect(coverage.covered).toBe(3939);
    expect(coverage.total).toBe(TOTAL_QURAN_SEGMENTS);
  });

  it('counts a missing occurrence count as zero and says so', () => {
    const coverage = computeCoverage({ counts: [100, null] });
    expect(coverage.covered).toBe(100);
    expect(coverage.incomplete).toBe(true);
  });

  it('reports no coverage for a learner who has learned nothing', () => {
    const coverage = computeCoverage({ counts: [] });
    expect(coverage.percent).toBe(0);
    expect(coverage.incomplete).toBe(false);
  });

  it('counts the numerator and denominator the same way', () => {
    // quran_count counts corpus SEGMENTS, so the denominator must too.
    // Mixing segment counts with the 77,430 word figure put the first hundred
    // words at 108.6% — a meter that cannot be right.
    const topHundredSegments = 84_054;
    const coverage = computeCoverage({ counts: [topHundredSegments] });
    expect(coverage.percent).toBeLessThan(100);
    expect(coverage.percent).toBeGreaterThan(50);
  });

  it('never exceeds 100% even with implausible counts', () => {
    const coverage = computeCoverage({ counts: [TOTAL_QURAN_SEGMENTS * 2] });
    expect(coverage.fraction).toBe(1);
    expect(coverage.percent).toBe(100);
  });
});
