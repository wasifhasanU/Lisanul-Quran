import { describe, expect, it } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';
import { ayahTokens, formShownIn, unexpectedForm } from './example.ts';
import type { WordExample } from '@lisanul/shared';

/**
 * What the example ayah shows, compared with what the card teaches.
 *
 * The Arabic here is the fixture marker تَجْرِبَة ("an experiment") in three
 * shapes — bare, with a case ending, and as a plural — standing in for a word
 * and its forms. No Quranic text is written in this file (CLAUDE.md rule 1).
 */

const CARD = 'تَجْرِبَة';
const WITH_ENDING = 'تَجْرِبَةٌ';
const ANOTHER_FORM = 'تَجَارِب';

const example = (text: string, position: number | null = 1): WordExample => ({
  id: 'ex-1',
  word_id: 'w-1',
  surah: 1,
  ayah: 1,
  word_position: position,
  arabic_text: text,
  translation_bn: null,
  translation_en: null,
  translation_source: null,
  created_at: '2026-12-03T00:00:00.000Z',
  updated_at: '2026-12-03T00:00:00.000Z',
});

const word = (text: string, position: number | null = 1): LearnerWord => ({
  ...FIXTURE_WORDS[0]!,
  arabic: CARD,
  examples: [example(text, position)],
});

describe('ayahTokens', () => {
  it('splits an ayah the same way everywhere it is shown', () => {
    expect(ayahTokens(` ${CARD}   ${ANOTHER_FORM} `)).toEqual([CARD, ANOTHER_FORM]);
  });
});

describe('formShownIn', () => {
  it('reads the word standing at the example’s own position', () => {
    expect(formShownIn(example(`${ANOTHER_FORM} ${CARD}`, 2))).toBe(CARD);
  });

  it('has nothing to report without an example or a position', () => {
    expect(formShownIn(undefined)).toBeNull();
    expect(formShownIn(example(CARD, null))).toBeNull();
    expect(formShownIn(example(CARD, 9))).toBeNull();
  });
});

describe('unexpectedForm', () => {
  it('says nothing when the ayah writes the word as the card does', () => {
    expect(unexpectedForm(word(CARD))).toBeNull();
  });

  it('says nothing about a different final vowel, which is the same word', () => {
    expect(unexpectedForm(word(WITH_ENDING))).toBeNull();
  });

  it('gives the form on screen when it is another form of the word', () => {
    expect(unexpectedForm(word(ANOTHER_FORM))).toBe(ANOTHER_FORM);
  });

  it('looks at the highlighted position, not at the rest of the ayah', () => {
    expect(unexpectedForm(word(`${CARD} ${ANOTHER_FORM}`, 2))).toBe(ANOTHER_FORM);
    expect(unexpectedForm(word(`${ANOTHER_FORM} ${CARD}`, 2))).toBeNull();
  });

  it('says nothing when there is no example at all', () => {
    expect(unexpectedForm({ ...FIXTURE_WORDS[0]!, arabic: CARD, examples: [] })).toBeNull();
  });
});
