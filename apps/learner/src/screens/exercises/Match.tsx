import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import type { MatchStep } from '../../domain/lesson.ts';
import type { Language } from '../../data/types.ts';
import { createRng, seedFrom, shuffle } from '../../domain/shuffle.ts';

interface Props {
  step: MatchStep;
  language: Language;
  /** Called once, when every pair is matched. `mistakes` feeds the grading. */
  onComplete: (mistakes: number) => void;
}

/** Tap an Arabic word, then its meaning. Matched pairs fade out. */
export function Match({ step, language, onComplete }: Props) {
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
      if (next.size === step.pairs.length) onComplete(mistakes);
    } else {
      setMistakes((count) => count + 1);
      setWrongPair(pairWordId);
      setSelectedWord(null);
      window.setTimeout(() => setWrongPair(null), 420);
    }
  };

  return (
    <div>
      <p className="mb-6 text-center text-xs font-medium uppercase tracking-wide text-muted">
        {language === 'bn' ? 'জোড়া মেলান' : 'Match the pairs'}
      </p>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-3">
          {step.pairs.map(({ word }) => (
            <motion.button
              key={word.id}
              onClick={() => choose(word.id)}
              animate={{ opacity: matched.has(word.id) ? 0.25 : 1 }}
              whileTap={{ scale: 0.97 }}
              disabled={matched.has(word.id)}
              data-testid={`match-word-${word.id}`}
              className={`card w-full px-2 py-4 ${
                selectedWord === word.id ? 'ring-2 ring-gold' : ''
              } ${matched.has(word.id) ? 'border-right' : ''}`}
            >
              <span lang="ar" dir="rtl" className="font-quran text-2xl leading-[1.9]">
                {word.arabic}
              </span>
            </motion.button>
          ))}
        </div>

        <div className="space-y-3">
          {meanings.map(({ word, meaning }) => (
            <motion.button
              key={word.id}
              onClick={() => pick(word.id)}
              animate={
                wrongPair === word.id
                  ? { x: [0, -5, 5, -3, 3, 0] }
                  : { opacity: matched.has(word.id) ? 0.25 : 1 }
              }
              whileTap={{ scale: 0.97 }}
              disabled={matched.has(word.id)}
              lang={language}
              data-testid={`match-meaning-${word.id}`}
              className={`card w-full px-3 py-4 text-sm ${
                matched.has(word.id) ? 'border-right' : ''
              }`}
            >
              {meaning}
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}
