import { describe, expect, it } from 'vitest';
import type { Surah } from '@lisanul/shared';
import { citeAyah, surahName } from './citation.ts';

const ikhlas = (overrides: Partial<Surah> = {}): Surah => ({
  number: 112,
  name_arabic: 'الإخلاص',
  name_latin: "Al-'Ikhlāş",
  name_simple: 'Al-Ikhlas',
  name_bn: null,
  sources: {},
  created_at: '2026-12-02T00:00:00.000Z',
  updated_at: '2026-12-02T00:00:00.000Z',
  ...overrides,
});

describe('naming a surah', () => {
  it('uses the plain Latin spelling in English', () => {
    expect(surahName(ikhlas(), 'en')).toBe('Al-Ikhlas');
  });

  it('falls back to the Latin name in Bangla, because no source has a Bangla one', () => {
    expect(surahName(ikhlas(), 'bn')).toBe('Al-Ikhlas');
  });

  it('uses the Bangla name as soon as an expert writes one', () => {
    expect(surahName(ikhlas({ name_bn: 'আল-ইখলাস' }), 'bn')).toBe('আল-ইখলাস');
    // English is unaffected by what the expert wrote in Bangla.
    expect(surahName(ikhlas({ name_bn: 'আল-ইখলাস' }), 'en')).toBe('Al-Ikhlas');
  });

  it('treats a blank Bangla name as no name', () => {
    expect(surahName(ikhlas({ name_bn: '   ' }), 'bn')).toBe('Al-Ikhlas');
  });

  it('has no name for a surah it has never heard of', () => {
    expect(surahName(undefined, 'en')).toBeNull();
    expect(surahName(undefined, 'bn')).toBeNull();
  });
});

describe('citing an ayah', () => {
  it('reads as name, surah and ayah', () => {
    expect(citeAyah(ikhlas(), 112, 2, 'en')).toBe('Al-Ikhlas 112:2');
  });

  it('writes its numbers in Bangla digits in Bangla', () => {
    expect(citeAyah(ikhlas({ name_bn: 'আল-ইখলাস' }), 112, 2, 'bn')).toBe('আল-ইখলাস ১১২:২');
  });

  it('falls back to the numbers alone when no name is known', () => {
    // Offline on a device that never loaded the names, for instance.
    expect(citeAyah(undefined, 112, 2, 'en')).toBe('Surah 112:2');
    expect(citeAyah(undefined, 112, 2, 'bn')).toBe('সূরা ১১২:২');
  });
});
