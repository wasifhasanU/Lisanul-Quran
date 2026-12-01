import type { LearnerWord, Language } from '../data/types.ts';
import { meaningIn } from '../data/types.ts';
import { isTeachable } from './teachable.ts';
import { createRng, sample, seedFrom, shuffle, type Rng } from './shuffle.ts';

/**
 * Builds a lesson: each new word is introduced on a card, then a mixed set of
 * exercises drawn from the words in the lesson, with distractors taken from
 * other published words.
 *
 * An exercise is only generated when the data it needs actually exists. A word
 * with no meaning in the chosen language gets no meaning-based exercise; a word
 * with no example ayah gets no spot-the-word. Nothing is filled in to make an
 * exercise possible (CLAUDE.md rule 1).
 */

export const WORDS_PER_LESSON = 5;
export const OPTIONS_PER_QUESTION = 4;
export const PAIRS_PER_MATCH = 5;

export type ExerciseKind =
  'intro' | 'choose-meaning' | 'choose-arabic' | 'match' | 'flashcard' | 'spot-word';

interface BaseStep {
  id: string;
  kind: ExerciseKind;
}

export interface IntroStep extends BaseStep {
  kind: 'intro';
  word: LearnerWord;
}

export interface ChooseMeaningStep extends BaseStep {
  kind: 'choose-meaning';
  word: LearnerWord;
  /** Meaning strings; exactly one belongs to `word`. */
  options: string[];
  answer: string;
}

export interface ChooseArabicStep extends BaseStep {
  kind: 'choose-arabic';
  word: LearnerWord;
  prompt: string;
  options: LearnerWord[];
}

export interface MatchStep extends BaseStep {
  kind: 'match';
  pairs: Array<{ word: LearnerWord; meaning: string }>;
}

export interface FlashcardStep extends BaseStep {
  kind: 'flashcard';
  word: LearnerWord;
}

export interface SpotWordStep extends BaseStep {
  kind: 'spot-word';
  word: LearnerWord;
  /** The ayah split into words; one index is the answer. */
  tokens: string[];
  answerIndex: number;
  surah: number;
  ayah: number;
}

export type LessonStep =
  IntroStep | ChooseMeaningStep | ChooseArabicStep | MatchStep | FlashcardStep | SpotWordStep;

export interface Lesson {
  id: string;
  unitNumber: number;
  lessonNumber: number;
  words: LearnerWord[];
  steps: LessonStep[];
}

export interface BuildLessonInput {
  id: string;
  unitNumber: number;
  lessonNumber: number;
  words: LearnerWord[];
  /** Pool for distractors: every other published word. */
  pool: readonly LearnerWord[];
  language: Language;
  /** Skip the intro cards, e.g. for a review session. */
  skipIntro?: boolean;
}

export function buildLesson(input: BuildLessonInput): Lesson {
  const { id, words, pool, language, skipIntro = false } = input;
  const rng = createRng(seedFrom(id));

  const steps: LessonStep[] = [];

  if (!skipIntro) {
    for (const word of words) {
      steps.push({ id: `${id}:intro:${word.id}`, kind: 'intro', word });
    }
  }

  const exercises: LessonStep[] = [];
  for (const word of words) {
    for (const step of exercisesFor(word, words, pool, language, rng, id)) {
      exercises.push(step);
    }
  }

  const match = buildMatch(words, language, rng, id);
  if (match) exercises.push(match);

  steps.push(...shuffle(exercises, rng));

  return { id, unitNumber: input.unitNumber, lessonNumber: input.lessonNumber, words, steps };
}

function exercisesFor(
  word: LearnerWord,
  lessonWords: readonly LearnerWord[],
  pool: readonly LearnerWord[],
  language: Language,
  rng: Rng,
  lessonId: string,
): LessonStep[] {
  const steps: LessonStep[] = [];
  const meaning = meaningIn(word, language);

  // A word with no meaning in this language is never taught, so it should not
  // have reached here. Guard anyway: no meaning, no exercises.
  if (!meaning) return steps;

  // Distractors come only from teachable words: a word with no meaning cannot
  // be an option, because there would be nothing to show for it.
  const candidates = [...pool, ...lessonWords].filter(
    (other) => other.id !== word.id && isTeachable(other, language),
  );

  // Two different corpus entries can share a written form (مَا the pronoun and
  // مَا the particle) or an identical gloss. Either would put two options on
  // screen that a learner cannot tell apart, so options are unique by what is
  // actually displayed, not just by id.
  const unique = dedupeById(candidates).filter(
    (other) => other.arabic !== word.arabic && meaningIn(other, language) !== meaning,
  );

  {
    const distractors = sample(unique, OPTIONS_PER_QUESTION - 1, rng);
    if (distractors.length === OPTIONS_PER_QUESTION - 1) {
      steps.push({
        id: `${lessonId}:meaning:${word.id}`,
        kind: 'choose-meaning',
        word,
        answer: meaning,
        options: shuffle([meaning, ...distractors.map((d) => meaningIn(d, language)!)], rng),
      });

      steps.push({
        id: `${lessonId}:arabic:${word.id}`,
        kind: 'choose-arabic',
        word,
        prompt: meaning,
        options: shuffle([word, ...sample(unique, OPTIONS_PER_QUESTION - 1, rng)], rng),
      });
    }
  }

  // A flashcard needs only the word itself, so it always works.
  steps.push({ id: `${lessonId}:card:${word.id}`, kind: 'flashcard', word });

  const spot = buildSpotWord(word, lessonId);
  if (spot) steps.push(spot);

  return steps;
}

function buildSpotWord(word: LearnerWord, lessonId: string): SpotWordStep | null {
  const example = word.examples.find(
    (candidate) => candidate.word_position !== null && candidate.arabic_text.trim().length > 0,
  );
  if (!example || example.word_position === null) return null;

  const tokens = example.arabic_text.split(/\s+/).filter(Boolean);
  const answerIndex = example.word_position - 1;
  // If the recorded position is outside the ayah we have, the data disagrees
  // with itself — skip the exercise rather than pointing at the wrong word.
  if (answerIndex < 0 || answerIndex >= tokens.length) return null;

  return {
    id: `${lessonId}:spot:${word.id}`,
    kind: 'spot-word',
    word,
    tokens,
    answerIndex,
    surah: example.surah,
    ayah: example.ayah,
  };
}

function buildMatch(
  words: readonly LearnerWord[],
  language: Language,
  rng: Rng,
  lessonId: string,
): MatchStep | null {
  const withMeaning = words
    .map((word) => ({ word, meaning: meaningIn(word, language) }))
    .filter((entry): entry is { word: LearnerWord; meaning: string } => entry.meaning !== null);

  // Fewer than two pairs is not a matching exercise.
  if (withMeaning.length < 2) return null;

  return {
    id: `${lessonId}:match`,
    kind: 'match',
    pairs: sample(withMeaning, Math.min(PAIRS_PER_MATCH, withMeaning.length), rng),
  };
}

function dedupeById(words: readonly LearnerWord[]): LearnerWord[] {
  const seen = new Map<string, LearnerWord>();
  for (const word of words) if (!seen.has(word.id)) seen.set(word.id, word);
  return [...seen.values()];
}

/** The word a step is about, for recording progress. Match steps cover many. */
export function wordsInStep(step: LessonStep): LearnerWord[] {
  switch (step.kind) {
    case 'match':
      return step.pairs.map((pair) => pair.word);
    case 'intro':
    case 'choose-meaning':
    case 'choose-arabic':
    case 'flashcard':
    case 'spot-word':
      return [step.word];
  }
}

/** Steps that are actually graded — intro cards are not. */
export function isGraded(step: LessonStep): boolean {
  return step.kind !== 'intro';
}

/**
 * Where a step the learner got wrong goes back into the queue: a few steps
 * later, so it returns within the lesson without immediately repeating.
 */
export const REQUEUE_GAP = 3;

export function requeue(steps: LessonStep[], index: number): LessonStep[] {
  const next = [...steps];
  const [step] = next.splice(index, 1);
  if (!step) return steps;
  const target = Math.min(next.length, index + REQUEUE_GAP);
  next.splice(target, 0, { ...step, id: `${step.id}:again` });
  return next;
}

/** Splits a unit's words into lessons of five. */
export function lessonsFor<T>(words: readonly T[], size = WORDS_PER_LESSON): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size));
  return out;
}
