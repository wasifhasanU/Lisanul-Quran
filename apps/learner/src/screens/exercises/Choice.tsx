import { motion } from 'motion/react';
import type { ChooseArabicStep, ChooseMeaningStep } from '../../domain/lesson.ts';
import type { Language } from '../../data/types.ts';
import { transliterationFor } from '../../data/types.ts';
import { digits } from '../../copy.ts';
import { AudioButton } from '../../ui/AudioButton.tsx';
import { Khatam, Tick } from '../../ui/Khatam.tsx';

/**
 * Choosing an answer.
 *
 * The word being asked about sits on a paper medallion — the same khatam that
 * marks a lesson on the path — and the answers are calm numbered rows rather
 * than buttons competing for a tap. A right answer turns emerald with a gold
 * star; a wrong one is shown the right answer beside it, and nothing is red.
 */

/** The word on its medallion, with how it sounds underneath. */
function Medallion({
  arabic,
  translit,
  children,
}: {
  arabic: string;
  translit?: string | null;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center">
      <span className="relative grid place-items-center">
        <Khatam
          size={192}
          fill="var(--paper-raised)"
          stroke="var(--gold)"
          strokeWidth={1.6}
          inner="rgba(217,184,102,0.45)"
        />
        <span
          lang="ar"
          dir="rtl"
          className="absolute font-quran text-[2.75rem] leading-none text-[color:var(--night-deep)]"
        >
          {arabic}
        </span>
      </span>
      {translit && (
        <p
          className="mt-3 text-[0.8125rem] uppercase tracking-[0.22em] text-muted"
          data-testid="transliteration"
        >
          {translit}
        </p>
      )}
      {children}
    </div>
  );
}

/** The label above a question: spaced gold capitals, nothing shouted. */
function Prompt({ children }: { children: React.ReactNode }) {
  return <p className="eyebrow mb-6 text-center text-[color:var(--gold)]">{children}</p>;
}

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
    case 'reveal':
      // Emerald edge, a wash of mint inside: approval, not a traffic light.
      return 'border-[color:var(--night-deep)] bg-green-soft';
    case 'chosen-wrong':
      return 'border-line opacity-60';
    default:
      return 'border-line';
  }
}

/** The gold star that marks the right answer. */
function CornerStar() {
  return (
    <span className="absolute end-2 top-2">
      <Khatam size={20} fill="foil">
        <Tick size={10} color="#0B241B" />
      </Khatam>
    </span>
  );
}

function OptionButton({
  label,
  number,
  lang,
  state,
  onClick,
  disabled,
}: {
  label: string;
  number: string;
  lang: Language;
  state: OptionState;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.99 }}
      disabled={disabled}
      onClick={onClick}
      lang={lang}
      className={`flex w-full items-center gap-3 rounded-2xl border bg-raised px-4 py-4 text-start ${borderFor(state)}`}
    >
      <span className="w-5 shrink-0 text-xs text-muted">{number}</span>
      <span className="flex-1 font-display text-base leading-snug">{label}</span>
      {(state === 'chosen-right' || state === 'reveal') && (
        <Khatam size={20} fill="foil">
          <Tick size={10} color="#0B241B" />
        </Khatam>
      )}
    </motion.button>
  );
}
