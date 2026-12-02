import { motion } from 'motion/react';
import type { ChooseArabicStep, ChooseMeaningStep } from '../../domain/lesson.ts';
import type { Language } from '../../data/types.ts';
import { transliterationFor } from '../../data/types.ts';
import { AudioButton } from '../../ui/AudioButton.tsx';

type Answered = { value: string; correct: boolean } | null;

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
      <p className="mb-2 text-center text-xs font-medium uppercase tracking-wide text-muted">
        {language === 'bn' ? 'অর্থ বেছে নিন' : 'Choose the meaning'}
      </p>

      <p lang="ar" dir="rtl" className="text-center font-quran text-6xl leading-[1.8]">
        {step.word.arabic}
      </p>
      {showTransliteration && translit && (
        <p className="mt-2 text-center text-sm italic text-muted" data-testid="transliteration">
          {translit}
        </p>
      )}
      <div className="mt-4 flex justify-center">
        <AudioButton word={step.word} language={language} />
      </div>
      <div className="mb-8" />

      <div className="space-y-3">
        {step.options.map((option) => (
          <OptionButton
            key={option}
            label={option}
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
      <p className="mb-2 text-center text-xs font-medium uppercase tracking-wide text-muted">
        {language === 'bn' ? 'আরবি শব্দ বেছে নিন' : 'Choose the Arabic'}
      </p>

      <p lang={language} className="mb-8 text-center text-2xl font-semibold">
        {step.prompt}
      </p>

      <div className="grid grid-cols-2 gap-3">
        {step.options.map((option) => (
          <motion.button
            key={option.id}
            whileTap={answered ? undefined : { scale: 0.97 }}
            disabled={answered !== null}
            onClick={() => onAnswer(option.id)}
            className={`card px-3 py-6 ${borderFor(
              optionState(option.id, step.word.id, answered),
            )}`}
          >
            <span lang="ar" dir="rtl" className="font-quran text-3xl leading-[1.8]">
              {option.arabic}
            </span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

type OptionState = 'idle' | 'chosen-right' | 'chosen-wrong' | 'reveal';

function optionState(value: string, answer: string, answered: Answered): OptionState {
  if (!answered) return 'idle';
  if (value === answered.value) return answered.correct ? 'chosen-right' : 'chosen-wrong';
  // When the learner was wrong, show them the right one rather than hiding it.
  if (!answered.correct && value === answer) return 'reveal';
  return 'idle';
}

function borderFor(state: OptionState): string {
  switch (state) {
    case 'chosen-right':
      return 'border-right ring-2 ring-right';
    case 'chosen-wrong':
      return 'border-wrong ring-2 ring-wrong opacity-80';
    case 'reveal':
      return 'border-right ring-2 ring-right';
    default:
      return '';
  }
}

function OptionButton({
  label,
  lang,
  state,
  onClick,
  disabled,
}: {
  label: string;
  lang: Language;
  state: OptionState;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.98 }}
      disabled={disabled}
      onClick={onClick}
      lang={lang}
      className={`card w-full px-4 py-4 text-start text-base ${borderFor(state)}`}
    >
      {label}
    </motion.button>
  );
}
