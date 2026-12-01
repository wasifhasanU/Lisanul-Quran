import { Fragment } from 'react';
import { motion } from 'motion/react';
import type { LearnerWord, Language } from '../data/types.ts';
import { meaningIn, translitIn } from '../data/types.ts';
import { AudioButton } from './AudioButton.tsx';

interface Props {
  word: LearnerWord;
  language: Language;
  showTransliteration: boolean;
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
  highlightInExample = true,
  compact = false,
}: Props) {
  const meaning = meaningIn(word, language);
  const translit = translitIn(word, language) ?? word.translit_en;
  const example = word.examples[0];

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
        <p className="mt-2 text-sm italic text-muted">{translit}</p>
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
        <span className="rounded-full bg-green-soft px-2.5 py-1 font-medium">{word.word_type}</span>
        {word.root && (
          <span lang="ar" dir="rtl" className="rounded-full bg-gold-soft px-2.5 py-1 font-quran">
            {word.root}
          </span>
        )}
        {word.quran_count !== null && (
          <span className="rounded-full bg-line/60 px-2.5 py-1">
            {word.quran_count}× {language === 'bn' ? 'কুরআনে' : 'in the Quran'}
          </span>
        )}
      </div>

      <div className="mt-4 flex justify-center">
        <AudioButton word={word} />
      </div>

      {example && (
        <div className="mt-6 border-t border-line pt-5">
          <AyahLine
            text={example.arabic_text}
            highlightIndex={highlightInExample ? (example.word_position ?? 0) - 1 : -1}
          />
          <p className="mt-2 text-[11px] text-muted">
            {language === 'bn' ? 'সূরা' : 'Surah'} {example.surah}:{example.ayah}
          </p>
          {(language === 'bn' ? example.translation_bn : example.translation_en) && (
            <p lang={language} className="mt-2 text-sm text-muted">
              {language === 'bn' ? example.translation_bn : example.translation_en}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

/** Renders an ayah, optionally lifting one word out of it. */
export function AyahLine({ text, highlightIndex }: { text: string; highlightIndex: number }) {
  const tokens = text.split(/\s+/).filter(Boolean);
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
