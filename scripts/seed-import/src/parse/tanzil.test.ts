import { describe, expect, it } from 'vitest';
import { withoutPrependedBasmala } from './tanzil.ts';

/**
 * Undoing the download's "include bismillah in each sura" option.
 *
 * No Quranic text is written here. The opening formula is passed in as the
 * loader passes it — read from 1:1 of the file — and the verses are stood in
 * for by the marker word تَجْرِبَة ("an experiment"), so what is tested is the
 * rule and not a copy of the text (CLAUDE.md rule 1).
 */

/** Stands in for the formula; the real one is read from the file at 1:1. */
const FORMULA = 'بِسْمِ ٱللَّهِ';
const VERSE = 'تَجْرِبَة تَجْرِبَة';

describe('withoutPrependedBasmala', () => {
  it('removes the formula the download put in front of a first ayah', () => {
    expect(withoutPrependedBasmala(111, 1, `${FORMULA} ${VERSE}`, FORMULA)).toBe(VERSE);
  });

  it('leaves Al-Fatiha alone, where the formula is the first ayah', () => {
    expect(withoutPrependedBasmala(1, 1, FORMULA, FORMULA)).toBe(FORMULA);
  });

  it('leaves At-Tawba alone, which does not open with the formula', () => {
    expect(withoutPrependedBasmala(9, 1, VERSE, FORMULA)).toBe(VERSE);
  });

  it('keeps the formula where a verse quotes it, which is not a first ayah', () => {
    // 27:30 has it inside the verse. Nothing about this rule touches that.
    const quoting = `${VERSE} ${FORMULA} ${VERSE}`;
    expect(withoutPrependedBasmala(27, 30, quoting, FORMULA)).toBe(quoting);
    expect(withoutPrependedBasmala(27, 1, quoting, FORMULA)).toBe(quoting);
  });

  it('passes a file downloaded without the option straight through', () => {
    expect(withoutPrependedBasmala(111, 1, VERSE, FORMULA)).toBe(VERSE);
  });

  it('keeps the line rather than leaving an ayah empty', () => {
    expect(withoutPrependedBasmala(112, 1, `${FORMULA} `, FORMULA)).toBe(`${FORMULA} `);
  });
});
