import { Fragment } from 'react';
import { motion } from 'motion/react';
import type { Surah } from '@lisanul/shared';
import { citeAyah } from '../domain/citation.ts';
import { ayahTokens, unexpectedForm } from '../domain/example.ts';
import { copy, digits, wordTypeLabel } from '../copy.ts';
import type { LearnerWord, Language } from '../data/types.ts';
import { meaningIn, transliterationFor } from '../data/types.ts';
import { AudioButton } from './AudioButton.tsx';

interface Props {
  word: LearnerWord;
  language: Language;
  showTransliteration: boolean;
  /** Surah names by number. Without one the example cites its number alone. */
  surahs?: Map<number, Surah>;
  /** Highlights the word inside its example ayah. */
  highlightInExample?: boolean;
  compact?: boolean;
}

/**
 * The full word card: Arabic, meaning, root, type, example ayah.
 *
 * Fields with no value are omitted entirely rather than shown as blanks or
 * filled with a guess — a missing meaning is an expert's job, not the app's
 * (CLAUDE.md rule 1).
 */
export function WordCard({
  word,
  language,
  showTransliteration,
  surahs,
  highlightInExample = true,
  compact = false,
}: Props) {
  const meaning = meaningIn(word, language);
  const translit = transliterationFor(word, language);
  const example = word.examples[0];
  // The Quran does not write every word the way a dictionary does. When the
  // ayah shows another form of it, the card says which, so the highlighted
  // word is not taken for the word being taught.
  const otherForm = unexpectedForm(word);

  return (
    <article className="card p-6 text-center">
      <p
        lang="ar"
        dir="rtl"
        className={`font-quran leading-[1.9] ${compact ? 'text-4xl' : 'text-5xl'}`}
      >
        {word.arabic}
      </p>

      {showTransliteration && translit && (
        <p className="mt-2 text-sm italic text-muted" data-testid="transliteration">
          {translit}
        </p>
      )}

      {meaning ? (
        <p lang={language} className="mt-4 text-xl font-semibold">
          {meaning}
        </p>
      ) : (
        <p className="mt-4 text-sm italic text-muted">
          {language === 'bn' ? 'অর্থ এখনও যোগ করা হয়নি' : 'Meaning not added yet'}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-muted">
        <span
          lang={language}
          className="inline-flex min-h-[1.75rem] items-center rounded-full bg-green-soft px-2.5 font-medium"
          data-testid="word-type-chip"
        >
          {wordTypeLabel(word.word_type, language)}
        </span>
        {word.root && (
          // The root is Arabic in a chip of Latin text. At the chip's own size
          // the harakat and the gaps between the radicals are unreadable, so it
          // is set larger than its label and told what it is.
          <span
            className="inline-flex min-h-[1.75rem] items-center gap-1.5 rounded-full bg-gold-soft px-2.5"
            data-testid="root-chip"
          >
            <span className="font-medium">{language === 'bn' ? 'মূল' : 'Root'}</span>
            <span lang="ar" dir="rtl" className="font-quran text-base leading-none">
              {word.root}
            </span>
          </span>
        )}
        {word.quran_count !== null && (
          <span className="inline-flex min-h-[1.75rem] items-center rounded-full bg-line/60 px-2.5">
            {digits(word.quran_count ?? 0, language)}×{' '}
            {language === 'bn' ? 'কুরআনে' : 'in the Quran'}
          </span>
        )}
      </div>

      <div className="mt-4 flex justify-center">
        <AudioButton word={word} language={language} />
      </div>

      {example && (
        <div className="mt-6 border-t border-line pt-5">
          <AyahLine
            text={example.arabic_text}
            highlightIndex={highlightInExample ? (example.word_position ?? 0) - 1 : -1}
          />
          {otherForm && (
            <p className="mt-2 text-[11px] text-muted" data-testid="example-form-note">
              <span lang={language}>{copy(language).hereForm}</span>{' '}
              <span lang="ar" dir="rtl" className="font-quran text-sm">
                {otherForm}
              </span>
            </p>
          )}
          {(language === 'bn' ? example.translation_bn : example.translation_en) && (
            <p lang={language} className="mt-3 text-sm leading-relaxed text-ink/80">
              {language === 'bn' ? example.translation_bn : example.translation_en}
            </p>
          )}
          <p className="mt-2 text-[11px] text-muted" data-testid="ayah-citation">
            {citeAyah(surahs?.get(example.surah), example.surah, example.ayah, language)}
          </p>
        </div>
      )}
    </article>
  );
}

/** Renders an ayah, optionally lifting one word out of it. */
export function AyahLine({ text, highlightIndex }: { text: string; highlightIndex: number }) {
  const tokens = ayahTokens(text);
  return (
    <p lang="ar" dir="rtl" className="font-quran text-2xl leading-[2.1]">
      {tokens.map((token, index) => (
        <Fragment key={`${token}-${index}`}>
          {index > 0 && ' '}
          <motion.span
            initial={false}
            animate={
              index === highlightIndex
                ? { color: 'var(--c-green)', scale: 1.06 }
                : { color: 'var(--c-ink)', scale: 1 }
            }
            transition={{ duration: 0.3 }}
            className={`inline-block px-0.5 ${
              index === highlightIndex ? 'rounded-lg bg-green-soft font-bold' : ''
            }`}
          >
            {token}
          </motion.span>
        </Fragment>
      ))}
    </p>
  );
}
