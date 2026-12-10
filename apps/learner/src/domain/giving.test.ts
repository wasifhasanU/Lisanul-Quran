import { describe, expect, it } from 'vitest';
import {
  cleanDedication,
  dedicationLine,
  DEDICATION_LIMIT,
  givingFilename,
  givingText,
} from './giving.ts';
import type { Gift } from './gifts.ts';

/**
 * Giving a gift away.
 *
 * The Arabic below is Al-Ikhlas 112:1, here as a fixture so the text has
 * something real to carry; nothing in these tests writes or alters Quranic
 * text (CLAUDE.md rule 1).
 */
const AYAH = 'قُلْ هُوَ ٱللَّهُ أَحَدٌ';

const gift: Gift = {
  id: 'to-give-hira',
  kind: 'to-give',
  earnedAt: '2026-12-09T09:00:00.000Z',
  lessonNumber: 10,
  wordIds: ['w'],
  ayah: { surah: 112, ayah: 1, text: AYAH },
  because: { en: 'Something to give away.', bn: 'কাউকে দেওয়ার মতো কিছু।' },
};

describe('the name on the card', () => {
  it('is written as it was typed, with the spaces tidied', () => {
    expect(cleanDedication('  Amma   Jaan ')).toBe('Amma Jaan');
  });

  it('cannot run longer than a line on a card', () => {
    expect(cleanDedication('x'.repeat(200))).toHaveLength(DEDICATION_LIMIT);
  });

  it('is simply absent where none was typed', () => {
    expect(dedicationLine('   ', 'en')).toBeUndefined();
    expect(dedicationLine('', 'bn')).toBeUndefined();
  });

  it('reads as a dedication in each language', () => {
    expect(dedicationLine('Amma', 'en')).toBe('For Amma');
    expect(dedicationLine('আম্মা', 'bn')).toBe('আম্মা-এর জন্য');
  });
});

describe('what is sent with the card', () => {
  const text = (patch: Partial<Parameters<typeof givingText>[0]> = {}) =>
    givingText({
      gift,
      dedication: 'Amma',
      language: 'en',
      citation: 'Al-Ikhlas 112:1',
      home: 'https://example.test',
      ...patch,
    });

  it('carries the name, the ayah as it is stored, and its citation', () => {
    const lines = text().split('\n');
    expect(lines[0]).toBe('For Amma');
    expect(lines[1]).toBe(AYAH);
    expect(lines[2]).toBe('Al-Ikhlas 112:1');
  });

  it('invites them in, and says the app is free', () => {
    expect(text()).toContain('free');
    expect(text()).toContain('https://example.test');
  });

  it('says where the app lives only when the device knows', () => {
    // Nothing is written into the source: an address that is not known is
    // simply left off rather than guessed at.
    expect(text({ home: undefined })).not.toContain('http');
  });

  it('carries nothing at all about the learner', () => {
    const sent = text({ dedication: '' });
    for (const leak of ['streak', 'XP', 'xp', 'lesson', 'progress', '%']) {
      expect(sent).not.toContain(leak);
    }
    expect(sent.startsWith(AYAH)).toBe(true);
  });

  it('names the file after the gift, and nobody else', () => {
    expect(givingFilename(gift)).toBe('to-give-hira.png');
  });
});
