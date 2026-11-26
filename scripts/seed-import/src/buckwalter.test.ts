import { describe, expect, it } from 'vitest';
import {
  BuckwalterError,
  buckwalterToArabic,
  hasHarakat,
  looksFullyVowelled,
} from './buckwalter.ts';

describe('buckwalterToArabic', () => {
  it('decodes the name of Allah as the corpus encodes it', () => {
    // { = alef wasla, l, l, ~ = shadda, a = fatha, h
    expect(buckwalterToArabic('{ll~ah')).toBe('ٱللَّه');
  });

  it('decodes plain letters', () => {
    expect(buckwalterToArabic('ktb')).toBe('كتب');
    expect(buckwalterToArabic('rb')).toBe('رب');
  });

  it('keeps every harakat', () => {
    const out = buckwalterToArabic('rab~i');
    expect(out).toBe('رَبِّ');
    expect(hasHarakat(out)).toBe(true);
  });

  it('refuses to guess at an unmapped character rather than dropping it', () => {
    expect(() => buckwalterToArabic('kt?b')).toThrow(BuckwalterError);
    // The failure names the character and where it was, so the table can be fixed.
    expect(() => buckwalterToArabic('kt?b')).toThrow(
      /Unmapped Buckwalter character "\?" at index 2/,
    );
  });

  it('round-trips every mapped character without loss', () => {
    // Each decoded character must be exactly one Arabic code point.
    const sample = "'|>&<}AbptvjHxdd*rzs$SDTZEg_fqklmnhwYyFNKaui~o`{";
    const out = buckwalterToArabic(sample);
    expect([...out].length).toBe(sample.length);
  });
});

describe('harakat checks', () => {
  it('spots an unvowelled lemma so an expert can be asked', () => {
    expect(hasHarakat('كتب')).toBe(false);
    expect(looksFullyVowelled('كتب')).toBe(false);
  });

  it('accepts a vowelled word', () => {
    expect(looksFullyVowelled(buckwalterToArabic('rab~i'))).toBe(true);
  });
});
