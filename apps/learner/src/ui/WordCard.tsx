import { Fragment } from 'react';
import { motion } from 'motion/react';
import type { Surah } from '@lisanul/shared';
import { citeAyah } from '../domain/citation.ts';
import { ayahTokens, unexpectedForm } from '../domain/example.ts';
import { copy, digits, wordTypeLabel } from '../copy.ts';
import type { LearnerWord, Language } from '../data/types.ts';
import { meaningIn, transliterationFor } from '../data/types.ts';
import { AudioButton } from './AudioButton.tsx';
import { Khatam } from './Khatam.tsx';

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
 * The word, set like a page of a mushaf.
 *
 * A gold rule outside, a hairline inside, a star at the head of the page, and
 * the word itself given the room it deserves. Everything else — how it
 * sounds, what it means, where it occurs — is quieter than the Arabic, in
 * that order, because that is the order a learner reads them in.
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
  const t = copy(language);
  const meaning = meaningIn(word, language);
  const translit = transliterationFor(word, language);
  const example = word.examples[0];
  // The Quran does not write every word the way a dictionary does. When the
  // ayah shows another form of it, the card says which.
  const otherForm = unexpectedForm(word);

  return (
    <article className="tone-paper relative rounded-3xl border border-[color:var(--gold)]/45 bg-raised p-1.5 shadow-[0_18px_40px_-28px_rgba(11,36,27,0.55)]">
      <div className="rounded-[1.25rem] border border-line px-5 pb-6 pt-7 text-center">
        {/* The ornament at the head of the page. Wrapped, because the star
            carries its own positioning and would fight this one. */}
        <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
          <Khatam size={22} fill="foil" />
        </span>

        <p
          lang="ar"
          dir="rtl"
          className={`font-quran leading-[1.6] text-[color:var(--night-deep)] ${
            compact ? 'text-5xl' : 'text-[5.25rem]'
          }`}
        >
          {word.arabic}
        </p>

        {showTransliteration && translit && (
          <p
            className="mt-3 text-[0.8125rem] uppercase tracking-[0.22em] text-muted"
            data-testid="transliteration"
          >
            {translit}
          </p>
        )}

        {meaning ? (
          <p lang={language} className="mt-4 font-display text-[1.75rem] leading-snug">
            {meaning}
          </p>
        ) : (
          <p className="mt-4 text-sm italic text-muted">
            {language === 'bn' ? 'অর্থ এখনও যোগ করা হয়নি' : 'Meaning not added yet'}
          </p>
        )}

        <div className="mt-5 flex justify-center">
          <AudioButton word={word} language={language} />
        </div>

        <Divider />

        {/* One quiet line, not a row of badges: what kind of word it is,
            where it comes from and how often it is met. */}
        <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-muted">
          <span lang={language} data-testid="word-type-chip">
            {wordTypeLabel(word.word_type, language)}
          </span>
          {word.root && (
            <>
              <Dot />
              <span data-testid="root-chip" className="inline-flex items-center gap-1.5">
                {language === 'bn' ? 'মূল' : 'Root'}
                <span lang="ar" dir="rtl" className="font-quran text-base leading-none">
                  {word.root}
                </span>
              </span>
            </>
          )}
          {word.quran_count !== null && (
            <>
              <Dot />
              <span>
                {language === 'bn'
                  ? `কুরআনে ${digits(word.quran_count, language)} বার`
                  : `${digits(word.quran_count, language)}× in the Quran`}
              </span>
            </>
          )}
        </p>

        {example && (
          <div className="mt-6 border-t border-line pt-5">
            <AyahLine
              text={example.arabic_text}
              highlightIndex={highlightInExample ? (example.word_position ?? 0) - 1 : -1}
              ayahNumber={example.ayah}
              language={language}
            />
            {otherForm && (
              <p className="mt-2 text-[11px] text-muted" data-testid="example-form-note">
                <span lang={language}>{t.hereForm}</span>{' '}
                <span lang="ar" dir="rtl" className="font-quran text-sm">
                  {otherForm}
                </span>
              </p>
            )}
            {(language === 'bn' ? example.translation_bn : example.translation_en) && (
              <p lang={language} className="mt-3 font-display text-sm leading-relaxed text-ink/80">
                {language === 'bn' ? example.translation_bn : example.translation_en}
              </p>
            )}
            <p className="mt-2 text-[11px] text-muted" data-testid="ayah-citation">
              {citeAyah(surahs?.get(example.surah), example.surah, example.ayah, language)}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}

function Dot() {
  return <span aria-hidden="true">·</span>;
}

/** A hairline with a star set in it, the way a page is divided. */
function Divider() {
  return (
    <div className="my-5 flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      <Khatam size={10} fill="var(--gold)" />
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

/**
 * An ayah, with one word lifted out of it and the verse number closing it.
 *
 * The word is underlined in gold rather than boxed: a line under a word is
 * how a mushaf marks one, and it leaves the script untouched.
 */
export function AyahLine({
  text,
  highlightIndex,
  ayahNumber,
  language = 'en',
}: {
  text: string;
  highlightIndex: number;
  ayahNumber?: number;
  language?: Language;
}) {
  const tokens = ayahTokens(text);
  return (
    <p lang="ar" dir="rtl" className="font-quran text-[1.7rem] leading-[2.2]">
      {tokens.map((token, index) => (
        <Fragment key={`${token}-${index}`}>
          {index > 0 && ' '}
          <motion.span
            initial={false}
            animate={index === highlightIndex ? { opacity: 1 } : { opacity: 0.92 }}
            className={
              index === highlightIndex
                ? 'inline-block border-b-2 border-[color:var(--gold)] pb-0.5 font-bold'
                : 'inline-block'
            }
          >
            {token}
          </motion.span>
        </Fragment>
      ))}
      {ayahNumber !== undefined && (
        <span className="ms-2 inline-block text-[1.3rem] text-[color:var(--gold)]">
          ۝<span className="text-[0.95rem]">{toArabicDigits(ayahNumber)}</span>
        </span>
      )}
      {language === 'bn' && <span className="sr-only" />}
    </p>
  );
}

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;
function toArabicDigits(value: number): string {
  return String(value).replace(/[0-9]/g, (digit) => ARABIC_DIGITS[Number(digit)]!);
}
