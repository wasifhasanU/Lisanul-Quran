import { motion } from 'motion/react';
import type { ChooseArabicStep, ChooseMeaningStep } from '../../domain/lesson.ts';
import type { Language } from '../../data/types.ts';
import { transliterationFor } from '../../data/types.ts';
import { digits } from '../../copy.ts';
import { AudioButton } from '../../ui/AudioButton.tsx';
import { CornerStar, Medallion, OptionButton, Prompt } from './parts.tsx';
import { borderFor, optionState, type Answered } from './states.ts';

/**
 * Choosing an answer.
 *
 * The word being asked about sits on a paper medallion — the same khatam that
 * marks a lesson on the path — and the answers are calm numbered rows rather
 * than buttons competing for a tap. A right answer turns emerald with a gold
 * star; a wrong one is shown the right answer beside it, and nothing is red.
 *
 * The pieces live in `parts.tsx`, which every exercise shares.
 */

interface MeaningProps {
  step: ChooseMeaningStep;
  language: Language;
  showTransliteration: boolean;
  answered: Answered;
  onAnswer: (value: string) => void;
}

/** Arabic prompt, four meanings. */
export function ChooseMeaning({
  step,
  language,
  showTransliteration,
  answered,
  onAnswer,
}: MeaningProps) {
  const translit = transliterationFor(step.word, language);

  return (
    <div>
      <Prompt>{language === 'bn' ? 'অর্থ বেছে নিন' : 'Choose the meaning'}</Prompt>

      <Medallion arabic={step.word.arabic} translit={showTransliteration ? translit : null}>
        <div className="mt-4 flex justify-center">
          <AudioButton word={step.word} language={language} />
        </div>
      </Medallion>

      <div className="mt-8 space-y-2.5">
        {step.options.map((option, index) => (
          <OptionButton
            key={option}
            label={option}
            number={digits(index + 1, language)}
            lang={language}
            state={optionState(option, step.answer, answered)}
            onClick={() => onAnswer(option)}
            disabled={answered !== null}
          />
        ))}
      </div>
    </div>
  );
}

interface ArabicProps {
  step: ChooseArabicStep;
  language: Language;
  answered: Answered;
  onAnswer: (wordId: string) => void;
}

/** Meaning prompt, four Arabic words. */
export function ChooseArabic({ step, language, answered, onAnswer }: ArabicProps) {
  return (
    <div>
      <Prompt>{language === 'bn' ? 'আরবি শব্দ বেছে নিন' : 'Choose the Arabic'}</Prompt>

      <p lang={language} className="mb-8 text-center font-display text-[1.75rem] leading-snug">
        {step.prompt}
      </p>

      <div className="grid grid-cols-2 gap-3">
        {step.options.map((option) => {
          const state = optionState(option.id, step.word.id, answered);
          return (
            <motion.button
              key={option.id}
              whileTap={answered ? undefined : { scale: 0.97 }}
              disabled={answered !== null}
              onClick={() => onAnswer(option.id)}
              className={`relative rounded-2xl border bg-raised px-3 py-7 ${borderFor(state)}`}
            >
              <span lang="ar" dir="rtl" className="font-quran text-3xl leading-[1.8]">
                {option.arabic}
              </span>
              {(state === 'chosen-right' || state === 'reveal') && <CornerStar />}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
