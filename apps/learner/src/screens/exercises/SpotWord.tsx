import { Fragment } from 'react';
import { motion } from 'motion/react';
import type { SpotWordStep } from '../../domain/lesson.ts';
import type { Surah } from '@lisanul/shared';
import { citeAyah } from '../../domain/citation.ts';
import type { Language } from '../../data/types.ts';
import { meaningIn, transliterationFor } from '../../data/types.ts';
import { AudioButton } from '../../ui/AudioButton.tsx';

interface Props {
  step: SpotWordStep;
  language: Language;
  showTransliteration: boolean;
  /** Surah names by number, so the ayah is cited the same way as on a card. */
  surahs?: Map<number, Surah>;
  answered: { index: number; correct: boolean } | null;
  onAnswer: (index: number) => void;
}

/** Tap the word inside the ayah. */
export function SpotWord({
  step,
  language,
  showTransliteration,
  surahs,
  answered,
  onAnswer,
}: Props) {
  const meaning = meaningIn(step.word, language);
  const translit = transliterationFor(step.word, language);

  return (
    <div>
      <p className="mb-2 text-center text-xs font-medium uppercase tracking-wide text-muted">
        {language === 'bn' ? 'আয়াতে শব্দটি খুঁজুন' : 'Find the word in the ayah'}
      </p>

      <div className="mb-6 text-center">
        <p lang="ar" dir="rtl" className="font-quran text-4xl leading-[1.8]">
          {step.word.arabic}
        </p>
        {showTransliteration && translit && (
          <p className="mt-1 text-sm italic text-muted" data-testid="transliteration">
            {translit}
          </p>
        )}
        {meaning && (
          <p lang={language} className="mt-1 text-sm text-muted">
            {meaning}
          </p>
        )}
        <div className="mt-3 flex justify-center">
          <AudioButton word={step.word} language={language} />
        </div>
      </div>

      <div className="card px-4 py-6">
        <p lang="ar" dir="rtl" className="text-center font-quran text-3xl leading-[2.3]">
          {step.tokens.map((token, index) => {
            const isAnswer = index === step.answerIndex;
            const chosen = answered?.index === index;
            const show =
              answered === null
                ? 'idle'
                : chosen && answered.correct
                  ? 'right'
                  : chosen
                    ? 'wrong'
                    : !answered.correct && isAnswer
                      ? 'reveal'
                      : 'idle';

            return (
              <Fragment key={`${token}-${index}`}>
                {index > 0 && ' '}
                <motion.button
                  disabled={answered !== null}
                  onClick={() => onAnswer(index)}
                  whileTap={answered ? undefined : { scale: 0.94 }}
                  data-testid={`token-${index}`}
                  className={`mx-0.5 inline-block rounded-lg px-1.5 py-0.5 transition-colors ${
                    show === 'right' || show === 'reveal'
                      ? 'bg-green text-white'
                      : show === 'wrong'
                        ? 'bg-gold-soft'
                        : ''
                  }`}
                >
                  {token}
                </motion.button>
              </Fragment>
            );
          })}
        </p>

        <p className="mt-4 text-center text-[11px] text-muted" data-testid="ayah-citation">
          {citeAyah(surahs?.get(step.surah), step.surah, step.ayah, language)}
        </p>
      </div>
    </div>
  );
}
