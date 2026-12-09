import { Fragment } from 'react';
import { motion } from 'motion/react';
import type { SpotWordStep } from '../../domain/lesson.ts';
import type { Surah } from '@lisanul/shared';
import { citeAyah } from '../../domain/citation.ts';
import type { Language } from '../../data/types.ts';
import { meaningIn, transliterationFor } from '../../data/types.ts';
import { AudioButton } from '../../ui/AudioButton.tsx';
import { Medallion, Prompt } from './parts.tsx';

interface Props {
  step: SpotWordStep;
  language: Language;
  showTransliteration: boolean;
  /** Surah names by number, so the ayah is cited the same way as on a card. */
  surahs?: Map<number, Surah>;
  answered: { index: number; correct: boolean } | null;
  onAnswer: (index: number) => void;
}

/**
 * Tap the word inside the ayah.
 *
 * The word to find sits on its medallion like every other word under study
 * (`parts.tsx`), and the ayah is read below it exactly as it is stored, with
 * its harakat, in the Quran font (CLAUDE.md rule 3).
 *
 * The word that was tapped is never struck through or reddened: a wrong one
 * simply steps back and the right one is lit, so the learner's eye ends on
 * the ayah rather than on their mistake.
 */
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
      <Prompt>{language === 'bn' ? 'আয়াতে শব্দটি খুঁজুন' : 'Find the word in the ayah'}</Prompt>

      <Medallion
        arabic={step.word.arabic}
        translit={showTransliteration ? translit : null}
        size={160}
        arabicClass="text-[2.25rem]"
      >
        {meaning && (
          <p lang={language} className="mt-2 font-display text-base text-muted">
            {meaning}
          </p>
        )}
        <div className="mt-3 flex justify-center">
          <AudioButton word={step.word} language={language} />
        </div>
      </Medallion>

      <div className="card mt-7 px-4 py-6">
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
                      ? // The ayah keeps its own ink: the word is lit from
                        // behind rather than repainted, so every harakat on it
                        // stays as legible as it was.
                        'bg-green-soft ring-1 ring-[color:var(--night-deep)]'
                      : show === 'wrong'
                        ? 'opacity-45'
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
