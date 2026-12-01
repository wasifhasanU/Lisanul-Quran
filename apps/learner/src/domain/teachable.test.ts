import { describe, expect, it } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';
import { buildLesson } from './lesson.ts';
import {
  isContentWord,
  isTeachable,
  LEAD_CONTENT_WORDS,
  orderForLearning,
  teachableWords,
} from './teachable.ts';

function word(overrides: Partial<LearnerWord> & { id: string }): LearnerWord {
  return { ...FIXTURE_WORDS[0]!, examples: [], ...overrides };
}

describe('what may be taught', () => {
  it('excludes a word with no meaning in the chosen language', () => {
    const noBangla = word({ id: 'a', meaning_bn: null, meaning_en: 'thing' });
    expect(isTeachable(noBangla, 'bn')).toBe(false);
    expect(isTeachable(noBangla, 'en')).toBe(true);
  });

  it('treats an empty or whitespace meaning as no meaning', () => {
    expect(isTeachable(word({ id: 'a', meaning_en: '' }), 'en')).toBe(false);
    expect(isTeachable(word({ id: 'b', meaning_en: '   ' }), 'en')).toBe(false);
  });

  it('keeps unteachable words out of the taught set entirely', () => {
    const words = [
      word({ id: 'keep', arabic: 'ا', meaning_bn: 'অর্থ' }),
      word({ id: 'drop', arabic: 'ب', meaning_bn: null }),
    ];
    expect(teachableWords(words, 'bn').map((w) => w.id)).toEqual(['keep']);
  });

  it('shows only one card per written form, keeping the more frequent', () => {
    // مَا is both a pronoun and a particle in the corpus; two identical-looking
    // cards would make a quiz unanswerable.
    const words = [
      word({ id: 'rare', arabic: 'مَا', quran_count: 100, meaning_en: 'what' }),
      word({ id: 'common', arabic: 'مَا', quran_count: 900, meaning_en: 'whatever' }),
    ];
    const kept = teachableWords(words, 'en');
    expect(kept).toHaveLength(1);
    expect(kept[0]!.id).toBe('common');
  });
});

describe('the teaching order', () => {
  const content = (id: string, count: number) =>
    word({ id, arabic: `c${id}`, word_type: 'noun', quran_count: count, meaning_en: `c${id}` });
  const fn = (id: string, count: number) =>
    word({ id, arabic: `f${id}`, word_type: 'particle', quran_count: count, meaning_en: `f${id}` });

  // Function words are far commoner, so pure frequency order would put them first.
  const mixed = [
    ...Array.from({ length: 10 }, (_, i) => fn(`f${i}`, 9000 - i)),
    ...Array.from({ length: 10 }, (_, i) => content(`c${i}`, 500 - i)),
  ];

  it('opens with complete words, not the commonest prefixes', () => {
    const ordered = orderForLearning(mixed, 'en');
    const opening = ordered.slice(0, LEAD_CONTENT_WORDS);
    expect(opening.every(isContentWord)).toBe(true);
  });

  it('puts the most frequent content word first', () => {
    const ordered = orderForLearning(mixed, 'en');
    expect(ordered[0]!.quran_count).toBe(500);
  });

  it('spreads function words through rather than bunching them', () => {
    const ordered = orderForLearning(mixed, 'en');
    const firstTen = ordered.slice(0, 10).filter((w) => !isContentWord(w)).length;
    const lastTen = ordered.slice(-10).filter((w) => !isContentWord(w)).length;
    // Present in both halves, and never all crowded into one.
    expect(firstTen).toBeGreaterThan(0);
    expect(lastTen).toBeGreaterThan(0);
    expect(firstTen).toBeLessThan(8);
  });

  it('keeps every teachable word exactly once', () => {
    const ordered = orderForLearning(mixed, 'en');
    expect(ordered).toHaveLength(mixed.length);
    expect(new Set(ordered.map((w) => w.id)).size).toBe(mixed.length);
  });

  it('drops unteachable words from the order', () => {
    const ordered = orderForLearning([...mixed, word({ id: 'x', meaning_en: null })], 'en');
    expect(ordered.some((w) => w.id === 'x')).toBe(false);
  });
});

describe('lessons never use an unteachable word', () => {
  const teachableOnes = Array.from({ length: 6 }, (_, i) =>
    word({ id: `t${i}`, arabic: `ت${i}`, meaning_en: `meaning ${i}`, word_type: 'noun' }),
  );
  const unteachable = word({ id: 'none', arabic: 'ن', meaning_en: null, meaning_bn: null });

  it('never offers a word with no meaning as a distractor', () => {
    const lesson = buildLesson({
      id: 'L',
      unitNumber: 1,
      lessonNumber: 1,
      words: teachableOnes.slice(0, 5),
      pool: [...teachableOnes, unteachable],
      language: 'en',
    });

    for (const step of lesson.steps) {
      if (step.kind === 'choose-arabic') {
        expect(step.options.some((option) => option.id === 'none')).toBe(false);
      }
      if (step.kind === 'choose-meaning') {
        expect(step.options.every((option) => option.trim().length > 0)).toBe(true);
      }
    }
  });

  it('builds no exercises at all for a word with no meaning', () => {
    const lesson = buildLesson({
      id: 'L2',
      unitNumber: 1,
      lessonNumber: 1,
      words: [unteachable],
      pool: teachableOnes,
      language: 'en',
      skipIntro: true,
    });
    expect(lesson.steps).toHaveLength(0);
  });

  it('never repeats the same option twice in one question', () => {
    const lesson = buildLesson({
      id: 'L3',
      unitNumber: 1,
      lessonNumber: 1,
      words: teachableOnes.slice(0, 5),
      pool: teachableOnes,
      language: 'en',
    });

    for (const step of lesson.steps) {
      if (step.kind === 'choose-meaning') {
        expect(new Set(step.options).size).toBe(step.options.length);
      }
      if (step.kind === 'choose-arabic') {
        const forms = step.options.map((option) => option.arabic);
        expect(new Set(forms).size).toBe(forms.length);
      }
    }
  });
});
