import { readsAsSameWord } from '@lisanul/shared';
import type { LearnerWord, Language } from '../data/types.ts';
import { meaningIn } from '../data/types.ts';
import { ayahTokens } from './example.ts';
import { isTeachable } from './teachable.ts';
import { createRng, sample, seedFrom, shuffle, type Rng } from './shuffle.ts';

/**
 * Builds a lesson: each new word is introduced on a card, then a mixed set of
 * exercises drawn from the words in the lesson, with distractors taken from
 * other published words.
 *
 * An exercise is only generated when the data it needs actually exists. A word
 * with no meaning in the chosen language gets no meaning-based exercise; a word
 * with no example ayah, or whose example writes it in another form, gets no
 * spot-the-word. Nothing is filled in to make an
 * exercise possible (CLAUDE.md rule 1).
 *
 * Every question must have exactly one answer a learner can pick. Different
 * words share a gloss — أَن and ذَٰلِك are both "that", أَن and مَن are both
 * "যে" — so an option is excluded whenever what appears on screen matches
 * another option, not merely when the row is the same row. See
 * `sameDisplayedMeaning`.
 */

/**
 * Whether two meanings read as the same thing to a learner.
 *
 * Comparison is on what is actually displayed, after collapsing whitespace and
 * case: "He said" and "he said" are the same answer on screen, and offering
 * both makes a question unanswerable. Bangla has no case, so lowercasing is a
 * no-op there and the trimming still does its work.
 *
 * This only ever decides whether to show a word as an option. The stored
 * meaning is never altered.
 */
export function sameDisplayedMeaning(a: string, b: string): boolean {
  return displayKey(a) === displayKey(b);
}

function displayKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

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

  // Options are made unique by what a learner sees, not by id. Two different
  // corpus entries can share a written form (مَا the pronoun and مَا the
  // particle) or share a gloss (أَن and ذَٰلِك are both "that"), and either
  // would put two options on screen that cannot be told apart — one of them
  // being the right answer.
  const unique = distinctOnScreen(dedupeById(candidates), language, word.arabic, meaning);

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

  const tokens = ayahTokens(example.arabic_text);
  const answerIndex = example.word_position - 1;
  // If the recorded position is outside the ayah we have, the data disagrees
  // with itself — skip the exercise rather than pointing at the wrong word.
  if (answerIndex < 0 || answerIndex >= tokens.length) return null;

  // And if the ayah writes the word in another form — آتَى standing there as
  // يُؤْتِى — there is nothing here to find. The card explains the difference;
  // an exercise cannot, and would be marking a learner wrong for reading it
  // correctly. A case ending is no obstacle: that is the same word.
  if (!readsAsSameWord(word.arabic, tokens[answerIndex]!)) return null;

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
  // Matching is the same problem as a multiple choice with every option on
  // screen at once: two tiles reading "that" cannot be matched to the right
  // word, so a pair is kept only when both halves are distinguishable from
  // every pair already kept.
  const withMeaning: Array<{ word: LearnerWord; meaning: string }> = [];
  const forms = new Set<string>();
  const meanings = new Set<string>();

  for (const word of words) {
    const meaning = meaningIn(word, language);
    if (meaning === null) continue;
    const key = displayKey(meaning);
    if (forms.has(word.arabic) || meanings.has(key)) continue;
    forms.add(word.arabic);
    meanings.add(key);
    withMeaning.push({ word, meaning });
  }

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

/**
 * Candidate options that are distinguishable from the answer and from each
 * other, on screen.
 *
 * A word is dropped when its Arabic or its meaning matches the answer's — that
 * would be a second correct option — and when it matches one already kept,
 * which would be an ambiguous pair even if neither is the answer.
 */
function distinctOnScreen(
  candidates: readonly LearnerWord[],
  language: Language,
  answerArabic: string,
  answerMeaning: string,
): LearnerWord[] {
  const kept: LearnerWord[] = [];
  const forms = new Set<string>([answerArabic]);
  const meanings = new Set<string>([displayKey(answerMeaning)]);

  for (const candidate of candidates) {
    const meaning = meaningIn(candidate, language);
    if (meaning === null) continue;
    const key = displayKey(meaning);
    if (forms.has(candidate.arabic) || meanings.has(key)) continue;
    forms.add(candidate.arabic);
    meanings.add(key);
    kept.push(candidate);
  }

  return kept;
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

/**
 * Where an intro card sits among the lesson's new words, as "2 of 5".
 *
 * Counted over the intro steps alone, so the exercises that follow do not
 * inflate the total. Returns null for any step that is not an intro card.
 */
export function introProgress(
  steps: readonly LessonStep[],
  index: number,
): { position: number; total: number } | null {
  if (steps[index]?.kind !== 'intro') return null;
  const intros = steps.filter((step) => step.kind === 'intro');
  const position = steps.slice(0, index + 1).filter((step) => step.kind === 'intro').length;
  return { position, total: intros.length };
}

/**
 * Whether the learner may step back to the word card before this one.
 *
 * Only between intro cards. Once the exercises begin there is no going back,
 * because the previous step would show an answer that has already been given —
 * and the first card has nothing behind it.
 */
export function canReturnToPreviousWord(steps: readonly LessonStep[], index: number): boolean {
  if (index <= 0) return false;
  return steps[index]?.kind === 'intro' && steps[index - 1]?.kind === 'intro';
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
