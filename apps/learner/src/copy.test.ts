import { describe, expect, it } from 'vitest';
import { APP_NAME, copy, digits } from './copy.ts';

describe('writing numbers', () => {
  it('uses Bangla digits in Bangla', () => {
    expect(digits(5, 'bn')).toBe('৫');
    expect(digits(10, 'bn')).toBe('১০');
    expect(digits(2026, 'bn')).toBe('২,০২৬');
  });

  it('leaves English alone', () => {
    expect(digits(5, 'en')).toBe('5');
    expect(digits(2026, 'en')).toBe('2,026');
  });

  it('converts only the digits of a string, not its punctuation', () => {
    expect(digits('12,345', 'bn')).toBe('১২,৩৪৫');
    expect(digits('42%', 'bn')).toBe('৪২%');
    expect(digits('2:255', 'bn')).toBe('২:২৫৫');
  });
});

describe('the copy', () => {
  it('gives every string in both languages', () => {
    const bn = copy('bn');
    const en = copy('en');
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      const value = bn[key];
      if (typeof value === 'string') expect(value.length).toBeGreaterThan(0);
      expect(typeof value).toBe(typeof en[key]);
    }
  });

  it('never says the same thing in both languages', () => {
    // A string identical in both is almost always one that was forgotten.
    expect(copy('bn').goalTitle).not.toBe(copy('en').goalTitle);
    expect(copy('bn').noWordsTitle).not.toBe(copy('en').noWordsTitle);
    expect(APP_NAME.bn).not.toBe(APP_NAME.en);
  });

  it('describes each daily goal, not just its length', () => {
    for (const minutes of [5, 10, 15] as const) {
      expect(copy('en').goals[minutes].description.length).toBeGreaterThan(0);
      expect(copy('bn').goals[minutes].description.length).toBeGreaterThan(0);
    }
  });
});
