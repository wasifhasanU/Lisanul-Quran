import { describe, expect, it } from 'vitest';
import {
  certificateFilename,
  certificateText,
  isWholeJourney,
  writtenDate,
} from './certificate.ts';
import type { Gift } from './gifts.ts';
import { NO_DETAILS, type LearnerDetails } from './learner.ts';

/**
 * What a certificate says.
 *
 * None of it is Quranic content — these are the app's own words about what
 * somebody finished — and the name on it comes off the device and is never
 * invented. Where no name has been given, the test that matters is that the
 * certificate still works, with the line left blank.
 */

const gift = (patch: Partial<Gift> = {}): Gift => ({
  id: 'certificate-hira',
  kind: 'certificate',
  earnedAt: '2026-12-08T09:00:00Z',
  region: 'hira',
  wordIds: [],
  ayah: null,
  because: { en: 'For finishing Cave Hira.', bn: 'হেরা গুহা শেষ করার জন্য।' },
  ...patch,
});

const details = (patch: Partial<LearnerDetails> = {}): LearnerDetails => ({
  ...NO_DETAILS,
  ...patch,
});

const text = (giftPatch: Partial<Gift> = {}, detailPatch: Partial<LearnerDetails> = {}) =>
  certificateText({
    gift: gift(giftPatch),
    details: details(detailPatch),
    language: 'en',
    placeName: 'Cave Hira',
    appName: 'Lisanul Quran',
  });

describe('which certificate this is', () => {
  it('knows the one for the whole journey by its own id', () => {
    expect(isWholeJourney(gift({ id: 'certificate-journey' }))).toBe(true);
    expect(isWholeJourney(gift())).toBe(false);
  });

  it('names a place on the certificate for a place', () => {
    expect(text().place).toBe('Cave Hira');
    expect(text().heading).toBe('Certificate of completion');
    expect(text().whole).toBe(false);
  });

  it('says the whole journey on the one at the end of the path', () => {
    const whole = text({ id: 'certificate-journey' });
    expect(whole.whole).toBe(true);
    expect(whole.place).toBe('The whole journey');
    expect(whole.forWhat).toContain('whole path');
  });
});

describe('the name on it', () => {
  it('writes an adult’s name as they gave it', () => {
    expect(text({}, { name: 'Abdur Rahman', age: 'adult' }).name).toBe('Abdur Rahman');
  });

  it('writes a child’s first name only, wherever the sheet may end up', () => {
    expect(text({}, { name: 'Abdur Rahman', age: 'child' }).name).toBe('Abdur');
  });

  it('leaves the name empty rather than inventing one', () => {
    expect(text().name).toBe('');
  });
});

describe('the day it was earned', () => {
  it('is the day the gift was given, not the day it is opened', () => {
    expect(writtenDate('2026-12-08T09:00:00Z', 'en')).toBe('8 December 2026');
  });

  it('is written in the learner’s own language', () => {
    // The device writes it; this file knows no month names in either
    // language. All that is asserted is that Bangla is not English.
    const bn = writtenDate('2026-12-08T09:00:00Z', 'bn');
    expect(bn).not.toBe('');
    expect(bn).not.toBe(writtenDate('2026-12-08T09:00:00Z', 'en'));
  });

  it('says nothing at all rather than "Invalid Date"', () => {
    expect(writtenDate('not a day', 'en')).toBe('');
  });
});

describe('the file it saves as', () => {
  it('is named after the gift, so the same certificate is the same file', () => {
    expect(certificateFilename(gift())).toBe('certificate-hira.png');
    expect(certificateFilename(gift({ id: 'certificate-journey' }))).toBe(
      'certificate-journey.png',
    );
  });
});
