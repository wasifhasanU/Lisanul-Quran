import { Fragment, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import type { MatchStep } from '../../domain/lesson.ts';
import type { Language } from '../../data/types.ts';
import { createRng, seedFrom, shuffle } from '../../domain/shuffle.ts';
import { CornerStar, Prompt } from './parts.tsx';
import { borderFor, type OptionState } from './states.ts';

interface Props {
  step: MatchStep;
  language: Language;
  /** Called once, when every pair is matched. `mistakes` feeds the grading. */
  onComplete: (mistakes: number) => void;
  /**
   * Called on every try, so each pair can be heard and felt as it lands.
   *
   * Separate from `onComplete` because they say different things: this one is
   * a thing clicking into place, that one is the exercise being over.
   */
  onTry?: (matched: boolean) => void;
}

/**
 * Tap an Arabic word, then its meaning.
 *
 * In the same vocabulary as the rest of a lesson (`parts.tsx`): a gold edge on
 * the word waiting for its pair, an emerald edge and a star on a pair that
 * found each other. A pair that did not is shaken and left exactly as it was —
 * no colour, nothing crossed out, nothing to be ashamed of.
 *
 * Every try is heard and felt as it happens (`onTry`), rather than the whole
 * exercise going by in silence and then chiming once at the end. Five pairs is
 * five small things landing in place, and that is most of the pleasure of it.
 */
export function Match({ step, language, onComplete, onTry }: Props) {
  const rng = useMemo(() => createRng(seedFrom(step.id)), [step.id]);
  const meanings = useMemo(() => shuffle(step.pairs, rng), [step.pairs, rng]);

  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrongPair, setWrongPair] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);

  const choose = (wordId: string) => {
    if (matched.has(wordId)) return;
    setSelectedWord(wordId);
    setWrongPair(null);
  };

  const pick = (pairWordId: string) => {
    if (!selectedWord || matched.has(pairWordId)) return;

    if (pairWordId === selectedWord) {
      const next = new Set(matched).add(pairWordId);
      setMatched(next);
      setSelectedWord(null);
      // The last pair is not announced twice: finishing the exercise has its
      // own sound, and it supersedes the tap of a pair landing.
      const done = next.size === step.pairs.length;
      if (done) onComplete(mistakes);
      else onTry?.(true);
    } else {
      setMistakes((count) => count + 1);
      setWrongPair(pairWordId);
      setSelectedWord(null);
      onTry?.(false);
      window.setTimeout(() => setWrongPair(null), 420);
    }
  };

  /** A tile is idle, waiting for its pair, or done. */
  const stateOf = (wordId: string): OptionState =>
    matched.has(wordId) ? 'chosen-right' : selectedWord === wordId ? 'picked' : 'idle';

  return (
    <div>
      <Prompt>{language === 'bn' ? 'জোড়া মেলান' : 'Match the pairs'}</Prompt>

      {/*
       * One grid rather than two columns, so a word and a meaning always sit
       * on the same line as each other. Which meaning lands beside which word
       * means nothing — they are shuffled — but a row that drifts out of line
       * looks like a mistake, and there are enough real things to read here.
       */}
      <div className="grid grid-cols-2 gap-3">
        {step.pairs.map(({ word }, row) => {
          const pair = meanings[row]!;
          const wordDone = matched.has(word.id);
          const meaningDone = matched.has(pair.word.id);
          return (
            <Fragment key={word.id}>
              <motion.button
                onClick={() => choose(word.id)}
                // Settled rather than gone: a matched pair stays legible, so
                // the learner can still read what they put together.
                animate={{ opacity: wordDone ? 0.7 : 1 }}
                whileTap={{ scale: 0.97 }}
                disabled={wordDone}
                data-testid={`match-word-${word.id}`}
                className={`relative grid min-h-[4.5rem] place-items-center rounded-2xl border bg-raised px-2 py-3 ${borderFor(stateOf(word.id))}`}
              >
                <span lang="ar" dir="rtl" className="font-quran text-2xl leading-[1.9]">
                  {word.arabic}
                </span>
                {wordDone && <CornerStar />}
              </motion.button>

              <motion.button
                onClick={() => pick(pair.word.id)}
                animate={
                  wrongPair === pair.word.id
                    ? { x: [0, -5, 5, -3, 3, 0] }
                    : { opacity: meaningDone ? 0.7 : 1 }
                }
                whileTap={{ scale: 0.97 }}
                disabled={meaningDone}
                lang={language}
                data-testid={`match-meaning-${pair.word.id}`}
                className={`relative flex min-h-[4.5rem] items-center rounded-2xl border bg-raised px-3 py-3 text-start font-display text-sm leading-snug ${borderFor(meaningDone ? 'chosen-right' : 'idle')}`}
              >
                {pair.meaning}
                {meaningDone && <CornerStar />}
              </motion.button>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
