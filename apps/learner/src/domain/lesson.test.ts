import { describe, expect, it } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { meaningIn, type Language, type LearnerWord } from '../data/types.ts';
import {
  buildLesson,
  canReturnToPreviousWord,
  introProgress,
  OPTIONS_PER_QUESTION,
  sameDisplayedMeaning,
  WORDS_PER_LESSON,
  type Lesson,
  type LessonStep,
} from './lesson.ts';

/**
 * A question with two options that read the same has no answer.
 *
 * Different words genuinely share a gloss: أَن and ذَٰلِك are both "that" in
 * the word-by-word source, and أَن and مَن are both "যে". The quiz has to cope
 * with that in the data rather than the data being changed to suit the quiz —
 * the meanings are an expert's, not ours to rewrite (CLAUDE.md rule 1).
 */

function word(overrides: Partial<LearnerWord> & { id: string }): LearnerWord {
  return { ...FIXTURE_WORDS[0]!, examples: [], ...overrides };
}

/** Every pair of options a learner is shown in one exercise. */
function collisions(lesson: Lesson, language: Language): string[] {
  const problems: string[] = [];

  const check = (where: string, shown: string[]) => {
    for (let i = 0; i < shown.length; i++) {
      for (let j = i + 1; j < shown.length; j++) {
        if (sameDisplayedMeaning(shown[i]!, shown[j]!)) {
          problems.push(`${where}: "${shown[i]}" appears twice`);
        }
      }
    }
  };

  for (const step of lesson.steps) {
    switch (step.kind) {
      case 'choose-meaning':
        check(step.id, step.options);
        break;
      case 'choose-arabic':
        // The options are Arabic words, but the prompt is a meaning: a second
        // option meaning the same as the prompt is a second right answer.
        check(
          step.id,
          step.options.map((option) => meaningIn(option, language) ?? option.arabic),
        );
        check(
          `${step.id} (forms)`,
          step.options.map((option) => option.arabic),
        );
        break;
      case 'match':
        check(
          step.id,
          step.pairs.map((pair) => pair.meaning),
        );
        check(
          `${step.id} (forms)`,
          step.pairs.map((pair) => pair.word.arabic),
        );
        break;
      default:
        break;
    }
  }

  return problems;
}

describe('comparing what is on screen', () => {
  it('treats case and spacing differences as the same answer', () => {
    expect(sameDisplayedMeaning('He said', 'he said')).toBe(true);
    expect(sameDisplayedMeaning('he  said', ' he said ')).toBe(true);
  });

  it('keeps genuinely different meanings apart', () => {
    expect(sameDisplayedMeaning('that', 'who')).toBe(false);
    expect(sameDisplayedMeaning('যে', 'যা')).toBe(false);
  });
});

describe('no two options ever read the same', () => {
  // Three of these share the gloss "that", and two more share "যে" — the real
  // collisions from the imported Level 1.
  const sharing = [
    word({ id: 'an', arabic: 'أَن', meaning_en: 'that', meaning_bn: 'যে' }),
    word({ id: 'dhalik', arabic: 'ذَٰلِك', meaning_en: 'that', meaning_bn: 'এটা' }),
    word({ id: 'tilka', arabic: 'تِلْك', meaning_en: 'That', meaning_bn: 'ঐটা' }),
    word({ id: 'man', arabic: 'مَن', meaning_en: 'who', meaning_bn: 'যে' }),
    word({ id: 'alladhi', arabic: 'ٱلَّذِى', meaning_en: 'the One Who', meaning_bn: 'যিনি' }),
    word({ id: 'qala', arabic: 'قَالَ', meaning_en: 'He said', meaning_bn: 'সে বললো' }),
    word({ id: 'qala2', arabic: 'قُل', meaning_en: 'he said', meaning_bn: 'বলো' }),
    word({ id: 'rabb', arabic: 'رَبّ', meaning_en: 'Lord', meaning_bn: 'রব' }),
    word({ id: 'allah', arabic: 'ٱللَّه', meaning_en: 'Allah', meaning_bn: 'আল্লাহ' }),
    word({ id: 'ard', arabic: 'أَرْض', meaning_en: 'land', meaning_bn: 'জমিন' }),
  ];

  it.each(['bn', 'en'] as const)('holds for every exercise in %s', (language) => {
    // Several seeds, because which distractors are drawn depends on the id.
    for (let seed = 0; seed < 25; seed++) {
      const lesson = buildLesson({
        id: `collide-${language}-${seed}`,
        unitNumber: 1,
        lessonNumber: 1,
        words: sharing.slice(0, WORDS_PER_LESSON),
        pool: sharing,
        language,
      });
      expect(collisions(lesson, language)).toEqual([]);
    }
  });

  it('holds when a whole lesson shares one gloss', () => {
    // Nothing can be asked here, and the right behaviour is to ask nothing
    // rather than to offer a question with five identical options.
    const identical = Array.from({ length: 5 }, (_, i) =>
      word({ id: `same${i}`, arabic: `ا${i}`, meaning_en: 'thing' }),
    );
    const lesson = buildLesson({
      id: 'all-same',
      unitNumber: 1,
      lessonNumber: 1,
      words: identical,
      pool: identical,
      language: 'en',
      skipIntro: true,
    });

    expect(collisions(lesson, 'en')).toEqual([]);
    expect(lesson.steps.some((step) => step.kind === 'choose-meaning')).toBe(false);
    // A match tile set cannot be built from five identical meanings either.
    expect(lesson.steps.some((step) => step.kind === 'match')).toBe(false);
  });

  it('still asks the question when enough distinct meanings exist', () => {
    const lesson = buildLesson({
      id: 'plenty',
      unitNumber: 1,
      lessonNumber: 1,
      words: sharing.slice(0, WORDS_PER_LESSON),
      pool: sharing,
      language: 'en',
    });
    const asked = lesson.steps.filter((step) => step.kind === 'choose-meaning');
    expect(asked.length).toBeGreaterThan(0);
    for (const step of asked) {
      expect(step.options).toHaveLength(OPTIONS_PER_QUESTION);
      expect(step.options).toContain(step.answer);
    }
  });

  it('holds for the fixture words in both languages', () => {
    for (const language of ['bn', 'en'] as const) {
      const lesson = buildLesson({
        id: `fixtures-${language}`,
        unitNumber: 1,
        lessonNumber: 1,
        words: FIXTURE_WORDS.slice(0, WORDS_PER_LESSON).map((w) => ({ ...w, examples: [] })),
        pool: FIXTURE_WORDS.map((w) => ({ ...w, examples: [] })),
        language,
      });
      expect(collisions(lesson, language)).toEqual([]);
    }
  });
});

describe('stepping through the new-word cards', () => {
  const steps = (kinds: Array<LessonStep['kind']>) =>
    kinds.map((kind, i) => ({ id: `s${i}`, kind }) as LessonStep);

  it('counts position among the cards, not among all the steps', () => {
    const lesson = steps(['intro', 'intro', 'intro', 'choose-meaning', 'flashcard']);
    expect(introProgress(lesson, 0)).toEqual({ position: 1, total: 3 });
    expect(introProgress(lesson, 2)).toEqual({ position: 3, total: 3 });
  });

  it('has no position for an exercise', () => {
    const lesson = steps(['intro', 'choose-meaning']);
    expect(introProgress(lesson, 1)).toBeNull();
    expect(introProgress(lesson, 9)).toBeNull();
  });

  it('allows going back between cards', () => {
    const lesson = steps(['intro', 'intro', 'intro']);
    expect(canReturnToPreviousWord(lesson, 1)).toBe(true);
    expect(canReturnToPreviousWord(lesson, 2)).toBe(true);
  });

  it('never allows going back from the first card', () => {
    expect(canReturnToPreviousWord(steps(['intro', 'intro']), 0)).toBe(false);
  });

  it('never allows going back into or out of an exercise', () => {
    const lesson = steps(['intro', 'intro', 'choose-meaning', 'flashcard']);
    // Standing on the first exercise, the card behind it stays behind it:
    // stepping back would be stepping into an answer already given.
    expect(canReturnToPreviousWord(lesson, 2)).toBe(false);
    expect(canReturnToPreviousWord(lesson, 3)).toBe(false);
  });

  it('allows nothing in a review session, which has no cards', () => {
    const lesson = steps(['flashcard', 'choose-meaning', 'flashcard']);
    expect(introProgress(lesson, 0)).toBeNull();
    expect(canReturnToPreviousWord(lesson, 1)).toBe(false);
  });
});

describe('the spot-the-word exercise', () => {
  const CARD = 'تَجْرِبَة';
  const example = (text: string) => ({
    id: 'ex-1',
    word_id: 'spot',
    surah: 1,
    ayah: 1,
    word_position: 1,
    arabic_text: text,
    translation_bn: null,
    translation_en: null,
    translation_source: null,
    created_at: '2026-12-03T00:00:00.000Z',
    updated_at: '2026-12-03T00:00:00.000Z',
  });

  const lessonFor = (text: string) => {
    const spotted = word({
      id: 'spot',
      arabic: CARD,
      meaning_en: 'an experiment',
      examples: [example(text)],
    });
    return buildLesson({
      id: 'spot-lesson',
      unitNumber: 1,
      lessonNumber: 1,
      words: [spotted],
      pool: [spotted],
      language: 'en',
    });
  };

  const hasSpot = (lesson: Lesson) => lesson.steps.some((step) => step.kind === 'spot-word');

  it('asks for a word the ayah really writes', () => {
    expect(hasSpot(lessonFor(`${CARD} وَاحِد`))).toBe(true);
  });

  it('asks it too when only the final vowel differs', () => {
    expect(hasSpot(lessonFor('تَجْرِبَةٌ وَاحِد'))).toBe(true);
  });

  it('asks nothing when the ayah writes another form of the word', () => {
    // There is no تَجْرِبَة to find in this ayah; marking a learner wrong for
    // reading it correctly would be the app's fault, not theirs.
    expect(hasSpot(lessonFor('تَجَارِب وَاحِد'))).toBe(false);
  });
});
