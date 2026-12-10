import { describe, expect, it } from 'vitest';
import {
  certificateFilename,
  certificateText,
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
  id: 'certificate-course',
  kind: 'certificate',
  earnedAt: '2026-12-08T09:00:00Z',
  lessonNumber: 100,
  wordIds: [],
  ayah: null,
  because: {
    en: 'For walking the whole path, from the first lesson to the last.',
    bn: 'প্রথম পাঠ থেকে শেষ পর্যন্ত পুরো পথ পেরিয়ে আসার জন্য।',
  },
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
    appName: 'Lisanul Quran',
  });

describe('what the certificate says', () => {
  it('is for the whole path, which is the only one there is', () => {
    expect(text().whole).toBe(true);
    expect(text().place).toBe('The whole path');
    expect(text().heading).toBe('The path, completed');
    expect(text().forWhat).toContain('whole path');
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
    expect(certificateFilename(gift())).toBe('certificate-course.png');
    expect(certificateFilename(gift({ id: 'certificate-journey' }))).toBe(
      'certificate-journey.png',
    );
  });
});
