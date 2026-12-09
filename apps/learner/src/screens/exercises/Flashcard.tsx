import { useState } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';
import type { FlashcardStep } from '../../domain/lesson.ts';
import type { Language } from '../../data/types.ts';
import { meaningIn, transliterationFor } from '../../data/types.ts';
import { AudioButton } from '../../ui/AudioButton.tsx';
import { Button } from '../../ui/Button.tsx';
import { Prompt } from './parts.tsx';

interface Props {
  step: FlashcardStep;
  language: Language;
  showTransliteration: boolean;
  /** true = knew it, false = learn again. */
  onAnswer: (knew: boolean) => void;
}

const SWIPE_THRESHOLD = 110;

/**
 * Swipe right if you know it, left to see it again.
 *
 * Buttons sit underneath for anyone who would rather tap — swiping is never
 * the only way to answer.
 *
 * The card is the medallion here: it is already the one thing on the screen,
 * so the word is set large on the paper itself rather than on a star inside a
 * star. Everything else speaks the lesson's vocabulary (`parts.tsx`) — the
 * gold prompt above, and two soft marks for the two answers, neither of them
 * louder than the other, because "learn it again" is not a failure.
 */
export function Flashcard({ step, language, showTransliteration, onAnswer }: Props) {
  const [revealed, setRevealed] = useState(false);
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-9, 9]);
  const knowOpacity = useTransform(x, [20, 120], [0, 1]);
  const againOpacity = useTransform(x, [-120, -20], [1, 0]);

  const meaning = meaningIn(step.word, language);
  const translit = transliterationFor(step.word, language);

  return (
    <div>
      <Prompt>{language === 'bn' ? 'জানেন কি?' : 'Do you know it?'}</Prompt>

      <motion.div
        drag="x"
        style={{ x, rotate }}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.6}
        onDragEnd={(_, info) => {
          if (info.offset.x > SWIPE_THRESHOLD) onAnswer(true);
          else if (info.offset.x < -SWIPE_THRESHOLD) onAnswer(false);
        }}
        className="card relative cursor-grab px-6 py-12 text-center active:cursor-grabbing"
      >
        <motion.span
          style={{ opacity: knowOpacity }}
          className="eyebrow absolute start-4 top-4 rounded-full border border-[color:var(--night-deep)] bg-green-soft px-3 py-1 text-green"
        >
          {language === 'bn' ? 'জানি' : 'I know it'}
        </motion.span>
        <motion.span
          style={{ opacity: againOpacity }}
          className="eyebrow absolute end-4 top-4 rounded-full border border-[color:var(--gold)] bg-gold-soft px-3 py-1 text-gold"
        >
          {language === 'bn' ? 'আবার' : 'Again'}
        </motion.span>

        <p lang="ar" dir="rtl" className="font-quran text-6xl leading-[1.8]">
          {step.word.arabic}
        </p>

        {showTransliteration && translit && (
          <p
            className="mt-3 text-[0.8125rem] uppercase tracking-[0.22em] text-muted"
            data-testid="transliteration"
          >
            {translit}
          </p>
        )}

        <div className="mt-4 flex justify-center">
          <AudioButton word={step.word} language={language} />
        </div>

        {revealed ? (
          <p lang={language} className="mt-6 font-display text-xl leading-snug">
            {meaning ?? (language === 'bn' ? 'অর্থ যোগ করা হয়নি' : 'No meaning yet')}
          </p>
        ) : (
          <button
            onClick={() => setRevealed(true)}
            data-testid="show-meaning"
            className="mt-6 text-sm text-muted underline underline-offset-4"
          >
            {language === 'bn' ? 'অর্থ দেখুন' : 'Show meaning'}
          </button>
        )}
      </motion.div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={() => onAnswer(false)}>
          {language === 'bn' ? 'আবার শিখব' : 'Learn again'}
        </Button>
        <Button onClick={() => onAnswer(true)}>{language === 'bn' ? 'জানি' : 'I know it'}</Button>
      </div>
    </div>
  );
}
