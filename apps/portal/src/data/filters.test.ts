import { describe, expect, it } from 'vitest';
import {
  applyFilters,
  exampleShowsAnotherForm,
  isFlagged,
  matches,
  NO_FILTERS,
  QUEUES,
} from './filters.ts';
import type { PortalWord } from './words.ts';

/**
 * The Arabic below is the marker word تَجْرِبَة ("an experiment") and one
 * inflected-looking variant of it. No Quranic text appears here
 * (CLAUDE.md rule 1).
 */

const CARD = 'تَجْرِبَة';

function word(overrides: Partial<PortalWord> = {}): PortalWord {
  return {
    id: 'w1',
    unit_id: 'u1',
    sort_order: 1,
    arabic: CARD,
    root: null,
    word_type: 'noun',
    meaning_bn: 'নমুনা',
    meaning_en: 'a sample',
    translit_bn: null,
    translit_en: 'tajriba',
    quran_count: 10,
    subject: 'everyday',
    subject_source: 'suggested',
    subject_confirmed: false,
    audio_surah: 1,
    audio_ayah: 1,
    audio_word_position: 1,
    audio_form: CARD,
    audio_match: 'exact',
    expert_note: null,
    expert_reviewed: false,
    status: 'published',
    sources: {},
    units: {
      number: 1,
      title_en: 'Unit 1',
      title_bn: 'ইউনিট ১',
      levels: { number: 1, name_en: 'Level 1', name_bn: 'স্তর ১' },
    },
    word_examples: [
      {
        id: 'e1',
        surah: 1,
        ayah: 1,
        word_position: 1,
        arabic_text: `${CARD} تَجْرِبَة`,
        translation_bn: null,
        translation_en: null,
      },
    ],
    ...overrides,
  };
}

describe('what counts as what', () => {
  it('calls a word flagged when the import left a note on it', () => {
    expect(isFlagged(word())).toBe(false);
    expect(isFlagged(word({ expert_note: 'Occurrences disagreed.' }))).toBe(true);
    expect(isFlagged(word({ expert_note: '   ' }))).toBe(false);
  });

  it('notices when the example shows another form of the word', () => {
    expect(exampleShowsAnotherForm(word())).toBe(false);
    // Same word with the ending its sentence gave it: not another form.
    expect(
      exampleShowsAnotherForm(
        word({
          word_examples: [
            {
              id: 'e1',
              surah: 1,
              ayah: 1,
              word_position: 1,
              arabic_text: 'تَجْرِبَةٌ',
              translation_bn: null,
              translation_en: null,
            },
          ],
        }),
      ),
    ).toBe(false);
    // A different form altogether.
    expect(
      exampleShowsAnotherForm(
        word({
          word_examples: [
            {
              id: 'e1',
              surah: 1,
              ayah: 1,
              word_position: 1,
              arabic_text: 'تَجَارِب',
              translation_bn: null,
              translation_en: null,
            },
          ],
        }),
      ),
    ).toBe(true);
  });

  it('says nothing about a word whose example has no position', () => {
    const without = word({
      word_examples: [
        {
          id: 'e1',
          surah: 1,
          ayah: 1,
          word_position: null,
          arabic_text: CARD,
          translation_bn: null,
          translation_en: null,
        },
      ],
    });
    expect(exampleShowsAnotherForm(without)).toBe(false);
  });
});

describe('filtering', () => {
  it('passes everything when nothing is chosen', () => {
    expect(matches(word(), NO_FILTERS)).toBe(true);
  });

  it('narrows by level, group, subject and status', () => {
    expect(matches(word(), { ...NO_FILTERS, level: '1' })).toBe(true);
    expect(matches(word(), { ...NO_FILTERS, level: '3' })).toBe(false);
    expect(matches(word(), { ...NO_FILTERS, group: 'Unit 1' })).toBe(true);
    expect(matches(word(), { ...NO_FILTERS, group: 'Akhirah' })).toBe(false);
    expect(matches(word(), { ...NO_FILTERS, subject: 'everyday' })).toBe(true);
    expect(matches(word(), { ...NO_FILTERS, subject: 'worship' })).toBe(false);
    expect(matches(word(), { ...NO_FILTERS, status: 'draft' })).toBe(false);
  });

  it('narrows by the three-state flags', () => {
    expect(matches(word(), { ...NO_FILTERS, reviewed: 'no' })).toBe(true);
    expect(matches(word(), { ...NO_FILTERS, reviewed: 'yes' })).toBe(false);
    expect(matches(word({ expert_reviewed: true }), { ...NO_FILTERS, reviewed: 'yes' })).toBe(true);
    expect(matches(word(), { ...NO_FILTERS, subjectConfirmed: 'no' })).toBe(true);
    expect(
      matches(word({ translit_en: null }), { ...NO_FILTERS, missingTransliteration: 'yes' }),
    ).toBe(true);
    expect(matches(word(), { ...NO_FILTERS, missingTransliteration: 'yes' })).toBe(false);
  });

  it('searches the Arabic, the meanings and the transliteration', () => {
    expect(matches(word(), { ...NO_FILTERS, search: 'sample' })).toBe(true);
    expect(matches(word(), { ...NO_FILTERS, search: 'নমুনা' })).toBe(true);
    expect(matches(word(), { ...NO_FILTERS, search: 'TAJRIBA' })).toBe(true);
    expect(matches(word(), { ...NO_FILTERS, search: CARD })).toBe(true);
    expect(matches(word(), { ...NO_FILTERS, search: 'nothing like it' })).toBe(false);
  });

  it('applies every chosen filter at once', () => {
    const words = [
      word({ id: 'a' }),
      word({ id: 'b', expert_reviewed: true }),
      word({ id: 'c', expert_note: 'look at this', translit_en: null }),
    ];
    const found = applyFilters(words, { ...NO_FILTERS, reviewed: 'no', flagged: 'yes' });
    expect(found.map((w) => w.id)).toEqual(['c']);
  });
});

describe('the queues', () => {
  it('sends unreviewed published words to the review queue', () => {
    expect(matches(word(), QUEUES.review)).toBe(true);
    expect(matches(word({ expert_reviewed: true }), QUEUES.review)).toBe(false);
    expect(matches(word({ status: 'draft' }), QUEUES.review)).toBe(false);
  });

  it('finds the building blocks and the variant forms by their level', () => {
    const block = word({
      units: {
        number: 1,
        title_en: 'Unit 1',
        title_bn: 'ইউনিট ১',
        levels: { number: 0, name_en: 'Building blocks', name_bn: 'শব্দের অংশ' },
      },
    });
    expect(matches(block, QUEUES.buildingBlocks)).toBe(true);
    expect(matches(block, QUEUES.variantForms)).toBe(false);
  });

  it('finds the words with no transliteration', () => {
    expect(matches(word({ translit_en: null }), QUEUES.missingTransliteration)).toBe(true);
    expect(matches(word(), QUEUES.missingTransliteration)).toBe(false);
  });
});
